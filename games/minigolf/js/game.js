// Główny kontroler Mini-Golf 3D (Babylon.js + Havok WASM) dla ekosystemu Andrew Hub
(function () {
  const STORAGE_SAVE_KEY = 'andrew_hub_minigolf3d_save_v1';
  const STORAGE_BEST_KEY = 'andrew_hub_minigolf3d_best_v1';
  const MAX_SHOT_SPEED = 17.5;
  const MAX_DRAG_PX = 180;
  const CANCEL_DRAG_PX = 16;

  const canvas = document.getElementById('renderCanvas');
  const courses = window.GolfCourses || [];

  // Elementy DOM
  const ui = {
    hole: document.getElementById('hudHole'),
    holeName: document.getElementById('hudHoleName'),
    par: document.getElementById('hudPar'),
    strokes: document.getElementById('hudStrokes'),
    total: document.getElementById('hudTotal'),
    btnCam: document.getElementById('btnCamView'),
    btnReset: document.getElementById('btnResetBall'),
    btnScore: document.getElementById('btnScorecard'),
    btnSound: document.getElementById('btnToggleSound'),
    btnRules: document.getElementById('btnRules'),
    powerWrap: document.getElementById('powerBarWrap'),
    powerFill: document.getElementById('powerBarFill'),
    powerText: document.getElementById('powerBarText'),
    aimHint: document.getElementById('aimHint'),
    loadingOverlay: document.getElementById('loadingOverlay'),
    loadingText: document.getElementById('loadingText'),
    holeModal: document.getElementById('holeModal'),
    holeModalTitle: document.getElementById('holeModalTitle'),
    holeModalSub: document.getElementById('holeModalSub'),
    holeModalExtra: document.getElementById('holeModalExtra'),
    btnReplayHole: document.getElementById('btnReplayHole'),
    btnNextHole: document.getElementById('btnNextHole'),
    scoreModal: document.getElementById('scoreModal'),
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

  // Stan rozgrywki
  let state = {
    holeIndex: 0,
    strokes: 0,
    scorecard: new Array(courses.length).fill(null), // liczba uderzeń na każdym dołku
    finishedCourse: false,
    scoreSubmitted: false,
    lastSafePos: { x: 0, y: 0.21, z: -6.5 }
  };

  // Stan symulacji bieżącego dołka
  let sim = {
    elapsedSec: 0,
    ballMoving: false,
    holeCompleted: false,
    restTimer: 0,
    inCupTimer: 0,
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

  // --- POMOCNICY PUNKTACJI I REKORDU ---
  function getTotalPar() {
    return courses.reduce((acc, c) => acc + c.par, 0);
  }

  function getTotalStrokes() {
    let sum = 0;
    for (let i = 0; i < courses.length; i++) {
      if (typeof state.scorecard[i] === 'number') {
        sum += state.scorecard[i];
      } else if (i === state.holeIndex) {
        sum += state.strokes;
      }
    }
    return sum;
  }

  // Przelicznik na punkty rankingowe Andrew Hub (im mniej uderzeń, tym więcej punktów)
  function calcTournamentPoints() {
    const totalPar = getTotalPar();
    const totalStrokes = state.scorecard.reduce((a, b) => a + (b || 0), 0);
    const diff = totalStrokes - totalPar;
    const holeInOnes = state.scorecard.filter(s => s === 1).length;
    return Math.max(100, 2000 - diff * 90 + holeInOnes * 120);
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

  function getBestRecord() {
    try {
      const raw = localStorage.getItem(STORAGE_BEST_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function saveBestRecordIfBetter(totalStrokes, points) {
    const prev = getBestRecord();
    if (!prev || totalStrokes < prev.strokes || (totalStrokes === prev.strokes && points > prev.points)) {
      const rec = { strokes: totalStrokes, points, par: getTotalPar(), ts: Date.now() };
      try { localStorage.setItem(STORAGE_BEST_KEY, JSON.stringify(rec)); } catch (_) {}
      return true;
    }
    return false;
  }

  function persistLocalState() {
    try {
      localStorage.setItem(STORAGE_SAVE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  // --- AKTUALIZACJA INTERFEJSU HUD ---
  function updateHud() {
    const course = courses[state.holeIndex];
    if (!course) return;
    ui.hole.textContent = `${state.holeIndex + 1} / ${courses.length}`;
    ui.holeName.textContent = course.name;
    ui.par.textContent = String(course.par);
    ui.strokes.textContent = String(state.strokes);
    ui.total.textContent = String(getTotalStrokes());
  }

  function setHint(text) {
    if (ui.aimHint) ui.aimHint.textContent = text;
  }

  // --- ZARZĄDZANIE PIŁKĄ I DOŁKIEM ---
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

    // Obsługa dźwięków i animacji przy zderzeniach w Havok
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
      camera.beta = 0.42;
      camera.radius = 21.5;
    } else {
      ui.btnCam.textContent = '🎥 Zza piłki';
      camera.lowerBetaLimit = 0.35;
      camera.upperBetaLimit = 1.36;
      const dx = course.cup.x - course.start.x;
      const dz = course.cup.z - course.start.z;
      camera.alpha = Math.atan2(-dz, -dx);
      camera.beta = 1.04;
      camera.radius = 8.2;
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
    setHint(`Dołek ${safeIdx + 1}: ${course.name} • Przeciągnij od piłki, aby uderzyć`);
    updateHud();
    persistLocalState();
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

    // Rzutowanie ruchu kursora na płaszczyznę XZ względem aktualnego kąta kamery
    const forward = camera.target.subtract(camera.position);
    forward.y = 0;
    if (forward.lengthSquared() < 0.0001) {
      forward.set(0, 0, 1);
    } else {
      forward.normalize();
    }
    // Układ lewoskrętny Babylon.js: wektor "w prawo" na ekranie to (forward.z, 0, -forward.x)
    const right = new BABYLON.Vector3(forward.z, 0, -forward.x);

    // Ciągnięcie w dół ekranu (+dy) strzela do przodu (+forward); ciągnięcie w lewo (-dx) strzela w prawo (+right)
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
    if (!ball || sim.holeCompleted || sim.ballMoving || aim.power01 <= 0.015) return;

    state.lastSafePos = {
      x: ball.mesh.position.x,
      y: Math.max(ball.mesh.position.y, courses[state.holeIndex].start.y),
      z: ball.mesh.position.z
    };

    // Lekko nieliniowa krzywa mocy — ułatwia delikatne dobicia przy samym dołku
    const curvedPower = Math.pow(aim.power01, 1.22);
    const speed = curvedPower * MAX_SHOT_SPEED;
    const impulse = aim.dir.scale(speed);

    ball.agg.body.setLinearVelocity(impulse);
    ball.agg.body.setAngularVelocity(BABYLON.Vector3.Zero());

    state.strokes += 1;
    sim.ballMoving = true;
    sim.restTimer = 0;
    sim.inCupTimer = 0;

    window.GolfAudio.playPutt(aim.power01);
    updateHud();
    persistLocalState();
  }

  function bindPointerControls() {
    canvas.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      if (sim.holeCompleted || sim.ballMoving || !ball) return;

      const grabRadius = e.pointerType === 'touch' ? 68 : 48;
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
        setHint('Strzał anulowany • Przeciągnij od piłki, aby wycelować');
      }
    };

    canvas.addEventListener('pointerup', finishPointer);
    canvas.addEventListener('pointercancel', finishPointer);
  }

  // --- ZAKOŃCZENIE DOŁKA I CAŁEGO POLA ---
  async function onHoleCompleted() {
    if (sim.holeCompleted) return;
    sim.holeCompleted = true;
    sim.ballMoving = false;
    cancelAiming();

    const course = courses[state.holeIndex];
    state.scorecard[state.holeIndex] = state.strokes;

    window.GolfAudio.playCupDrop();
    window.GolfModels.spawnCupCelebration(scene, new BABYLON.Vector3(course.cup.x, course.cup.y, course.cup.z));
    updateHud();

    const allDone = state.scorecard.every(s => typeof s === 'number' && s > 0);
    if (allDone) {
      state.finishedCourse = true;
    }
    persistLocalState();

    const term = formatGolfTerm(state.strokes, course.par);
    const isLastHole = state.holeIndex >= courses.length - 1;

    setTimeout(async () => {
    if (allDone) {
        const totalStrokes = state.scorecard.reduce((a, b) => a + (b || 0), 0);
        const totalPar = getTotalPar();
        const diff = totalStrokes - totalPar;
        const diffLabel = diff > 0 ? `+${diff}` : String(diff);
        const points = calcTournamentPoints();
        const isNewBest = saveBestRecordIfBetter(totalStrokes, points);

        ui.holeModalTitle.textContent = isLastHole ? '🏆 Pole 9 dołków ukończone!' : `⛳ Poprawiono wynik pola! (${term})`;
        ui.holeModalSub.textContent = `Dołek ${state.holeIndex + 1}: ${term} (${state.strokes} uderzeń)`;
        ui.holeModalExtra.style.display = 'block';
        ui.holeModalExtra.innerHTML =
          `Łączny wynik (9 dołków): <strong>${totalStrokes} uderzeń</strong> (${diffLabel} względem PAR ${totalPar})<br/>` +
          `Punkty rankingowe Hub: <strong>${points} pkt</strong>` +
          (isNewBest ? `<br/><span style="color:var(--gold);font-weight:700;">★ Nowy rekord osobisty!</span>` : '');
        ui.btnNextHole.textContent = isLastHole ? '📊 Pełna karta wyników' : 'Następny dołek →';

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
                totalStrokes,
                totalPar,
                diffToPar: diff,
                scorecard: state.scorecard
              }
            );
          } catch (_) {}
        }
      } else {
        ui.holeModalTitle.textContent = term;
        ui.holeModalSub.textContent =
          `Dołek ${state.holeIndex + 1} (${course.name}) ukończony w ${state.strokes} ` +
          `${state.strokes === 1 ? 'uderzeniu' : 'uderzeniach'} (PAR ${course.par}).`;
        ui.holeModalExtra.style.display = 'none';
        ui.btnNextHole.textContent = isLastHole ? '📊 Karta wyników' : 'Następny dołek →';
      }

      ui.holeModal.style.display = 'flex';
    }, 520);
  }

  // --- KARTA WYNIKÓW (TABELA 9 DOŁKÓW) ---
  function renderScorecardModal() {
    const best = getBestRecord();
    if (best) {
      const bDiff = best.strokes - best.par;
      const bSign = bDiff > 0 ? `+${bDiff}` : String(bDiff);
      ui.bestRecordBanner.textContent =
        `Najlepszy wynik: ${best.strokes} uderzeń (${bSign} do PAR) • ${best.points} pkt`;
    } else {
      ui.bestRecordBanner.textContent = 'Najlepszy wynik: ukończ wszystkie 9 dołków, aby zapisać rekord';
    }

    let sumPar = 0;
    let sumStrokes = 0;
    let rowsHtml = '';

    courses.forEach((c, idx) => {
      sumPar += c.par;
      const s = state.scorecard[idx];
      const hasScore = typeof s === 'number' && s > 0;
      if (hasScore) sumStrokes += s;
      const diff = hasScore ? s - c.par : null;
      const diffTxt = diff === null ? '—' : (diff > 0 ? `+${diff}` : String(diff));
      const rowCls = idx === state.holeIndex ? ' class="active-row"' : '';

      rowsHtml += `
        <tr${rowCls}>
          <td>${idx + 1}</td>
          <td style="text-align:left;">${c.name}</td>
          <td>${c.par}</td>
          <td><strong>${hasScore ? s : (idx === state.holeIndex ? state.strokes : '—')}</strong></td>
          <td>${diffTxt}</td>
          <td><button class="hole-jump-btn" data-jump-hole="${idx}">Graj</button></td>
        </tr>
      `;
    });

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
        ui.scoreModal.style.display = 'none';
        loadHole(idx);
      });
    });

    ui.scoreModal.style.display = 'flex';
  }

  function startNewTournament() {
    state = {
      holeIndex: 0,
      strokes: 0,
      scorecard: new Array(courses.length).fill(null),
      finishedCourse: false,
      scoreSubmitted: false,
      lastSafePos: { ...courses[0].start }
    };
    ui.scoreModal.style.display = 'none';
    ui.holeModal.style.display = 'none';
    loadHole(0);
  }

  // --- GŁÓWNA PĘTLA FIZYKI I KAMERY ---
  function updateFrame(dt) {
    sim.elapsedSec += dt;

    const ballPos = ball ? ball.mesh.position : null;
    window.GolfModels.updateObstacles(courseRuntime, sim.elapsedSec, dt, ballPos);

    if (ball && !sim.holeCompleted) {
      const body = ball.agg.body;
      const vel = body.getLinearVelocity();
      const speed = vel.length();
      const course = courses[state.holeIndex];
      const cup = course.cup;

      // 1. Sprawdzenie wypadnięcia do wody / poza tor
      if (ballPos.y < -0.78 || Math.abs(ballPos.x) > 36 || Math.abs(ballPos.z) > 36) {
        window.GolfAudio.playSplash();
        spawnOrMoveBall(state.lastSafePos);
        setHint('💦 Plusk! Piłka wraca na miejsce ostatniego uderzenia');
        return;
      }

      // 2. Sprawdzenie wpadnięcia do fizycznej studzienki dołka
      const distToCupXZ = Math.hypot(ballPos.x - cup.x, ballPos.z - cup.z);
      const insideCupPit = distToCupXZ < (cup.radius || 0.44) * 0.88 && ballPos.y < cup.y + 0.06;

      if (insideCupPit) {
        // Wewnątrz kubka tłumimy odbicia, żeby piłka nie wyskoczyła z dna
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

      // 3. Naturalne wyhamowanie pełzającej piłki na płaskiej murawie
      if (sim.ballMoving && !insideCupPit) {
        if (speed < 0.85 && Math.abs(vel.y) < 0.04) {
          body.setLinearVelocity(vel.scale(Math.pow(0.22, dt)));
        }

        if (speed < 0.11 && Math.abs(vel.y) < 0.04) {
          sim.restTimer += dt;
          if (sim.restTimer >= 0.18) {
            body.setLinearVelocity(BABYLON.Vector3.Zero());
            body.setAngularVelocity(BABYLON.Vector3.Zero());
            sim.ballMoving = false;
            sim.restTimer = 0;
            state.lastSafePos = {
              x: ballPos.x,
              y: ballPos.y,
              z: ballPos.z
            };
            persistLocalState();
            setHint('Gotowe do strzału • Przeciągnij od piłki');
          }
        } else {
          sim.restTimer = 0;
        }
      } else if (!sim.ballMoving && speed > 0.35) {
        // Np. ruchomy suwak lub łopata wiatraka uderzyła stojącą piłkę
        sim.ballMoving = true;
      }
    }

    // 4. Płynne prowadzenie kamery
    if (camera && ball) {
      const desiredTarget = sim.camMode === 'overview' ? sim.overviewCenter : ball.mesh.position;
      BABYLON.Vector3.LerpToRef(camera.target, desiredTarget, Math.min(1, dt * 7.5), camera.target);
    }

    // 5. Aktualizacja pierścienia i strzałki 3D
    const canShoot = Boolean(ball && !sim.ballMoving && !sim.holeCompleted);
    window.GolfModels.updateAimingRig(
      aimRig,
      ball ? ball.mesh.position : null,
      canShoot,
      aim.active,
      aim.dir,
      aim.power01,
      sim.elapsedSec
    );
  }

  // --- PODPIĘCIE PRZYCISKÓW UI I KLAWIATURY ---
  function bindUiEvents() {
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
      renderScorecardModal();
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
      startNewTournament();
    });

    ui.btnReplayHole.addEventListener('click', () => {
      state.scorecard[state.holeIndex] = null;
      state.finishedCourse = false;
      loadHole(state.holeIndex);
    });

    ui.btnNextHole.addEventListener('click', () => {
      ui.holeModal.style.display = 'none';
      if (state.holeIndex < courses.length - 1) {
        loadHole(state.holeIndex + 1);
      } else {
        renderScorecardModal();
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

  window.__hubBridge = {
    read: function () {
      const hasProgress = state.holeIndex > 0 || state.strokes > 0 || state.scorecard.some(Boolean);
      return {
        finished: Boolean(state.finishedCourse),
        active: hasProgress && !state.finishedCourse,
        summary: `Dołek ${state.holeIndex + 1}/${courses.length} • Uderzenia: ${getTotalStrokes()}`,
        payload: {
          state: JSON.parse(JSON.stringify(state))
        }
      };
    },
    restore: function (_, data) {
      if (!data || !data.state || !scene) return false;
      const saved = data.state;
      state.holeIndex = Math.max(0, Math.min(courses.length - 1, Number(saved.holeIndex) || 0));
      state.strokes = Math.max(0, Number(saved.strokes) || 0);
      state.scorecard = Array.isArray(saved.scorecard) && saved.scorecard.length === courses.length
        ? saved.scorecard
        : new Array(courses.length).fill(null);
      state.finishedCourse = Boolean(saved.finishedCourse);
      state.scoreSubmitted = Boolean(saved.scoreSubmitted);

      const safePos = saved.lastSafePos || courses[state.holeIndex].start;
      loadHole(state.holeIndex, safePos, true);
      setHint(`💾 Wczytano zapis sesji (Dołek ${state.holeIndex + 1}, uderzenia: ${state.strokes})`);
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
      // Ograniczenie skalowania na ekranach Retina/Mobile dla stabilnych 60 FPS
      const dpr = Math.min(window.devicePixelRatio || 1, 1.65);
      engine.setHardwareScalingLevel(1 / dpr);

      scene = new BABYLON.Scene(engine);
      scene.clearColor = new BABYLON.Color4(0.05, 0.09, 0.16, 1);
      scene.fogMode = BABYLON.Scene.FOGMODE_LINEAR;
      scene.fogStart = 34;
      scene.fogEnd = 78;
      scene.fogColor = new BABYLON.Color3(0.05, 0.09, 0.16);

      // Inicjalizacja fizyki Havok WASM
      const havokInstance = await HavokPhysics();
      const hkPlugin = new BABYLON.HavokPlugin(true, havokInstance);
      scene.enablePhysics(new BABYLON.Vector3(0, -13.5, 0), hkPlugin);

      // Kamera orbitująca
      camera = new BABYLON.ArcRotateCamera(
        'golfCam',
        -Math.PI / 2,
        1.04,
        8.2,
        new BABYLON.Vector3(0, 0.2, -6.5),
        scene
      );
      camera.lowerRadiusLimit = 3.6;
      camera.upperRadiusLimit = 28;
      camera.wheelDeltaPercentage = 0.025;
      camera.pinchDeltaPercentage = 0.0012;
      camera.panningSensibility = 0; // Wyłączamy przesuwanie PPM, żeby PPM również obracał kamerę
      camera.attachControl(canvas, true);

      // Oświetlenie i miękkie cienie
      const hemi = new BABYLON.HemisphericLight('hemiLight', new BABYLON.Vector3(0.2, 1, 0.1), scene);
      hemi.intensity = 0.72;
      hemi.groundColor = new BABYLON.Color3(0.14, 0.2, 0.28);

      const sun = new BABYLON.DirectionalLight('sunLight', new BABYLON.Vector3(-0.55, -1, 0.45), scene);
      sun.position.set(12, 22, -12);
      sun.intensity = 0.85;

      shadowGen = new BABYLON.ShadowGenerator(1024, sun);
      shadowGen.useBlurExponentialShadowMap = true;
      shadowGen.blurKernel = 16;

      mats = window.GolfModels.createMaterials(scene);
      aimRig = window.GolfModels.createAimingRig(scene);

      setupHubThemeSync();
      bindPointerControls();
      bindUiEvents();

      // Próba odtworzenia niedokończonej gry z localStorage
      let restored = false;
      try {
        const raw = localStorage.getItem(STORAGE_SAVE_KEY);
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
