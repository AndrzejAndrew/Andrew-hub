// Główny kontroler Mini-Golf 3D v3 (18 dołków, Avatar On/Ona/Kij, Strefy i Rury, Babylon.js + Havok WASM)
(function () {
  const STORAGE_SAVE_KEY = 'andrew_hub_minigolf3d_save_v2';
  const STORAGE_BEST_PREFIX = 'andrew_hub_minigolf3d_best_';
  const STORAGE_AVATAR_KEY = 'andrew_hub_minigolf3d_avatar';

  const MAX_SHOT_SPEED = 17.8;
  const MAX_DRAG_PX = 180;
  const CANCEL_DRAG_PX = 16;

  const COURSE_MODES = {
    classic: { id: 'classic', startIdx: 0, endIdx: 8, label: 'Klasyczne (1–9)', shortBtn: '🗺️ Pole: 1–9', basePts: 2000 },
    pro:     { id: 'pro',     startIdx: 9, endIdx: 17, label: 'Mistrzowskie (10–18)', shortBtn: '🗺️ Pole: 10–18', basePts: 2500 },
    full:    { id: 'full',    startIdx: 0, endIdx: 17, label: 'Pełny Turniej (1–18)', shortBtn: '🗺️ Pole: 1–18', basePts: 4600 }
  };

  const AVATAR_ORDER = ['male', 'female', 'club'];
  const AVATAR_LABELS = {
    male: '🏌️‍♂️ On',
    female: '🏌️‍♀️ Ona',
    club: '🏑 Kij'
  };

  const canvas = document.getElementById('renderCanvas');
  const courses = window.GolfCourses || [];

  // Elementy DOM
  const ui = {
    hole: document.getElementById('hudHole'),
    holeName: document.getElementById('hudHoleName'),
    par: document.getElementById('hudPar'),
    strokes: document.getElementById('hudStrokes'),
    total: document.getElementById('hudTotal'),
    btnAvatar: document.getElementById('btnAvatar'),
    btnCourseMode: document.getElementById('btnCourseMode'),
    btnCam: document.getElementById('btnCamView'),
    btnReset: document.getElementById('btnResetBall'),
    btnScore: document.getElementById('btnScorecard'),
    btnSound: document.getElementById('btnToggleSound'),
    btnRules: document.getElementById('btnRules'),
    surfaceBadge: document.getElementById('surfaceBadge'),
    powerWrap: document.getElementById('powerBarWrap'),
    powerFill: document.getElementById('powerBarFill'),
    powerText: document.getElementById('powerBarText'),
    aimHint: document.getElementById('aimHint'),
    loadingOverlay: document.getElementById('loadingOverlay'),
    loadingText: document.getElementById('loadingText'),
    courseModal: document.getElementById('courseModal'),
    avatarSegGroup: document.getElementById('avatarSegGroup'),
    btnCloseCourseModal: document.getElementById('btnCloseCourseModal'),
    holeModal: document.getElementById('holeModal'),
    holeModalTitle: document.getElementById('holeModalTitle'),
    holeModalSub: document.getElementById('holeModalSub'),
    holeModalExtra: document.getElementById('holeModalExtra'),
    btnReplayHole: document.getElementById('btnReplayHole'),
    btnNextHole: document.getElementById('btnNextHole'),
    scoreModal: document.getElementById('scoreModal'),
    scoreModalTitle: document.getElementById('scoreModalTitle'),
    scoreCourseSeg: document.getElementById('scoreCourseSeg'),
    bestRecordBanner: document.getElementById('bestRecordBanner'),
    scoreTableWrap: document.getElementById('scoreTableWrap'),
    btnRestartCourse: document.getElementById('btnRestartCourse'),
    btnCloseScore: document.getElementById('btnCloseScore'),
    rulesModal: document.getElementById('rulesModal'),
    btnCloseRules: document.getElementById('btnCloseRules')
  };

  // Zmienne silnika 3D
  let engine = null;
  let scene = null;
  let camera = null;
  let shadowGen = null;
  let mats = null;
  let courseRuntime = null;
  let ball = null;
  let aimRig = null;
  let golfer = null;

  // Stan rozgrywki
  let state = {
    courseMode: 'classic', // 'classic' | 'pro' | 'full'
    avatarMode: localStorage.getItem(STORAGE_AVATAR_KEY) || 'male',
    holeIndex: 0,
    strokes: 0,
    scorecard: new Array(courses.length).fill(null),
    finishedCourse: false,
    scoreSubmitted: false,
    lastSafePos: { x: 0, y: 0.21, z: -6.5 }
  };

  // Stan podglądu zakładki w Karcie Wyników
  let viewedScoreMode = 'classic';

  // Stan symulacji bieżącego dołka
  let sim = {
    elapsedSec: 0,
    ballMoving: false,
    holeCompleted: false,
    restTimer: 0,
    inCupTimer: 0,
    pipeCooldown: 0,
    boostSoundCd: 0,
    sandSoundCd: 0,
    activeSurface: 'turf',
    lastHitSoundAt: 0,
    camMode: 'follow', // 'follow' | 'overview'
    camTargetPos: new BABYLON.Vector3(0, 0.2, 0),
    overviewCenter: new BABYLON.Vector3(0, 0, 0)
  };

  // Stan celowania Slingshot
  const aim = {
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    dir: new BABYLON.Vector3(0, 0, 1),
    power01: 0
  };

  // --- POMOCNICY TRYBÓW POLA, PUNKTACJI I REKORDÓW ---
  function getModeCfg(modeId) {
    const cfg = COURSE_MODES[modeId] || COURSE_MODES.classic;
    const endIdx = Math.min(courses.length - 1, cfg.endIdx);
    const startIdx = Math.min(endIdx, cfg.startIdx);
    return {
      ...cfg,
      startIdx,
      endIdx,
      count: endIdx - startIdx + 1
    };
  }

  function getModePar(modeId) {
    const cfg = getModeCfg(modeId);
    let sum = 0;
    for (let i = cfg.startIdx; i <= cfg.endIdx; i++) {
      sum += courses[i] ? courses[i].par : 0;
    }
    return sum;
  }

  function getActiveModeStrokes() {
    const cfg = getModeCfg(state.courseMode);
    let sum = 0;
    for (let i = cfg.startIdx; i <= cfg.endIdx; i++) {
      if (typeof state.scorecard[i] === 'number') {
        sum += state.scorecard[i];
      } else if (i === state.holeIndex) {
        sum += state.strokes;
      }
    }
    return sum;
  }

  function isActiveModeAllDone() {
    const cfg = getModeCfg(state.courseMode);
    for (let i = cfg.startIdx; i <= cfg.endIdx; i++) {
      if (typeof state.scorecard[i] !== 'number' || state.scorecard[i] <= 0) {
        return false;
      }
    }
    return true;
  }

  function calcTournamentPoints(modeId) {
    const cfg = getModeCfg(modeId);
    const totalPar = getModePar(modeId);
    let totalStrokes = 0;
    let holeInOnes = 0;
    let eaglesOrBetter = 0;

    for (let i = cfg.startIdx; i <= cfg.endIdx; i++) {
      const s = state.scorecard[i] || courses[i].par;
      totalStrokes += s;
      if (s === 1) holeInOnes++;
      if (s - courses[i].par <= -2) eaglesOrBetter++;
    }

    const diff = totalStrokes - totalPar;
    return Math.max(150, cfg.basePts - diff * 95 + holeInOnes * 130 + eaglesOrBetter * 60);
  }

  function formatGolfTerm(strokes, par) {
    if (strokes === 1) return '🏆 HOLE-IN-ONE!';
    const diff = strokes - par;
    if (diff <= -2) return `🦅 EAGLE (${diff})`;
    if (diff === -1) return '🐦 BIRDIE (-1)';
    if (diff === 0) return '⛳ PAR (0)';
    if (diff === 1) return 'BOGEY (+1)';
    if (diff === 2) return 'DOUBLE BOGEY (+2)';
    return `+${diff} DO PAR`;
  }

  function getBestRecord(modeId) {
    try {
      const raw = localStorage.getItem(STORAGE_BEST_PREFIX + modeId);
      if (raw) return JSON.parse(raw);
      // Kompatybilność wsteczna ze starym kluczem z wersji 9-dołkowej
      if (modeId === 'classic') {
        const legacy = localStorage.getItem('andrew_hub_minigolf3d_best_v1');
        if (legacy) return JSON.parse(legacy);
      }
      return null;
    } catch (_) {
      return null;
    }
  }

  function saveBestRecordIfBetter(modeId, totalStrokes, points) {
    const prev = getBestRecord(modeId);
    if (!prev || totalStrokes < prev.strokes || (totalStrokes === prev.strokes && points > prev.points)) {
      const rec = { strokes: totalStrokes, points, par: getModePar(modeId), ts: Date.now() };
      try {
        localStorage.setItem(STORAGE_BEST_PREFIX + modeId, JSON.stringify(rec));
      } catch (_) {}
      return true;
    }
    return false;
  }

  function persistLocalState() {
    try {
      localStorage.setItem(STORAGE_SAVE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  // --- ZARZĄDZANIE AVATAREM I INTERFEJSEM HUD ---
  function applyAvatarSetting(mode) {
    const valid = AVATAR_ORDER.includes(mode) ? mode : 'male';
    state.avatarMode = valid;
    try { localStorage.setItem(STORAGE_AVATAR_KEY, valid); } catch (_) {}

    if (golfer) {
      window.GolfModels.setGolferMode(golfer, valid);
    }
    if (ui.btnAvatar) {
      ui.btnAvatar.textContent = AVATAR_LABELS[valid];
    }
    if (ui.avatarSegGroup) {
      ui.avatarSegGroup.querySelectorAll('[data-avatar]').forEach((b) => {
        b.classList.toggle('active', b.getAttribute('data-avatar') === valid);
      });
    }
    persistLocalState();
  }

  function cycleAvatarMode() {
    const idx = AVATAR_ORDER.indexOf(state.avatarMode);
    const next = AVATAR_ORDER[(idx + 1) % AVATAR_ORDER.length];
    applyAvatarSetting(next);
  }

  function orientAimTowardsCup(fromPos) {
    const course = courses[state.holeIndex];
    if (!course || !fromPos) return;
    const dx = course.cup.x - fromPos.x;
    const dz = course.cup.z - fromPos.z;
    const len = Math.hypot(dx, dz);
    if (len > 0.01) {
      aim.dir.set(dx / len, 0, dz / len);
    } else {
      aim.dir.set(0, 0, 1);
    }
  }

  function updateSurfaceBadge(surfaceType) {
    if (!ui.surfaceBadge || sim.activeSurface === surfaceType) return;
    sim.activeSurface = surfaceType;

    if (surfaceType === 'sand') {
      ui.surfaceBadge.className = 'surface-badge panel';
      ui.surfaceBadge.textContent = '🏖️ Bunkier piaskowy — duży opór toczenia';
      ui.surfaceBadge.style.display = 'block';
    } else if (surfaceType === 'ice') {
      ui.surfaceBadge.className = 'surface-badge panel ice';
      ui.surfaceBadge.textContent = '❄️ Tafla lodu — minimalne tarcie i poślizg';
      ui.surfaceBadge.style.display = 'block';
    } else if (surfaceType === 'boost') {
      ui.surfaceBadge.className = 'surface-badge panel boost';
      ui.surfaceBadge.textContent = '⚡ Pas przyspieszający!';
      ui.surfaceBadge.style.display = 'block';
    } else if (surfaceType === 'slope') {
      ui.surfaceBadge.className = 'surface-badge panel';
      ui.surfaceBadge.textContent = '📐 Nachylony green — piłka znosi na bok';
      ui.surfaceBadge.style.display = 'block';
    } else {
      ui.surfaceBadge.style.display = 'none';
    }
  }

  function updateHud() {
    const course = courses[state.holeIndex];
    if (!course) return;
    const cfg = getModeCfg(state.courseMode);
    const posInMode = state.holeIndex - cfg.startIdx + 1;

    ui.hole.textContent = state.courseMode === 'pro'
      ? `${posInMode} / ${cfg.count} (#${course.id})`
      : `${posInMode} / ${cfg.count}`;
    ui.holeName.textContent = course.name;
    ui.par.textContent = String(course.par);
    ui.strokes.textContent = String(state.strokes);
    ui.total.textContent = String(getActiveModeStrokes());

    if (ui.btnCourseMode) {
      ui.btnCourseMode.textContent = cfg.shortBtn;
    }
    document.querySelectorAll('[data-select-course]').forEach((card) => {
      card.classList.toggle('active', card.getAttribute('data-select-course') === state.courseMode);
    });
  }

  function setHint(text) {
    if (ui.aimHint) ui.aimHint.textContent = text;
  }

  // --- ZARZĄDZANIE PIŁKĄ, KOLIZJAMI I DOŁKIEM ---
  function spawnOrMoveBall(pos) {
    if (ball) {
      try { ball.agg.dispose(); } catch (_) {}
      try { ball.mesh.dispose(); } catch (_) {}
      ball = null;
    }

   ball = window.GolfModels.createBall(scene, mats, pos, shadowGen);
    sim.ballMoving = false;
    sim.restTimer = 0;
    sim.inCupTimer = 0;
    updateSurfaceBadge('turf');
    orientAimTowardsCup(pos);
    sim.swingPending = false;
    if (golfer && golfer.swingAnim) {
      golfer.swingAnim.active = false;
      golfer.swingAnim.onImpact = null;
    }

    const obs = ball.agg.body.getCollisionObservable();
    obs.add((ev) => {
      const now = performance.now();
      const nA = ev.collider?.transformNode;
      const nB = ev.collidedAgainst?.transformNode;
      const other = (nA === ball.mesh) ? nB : nA;
      if (!other) return;

      if (other.metadata && other.metadata.isBumper) {
        other.metadata.pulse = 1.0;
        if (now - sim.lastHitSoundAt > 55) {
          sim.lastHitSoundAt = now;
          window.GolfAudio.playBumper();
        }
        return;
      }

      const nm = other.name || '';
      if (
        nm.startsWith('wall_') ||
        nm.startsWith('rampRail_') ||
        nm.startsWith('slider_') ||
        nm.startsWith('spinner_') ||
        nm.startsWith('gate_') ||
        nm.startsWith('wm')
      ) {
        if (now - sim.lastHitSoundAt > 65) {
          const vel = ball.agg.body.getLinearVelocity();
          const spd = vel ? vel.length() : 0;
          if (spd > 0.65) {
            sim.lastHitSoundAt = now;
            window.GolfAudio.playWallHit(spd);
          }
        }
      }
    });
  }

  function applyCameraPreset(instant = false) {
    const course = courses[state.holeIndex];
    if (!course || !camera) return;

    if (sim.camMode === 'overview') {
      ui.btnCam.textContent = '🎥 Z góry';
      camera.lowerBetaLimit = 0.22;
      camera.upperBetaLimit = 1.38;
      if (instant) {
        camera.target.copyFrom(sim.overviewCenter);
      }
      camera.beta = 0.44;
      camera.radius = 23.5;
    } else {
      ui.btnCam.textContent = '🎥 Zza piłki';
      camera.lowerBetaLimit = 0.35;
      camera.upperBetaLimit = 1.36;
      const dx = course.cup.x - course.start.x;
      const dz = course.cup.z - course.start.z;
      camera.alpha = Math.atan2(-dz, -dx);
      camera.beta = 1.02;
      camera.radius = 8.4;
      if (instant && ball) {
        sim.camTargetPos.copyFrom(ball.mesh.position);
        camera.target.copyFrom(ball.mesh.position);
      }
    }
  }

  function loadHole(index, restoredSafePos = null, keepStrokes = false) {
    const safeIdx = Math.max(0, Math.min(courses.length - 1, index));
    state.holeIndex = safeIdx;
    if (!keepStrokes) {
      state.strokes = 0;
    }
    sim.holeCompleted = false;
    sim.pipeCooldown = 0;
    cancelAiming();
    ui.holeModal.style.display = 'none';

    if (courseRuntime) {
      courseRuntime.dispose();
      courseRuntime = null;
    }

    const course = courses[safeIdx];
    courseRuntime = window.GolfModels.buildCourse(scene, mats, course, shadowGen);

    const spawnPos = restoredSafePos || {
      x: course.start.x,
      y: course.start.y,
      z: course.start.z
    };
    state.lastSafePos = { ...spawnPos };
    spawnOrMoveBall(spawnPos);

    sim.overviewCenter.set(
      (course.start.x + course.cup.x) * 0.5,
      (course.start.y + course.cup.y) * 0.5,
      (course.start.z + course.cup.z) * 0.5
    );

    sim.camMode = 'follow';
    applyCameraPreset(true);
    const tierBadge = course.tier === 'pro' ? '🔥 ' : '⛳ ';
    setHint(`${tierBadge}Dołek #${course.id}: ${course.name} • Przeciągnij od piłki, aby uderzyć`);
    updateHud();
    persistLocalState();
  }

  function startCourseMode(modeId) {
    const cfg = getModeCfg(modeId);
    state.courseMode = cfg.id;
    state.strokes = 0;
    state.scorecard = new Array(courses.length).fill(null);
    state.finishedCourse = false;
    state.scoreSubmitted = false;
    state.lastSafePos = { ...courses[cfg.startIdx].start };

    viewedScoreMode = cfg.id;
    ui.courseModal.style.display = 'none';
    ui.scoreModal.style.display = 'none';
    ui.holeModal.style.display = 'none';
    loadHole(cfg.startIdx);
  }

  // --- CELOWANIE SLINGSHOT (MYSZ + DOTYK) ---
  function getBallScreenDistancePx(clientX, clientY) {
    if (!ball || !scene || !camera) return Infinity;
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;

    const viewport = camera.viewport.toGlobal(rect.width, rect.height);
    const proj = BABYLON.Vector3.Project(
      ball.mesh.position,
      BABYLON.Matrix.IdentityReadOnly,
      scene.getTransformMatrix(),
      viewport
    );
    if (proj.z < 0 || proj.z > 1) return Infinity;
    return Math.hypot(proj.x - x, proj.y - y);
  }

  function updateAimVector(clientX, clientY) {
    const dx = clientX - aim.startX;
    const dy = clientY - aim.startY;
    const distPx = Math.hypot(dx, dy);

    if (distPx < CANCEL_DRAG_PX) {
      aim.power01 = 0;
      ui.powerFill.style.width = '0%';
      ui.powerText.textContent = 'ANULUJ';
      return;
    }

    aim.power01 = Math.min(1, (distPx - CANCEL_DRAG_PX) / (MAX_DRAG_PX - CANCEL_DRAG_PX));

    const forward = camera.target.subtract(camera.position);
    forward.y = 0;
    if (forward.lengthSquared() < 0.0001) {
      forward.set(0, 0, 1);
    } else {
      forward.normalize();
    }
    const right = new BABYLON.Vector3(forward.z, 0, -forward.x);

    const shotVec = right.scale(-dx).add(forward.scale(dy));
    if (shotVec.lengthSquared() > 0.0001) {
      shotVec.normalize();
      aim.dir.copyFrom(shotVec);
    }

    const pct = Math.round(aim.power01 * 100);
    ui.powerFill.style.width = `${pct}%`;
    ui.powerText.textContent = `${pct}%`;
  }

  function cancelAiming() {
    if (!aim.active) return;
    if (aim.pointerId !== null) {
      try { canvas.releasePointerCapture(aim.pointerId); } catch (_) {}
    }
    aim.active = false;
    aim.pointerId = null;
    aim.power01 = 0;
    ui.powerWrap.style.display = 'none';
    if (camera) camera.attachControl(canvas, true);
  }

  function shootBall() {
    if (!ball || sim.holeCompleted || sim.ballMoving || sim.swingPending || aim.power01 <= 0.015) return;

    const powerSnapshot = aim.power01;
    const dirSnapshot = aim.dir.clone();

    state.lastSafePos = {
      x: ball.mesh.position.x,
      y: Math.max(ball.mesh.position.y, courses[state.holeIndex].start.y),
      z: ball.mesh.position.z
    };

    sim.swingPending = true;

    // Piłka startuje dokładnie w chwili, gdy łopatka puttera trafia w nią na dole zamachu (po 95 ms)
    window.GolfModels.triggerGolferSwing(golfer, powerSnapshot, () => {
      sim.swingPending = false;
      if (!ball || sim.holeCompleted) return;

      const curvedPower = Math.pow(powerSnapshot, 1.22);
      const speed = curvedPower * MAX_SHOT_SPEED;
      const impulse = dirSnapshot.scale(speed);

      ball.agg.body.setLinearVelocity(impulse);
      ball.agg.body.setAngularVelocity(BABYLON.Vector3.Zero());

      state.strokes += 1;
      sim.ballMoving = true;
      sim.restTimer = 0;
      sim.inCupTimer = 0;

      window.GolfAudio.playPutt(powerSnapshot);
      updateHud();
      persistLocalState();
    });
  }

  function bindPointerControls() {
    canvas.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      if (sim.holeCompleted || sim.ballMoving || !ball) return;

      const grabRadius = e.pointerType === 'touch' ? 70 : 50;
      const distToBall = getBallScreenDistancePx(e.clientX, e.clientY);

      if (distToBall <= grabRadius) {
        e.preventDefault();
        aim.active = true;
        aim.pointerId = e.pointerId;
        aim.startX = e.clientX;
        aim.startY = e.clientY;
        aim.power01 = 0;

        camera.detachControl();
        try { canvas.setPointerCapture(e.pointerId); } catch (_) {}

        ui.powerWrap.style.display = 'block';
        ui.powerFill.style.width = '0%';
        ui.powerText.textContent = '0%';
        setHint('Odciągnij i puść, aby uderzyć • Wróć na piłkę, aby anulować');
      }
    });

    canvas.addEventListener('pointermove', (e) => {
      if (!aim.active || e.pointerId !== aim.pointerId) return;
      e.preventDefault();
      updateAimVector(e.clientX, e.clientY);
    });

    const finishPointer = (e) => {
      if (!aim.active || e.pointerId !== aim.pointerId) return;
      const shouldShoot = e.type === 'pointerup' && aim.power01 > 0.015;
      const powerSnapshot = aim.power01;
      cancelAiming();

      if (shouldShoot && powerSnapshot > 0.015) {
        aim.power01 = powerSnapshot;
        shootBall();
        aim.power01 = 0;
        setHint('Piłka w ruchu…');
      } else {
        orientAimTowardsCup(ball ? ball.mesh.position : null);
        setHint('Strzał anulowany • Przeciągnij od piłki, aby wycelować');
      }
    };

    canvas.addEventListener('pointerup', finishPointer);
    canvas.addEventListener('pointercancel', finishPointer);
    if (sim.holeCompleted || sim.ballMoving || sim.swingPending || !ball) return;
  }

  // --- ZAKOŃCZENIE DOŁKA I CAŁEGO POLA ---
  async function onHoleCompleted() {
    if (sim.holeCompleted) return;
    sim.holeCompleted = true;
    sim.ballMoving = false;
    cancelAiming();

    const course = courses[state.holeIndex];
    const cfg = getModeCfg(state.courseMode);
    state.scorecard[state.holeIndex] = state.strokes;

    window.GolfAudio.playCupDrop();
    window.GolfModels.triggerGolferCelebrate(golfer);
    window.GolfModels.spawnCupCelebration(scene, new BABYLON.Vector3(course.cup.x, course.cup.y, course.cup.z));
    updateHud();

    const allDone = isActiveModeAllDone();
    if (allDone) {
      state.finishedCourse = true;
    }
    persistLocalState();

    const term = formatGolfTerm(state.strokes, course.par);
    const isLastHoleInMode = state.holeIndex >= cfg.endIdx;

    setTimeout(async () => {
      if (allDone) {
        let totalStrokes = 0;
        const modeScorecard = [];
        for (let i = cfg.startIdx; i <= cfg.endIdx; i++) {
          totalStrokes += state.scorecard[i] || 0;
          modeScorecard.push(state.scorecard[i]);
        }
        const totalPar = getModePar(state.courseMode);
        const diff = totalStrokes - totalPar;
        const diffLabel = diff > 0 ? `+${diff}` : String(diff);
        const points = calcTournamentPoints(state.courseMode);
        const isNewBest = saveBestRecordIfBetter(state.courseMode, totalStrokes, points);

        ui.holeModalTitle.textContent = isLastHoleInMode
          ? `🏆 ${cfg.label} ukończone!`
          : `⛳ Poprawiono wynik pola! (${term})`;
        ui.holeModalSub.textContent = `Dołek #${course.id}: ${term} (${state.strokes} uderzeń)`;
        ui.holeModalExtra.style.display = 'block';
        ui.holeModalExtra.innerHTML =
          `Wariant: <strong>${cfg.label}</strong><br/>` +
          `Łączny wynik: <strong>${totalStrokes} uderzeń</strong> (${diffLabel} względem PAR ${totalPar})<br/>` +
          `Punkty rankingowe Hub: <strong>${points} pkt</strong>` +
          (isNewBest ? `<br/><span style="color:var(--gold);font-weight:700;">★ Nowy rekord osobisty w tym trybie!</span>` : '');
        ui.btnNextHole.textContent = isLastHoleInMode ? '📊 Pełna karta wyników' : 'Następny dołek →';

        if ((!state.scoreSubmitted || isNewBest) && window.parent && typeof window.parent.saveGameScore === 'function') {
          state.scoreSubmitted = true;
          persistLocalState();
          try {
            await window.parent.saveGameScore(
              'minigolf',
              'solo',
              diff <= 0 ? 'win' : 'finish',
              points,
              {
                courseMode: state.courseMode,
                totalStrokes,
                totalPar,
                diffToPar: diff,
                scorecard: modeScorecard
              }
            );
          } catch (_) {}
        }
      } else {
        ui.holeModalTitle.textContent = term;
        ui.holeModalSub.textContent =
          `Dołek #${course.id} (${course.name}) ukończony w ${state.strokes} ` +
          `${state.strokes === 1 ? 'uderzeniu' : 'uderzeniach'} (PAR ${course.par}).`;
        ui.holeModalExtra.style.display = 'none';
        ui.btnNextHole.textContent = isLastHoleInMode ? '📊 Karta wyników' : 'Następny dołek →';
      }

      ui.holeModal.style.display = 'flex';
    }, 540);
  }

  // --- KARTA WYNIKÓW (Z PRZEŁĄCZNIKIEM WARIANTÓW 1–9 / 10–18 / 1–18) ---
  function renderScorecardModal(modeToView = null) {
    viewedScoreMode = modeToView || state.courseMode;
    const cfg = getModeCfg(viewedScoreMode);

    if (ui.scoreModalTitle) {
      ui.scoreModalTitle.textContent = `📊 Karta wyników — ${cfg.label}`;
    }
    if (ui.scoreCourseSeg) {
      ui.scoreCourseSeg.querySelectorAll('[data-course-mode]').forEach((b) => {
        b.classList.toggle('active', b.getAttribute('data-course-mode') === viewedScoreMode);
      });
    }

    const best = getBestRecord(viewedScoreMode);
    if (best) {
      const bDiff = best.strokes - best.par;
      const bSign = bDiff > 0 ? `+${bDiff}` : String(bDiff);
      ui.bestRecordBanner.textContent =
        `Rekord (${cfg.label}): ${best.strokes} uderzeń (${bSign} do PAR) • ${best.points} pkt`;
    } else {
      ui.bestRecordBanner.textContent =
        `Rekord (${cfg.label}): ukończ wszystkie ${cfg.count} dołków tego trybu, aby zapisać wynik`;
    }

    let sumPar = 0;
    let sumStrokes = 0;
    let rowsHtml = '';

    for (let idx = cfg.startIdx; idx <= cfg.endIdx; idx++) {
      const c = courses[idx];
      if (!c) continue;
      sumPar += c.par;
      const isSameMode = viewedScoreMode === state.courseMode;
      const s = isSameMode ? state.scorecard[idx] : null;
      const hasScore = typeof s === 'number' && s > 0;
      if (hasScore) sumStrokes += s;

      const diff = hasScore ? s - c.par : null;
      const diffTxt = diff === null ? '—' : (diff > 0 ? `+${diff}` : String(diff));
      const rowCls = (isSameMode && idx === state.holeIndex) ? ' class="active-row"' : '';
      const dispVal = hasScore ? s : (isSameMode && idx === state.holeIndex ? state.strokes : '—');

      rowsHtml += `
        <tr${rowCls}>
          <td>#${c.id}</td>
          <td style="text-align:left;">${c.name}</td>
          <td>${c.par}</td>
          <td><strong>${dispVal}</strong></td>
          <td>${diffTxt}</td>
          <td><button class="hole-jump-btn" data-jump-hole="${idx}">Graj</button></td>
        </tr>
      `;
    }

    ui.scoreTableWrap.innerHTML = `
      <table class="score-table">
        <thead>
          <tr>
            <th>#</th>
            <th style="text-align:left;">Tor</th>
            <th>PAR</th>
            <th>Uderz.</th>
            <th>+/-</th>
            <th>Skok</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
        <tfoot>
          <tr>
            <th colspan="2" style="text-align:left;">SUMA UKOŃCZONYCH</th>
            <th>${sumPar}</th>
            <th>${sumStrokes || '—'}</th>
            <th colspan="2"></th>
          </tr>
        </tfoot>
      </table>
    `;

    ui.scoreTableWrap.querySelectorAll('[data-jump-hole]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-jump-hole'));
        if (viewedScoreMode !== state.courseMode) {
          state.courseMode = viewedScoreMode;
          state.scorecard = new Array(courses.length).fill(null);
          state.finishedCourse = false;
          state.scoreSubmitted = false;
        }
        ui.scoreModal.style.display = 'none';
        loadHole(idx);
      });
    });

    ui.scoreModal.style.display = 'flex';
  }

  // --- FIZYKA STREF TERENOWYCH I RUR TELEPORTUJĄCYCH ---
  function applyZonesAndPipes(dt, ballPos, body, vel) {
    if (!courseRuntime) return 'turf';

    // 1. Sprawdzenie wlotu do rury teleportującej
    if (sim.pipeCooldown <= 0 && courseRuntime.pipes && courseRuntime.pipes.length > 0) {
      const groundY = ballPos.y - window.GolfModels.BALL_RADIUS;
      for (const p of courseRuntime.pipes) {
        const dXZ = Math.hypot(ballPos.x - p.inX, ballPos.z - p.inZ);
        if (dXZ < 0.50 && Math.abs(groundY - p.inY) < 0.36) {
          sim.pipeCooldown = 0.75;
          window.GolfAudio.playPipe();

          const exitPos = {
            x: p.outX + p.dirX * 0.44,
            y: p.outY + window.GolfModels.BALL_RADIUS + 0.02,
            z: p.outZ + p.dirZ * 0.44
          };
          spawnOrMoveBall(exitPos);
          sim.ballMoving = true;
          ball.agg.body.setLinearVelocity(
            new BABYLON.Vector3(p.dirX * p.exitSpeed, 0, p.dirZ * p.exitSpeed)
          );
          setHint('🌀 Teleport rurowy! Piłka wystrzelona na dalszą część toru');
          return 'pipe';
        }
      }
    }

    // 2. Sprawdzenie stref nawierzchni (sand, ice, boost, slope)
    let detectedSurface = 'turf';
    const groundY = ballPos.y - window.GolfModels.BALL_RADIUS;

    if (courseRuntime.zones && courseRuntime.zones.length > 0) {
      for (const z of courseRuntime.zones) {
        if (
          ballPos.x >= z.minX &&
          ballPos.x <= z.maxX &&
          ballPos.z >= z.minZ &&
          ballPos.z <= z.maxZ &&
          Math.abs(groundY - z.y) < 0.28
        ) {
          if (z.type === 'sand') {
            detectedSurface = 'sand';
            if (sim.ballMoving && vel.length() > 1.3 && sim.sandSoundCd <= 0) {
              sim.sandSoundCd = 0.55;
              window.GolfAudio.playSand();
            }
          } else if (z.type === 'ice') {
            if (detectedSurface === 'turf') detectedSurface = 'ice';
          } else if (z.type === 'boost') {
            detectedSurface = 'boost';
            const f = z.force || 9.0;
            const nv = vel.add(new BABYLON.Vector3((z.dirX || 0) * f * dt * 2.4, 0, (z.dirZ || 1) * f * dt * 2.4));
            if (nv.length() > 21.5) nv.normalize().scaleInPlace(21.5);
            body.setLinearVelocity(nv);
            sim.ballMoving = true;
            sim.restTimer = 0;
            if (sim.boostSoundCd <= 0) {
              sim.boostSoundCd = 0.45;
              window.GolfAudio.playBoost();
            }
          } else if (z.type === 'slope') {
            if (detectedSurface === 'turf') detectedSurface = 'slope';
            if (sim.ballMoving) {
              const nv = body.getLinearVelocity();
              nv.x += (z.forceX || 0) * dt * 3.1;
              nv.z += (z.forceZ || 0) * dt * 3.1;
              body.setLinearVelocity(nv);
            }
          }
        }
      }
    }

    // Dopasowanie oporu toczenia Havok do aktywnej nawierzchni
    if (detectedSurface === 'sand') {
      body.setLinearDamping(4.2);
    } else if (detectedSurface === 'ice') {
      body.setLinearDamping(0.05);
    } else {
      body.setLinearDamping(0.68);
    }

    updateSurfaceBadge(detectedSurface);
    return detectedSurface;
  }

  // --- GŁÓWNA PĘTLA FIZYKI, AVATARA I KAMERY ---
  function updateFrame(dt) {
    sim.elapsedSec += dt;
    if (sim.pipeCooldown > 0) sim.pipeCooldown = Math.max(0, sim.pipeCooldown - dt);
    if (sim.boostSoundCd > 0) sim.boostSoundCd = Math.max(0, sim.boostSoundCd - dt);
    if (sim.sandSoundCd > 0) sim.sandSoundCd = Math.max(0, sim.sandSoundCd - dt);

    let ballPos = ball ? ball.mesh.position : null;
    window.GolfModels.updateObstacles(courseRuntime, sim.elapsedSec, dt, ballPos);

    if (ball && !sim.holeCompleted) {
      let body = ball.agg.body;
      let vel = body.getLinearVelocity();
      const course = courses[state.holeIndex];
      const cup = course.cup;

      // 1. Wypadnięcie do wody / poza tor
      if (ballPos.y < -0.78 || Math.abs(ballPos.x) > 38 || Math.abs(ballPos.z) > 38) {
        window.GolfAudio.playSplash();
        spawnOrMoveBall(state.lastSafePos);
        setHint('💦 Plusk! Piłka wraca na miejsce ostatniego uderzenia');
        return;
      }

      // 2. Strefy specjalne i portale rurowe
      const surf = applyZonesAndPipes(dt, ballPos, body, vel);
      if (surf === 'pipe') {
        // Piłka została przeniesiona do wylotu rury w tej klatce
        return;
      }

      ballPos = ball.mesh.position;
      body = ball.agg.body;
      vel = body.getLinearVelocity();
      const speed = vel.length();

      // 3. Sprawdzenie wpadnięcia do fizycznej studzienki dołka
      const distToCupXZ = Math.hypot(ballPos.x - cup.x, ballPos.z - cup.z);
      const insideCupPit = distToCupXZ < (cup.radius || 0.44) * 0.88 && ballPos.y < cup.y + 0.06;

      if (insideCupPit) {
        body.setLinearVelocity(vel.scale(Math.pow(0.06, dt)));
        sim.inCupTimer += dt;
        if (sim.inCupTimer >= 0.14 || speed < 0.8) {
          body.setLinearVelocity(BABYLON.Vector3.Zero());
          body.setAngularVelocity(BABYLON.Vector3.Zero());
          onHoleCompleted();
          return;
        }
      } else {
        sim.inCupTimer = 0;
      }

      // 4. Naturalne wyhamowanie pełzającej piłki (na lodzie pozwalamy jej sunąć dłużej)
      if (sim.ballMoving && !insideCupPit) {
        const crawlLimit = surf === 'ice' ? 0.24 : 0.85;
        const stopThreshold = surf === 'ice' ? 0.06 : 0.11;
        const stopDelay = surf === 'slope' ? 0.36 : 0.18;

        if (speed < crawlLimit && Math.abs(vel.y) < 0.04 && surf !== 'ice' && surf !== 'boost') {
          body.setLinearVelocity(vel.scale(Math.pow(0.22, dt)));
        }

        if (speed < stopThreshold && Math.abs(vel.y) < 0.04) {
          sim.restTimer += dt;
          if (sim.restTimer >= stopDelay) {
            body.setLinearVelocity(BABYLON.Vector3.Zero());
            body.setAngularVelocity(BABYLON.Vector3.Zero());
            sim.ballMoving = false;
            sim.restTimer = 0;
            state.lastSafePos = {
              x: ballPos.x,
              y: ballPos.y,
              z: ballPos.z
            };
            orientAimTowardsCup(ballPos);
            persistLocalState();
            setHint('Gotowe do strzału • Przeciągnij od piłki');
          }
        } else {
          sim.restTimer = 0;
        }
      } else if (!sim.ballMoving && speed > 0.35) {
        sim.ballMoving = true;
      }
    }

    // 5. Płynne prowadzenie kamery
    if (camera && ball) {
      const desiredTarget = sim.camMode === 'overview' ? sim.overviewCenter : ball.mesh.position;
      BABYLON.Vector3.LerpToRef(camera.target, desiredTarget, Math.min(1, dt * 7.5), camera.target);
    }

    // 6. Aktualizacja celownika 3D oraz Avatara Gracza (On / Ona / Kij)
    const canShoot = Boolean(ball && !sim.ballMoving && !sim.holeCompleted);
    const activeBallPos = ball ? ball.mesh.position : null;

    window.GolfModels.updateAimingRig(
      aimRig,
      activeBallPos,
      canShoot,
      aim.active,
      aim.dir,
      aim.power01,
      sim.elapsedSec
    );

    window.GolfModels.updateGolferAvatar(golfer, {
      ballPos: activeBallPos,
      canShoot,
      isAiming: aim.active,
      dirVec: aim.dir,
      power01: aim.power01,
      timeSec: sim.elapsedSec,
      dt,
      cameraPos: camera ? camera.position : null,
      courseDef: courses[state.holeIndex]
    });
    const canShoot = Boolean(ball && !sim.ballMoving && !sim.swingPending && !sim.holeCompleted);
  }

  // --- PODPIĘCIE PRZYCISKÓW UI I KLAWIATURY ---
  function bindUiEvents() {
    if (ui.btnAvatar) {
      ui.btnAvatar.addEventListener('click', () => {
        cycleAvatarMode();
      });
    }

    if (ui.avatarSegGroup) {
      ui.avatarSegGroup.querySelectorAll('[data-avatar]').forEach((btn) => {
        btn.addEventListener('click', () => {
          applyAvatarSetting(btn.getAttribute('data-avatar'));
        });
      });
    }

    if (ui.btnCourseMode) {
      ui.btnCourseMode.addEventListener('click', () => {
        cancelAiming();
        updateHud();
        ui.courseModal.style.display = 'flex';
      });
    }

    document.querySelectorAll('[data-select-course]').forEach((card) => {
      card.addEventListener('click', () => {
        const chosen = card.getAttribute('data-select-course');
        startCourseMode(chosen);
      });
    });

    if (ui.btnCloseCourseModal) {
      ui.btnCloseCourseModal.addEventListener('click', () => {
        ui.courseModal.style.display = 'none';
      });
    }

    if (ui.scoreCourseSeg) {
      ui.scoreCourseSeg.querySelectorAll('[data-course-mode]').forEach((btn) => {
        btn.addEventListener('click', () => {
          renderScorecardModal(btn.getAttribute('data-course-mode'));
        });
      });
    }

    ui.btnCam.addEventListener('click', () => {
      sim.camMode = sim.camMode === 'follow' ? 'overview' : 'follow';
      applyCameraPreset(false);
    });

    ui.btnReset.addEventListener('click', () => {
      const course = courses[state.holeIndex];
      if (!course) return;
      cancelAiming();
      state.lastSafePos = { ...course.start };
      spawnOrMoveBall(course.start);
      setHint('Cofnięto piłkę na start dołka');
    });

    ui.btnScore.addEventListener('click', () => {
      cancelAiming();
      renderScorecardModal(state.courseMode);
    });

    ui.btnSound.addEventListener('click', () => {
      const muted = window.GolfAudio.toggleMute();
      ui.btnSound.textContent = muted ? '🔇' : '🔊';
    });

    ui.btnRules.addEventListener('click', () => {
      cancelAiming();
      ui.rulesModal.style.display = 'flex';
    });

    ui.btnCloseRules.addEventListener('click', () => {
      ui.rulesModal.style.display = 'none';
    });

    ui.btnCloseScore.addEventListener('click', () => {
      ui.scoreModal.style.display = 'none';
    });

    ui.btnRestartCourse.addEventListener('click', () => {
      startCourseMode(viewedScoreMode || state.courseMode);
    });

    ui.btnReplayHole.addEventListener('click', () => {
      state.scorecard[state.holeIndex] = null;
      state.finishedCourse = false;
      loadHole(state.holeIndex);
    });

    ui.btnNextHole.addEventListener('click', () => {
      ui.holeModal.style.display = 'none';
      const cfg = getModeCfg(state.courseMode);
      if (state.holeIndex < cfg.endIdx) {
        loadHole(state.holeIndex + 1);
      } else {
        renderScorecardModal(state.courseMode);
      }
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (aim.active) {
          cancelAiming();
          setHint('Strzał anulowany');
        }
        ui.rulesModal.style.display = 'none';
        ui.scoreModal.style.display = 'none';
        if (ui.courseModal) ui.courseModal.style.display = 'none';
      } else if (e.key === 'v' || e.key === 'V') {
        cycleAvatarMode();
      } else if (e.key === 'c' || e.key === 'C') {
        ui.btnCam.click();
      } else if (e.key === 'r' || e.key === 'R') {
        ui.btnReset.click();
      } else if (e.key === 'm' || e.key === 'M') {
        ui.btnSound.click();
      }
    });
  }

  // --- SYNCHRONIZACJA MOTYWÓW I MOSTEK ZAPISU ANDREW HUB ---
  function setupHubThemeSync() {
    const syncNow = () => {
      const hubTheme = document.body.getAttribute('data-hub-theme') || 'default';
      window.GolfModels.applyTheme(scene, mats, hubTheme);
    };
    syncNow();

    const observer = new MutationObserver(syncNow);
    observer.observe(document.body, {
      attributes: true,
      attributeFilter: ['data-hub-theme']
    });

    window.addEventListener('message', (ev) => {
      if (ev.data && ev.data.type === 'HUB_THEME_SYNC' && ev.data.theme) {
        document.body.setAttribute('data-hub-theme', ev.data.theme);
      }
    });
  }

  function normalizeScorecard(arr) {
    const out = new Array(courses.length).fill(null);
    if (Array.isArray(arr)) {
      for (let i = 0; i < Math.min(arr.length, courses.length); i++) {
        out[i] = typeof arr[i] === 'number' ? arr[i] : null;
      }
    }
    return out;
  }

  window.__hubBridge = {
    read: function () {
      const cfg = getModeCfg(state.courseMode);
      const posInMode = state.holeIndex - cfg.startIdx + 1;
      const hasProgress =
        state.holeIndex > cfg.startIdx ||
        state.strokes > 0 ||
        state.scorecard.some(Boolean);
      return {
        finished: Boolean(state.finishedCourse),
        active: hasProgress && !state.finishedCourse,
        summary: `${cfg.label} • Dołek ${posInMode}/${cfg.count} • Uderzenia: ${getActiveModeStrokes()}`,
        payload: {
          state: JSON.parse(JSON.stringify(state))
        }
      };
    },
    restore: function (_, data) {
      if (!data || !data.state || !scene) return false;
      const saved = data.state;
      state.courseMode = COURSE_MODES[saved.courseMode] ? saved.courseMode : 'classic';
      if (saved.avatarMode) {
        applyAvatarSetting(saved.avatarMode);
      }
      const cfg = getModeCfg(state.courseMode);
      const rawHole = Number(saved.holeIndex) || cfg.startIdx;
      state.holeIndex = Math.max(cfg.startIdx, Math.min(cfg.endIdx, rawHole));
      state.strokes = Math.max(0, Number(saved.strokes) || 0);
      state.scorecard = normalizeScorecard(saved.scorecard);
      state.finishedCourse = Boolean(saved.finishedCourse);
      state.scoreSubmitted = Boolean(saved.scoreSubmitted);

      const safePos = saved.lastSafePos || courses[state.holeIndex].start;
      loadHole(state.holeIndex, safePos, true);
      setHint(`💾 Wczytano sesję (${cfg.label}, Dołek #${courses[state.holeIndex].id})`);
      return true;
    }
  };

  // --- START SILNIKA BABYLON.JS + HAVOK WASM ---
  async function init() {
    try {
      if (typeof BABYLON === 'undefined' || typeof HavokPhysics === 'undefined') {
        throw new Error('Brak bibliotek Babylon.js lub Havok z CDN.');
      }

      engine = new BABYLON.Engine(canvas, true, {
        preserveDrawingBuffer: true,
        stencil: true,
        powerPreference: 'high-performance'
      });
      const dpr = Math.min(window.devicePixelRatio || 1, 1.65);
      engine.setHardwareScalingLevel(1 / dpr);

      scene = new BABYLON.Scene(engine);
      scene.clearColor = new BABYLON.Color4(0.05, 0.11, 0.2, 1);
      scene.fogMode = BABYLON.Scene.FOGMODE_LINEAR;
      scene.fogStart = 38;
      scene.fogEnd = 86;
      scene.fogColor = new BABYLON.Color3(0.05, 0.11, 0.2);

      const havokInstance = await HavokPhysics();
      const hkPlugin = new BABYLON.HavokPlugin(true, havokInstance);
      scene.enablePhysics(new BABYLON.Vector3(0, -13.5, 0), hkPlugin);

      camera = new BABYLON.ArcRotateCamera(
        'golfCam',
        -Math.PI / 2,
        1.02,
        8.4,
        new BABYLON.Vector3(0, 0.2, -6.5),
        scene
      );
      camera.lowerRadiusLimit = 3.6;
      camera.upperRadiusLimit = 30;
      camera.wheelDeltaPercentage = 0.025;
      camera.pinchDeltaPercentage = 0.0012;
      camera.panningSensibility = 0;
      camera.attachControl(canvas, true);

      const hemi = new BABYLON.HemisphericLight('hemiLight', new BABYLON.Vector3(0.2, 1, 0.1), scene);
      hemi.intensity = 0.74;
      hemi.groundColor = new BABYLON.Color3(0.14, 0.2, 0.28);

      const sun = new BABYLON.DirectionalLight('sunLight', new BABYLON.Vector3(-0.55, -1, 0.45), scene);
      sun.position.set(14, 24, -14);
      sun.intensity = 0.85;

      shadowGen = new BABYLON.ShadowGenerator(1024, sun);
      shadowGen.useBlurExponentialShadowMap = true;
      shadowGen.blurKernel = 16;

      mats = window.GolfModels.createMaterials(scene);
      aimRig = window.GolfModels.createAimingRig(scene);
      golfer = window.GolfModels.createGolferAvatar(scene, shadowGen);
      applyAvatarSetting(state.avatarMode);

      setupHubThemeSync();
      bindPointerControls();
      bindUiEvents();

      // Odtworzenie sesji lokalnej (lub migracja z v1)
      let restored = false;
      try {
        const raw = localStorage.getItem(STORAGE_SAVE_KEY) || localStorage.getItem('andrew_hub_minigolf3d_save_v1');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && !parsed.finishedCourse && typeof parsed.holeIndex === 'number') {
            restored = window.__hubBridge.restore(null, { state: parsed });
          }
        }
      } catch (_) {}

      if (!restored) {
        loadHole(0);
      }

      ui.loadingOverlay.style.display = 'none';

      scene.onBeforeRenderObservable.add(() => {
        const dt = Math.min(0.05, engine.getDeltaTime() / 1000);
        updateFrame(dt);
      });

      engine.runRenderLoop(() => {
        scene.render();
      });

      window.addEventListener('resize', () => {
        engine.resize();
      });
    } catch (err) {
      console.error('Mini-Golf 3D init error:', err);
      if (ui.loadingText) {
        ui.loadingText.textContent = 'Błąd inicjalizacji WebGL / Havok WASM: ' + (err.message || err);
      }
    }
  }

  init();
})();
