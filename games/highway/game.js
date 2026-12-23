// Główny silnik 3D WebGL Highway Pursuit
(function () {
  const container = document.getElementById('webgl-stage');
  const hudCanvas = document.getElementById('hud-canvas');
  const hCtx = hudCanvas.getContext('2d');

  // --- INICJALIZACJA SCENY THREE.JS ---
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1b3818);
  scene.fog = new THREE.Fog(0x1b3818, 95, 225);

  const camera = new THREE.PerspectiveCamera(46, 760 / 520, 0.5, 280);
  // Pochyła kamera z góry-tyłu dokładnie pod kątem z oryginalnego Highway Pursuit!
  camera.position.set(0, 15.5, 17.5);
  camera.lookAt(0, 0, -24);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setSize(760, 520);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.insertBefore(renderer.domElement, hudCanvas);

  // Oświetlenie kierunkowe ze skośnymi cieniami aut i drzew
  const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x1e3a1e, 0.72);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfffbeb, 1.05);
  sunLight.position.set(-24, 38, 18);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.width = 1024;
  sunLight.shadow.mapSize.height = 1024;
  sunLight.shadow.camera.near = 5;
  sunLight.shadow.camera.far = 140;
  sunLight.shadow.camera.left = -28;
  sunLight.shadow.camera.right = 28;
  sunLight.shadow.camera.top = 85;
  sunLight.shadow.camera.bottom = -30;
  scene.add(sunLight);

  const { roadTex, grassTex, waterTex } = window.HPModels.createTextures();

  // --- SEGMENTOWANA AUTOSTRADA 3D (ZAKRĘTY + MOSTY NAD WODĄ) ---
  const SEG_LEN = 8;
  const SEG_COUNT = 34; // 272m widocznej trasy
  const ROAD_WIDTH = 13.2; // 3 szerokie, wygodne pasy ruchu!
  const roadSegments = [];

  const roadMat = new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.88 });
  const grassMat = new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.95 });
  const waterMat = new THREE.MeshStandardMaterial({ map: waterTex, roughness: 0.35, metalness: 0.35 });
  const curbMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.6 });
  const bankMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.85 });

  for (let i = 0; i < SEG_COUNT; i++) {
    const segGroup = new THREE.Group();

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(110, SEG_LEN + 0.15), grassMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.15;
    ground.receiveShadow = true;

    const asphalt = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH, SEG_LEN + 0.12), roadMat);
    asphalt.rotation.x = -Math.PI / 2;
    asphalt.receiveShadow = true;

    const curbL = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.28, SEG_LEN + 0.12), bankMat);
    curbL.position.set(-ROAD_WIDTH / 2 - 0.42, 0.08, 0);
    curbL.receiveShadow = true;

    const curbR = curbL.clone();
    curbR.position.x = ROAD_WIDTH / 2 + 0.42;

    segGroup.add(ground, asphalt, curbL, curbR);
    scene.add(segGroup);
    roadSegments.push({ group: segGroup, ground, asphalt, curbL, curbR });
  }

  // Drzewa pobocza 3D (pula obiektów przesuwana wraz z drogą — zero przycięć GC)
  const treePool = [];
  for (let i = 0; i < 26; i++) {
    const tm = window.HPModels.buildTreeMesh();
    scene.add(tm);
    treePool.push({ mesh: tm, worldZ: -i * 11, sideX: (i % 2 === 0 ? -1 : 1) * (10 + (i % 5) * 2.4) });
  }

  // Auto gracza (Srebrne Coupe 3D)
  const playerMesh = window.HPModels.buildVehicleMesh('player', 0xdbeafe);
  scene.add(playerMesh);

  // Śmigłowiec 3D
  const heliMesh = window.HPModels.buildHelicopterMesh();
  heliMesh.visible = false;
  scene.add(heliMesh);

  // Kontenery na dynamiczne siatki 3D
  let activeCarMeshes = new Map();   // id -> THREE.Group
  let bulletMeshes = [];
  let hazardMeshes = [];
  let particleMeshes = [];

  // --- LOGIKA I ZBALANSOWANA ROZGRYWKA ---
  let gameMode = 'pursuit'; // 'pursuit' | 'pacifist' | 'retro'
  let running = false;
  let paused = false;
  let gameOver = false;
  let scoreSaved = false;
  let rafId = null;
  let lastTs = 0;
  let soundOn = true;
  let audioCtx = null;

  const keys = { left: false, right: false, up: false, down: false, fire: false };
  window.HPKeys = keys;

  let G = null;

  function roadCurveAtZ(worldZ) {
    return Math.sin(worldZ * 0.013) * 5.2 + Math.cos(worldZ * 0.0055) * 3.4;
  }

  function isBridgeAtZ(worldZ) {
    const m = ((Math.abs(worldZ) % 460) + 460) % 460;
    return m > 310 && m < 405;
  }

  function roadHalfWidthAtZ(worldZ) {
    return isBridgeAtZ(worldZ) ? (ROAD_WIDTH * 0.44) : (ROAD_WIDTH * 0.5);
  }

  function bestKey() { return `andrew_hub_hp3d_best_${gameMode}`; }
  function getBest() { return Number(localStorage.getItem(bestKey()) || 0); }

  function beep(freq = 400, dur = 0.06, type = 'sawtooth', vol = 0.032) {
    if (!soundOn) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.type = type; o.frequency.value = freq;
      const now = audioCtx.currentTime;
      g.gain.setValueAtTime(vol, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      o.connect(g); g.connect(audioCtx.destination);
      o.start(now); o.stop(now + dur + 0.01);
    } catch (_) {}
  }

  function clearDynamicMeshes() {
    for (const m of activeCarMeshes.values()) scene.remove(m);
    activeCarMeshes.clear();
    bulletMeshes.forEach(b => scene.remove(b.mesh)); bulletMeshes = [];
    hazardMeshes.forEach(h => scene.remove(h.mesh)); hazardMeshes = [];
    particleMeshes.forEach(p => scene.remove(p.mesh)); particleMeshes = [];
    heliMesh.visible = false;
  }

  function makeInitialState() {
    clearDynamicMeshes();
    return {
      score: 0,
      nextLifeAt: 10000,
      lives: 3,
      distZ: 0,           // ile metrów przejechał gracz (rośnie w górę)
      distSinceSpawn: 0,  // SPAWN ZALEŻNY OD DYSTANSU, A NIE CZASU = ZERO KORKÓW PRZY WOLNEJ JEŹDZIE!
      civFreeze: 0,
      vanCd: 3,
      enemyTimer: 6,
      heliTimer: 22,
      nextId: 1,
      player: {
        laneOffset: 0,    // pozycja względem środka drogi w metrach (-6 .. +6)
        vx: 0,
        speed: 44,        // m/s (44 m/s ~ 158 kph, max 72 m/s ~ 260 kph)
        hp: 100,
        invuln: 1.8,
        fireCd: 0,
        oil: gameMode === 'pacifist' ? 0 : 3,
        smoke: 2,
        missiles: gameMode === 'pacifist' ? 0 : 1,
        smokeTimer: 0
      },
      cars: [],           // { id, kind, laneOffset, targetOffset, vx, relZ, speed, baseSpeed, color, hp, spin }
      heli: null,         // { offset, relZ, fireCd }
      floats: []
    };
  }

  // INTELIGENTNY SPAWNER RUCHU: MAKSYMALNIE 4-5 AUT NA EKRANIE I ZAWSZE CO NAJMNIEJ 1 WOLNY PAS!
  function trySpawnTraffic() {
    const maxCarsOnScreen = gameMode === 'pacifist' ? 6 : 4 + Math.min(2, Math.floor(G.score / 7000));
    const civCount = G.cars.filter(c => c.kind === 'civ').length;
    if (civCount >= maxCarsOnScreen) return;

    const lanes = [-3.9, 0, 3.9]; // 3 szerokie pasy — mnóstwo miejsca na płynne wyprzedzanie!
    const spawnRelZ = -185;       // daleko na horyzoncie

    // Policz, ile pasów jest już zajętych w oknie [-210 .. -115], żeby NIGDY nie postawić ściany z 3 aut obok siebie!
    const busyLanes = lanes.filter(lx =>
      G.cars.some(c => Math.abs(c.laneOffset - lx) < 2.2 && Math.abs(c.relZ - spawnRelZ) < 62)
    );
    if (busyLanes.length >= 2) return; // Zawsze zostaw minimum 1 całkowicie otwarty pas!

    const freeLanes = lanes.filter(lx => !busyLanes.includes(lx));
    const chosenLane = freeLanes[Math.floor(Math.random() * freeLanes.length)];

    const palette = [0x38bdf8, 0xeab308, 0xf8fafc, 0xfb7185, 0x60a5fa, 0xa3e635];
    const color = palette[Math.floor(Math.random() * palette.length)];
    const baseSpd = 26 + Math.random() * 11; // ~95-135 kph

    const carObj = {
      id: G.nextId++,
      kind: 'civ',
      laneOffset: chosenLane,
      targetOffset: chosenLane,
      vx: 0,
      relZ: spawnRelZ,
      speed: baseSpd,
      baseSpeed: baseSpd,
      w: 1.95,
      len: 4.2,
      color,
      hp: 2,
      spin: 0,
      nearMissed: false
    };
    G.cars.push(carObj);
    const mesh = window.HPModels.buildVehicleMesh('civ', color);
    scene.add(mesh);
    activeCarMeshes.set(carObj.id, mesh);
  }

  function trySpawnEnemy() {
    if (gameMode === 'pacifist') return;
    if (G.cars.filter(c => c.kind === 'enforcer' || c.kind === 'armored').length >= 2) return;

    const isArmored = G.score >= 2200 && Math.random() < 0.35;
    const fromBehind = G.player.speed < 62 && Math.random() < 0.55;
    const spawnRelZ = fromBehind ? 22 : -180;
    const lanes = [-3.8, 0, 3.8].sort(() => Math.random() - 0.5);
    const freeLane = lanes.find(lx => !G.cars.some(c => Math.abs(c.laneOffset - lx) < 2.3 && Math.abs(c.relZ - spawnRelZ) < 24));
    if (freeLane === undefined) return;

    const kind = isArmored ? 'armored' : 'enforcer';
    const color = isArmored ? 0x1e293b : 0xc026d3;
    const carObj = {
      id: G.nextId++,
      kind,
      laneOffset: freeLane,
      targetOffset: freeLane,
      vx: 0,
      relZ: spawnRelZ,
      speed: fromBehind ? G.player.speed + 16 : Math.max(32, G.player.speed - 8),
      baseSpeed: 54,
      w: isArmored ? 2.2 : 2.0,
      len: isArmored ? 4.7 : 4.35,
      color,
      hp: isArmored ? 6 : 2,
      spin: 0,
      nearMissed: true
    };
    G.cars.push(carObj);
    const mesh = window.HPModels.buildVehicleMesh(kind, color);
    scene.add(mesh);
    activeCarMeshes.set(carObj.id, mesh);
  }

  window.callWeaponsVan = function () {
    if (!running || paused || !G || gameMode === 'pacifist') return;
    if (G.vanCd > 0 || G.cars.some(c => c.kind === 'van')) return;

    G.vanCd = 20;
    const lane = !G.cars.some(c => c.laneOffset > 2.0 && c.relZ < -90) ? 4.0 : -4.0;
    const vanObj = {
      id: G.nextId++,
      kind: 'van',
      laneOffset: lane,
      targetOffset: lane,
      vx: 0,
      relZ: -175,
      speed: Math.max(26, G.player.speed * 0.65),
      baseSpeed: 30,
      w: 2.4,
      len: 6.4,
      color: 0x15803d,
      hp: 999,
      docked: false,
      spin: 0,
      nearMissed: true
    };
    G.cars.push(vanObj);
    const mesh = window.HPModels.buildVehicleMesh('van', 0x15803d);
    scene.add(mesh);
    activeCarMeshes.set(vanObj.id, mesh);
    addFloat('🚚 WÓZ ZAOPATRZENIOWY PRZED TOBĄ — WJEDŹ NA RAMPĘ!', '#34d399');
    beep(740, 0.14, 'sine', 0.045);
  };

  window.useOil = function () {
    if (!running || paused || !G || gameMode === 'pacifist' || G.player.oil <= 0) return;
    G.player.oil--;
    const geo = new THREE.CircleGeometry(1.55, 16);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.12, metalness: 0.8 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = 0.03;
    scene.add(mesh);
    hazardMeshes.push({ kind: 'oil', laneOffset: G.player.laneOffset, relZ: 3.8, ttl: 8, mesh });
    beep(190, 0.1, 'sine', 0.045);
  };

  window.useSmoke = function () {
    if (!running || paused || !G || G.player.smoke <= 0 || G.player.smokeTimer > 0) return;
    G.player.smoke--;
    G.player.smokeTimer = 3.2;
    addFloat('💨 ZASŁONA DYMNA!', '#e2e8f0');
    beep(520, 0.16, 'triangle', 0.045);
  };

  window.fireMissile = function () {
    if (!running || paused || !G || gameMode === 'pacifist' || G.player.missiles <= 0) return;
    if (!G.heli) {
      addFloat('BRAK ŚMIGŁOWCA NA NIEBIE!', '#fbbf24');
      return;
    }
    G.player.missiles--;
    const mGeo = new THREE.ConeGeometry(0.24, 1.3, 8);
    mGeo.rotateX(-Math.PI / 2);
    const mMesh = new THREE.Mesh(mGeo, new THREE.MeshBasicMaterial({ color: 0xf97316 }));
    scene.add(mMesh);
    bulletMeshes.push({ isMissile: true, laneOffset: G.player.laneOffset, relZ: -1, y: 1.0, progress: 0, mesh: mMesh });
    beep(840, 0.22, 'sawtooth', 0.055);
  };

  function spawn3DExplosion(laneOffset, relZ, yPos = 0.8, hex = 0xf97316, cnt = 16) {
    const worldX = roadCurveAtZ(-G.distZ + relZ) + laneOffset;
    const geo = new THREE.BoxGeometry(0.38, 0.38, 0.38);
    const mat = new THREE.MeshBasicMaterial({ color: hex });
    for (let i = 0; i < cnt; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(worldX, yPos, relZ);
      scene.add(m);
      particleMeshes.push({
        mesh: m,
        vx: (Math.random() - 0.5) * 18,
        vy: 3 + Math.random() * 11,
        vz: (Math.random() - 0.5) * 18,
        life: 0.55 + Math.random() * 0.25
      });
    }
  }

  function addFloat(text, color = '#fbbf24') {
    G.floats.push({ text, color, y: 95, life: 1.45 });
  }

  function addScore(pts) {
    if (G.civFreeze > 0) return;
    G.score += pts * (gameMode === 'pacifist' ? 2 : 1);
    if (G.score >= G.nextLifeAt) {
      G.nextLifeAt += 10000;
      if (G.lives < 5) {
        G.lives++;
        addFloat('❤️ DODATKOWE ŻYCIE (10 000 PKT)!', '#34d399');
        beep(980, 0.22, 'triangle', 0.06);
      }
    }
  }

  function destroyCarAt(idx, reason) {
    const c = G.cars[idx];
    if (!c) return;
    spawn3DExplosion(c.laneOffset, c.relZ, 0.9, c.kind === 'civ' ? 0x94a3b8 : 0xf97316, 18);
    beep(135, 0.18, 'sawtooth', 0.055);

    if (c.kind === 'civ' && reason === 'gun') {
      G.civFreeze = 3.5;
      addFloat('⚠️ TRAFIONO CYWILA — PUNKTY WSTRZYMANE!', '#fb7185');
    } else if (c.kind === 'enforcer') {
      const pts = reason === 'rammed' ? 300 : 200;
      addScore(pts);
      addFloat(`💥 ŚCIGACZ ZNISZCZONY +${pts}!`, '#fbbf24');
    } else if (c.kind === 'armored') {
      addScore(450);
      addFloat('🔥 PANCERNA LIMUZYNA WYELIMINOWANA +450!', '#34d399');
    }

    const mesh = activeCarMeshes.get(c.id);
    if (mesh) { scene.remove(mesh); activeCarMeshes.delete(c.id); }
    G.cars.splice(idx, 1);
  }

  function loseLife(msg) {
    spawn3DExplosion(G.player.laneOffset, 0, 0.9, 0xef4444, 24);
    beep(115, 0.3, 'sawtooth', 0.07);
    G.lives--;

    if (G.lives <= 0) {
      finishGame(msg);
      return;
    }

    G.player.hp = 100;
    G.player.laneOffset = 0;
    G.player.vx = 0;
    G.player.speed = 38;
    G.player.invuln = 2.6;
    addFloat(`💥 STRACONO WÓZ! POZOSTAŁO ŻYĆ: ${G.lives}`, '#fb7185');
  }

  function updateSimulation(dt) {
    const p = G.player;

    if (G.civFreeze > 0) G.civFreeze = Math.max(0, G.civFreeze - dt);
    if (G.vanCd > 0) G.vanCd = Math.max(0, G.vanCd - dt);
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);
    if (p.fireCd > 0) p.fireCd = Math.max(0, p.fireCd - dt);

    if (p.smokeTimer > 0) {
      p.smokeTimer = Math.max(0, p.smokeTimer - dt);
      if (Math.random() < 0.55) {
        const sMesh = new THREE.Mesh(
          new THREE.DodecahedronGeometry(1.7, 1),
          new THREE.MeshStandardMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.55, roughness: 1 })
        );
        scene.add(sMesh);
        hazardMeshes.push({ kind: 'smoke', laneOffset: p.laneOffset + (Math.random() - 0.5) * 0.8, relZ: 3.5, ttl: 1.4, mesh: sMesh });
      }
    }

    // 1. Płynny gaz, hamulec i responsywne kierowanie 3D
    if (keys.up) p.speed = Math.min(72, p.speed + 28 * dt);
    else if (keys.down) p.speed = Math.max(16, p.speed - 44 * dt);
    else p.speed += (47 - p.speed) * 1.2 * dt; // żwawa prędkość przelotowa ~170 kph

    const steer = 46;
    if (keys.left) p.vx -= steer * dt;
    if (keys.right) p.vx += steer * dt;
    p.vx *= Math.pow(0.0006, dt);
    p.laneOffset += p.vx * dt;

    const stepMeters = p.speed * dt;
    G.distZ += stepMeters;
    G.distSinceSpawn += stepMeters;
    addScore(stepMeters * 0.55);

    // Spawnowanie nowego cywila DOPIERO po przejechaniu ~48 metrów (brak zagęszczania przy wolnej jeździe!)
    const spawnEveryMeters = gameMode === 'pacifist' ? 36 : 48;
    if (G.distSinceSpawn >= spawnEveryMeters) {
      G.distSinceSpawn = 0;
      trySpawnTraffic();
    }

    if (gameMode !== 'pacifist') {
      G.enemyTimer -= dt;
      if (G.enemyTimer <= 0) {
        G.enemyTimer = Math.max(3.5, 6.8 - G.score / 9000);
        trySpawnEnemy();
      }

      if (!G.heli && G.score >= 1600) {
        G.heliTimer -= dt;
        if (G.heliTimer <= 0) {
          G.heliTimer = 26;
          G.heli = { offset: 0, relZ: -55, fireCd: 1.7 };
          heliMesh.visible = true;
          addFloat('🚁 ŚMIGŁOWIEC NA OGONIE! (V = RAKIETA / C = DYM)', '#fb7185');
        }
      }
    }

    // 2. Mosty, trawa i drzewa
    const playerWorldZ = -G.distZ;
    const halfRoadHere = roadHalfWidthAtZ(playerWorldZ);
    const onBridge = isBridgeAtZ(playerWorldZ);

    if (Math.abs(p.laneOffset) > halfRoadHere - 0.6) {
      if (onBridge && Math.abs(p.laneOffset) > halfRoadHere + 0.55) {
        if (p.invuln <= 0) {
          loseLife('Wypadłeś z wąskiego mostu prosto do rzeki!');
          if (gameOver) return;
        } else {
          p.laneOffset = Math.sign(p.laneOffset) * (halfRoadHere - 0.6);
          p.vx = 0;
        }
      } else {
        p.speed = Math.max(20, p.speed - 32 * dt);
        if (p.invuln <= 0) p.hp -= 15 * dt;
        p.laneOffset = Math.max(-11, Math.min(11, p.laneOffset));
      }
    }

    // 3. Strzelanie z podwójnych działek 3D
    if (keys.fire && p.fireCd <= 0 && gameMode !== 'pacifist') {
      p.fireCd = 0.11;
      const bGeo = new THREE.BoxGeometry(0.14, 0.14, 1.35);
      const bMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
      for (const side of [-0.62, 0.62]) {
        const bm = new THREE.Mesh(bGeo, bMat);
        scene.add(bm);
        bulletMeshes.push({ isMissile: false, laneOffset: p.laneOffset + side, relZ: -2.4, speed: 125, mesh: bm });
      }
      beep(690, 0.03, 'square', 0.02);
    }

    // 4. Aktualizacja segmentów drogi 3D i drzew
    roadTex.offset.y = -(G.distZ / SEG_LEN) * (22 / SEG_COUNT);
    grassTex.offset.y = -(G.distZ * 0.12);
    waterTex.offset.y = -(G.distZ * 0.08);

    const baseSegIndex = Math.floor(playerWorldZ / SEG_LEN);
    for (let i = 0; i < SEG_COUNT; i++) {
      const segWorldIdx = baseSegIndex + 4 - i;
      const segWorldZ = segWorldIdx * SEG_LEN;
      const relZ = segWorldZ - playerWorldZ;
      const curveX = roadCurveAtZ(segWorldZ);
      const bridge = isBridgeAtZ(segWorldZ);

      const seg = roadSegments[i];
      seg.group.position.set(curveX, 0, relZ);
      seg.ground.material = bridge ? waterMat : grassMat;
      seg.asphalt.scale.x = bridge ? 0.88 : 1.0;
      seg.curbL.material = bridge ? curbMat : bankMat;
      seg.curbR.material = bridge ? curbMat : bankMat;
      seg.curbL.position.x = -(ROAD_WIDTH * (bridge ? 0.44 : 0.5)) - 0.42;
      seg.curbR.position.x = (ROAD_WIDTH * (bridge ? 0.44 : 0.5)) + 0.42;
      seg.curbL.scale.y = bridge ? 2.2 : 1.0;
      seg.curbR.scale.y = bridge ? 2.2 : 1.0;
    }

    for (const tr of treePool) {
      let relZ = tr.worldZ - playerWorldZ;
      if (relZ > 26) {
        tr.worldZ -= 26 * 11;
        relZ = tr.worldZ - playerWorldZ;
      }
      const bridge = isBridgeAtZ(tr.worldZ);
      tr.mesh.visible = !bridge;
      const cx = roadCurveAtZ(tr.worldZ);
      tr.mesh.position.set(cx + tr.sideX, 0, relZ);

      if (!bridge && Math.abs(relZ) < 2.2 && Math.abs(p.laneOffset - tr.sideX) < 1.35 && p.invuln <= 0) {
        loseLife('Uderzyłeś w drzewo na poboczu!');
        if (gameOver) return;
      }
    }

    // Pozycja 3D auta gracza (w osi X podąża za krzywizną drogi + swoim przesunięciem na pasie)
    const playerCurveX = roadCurveAtZ(playerWorldZ);
    playerMesh.position.set(playerCurveX + p.laneOffset, 0, 0);
    playerMesh.rotation.y = -p.vx * 0.022;
    playerMesh.rotation.z = -p.vx * 0.012;
    playerMesh.visible = !(p.invuln > 0 && Math.floor(p.invuln * 16) % 2 === 0);

    // Lekkie podążanie kamery za autem
    camera.position.x += ((playerCurveX + p.laneOffset * 0.45) - camera.position.x) * 6 * dt;
    camera.lookAt(roadCurveAtZ(playerWorldZ - 26) + p.laneOffset * 0.2, 0.5, -26);

    // 5. Śmigłowiec 3D
    if (G.heli) {
      const h = G.heli;
      heliMesh.userData.rotor.rotation.y += 28 * dt;
      if (p.smokeTimer > 0) {
        h.relZ -= 38 * dt;
        if (h.relZ < -175) {
          G.heli = null;
          heliMesh.visible = false;
          addFloat('💨 ZGUBIONO ŚMIGŁOWIEC W DYMIE!', '#34d399');
        }
      } else {
        h.relZ += (-22 - h.relZ) * 1.8 * dt;
        h.offset += (p.laneOffset - h.offset) * 1.7 * dt;
        h.fireCd -= dt;
        if (h.fireCd <= 0) {
          h.fireCd = 1.55;
          const ringGeo = new THREE.RingGeometry(1.1, 1.45, 20);
          ringGeo.rotateX(-Math.PI / 2);
          const rMesh = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide }));
          rMesh.position.y = 0.05;
          scene.add(rMesh);
          hazardMeshes.push({
            kind: 'bomb',
            laneOffset: Math.max(-5, Math.min(5, h.offset + (Math.random() - 0.5) * 2)),
            relZ: -26,
            fuse: 0.8,
            ttl: 1.0,
            mesh: rMesh
          });
          beep(300, 0.06, 'square', 0.03);
        }
      }
      if (G.heli) {
        const hCurve = roadCurveAtZ(playerWorldZ + h.relZ);
        heliMesh.position.set(hCurve + h.offset + 2.8, 7.6, h.relZ);
        heliMesh.rotation.z = -0.08;
      }
    }

    // 6. Pociski i rakiety SAM
    for (let i = bulletMeshes.length - 1; i >= 0; i--) {
      const b = bulletMeshes[i];
      if (b.isMissile) {
        b.progress += 1.7 * dt;
        if (G.heli) {
          b.laneOffset += (G.heli.offset + 2.8 - b.laneOffset) * 6 * dt;
          b.relZ = -1 + b.progress * (G.heli.relZ + 1);
          b.y = 1.0 + b.progress * 6.6;
          const cX = roadCurveAtZ(playerWorldZ + b.relZ);
          b.mesh.position.set(cX + b.laneOffset, b.y, b.relZ);
          if (b.progress >= 1) {
            spawn3DExplosion(G.heli.offset + 2.8, G.heli.relZ, 7.5, 0xf43f5e, 28);
            beep(110, 0.28, 'sawtooth', 0.07);
            addScore(600);
            addFloat('🚀 ŚMIGŁOWIEC ZESTRZELONY +600!', '#fbbf24');
            G.heli = null;
            heliMesh.visible = false;
            scene.remove(b.mesh);
            bulletMeshes.splice(i, 1);
          }
        } else {
          scene.remove(b.mesh);
          bulletMeshes.splice(i, 1);
        }
        continue;
      }

      b.relZ -= b.speed * dt;
      const cX = roadCurveAtZ(playerWorldZ + b.relZ);
      b.mesh.position.set(cX + b.laneOffset, 0.65, b.relZ);

      let hit = false;
      for (let j = G.cars.length - 1; j >= 0; j--) {
        const c = G.cars[j];
        if (c.kind === 'van') continue;
        if (Math.abs(b.laneOffset - c.laneOffset) < c.w * 0.58 && Math.abs(b.relZ - c.relZ) < c.len * 0.58) {
          hit = true;
          if (c.kind === 'armored') {
            c.relZ -= 0.7; // kuloodporny pancerz z tyłu!
            beep(950, 0.025, 'sine', 0.02);
          } else {
            c.hp--;
            if (c.hp <= 0) destroyCarAt(j, 'gun');
            else beep(320, 0.03, 'square', 0.02);
          }
          break;
        }
      }

      if (hit || b.relZ < -195) {
        scene.remove(b.mesh);
        bulletMeshes.splice(i, 1);
      }
    }

    // 7. Plamy oleju, chmury dymu i wybuchy śmigłowca
    for (let i = hazardMeshes.length - 1; i >= 0; i--) {
      const h = hazardMeshes[i];
      h.ttl -= dt;
      if (h.kind === 'oil' || h.kind === 'smoke') {
        h.relZ += p.speed * dt;
      } else if (h.kind === 'bomb') {
        h.relZ += p.speed * 0.55 * dt;
        h.fuse -= dt;
        if (h.fuse <= 0 && !h.exploded) {
          h.exploded = true;
          spawn3DExplosion(h.laneOffset, h.relZ, 0.5, 0xef4444, 14);
          beep(150, 0.14, 'sawtooth', 0.05);
          if (Math.abs(h.relZ) < 3.4 && Math.abs(h.laneOffset - p.laneOffset) < 1.9 && p.invuln <= 0) {
            p.hp -= 32;
            p.invuln = 0.5;
          }
        }
      }

      const cX = roadCurveAtZ(playerWorldZ + h.relZ);
      h.mesh.position.x = cX + h.laneOffset;
      h.mesh.position.z = h.relZ;
      if (h.kind === 'smoke') h.mesh.position.y = 1.2;

      if (h.ttl <= 0 || h.relZ > 32) {
        scene.remove(h.mesh);
        hazardMeshes.splice(i, 1);
      }
    }

    // 8. RUCH POJAZDÓW AI, WYPRZEDZANIE I FIZYCZNE KOLIZJE BRYŁ 3D
    const stdLanes = [-3.9, 0, 3.9];

    for (let i = G.cars.length - 1; i >= 0; i--) {
      const c = G.cars[i];
      const carWorldZ = playerWorldZ + c.relZ;
      const halfLim = roadHalfWidthAtZ(carWorldZ);

      // Różnica prędkości: jeśli gracz jedzie szybciej (p.speed > c.speed), c.relZ rośnie w kierunku 0 (zbliża się do nas)
      c.relZ += (p.speed - c.speed) * dt;

      if (c.spin > 0) {
        c.spin -= dt;
        c.laneOffset += (c.laneOffset >= 0 ? 1 : -1) * 12 * dt;
        if (c.spin <= 0 || Math.abs(c.laneOffset) > halfLim + 0.8) {
          destroyCarAt(i, 'oil');
          continue;
        }
      } else {
        // Sprawdź wolniejsze auto przed tym pojazdem (mniejsze relZ = dalej z przodu)
        let ahead = null;
        let minGap = 15;
        for (let j = 0; j < G.cars.length; j++) {
          if (i === j) continue;
          const o = G.cars[j];
          const gap = c.relZ - o.relZ;
          if (gap > 0 && gap < minGap && Math.abs(o.laneOffset - c.laneOffset) < 2.2) {
            minGap = gap;
            ahead = o;
          }
        }

        if (c.kind === 'civ' || c.kind === 'van') {
          if (ahead && c.speed > ahead.speed - 1) {
            let changed = false;
            if (c.kind === 'civ') {
              for (const cand of stdLanes) {
                if (Math.abs(cand - c.targetOffset) > 2.5 && Math.abs(cand - c.targetOffset) < 4.5) {
                  const clear = !G.cars.some(o => Math.abs(o.laneOffset - cand) < 2.2 && Math.abs(o.relZ - c.relZ) < 13);
                  if (clear) { c.targetOffset = cand; changed = true; break; }
                }
              }
            }
            if (!changed) c.speed = Math.max(20, ahead.speed - 1);
          } else {
            c.speed += (c.baseSpeed - c.speed) * 1.5 * dt;
          }

          const clampTarget = Math.max(-halfLim + 1.3, Math.min(halfLim - 1.3, c.targetOffset));
          c.laneOffset += (clampTarget - c.laneOffset) * 3.5 * dt;
          c.vx *= 0.85;
          c.laneOffset += c.vx * dt;
        } else {
          // Wrogi ścigacz 3D: zrównuje się z autem gracza (relZ ~ 0) i taranuje w bok!
          if (p.smokeTimer > 0 && c.relZ > 0) {
            c.speed = Math.max(22, c.speed - 25 * dt);
          } else {
            const desiredSpd = c.relZ > 2.5 ? p.speed + 14 : (c.relZ < -2.5 ? p.speed - 9 : p.speed);
            c.speed += (desiredSpd - c.speed) * 2.5 * dt;
            if (Math.abs(c.relZ) < 6.5) {
              c.vx += Math.sign(p.laneOffset - c.laneOffset) * 22 * dt;
            }
          }
          c.vx *= Math.pow(0.02, dt);
          c.laneOffset += c.vx * dt;

          if (Math.abs(c.laneOffset) > halfLim + 0.6) {
            destroyCarAt(i, 'rammed');
            continue;
          }

          // Wpadnięcie wroga na plamę oleju
          for (const h of hazardMeshes) {
            if (h.kind === 'oil' && Math.abs(c.relZ - h.relZ) < 2.8 && Math.abs(c.laneOffset - h.laneOffset) < 1.8) {
              c.spin = 0.65;
              beep(260, 0.14, 'sawtooth', 0.045);
              break;
            }
          }
        }
      }

      // Dokowanie w zielonym Weapons Vanie (wjazd na tylną rampę)
      if (c.kind === 'van' && !c.docked) {
        if (Math.abs(p.laneOffset - c.laneOffset) < 1.55 && c.relZ > -5.2 && c.relZ < -1.2) {
          c.docked = true;
          p.hp = 100;
          if (gameMode !== 'pacifist') {
            p.oil = Math.min(5, p.oil + 2);
            p.missiles = Math.min(3, p.missiles + 1);
          }
          p.smoke = Math.min(4, p.smoke + 1);
          addScore(250);
          addFloat('🔧 DOŁADOWANO SYSTEMY I PANCERZ!', '#34d399');
          beep(880, 0.2, 'triangle', 0.06);
          c.baseSpeed = p.speed + 22;
          c.speed = c.baseSpeed;
        }
      }

      // Premia Near Miss za minięcie cywila o włos przy dużej prędkości
      if (c.kind === 'civ' && !c.nearMissed && c.relZ > 3.0) {
        if (Math.abs(c.laneOffset - p.laneOffset) < 2.55 && p.speed > 50) {
          c.nearMissed = true;
          addScore(100);
          addFloat('⚡ O WŁOS +100', '#7dd3fc');
        }
      }

      // Pozycjonowanie modelu 3D na zakręcie drogi
      const mesh = activeCarMeshes.get(c.id);
      if (mesh) {
        const cX = roadCurveAtZ(carWorldZ);
        mesh.position.set(cX + c.laneOffset, 0, c.relZ);
        mesh.rotation.y = c.spin > 0 ? c.spin * 10 : -(c.vx * 0.03);
      }

      if (c.relZ > 34 || c.relZ < -225) {
        if (mesh) { scene.remove(mesh); activeCarMeshes.delete(c.id); }
        G.cars.splice(i, 1);
      }
    }

    // 9. TWARDA SEPARACJA BRYŁ AUTO <-> AUTO
    for (let i = 0; i < G.cars.length; i++) {
      for (let j = i + 1; j < G.cars.length; j++) {
        const a = G.cars[i];
        const b = G.cars[j];
        const minW = (a.w + b.w) * 0.52;
        const minL = (a.len + b.len) * 0.54;
        const dx = a.laneOffset - b.laneOffset;
        const dz = a.relZ - b.relZ;

        if (Math.abs(dx) < minW && Math.abs(dz) < minL) {
          if (minL - Math.abs(dz) < minW - Math.abs(dx)) {
            const s = dz >= 0 ? 1 : -1;
            const push = (minL - Math.abs(dz)) * 0.52;
            a.relZ += s * push;
            b.relZ -= s * push;
            const slow = Math.min(a.speed, b.speed);
            if (dz > 0) a.speed = slow; else b.speed = slow;
          } else {
            const s = dx >= 0 ? 1 : -1;
            const push = (minW - Math.abs(dx)) * 0.55;
            a.laneOffset += s * push;
            b.laneOffset -= s * push;
            a.vx += s * 6;
            b.vx -= s * 6;
          }
        }
      }
    }

    // 10. KOLIZJA BRYŁY GRACZA Z INNYMI AUTAMI (SPYCHANIE ZDERZAKAMI!)
    for (let i = G.cars.length - 1; i >= 0; i--) {
      const c = G.cars[i];
      if (c.kind === 'van' && !c.docked && c.relZ < -1.0) continue;

      const minW = (1.96 + c.w) * 0.5;
      const minL = (4.35 + c.len) * 0.48;
      const dx = p.laneOffset - c.laneOffset;
      const dz = 0 - c.relZ;

      if (Math.abs(dx) < minW && Math.abs(dz) < minL) {
        const sX = dx >= 0 ? 1 : -1;
        p.vx += sX * 14;
        c.vx -= sX * 19;
        p.laneOffset += sX * 0.25;
        c.laneOffset -= sX * 0.3;

        if (c.relZ < -1.2 && p.speed > c.speed) {
          p.speed = Math.max(22, c.speed - 3);
        }

        if (p.invuln <= 0) {
          p.hp -= (c.kind === 'armored' ? 22 : 14);
          p.invuln = 0.32;
          spawn3DExplosion((p.laneOffset + c.laneOffset) * 0.5, -1.5, 0.7, 0xfde047, 6);
          beep(165, 0.08, 'sawtooth', 0.045);
        }
      }
    }

    // Cząsteczki 3D i pływające napisy
    for (let i = particleMeshes.length - 1; i >= 0; i--) {
      const pt = particleMeshes[i];
      pt.mesh.position.x += pt.vx * dt;
      pt.mesh.position.y += pt.vy * dt;
      pt.mesh.position.z += (pt.vz + p.speed) * dt;
      pt.vy -= 24 * dt;
      pt.life -= dt;
      if (pt.life <= 0) {
        scene.remove(pt.mesh);
        particleMeshes.splice(i, 1);
      }
    }
    for (let i = G.floats.length - 1; i >= 0; i--) {
      G.floats[i].y -= 24 * dt;
      G.floats[i].life -= dt;
      if (G.floats[i].life <= 0) G.floats.splice(i, 1);
    }

    if (p.hp <= 0) {
      loseLife('Twój wóz został rozbity przez pościg!');
    }
  }

  // --- KLASYCZNY HUD 2D RYSOWANY NA PRZEZROCZYSTEJ WARSTWIE NAD WEBGL 3D ---
  function drawHud() {
    hCtx.clearRect(0, 0, 760, 520);
    if (!G) return;
    const p = G.player;

    hCtx.save();
    hCtx.font = 'bold 21px Inter, system-ui, sans-serif';
    hCtx.fillStyle = '#ffffff';
    hCtx.shadowColor = 'rgba(0,0,0,0.85)';
    hCtx.shadowBlur = 5;
    hCtx.textAlign = 'left';
    hCtx.fillText(`Score: ${Math.round(G.score).toLocaleString('pl-PL')}`, 18, 30);
    hCtx.textAlign = 'right';
    hCtx.fillText(`Lives: ${G.lives}`, 742, 30);
    hCtx.shadowBlur = 0;

    if (G.civFreeze > 0) {
      hCtx.textAlign = 'center';
      hCtx.fillStyle = '#fb7185';
      hCtx.font = 'bold 14px Inter, sans-serif';
      hCtx.fillText(`⚠️ CYWIL ZNISZCZONY — PUNKTY WSTRZYMANE (${G.civFreeze.toFixed(1)}s)`, 380, 30);
    }

    // 4 kontrolki szpiegowskie w lewym dolnym rogu
    const vanReady = gameMode !== 'pacifist' && G.vanCd <= 0 && !G.cars.some(c => c.kind === 'van');
    const items = [
      { label: 'WEAPONS VAN [Z]', val: vanReady ? 'READY' : (gameMode === 'pacifist' ? 'OFF' : `${Math.ceil(G.vanCd)}s`), on: vanReady },
      { label: 'OIL SLICK [X]',   val: String(p.oil),      on: p.oil > 0 },
      { label: 'SMOKE SCREEN [C]',val: String(p.smoke),    on: p.smoke > 0 },
      { label: 'MISSILES [V]',    val: String(p.missiles), on: p.missiles > 0 }
    ];
    items.forEach((it, idx) => {
      const gx = 14, gy = 520 - 154 + idx * 36;
      hCtx.fillStyle = it.on ? 'rgba(22, 101, 52, 0.82)' : 'rgba(15, 23, 42, 0.68)';
      hCtx.strokeStyle = it.on ? '#4ade80' : 'rgba(148, 163, 184, 0.35)';
      hCtx.lineWidth = 1.5;
      hCtx.beginPath(); hCtx.roundRect(gx, gy, 150, 30, 8); hCtx.fill(); hCtx.stroke();

      hCtx.font = 'bold 10px Inter, sans-serif';
      hCtx.fillStyle = it.on ? '#dcfce7' : '#94a3b8';
      hCtx.textAlign = 'left'; hCtx.fillText(it.label, gx + 9, gy + 19);
      hCtx.fillStyle = it.on ? '#fde047' : '#64748b';
      hCtx.textAlign = 'right'; hCtx.fillText(it.val, gx + 141, gy + 19);
    });

    // Analogowy prędkościomierz + Serce wytrzymałości w prawym dolnym rogu
    const dx = 692, dy = 462, dr = 48;
    hCtx.font = '20px sans-serif';
    hCtx.textAlign = 'center';
    hCtx.fillText(p.hp > 35 ? '❤️' : '💔', dx + 18, dy - 60);
    hCtx.font = 'bold 11px Inter, sans-serif';
    hCtx.fillStyle = p.hp > 35 ? '#fda4af' : '#ef4444';
    hCtx.fillText(`${Math.max(0, Math.round(p.hp))}%`, dx + 18, dy - 45);

    hCtx.fillStyle = 'rgba(15, 23, 42, 0.86)';
    hCtx.strokeStyle = '#94a3b8';
    hCtx.lineWidth = 4;
    hCtx.beginPath(); hCtx.arc(dx, dy, dr, 0, Math.PI * 2); hCtx.fill(); hCtx.stroke();

    const kph = Math.round(p.speed * 3.6);
    const ratio = Math.min(1, kph / 260);
    const a0 = Math.PI * 0.78, a1 = Math.PI * 2.22;
    const grad = hCtx.createLinearGradient(dx - dr, dy, dx + dr, dy);
    grad.addColorStop(0, '#facc15'); grad.addColorStop(0.6, '#f97316'); grad.addColorStop(1, '#ef4444');
    hCtx.strokeStyle = grad; hCtx.lineWidth = 9;
    hCtx.beginPath(); hCtx.arc(dx, dy, dr - 11, a0, a0 + (a1 - a0) * ratio); hCtx.stroke();

    const na = a0 + (a1 - a0) * ratio;
    hCtx.strokeStyle = '#f8fafc'; hCtx.lineWidth = 2.5;
    hCtx.beginPath(); hCtx.moveTo(dx, dy);
    hCtx.lineTo(dx + Math.cos(na) * (dr - 10), dy + Math.sin(na) * (dr - 10));
    hCtx.stroke();

    hCtx.fillStyle = '#e2e8f0'; hCtx.font = 'bold 12px monospace';
    hCtx.fillText(`${kph} kph`, dx, dy + 26);

    for (const fl of G.floats) {
      hCtx.globalAlpha = Math.max(0, Math.min(1, fl.life));
      hCtx.fillStyle = fl.color;
      hCtx.font = 'bold 15px Inter, sans-serif';
      hCtx.fillText(fl.text, 380, fl.y);
    }
    hCtx.restore();
  }

  function renderFrame() {
    renderer.render(scene, camera);
    drawHud();
    const sc = G ? Math.round(G.score) : 0;
    document.getElementById('best-banner').textContent =
      `Rekord trybu: ${Math.max(sc, getBest()).toLocaleString('pl-PL')} pkt`;
  }

  async function finishGame(reason) {
    running = false;
    paused = false;
    gameOver = true;
    if (rafId) cancelAnimationFrame(rafId);

    const sc = Math.round(G.score);
    if (sc > getBest()) localStorage.setItem(bestKey(), String(sc));
    renderFrame();

    document.getElementById('ov-title').textContent = `Koniec pościgu — ${sc.toLocaleString('pl-PL')} pkt`;
    document.getElementById('ov-desc').textContent = reason;
    document.getElementById('ov-btn').textContent = '↻ Nowy pościg';
    document.getElementById('overlay').classList.remove('hidden');

    if (!scoreSaved && sc > 0 && window.parent && typeof window.parent.saveGameScore === 'function') {
      scoreSaved = true;
      await window.parent.saveGameScore('highway', gameMode, sc >= 3500 ? 'win' : 'finish', sc, {
        mode: gameMode
      });
    }
  }

  function loop(now) {
    if (!running || paused) return;
    const dt = Math.min(0.045, Math.max(0.001, (now - lastTs) / 1000));
    lastTs = now;

    updateSimulation(dt);
    if (!gameOver) {
      renderFrame();
      rafId = requestAnimationFrame(loop);
    }
  }

  // --- PUBLICZNE API DLA UI ORAZ MOSTKA ZAPISU HUBA ---
  window.startGame = function () {
    if (rafId) cancelAnimationFrame(rafId);
    G = makeInitialState();
    running = true;
    paused = false;
    gameOver = false;
    scoreSaved = false;

    document.getElementById('btn-pause').textContent = '⏸ Pauza (P)';
    document.getElementById('overlay').classList.add('hidden');
    renderFrame();
    lastTs = performance.now();
    rafId = requestAnimationFrame(loop);
  };

  window.togglePause = function () {
    if (!running || gameOver) return;
    paused = !paused;
    document.getElementById('btn-pause').textContent = paused ? '▶ Wznów (P)' : '⏸ Pauza (P)';
    const ov = document.getElementById('overlay');
    if (paused) {
      document.getElementById('ov-title').textContent = '⏸ Pauza';
      document.getElementById('ov-desc').textContent = 'Gra wstrzymana — możesz zapisać postęp w Hubie lub wrócić na autostradę.';
      document.getElementById('ov-btn').textContent = '▶ Kontynuuj jazdę';
      ov.classList.remove('hidden');
    } else {
      ov.classList.add('hidden');
      lastTs = performance.now();
      rafId = requestAnimationFrame(loop);
    }
  };

  window.onOverlayBtn = function () {
    if (running && paused) window.togglePause();
    else window.startGame();
  };

  window.toggleSound = function () {
    soundOn = !soundOn;
    document.getElementById('btn-sound').textContent = soundOn ? '🔊 Dźwięk' : '🔇 Cisza';
  };

  window.selectMode = function (m) {
    gameMode = m;
    ['pursuit', 'pacifist'].forEach(k => {
      document.getElementById(`m-${k}`)?.classList.toggle('active', k === m);
    });
    // Tryb kamery: w 'pacifist' możemy dać nieco szerszy FOV dla wyższego wrażenia prędkości
    camera.fov = m === 'pacifist' ? 52 : 46;
    camera.updateProjectionMatrix();
    window.startGame();
  };

  // MOSTEK ZAPISU STANU 3D DLA ANDREW HUBA
  window.__hubBridge = {
    read: function () {
      if (!G) return null;
      return {
        finished: gameOver,
        active: running && G.score > 40,
        summary: `3D Pursuit • ${Math.round(G.score)} pkt • Życia: ${G.lives}`,
        payload: {
          gameMode,
          G: {
            ...G,
            // Serializujemy czyste dane logiczne aut (siatki 3D zostaną automatycznie odbudowane przy restore!)
            cars: G.cars
          }
        }
      };
    },
    restore: function (_, data) {
      if (!data || !data.G) return false;
      if (rafId) cancelAnimationFrame(rafId);
      clearDynamicMeshes();

      gameMode = data.gameMode || 'pursuit';
      ['pursuit', 'pacifist'].forEach(k => {
        document.getElementById(`m-${k}`)?.classList.toggle('active', k === gameMode);
      });

      G = JSON.parse(JSON.stringify(data.G));
      // Odbuduj modele 3D wszystkich samochodów na trasie
      for (const c of G.cars) {
        const mesh = window.HPModels.buildVehicleMesh(c.kind, c.color);
        scene.add(mesh);
        activeCarMeshes.set(c.id, mesh);
      }
      heliMesh.visible = Boolean(G.heli);

      running = true;
      gameOver = false;
      paused = true;
      document.getElementById('btn-pause').textContent = '▶ Wznów (P)';
      document.getElementById('ov-title').textContent = '💾 Pościg 3D wczytany (Pauza)';
      document.getElementById('ov-desc').textContent =
        `Wynik: ${Math.round(G.score).toLocaleString('pl-PL')} pkt • Życia: ${G.lives}. Naciśnij P lub przycisk poniżej!`;
      document.getElementById('ov-btn').textContent = '▶ Kontynuuj jazdę';
      document.getElementById('overlay').classList.remove('hidden');

      updateSimulation(0.001);
      renderFrame();
      return true;
    }
  };

  // Startowy kadr podglądowy 3D
  G = makeInitialState();
  trySpawnTraffic();
  updateSimulation(0.016);
  renderFrame();
})();
