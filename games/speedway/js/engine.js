// Silnik fizyki żużlowej 2D (dt), sędzia, taśma startowa, zakaz wyjazdu za kredę, kolizje, AI i HUD wyścigu
window.SpeedwayEngine = (function () {
  const TOTAL_LAPS = 4;

  let canvas = null;
  let ctx = null;
  let rafId = null;
  let lastTs = 0;

  // Sterowanie klawiaturą / dotykiem:
  // up = Gaz, down = Przymknięcie gazu, right = Kontra w prawo / wyniesienie na szeroką, left = Dociśnięcie do kredy / wyprostowanie, clutch = Sprzęgło na starcie (Spacja)
  const keys = { up: false, down: false, left: false, right: false, clutch: false };
  window.SpeedwayKeys = keys;

  // Tryb sterowania ślizgiem:
  // 'authentic' — Prawdziwa Kontra Żużlowa (w łuku wciskasz PRAWO [D/→], by zarzucić tył i złamać motocykl do jazdy w LEWO!)
  // 'arcade'    — Intuicyjne Ścieżki (LEWO [A/←] = zacieśnij do krawężnika, PRAWO [D/→] = wyjedź szeroko pod bandę, kontra wizualna automatyczna)
  let controlStyle = localStorage.getItem('speedway_ctrl_style') || 'authentic';

  let running = false;
  let paused = false;
  let timeSec = 0;

  // Aktywny stan biegu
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
    const w = Math.max(640, Math.round((rect.width || 860) * dpr));
    const h = Math.max(420, Math.round((rect.height || 540) * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  }

  // Pomocnicza normalizacja różnicy kątów do [-PI, +PI]
  function angleDiff(target, current) {
    let d = (target - current) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return d;
  }

  // Siatka przyczepności toru (32 sektory wzdłuż owalu x 5 pasów od kredy do bandy)
  // W miarę jazdy środek się wyślizguje, a pod bandą odkłada się luźny odsyp („kopa”), który coraz mocniej napędza!
  function createGripGrid(surface) {
    const sectors = 32;
    const lanes = 5;
    const grid = [];
    for (let s = 0; s < sectors; s++) {
      const row = [];
      for (let l = 0; l < lanes; l++) {
        // l=0 kreda, l=2 środek, l=4 szeroka pod bandą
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

    // Środek wyjeżdża się i traci nieco przyczepności, za to odsyp na pasach 3-4 zyskuje ciąg (poza betonem i lodem)
    let wearEffect = 1.0;
    if (!surface.isIce) {
      if (lIdx === 1 || lIdx === 2) wearEffect = Math.max(0.87, 1.0 - cell.wear * 0.045);
      else if (lIdx >= 3 && surface.outsideBoost > 1.0) wearEffect = Math.min(1.12, 1.0 + cell.wear * 0.03);
    } else {
      // Na lodzie porysowana kolcami koleina lekko traci gładkie trzymanie
      wearEffect = Math.max(0.88, 1.0 - cell.wear * 0.035);
    }

    return cell.grip * wearEffect * weather.gripMult;
  }

  function addGripWear(gripGrid, surface, weather, lapFrac, laneFrac, dt) {
    const sIdx = Math.max(0, Math.min(gripGrid.sectors - 1, Math.floor(((lapFrac % 1) + 1) % 1 * gripGrid.sectors)));
    const lIdx = Math.max(0, Math.min(gripGrid.lanes - 1, Math.floor(Math.max(0, Math.min(0.999, laneFrac)) * gripGrid.lanes)));
    gripGrid.grid[sIdx][lIdx].wear = Math.min(3.0, gripGrid.grid[sIdx][lIdx].wear + dt * surface.wearRate * weather.wearMult * 0.65);
  }

  // =========================================================================
  // KONFIGURACJA I START BIEGU (4 ZAWODNIKÓW NA POLACH A, B, C, D)
  // =========================================================================
  // heatConfig:
  // {
  //   heatNumber: 1..20,
  //   stadiumId, surfaceId, weatherId,
  //   homeTeam, awayTeam, scoreBanner,
  //   persistentTrackLayer (opcjonalnie ten sam offscreen Canvas przez cały mecz, żeby ślady zostawały z biegu na bieg!),
  //   persistentGripGrid,
  //   riders: [ { name, isPlayer, gate (0..3), helmetColorIdx (0..3), teamId, teamColor, teamAccent, bikeStats, aiSkill, aiStyle } ]
  // }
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

    // Jeśli to kolejny bieg tego samego meczu/turnieju na tym samym torze, zachowujemy wyjeżdżone ślady!
    const trackLayer = heatConfig.persistentTrackLayer || M.createTrackLayer(geo, surface);
    const gripGrid = heatConfig.persistentGripGrid || createGripGrid(surface);
    const crowd = heatConfig.persistentCrowd || M.buildCrowd(geo, homeTeam, awayTeam);

    const riders = heatConfig.riders.map((rc, idx) => {
      const gate = rc.gate ?? idx; // 0 = przy kredzie (Pole 1), 3 = pod bandą (Pole 4)
      const helm = D.HELMET_COLORS[rc.helmetColorIdx ?? gate];
      const laneFrac = 0.14 + gate * 0.235; // rozmieszczenie na 4 polach startowych

      // Ustawiamy motocykle tuż przed taśmą startową (taśma jest na u = 0.34 dolnej prostej; motocykle stoją na u = 0.312, przodem w lewo!)
      const spawnPt = geo.sampleAtOffset('bottom', 0.308, laneFrac * geo.trackWidth);
      const stats = rc.bikeStats || { accel: 1.0, topSpeed: 1.0, clutchReaction: 1.0, cornerStability: 1.0 };

      // Styl jazdy AI: 'curb' (trzyma krawężnik), 'wide' (lubi napędzać się pod bandą), 'balanced' (szuka wolnej ścieżki)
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
        aiSkill: rc.aiSkill ?? 0.88, // 0.70 .. 1.06
        aiStyle,
        aiReactionDelay: (0.07 + Math.random() * 0.15) / Math.max(0.8, stats.clutchReaction * (rc.aiSkill ?? 0.9)),
        aiPreferredLane: aiStyle === 'curb' ? 0.17 : (aiStyle === 'wide' ? 0.77 : 0.44),
        aiLaneTimer: 0.6 + Math.random() * 1.2,

        // Fizyka pozycji i ruchu
        x: spawnPt.x,
        y: spawnPt.y,
        prevX: spawnPt.x,
        prevY: spawnPt.y,
        velAngle: spawnPt.tangentAngle,  // kierunek wektora prędkości (jazda CCW)
        bodyAngle: spawnPt.tangentAngle, // kąt ramy motocykla
        slideAngle: 0,                   // kąt uślizgu tylnego koła (dodatni = tył na zewnątrz, przód do kredy!)
        frontWheelSteer: 0,              // skręt kierownicy (dodatni = KONTRA W PRAWO!)
        lean: 0,                         // złożenie motocykla
        speed: 0,
        rpm: 0.22,                       // obroty silnika 0..1
        clutchBoost: 0,                  // bonus za idealny strzał ze sprzęgła
        balanceLoad: 0,                  // obciążenie równowagi (-1..+1, przekroczenie 1.0 = uślizg i upadek!)
        offTrackTimer: 0,                // czas oboma kołami za wewnętrzną kredą na murawie

        // Postęp okrążenia i wyniki
        lap: 0,                          // 0 przed linią startu, 1..4 w trakcie, 5 = ukończył 4 okrążenia
        lastLapFrac: 0.985,              // tuż przed linią s=0
        totalProgress: -0.015,
        finished: false,
        finishTime: null,
        excluded: false,
        excludeCode: null,               // 'T' (taśma), 'W' (wyjazd za kredę), 'U' (upadek)
        excludeReason: '',
        crashed: false,
        points: 0
      };
    });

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

      // Fazy biegu:
      // 'grid_girls' (2.4s prezentacji tablicy z numerem biegu) ->
      // 'girls_walkoff' (1.3s schodzenia na murawę) ->
      // 'green_light' (losowe 1.3..2.3s napięcia pod taśmą!) ->
      // 'racing' (4 okrążenia walki) ->
      // 'stopped_incident' (przerwanie biegu po zerwaniu taśmy -> restart w 3 bez wykluczonego!) ->
      // 'finished' (koniec biegu i rozdanie punktów 3-2-1-0)
      phase: 'grid_girls',
      phaseTimer: 2.3,
      greenDuration: 1.35 + Math.random() * 1.05,
      raceClock: 0,
      firstFinisherTime: null,
      gridGirlsWalkFrac: 0,
      tapeState: { status: 'down', lift: 0, greenLight: false, exclusionBlink: false, brokenAtFrac: 0.5 },
      flagMode: null,
      crowdState: { excitement: 0.3, waveActive: stadium.tier === 'national' || stadium.tier === 'club' },
      winnerRecorded: false
    };

    running = true;
    paused = false;
    M.startContinuousAudio();
    M.playSfx('siren');
    addFloat(`🏁 BIEG ${H.heatNumber} — PODPROWADZAJĄCE NA TORZE!`, '#facc15');

    lastTs = performance.now();
    rafId = requestAnimationFrame(loop);

    return { trackLayer, gripGrid, crowd };
  }

  function restartAfterTapeExclusion() {
    if (!H) return;
    const geo = H.geo;

    H.riders.forEach((r) => {
      if (r.excluded) {
        // Wykluczony za taśmę zjeżdża do parku maszyn (poza tor na murawę)
        r.x = 0;
        r.y = 36;
        r.speed = 0;
        return;
      }
      const laneFrac = 0.14 + r.gate * 0.235;
      const spawnPt = geo.sampleAtOffset('bottom', 0.308, laneFrac * geo.trackWidth);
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
      r.lastLapFrac = 0.985;
      r.totalProgress = -0.015;
    });

    H.phase = 'green_light';
    H.greenDuration = 1.25 + Math.random() * 0.95;
    H.phaseTimer = H.greenDuration;
    H.gridGirlsWalkFrac = 1.0;
    H.tapeState = { status: 'down', lift: 0, greenLight: true, exclusionBlink: false, brokenAtFrac: 0.5 };
    window.SpeedwayModels.playSfx('green_light');
    addFloat('🟢 POWTÓRKA STARTU — TRZYMAJ SPRZĘGŁO [SPACJA] LUB CZEKAJ NA TAŚMĘ!', '#4ade80');
  }

  function addFloat(text, color = '#facc15') {
    if (!H) return;
    H.floats.push({ text, color, life: 2.1, yOffset: 0 });
  }

  function spawnRoostParticles(x, y, backAngle, count, surface, isSpark = false) {
    if (!H) return;
    for (let i = 0; i < count; i++) {
      if (H.particles.length > 260) H.particles.shift();
      const spread = (Math.random() - 0.5) * 0.75;
      const spd = (isSpark ? 75 : 38) + Math.random() * 68;
      H.particles.push({
        x: x + (Math.random() - 0.5) * 3,
        y: y + (Math.random() - 0.5) * 3,
        vx: Math.cos(backAngle + spread) * spd,
        vy: Math.sin(backAngle + spread) * spd,
        size: isSpark ? (1.4 + Math.random() * 1.6) : (1.8 + Math.random() * 2.8),
        alpha: isSpark ? 0.95 : 0.72,
        decay: isSpark ? 2.4 : 1.25,
        color: isSpark
          ? (Math.random() > 0.5 ? '#fde047' : '#f97316')
          : (surface.isIce ? '#e0f2fe' : (Math.random() > 0.45 ? surface.colorGroove : surface.colorCushion))
      });
    }
  }

  // =========================================================================
  // WYKLUCZENIA REGULAMINOWE ('T' = TAŚMA, 'W' = WYJAZD ZA KREDĘ, 'U' = UPADEK)
  // =========================================================================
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
    H.crowdState.excitement = Math.min(1.4, H.crowdState.excitement + 0.55);

    const tag = rider.isPlayer ? '❌ WYKLUCZENIE!' : `⚠️ ${rider.name}:`;
    addFloat(`${tag} ${reasonText} (${code})`, '#fb7185');

    // Jeśli wszyscy 4 odpadli albo wszyscy pozostali na torze już ukończyli bieg — kończymy!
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

    // Klasyfikacja żużlowa: najpierw ci, którzy ukończyli 4 okrążenia (wg czasu mety / postępu), wykluczeni mają 0 pkt!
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
      }, 1900);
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

  // =========================================================================
  // PĘTLA SYMULACJI FIZYKI (START, TAŚMA, ŚLIZG Z KONTRĄ, KREDA, BANDA, AI)
  // =========================================================================
  function updateHeat(dt) {
    if (!H) return;
    timeSec += dt;

    // 1. Wygaszanie cząsteczek szprycy i komunikatów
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

    // Relaksacja emocji tłumu do bazowego szumu
    H.crowdState.excitement = Math.max(0.24, H.crowdState.excitement - 0.18 * dt);

    // 2. MASZYNA STANÓW PRZEDSTARTOWYCH (PODPROWADZAJĄCE -> ZIELONE ŚWIATŁO -> TAŚMA!)
    if (H.phase === 'grid_girls') {
      H.phaseTimer -= dt;
      updatePreStartRevving(dt, false);
      if (H.phaseTimer <= 0) {
        H.phase = 'girls_walkoff';
        H.phaseTimer = 1.25;
      }
      syncAudioToPlayer();
      return;
    }

    if (H.phase === 'girls_walkoff') {
      H.phaseTimer -= dt;
      H.gridGirlsWalkFrac = Math.min(1, 1 - H.phaseTimer / 1.25);
      updatePreStartRevving(dt, false);
      if (H.phaseTimer <= 0) {
        H.gridGirlsWalkFrac = 1;
        H.phase = 'green_light';
        H.phaseTimer = H.greenDuration;
        H.tapeState.greenLight = true;
        window.SpeedwayModels.playSfx('green_light');
        addFloat('🟢 ZIELONE ŚWIATŁO! Wkręć gaz [↑/W] z wciśniętym sprzęgłem [SPACJA] albo rusz w moment strzału taśmy!', '#4ade80');
      }
      syncAudioToPlayer();
      return;
    }

    if (H.phase === 'green_light') {
      H.phaseTimer -= dt;
      // Pod zielonym światłem wciśnięcie gazu BEZ sprzęgła [Spacja] powoduje pełzanie motocykla ku taśmie!
      const tapeTouchedBy = updatePreStartRevving(dt, true);
      if (tapeTouchedBy) {
        // ZERWANIE TAŚMY STARTOWEJ!
        H.phase = 'stopped_incident';
        H.phaseTimer = 2.3;
        H.tapeState.status = 'broken';
        H.tapeState.greenLight = false;
        H.tapeState.exclusionBlink = true;
        const pr = H.geo.projectPoint(tapeTouchedBy.x, tapeTouchedBy.y);
        H.tapeState.brokenAtFrac = Math.max(0.1, Math.min(0.9, pr.laneFrac));
        excludeRider(tapeTouchedBy, 'T', 'Dotknięcie taśmy startowej!');
        return;
      }

      if (H.phaseTimer <= 0) {
        // ZAMEK PUSZCZA — TAŚMA W GÓRĘ!
        H.phase = 'racing';
        H.tapeState.status = 'rising';
        H.tapeState.lift = 0;
        H.tapeState.greenLight = true;
        window.SpeedwayModels.playSfx('tape_up');
        H.crowdState.excitement = 0.95;

        // Oblicz bonus refleksu spod taśmy dla gracza (im wyższe obroty rpm na sprzęgle w chwili strzału, tym mocniejszy katapult!)
        const pRider = H.riders.find(r => r.isPlayer && !r.excluded);
        if (pRider) {
          if (pRider.rpm > 0.65) {
            pRider.clutchBoost = (pRider.rpm - 0.5) * 0.85 * pRider.bikeStats.clutchReaction;
            addFloat('⚡ ATOMOWY WYSTRZAŁ SPOD TAŚMY!', '#38bdf8');
          }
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

    // 3. FAZA WYŚCIGU ('racing' lub dogaszanie po 'finished')
    if (H.phase === 'racing') {
      H.raceClock += dt;
      if (H.tapeState.status === 'rising') {
        H.tapeState.lift += dt * 4.2;
        if (H.tapeState.lift >= 1) H.tapeState.status = 'up';
      }

      // Limit 20 sekund od przekroczenia mety przez zwycięzcę na dojechanie maruderów
      if (H.firstFinisherTime !== null && (H.raceClock - H.firstFinisherTime) > 16) {
        finalizeHeatResults();
      }
    }

    // 4. FIZYKA KAŻDEGO Z 4 ŻUŻLOWCÓW
    for (let i = 0; i < H.riders.length; i++) {
      const r = H.riders[i];
      if (r.excluded) continue;

      if (r.finished || H.phase === 'finished') {
        // Po mecie zawodnicy zamykają gaz i płynnie dotaczają się po owalu na rundzie honorowej
        r.speed = Math.max(0, r.speed - 65 * dt);
        r.slideAngle *= Math.pow(0.08, dt);
        r.frontWheelSteer *= Math.pow(0.08, dt);
        r.x += Math.cos(r.velAngle) * r.speed * dt;
        r.y += Math.sin(r.velAngle) * r.speed * dt;
        const prEnd = H.geo.projectPoint(r.x, r.y);
        r.velAngle = Math.atan2(prEnd.tangentY, prEnd.tangentX);
        r.bodyAngle = r.velAngle;
        continue;
      }

      updateSingleRiderPhysics(r, dt);
    }

    // 5. KOLIZJE ŁOKIEĆ W ŁOKIEĆ MIĘDZY ZAWODNIKAMI (4 MOTOCYKLE)
    resolveRiderCollisions(dt);

    // 6. SPRAWDZENIE FLAGI W SZACHOWNICĘ NA 4. OKRĄŻENIU
    if (H.phase === 'racing') {
      const maxLap = Math.max(...H.riders.filter(r => !r.excluded).map(r => r.lap));
      if (maxLap >= TOTAL_LAPS && !H.flagMode) {
        H.flagMode = 'waving';
        H.crowdState.excitement = Math.max(H.crowdState.excitement, 0.9);
        addFloat('🏁 OSTATNIE OKRĄŻENIE — FLAGA W SZACHOWNICĘ W GÓRZE!', '#f8fafc');
      }
      checkAllActiveFinished();
    }

    syncAudioToPlayer();
  }

  // Praca gazem i sprzęgłem pod taśmą przed zwolnieniem zamka
  function updatePreStartRevving(dt, canCreepIntoTape) {
    let tapeOffender = null;

    for (const r of H.riders) {
      if (r.excluded) continue;

      if (r.isPlayer) {
        if (keys.up) r.rpm = Math.min(1.0, r.rpm + 1.55 * dt);
        else r.rpm = Math.max(0.22, r.rpm - 1.35 * dt);

        // Jeśli świeci zielone światło, a gracz trzyma GAZ bez wciśniętego SPRZĘGŁA [Spacja] — motocykl rwie do przodu w taśmę!
        if (canCreepIntoTape && keys.up && !keys.clutch) {
          r.speed = Math.min(42, r.speed + 95 * dt);
          r.x += Math.cos(r.velAngle) * r.speed * dt;
          r.y += Math.sin(r.velAngle) * r.speed * dt;

          // Linia taśmy startowej ma lapFrac == 0 (motocykle stoją na ~0.985; przekroczenie 0.9985 = dotknięcie taśmy!)
          const pr = H.geo.projectPoint(r.x, r.y);
          if (pr.lapFrac < 0.25 || pr.lapFrac > 0.9985) {
            tapeOffender = r;
          }
        } else {
          r.speed = 0;
        }
      } else {
        // AI wkręca obroty pod zielonym światłem; sporadycznie (bardzo rzadko ~1.5%) nadpobudliwy bot może zerwać taśmę!
        r.rpm = canCreepIntoTape ? (0.72 + Math.sin(timeSec * 14 + r.id) * 0.14) : 0.35;
        if (canCreepIntoTape && H.phaseTimer < 0.35 && r.aiSkill < 0.78 && Math.random() < 0.004 * dt * 60) {
          r.x += Math.cos(r.velAngle) * 14;
          r.y += Math.sin(r.velAngle) * 14;
          tapeOffender = r;
        }
      }
    }

    return tapeOffender;
  }

  // =========================================================================
  // RDZEŃ FIZYKI POJEDYNCZEGO MOTOCYKLA ŻUŻLOWEGO (KONTRA W PRAWO = JAZDA W LEWO!)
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

    // Maksymalna prędkość w jednostkach toru/s (skalowana silnikiem, przyczepnością i bonusem nachylenia Motoareny)
    const bankedMult = (proj.inTurn && stadium.bankedBonus && proj.laneFrac > 0.55) ? stadium.bankedBonus : 1.0;
    const baseMaxSpd = 178 * r.bikeStats.topSpeed * Math.pow(localGrip, 0.35) * bankedMult;

    let throttle = 0;
    let rightCounterInput = 0; // +1 = skręt kierownicy w PRAWO (kontra łamiąca motocykl w ślizg!), -1 = skręt w LEWO (prostowanie/kreda)

    if (r.isPlayer) {
      // Opóźnienie jeśli gracz trzyma jeszcze wciśnięte sprzęgło po starcie
      const clutchHeld = keys.clutch && H.raceClock < 1.5;
      throttle = clutchHeld ? 0.15 : (keys.up ? 1.0 : (keys.down ? 0.0 : 0.42));

      if (controlStyle === 'authentic') {
        // AUTENTYCZNY ŻUŻEL:
        // Wciskasz PRAWO (D / →) -> zakładasz kontrę w prawo, zarzucasz tył na zewnątrz i motocykl skręca w LEWO wokół wirażu!
        // Wciskasz LEWO (A / ←) -> zdejmujesz kontrę / dociskasz przód do wewnętrznej (na prostej lekka korekta w lewo do kredy, w łuku prostuje ślizg!)
        if (keys.right) rightCounterInput = 1.0;
        else if (keys.left) rightCounterInput = -1.0;
      } else {
        // TRYB ZRĘCZNOŚCIOWY (INTUICYJNE ŚCIEŻKI):
        // Gracz wybiera LEWO = bliżej krawężnika, PRAWO = szerzej pod bandę, a asystent sam dobiera kąt kontry w prawo!
        const idealSlide = proj.inTurn ? (168 / Math.max(95, proj.turnRadius + proj.offsetFromCurb)) * 0.62 : 0;
        let steerBias = 0;
        if (keys.left) steerBias = 0.42;   // mocniej złam do wewnętrznej kredy
        if (keys.right) steerBias = -0.42; // odpuść łamanie, daj się wynieść na szeroką pod bandę!
        const targetSlide = Math.max(0, idealSlide + steerBias * (proj.inTurn ? 0.65 : 0));
        rightCounterInput = Math.max(-1, Math.min(1, (targetSlide - r.slideAngle) * 4.5));
        // Na prostej bezpośrednia lekka zmiana pasa lewo/prawo
        if (!proj.inTurn) {
          if (keys.left) r.velAngle -= 1.05 * dt;
          if (keys.right) r.velAngle += 1.05 * dt;
        }
      }
    } else {
      // SZTUCZNA INTELIGENCJA (3 RYWALI):
      // Reakcja startowa spod taśmy
      if (H.raceClock < r.aiReactionDelay) {
        throttle = 0.08;
      } else {
        // Co pewien czas bot koryguje ulubioną ścieżkę (wyprzedzanie, szukanie odsypu po szerokiej lub ataku po kredzie)
        r.aiLaneTimer -= dt;
        if (r.aiLaneTimer <= 0) {
          r.aiLaneTimer = 0.55 + Math.random() * 0.9;
          let targetLane = r.aiStyle === 'curb' ? 0.17 : (r.aiStyle === 'wide' ? 0.78 : 0.45);

          // Sprawdź, czy bezpośrednio przed botem (w odległości < 34 jedn.) ktoś nie blokuje jego ścieżki!
          for (const other of H.riders) {
            if (other === r || other.excluded) continue;
            const dProg = ((other.totalProgress - r.totalProgress));
            if (dProg > 0 && dProg < 0.065) {
              const otherProj = geo.projectPoint(other.x, other.y);
              if (Math.abs(otherProj.laneFrac - proj.laneFrac) < 0.18) {
                // Rywal przed nosem — przełącz się na sąsiednią wolną ścieżkę (pikuj pod kredę albo napędź się po szerokiej!)
                targetLane = otherProj.laneFrac > 0.42 ? 0.16 : 0.80;
              }
            }
          }
          r.aiPreferredLane = Math.max(0.13, Math.min(0.86, targetLane));
        }

        const tangentAng = Math.atan2(proj.tangentY, proj.tangentX);
        const laneErr = r.aiPreferredLane - proj.laneFrac; // >0 trzeba wyjechać szerzej, <0 zacieśnić do kredy

        if (proj.inTurn) {
          const effR = Math.max(85, proj.turnRadius + proj.offsetFromCurb);
          const neededCurvature = 1 / effR;
          // Uwzględnij korektę pasa i obecny odchyl od stycznej
          const hErr = angleDiff(tangentAng, r.velAngle);
          const desiredTurnRate = r.speed * neededCurvature - hErr * 2.6 - laneErr * 1.65;
          const desiredSlide = desiredTurnRate / (1.55 * Math.max(0.65, localGrip));
          rightCounterInput = Math.max(-1, Math.min(1, (desiredSlide - r.slideAngle) * 5.2));
          throttle = Math.abs(laneErr) > 0.32 ? 0.82 : (0.90 * r.aiSkill + 0.08);
        } else {
          // Na prostej prostuj motocykl i ustaw się pod wejście w kolejny łuk
          const entryPrepLane = r.aiStyle === 'wide' ? 0.72 : (r.aiStyle === 'curb' ? 0.20 : 0.46);
          const desiredAng = tangentAng + (entryPrepLane - proj.laneFrac) * 0.48;
          const diff = angleDiff(desiredAng, r.velAngle);
          r.velAngle += Math.max(-1.6, Math.min(1.6, diff * 4.0)) * dt;
          rightCounterInput = -r.slideAngle * 3.5;
          throttle = 0.94 * r.aiSkill + 0.06;
        }
      }
    }

    // 1. PRACA SILNIKA 500ccm BEZ HAMULCÓW + BONUS ZE SPRZĘGŁA NA STARCIE
    if (r.clutchBoost > 0) {
      r.speed += r.clutchBoost * 240 * dt;
      r.clutchBoost = Math.max(0, r.clutchBoost - 1.8 * dt);
    }

    const accelForce = 128 * r.bikeStats.accel * localGrip;
    // Mocny uślizg boczny delikatnie dławi przyrost prędkości na twardym betonie, ale na kopie pod bandą trzyma ciąg!
    const slideDrag = 1 - Math.min(0.28, Math.abs(r.slideAngle) * (surface.outsideBoost > 1.1 && proj.laneFrac > 0.62 ? 0.10 : 0.22));
    const targetSpeed = throttle * baseMaxSpd * slideDrag;

    if (targetSpeed > r.speed) {
      r.speed += Math.min(targetSpeed - r.speed, accelForce * dt);
    } else {
      // Hamowanie wyłącznie kompresją silnika (brak hamulców w żużlu!)
      const engineBraking = (48 + Math.abs(r.slideAngle) * 38) * surface.slideFriction;
      r.speed = Math.max(0, r.speed - engineBraking * dt);
    }

    r.rpm = Math.max(0.22, Math.min(1.0, (r.speed / Math.max(1, baseMaxSpd)) * 0.75 + throttle * 0.25));

    // 2. MECHANIKA ŚLIZGU I KONTRY: „SKRĘCASZ W PRAWO, ŻEBY JECHAĆ W LEWO!”
    // Gdy controlStyle === 'authentic':
    // - rightCounterInput > 0 (gracz trzyma PRAWO [D / →]): przednie koło kontruje w prawo, tył ucieka na zewnątrz (slideAngle rośnie!),
    //   a wypadkowa siła ciągu tylnego koła obraca wektor prędkości velAngle PRZECIWNIE DO WSKAZÓWEK ZEGARA (czyli W LEWO po łuku!).
    // - Na prostej krótkie kliknięcie LEWO/PRAWO pozwala też delikatnie zmienić tor jazdy przed łukiem.
    if (r.isPlayer && controlStyle === 'authentic') {
      if (!proj.inTurn && Math.abs(r.slideAngle) < 0.18) {
        // Na prostej, dopóki motocykl nie jest złamany w głęboki ślizg, lekkie pochylenie wybiera ścieżkę (lewo = do kredy, prawo = pod bandę)
        // Zauważ: na ekranie Y-w-dół jazda w lewo wokół toru oznacza, że wewnętrzna kreda jest PO LEWEJ stronie motocykla (mniejszy kąt? Sprawdźmy!)
        // Sprawdzamy iloczyn wektorowy tangent x normal:
        // Na dolnej prostej tangent = (-1, 0) [w lewo], normal (ku bandzie) = (0, +1) [w dół].
        // Obrót z (-1, 0) ku kredzie (0, -1) [w górę ekranu] to ZWIĘKSZENIE kąta z PI do 1.5*PI (czyli +dAngle = skręt w PRAWO z oczu kamery? NIE! Z oczu ZAWODNIKA jadącego w lewo (-1,0), góra ekranu (0,-1) to jego PRAWA ręka? Zaraz, sprawdzamy dokładnie!).
        // UWAGA — WERYFIKACJA UKŁADU WSPÓŁRZĘDNYCH EKRANU (X w prawo, Y w dół):
        // Zawodnik na dolnej prostej jedzie z prawej na lewą: wektor jazdy T = (-1, 0).
        // Murawa jest na środku ekranu (Y = 0, czyli powyżej dolnej prostej Y = +150), zatem wektor DO MURAWY to (0, -1)!
        // Stań twarzą w stronę (-1, 0) [patrzysz w lewą krawędź monitora]:
        // - Twoja PRAWA ręka wskazuje GÓRĘ monitora (0, -1) — czyli MURAWĘ! Zaraz! Jeśli jedziesz na dole w lewo, to środek stadionu masz PO PRAWEJ RĘCE (zgodnie ze wskazówkami zegara = CW)!
        // A w żużlu środek stadionu masz ZAWSZE PO LEWEJ RĘCE (przeciwnie do wskazówek zegara = CCW)!
        // Sprawdźmy `data.js`! W `data.js`:
        // leftStartAng = PI/2 (+Y, dół) -> PI (-X, lewo) -> 1.5*PI (-Y, góra)!
        // Jeśli jedziesz od dołu (+Y) przez lewo (-X) do góry (-Y), to na ekranie kręcisz się ZGODNIE ze wskazówkami zegara (CW: 6:00 -> 9:00 -> 12:00 -> 3:00)!
        // Złapane w punkt! Sprawdzamy znak obrotu w `data.js`:
        // W układzie ekranowym (oś X w prawo, oś Y W DÓŁ!):
        // Godzina 3:00 = ang 0 (+X, 0)
        // Godzina 6:00 = ang +PI/2 (0, +Y)
        // Godzina 9:00 = ang PI (-X, 0)
        // Godzina 12:00 = ang -PI/2 (0, -Y)
        // Zegar chodzi 12 -> 3 -> 6 -> 9 -> 12 (czyli ROSNĄCY kąt atan2(y,x) na ekranie Y-w-dół to RUCH ZGODNY ZE WSKAZÓWKAMI ZEGARA — W PRAWO!).
      }
    }

    // --- DOKŁADNY WEKTOR SKRĘTU W LEWO NIEZALEŻNY OD ORIENTACJI OSI Y ---
    // Zamiast zgadywać znak kąta, bierzemy wprost wektory geometryczne z `proj`:
    // Wektor jazdy naprzód wzdłuż toru: T = (proj.tangentX, proj.tangentY)
    // Wektor od kredy na zewnątrz ku bandzie: N = (proj.normalX, proj.normalY)
    // Sprawdźmy znak iloczynu wektorowego 2D (T.x * N.y - T.y * N.x):
    // Obrót wektora prędkości DO WEWNĄTRZ ŁUKU (od N ku -N, czyli ku kredzie!) zmienia kąt `velAngle` w kierunku `inwardTurnSign`!
    const inwardX = -proj.normalX;
    const inwardY = -proj.normalY;
    const vCos = Math.cos(r.velAngle);
    const vSin = Math.sin(r.velAngle);
    // cross(V, Inward) = vCos * inwardY - vSin * inwardX -> jego znak mówi, w którą stronę trzeba zmienić velAngle, by skręcić DO KREDY!
    const inwardTurnSign = (vCos * inwardY - vSin * inwardX) >= 0 ? 1 : -1;

    // Aktualizacja kąta uślizgu `r.slideAngle` (>= 0 oznacza uślizg żużlowy: tył wyrzucony ku bandzie, przód skierowany ku kredzie!):
    if (r.isPlayer && controlStyle === 'authentic') {
      if (rightCounterInput > 0) {
        // Gracz zakłada KONTRĘ W PRAWO (D / →): łamie motocykl w ślizg żużlowy (slideAngle rośnie)!
        const buildRate = (2.15 + throttle * 0.85) / Math.max(0.75, r.bikeStats.cornerStability);
        r.slideAngle = Math.min(0.95, r.slideAngle + rightCounterInput * buildRate * dt);
      } else if (rightCounterInput < 0) {
        // Gracz naciska LEWO (A / ←): zdejmuje kontrę / prostuje uślizg (lub na prostej lekko koryguje ku kredzie)
        r.slideAngle = Math.max(-0.18, r.slideAngle + rightCounterInput * 2.5 * dt);
      } else {
        // Samopowrót motocykla z lekkim podtrzymaniem ślizgu pod gazem w wirażu
        const naturalDecay = proj.inTurn && throttle > 0.5 ? 0.95 : 2.35;
        r.slideAngle *= Math.pow(Math.exp(-naturalDecay), dt);
      }

      // Na prostej, gdy motocykl jedzie prosto, lekkie wychylenie pozwala ustawić się pod krawężnik lub pod bandę przed wejściem w wiraż
      if (!proj.inTurn && r.slideAngle < 0.14) {
        if (keys.left) r.velAngle += inwardTurnSign * 0.82 * dt;
        if (keys.right) r.velAngle -= inwardTurnSign * 0.82 * dt;
      }
    } else {
      // Tryb Arcade lub AI: płynne podążanie slideAngle za wyliczonym sterowaniem
      r.slideAngle = Math.max(-0.12, Math.min(0.88, r.slideAngle + rightCounterInput * 2.6 * dt));
      if (!proj.inTurn && Math.abs(rightCounterInput) < 0.15) {
        r.slideAngle *= Math.pow(0.08, dt);
      }
    }

    // Prędkość kątowa skrętu w łuk wywołana uślizgiem żużlowym i ciągiem tylnego koła!
    // Im mocniej motocykl jest złamany (slideAngle > 0) i im lepiej klei nawierzchnia (localGrip), tym ciaśniej zakręca ku kredzie!
    const effectiveSlide = Math.max(-0.15, Math.min(0.82, r.slideAngle));
    const speedFactor = Math.min(1.0, r.speed / 95);
    const turnRate = effectiveSlide * (1.58 * localGrip * (0.55 + 0.45 * throttle)) * speedFactor;

    r.velAngle += inwardTurnSign * turnRate * dt;

    // Delikatne naturalne prowadzenie wzdłuż profilu owalu na prostych (żeby drobny piksel nie rzucał po prostej)
    if (!proj.inTurn && (!r.isPlayer || (!keys.left && !keys.right))) {
      const tangAng = Math.atan2(proj.tangentY, proj.tangentX);
      r.velAngle += angleDiff(tangAng, r.velAngle) * 2.2 * dt;
    }

    // Wizualna orientacja ramy i przedniego koła:
    // Przód ramy jest zwrócony DO WEWNĄTRZ łuku o kąt `slideAngle`, a przednie koło jest skontrowane NA ZEWNĄTRZ (w prawo!) o `frontWheelSteer`!
    r.bodyAngle = r.velAngle + inwardTurnSign * (r.slideAngle * 0.72);
    r.frontWheelSteer = -inwardTurnSign * (r.slideAngle * 0.85);
    r.lean = Math.min(1, Math.max(0, r.slideAngle * 1.25));

    // 3. BALANS RÓWNOWAGI (SZCZEGÓLNIE WYMAGAJĄCY NA LODZIE I SYPKIEJ KOPIE!)
    // Zbyt głęboki kąt ślizgu + pełny gaz przy niskiej stabilności ładuje pasek utraty równowagi („świeca” / uślizg podcinki)
    const maxSafeSlide = surface.isIce ? 0.62 : (0.78 * r.bikeStats.cornerStability);
    const overSlide = Math.max(0, Math.abs(r.slideAngle) - maxSafeSlide * (1 - weather.balancePenalty * 0.35));
    if (overSlide > 0 && r.speed > 75) {
      r.balanceLoad += overSlide * (3.2 + surface.balanceDifficulty * 2.6) * dt;
    } else {
      r.balanceLoad = Math.max(0, r.balanceLoad - 1.9 * dt);
    }

    if (r.balanceLoad >= 1.04) {
      // Przekroczono granicę przyczepności kolców/opony — motocykl kładzie się na torze!
      spawnRoostParticles(r.x, r.y, r.velAngle + Math.PI, 18, surface, surface.isIce);
      excludeRider(r, 'U', surface.isIce ? 'Uślizg kolców na tafli lodowej — upadek!' : 'Przeciągnięta kontra — wywrotka na łuku!');
      return;
    }

    // 4. PRZEMIESZCZENIE MOTOCYKLA I WYPALANIE ŚLADÓW NA OFFSCREEN CANVASIE
    r.x += Math.cos(r.velAngle) * r.speed * dt;
    r.y += Math.sin(r.velAngle) * r.speed * dt;

    const newProj = geo.projectPoint(r.x, r.y);

    // Zostaw trwały ślad tylnej opony na torze oraz wyrzuć szprycę spod tylnego koła!
    if (r.speed > 18 && newProj.offsetFromCurb >= -2 && newProj.offsetFromCurb <= geo.trackWidth + 2) {
      const slideNorm = Math.min(1, Math.abs(r.slideAngle) * 1.4);
      H.trackLayer.stampTireMark(r.prevX, r.prevY, r.x, r.y, r.bodyAngle, slideNorm, weather.wearMult);
      addGripWear(H.gripGrid, surface, weather, newProj.lapFrac, newProj.laneFrac, dt);

      if (Math.random() < (0.28 + slideNorm * 0.6) * surface.roostAmount) {
        const rearWheelX = r.x - Math.cos(r.bodyAngle) * 10;
        const rearWheelY = r.y - Math.sin(r.bodyAngle) * 10;
        spawnRoostParticles(rearWheelX, rearWheelY, r.bodyAngle + Math.PI, slideNorm > 0.45 ? 2 : 1, surface, false);
      }
    }

    // 5. KONTROLA GRANIC TORU: WEWNĘTRZNA KREDA (ZAKAZ ZJEŻDŻANIA NA MURAWĘ!) ORAZ ZEWNĘTRZNA BANDA!
    // A) Przekroczenie wewnętrznego krawężnika (offsetFromCurb < 0):
    // Jedno koło na linii daje ostrzeżenie i podbija motocykl, ale wyjazd oboma kołami na murawę (< -4.2 jedn.) wyklucza ('W')!
    if (newProj.offsetFromCurb < -4.2) {
      r.offTrackTimer += dt;
      // Spowolnienie na trawie/śniegu wewnątrz owalu
      r.speed *= Math.pow(0.45, dt);
      if (r.isPlayer && r.offTrackTimer < 0.22 && Math.floor(timeSec * 12) % 2 === 0) {
        addFloat('⚠️ WRACAJ NA TOR — PRZEKROCZONO KREDĘ!', '#facc15');
      }
      // Regulamin: przejazd oboma kołami po murawie (lub ścinanie łuku!) = natychmiastowe wykluczenie!
      if (r.offTrackTimer >= (r.isPlayer ? 0.24 : 0.30) || newProj.offsetFromCurb < -13.5) {
        excludeRider(r, 'W', 'Przekroczenie wewnętrznej linii toru oboma kołami!');
        return;
      }
    } else {
      r.offTrackTimer = Math.max(0, r.offTrackTimer - dt * 2.5);
    }

    // B) Kontakt z zewnętrzną bandą (offsetFromCurb > trackWidth - 3.2):
    const maxOffset = geo.trackWidth - 3.2;
    if (newProj.offsetFromCurb > maxOffset) {
      // Kąt uderzenia w bandę (iloczyn skalarny wektora prędkości i normalnej skierowanej w bandę)
      const hitCos = Math.cos(r.velAngle) * newProj.normalX + Math.sin(r.velAngle) * newProj.normalY;
      const impactSpeed = r.speed * Math.max(0, hitCos);

      // Wypchnij motocykl z powrotem przed bandę
      const pen = newProj.offsetFromCurb - maxOffset;
      r.x -= newProj.normalX * (pen + 0.8);
      r.y -= newProj.normalY * (pen + 0.8);

      // Czy w tym miejscu jest dmuchana banda Air-Fence (na łukach obiektów miejskich/klubowych/narodowego)?
      const hasAirCushion = stadium.airFence && newProj.inTurn === 1;
      const crashThreshold = hasAirCushion ? 112 : 76; // drewniane dechy na podwórkowym nie wybaczają!

      window.SpeedwayModels.playSfx('fence_hit');
      spawnRoostParticles(r.x, r.y, r.velAngle + Math.PI, 10, surface, true);

      if (impactSpeed > crashThreshold) {
        excludeRider(r, 'U', hasAirCushion ? 'Potężny dzwon w dmuchaną bandę!' : 'Uderzenie w drewnianą bandę — upadek!');
        return;
      } else {
        // Otarcie o bandę („pocałunek z dechami”): snop iskier, wyrównanie wektora wzdłuż bandy i utrata prędkości
        const tangAng = Math.atan2(newProj.tangentY, newProj.tangentX);
        r.velAngle = tangAng - inwardTurnSign * 0.04;
        r.speed *= hasAirCushion ? 0.74 : 0.58;
        r.slideAngle *= 0.4;
        H.crowdState.excitement = Math.min(1.35, H.crowdState.excitement + 0.25);
        if (r.isPlayer && impactSpeed > 28) {
          addFloat(hasAirCushion ? '💥 OTARCIE O DMUCHANĄ BANDĘ!' : '💥 OTARCIE O DECHY — STRATA PRĘDKOŚCI!', '#fb923c');
        }
      }
    }

    // 6. ZLICZANIE OKRĄŻEŃ I WYPRZEDZEŃ (UWAGA NA KIERUNEK OBIEGU!)
    // Sprawdzamy ciągłą zmianę `newProj.lapFrac` względem `r.lastLapFrac` z obsługą przejścia przez linię mety (0 / 1)!
    let dFrac = newProj.lapFrac - r.lastLapFrac;
    if (dFrac > 0.5) dFrac -= 1.0;
    if (dFrac < -0.5) dFrac += 1.0;

    // Niezależnie od tego, czy geometria ekranowa daje dodatni czy ujemny przyrost parametru przy jeździe naprzód,
    // rzut na wektor styczny mówi, czy jedziemy do przodu!
    const forwardDot = Math.cos(r.velAngle) * newProj.tangentX + Math.sin(r.velAngle) * newProj.tangentY;
    const stepProgress = Math.abs(dFrac) * (forwardDot >= -0.15 ? 1 : -1);

    const prevTotal = r.totalProgress;
    r.totalProgress += stepProgress;
    r.lastLapFrac = newProj.lapFrac;

    const newLap = Math.floor(r.totalProgress) + 1;
    if (newLap > r.lap && newLap >= 1) {
      r.lap = newLap;
      if (r.lap > TOTAL_LAPS && !r.finished) {
        r.finished = true;
        r.finishTime = H.raceClock;
        if (H.firstFinisherTime === null) {
          H.firstFinisherTime = H.raceClock;
        }
        const finishedCount = H.riders.filter(x => x.finished && !x.excluded).length;
        r.place = finishedCount;
        H.crowdState.excitement = Math.min(1.4, H.crowdState.excitement + 0.4);
      } else if (r.isPlayer && r.lap > 1 && r.lap <= TOTAL_LAPS && Math.floor(prevTotal) + 1 < r.lap) {
        addFloat(`⏱️ OKRĄŻENIE ${r.lap} / ${TOTAL_LAPS}`, '#38bdf8');
      }
    }
  }

  // =========================================================================
  // KOLIZJE MOTOCYKL <-> MOTOCYKL (WALKA NA ŁOKCIE, ZAMYKANIE KREDY)
  // =========================================================================
  function resolveRiderCollisions() {
    const minDist = 13.5; // minimalny odstęp środków dwóch motocykli w widoku z góry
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

          // Wymiana pędu i iskry przy zwarciu łokieć w łokieć!
          const relSpeed = Math.abs(a.speed - b.speed);
          const avgSpd = (a.speed + b.speed) * 0.5;
          a.speed = avgSpd * 0.96;
          b.speed = avgSpd * 0.96;

          // Lekkie podbicie obciążenia balansu przy kontakcie (szczególnie na lodzie!)
          const bumpLoad = H.surface.isIce ? 0.34 : 0.19;
          a.balanceLoad = Math.min(1.02, a.balanceLoad + bumpLoad * 0.5);
          b.balanceLoad = Math.min(1.02, b.balanceLoad + bumpLoad * 0.5);

          if (relSpeed > 14 || Math.random() < 0.25) {
            window.SpeedwayModels.playSfx('bike_clash');
            spawnRoostParticles((a.x + b.x) * 0.5, (a.y + b.y) * 0.5, a.velAngle + Math.PI, 4, H.surface, true);
            H.crowdState.excitement = Math.min(1.35, H.crowdState.excitement + 0.18);
          }
        }
      }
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

  // =========================================================================
  // RENDEROWANIE SCENY STADIONU Z DOPASOWANIEM ZOOMU ORAZ HUD ŻUŻLOWY
  // =========================================================================
  function renderScene() {
    if (!ctx || !canvas || !H) return;
    const M = window.SpeedwayModels;
    const cw = canvas.width;
    const ch = canvas.height;

    ctx.clearRect(0, 0, cw, ch);

    // Automatyczne dopasowanie skali kamery z góry, tak aby zarówno krótki podwórkowy Okrąglak (245 m),
    // jak i gigantyczny PGE Kolos Narodowy (405 m z dwupoziomowymi trybunami) wypełniały kadr z czytelnym marginesem!
    const hudTopReserve = 52;
    const hudBotReserve = 36;
    const availW = cw - 24;
    const availH = ch - hudTopReserve - hudBotReserve;

    const zoom = Math.min(
      availW / (H.geo.worldHalfW * 2),
      availH / (H.geo.worldHalfH * 2)
    );

    ctx.save();
    ctx.translate(cw * 0.5, hudTopReserve + availH * 0.5);
    ctx.scale(zoom, zoom);

    // 1. Trybuny, żywi kibice, murawa i telebim
    M.drawStadiumBase(ctx, H.geo, H.crowd, H.surface, H.weather, timeSec, H.crowdState, {
      scoreBanner: H.scoreBanner
    });

    // 2. Warstwa toru z wypalonymi śladami opon, kredą i dmuchanymi bandami
    M.drawTrackAndFences(ctx, H.geo, H.trackLayer);

    // 3. Dziewczyny podprowadzające z tablicą numeru biegu (przed startem)
    M.drawGridGirls(ctx, H.geo, H.heatNumber, H.gridGirlsWalkFrac, timeSec, H.weather.rainIntensity > 0);

    // 4. Motocykle żużlowe (rysowane tak, by gracz był zawsze na wierzchu przy ciasnej mijance)
    const drawOrder = [...H.riders].sort((a, b) => (a.isPlayer ? 1 : 0) - (b.isPlayer ? 1 : 0));
    for (const r of drawOrder) {
      if (r.excluded && r.excludeCode === 'T' && H.phase !== 'stopped_incident') continue;
      M.drawRiderBike(ctx, r, !!H.surface.isIce, timeSec);
    }

    // 5. Maszyna i taśma startowa + powiewająca flaga w szachownicę na 4. okrążeniu
    M.drawStartingTape(ctx, H.geo, H.tapeState, timeSec);
    M.drawCheckeredFlag(ctx, H.geo, H.flagMode, timeSec);

    // 6. Szpryca spod kół, jupitery, deszcz/śnieg
    M.drawParticlesAndWeather(ctx, H.geo, H.particles, H.weather, timeSec);

    ctx.restore();

    // 7. Nakładka HUD (kolejność na żywo w kaskach, okrążenie, czas biegu, wskaźnik kontry i komunikaty)
    drawRaceHud(cw, ch);
  }

  function drawRaceHud(cw, ch) {
    ctx.save();

    // Górna belka telewizyjna biegu
    ctx.fillStyle = 'rgba(10, 15, 28, 0.88)';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(12, 8, cw - 24, 40, 10);
    ctx.fill();
    ctx.stroke();

    // Numer biegu, okrążenie i stoper
    const activeLaps = H.riders.filter(r => !r.excluded).map(r => Math.max(1, Math.min(TOTAL_LAPS, r.lap)));
    const leadLap = activeLaps.length ? Math.max(...activeLaps) : 1;

    ctx.font = 'bold 13px Inter, system-ui, sans-serif';
    ctx.fillStyle = '#facc15';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`BIEG ${H.heatNumber} • ${H.stadium.name}`, 24, 28);

    ctx.fillStyle = '#e2e8f0';
    ctx.textAlign = 'center';
    const lapTxt = H.phase === 'finished' ? 'META' : (H.phase === 'racing' ? `OKRĄŻENIE ${leadLap}/${TOTAL_LAPS}` : 'START POD TAŚMĄ');
    ctx.fillText(`${lapTxt}   ⏱️ ${H.raceClock.toFixed(2)} s`, cw * 0.44, 28);

    // Kolejność 4 zawodników na żywo po prawej stronie belki (z kolorowymi kaskami!)
    const liveOrder = [...H.riders].sort((a, b) => {
      if (a.excluded !== b.excluded) return a.excluded ? 1 : -1;
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished !== b.finished) return a.finished ? -1 : 1;
      return b.totalProgress - a.totalProgress;
    });

    let rx = cw - 22;
    ctx.textAlign = 'right';
    for (let i = liveOrder.length - 1; i >= 0; i--) {
      const r = liveOrder[i];
      const tag = r.excluded ? `(${r.excludeCode})` : `${i + 1}.`;
      const shortName = r.isPlayer ? 'TY' : r.name.split(' ').pop().slice(0, 8);
      const label = `${tag} ${shortName}`;

      ctx.font = r.isPlayer ? 'bold 12px Inter, sans-serif' : '600 11.5px Inter, sans-serif';
      const tw = ctx.measureText(label).width;

      ctx.fillStyle = r.excluded ? '#fb7185' : (r.isPlayer ? '#fde047' : '#cbd5e1');
      ctx.fillText(label, rx, 28);

      // Kropka kasku
      ctx.fillStyle = r.helmetHex;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(rx - tw - 8, 28, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      rx -= (tw + 24);
    }

    // Dolny mini-telemetr gracza (Obroty/Prędkość, Kąt Kontry w Prawo oraz Stan Nawierzchni)
    const p = H.riders.find(r => r.isPlayer);
    if (p) {
      ctx.fillStyle = 'rgba(10, 15, 28, 0.86)';
      ctx.beginPath();
      ctx.roundRect(12, ch - 34, cw - 24, 26, 8);
      ctx.fill();

      ctx.font = '600 11.5px Inter, system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#94a3b8';
      const ctrlName = controlStyle === 'authentic' ? 'KONTRA PRO (→/D w łuku łamie w lewo!)' : 'ASYSTENT ŚCIEŻKI (← Kreda / → Szeroka)';
      ctx.fillText(`⚙️ ${ctrlName}  •  Nawierzchnia: ${H.surface.name} (${H.weather.name})`, 22, ch - 21);

      // Pasek obrotów / kąta ślizgu po prawej
      const kph = Math.round(p.speed * 0.62);
      const slideDeg = Math.round(Math.max(0, p.slideAngle) * 57.3);
      ctx.textAlign = 'right';
      ctx.fillStyle = p.balanceLoad > 0.72 ? '#fb7185' : '#38bdf8';
      ctx.fillText(`Prędkość: ${kph} km/h  •  Kąt ślizgu: ${slideDeg}°  •  RPM: ${Math.round(p.rpm * 100)}%`, cw - 22, ch - 21);
    }

    // Pływające komunikaty na środku ekranu (Taśma, Ostatnie Kółko, Wykluczenia, Start)
    ctx.textAlign = 'center';
    H.floats.forEach((fl, idx) => {
      ctx.globalAlpha = Math.max(0, Math.min(1, fl.life));
      ctx.font = 'bold 15px Inter, system-ui, sans-serif';
      ctx.fillStyle = 'rgba(9, 13, 24, 0.78)';
      const tw = ctx.measureText(fl.text).width + 24;
      const fy = 74 + idx * 26 - fl.yOffset * 0.25;
      ctx.beginPath();
      ctx.roundRect(cw * 0.5 - tw * 0.5, fy - 13, tw, 25, 7);
      ctx.fill();

      ctx.fillStyle = fl.color;
      ctx.fillText(fl.text, cw * 0.5, fy);
    });

    ctx.restore();
  }

  function loop(now) {
    if (!running) return;
    if (paused) return;

    const dt = Math.min(0.045, Math.max(0.001, (now - lastTs) / 1000));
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
    }
    return paused;
  }

  function stopEngine() {
    running = false;
    paused = false;
    if (rafId) cancelAnimationFrame(rafId);
    window.SpeedwayModels.updateContinuousAudio(false, 0, 0, 0);
  }

  function isPaused() {
    return paused;
  }

  function isRunning() {
    return running;
  }

  function getActiveHeat() {
    return H;
  }

  return {
    init,
    resizeCanvas,
    startHeat,
    togglePause,
    stopEngine,
    isPaused,
    isRunning,
    getActiveHeat,
    getHeatSummary,
    setControlStyle,
    getControlStyle,
    createGripGrid
  };
})();
