// Główny silnik 3D WebGL Highway Pursuit (v2 — dynamiczna kamera pościgowa, gładkie dokowanie w HQ Van i koguty LED)
(function () {
  const container = document.getElementById('webgl-stage');
  const hudCanvas = document.getElementById('hud-canvas');
  const hCtx = hudCanvas.getContext('2d');

  // --- SCENA THREE.JS ---
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1b3818);
  scene.fog = new THREE.Fog(0x1b3818, 100, 235);

  const camera = new THREE.PerspectiveCamera(48, 760 / 520, 0.5, 290);
  // Kamera cofnięta do Z = +25.5! Dzięki temu w kadrze widać od Z = +13 (spory pas asfaltu ZA autem!) aż po horyzont.
  // Gdy gracz przyspiesza, jego auto dodatkowo wyjeżdża w górę ekranu z Z = +3 do Z = -8!
  camera.position.set(0, 17.5, 25.5);
  camera.lookAt(0, 0, -22);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setSize(760, 520);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.insertBefore(renderer.domElement, hudCanvas);

  const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x1e3a1e, 0.72);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfffbeb, 1.05);
  sunLight.position.set(-24, 38, 22);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.width = 1024;
  sunLight.shadow.mapSize.height = 1024;
  sunLight.shadow.camera.near = 5;
  sunLight.shadow.camera.far = 150;
  sunLight.shadow.camera.left = -30;
  sunLight.shadow.camera.right = 30;
  sunLight.shadow.camera.top = 90;
  sunLight.shadow.camera.bottom = -35;
  scene.add(sunLight);

  const { roadTex, grassTex, waterTex } = window.HPModels.createTextures();

  // --- SEGMENTOWANA AUTOSTRADA 3D ---
  const SEG_LEN = 8;
  const SEG_COUNT = 36;
  const ROAD_WIDTH = 13.2;
  const roadSegments = [];

  const roadMat = new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.88 });
  const grassMat = new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.95 });
  const waterMat = new THREE.MeshStandardMaterial({ map: waterTex, roughness: 0.35, metalness: 0.35 });
  const curbMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.6 });
  const bankMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.85 });

  for (let i = 0; i < SEG_COUNT; i++) {
    const segGroup = new THREE.Group();

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(115, SEG_LEN + 0.15), grassMat);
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

  const treePool = [];
  for (let i = 0; i < 28; i++) {
    const tm = window.HPModels.buildTreeMesh();
    scene.add(tm);
    treePool.push({ mesh: tm, worldZ: 20 - i * 11, sideX: (i % 2 === 0 ? -1 : 1) * (10 + (i % 5) * 2.4) });
  }

  const playerMesh = window.HPModels.buildVehicleMesh('player', 0xdbeafe);
  scene.add(playerMesh);

  const heliMesh = window.HPModels.buildHelicopterMesh();
  heliMesh.visible = false;
  scene.add(heliMesh);

  let activeCarMeshes = new Map();
  let bulletMeshes = [];
  let hazardMeshes = [];
  let particleMeshes = [];

  let gameMode = 'pursuit';
  let running = false;
  let paused = false;
  let gameOver = false;
  let scoreSaved = false;
  let rafId = null;
  let lastTs = 0;
  let elapsedSec = 0;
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
      distZ: 0,
      distSinceSpawn: 0,
      civFreeze: 0,
      vanCd: 3,
      enemyTimer: 4.5,
      heliTimer: 22,
      nextId: 1,
      player: {
        laneOffset: 0,
        screenZ: 2.0,     // dynamiczna pozycja w ekranie: +3.5 (dół przy hamowaniu) do -8.0 (środek ekranu przy pełnym gazie!)
        elevY: 0,         // uniesienie podczas wjeżdżania na rampę Wozu Wsparcia
        pitchX: 0,        // kąt pochylenia na rampie
        dockingVanId: null,
        dockTimer: 0,
        vx: 0,
        speed: 44,
        hp: 100,
        invuln: 1.8,
        fireCd: 0,
        oil: gameMode === 'pacifist' ? 0 : 3,
        smoke: 2,
        missiles: gameMode === 'pacifist' ? 0 : 1,
        smokeTimer: 0
      },
      cars: [],
      heli: null,
      floats: []
    };
  }

  function trySpawnTraffic() {
    const maxCarsOnScreen = gameMode === 'pacifist' ? 6 : 4 + Math.min(2, Math.floor(G.score / 7000));
    const civCount = G.cars.filter(c => c.kind === 'civ').length;
    if (civCount >= maxCarsOnScreen) return;

    const lanes = [-3.9, 0, 3.9];
    const spawnRelZ = -185;

    const busyLanes = lanes.filter(lx =>
      G.cars.some(c => Math.abs(c.laneOffset - lx) < 2.2 && Math.abs(c.relZ - spawnRelZ) < 62)
    );
    if (busyLanes.length >= 2) return;

    const freeLanes = lanes.filter(lx => !busyLanes.includes(lx));
    const chosenLane = freeLanes[Math.floor(Math.random() * freeLanes.length)];

    const palette = [0x38bdf8, 0xeab308, 0xf8fafc, 0xfb7185, 0x60a5fa, 0xa3e635];
    const color = palette[Math.floor(Math.random() * palette.length)];
    const baseSpd = 26 + Math.random() * 11;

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

    const isArmored = G.score >= 2200 && Math.random() < 0.36;
    // Częściej nadjeżdżają z tyłu (relZ = +18, w pełni widoczne za naszym zderzakiem dzięki nowej kamerze!), żeby wykorzystać Olej i Dym!
    const fromBehind = Math.random() < 0.68;
    const spawnRelZ = fromBehind ? 19 : -180;
    const lanes = [-3.8, 0, 3.8].sort(() => Math.random() - 0.5);
    const freeLane = lanes.find(lx => !G.cars.some(c => Math.abs(c.laneOffset - lx) < 2.3 && Math.abs(c.relZ - spawnRelZ) < 20));
    if (freeLane === undefined) return;

    const kind = isArmored ? 'armored' : 'enforcer';
    const color = isArmored ? 0x111827 : 0x1e1b4b;
    const carObj = {
      id: G.nextId++,
      kind,
      laneOffset: freeLane,
      targetOffset: freeLane,
      vx: 0,
      relZ: spawnRelZ,
      speed: fromBehind ? G.player.speed + 15 : Math.max(32, G.player.speed - 8),
      baseSpeed: 55,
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
      w: 2.45,
      len: 6.4,
      color: 0x15803d,
      hp: 999,
      docked: false,
      dockingActive: false,
      spin: 0,
      nearMissed: true
    };
    G.cars.push(vanObj);
    const mesh = window.HPModels.buildVehicleMesh('van', 0x15803d);
    scene.add(mesh);
    activeCarMeshes.set(vanObj.id, mesh);
    addFloat('🚚 WÓZ ZAOPATRZENIOWY NA TRASIE — WJEDŹ PŁYNNIE NA ZIELONĄ RAMPĘ!', '#34d399');
    beep(740, 0.14, 'sine', 0.045);
  };

  window.useOil = function () {
    if (!running || paused || !G || gameMode === 'pacifist' || G.player.oil <= 0) return;
    G.player.oil--;
    const pZ = G.player.screenZ ?? 0;
    const geo = new THREE.CircleGeometry(1.65, 16);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.1, metalness: 0.85 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = 0.03;
    scene.add(mesh);
    // Wylewana tuż za tylny zderzak aktualnej pozycji auta (doskonale widoczna na ekranie!)
    hazardMeshes.push({ kind: 'oil', laneOffset: G.player.laneOffset, relZ: pZ + 3.4, ttl: 8, mesh });
    beep(190, 0.1, 'sine', 0.045);
  };

  window.useSmoke = function () {
    if (!running || paused || !G || G.player.smoke <= 0 || G.player.smokeTimer > 0) return;
    G.player.smoke--;
    G.player.smokeTimer = 3.2;
    addFloat('💨 ZASŁONA DYMNA ZA ZDERZAKIEM!', '#e2e8f0');
    beep(520, 0.16, 'triangle', 0.045);
  };

  window.fireMissile = function () {
    if (!running || paused || !G || gameMode === 'pacifist' || G.player.missiles <= 0) return;
    if (!G.heli) {
      addFloat('BRAK ŚMIGŁOWCA NA NIEBIE!', '#fbbf24');
      return;
    }
    G.player.missiles--;
    const pZ = G.player.screenZ ?? 0;
    const mGeo = new THREE.ConeGeometry(0.24, 1.3, 8);
    mGeo.rotateX(-Math.PI / 2);
    const mMesh = new THREE.Mesh(mGeo, new THREE.MeshBasicMaterial({ color: 0xf97316 }));
    scene.add(mMesh);
    bulletMeshes.push({ isMissile: true, laneOffset: G.player.laneOffset, startZ: pZ - 1, relZ: pZ - 1, y: 1.0, progress: 0, mesh: mMesh });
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
      const pts = reason === 'rammed' ? 300 : (reason === 'oil' ? 260 : 200);
      addScore(pts);
      addFloat(`💥 RADIOWÓZ WYELIMINOWANY +${pts}!`, '#fbbf24');
    } else if (c.kind === 'armored') {
      addScore(450);
      addFloat('🔥 PANCERNY SWAT ZNISZCZONY +450!', '#34d399');
    }

    const mesh = activeCarMeshes.get(c.id);
    if (mesh) { scene.remove(mesh); activeCarMeshes.delete(c.id); }
    G.cars.splice(idx, 1);
  }

  function loseLife(msg) {
    const pZ = G.player.screenZ ?? 0;
    spawn3DExplosion(G.player.laneOffset, pZ, 0.9, 0xef4444, 24);
    beep(115, 0.3, 'sawtooth', 0.07);
    G.lives--;

    if (G.lives <= 0) {
      finishGame(msg);
      return;
    }

    G.player.hp = 100;
    G.player.laneOffset = 0;
    G.player.screenZ = 2.0;
    G.player.elevY = 0;
    G.player.pitchX = 0;
    G.player.dockingVanId = null;
    G.player.dockTimer = 0;
    G.player.vx = 0;
    G.player.speed = 38;
    G.player.invuln = 2.6;
    addFloat(`💥 STRACONO WÓZ! POZOSTAŁO ŻYĆ: ${G.lives}`, '#fb7185');
  }

  function updateSimulation(dt) {
    elapsedSec += dt;
    const p = G.player;
    if (p.screenZ === undefined) p.screenZ = 2.0;

    if (G.civFreeze > 0) G.civFreeze = Math.max(0, G.civFreeze - dt);
    if (G.vanCd > 0) G.vanCd = Math.max(0, G.vanCd - dt);
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);
    if (p.fireCd > 0) p.fireCd = Math.max(0, p.fireCd - dt);

    if (p.smokeTimer > 0) {
      p.smokeTimer = Math.max(0, p.smokeTimer - dt);
      if (Math.random() < 0.55) {
        const sMesh = new THREE.Mesh(
          new THREE.DodecahedronGeometry(1.75, 1),
          new THREE.MeshStandardMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.58, roughness: 1 })
        );
        scene.add(sMesh);
        hazardMeshes.push({
          kind: 'smoke',
          laneOffset: p.laneOffset + (Math.random() - 0.5) * 0.8,
          relZ: p.screenZ + 3.2,
          ttl: 1.5,
          mesh: sMesh
        });
      }
    }

    // --- SEKWENCJA PŁYNNEGO WJAZDU NA RAMPĘ WOZU WSPARCIA (ZERO ODBIJANIA!) ---
    const activeVan = p.dockingVanId ? G.cars.find(c => c.id === p.dockingVanId) : null;

    if (activeVan && p.dockTimer > 0) {
      p.dockTimer -= dt;
      // Dopasuj prędkość do vana i wciągnij srebrne coupe prosto po rampie do kontenera!
      p.speed = activeVan.speed;
      p.vx = 0;
      p.invuln = 0.8;
      p.laneOffset += (activeVan.laneOffset - p.laneOffset) * 12 * dt;

      // Faza 1 (1.15s -> 0.4s): wjazd w górę po rampie do środka paki; Faza 2 (0.4s -> 0s): zjazd z rampy na asfalt
      if (p.dockTimer > 0.4) {
        const targetZ = activeVan.relZ + 2.0; // wnętrze tylnej ładowni vana
        p.screenZ += (targetZ - p.screenZ) * 8 * dt;
        p.elevY += (0.58 - p.elevY) * 9 * dt;
        p.pitchX += (0.12 - p.pitchX) * 9 * dt;
      } else {
        const exitZ = activeVan.relZ + 5.8;
        p.screenZ += (exitZ - p.screenZ) * 9 * dt;
        p.elevY += (0 - p.elevY) * 10 * dt;
        p.pitchX += (0 - p.pitchX) * 10 * dt;
      }

      if (p.dockTimer <= 0) {
        p.elevY = 0;
        p.pitchX = 0;
        p.dockingVanId = null;
        p.invuln = 1.2;
        activeVan.docked = true;
        activeVan.dockingActive = false;
        activeVan.baseSpeed = p.speed + 26;
        activeVan.speed = activeVan.baseSpeed;
        addFloat('✅ ZAKOŃCZONO DOKOWANIE — SYSTEMY 100%!', '#34d399');
        beep(960, 0.16, 'triangle', 0.055);
      }
    } else {
      p.dockingVanId = null;
      p.elevY = (p.elevY || 0) * 0.85;
      p.pitchX = (p.pitchX || 0) * 0.85;

      // 1. Normalny gaz, hamulec i DYNAMICZNE WYSUWANIE AUTA W GÓRĘ EKRANU PRZY WYSOKIEJ PRĘDKOŚCI!
      if (keys.up) p.speed = Math.min(72, p.speed + 28 * dt);
      else if (keys.down) p.speed = Math.max(18, p.speed - 44 * dt);
      else p.speed += (47 - p.speed) * 1.2 * dt;

      // Mapowanie prędkości (18..72 m/s) na pozycję auta na ekranie:
      // Przy 65 kph (hamulec) screenZ = +4.2 (niżej kadru)
      // Przy 170 kph (przelotowa) screenZ = -1.8 (ok. 30% wysokości od dołu — świetnie widać tył!)
      // Przy 260 kph (pełny gaz!) screenZ = -8.2 (auto wyrywa w górę ku środkowi ekranu, odsłaniając cały pościg z tyłu!)
      const spdNorm = Math.max(0, Math.min(1, (p.speed - 18) / (72 - 18)));
      const targetScreenZ = 4.2 - spdNorm * 12.4;
      p.screenZ += (targetScreenZ - p.screenZ) * 3.8 * dt;

      const steer = 46;
      if (keys.left) p.vx -= steer * dt;
      if (keys.right) p.vx += steer * dt;
      p.vx *= Math.pow(0.0006, dt);
      p.laneOffset += p.vx * dt;
    }

    const stepMeters = p.speed * dt;
    G.distZ += stepMeters;
    G.distSinceSpawn += stepMeters;
    addScore(stepMeters * 0.55);

    const spawnEveryMeters = gameMode === 'pacifist' ? 36 : 48;
    if (G.distSinceSpawn >= spawnEveryMeters) {
      G.distSinceSpawn = 0;
      trySpawnTraffic();
    }

    if (gameMode !== 'pacifist') {
      G.enemyTimer -= dt;
      if (G.enemyTimer <= 0) {
        G.enemyTimer = Math.max(3.2, 6.2 - G.score / 9000);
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

    // 2. Mosty, trawa i drzewa w aktualnym punkcie Z auta gracza
    const camOriginWorldZ = -G.distZ;
    const playerWorldZ = camOriginWorldZ + p.screenZ;
    const halfRoadHere = roadHalfWidthAtZ(playerWorldZ);
    const onBridge = isBridgeAtZ(playerWorldZ);

    if (!p.dockingVanId && Math.abs(p.laneOffset) > halfRoadHere - 0.6) {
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

    // 3. Strzelanie z działek (z przodu aktualnej pozycji screenZ auta)
    if (!p.dockingVanId && keys.fire && p.fireCd <= 0 && gameMode !== 'pacifist') {
      p.fireCd = 0.11;
      const bGeo = new THREE.BoxGeometry(0.14, 0.14, 1.35);
      const bMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
      for (const side of [-0.62, 0.62]) {
        const bm = new THREE.Mesh(bGeo, bMat);
        scene.add(bm);
        bulletMeshes.push({ isMissile: false, laneOffset: p.laneOffset + side, relZ: p.screenZ - 2.4, speed: 128, mesh: bm });
      }
      beep(690, 0.03, 'square', 0.02);
    }

    // 4. Segmenty drogi 3D (zaczynają się teraz od Z = +24 za plecami gracza!)
    roadTex.offset.y = -(G.distZ / SEG_LEN) * (22 / SEG_COUNT);
    grassTex.offset.y = -(G.distZ * 0.12);
    waterTex.offset.y = -(G.distZ * 0.08);

    const baseSegIndex = Math.floor(camOriginWorldZ / SEG_LEN);
    for (let i = 0; i < SEG_COUNT; i++) {
      const segWorldIdx = baseSegIndex + 5 - i;
      const segWorldZ = segWorldIdx * SEG_LEN;
      const relZ = segWorldZ - camOriginWorldZ;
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
      let relZ = tr.worldZ - camOriginWorldZ;
      if (relZ > 32) {
        tr.worldZ -= 28 * 11;
        relZ = tr.worldZ - camOriginWorldZ;
      }
      const bridge = isBridgeAtZ(tr.worldZ);
      tr.mesh.visible = !bridge;
      const cx = roadCurveAtZ(tr.worldZ);
      tr.mesh.position.set(cx + tr.sideX, 0, relZ);

      if (!bridge && !p.dockingVanId && Math.abs(relZ - p.screenZ) < 2.2 && Math.abs(p.laneOffset - tr.sideX) < 1.35 && p.invuln <= 0) {
        loseLife('Uderzyłeś w drzewo na poboczu!');
        if (gameOver) return;
      }
    }

    // Pozycja 3D auta gracza (uwzględnia wysunięcie screenZ oraz wjazd elevY na rampę Vana!)
    const playerCurveX = roadCurveAtZ(playerWorldZ);
    playerMesh.position.set(playerCurveX + p.laneOffset, p.elevY || 0, p.screenZ);
    playerMesh.rotation.x = p.pitchX || 0;
    playerMesh.rotation.y = -p.vx * 0.022;
    playerMesh.rotation.z = -p.vx * 0.012;
    playerMesh.visible = !(p.invuln > 0 && !p.dockingVanId && Math.floor(p.invuln * 16) % 2 === 0);

    camera.position.x += ((playerCurveX + p.laneOffset * 0.45) - camera.position.x) * 6 * dt;
    camera.lookAt(roadCurveAtZ(camOriginWorldZ - 24) + p.laneOffset * 0.2, 0.4, -24);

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
        const desiredHeliZ = p.screenZ - 22;
        h.relZ += (desiredHeliZ - h.relZ) * 1.8 * dt;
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
            relZ: p.screenZ - 26,
            fuse: 0.85,
            ttl: 1.05,
            mesh: rMesh
          });
          beep(300, 0.06, 'square', 0.03);
        }
      }
      if (G.heli) {
        const hCurve = roadCurveAtZ(camOriginWorldZ + h.relZ);
        heliMesh.position.set(hCurve + h.offset + 2.8, 7.6, h.relZ);
        heliMesh.rotation.z = -0.08;
      }
    }

    // 6. Pociski i Rakiety SAM
    for (let i = bulletMeshes.length - 1; i >= 0; i--) {
      const b = bulletMeshes[i];
      if (b.isMissile) {
        b.progress += 1.7 * dt;
        if (G.heli) {
          b.laneOffset += (G.heli.offset + 2.8 - b.laneOffset) * 6 * dt;
          const sZ = b.startZ ?? 0;
          b.relZ = sZ + b.progress * (G.heli.relZ - sZ);
          b.y = 1.0 + b.progress * 6.6;
          const cX = roadCurveAtZ(camOriginWorldZ + b.relZ);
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
      const cX = roadCurveAtZ(camOriginWorldZ + b.relZ);
      b.mesh.position.set(cX + b.laneOffset, 0.65, b.relZ);

      let hit = false;
      for (let j = G.cars.length - 1; j >= 0; j--) {
        const c = G.cars[j];
        if (c.kind === 'van') continue;
        if (Math.abs(b.laneOffset - c.laneOffset) < c.w * 0.58 && Math.abs(b.relZ - c.relZ) < c.len * 0.58) {
          hit = true;
          if (c.kind === 'armored') {
            c.relZ -= 0.7;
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

    // 7. Plamy oleju, dym i bomby (widoczne długo aż do relZ = +26 za autem!)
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
          if (!p.dockingVanId && Math.abs(h.relZ - p.screenZ) < 3.4 && Math.abs(h.laneOffset - p.laneOffset) < 1.9 && p.invuln <= 0) {
            p.hp -= 32;
            p.invuln = 0.5;
          }
        }
      }

      const cX = roadCurveAtZ(camOriginWorldZ + h.relZ);
      h.mesh.position.x = cX + h.laneOffset;
      h.mesh.position.z = h.relZ;
      if (h.kind === 'smoke') h.mesh.position.y = 1.2;

      if (h.ttl <= 0 || h.relZ > 28) {
        scene.remove(h.mesh);
        hazardMeshes.splice(i, 1);
      }
    }

    // 8. RUCH POJAZDÓW AI + ANIMACJA KOGUTÓW POLICYJNYCH + GŁADKIE DOKOWANIE W VANIE
    const stdLanes = [-3.9, 0, 3.9];

    for (let i = G.cars.length - 1; i >= 0; i--) {
      const c = G.cars[i];
      const carWorldZ = camOriginWorldZ + c.relZ;
      const halfLim = roadHalfWidthAtZ(carWorldZ);

      c.relZ += (p.speed - c.speed) * dt;

      if (c.spin > 0) {
        c.spin -= dt;
        c.laneOffset += (c.laneOffset >= 0 ? 1 : -1) * 13 * dt;
        if (c.spin <= 0 || Math.abs(c.laneOffset) > halfLim + 0.8) {
          destroyCarAt(i, 'oil');
          continue;
        }
      } else {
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
          if (ahead && c.speed > ahead.speed - 1 && !c.dockingActive) {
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
          } else if (!c.dockingActive) {
            c.speed += (c.baseSpeed - c.speed) * 1.5 * dt;
          }

          const clampTarget = Math.max(-halfLim + 1.4, Math.min(halfLim - 1.4, c.targetOffset));
          c.laneOffset += (clampTarget - c.laneOffset) * 3.5 * dt;
          c.vx *= 0.85;
          c.laneOffset += c.vx * dt;
        } else {
          // Radiowóz celuje dokładnie w aktualne p.screenZ gracza!
          const dzToPlayer = c.relZ - p.screenZ; // >0 oznacza, że radiowóz jedzie ZA graczem (widoczny u dołu ekranu!)
          if (p.smokeTimer > 0 && dzToPlayer > 0) {
            // W dymie za graczem radiowóz ślepnie, zwalnia i pływa na boki!
            c.speed = Math.max(20, c.speed - 28 * dt);
            c.vx += Math.sin(elapsedSec * 12 + c.id) * 14 * dt;
          } else {
            const desiredSpd = dzToPlayer > 2.2 ? p.speed + 15 : (dzToPlayer < -2.2 ? p.speed - 9 : p.speed);
            c.speed += (desiredSpd - c.speed) * 2.6 * dt;
            // Jeśli jedzie tuż za graczem, wchodzi mu na ogon (idealnie pod plamę oleju!), a gdy się zrówna — taranuje!
            if (dzToPlayer > 3.5 && dzToPlayer < 16) {
              c.vx += Math.sign(p.laneOffset - c.laneOffset) * 12 * dt;
            } else if (Math.abs(dzToPlayer) <= 5.5) {
              c.vx += Math.sign(p.laneOffset - c.laneOffset) * 23 * dt;
            }
          }
          c.vx *= Math.pow(0.02, dt);
          c.laneOffset += c.vx * dt;

          if (Math.abs(c.laneOffset) > halfLim + 0.6) {
            destroyCarAt(i, 'rammed');
            continue;
          }

          for (const h of hazardMeshes) {
            if (h.kind === 'oil' && Math.abs(c.relZ - h.relZ) < 2.9 && Math.abs(c.laneOffset - h.laneOffset) < 1.9) {
              c.spin = 0.72;
              beep(260, 0.15, 'sawtooth', 0.05);
              break;
            }
          }
        }
      }

      // SZEROKA STREFA PŁYNNEGO WJAZDU NA ZIELONĄ RAMPĘ WOZU WSPARCIA (PRZED JAKĄKOLWIEK KOLIZJĄ!)
      if (c.kind === 'van' && !c.docked && !p.dockingVanId) {
        const dzBehindVan = p.screenZ - c.relZ; // dodatnie, gdy gracz podjeżdża do vana od tyłu (rampa kończy się ok. +5.3 za środkiem vana)
        if (Math.abs(p.laneOffset - c.laneOffset) < 1.85 && dzBehindVan > 1.8 && dzBehindVan < 6.4) {
          c.dockingActive = true;
          p.dockingVanId = c.id;
          p.dockTimer = 1.15;
          p.hp = 100;
          if (gameMode !== 'pacifist') {
            p.oil = Math.min(5, p.oil + 2);
            p.missiles = Math.min(3, p.missiles + 1);
          }
          p.smoke = Math.min(4, p.smoke + 1);
          addScore(250);
          addFloat('🚚 DOKOWANIE NA RAMPIE HQ: NAPRAWA + AMUNICJA!', '#34d399');
          beep(820, 0.18, 'triangle', 0.055);
        }
      }

      // Near Miss
      if (c.kind === 'civ' && !c.nearMissed && c.relZ > p.screenZ + 3.0) {
        if (Math.abs(c.laneOffset - p.laneOffset) < 2.55 && p.speed > 50) {
          c.nearMissed = true;
          addScore(100);
          addFloat('⚡ O WŁOS +100', '#7dd3fc');
        }
      }

      // Pozycja 3D i animacja mrugających świateł policyjnych!
      const mesh = activeCarMeshes.get(c.id);
      if (mesh) {
        const cX = roadCurveAtZ(carWorldZ);
        mesh.position.set(cX + c.laneOffset, 0, c.relZ);
        mesh.rotation.y = c.spin > 0 ? c.spin * 11 : -(c.vx * 0.03);
        if (c.kind === 'enforcer' || c.kind === 'armored') {
          window.HPModels.updatePoliceLights(mesh, elapsedSec);
        }
      }

      if (c.relZ > 32 || c.relZ < -225) {
        if (mesh) { scene.remove(mesh); activeCarMeshes.delete(c.id); }
        G.cars.splice(i, 1);
      }
    }

    // 9. SEPARACJA AUTO <-> AUTO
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

    // 10. KOLIZJA BRYŁY GRACZA Z INNYMI AUTAMI (CAŁKOWICIE WYŁĄCZONA DLA WOZU WSPARCIA PODCZAS NAJAZDU OD TYŁU!)
    if (!p.dockingVanId) {
      for (let i = G.cars.length - 1; i >= 0; i--) {
        const c = G.cars[i];

        // Jeśli to Weapons Van i podjeżdżamy z dowolnego miejsca od strony tylnej rampy — zero odbijania!
        if (c.kind === 'van') {
          if (c.dockingActive || (!c.docked && (p.screenZ - c.relZ) > 0.5 && Math.abs(p.laneOffset - c.laneOffset) < 2.0)) {
            continue;
          }
        }

        const minW = (1.96 + c.w) * 0.5;
        const minL = (4.35 + c.len) * 0.48;
        const dx = p.laneOffset - c.laneOffset;
        const dz = p.screenZ - c.relZ;

        if (Math.abs(dx) < minW && Math.abs(dz) < minL) {
          const sX = dx >= 0 ? 1 : -1;
          p.vx += sX * 14;
          c.vx -= sX * 19;
          p.laneOffset += sX * 0.25;
          c.laneOffset -= sX * 0.3;

          if (c.relZ < p.screenZ - 1.2 && p.speed > c.speed) {
            p.speed = Math.max(22, c.speed - 3);
          }

          if (p.invuln <= 0) {
            p.hp -= (c.kind === 'armored' ? 22 : 14);
            p.invuln = 0.32;
            spawn3DExplosion((p.laneOffset + c.laneOffset) * 0.5, p.screenZ - 1.5, 0.7, 0xfde047, 6);
            beep(165, 0.08, 'sawtooth', 0.045);
          }
        }
      }
    }

    // Cząsteczki i napisy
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

  // --- HUD + LUSTERKO WSTECZNE POKAZUJĄCE RADIOWOZY NA OGONIE ---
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

    // LUSTERKO WSTECZNE / RADAR POŚCIGU NA GÓRZE EKRANU
    const chasersBehind = G.cars.filter(c => (c.kind === 'enforcer' || c.kind === 'armored') && c.relZ > (p.screenZ ?? 0));
    if (G.civFreeze > 0) {
      hCtx.textAlign = 'center';
      hCtx.fillStyle = '#fb7185';
      hCtx.font = 'bold 13px Inter, sans-serif';
      hCtx.fillText(`⚠️ CYWIL ZNISZCZONY — PUNKTY WSTRZYMANE (${G.civFreeze.toFixed(1)}s)`, 380, 28);
    } else if (chasersBehind.length > 0) {
      const flash = Math.floor(elapsedSec * 9) % 2 === 0;
      const mx = 275, my = 10, mw = 210, mh = 30;
      hCtx.fillStyle = 'rgba(11, 17, 30, 0.85)';
      hCtx.strokeStyle = flash ? '#ef4444' : '#38bdf8';
      hCtx.lineWidth = 2;
      hCtx.beginPath(); hCtx.roundRect(mx, my, mw, mh, 14); hCtx.fill(); hCtx.stroke();

      hCtx.fillStyle = flash ? '#fca5a5' : '#bae6fd';
      hCtx.font = 'bold 11px Inter, sans-serif';
      hCtx.textAlign = 'center';
      hCtx.fillText('🚨 POŚCIG NA OGONIE [X=OLEJ / C=DYM]', mx + mw / 2, my + 19);

      // Kropki pozycji radiowozów względem Twojego pasa w lusterku
      for (const ch of chasersBehind) {
        const relX = Math.max(-1, Math.min(1, (ch.laneOffset - p.laneOffset) / 5.5));
        hCtx.fillStyle = flash ? '#38bdf8' : '#ef4444';
        hCtx.beginPath();
        hCtx.arc(mx + mw / 2 + relX * 80, my + mh - 3, 3.5, 0, Math.PI * 2);
        hCtx.fill();
      }
    }

    // 4 kontrolki szpiegowskie po lewej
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

    // Zegar KPH + Serce po prawej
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
    camera.fov = m === 'pacifist' ? 53 : 48;
    camera.updateProjectionMatrix();
    window.startGame();
  };

  window.__hubBridge = {
    read: function () {
      if (!G) return null;
      return {
        finished: gameOver,
        active: running && G.score > 40,
        summary: `3D Pursuit • ${Math.round(G.score)} pkt • Życia: ${G.lives}`,
        payload: { gameMode, G: { ...G, cars: G.cars } }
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

  G = makeInitialState();
  trySpawnTraffic();
  updateSimulation(0.016);
  renderFrame();
})();
