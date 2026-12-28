// Silnik fizyki żużlowej 2D (dt), kamera pościgowa z dużym zoomem, bezbłędne AI Pure-Pursuit, taśma, kreda i HUD
window.SpeedwayEngine = (function () {
  const TOTAL_LAPS = 4;

  let canvas = null;
  let ctx = null;
  let rafId = null;
  let lastTs = 0;

  const keys = { up: false, down: false, left: false, right: false, clutch: false };
  window.SpeedwayKeys = keys;

  let controlStyle = localStorage.getItem('speedway_ctrl_style') || 'authentic';
  // Tryb kamery: 'follow' (duży, czytelny zoom podążający za motocyklem!) | 'overview' (cały stadion z lotu ptaka)
  let cameraMode = localStorage.getItem('speedway_cam_mode') || 'follow';
  let camX = 0;
  let camY = 0;
  let camZoom = 1;

  let running = false;
  let paused = false;
  let timeSec = 0;

  let H = null;
  let onHeatCompleteCallback = null;

  function setControlStyle(style) {
    controlStyle = style === 'arcade' ? 'arcade' : 'authentic';
    localStorage.setItem('speedway_ctrl_style', controlStyle);
    return controlStyle;
  }

  function getControlStyle() {
    return controlStyle;
  }

  function toggleCameraMode() {
    cameraMode = cameraMode === 'follow' ? 'overview' : 'follow';
    localStorage.setItem('speedway_cam_mode', cameraMode);
    return cameraMode;
  }

  function getCameraMode() {
    return cameraMode;
  }

  function init(canvasElement) {
    canvas = canvasElement;
    ctx = canvas.getContext('2d');
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
  }

  function resizeCanvas() {
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(760, Math.round((rect.width || 1040) * dpr));
    const h = Math.max(460, Math.round((rect.height || 620) * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  }

  function angleDiff(target, current) {
    let d = (target - current) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return d;
  }

  function createGripGrid(surface) {
    const sectors = 32;
    const lanes = 5;
    const grid = [];
    for (let s = 0; s < sectors; s++) {
      const row = [];
      for (let l = 0; l < lanes; l++) {
        const laneBonus = l === 0 ? 1.02 : (l >= 3 ? surface.outsideBoost : 0.99);
        row.push({ wear: 0, grip: surface.baseGrip * laneBonus });
      }
      grid.push(row);
    }
    return { sectors, lanes, grid };
  }

  function sampleDynamicGrip(gripGrid, surface, weather, lapFrac, laneFrac) {
    const sIdx = Math.max(0, Math.min(gripGrid.sectors - 1, Math.floor(((lapFrac % 1) + 1) % 1 * gripGrid.sectors)));
    const lIdx = Math.max(0, Math.min(gripGrid.lanes - 1, Math.floor(Math.max(0, Math.min(0.999, laneFrac)) * gripGrid.lanes)));
    const cell = gripGrid.grid[sIdx][lIdx];

    let wearEffect = 1.0;
    if (!surface.isIce) {
      if (lIdx === 1 || lIdx === 2) wearEffect = Math.max(0.88, 1.0 - cell.wear * 0.04);
      else if (lIdx >= 3 && surface.outsideBoost > 1.0) wearEffect = Math.min(1.12, 1.0 + cell.wear * 0.03);
    } else {
      wearEffect = Math.max(0.90, 1.0 - cell.wear * 0.03);
    }
    return cell.grip * wearEffect * weather.gripMult;
  }

  function addGripWear(gripGrid, surface, weather, lapFrac, laneFrac, dt) {
    const sIdx = Math.max(0, Math.min(gripGrid.sectors - 1, Math.floor(((lapFrac % 1) + 1) % 1 * gripGrid.sectors)));
    const lIdx = Math.max(0, Math.min(gripGrid.lanes - 1, Math.floor(Math.max(0, Math.min(0.999, laneFrac)) * gripGrid.lanes)));
    gripGrid.grid[sIdx][lIdx].wear = Math.min(3.0, gripGrid.grid[sIdx][lIdx].wear + dt * surface.wearRate * weather.wearMult * 0.65);
  }

  function startHeat(heatConfig, callback) {
    if (rafId) cancelAnimationFrame(rafId);
    onHeatCompleteCallback = callback || null;

    const D = window.SpeedwayData;
    const M = window.SpeedwayModels;

    const stadium = D.getStadiumById(heatConfig.stadiumId);
    const surfaceId = stadium.forcedSurface || heatConfig.surfaceId || stadium.defaultSurface;
    const surface = D.getSurfaceById(surfaceId);
    const weather = D.getWeatherById(heatConfig.weatherId);
    const geo = D.buildTrackGeometry(stadium);

    const homeTeam = heatConfig.homeTeam || D.LEAGUE_TEAMS[0];
    const awayTeam = heatConfig.awayTeam || D.LEAGUE_TEAMS[1];

    const trackLayer = heatConfig.persistentTrackLayer || M.createTrackLayer(geo, surface);
    const gripGrid = heatConfig.persistentGripGrid || createGripGrid(surface);
    const crowd = heatConfig.persistentCrowd || M.buildCrowd(geo, homeTeam, awayTeam);

    const spawnU = (geo.startT ?? 0.44) - 0.042; // motocykle stoją po lewej stronie taśmy, zwrócone w prawo (+X) ku 1. łukowi!

    const riders = heatConfig.riders.map((rc, idx) => {
      const gate = rc.gate ?? idx;
      const helm = D.HELMET_COLORS[rc.helmetColorIdx ?? gate];
      const laneFrac = 0.16 + gate * 0.225;

      const spawnPt = geo.sampleAtOffset('bottom', spawnU, laneFrac * geo.trackWidth);
      const stats = rc.bikeStats || { accel: 1.0, topSpeed: 1.0, clutchReaction: 1.0, cornerStability: 1.0 };

      const styles = ['curb', 'balanced', 'wide'];
      const aiStyle = rc.aiStyle || styles[(idx + heatConfig.heatNumber) % styles.length];

      return {
        id: idx,
        name: rc.name,
        isPlayer: !!rc.isPlayer,
        gate,
        teamId: rc.teamId,
        teamShort: rc.teamShort || '',
        teamColor: rc.teamColor || '#dc2626',
        teamAccent: rc.teamAccent || '#facc15',
        kevlarColor: '#111827',
        helmetHex: helm.hex,
        helmetStroke: helm.stroke,
        helmetName: helm.name,
        bikeStats: stats,
        aiSkill: rc.aiSkill ?? 0.88,
        aiStyle,
        aiReactionDelay: (0.06 + Math.random() * 0.14) / Math.max(0.8, stats.clutchReaction * (rc.aiSkill ?? 0.9)),
        aiPreferredLane: aiStyle === 'curb' ? 0.26 : (aiStyle === 'wide' ? 0.74 : 0.48),
        aiLaneTimer: 0.5 + Math.random() * 0.9,

        x: spawnPt.x,
        y: spawnPt.y,
        prevX: spawnPt.x,
        prevY: spawnPt.y,
        velAngle: spawnPt.tangentAngle,
        bodyAngle: spawnPt.tangentAngle,
        slideAngle: 0,
        frontWheelSteer: 0,
        lean: 0,
        speed: 0,
        rpm: 0.22,
        clutchBoost: 0,
        balanceLoad: 0,
        offTrackTimer: 0,

        lap: 0,
        lastLapFrac: geo.projectPoint(spawnPt.x, spawnPt.y).lapFrac,
        totalProgress: -0.02,
        finished: false,
        finishTime: null,
        excluded: false,
        excludeCode: null,
        excludeReason: '',
        crashed: false,
        points: 0
      };
    });

    const pFocus = riders.find(r => r.isPlayer) || riders[0];
    camX = pFocus.x;
    camY = pFocus.y;

    H = {
      heatNumber: heatConfig.heatNumber || 1,
      modeLabel: heatConfig.modeLabel || 'Szybki Bieg',
      scoreBanner: heatConfig.scoreBanner || `${homeTeam.short} vs ${awayTeam.short}`,
      stadium,
      surface,
      weather,
      geo,
      homeTeam,
      awayTeam,
      trackLayer,
      gripGrid,
      crowd,
      riders,
      particles: [],
      floats: [],

      phase: 'grid_girls',
      phaseTimer: 2.1,
      greenDuration: 1.3 + Math.random() * 0.95,
      raceClock: 0,
      firstFinisherTime: null,
      gridGirlsWalkFrac: 0,
      tapeState: { status: 'down', lift: 0, greenLight: false, exclusionBlink: false, brokenAtFrac: 0.5 },
      flagMode: null,
      crowdState: { excitement: 0.3, waveActive: stadium.tier === 'national' || stadium.tier === 'club' },
      winnerRecorded: false
    };

    resizeCanvas();
    running = true;
    paused = false;
    M.startContinuousAudio();
    M.playSfx('siren');
    addFloat(`🏁 BIEG ${H.heatNumber} — PODPROWADZAJĄCE NA STARCIE!`, '#facc15');

    lastTs = performance.now();
    rafId = requestAnimationFrame(loop);

    return { trackLayer, gripGrid, crowd };
  }

  function restartAfterTapeExclusion() {
    if (!H) return;
    const geo = H.geo;
    const spawnU = (geo.startT ?? 0.44) - 0.042;

    H.riders.forEach((r) => {
      if (r.excluded) {
        r.x = 0;
        r.y = 25;
        r.speed = 0;
        return;
      }
      const laneFrac = 0.16 + r.gate * 0.225;
      const spawnPt = geo.sampleAtOffset('bottom', spawnU, laneFrac * geo.trackWidth);
      r.x = spawnPt.x;
      r.y = spawnPt.y;
      r.prevX = spawnPt.x;
      r.prevY = spawnPt.y;
      r.velAngle = spawnPt.tangentAngle;
      r.bodyAngle = spawnPt.tangentAngle;
      r.slideAngle = 0;
      r.frontWheelSteer = 0;
      r.speed = 0;
      r.rpm = 0.25;
      r.balanceLoad = 0;
      r.offTrackTimer = 0;
      r.lap = 0;
      r.lastLapFrac = geo.projectPoint(spawnPt.x, spawnPt.y).lapFrac;
      r.totalProgress = -0.02;
    });

    H.phase = 'green_light';
    H.greenDuration = 1.2 + Math.random() * 0.9;
    H.phaseTimer = H.greenDuration;
    H.gridGirlsWalkFrac = 1.0;
    H.tapeState = { status: 'down', lift: 0, greenLight: true, exclusionBlink: false, brokenAtFrac: 0.5 };
    window.SpeedwayModels.playSfx('green_light');
    addFloat('🟢 POWTÓRKA STARTU — TRZYMAJ SPRZĘGŁO [SPACJA] LUB CZEKAJ NA TAŚMĘ!', '#4ade80');
  }

  function addFloat(text, color = '#facc15') {
    if (!H) return;
    // Nie dubluj identycznego komunikatu na ekranie
    if (H.floats.some(f => f.text === text && f.life > 1.2)) return;
    H.floats.push({ text, color, life: 2.0, yOffset: 0 });
    if (H.floats.length > 3) H.floats.shift();
  }

  function spawnRoostParticles(x, y, backAngle, count, surface, isSpark = false) {
    if (!H) return;
    for (let i = 0; i < count; i++) {
      if (H.particles.length > 260) H.particles.shift();
      const spread = (Math.random() - 0.5) * 0.75;
      const spd = (isSpark ? 75 : 38) + Math.random() * 65;
      H.particles.push({
        x: x + (Math.random() - 0.5) * 3,
        y: y + (Math.random() - 0.5) * 3,
        vx: Math.cos(backAngle + spread) * spd,
        vy: Math.sin(backAngle + spread) * spd,
        size: isSpark ? (1.5 + Math.random() * 1.6) : (1.8 + Math.random() * 2.6),
        alpha: isSpark ? 0.95 : 0.72,
        decay: isSpark ? 2.4 : 1.25,
        color: isSpark
          ? (Math.random() > 0.5 ? '#fde047' : '#f97316')
          : (surface.isIce ? '#e0f2fe' : (Math.random() > 0.45 ? surface.colorGroove : surface.colorCushion))
      });
    }
  }

  function excludeRider(rider, code, reasonText) {
    if (rider.excluded || rider.finished) return;
    rider.excluded = true;
    rider.excludeCode = code;
    rider.excludeReason = reasonText;
    rider.points = 0;

    if (code === 'U') {
      rider.crashed = true;
      rider.speed = 0;
    }

    window.SpeedwayModels.playSfx(code === 'T' ? 'tape_break' : 'exclusion');
    H.crowdState.excitement = Math.min(1.4, H.crowdState.excitement + 0.5);

    const tag = rider.isPlayer ? '❌ WYKLUCZENIE!' : `⚠️ ${rider.name}:`;
    addFloat(`${tag} ${reasonText} (${code})`, '#fb7185');

    checkAllActiveFinished();
  }

  function checkAllActiveFinished() {
    if (!H || H.phase === 'finished') return;
    const activeRemaining = H.riders.filter(r => !r.excluded && !r.finished);
    if (activeRemaining.length === 0) {
      finalizeHeatResults();
    }
  }

  function finalizeHeatResults() {
    if (!H || H.phase === 'finished') return;
    H.phase = 'finished';
    H.flagMode = 'waving';

    const finishers = H.riders
      .filter(r => !r.excluded)
      .sort((a, b) => {
        if (a.finished && b.finished) return a.finishTime - b.finishTime;
        if (a.finished !== b.finished) return a.finished ? -1 : 1;
        return b.totalProgress - a.totalProgress;
      });

    const ptsTable = [3, 2, 1, 0];
    finishers.forEach((r, idx) => {
      r.finished = true;
      r.points = ptsTable[idx] ?? 0;
      r.place = idx + 1;
    });

    H.riders.filter(r => r.excluded).forEach((r) => {
      r.points = 0;
      r.place = 4;
    });

    window.SpeedwayModels.playSfx('finish_flag');
    H.crowdState.excitement = 1.25;
    H.crowdState.waveActive = true;

    const pRider = H.riders.find(r => r.isPlayer);
    if (pRider) {
      if (pRider.excluded) {
        addFloat(`KONIEC BIEGU — Wykluczenie (${pRider.excludeCode}): 0 pkt`, '#fb7185');
      } else {
        addFloat(`🏁 META! Zajmujesz ${pRider.place}. miejsce (+${pRider.points} pkt)!`, '#4ade80');
      }
    }

    if (onHeatCompleteCallback && !H.winnerRecorded) {
      H.winnerRecorded = true;
      setTimeout(() => {
        if (H && H.phase === 'finished') {
          onHeatCompleteCallback(getHeatSummary());
        }
      }, 1800);
    }
  }

  function getHeatSummary() {
    if (!H) return null;
    const sorted = [...H.riders].sort((a, b) => {
      if (a.excluded !== b.excluded) return a.excluded ? 1 : -1;
      return (a.place || 4) - (b.place || 4);
    });
    return {
      heatNumber: H.heatNumber,
      bestTimeSec: H.firstFinisherTime ? Number(H.firstFinisherTime.toFixed(2)) : null,
      stadiumName: H.stadium.name,
      surfaceName: H.surface.name,
      results: sorted.map(r => ({
        id: r.id,
        name: r.name,
        isPlayer: r.isPlayer,
        teamId: r.teamId,
        teamShort: r.teamShort,
        helmetHex: r.helmetHex,
        points: r.points,
        place: r.place,
        excluded: r.excluded,
        excludeCode: r.excludeCode,
        excludeReason: r.excludeReason
      }))
    };
  }

  function updateHeat(dt) {
    if (!H) return;
    timeSec += dt;

    for (let i = H.particles.length - 1; i >= 0; i--) {
      const p = H.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.pow(0.08, dt);
      p.vy *= Math.pow(0.08, dt);
      p.alpha -= p.decay * dt;
      if (p.alpha <= 0) H.particles.splice(i, 1);
    }
    for (let i = H.floats.length - 1; i >= 0; i--) {
      H.floats[i].life -= dt;
      H.floats[i].yOffset += 16 * dt;
      if (H.floats[i].life <= 0) H.floats.splice(i, 1);
    }

    H.crowdState.excitement = Math.max(0.24, H.crowdState.excitement - 0.18 * dt);

    // Płynne śledzenie kamery za aktywnym zawodnikiem (z lekkim wyprzedzeniem w kierunku jazdy!)
    updateCameraFollow(dt);

    if (H.phase === 'grid_girls') {
      H.phaseTimer -= dt;
      updatePreStartRevving(dt, false);
      if (H.phaseTimer <= 0) {
        H.phase = 'girls_walkoff';
        H.phaseTimer = 1.15;
      }
      syncAudioToPlayer();
      return;
    }

    if (H.phase === 'girls_walkoff') {
      H.phaseTimer -= dt;
      H.gridGirlsWalkFrac = Math.min(1, 1 - H.phaseTimer / 1.15);
      updatePreStartRevving(dt, false);
      if (H.phaseTimer <= 0) {
        H.gridGirlsWalkFrac = 1;
        H.phase = 'green_light';
        H.phaseTimer = H.greenDuration;
        H.tapeState.greenLight = true;
        window.SpeedwayModels.playSfx('green_light');
        addFloat('🟢 ZIELONE ŚWIATŁO! Sprzęgło [SPACJA] + Gaz [W], albo czekaj na strzał taśmy!', '#4ade80');
      }
      syncAudioToPlayer();
      return;
    }

    if (H.phase === 'green_light') {
      H.phaseTimer -= dt;
      const tapeTouchedBy = updatePreStartRevving(dt, true);
      if (tapeTouchedBy) {
        H.phase = 'stopped_incident';
        H.phaseTimer = 2.2;
        H.tapeState.status = 'broken';
        H.tapeState.greenLight = false;
        H.tapeState.exclusionBlink = true;
        const pr = H.geo.projectPoint(tapeTouchedBy.x, tapeTouchedBy.y);
        H.tapeState.brokenAtFrac = Math.max(0.1, Math.min(0.9, pr.laneFrac));
        excludeRider(tapeTouchedBy, 'T', 'Dotknięcie taśmy startowej!');
        return;
      }

      if (H.phaseTimer <= 0) {
        H.phase = 'racing';
        H.tapeState.status = 'rising';
        H.tapeState.lift = 0;
        H.tapeState.greenLight = true;
        window.SpeedwayModels.playSfx('tape_up');
        H.crowdState.excitement = 0.95;

        const pRider = H.riders.find(r => r.isPlayer && !r.excluded);
        if (pRider && pRider.rpm > 0.65) {
          pRider.clutchBoost = (pRider.rpm - 0.5) * 0.75 * pRider.bikeStats.clutchReaction;
          addFloat('⚡ ATOMOWY WYSTRZAŁ SPOD TAŚMY!', '#38bdf8');
        }
      }
      syncAudioToPlayer();
      return;
    }

    if (H.phase === 'stopped_incident') {
      H.phaseTimer -= dt;
      if (H.phaseTimer <= 0) {
        const remaining = H.riders.filter(r => !r.excluded);
        if (remaining.length === 0) finalizeHeatResults();
        else restartAfterTapeExclusion();
      }
      syncAudioToPlayer();
      return;
    }

    if (H.phase === 'racing') {
      H.raceClock += dt;
      if (H.tapeState.status === 'rising') {
        H.tapeState.lift += dt * 4.2;
        if (H.tapeState.lift >= 1) H.tapeState.status = 'up';
      }

      if (H.firstFinisherTime !== null && (H.raceClock - H.firstFinisherTime) > 15) {
        finalizeHeatResults();
      }
    }

    for (let i = 0; i < H.riders.length; i++) {
      const r = H.riders[i];
      if (r.excluded) continue;

      if (r.finished || H.phase === 'finished') {
        r.speed = Math.max(0, r.speed - 65 * dt);
        r.slideAngle *= Math.pow(0.08, dt);
        r.frontWheelSteer *= Math.pow(0.08, dt);
        const prEnd = H.geo.projectPoint(r.x, r.y);
        const lookPt = H.geo.getPointAtProgress(prEnd.lapFrac + 0.05, 0.5);
        r.velAngle = Math.atan2(lookPt.y - r.y, lookPt.x - r.x);
        r.bodyAngle = r.velAngle;
        r.x += Math.cos(r.velAngle) * r.speed * dt;
        r.y += Math.sin(r.velAngle) * r.speed * dt;
        continue;
      }

      updateSingleRiderPhysics(r, dt);
    }

    resolveRiderCollisions();

    if (H.phase === 'racing') {
      const activeRiders = H.riders.filter(r => !r.excluded);
      const maxLap = activeRiders.length ? Math.max(...activeRiders.map(r => r.lap)) : 1;
      if (maxLap >= TOTAL_LAPS && !H.flagMode) {
        H.flagMode = 'waving';
        H.crowdState.excitement = Math.max(H.crowdState.excitement, 0.9);
        addFloat('🏁 OSTATNIE OKRĄŻENIE — FLAGA W SZACHOWNICĘ!', '#f8fafc');
      }
      checkAllActiveFinished();
    }

    syncAudioToPlayer();
  }

  function updatePreStartRevving(dt, canCreepIntoTape) {
    let tapeOffender = null;

    for (const r of H.riders) {
      if (r.excluded) continue;

      if (r.isPlayer) {
        if (keys.up) r.rpm = Math.min(1.0, r.rpm + 1.55 * dt);
        else r.rpm = Math.max(0.22, r.rpm - 1.35 * dt);

        if (canCreepIntoTape && keys.up && !keys.clutch) {
          r.speed = Math.min(38, r.speed + 80 * dt);
          r.x += Math.cos(r.velAngle) * r.speed * dt;
          r.y += Math.sin(r.velAngle) * r.speed * dt;

          const pr = H.geo.projectPoint(r.x, r.y);
          if (pr.lapFrac < 0.15) {
            tapeOffender = r;
          }
        } else {
          r.speed = 0;
        }
      } else {
        r.rpm = canCreepIntoTape ? (0.74 + Math.sin(timeSec * 14 + r.id) * 0.12) : 0.35;
      }
    }
    return tapeOffender;
  }

  // =========================================================================
  // STABILNA FIZYKA MOTOCYKLA GRACZA ORAZ NIEZAWODNY PILOT PURE-PURSUIT DLA AI
  // =========================================================================
  function updateSingleRiderPhysics(r, dt) {
    const geo = H.geo;
    const surface = H.surface;
    const weather = H.weather;
    const stadium = H.stadium;

    r.prevX = r.x;
    r.prevY = r.y;

    const proj = geo.projectPoint(r.x, r.y);
    const localGrip = sampleDynamicGrip(H.gripGrid, surface, weather, proj.lapFrac, proj.laneFrac);

    const bankedMult = (proj.inTurn && stadium.bankedBonus && proj.laneFrac > 0.55) ? stadium.bankedBonus : 1.0;
    const baseMaxSpd = 166 * r.bikeStats.topSpeed * Math.pow(localGrip, 0.35) * bankedMult;

    // W naszym naprawionym układzie CCW (jazda ciągle W LEWO na ekranie Canvas Y-w-dół):
    // Obrót W LEWO (do wewnętrznego krawężnika / murawy!) to ZMNIEJSZANIE kąta `velAngle` (czyli `inwardSign = -1`)!
    // Sprawdzenie iloczynem wektorowym V x (-N):
    const inwardX = -proj.normalX;
    const inwardY = -proj.normalY;
    const crossInward = Math.cos(r.velAngle) * inwardY - Math.sin(r.velAngle) * inwardX;
    const inwardTurnSign = crossInward >= 0 ? 1 : -1;

    if (!r.isPlayer) {
      // =====================================================================
      // NIEZAWODNE AI RYWALI (WEKTOR PURE-PURSUIT + WYPRZEDZANIE + ŚLIZG)
      // Bot celuje w punkt na torze oddalony o ~6% długości owalu przed nim na wybranej ścieżce (0.24..0.78),
      // dzięki czemu ZAWSZE trzyma się pasa między kredą a bandą na każdym z 11 stadionów!
      // =====================================================================
      let throttle = 0.08;
      if (H.raceClock >= r.aiReactionDelay) {
        r.aiLaneTimer -= dt;
        if (r.aiLaneTimer <= 0) {
          r.aiLaneTimer = 0.55 + Math.random() * 0.85;
          let pref = r.aiStyle === 'curb' ? 0.25 : (r.aiStyle === 'wide' ? 0.76 : 0.48);

          // Sprawdź, czy przed botem nie jedzie wolniejszy rywal na tym samym pasie — jeśli tak, wybierz wolną ścieżkę do ataku!
          for (const other of H.riders) {
            if (other === r || other.excluded) continue;
            const dProg = other.totalProgress - r.totalProgress;
            if (dProg > 0 && dProg < 0.075) {
              const oProj = geo.projectPoint(other.x, other.y);
              if (Math.abs(oProj.laneFrac - proj.laneFrac) < 0.20) {
                pref = oProj.laneFrac > 0.46 ? 0.24 : 0.78;
              }
            }
          }
          r.aiPreferredLane = Math.max(0.22, Math.min(0.82, pref));
        }

        // Punkt celowania na torze przed botem
        const lookAheadFrac = proj.inTurn ? 0.055 : 0.07;
        const targetPt = geo.getPointAtProgress(proj.lapFrac + lookAheadFrac, r.aiPreferredLane);
        const desiredVelAngle = Math.atan2(targetPt.y - r.y, targetPt.x - r.x);
        const steerDiff = angleDiff(desiredVelAngle, r.velAngle);

        // Maksymalna prędkość skrętu ograniczona przyczepnością nawierzchni
        const maxSteerRate = (2.45 + localGrip * 0.95);
        const appliedTurnRate = Math.max(-maxSteerRate, Math.min(maxSteerRate, steerDiff * 4.8));
        r.velAngle += appliedTurnRate * dt;

        // Wizualny kąt ślizgu i kontry bota wynikający z aktualnego zacieśniania łuku
        const targetSlide = proj.inTurn ? Math.min(0.72, Math.max(0.18, Math.abs(appliedTurnRate) * 0.34)) : Math.abs(appliedTurnRate) * 0.14;
        r.slideAngle += (targetSlide - r.slideAngle) * 6.0 * dt;

        // Prędkość dopasowana do umiejętności AI (Easy ~ 0.80, Normal ~ 0.91, Pro ~ 1.00) i ciasnoty wirażu
        const cornerSlow = proj.inTurn ? (0.91 + (proj.laneFrac * 0.08)) : 1.0;
        throttle = Math.min(1.0, (0.83 + r.aiSkill * 0.16) * cornerSlow);
      }

      const accelForce = 122 * r.bikeStats.accel * localGrip;
      const targetSpeed = throttle * baseMaxSpd;
      if (targetSpeed > r.speed) r.speed += Math.min(targetSpeed - r.speed, accelForce * dt);
      else r.speed = Math.max(0, r.speed - 52 * dt);

      r.rpm = Math.max(0.25, Math.min(1.0, r.speed / Math.max(1, baseMaxSpd)));
      r.bodyAngle = r.velAngle + inwardTurnSign * (r.slideAngle * 0.72);
      r.frontWheelSteer = -inwardTurnSign * (r.slideAngle * 0.85);
      r.lean = Math.min(1, r.slideAngle * 1.2);
    } else {
      // =====================================================================
      // FIZYKA MOTOCYKLA GRACZA (KONTRA PRO LUB ASYSTENT ŚCIEŻKI)
      // =====================================================================
      const clutchHeld = keys.clutch && H.raceClock < 1.5;
      // Gdy nie wciskasz nic, motocykl toczy się na pół-gazie; W = pełny ogień, S = przymknięcie manetki przed ciasnym wejściem!
      const throttle = clutchHeld ? 0.12 : (keys.up ? 1.0 : (keys.down ? 0.05 : 0.52));

      if (r.clutchBoost > 0) {
        r.speed += r.clutchBoost * 220 * dt;
        r.clutchBoost = Math.max(0, r.clutchBoost - 1.8 * dt);
      }

      if (controlStyle === 'authentic') {
        // KONTRA PRO:
        // Wciskasz PRAWO (D / →): zakładasz kontrę w prawo, zarzucasz tył na zewnątrz i motocykl skręca W LEWO wokół łuku!
        // Wciskasz LEWO (A / ←): prostujesz uślizg (na prostej pozwala lekko zjechać do wewnętrznej kredy)
        if (keys.right) {
          const buildRate = (2.25 + throttle * 0.75) / Math.max(0.8, r.bikeStats.cornerStability);
          r.slideAngle = Math.min(0.88, r.slideAngle + buildRate * dt);
        } else if (keys.left) {
          r.slideAngle = Math.max(-0.14, r.slideAngle - 2.6 * dt);
        } else {
          // Łagodne wygaszanie kontry po puszczeniu klawisza (w łuku pod gazem ślizg trzyma chwilę dłużej, by nie rzucało!)
          const decay = proj.inTurn && throttle > 0.45 ? 1.15 : 2.6;
          r.slideAngle *= Math.pow(Math.exp(-decay), dt);
        }

        const speedFactor = Math.min(1.0, r.speed / 85);
        const turnRate = r.slideAngle * (1.72 * localGrip * (0.6 + 0.4 * throttle)) * speedFactor;
        r.velAngle += inwardTurnSign * turnRate * dt;

        // Na prostej, gdy motocykl jedzie prosto (bez założonego ślizgu), A/D pozwala płynnie wybrać ścieżkę pod krawężnik lub pod bandę
        if (!proj.inTurn && Math.abs(r.slideAngle) < 0.16) {
          if (keys.left) r.velAngle += inwardTurnSign * 0.85 * dt;
          if (keys.right) r.velAngle -= inwardTurnSign * 0.85 * dt;
        }
      } else {
        // TRYB ASYSTENTA ŚCIEŻKI (ARCADE):
        // Motocykl sam składa się w ślizg wzdłuż krzywizny owalu, a gracz klawiszami LEWO (←/A) zacieśnia do kredy, a PRAWO (→/D) napędza szeroko pod bandę!
        let targetLane = proj.laneFrac;
        if (keys.left) targetLane = Math.max(0.14, proj.laneFrac - 0.36);
        else if (keys.right) targetLane = Math.min(0.88, proj.laneFrac + 0.36);

        const lookPt = geo.getPointAtProgress(proj.lapFrac + 0.055, targetLane);
        const desiredAng = Math.atan2(lookPt.y - r.y, lookPt.x - r.x);
        const diff = angleDiff(desiredAng, r.velAngle);
        const maxRate = 2.6 + localGrip * 0.9;
        const applied = Math.max(-maxRate, Math.min(maxRate, diff * 5.0));
        r.velAngle += applied * dt;

        const targetSlide = proj.inTurn ? Math.min(0.76, 0.38 + (keys.left ? 0.18 : 0)) : Math.abs(applied) * 0.15;
        r.slideAngle += (targetSlide - r.slideAngle) * 6.0 * dt;
      }

      // Delikatna stabilizacja równoległości na prostej, gdy gracz nie dotyka kierownicy
      if (!proj.inTurn && !keys.left && !keys.right && Math.abs(r.slideAngle) < 0.12) {
        const tangAng = Math.atan2(proj.tangentY, proj.tangentX);
        r.velAngle += angleDiff(tangAng, r.velAngle) * 2.5 * dt;
      }

      const accelForce = 128 * r.bikeStats.accel * localGrip;
      const slideDrag = 1 - Math.min(0.22, Math.abs(r.slideAngle) * (surface.outsideBoost > 1.1 && proj.laneFrac > 0.60 ? 0.08 : 0.18));
      const targetSpeed = throttle * baseMaxSpd * slideDrag;

      if (targetSpeed > r.speed) r.speed += Math.min(targetSpeed - r.speed, accelForce * dt);
      else r.speed = Math.max(0, r.speed - (52 + Math.abs(r.slideAngle) * 32) * surface.slideFriction * dt);

      r.rpm = Math.max(0.22, Math.min(1.0, (r.speed / Math.max(1, baseMaxSpd)) * 0.75 + throttle * 0.25));
      r.bodyAngle = r.velAngle + inwardTurnSign * (r.slideAngle * 0.74);
      r.frontWheelSteer = -inwardTurnSign * (r.slideAngle * 0.88);
      r.lean = Math.min(1, Math.max(0, r.slideAngle * 1.25));

      // Balans równowagi (głównie na Torze Lodowym i przy ekstremalnym przetrzymaniu kontry!)
      const maxSafeSlide = surface.isIce ? 0.68 : (0.83 * r.bikeStats.cornerStability);
      const overSlide = Math.max(0, Math.abs(r.slideAngle) - maxSafeSlide * (1 - weather.balancePenalty * 0.3));
      if (overSlide > 0 && r.speed > 80) {
        r.balanceLoad += overSlide * (2.6 + surface.balanceDifficulty * 2.2) * dt;
      } else {
        r.balanceLoad = Math.max(0, r.balanceLoad - 2.2 * dt);
      }

      if (r.balanceLoad >= 1.06) {
        spawnRoostParticles(r.x, r.y, r.velAngle + Math.PI, 18, surface, surface.isIce);
        excludeRider(r, 'U', surface.isIce ? 'Uślizg kolców na tafli lodowej — upadek!' : 'Przeciągnięta kontra — wywrotka na łuku!');
        return;
      }
    }

    // Przemieszczenie i ślady na torze
    r.x += Math.cos(r.velAngle) * r.speed * dt;
    r.y += Math.sin(r.velAngle) * r.speed * dt;

    const newProj = geo.projectPoint(r.x, r.y);

    if (r.speed > 16 && newProj.offsetFromCurb >= -3 && newProj.offsetFromCurb <= geo.trackWidth + 3) {
      const slideNorm = Math.min(1, Math.abs(r.slideAngle) * 1.4);
      H.trackLayer.stampTireMark(r.prevX, r.prevY, r.x, r.y, r.bodyAngle, slideNorm, weather.wearMult);
      addGripWear(H.gripGrid, surface, weather, newProj.lapFrac, newProj.laneFrac, dt);

      if (Math.random() < (0.28 + slideNorm * 0.6) * surface.roostAmount) {
        const rearX = r.x - Math.cos(r.bodyAngle) * 10;
        const rearY = r.y - Math.sin(r.bodyAngle) * 10;
        spawnRoostParticles(rearX, rearY, r.bodyAngle + Math.PI, slideNorm > 0.45 ? 2 : 1, surface, false);
      }
    }

    // =========================================================================
    // KONTROLA KRAWĘŻNIKA („KREDY”) ORAZ BANDY — UCZCIWA I GRYWALNA!
    // =========================================================================
    // 1) Wewnętrzna kreda: lekkie najechanie kołem na krawężnik (0 .. -7.5 jedn.) podbija i lekko spowalnia z ostrzeżeniem;
    //    dopiero głęboki wjazd oboma kołami na trawnik (< -7.5 jedn. przez >0.45 s lub ostre ścięcie <-18 jedn.) wyklucza ('W')!
    if (newProj.offsetFromCurb < -1.5) {
      r.speed *= Math.pow(0.62, dt);
      if (newProj.offsetFromCurb < -7.5) {
        r.offTrackTimer += dt;
        if (r.isPlayer) addFloat('⚠️ WRACAJ NA TOR — OBIE OPONY ZA KREDĄ!', '#facc15');
        if (r.offTrackTimer >= 0.48 || newProj.offsetFromCurb < -19) {
          excludeRider(r, 'W', 'Przekroczenie wewnętrznej linii toru oboma kołami!');
          return;
        }
      }
    } else {
      r.offTrackTimer = Math.max(0, r.offTrackTimer - dt * 3.0);
    }

    // 2) Zewnętrzna banda:
    const maxOffset = geo.trackWidth - 3.5;
    if (newProj.offsetFromCurb > maxOffset) {
      const hitCos = Math.cos(r.velAngle) * newProj.normalX + Math.sin(r.velAngle) * newProj.normalY;
      const impactSpeed = r.speed * Math.max(0, hitCos);

      const pen = newProj.offsetFromCurb - maxOffset;
      r.x -= newProj.normalX * (pen + 1.0);
      r.y -= newProj.normalY * (pen + 1.0);

      const hasAirCushion = stadium.airFence && newProj.inTurn === 1;
      const crashThreshold = hasAirCushion ? 128 : 96; // wyższy próg, żeby lekkie oparcie o bandę na szerokiej dawało iskry, a nie od razu koniec gry!

      window.SpeedwayModels.playSfx('fence_hit');
      spawnRoostParticles(r.x, r.y, r.velAngle + Math.PI, 9, surface, true);

      if (impactSpeed > crashThreshold) {
        excludeRider(r, 'U', hasAirCushion ? 'Czołowe uderzenie w dmuchaną bandę!' : 'Ostre uderzenie w drewnianą bandę — upadek!');
        return;
      } else {
        const tangAng = Math.atan2(newProj.tangentY, newProj.tangentX);
        r.velAngle = tangAng + inwardTurnSign * 0.06;
        r.speed *= hasAirCushion ? 0.78 : 0.64;
        r.slideAngle *= 0.5;
        H.crowdState.excitement = Math.min(1.35, H.crowdState.excitement + 0.22);
        if (r.isPlayer && impactSpeed > 32) {
          addFloat(hasAirCushion ? '💥 OPARCIE O DMUCHANĄ BANDĘ!' : '💥 OTARCIE O DECHY — STRATA PĘDU!', '#fb923c');
        }
      }
    }

    // 3) Zliczanie okrążeń (CCW)
    let dFrac = newProj.lapFrac - r.lastLapFrac;
    if (dFrac > 0.5) dFrac -= 1.0;
    if (dFrac < -0.5) dFrac += 1.0;

    const prevTotal = r.totalProgress;
    r.totalProgress += dFrac;
    r.lastLapFrac = newProj.lapFrac;

    const newLap = Math.floor(r.totalProgress) + 1;
    if (newLap > r.lap && newLap >= 1) {
      r.lap = newLap;
      if (r.lap > TOTAL_LAPS && !r.finished) {
        r.finished = true;
        r.finishTime = H.raceClock;
        if (H.firstFinisherTime === null) H.firstFinisherTime = H.raceClock;
        r.place = H.riders.filter(x => x.finished && !x.excluded).length;
        H.crowdState.excitement = Math.min(1.4, H.crowdState.excitement + 0.4);
      } else if (r.isPlayer && r.lap > 1 && r.lap <= TOTAL_LAPS && Math.floor(prevTotal) + 1 < r.lap) {
        addFloat(`⏱️ OKRĄŻENIE ${r.lap} / ${TOTAL_LAPS}`, '#38bdf8');
      }
    }
  }

  function resolveRiderCollisions() {
    const minDist = 14.0;
    for (let i = 0; i < H.riders.length; i++) {
      const a = H.riders[i];
      if (a.excluded || a.finished) continue;

      for (let j = i + 1; j < H.riders.length; j++) {
        const b = H.riders[j];
        if (b.excluded || b.finished) continue;

        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);

        if (dist > 0.001 && dist < minDist) {
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = (minDist - dist) * 0.55;

          a.x -= nx * overlap;
          a.y -= ny * overlap;
          b.x += nx * overlap;
          b.y += ny * overlap;

          const relSpeed = Math.abs(a.speed - b.speed);
          const avgSpd = (a.speed + b.speed) * 0.5;
          a.speed = avgSpd * 0.97;
          b.speed = avgSpd * 0.97;

          if (relSpeed > 15 || Math.random() < 0.22) {
            window.SpeedwayModels.playSfx('bike_clash');
            spawnRoostParticles((a.x + b.x) * 0.5, (a.y + b.y) * 0.5, a.velAngle + Math.PI, 4, H.surface, true);
            H.crowdState.excitement = Math.min(1.35, H.crowdState.excitement + 0.16);
          }
        }
      }
    }
  }

  // =========================================================================
  // DYNAMICZNA KAMERA POŚCIGOWA Z DUŻYM ZOOMEM (KONIEC Z MIKROSKOPIJNYM TOREM!)
  // =========================================================================
  function updateCameraFollow(dt) {
    if (!H || !canvas) return;
    const cw = canvas.width;
    const ch = canvas.height;
    const availW = cw - 20;
    const availH = ch - 84;

    const overviewZoom = Math.min(
      availW / (H.geo.worldHalfW * 2),
      availH / (H.geo.worldHalfH * 2)
    );

    // Jeśli gracz żyje — kamera śledzi gracza; jeśli gracz odpadł — śledzi lidera biegu!
    const p = H.riders.find(r => r.isPlayer && !r.excluded)
      || H.riders.find(r => !r.excluded)
      || H.riders[0];

    if (cameraMode === 'follow' && H.phase !== 'finished') {
      // W kamerze pościgowej przybliżamy widok ponad 2.2-krotnie względem całego stadionu!
      const targetZoom = Math.max(overviewZoom * 2.25, Math.min(cw / 310, ch / 215));
      // Lekkie wyprzedzenie kamery przed przednie koło motocykla, żeby widzieć wiraż przed sobą!
      const lookLead = Math.min(58, p.speed * 0.34);
      const targetX = p.x + Math.cos(p.velAngle) * lookLead;
      const targetY = p.y + Math.sin(p.velAngle) * lookLead;

      camX += (targetX - camX) * Math.min(1, 7.5 * dt);
      camY += (targetY - camY) * Math.min(1, 7.5 * dt);
      camZoom += (targetZoom - camZoom) * Math.min(1, 6.0 * dt);
    } else {
      camX += (0 - camX) * Math.min(1, 5.0 * dt);
      camY += (0 - camY) * Math.min(1, 5.0 * dt);
      camZoom += (overviewZoom - camZoom) * Math.min(1, 5.0 * dt);
    }
  }

  function syncAudioToPlayer() {
    if (!H) return;
    const p = H.riders.find(r => r.isPlayer) || H.riders[0];
    const isAct = running && !paused && H.phase !== 'finished' && !p.excluded;
    window.SpeedwayModels.updateContinuousAudio(
      isAct,
      p ? p.rpm : 0,
      p ? Math.min(1, Math.abs(p.slideAngle)) : 0,
      H.crowdState.excitement
    );
  }

  function renderScene() {
    if (!ctx || !canvas || !H) return;
    const M = window.SpeedwayModels;
    const cw = canvas.width;
    const ch = canvas.height;

    ctx.clearRect(0, 0, cw, ch);

    ctx.save();
    ctx.translate(cw * 0.5, 48 + (ch - 82) * 0.5);
    ctx.scale(camZoom, camZoom);
    ctx.translate(-camX, -camY);

    M.drawStadiumBase(ctx, H.geo, H.crowd, H.surface, H.weather, timeSec, H.crowdState, {
      scoreBanner: H.scoreBanner
    });

    M.drawTrackAndFences(ctx, H.geo, H.trackLayer);
    M.drawGridGirls(ctx, H.geo, H.heatNumber, H.gridGirlsWalkFrac, timeSec, H.weather.rainIntensity > 0);

    const drawOrder = [...H.riders].sort((a, b) => (a.isPlayer ? 1 : 0) - (b.isPlayer ? 1 : 0));
    for (const r of drawOrder) {
      if (r.excluded && r.excludeCode === 'T' && H.phase !== 'stopped_incident') continue;
      M.drawRiderBike(ctx, r, !!H.surface.isIce, timeSec);
    }

    M.drawStartingTape(ctx, H.geo, H.tapeState, timeSec);
    M.drawCheckeredFlag(ctx, H.geo, H.flagMode, timeSec);
    M.drawParticlesAndWeather(ctx, H.geo, H.particles, H.weather, timeSec);

    ctx.restore();

    drawRaceHud(cw, ch);
  }

  function drawRaceHud(cw, ch) {
    ctx.save();

    // 1. Górna belka telewizyjna (rozdzielone 3 kolumny, zero nachodzenia tekstu!)
    ctx.fillStyle = 'rgba(10, 15, 28, 0.90)';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(10, 8, cw - 20, 38, 10);
    ctx.fill();
    ctx.stroke();

    const activeLaps = H.riders.filter(r => !r.excluded).map(r => Math.max(1, Math.min(TOTAL_LAPS, r.lap)));
    const leadLap = activeLaps.length ? Math.max(...activeLaps) : 1;

    ctx.textBaseline = 'middle';
    ctx.font = 'bold 13px Inter, system-ui, sans-serif';
    ctx.fillStyle = '#facc15';
    ctx.textAlign = 'left';
    const stShort = H.stadium.name.length > 22 ? H.stadium.name.slice(0, 21) + '…' : H.stadium.name;
    ctx.fillText(`BIEG ${H.heatNumber} • ${stShort}`, 22, 27);

    ctx.fillStyle = '#e2e8f0';
    ctx.textAlign = 'center';
    const lapTxt = H.phase === 'finished' ? 'META' : (H.phase === 'racing' ? `OKR. ${leadLap}/${TOTAL_LAPS}` : 'POD TAŚMĄ');
    ctx.fillText(`${lapTxt}  •  ⏱️ ${H.raceClock.toFixed(2)}s`, cw * 0.42, 27);

    // Kolejność 4 zawodników po prawej
    const liveOrder = [...H.riders].sort((a, b) => {
      if (a.excluded !== b.excluded) return a.excluded ? 1 : -1;
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished !== b.finished) return a.finished ? -1 : 1;
      return b.totalProgress - a.totalProgress;
    });

    let rx = cw - 20;
    ctx.textAlign = 'right';
    for (let i = liveOrder.length - 1; i >= 0; i--) {
      const r = liveOrder[i];
      const tag = r.excluded ? `(${r.excludeCode})` : `${i + 1}.`;
      const shortName = r.isPlayer ? 'TY' : r.name.split(' ').pop().slice(0, 7);
      const label = `${tag}${shortName}`;

      ctx.font = r.isPlayer ? 'bold 12px Inter, sans-serif' : '600 11.5px Inter, sans-serif';
      const tw = ctx.measureText(label).width;

      ctx.fillStyle = r.excluded ? '#fb7185' : (r.isPlayer ? '#fde047' : '#cbd5e1');
      ctx.fillText(label, rx, 27);

      ctx.fillStyle = r.helmetHex;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(rx - tw - 7, 27, 4.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      rx -= (tw + 21);
    }

    // 2. MINI-RADAR CAŁEGO OWALU W PRAWYM DOLNYM ROGU (gdy aktywna jest bliska kamera pościgowa!)
    if (cameraMode === 'follow') {
      const mw = 138, mh = 86;
      const mx = cw - mw - 16, my = ch - mh - 42;
      ctx.fillStyle = 'rgba(9, 14, 26, 0.82)';
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(mx, my, mw, mh, 10);
      ctx.fill();
      ctx.stroke();

      const mScale = Math.min((mw - 20) / (H.geo.worldHalfW * 2), (mh - 16) / (H.geo.worldHalfH * 2)) * 1.22;
      ctx.save();
      ctx.translate(mx + mw * 0.5, my + mh * 0.5);
      ctx.scale(mScale, mScale);

      ctx.strokeStyle = 'rgba(226, 232, 240, 0.45)';
      ctx.lineWidth = 14;
      ctx.beginPath();
      const pts = H.geo.innerContour;
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.closePath();
      ctx.stroke();

      for (const r of H.riders) {
        if (r.excluded) continue;
        ctx.fillStyle = r.helmetHex;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.isPlayer ? 22 : 16, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 3. Dolny pasek telemetrii (skrócony tekst po lewej, żeby nigdy nie wchodził na prędkościomierz po prawej!)
    const p = H.riders.find(r => r.isPlayer);
    if (p) {
      ctx.fillStyle = 'rgba(10, 15, 28, 0.88)';
      ctx.beginPath();
      ctx.roundRect(10, ch - 32, cw - 20, 24, 8);
      ctx.fill();

      ctx.font = '600 11.5px Inter, system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#94a3b8';
      const ctrlName = controlStyle === 'authentic' ? 'KONTRA PRO (D/→ w łuku = ślizg w lewo)' : 'ASYSTENT (A/← Kreda • D/→ Szeroka)';
      ctx.fillText(`⚙️ ${ctrlName} • ${H.surface.name}`, 20, ch - 20);

      const kph = Math.round(p.speed * 0.65);
      const slideDeg = Math.round(Math.max(0, p.slideAngle) * 57.3);
      ctx.textAlign = 'right';
      ctx.fillStyle = p.balanceLoad > 0.72 ? '#fb7185' : '#38bdf8';
      ctx.fillText(`${kph} km/h  •  Ślizg: ${slideDeg}°  •  RPM: ${Math.round(p.rpm * 100)}%`, cw - 20, ch - 20);
    }

    // 4. Komunikaty na środku
    ctx.textAlign = 'center';
    H.floats.forEach((fl, idx) => {
      ctx.globalAlpha = Math.max(0, Math.min(1, fl.life));
      ctx.font = 'bold 14.5px Inter, system-ui, sans-serif';
      const tw = ctx.measureText(fl.text).width + 24;
      const fy = 68 + idx * 27 - fl.yOffset * 0.2;
      ctx.fillStyle = 'rgba(9, 13, 24, 0.82)';
      ctx.beginPath();
      ctx.roundRect(cw * 0.5 - tw * 0.5, fy - 12, tw, 24, 7);
      ctx.fill();

      ctx.fillStyle = fl.color;
      ctx.fillText(fl.text, cw * 0.5, fy);
    });

    ctx.restore();
  }

  function loop(now) {
    if (!running || paused) return;
    const dt = Math.min(0.04, Math.max(0.001, (now - lastTs) / 1000));
    lastTs = now;

    updateHeat(dt);
    renderScene();

    rafId = requestAnimationFrame(loop);
  }

  function togglePause(forceState) {
    if (!running || !H) return false;
    paused = typeof forceState === 'boolean' ? forceState : !paused;
    syncAudioToPlayer();
    if (!paused) {
      lastTs = performance.now();
      rafId = requestAnimationFrame(loop);
    } else {
      renderScene();
    }
    return paused;
  }

  function stopEngine() {
    running = false;
    paused = false;
    if (rafId) cancelAnimationFrame(rafId);
    window.SpeedwayModels.updateContinuousAudio(false, 0, 0, 0);
  }

  return {
    init,
    resizeCanvas,
    startHeat,
    togglePause,
    stopEngine,
    isPaused: () => paused,
    isRunning: () => running,
    getActiveHeat: () => H,
    getHeatSummary,
    setControlStyle,
    getControlStyle,
    toggleCameraMode,
    getCameraMode,
    createGripGrid
  };
})();
