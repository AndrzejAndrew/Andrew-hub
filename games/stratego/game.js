// Silnik Stratego: Kamienny Stół Planszowy (styl Szachów Czarodziejów), 4 Epoki Figurek, 5 Map, Animacje Starć z Odłamkami, AI + Online
(function () {
  const SUPABASE_URL = 'https://wtgibsqcxwkylhsfidgy.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_Xa3OHOsKSa0_ZTJiHRY45A_fpUfBgpp';
  const dbClient = (window.parent && window.parent.dbClient) || window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

  const UNIT_DEFS = {
    '10': { rank: '10', num: 10, name: 'Marszałek', short: 'MAR', icon: '👑', movable: true },
    '9':  { rank: '9',  num: 9,  name: 'Generał',   short: 'GEN', icon: '⭐', movable: true },
    '8':  { rank: '8',  num: 8,  name: 'Pułkownik', short: 'PŁK', icon: '🎖️', movable: true },
    '7':  { rank: '7',  num: 7,  name: 'Major',     short: 'MJR', icon: '⚔️', movable: true },
    '6':  { rank: '6',  num: 6,  name: 'Kapitan',   short: 'KPT', icon: '🛡️', movable: true },
    '5':  { rank: '5',  num: 5,  name: 'Porucznik', short: 'POR', icon: '🗡️', movable: true },
    '4':  { rank: '4',  num: 4,  name: 'Sierżant',  short: 'SIER',icon: '🪖', movable: true },
    '3':  { rank: '3',  num: 3,  name: 'Saper',     short: 'SAP', icon: '🧨', movable: true },
    '2':  { rank: '2',  num: 2,  name: 'Zwiadowca', short: 'ZWD', icon: '🏹', movable: true },
    '1':  { rank: '1',  num: 1,  name: 'Szpieg',    short: 'SZP', icon: '🕵️', movable: true },
    'B':  { rank: 'B',  num: 0,  name: 'Bomba',     short: 'BOM', icon: '💣', movable: false },
    'F':  { rank: 'F',  num: -1, name: 'Flaga',     short: 'FLG', icon: '🚩', movable: false }
  };
  const ROSTER_ORDER = ['10','9','8','7','6','5','4','3','2','1','B','F'];

  const ARMY_COUNTS = {
    40: { '10':1, '9':1, '8':2, '7':3, '6':4, '5':4, '4':4, '3':5, '2':8, '1':1, 'B':6, 'F':1 },
    24: { '10':1, '9':1, '8':1, '7':2, '6':2, '5':2, '4':2, '3':4, '2':4, '1':1, 'B':3, 'F':1 },
    48: { '10':1, '9':1, '8':2, '7':4, '6':5, '5':5, '4':5, '3':6, '2':10,'1':1, 'B':7, 'F':1 }
  };

  const MAPS = {
    classic: {
      id: 'classic', name: 'Klasyczne Jeziora (10×10)', size: 10, setupRows: 4, armySize: 40,
      terrainFn: (r, c) => ((r === 4 || r === 5) && (c === 2 || c === 3 || c === 6 || c === 7)) ? 1 : 0
    },
    river: {
      id: 'river', name: 'Dolina Rzeczna — 3 Mosty (10×10)', size: 10, setupRows: 4, armySize: 40,
      terrainFn: (r, c) => {
        if (r === 4 || r === 5) {
          if (c === 1 || c === 4 || c === 5 || c === 8) return 3;
          return 1;
        }
        return 0;
      }
    },
    pass: {
      id: 'pass', name: 'Górska Twierdza (10×10)', size: 10, setupRows: 4, armySize: 40,
      terrainFn: (r, c) => {
        if ((r === 4 || r === 5) && (c === 3 || c === 4 || c === 6)) return 2;
        if (r === 4 && c === 1) return 2;
        if (r === 5 && c === 8) return 2;
        return 0;
      }
    },
    skirmish: {
      id: 'skirmish', name: 'Szybka Potyczka (8×8 • 24 figurki)', size: 8, setupRows: 3, armySize: 24,
      terrainFn: (r, c) => ((r === 3 || r === 4) && (c === 2 || c === 5)) ? 1 : 0
    },
    archipelago: {
      id: 'archipelago', name: 'Wielka Kampania — Archipelag (12×12 • 48 figurek)', size: 12, setupRows: 4, armySize: 48,
      terrainFn: (r, c) => {
        if ((r === 5 || r === 6) && (c === 2 || c === 3 || c === 8 || c === 9)) return 1;
        if ((r === 5 || r === 6) && (c === 4 || c === 7)) return 3;
        if (r === 5 && c === 5) return 2;
        if (r === 6 && c === 6) return 2;
        return 0;
      }
    }
  };

  // --- SCENA THREE.JS (DUŻY, JASNY STÓŁ KOMNATOWY) ---
  const stageEl = document.getElementById('stratego-3d-stage');
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0c121e);

  const camera = new THREE.PerspectiveCamera(37, 1, 0.5, 100);
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(720, 720);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  stageEl.insertBefore(renderer.domElement, stageEl.firstChild);

  const hemi = new THREE.HemisphereLight(0xfef3c7, 0x1e293b, 0.95);
  scene.add(hemi);

  const dirLight = new THREE.DirectionalLight(0xfff7ed, 1.15);
  dirLight.position.set(-9, 19, 13);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.width = 1024;
  dirLight.shadow.mapSize.height = 1024;
  dirLight.shadow.camera.left = -11;
  dirLight.shadow.camera.right = 11;
  dirLight.shadow.camera.top = 11;
  dirLight.shadow.camera.bottom = -11;
  scene.add(dirLight);

  // Ciepłe światło pochodni znad stołu
  const warmGlow = new THREE.PointLight(0xf59e0b, 0.65, 28);
  warmGlow.position.set(0, 8, 2);
  scene.add(warmGlow);

  const boardGroup = new THREE.Group();
  const highlightsGroup = new THREE.Group();
  const unitsGroup = new THREE.Group();
  const fxGroup = new THREE.Group();
  scene.add(boardGroup, highlightsGroup, unitsGroup, fxGroup);

  const raycaster = new THREE.Raycaster();
  const pointerNDC = new THREE.Vector2();
  let tileMeshes = [];
  let unitMeshesById = new Map();
  let debrisParticles = [];

  let camViewMode = '3d';
  let animSpeedSetting = 'normal';
  let isAnimatingAction = false;

  let currentUser = null;
  let myNick = 'Dowódca';
  let matchMode = 'bot';
  let botDiff = 2;
  let selectedMapId = 'classic';
  let mySide = 'blue';
  let roomRow = null;
  let roomChannel = null;
  let isHost = true;

  let G = null;
  let selectedCell = null;
  let lastAnimatedSeq = 0;
  let botTimer = null;
  let scoreRecorded = false;

  // Odstęp między polami (1.06 zamiast 1.0 tworzy wyraźne kamienne fugi i przestrzeń między figurkami!)
  const CELL_STEP = 1.05;

  function esc(s) {
    return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function currentMapCfg() {
    return MAPS[G?.mapId || selectedMapId] || MAPS.classic;
  }

  function themedUnitTitle(rank) {
    const th = window.StrategoModels.getTheme();
    return th.units[rank]?.title || UNIT_DEFS[rank].name;
  }

  function isBlockedTerrain(mapCfg, r, c) {
    const t = mapCfg.terrainFn(r, c);
    return t === 1 || t === 2;
  }

  function boardToWorld(r, c) {
    const N = currentMapCfg().size;
    const half = (N - 1) / 2;
    const flip = (mySide === 'red');
    const vr = flip ? (N - 1 - r) : r;
    const vc = flip ? (N - 1 - c) : c;
    return { x: (vc - half) * CELL_STEP, z: (vr - half) * CELL_STEP };
  }

  function updateCameraPosition() {
    const N = currentMapCfg().size;
    const span = (N * CELL_STEP) / 10.5;
    if (camViewMode === 'top') {
      camera.position.set(0, 17.6 * span, 0.01);
      camera.lookAt(0, 0, 0);
    } else {
      // Kąt stołu planszowego: blisko i szeroko, widać rzeźby wszystkich rzędów bez zasłaniania!
      camera.position.set(0, 12.6 * span, 11.4 * span);
      camera.lookAt(0, -0.15, 0.55 * span);
    }

    // Dopasuj nachylenie sylwetek figurek do kamery (w widoku 2D z góry kładziemy je mocniej, żeby były w 100% widoczne!)
    const tiltX = camViewMode === 'top' ? -1.28 : -0.36;
    for (const m of unitMeshesById.values()) {
      if (m.userData?.figPlane) m.userData.figPlane.rotation.x = tiltX;
    }
  }

  window.toggleCameraAngle = function () {
    camViewMode = camViewMode === '3d' ? 'top' : '3d';
    const btn = document.getElementById('btn-cam-view');
    if (btn) btn.textContent = camViewMode === '3d' ? '🎥 Kamera: Stół 3D' : '🗺️ Kamera: Z góry';
    updateCameraPosition();
  };

  window.changeSkinTheme = function (skinId) {
    window.StrategoModels.setThemeId(skinId);
    const s1 = document.getElementById('menu-skin-select');
    const s2 = document.getElementById('game-skin-select');
    if (s1 && s1.value !== skinId) s1.value = skinId;
    if (s2 && s2.value !== skinId) s2.value = skinId;
    builtBoardKey = '';
    if (G) {
      rebuildBoard3DIfNeeded();
      syncAllUnits3D();
      syncHighlights3D();
      renderHudPanels();
    }
  };

  window.setAnimSpeed = function (val) { animSpeedSetting = val; };
  function speedDurationFactor() {
    if (animSpeedSetting === 'slow') return 1.55;
    if (animSpeedSetting === 'fast') return 0.58;
    return 1.0;
  }

  // --- KAMIENNO-DĘBOWA PLANSZA SZACHÓW CZARODZIEJÓW ---
  let builtBoardKey = '';
  function rebuildBoard3DIfNeeded() {
    const cfg = currentMapCfg();
    const th = window.StrategoModels.getTheme();
    const key = `${cfg.id}_${mySide}_${th.id}`;
    if (builtBoardKey === key) return;
    builtBoardKey = key;

    while (boardGroup.children.length) boardGroup.remove(boardGroup.children[0]);
    tileMeshes = [];

    const N = cfg.size;
    const totalSpan = N * CELL_STEP;
    updateCameraPosition();

    // Ciężka dębowa / bazaltowa oprawa stołu ze złotą listwą
    const woodFrame = new THREE.Mesh(
      new THREE.BoxGeometry(totalSpan + 1.1, 0.32, totalSpan + 1.1),
      new THREE.MeshStandardMaterial({ color: th.frameWood, roughness: 0.72, metalness: 0.15 })
    );
    woodFrame.position.y = -0.18;
    woodFrame.receiveShadow = true;
    boardGroup.add(woodFrame);

    const brassTrim = new THREE.Mesh(
      new THREE.BoxGeometry(totalSpan + 0.32, 0.35, totalSpan + 0.32),
      new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.85 })
    );
    brassTrim.position.y = -0.17;
    boardGroup.add(brassTrim);

    // 4 narożne kandelabry z ogniem
    const cornerOff = totalSpan / 2 + 0.34;
    for (const [cx, cz] of [[-cornerOff,-cornerOff],[cornerOff,-cornerOff],[-cornerOff,cornerOff],[cornerOff,cornerOff]]) {
      const br = window.StrategoModels.createCornerBrazier3D();
      br.position.set(cx, -0.02, cz);
      boardGroup.add(br);
    }

    // Wyraźna, kontrastowa kamienna szachownica (jasny wapień/marmur vs ciemny łupek — od razu widać każde pole!)
    const stoneLight = new THREE.MeshStandardMaterial({ color: th.boardLight, roughness: 0.75, metalness: 0.06 });
    const stoneDark  = new THREE.MeshStandardMaterial({ color: th.boardDark,  roughness: 0.82, metalness: 0.1 });
    const waterMat   = new THREE.MeshStandardMaterial({ color: 0x0369a1, roughness: 0.2, metalness: 0.55 });

    // Kafelek 0.94 w siatce co 1.05 daje czytelną, ciemną fugę między wszystkimi polami!
    const tileGeo = new THREE.BoxGeometry(0.94, 0.12, 0.94);

    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        const tType = cfg.terrainFn(r, c);
        const pos = boardToWorld(r, c);

        let mat = ((r + c) % 2 === 0) ? stoneLight : stoneDark;
        if (tType === 1 || tType === 3) mat = waterMat;

        const tile = new THREE.Mesh(tileGeo, mat);
        tile.position.set(pos.x, tType === 1 ? -0.04 : 0, pos.z);
        tile.receiveShadow = true;
        tile.userData = { r, c, terrain: tType };
        boardGroup.add(tile);
        tileMeshes.push(tile);

        if (tType === 2) {
          const rock = window.StrategoModels.createRockObstacle3D();
          rock.position.set(pos.x, 0.06, pos.z);
          boardGroup.add(rock);
        } else if (tType === 3) {
          const bridge = window.StrategoModels.createBridgeTile3D();
          bridge.position.set(pos.x, 0.03, pos.z);
          boardGroup.add(bridge);
        }
      }
    }
  }

  function syncAllUnits3D() {
    while (unitsGroup.children.length) unitsGroup.remove(unitsGroup.children[0]);
    unitMeshesById.clear();
    if (!G) return;

    const N = currentMapCfg().size;
    const revealAll = (G.phase === 'finished');
    const tiltX = camViewMode === 'top' ? -1.28 : -0.36;

    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        const u = G.board[r][c];
        if (!u) continue;
        const pos = boardToWorld(r, c);
        const mesh = window.StrategoModels.createUnitPiece3D(u, UNIT_DEFS[u.rank], mySide, revealAll);
        mesh.position.set(pos.x, 0.06, pos.z);
        if (mesh.userData?.figPlane) mesh.userData.figPlane.rotation.x = tiltX;
        unitsGroup.add(mesh);
        unitMeshesById.set(u.id, mesh);
      }
    }
  }

  function syncHighlights3D() {
    while (highlightsGroup.children.length) highlightsGroup.remove(highlightsGroup.children[0]);
    if (!G) return;
    const cfg = currentMapCfg();

    const addSquareRing = (r, c, colorHex, opacity = 0.85) => {
      const pos = boardToWorld(r, c);
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.38, 0.48, 4),
        new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity, side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.rotation.z = Math.PI / 4;
      ring.position.set(pos.x, 0.072, pos.z);
      highlightsGroup.add(ring);
    };

    if (G.phase === 'setup' && !G.ready[mySide]) {
      for (let r = 0; r < cfg.size; r++) {
        if (!isMySetupRow(r)) continue;
        for (let c = 0; c < cfg.size; c++) addSquareRing(r, c, 0x38bdf8, 0.28);
      }
    }

    if (G.lastMove) {
      addSquareRing(G.lastMove.from.r, G.lastMove.from.c, 0x38bdf8, 0.75);
      addSquareRing(G.lastMove.to.r, G.lastMove.to.c, 0xfbbf24, 0.95);

      const pA = boardToWorld(G.lastMove.from.r, G.lastMove.from.c);
      const pB = boardToWorld(G.lastMove.to.r, G.lastMove.to.c);
      const dx = pB.x - pA.x, dz = pB.z - pA.z;
      const len = Math.hypot(dx, dz);
      if (len > 0.1) {
        const lineMesh = new THREE.Mesh(
          new THREE.PlaneGeometry(0.13, len),
          new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
        );
        lineMesh.rotation.x = -Math.PI / 2;
        lineMesh.rotation.z = -Math.atan2(dx, dz);
        lineMesh.position.set((pA.x + pB.x) / 2, 0.068, (pA.z + pB.z) / 2);
        highlightsGroup.add(lineMesh);
      }
    }

    if (selectedCell) {
      addSquareRing(selectedCell.r, selectedCell.c, 0xfbbf24, 1.0);

      if (G.phase === 'playing' && G.turn === mySide) {
        const legal = getLegalTargets(G.board, selectedCell.r, selectedCell.c, mySide);
        for (const t of legal) {
          const pos = boardToWorld(t.r, t.c);
          if (t.attack) {
            addSquareRing(t.r, t.c, 0xf43f5e, 0.98);
          } else {
            const dot = new THREE.Mesh(
              new THREE.CircleGeometry(0.18, 20),
              new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.92 })
            );
            dot.rotation.x = -Math.PI / 2;
            dot.position.set(pos.x, 0.075, pos.z);
            highlightsGroup.add(dot);
          }
        }
      }
    }
  }

  // Efekt roztrzaskania kamiennej figury w stylu Szachów z Harry'ego Pottera!
  function spawnStoneShatterFX(worldX, worldZ, side) {
    const geo = new THREE.DodecahedronGeometry(0.11, 0);
    const matStone = new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.8 });
    const matGem = new THREE.MeshBasicMaterial({ color: side === 'blue' ? 0x3b82f6 : 0xef4444 });

    for (let i = 0; i < 18; i++) {
      const m = new THREE.Mesh(geo, i % 3 === 0 ? matGem : matStone);
      m.position.set(worldX, 0.35 + Math.random() * 0.3, worldZ);
      fxGroup.add(m);
      debrisParticles.push({
        mesh: m,
        vx: (Math.random() - 0.5) * 4.5,
        vy: 2.0 + Math.random() * 3.8,
        vz: (Math.random() - 0.5) * 4.5,
        life: 0.75 + Math.random() * 0.25
      });
    }
  }

  let prevTs = performance.now();
  function renderLoop(now) {
    const dt = Math.min(0.05, (now - prevTs) / 1000);
    prevTs = now;

    for (let i = debrisParticles.length - 1; i >= 0; i--) {
      const p = debrisParticles[i];
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += 6 * dt;
      p.mesh.rotation.z += 5 * dt;
      p.vy -= 11 * dt;
      if (p.mesh.position.y < 0.08) {
        p.mesh.position.y = 0.08;
        p.vy *= -0.35;
      }
      p.life -= dt;
      if (p.life <= 0) {
        fxGroup.remove(p.mesh);
        debrisParticles.splice(i, 1);
      }
    }

    renderer.render(scene, camera);
    requestAnimationFrame(renderLoop);
  }
  requestAnimationFrame(renderLoop);

  renderer.domElement.addEventListener('pointerdown', (ev) => {
    if (isAnimatingAction || !G) return;
    const rect = renderer.domElement.getBoundingClientRect();
    pointerNDC.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    pointerNDC.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;

    raycaster.setFromCamera(pointerNDC, camera);
    const hits = raycaster.intersectObjects(tileMeshes, false);
    if (hits.length > 0) {
      const { r, c } = hits[0].object.userData;
      onCellClick(r, c);
    }
  });

  // --- WIDOWISKOWA ANIMACJA MARSZU I ROZTRZASKANIA POSĄGU W STYLU SZACHÓW CZARODZIEJÓW ---
  function sleep(ms) { return new Promise(res => setTimeout(res, ms)); }

  function showClashBannerOverlay(attUnit, defUnit, resultLabel) {
    const el = document.getElementById('clash-popup');
    if (!el) return;
    const aDef = UNIT_DEFS[attUnit.rank];
    const dDef = UNIT_DEFS[defUnit.rank];
    const aTitle = themedUnitTitle(attUnit.rank);
    const dTitle = themedUnitTitle(defUnit.rank);
    const aColor = attUnit.side === 'blue' ? '#60a5fa' : '#f87171';
    const dColor = defUnit.side === 'blue' ? '#60a5fa' : '#f87171';

    el.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:center;gap:14px;">
        <div style="text-align:center;">
          <div style="font-size:1.45rem;">${aDef.icon}</div>
          <strong style="color:${aColor};font-size:0.86rem;">${esc(aTitle)} [${attUnit.rank}]</strong>
        </div>
        <div style="font-size:1.2rem;font-weight:900;color:#fbbf24;">⚔️ VS</div>
        <div style="text-align:center;">
          <div style="font-size:1.45rem;">${dDef.icon}</div>
          <strong style="color:${dColor};font-size:0.86rem;">${esc(dTitle)} [${defUnit.rank}]</strong>
        </div>
      </div>
      <div style="margin-top:6px;font-size:0.83rem;color:#fde68a;font-weight:700;">${esc(resultLabel)}</div>
    `;
    el.classList.add('show');
  }

  function hideClashBannerOverlay() {
    document.getElementById('clash-popup')?.classList.remove('show');
  }

  async function animateStep3D(evObj) {
    if (!evObj) return;
    const factor = speedDurationFactor();
    const attMesh = unitMeshesById.get(evObj.attUnit.id);
    const defMesh = evObj.defUnit ? unitMeshesById.get(evObj.defUnit.id) : null;

    const pFrom = boardToWorld(evObj.from.r, evObj.from.c);
    const pTo = boardToWorld(evObj.to.r, evObj.to.c);

    // 1. Złoty znak rozkazu pod figurką wroga przed wymarszem
    if (evObj.attUnit.side !== mySide && attMesh) {
      const beacon = new THREE.Mesh(
        new THREE.RingGeometry(0.4, 0.54, 24),
        new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide })
      );
      beacon.rotation.x = -Math.PI / 2;
      beacon.position.set(pFrom.x, 0.08, pFrom.z);
      fxGroup.add(beacon);

      const prepMs = 460 * factor;
      const t0 = performance.now();
      await new Promise(resolve => {
        function pulseFrame(now) {
          const k = Math.min(1, (now - t0) / prepMs);
          const sc = 1 + Math.sin(k * Math.PI * 2) * 0.18;
          beacon.scale.set(sc, sc, 1);
          attMesh.position.y = 0.06 + Math.sin(k * Math.PI) * 0.16;
          if (k < 1) requestAnimationFrame(pulseFrame);
          else resolve();
        }
        requestAnimationFrame(pulseFrame);
      });
      fxGroup.remove(beacon);
    }

    // 2. Ciężki, płynny posuw kamiennej figurki po szachownicy
    if (attMesh) {
      const stopRatio = defMesh ? 0.68 : 1.0;
      const targetX = pFrom.x + (pTo.x - pFrom.x) * stopRatio;
      const targetZ = pFrom.z + (pTo.z - pFrom.z) * stopRatio;
      const dist = Math.hypot(pTo.x - pFrom.x, pTo.z - pFrom.z);
      const slideMs = Math.min(1050, (440 + dist * 90) * factor);

      const tStart = performance.now();
      await new Promise(resolve => {
        function slideFrame(now) {
          const t = Math.min(1, (now - tStart) / slideMs);
          const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
          attMesh.position.x = pFrom.x + (targetX - pFrom.x) * ease;
          attMesh.position.z = pFrom.z + (targetZ - pFrom.z) * ease;
          attMesh.position.y = 0.06 + Math.sin(t * Math.PI) * 0.18;
          if (t < 1) requestAnimationFrame(slideFrame);
          else resolve();
        }
        requestAnimationFrame(slideFrame);
      });
    }

    // 3. Starcie: zrzucenie kamiennego płaszcza z wrogiej figury + roztrzaskanie przegranego posągu w odłamki!
    if (evObj.defUnit) {
      const enemyMesh = evObj.attUnit.side !== mySide ? attMesh : defMesh;
      if (enemyMesh && enemyMesh.userData?.revealTrueSculpture) {
        enemyMesh.userData.revealTrueSculpture();
      }

      showClashBannerOverlay(evObj.attUnit, evObj.defUnit, evObj.shortResult);
      await sleep(550 * factor);

      // Roztrzaskaj przegraną figurę w kamienne odłamki!
      if (evObj.outcome === 'attacker' || evObj.outcome === 'flag') {
        if (defMesh) defMesh.visible = false;
        spawnStoneShatterFX(pTo.x, pTo.z, evObj.defUnit.side);
      } else if (evObj.outcome === 'defender') {
        if (attMesh) attMesh.visible = false;
        spawnStoneShatterFX(pTo.x, pTo.z, evObj.attUnit.side);
      } else if (evObj.outcome === 'both_die') {
        if (attMesh) attMesh.visible = false;
        if (defMesh) defMesh.visible = false;
        spawnStoneShatterFX(pTo.x, pTo.z, evObj.attUnit.side);
        spawnStoneShatterFX(pTo.x, pTo.z, evObj.defUnit.side);
      }

      await sleep(850 * factor);
      hideClashBannerOverlay();
    }
  }

  // --- GENERATOR FORMACJI ---
  function buildFormationForMap(mapCfg, preset = 'corner') {
    const counts = ARMY_COUNTS[mapCfg.armySize];
    const pool = [];
    for (const rk of ROSTER_ORDER) {
      for (let i = 0; i < (counts[rk] || 0); i++) pool.push(rk);
    }

    const R = mapCfg.setupRows;
    const C = mapCfg.size;
    const grid = Array.from({ length: R }, () => Array(C).fill(null));
    const take = (rk) => {
      const idx = pool.indexOf(rk);
      return idx !== -1 ? pool.splice(idx, 1)[0] : null;
    };

    const mirror = Math.random() < 0.5;
    const col = (c) => mirror ? (C - 1 - c) : c;
    const back = R - 1;

    if (preset === 'corner') {
      grid[back][col(0)] = take('F');
      grid[back][col(1)] = take('B');
      grid[back - 1][col(0)] = take('B');
      if (counts.B >= 4) grid[back - 1][col(1)] = take('B');
      grid[back][col(Math.min(C - 1, 3))] = take('3');
      grid[back][col(Math.min(C - 1, 5))] = take('3');
      grid[1][col(2)] = take('10');
      grid[1][col(C - 3)] = take('9');
      grid[2 % R][col(C - 3)] = take('1');
    } else if (preset === 'decoy') {
      grid[back][col(C - 1)] = take('4');
      grid[back][col(C - 2)] = take('B');
      grid[back - 1][col(C - 1)] = take('B');
      const fCol = Math.min(C - 3, 2);
      grid[back][col(fCol)] = take('F');
      grid[back][col(fCol - 1)] = take('B');
      if (pool.includes('B')) grid[back][col(fCol + 1)] = take('B');
      grid[1][col(Math.floor(C / 2))] = take('10');
      grid[back][col(Math.floor(C / 2))] = take('1');
      grid[1][col(C - 2)] = take('9');
    } else {
      const mid = Math.floor(C / 2);
      grid[back][col(mid)] = take('F');
      grid[back][col(mid - 1)] = take('B');
      grid[back][col(mid + 1)] = take('B');
      if (pool.includes('B')) grid[back - 1][col(mid)] = take('B');
      grid[0][col(1)] = take('10');
      grid[0][col(C - 2)] = take('9');
      grid[1][col(C - 2)] = take('1');
    }

    pool.sort(() => Math.random() - 0.5);
    for (let c = 0; c < C; c++) {
      if (!grid[0][c] && pool.includes('2') && Math.random() < 0.45) grid[0][c] = take('2');
    }
    for (let r = 0; r < R; r++) {
      for (let c = 0; c < C; c++) {
        if (!grid[r][c]) grid[r][c] = pool.pop();
      }
    }
    return grid;
  }

  function placeArmyOnBoard(board, mapCfg, side, preset) {
    const N = mapCfg.size;
    const R = mapCfg.setupRows;
    for (let localR = 0; localR < R; localR++) {
      const br = side === 'blue' ? (N - R + localR) : (R - 1 - localR);
      for (let c = 0; c < N; c++) board[br][c] = null;
    }

    const rows = buildFormationForMap(mapCfg, preset);
    let uid = side === 'blue' ? 1000 : 2000;
    for (let localR = 0; localR < R; localR++) {
      for (let c = 0; c < N; c++) {
        const boardR = side === 'blue' ? (N - R + localR) : (R - 1 - localR);
        const boardC = side === 'blue' ? c : (N - 1 - c);
        board[boardR][boardC] = {
          id: uid++,
          side,
          rank: rows[localR][c],
          revealed: false,
          moved: false
        };
      }
    }
  }

  function createInitialGameState(mapId, blueName, redName, isBotGame, diff) {
    const cfg = MAPS[mapId] || MAPS.classic;
    const board = Array.from({ length: cfg.size }, () => Array(cfg.size).fill(null));
    placeArmyOnBoard(board, cfg, 'blue', 'corner');
    const presets = ['corner', 'decoy', 'blitz'];
    placeArmyOnBoard(board, cfg, 'red', presets[Math.floor(Math.random() * presets.length)]);

    return {
      mapId: cfg.id,
      phase: 'setup',
      turn: 'blue',
      turnCount: 1,
      moveSeq: 0,
      lastEvent: null,
      botDiff: diff || 2,
      names: { blue: blueName, red: redName },
      ready: { blue: false, red: !!isBotGame },
      board,
      lastMove: null,
      lastClashText: `Plansza: ${cfg.name}. Rozstaw swoje ${cfg.armySize} figurek i rozpocznij bitwę!`,
      logs: [`Teatr działań: ${cfg.name} (${cfg.armySize} figurek na stronę).`],
      winner: null,
      winReason: ''
    };
  }

  // --- START GRY ---
  window.startLocalBotMatch = function () {
    if (botTimer) clearTimeout(botTimer);
    matchMode = 'bot';
    isHost = true;
    mySide = 'blue';
    scoreRecorded = false;
    selectedCell = null;
    lastAnimatedSeq = 0;
    builtBoardKey = '';

    botDiff = parseInt(document.getElementById('bot-diff').value, 10) || 2;
    selectedMapId = document.getElementById('bot-map').value || 'classic';

    const chosenSkin = document.getElementById('menu-skin-select')?.value || 'fantasy';
    window.StrategoModels.setThemeId(chosenSkin);
    const gs = document.getElementById('game-skin-select');
    if (gs) gs.value = chosenSkin;

    G = createInitialGameState(selectedMapId, myNick || 'Ty', 'Armia Czerwona (Bot)', true, botDiff);
    switchView('view-game');
    rebuildBoard3DIfNeeded();
    syncAllUnits3D();
    syncHighlights3D();
    renderHudPanels();
  };

  window.createOnlineRoom = async function () {
    if (!currentUser) return alert('Zaloguj się w Andrew-hub, aby utworzyć pokój Online.');
    myNick = (document.getElementById('online-nick').value || myNick).trim().slice(0, 22) || 'Niebieski';
    selectedMapId = document.getElementById('online-map').value || 'classic';
    const code = Math.random().toString(36).substring(2, 7).toUpperCase();

    const { data, error } = await dbClient
      .from('card_rooms')
      .insert([{
        game_type: 'stratego',
        room_code: code,
        host_id: currentUser.id,
        status: 'waiting',
        max_players: 2,
        players: [{ side: 'blue', userId: currentUser.id, name: myNick, mapId: selectedMapId }],
        state: { mapId: selectedMapId }
      }])
      .select()
      .single();

    if (error) return alert('Błąd tworzenia pokoju: ' + error.message);

    matchMode = 'online';
    isHost = true;
    mySide = 'blue';
    roomRow = data;
    document.getElementById('wait-code').textContent = code;
    document.getElementById('wait-info').textContent =
      `Mapa: ${MAPS[selectedMapId].name} • Niebiescy: ${myNick} • Czekanie na Czerwonych...`;
    switchView('view-waiting');
    subscribeRoom(data.id);
  };

  window.joinOnlineRoom = async function () {
    if (!currentUser) return alert('Zaloguj się w Andrew-hub, aby dołączyć do pokoju.');
    const code = document.getElementById('join-code').value.trim().toUpperCase();
    if (!code) return alert('Podaj 5-znakowy kod pokoju.');
    myNick = (document.getElementById('online-nick').value || myNick).trim().slice(0, 22) || 'Czerwony';

    const { data: room, error } = await dbClient
      .from('card_rooms')
      .select('*')
      .eq('room_code', code)
      .eq('game_type', 'stratego')
      .single();

    if (error || !room) return alert('Nie znaleziono pokoju Stratego o tym kodzie.');

    let pls = Array.isArray(room.players) ? [...room.players] : [];
    const me = pls.find(p => p.userId === currentUser.id);
    const chosenMap = room.state?.mapId || pls[0]?.mapId || 'classic';

    if (me) {
      mySide = me.side;
      roomRow = room;
    } else {
      if (pls.length >= 2) return alert('Ten pokój jest już pełny.');
      mySide = 'red';
      pls.push({ side: 'red', userId: currentUser.id, name: myNick });
      const initState = createInitialGameState(chosenMap, pls[0].name, myNick, false, 2);

      const { data: updated, error: uErr } = await dbClient
        .from('card_rooms')
        .update({ players: pls, status: 'playing', state: initState, updated_at: new Date().toISOString() })
        .eq('id', room.id)
        .select()
        .single();

      if (uErr) return alert('Błąd dołączania: ' + uErr.message);
      roomRow = updated;
    }

    matchMode = 'online';
    isHost = (roomRow.host_id === currentUser.id);
    scoreRecorded = false;
    selectedCell = null;
    builtBoardKey = '';
    subscribeRoom(room.id);

    if (roomRow.status !== 'waiting' && roomRow.state?.board) {
      G = roomRow.state;
      lastAnimatedSeq = G.moveSeq || 0;
      switchView('view-game');
      rebuildBoard3DIfNeeded();
      syncAllUnits3D();
      syncHighlights3D();
      renderHudPanels();
    } else {
      switchView('view-waiting');
    }
  };

  function subscribeRoom(id) {
    if (roomChannel) dbClient.removeChannel(roomChannel);
    roomChannel = dbClient.channel('stratego3d-room-' + id)
      .on('postgres_changes', {
        event: 'UPDATE', schema: 'public', table: 'card_rooms', filter: `id=eq.${id}`
      }, async (payload) => {
        roomRow = payload.new;
        if (roomRow.status !== 'waiting' && roomRow.state?.board) {
          const incoming = roomRow.state;
          const shouldAnim = incoming.lastEvent && incoming.moveSeq > lastAnimatedSeq && incoming.lastEvent.attUnit.side !== mySide;
          lastAnimatedSeq = incoming.moveSeq || 0;

          if (shouldAnim && G) {
            isAnimatingAction = true;
            await animateStep3D(incoming.lastEvent);
            isAnimatingAction = false;
          }
          G = incoming;
          switchView('view-game');
          rebuildBoard3DIfNeeded();
          syncAllUnits3D();
          syncHighlights3D();
          renderHudPanels();
          checkEndAndRecordScore();
        }
      })
      .subscribe();
  }

  async function pushState() {
    if (matchMode === 'online' && roomRow) {
      await dbClient.from('card_rooms').update({
        state: G,
        status: G.phase === 'finished' ? 'finished' : 'playing',
        updated_at: new Date().toISOString()
      }).eq('id', roomRow.id);
    } else {
      rebuildBoard3DIfNeeded();
      syncAllUnits3D();
      syncHighlights3D();
      renderHudPanels();
      checkEndAndRecordScore();
      scheduleBotIfNeeded();
    }
  }

  window.leaveToMenu = function () {
    if (botTimer) { clearTimeout(botTimer); botTimer = null; }
    if (roomChannel) { dbClient.removeChannel(roomChannel); roomChannel = null; }
    hideClashBannerOverlay();
    roomRow = null;
    G = null;
    selectedCell = null;
    isAnimatingAction = false;
    switchView('view-menu');
  };

  function switchView(id) {
    document.querySelectorAll('.view-section').forEach(v => v.classList.remove('active-view'));
    document.getElementById(id).classList.add('active-view');
    document.getElementById('btn-leave').style.display = id === 'view-menu' ? 'none' : 'inline-block';
  }
  window.switchView = switchView;

  function isMySetupRow(r) {
    const cfg = currentMapCfg();
    return mySide === 'blue' ? (r >= cfg.size - cfg.setupRows) : (r < cfg.setupRows);
  }

  window.applyPresetFormation = async function (preset) {
    if (!G || G.phase !== 'setup' || G.ready[mySide] || isAnimatingAction) return;
    if (matchMode === 'online' && roomRow) {
      const { data: fresh } = await dbClient.from('card_rooms').select('state').eq('id', roomRow.id).single();
      if (fresh?.state?.board) G = fresh.state;
    }
    placeArmyOnBoard(G.board, currentMapCfg(), mySide, preset);
    selectedCell = null;
    syncAllUnits3D();
    syncHighlights3D();
    if (matchMode === 'online') await pushState();
  };

  window.confirmArmySetup = async function () {
    if (!G || G.phase !== 'setup' || G.ready[mySide]) return;
    selectedCell = null;
    const cfg = currentMapCfg();

    if (matchMode === 'online' && roomRow) {
      const { data: fresh } = await dbClient.from('card_rooms').select('state').eq('id', roomRow.id).single();
      if (fresh?.state?.board) {
        for (let r = 0; r < cfg.size; r++) {
          if (!isMySetupRow(r)) G.board[r] = fresh.state.board[r];
        }
        G.ready = fresh.state.ready || { blue: false, red: false };
      }
    }

    G.ready[mySide] = true;
    if (G.ready.blue && G.ready.red) {
      G.phase = 'playing';
      G.turn = 'blue';
      G.lastClashText = '🎺 Obie armie zajęły pozycje! Niebiescy wykonują pierwszy ruch.';
      addLog('Bitwa rozpoczęta! Pierwszy ruch należy do Niebieskich.');
    } else {
      G.lastClashText = 'Twoja armia stoi na pozycjach. Czekanie na drugiego dowódcę...';
    }
    await pushState();
  };

  // --- LOGIKA RUCHU I WALKI ---
  function getLegalTargets(board, r, c, side) {
    const cfg = currentMapCfg();
    const N = cfg.size;
    const unit = board[r]?.[c];
    if (!unit || unit.side !== side || !UNIT_DEFS[unit.rank].movable) return [];

    const targets = [];
    const dirs = [[-1,0],[1,0],[0,-1],[0,1]];

    if (unit.rank === '2') {
      for (const [dr, dc] of dirs) {
        let nr = r + dr, nc = c + dc;
        while (nr >= 0 && nr < N && nc >= 0 && nc < N && !isBlockedTerrain(cfg, nr, nc)) {
          const occ = board[nr][nc];
          if (!occ) targets.push({ r: nr, c: nc, attack: false });
          else {
            if (occ.side !== side) targets.push({ r: nr, c: nc, attack: true });
            break;
          }
          nr += dr; nc += dc;
        }
      }
    } else {
      for (const [dr, dc] of dirs) {
        const nr = r + dr, nc = c + dc;
        if (nr < 0 || nr >= N || nc < 0 || nc >= N || isBlockedTerrain(cfg, nr, nc)) continue;
        const occ = board[nr][nc];
        if (!occ) targets.push({ r: nr, c: nc, attack: false });
        else if (occ.side !== side) targets.push({ r: nr, c: nc, attack: true });
      }
    }
    return targets;
  }

  function hasAnyLegalMove(board, side) {
    const N = currentMapCfg().size;
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        if (board[r][c]?.side === side && getLegalTargets(board, r, c, side).length > 0) return true;
      }
    }
    return false;
  }

  function resolveCombatOutcome(attRank, defRank) {
    if (defRank === 'F') return 'flag';
    if (defRank === 'B') return attRank === '3' ? 'attacker' : 'defender';
    if (attRank === '1' && defRank === '10') return 'attacker';
    const aNum = UNIT_DEFS[attRank].num;
    const dNum = UNIT_DEFS[defRank].num;
    if (aNum > dNum) return 'attacker';
    if (aNum < dNum) return 'defender';
    return 'both_die';
  }

  async function executeMoveWithAnimation(fromR, fromC, toR, toC) {
    if (isAnimatingAction || !G) return;
    const att = G.board[fromR][fromC];
    if (!att) return;
    const def = G.board[toR][toC];
    const dist = Math.abs(toR - fromR) + Math.abs(toC - fromC);

    selectedCell = null;
    syncHighlights3D();

    let outcome = null;
    let shortResult = '';
    if (def) {
      outcome = resolveCombatOutcome(att.rank, def.rank);
      const aTitle = themedUnitTitle(att.rank);
      const dTitle = themedUnitTitle(def.rank);
      if (outcome === 'flag') shortResult = `🚩 ZDOBYTO SZTANDAR WROGA!`;
      else if (outcome === 'attacker') {
        shortResult = (att.rank === '1' && def.rank === '10')
          ? `🕵️ Zasadzka! ${aTitle} eliminuje ${dTitle}!`
          : (def.rank === 'B' ? `🧨 ${aTitle} rozbroił ładunek!` : `Zwycięża ${aTitle} [${att.rank}]!`);
      } else if (outcome === 'defender') {
        shortResult = def.rank === 'B'
          ? `💥 Eksplozja! ${aTitle} roztrzaskany!`
          : `Atak odparty — zwycięża ${dTitle} [${def.rank}]!`;
      } else {
        shortResult = `⚖️ Równe rangi [${att.rank}] — oba posągi roztrzaskane!`;
      }
    }

    const evObj = {
      from: { r: fromR, c: fromC },
      to: { r: toR, c: toC },
      attUnit: JSON.parse(JSON.stringify(att)),
      defUnit: def ? JSON.parse(JSON.stringify(def)) : null,
      outcome,
      shortResult
    };

    isAnimatingAction = true;
    await animateStep3D(evObj);
    isAnimatingAction = false;

    att.moved = true;
    if (dist > 1) att.revealed = true;

    G.board[fromR][fromC] = null;
    G.lastMove = { from: { r: fromR, c: fromC }, to: { r: toR, c: toC } };
    G.moveSeq = (G.moveSeq || 0) + 1;
    lastAnimatedSeq = G.moveSeq;
    G.lastEvent = evObj;

    const sideLabel = att.side === 'blue' ? 'Niebieski' : 'Czerwony';
    const enemySide = att.side === 'blue' ? 'red' : 'blue';

    if (!def) {
      G.board[toR][toC] = att;
      G.lastClashText = dist > 1
        ? `🏹 ${sideLabel} ${themedUnitTitle('2')} [2] przemknął o ${dist} pola.`
        : `${sideLabel} oddział zajął nowe pole.`;
    } else {
      const aTitle = themedUnitTitle(att.rank), dTitle = themedUnitTitle(def.rank);
      if (outcome === 'flag') {
        G.board[toR][toC] = att;
        G.phase = 'finished';
        G.winner = att.side;
        G.winReason = 'Zdobyto Flagę przeciwnika!';
        const msg = `🚩 ${sideLabel} ${aTitle} [${att.rank}] zdobywa SZTANDAR wroga!`;
        G.lastClashText = msg;
        addLog(msg);
        await pushState();
        return;
      }
      if (outcome === 'attacker') {
        att.revealed = true;
        G.board[toR][toC] = att;
        const msg = `⚔️ ${aTitle} [${att.rank}] rozbija: ${dTitle} [${def.rank}]!`;
        G.lastClashText = msg;
        addLog(msg);
      } else if (outcome === 'defender') {
        def.revealed = true;
        G.board[toR][toC] = def;
        const msg = def.rank === 'B'
          ? `💥 ${aTitle} [${att.rank}] zniszczony na ładunku wybuchowym!`
          : `🛡️ ${dTitle} [${def.rank}] niszczy atakującego (${aTitle} [${att.rank}]).`;
        G.lastClashText = msg;
        addLog(msg);
      } else {
        G.board[toR][toC] = null;
        const msg = `⚖️ Obustronne zniszczenie na randze [${att.rank}] (${aTitle}).`;
        G.lastClashText = msg;
        addLog(msg);
      }
    }

    if (!hasAnyLegalMove(G.board, enemySide)) {
      G.phase = 'finished';
      G.winner = att.side;
      G.winReason = 'Przeciwnik nie posiada już zdolnych do ruchu jednostek!';
      addLog(`🏆 Koniec bitwy! ${G.winReason}`);
    } else {
      G.turn = enemySide;
      G.turnCount++;
    }

    await pushState();
  }

  function addLog(txt) {
    G.logs.unshift(`[T${G.turnCount}] ${txt}`);
    G.logs = G.logs.slice(0, 40);
  }

  async function onCellClick(r, c) {
    const cfg = currentMapCfg();
    if (!G || isBlockedTerrain(cfg, r, c)) return;

    if (G.phase === 'setup') {
      if (G.ready[mySide] || !isMySetupRow(r)) return;
      if (!selectedCell) {
        selectedCell = { r, c };
      } else if (selectedCell.r === r && selectedCell.c === c) {
        selectedCell = null;
      } else {
        const tmp = G.board[selectedCell.r][selectedCell.c];
        G.board[selectedCell.r][selectedCell.c] = G.board[r][c];
        G.board[r][c] = tmp;
        selectedCell = null;
        syncAllUnits3D();
      }
      syncHighlights3D();
      return;
    }

    if (G.phase !== 'playing' || G.turn !== mySide) return;

    if (selectedCell) {
      const legal = getLegalTargets(G.board, selectedCell.r, selectedCell.c, mySide);
      const hit = legal.find(t => t.r === r && t.c === c);
      if (hit) {
        await executeMoveWithAnimation(selectedCell.r, selectedCell.c, r, c);
        return;
      }
    }

    const clicked = G.board[r][c];
    if (clicked && clicked.side === mySide && UNIT_DEFS[clicked.rank].movable) {
      selectedCell = (selectedCell && selectedCell.r === r && selectedCell.c === c) ? null : { r, c };
    } else {
      selectedCell = null;
    }
    syncHighlights3D();
  }

  // --- AI BOTA ---
  function scheduleBotIfNeeded() {
    if (botTimer) { clearTimeout(botTimer); botTimer = null; }
    if (matchMode !== 'bot' || !G || G.phase !== 'playing' || G.turn !== 'red' || isAnimatingAction) return;
    botTimer = setTimeout(runBotMove, Math.round(620 * speedDurationFactor()));
  }
  window.scheduleBotIfNeeded = scheduleBotIfNeeded;

  function runBotMove() {
    if (!G || G.phase !== 'playing' || G.turn !== 'red' || isAnimatingAction) return;
    const cfg = currentMapCfg();
    const N = cfg.size;

    const allMoves = [];
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        const u = G.board[r][c];
        if (!u || u.side !== 'red' || !UNIT_DEFS[u.rank].movable) continue;
        for (const t of getLegalTargets(G.board, r, c, 'red')) {
          allMoves.push({ fromR: r, fromC: c, toR: t.r, toC: t.c, attack: t.attack, unit: u });
        }
      }
    }
    if (!allMoves.length) return;

    for (const m of allMoves) {
      let sc = (m.toR - m.fromR) * 14 + Math.random() * (G.botDiff === 1 ? 45 : 15);
      const uRank = m.unit.rank;
      const uNum = UNIT_DEFS[uRank].num;

      if (!m.attack) {
        if (uRank === '2') sc += 10;
        if (uRank === '3' && G.turnCount < 22) sc -= 12;
        sc += m.toR * 2.5;
      } else {
        const target = G.board[m.toR][m.toC];
        if (target.revealed && G.botDiff >= 2) {
          const out = resolveCombatOutcome(uRank, target.rank);
          if (out === 'attacker') sc += 250 + UNIT_DEFS[target.rank].num * 18;
          else if (out === 'both_die') sc += (uNum <= 6 ? 45 : -40);
          else sc -= 360;
        } else {
          const suspicious = !target.moved && m.toR >= N - 2;
          if (suspicious && G.botDiff >= 2) {
            if (uRank === '3') sc += 190;
            else if (uRank === '2') sc += 55;
            else if (uNum >= 8) sc -= 145;
            else sc += 25;
          } else {
            if (['2', '4', '5'].includes(uRank)) sc += 70;
            else if (uRank === '1') sc -= 95;
            else if (uRank === '3') sc += 14;
            else sc += 50;
          }
        }
      }
      m.score = sc;
    }

    allMoves.sort((a, b) => b.score - a.score);
    const pick = allMoves[0];
    executeMoveWithAnimation(pick.fromR, pick.fromC, pick.toR, pick.toC);
  }

  window.requestRematch = async function () {
    if (!G || (matchMode === 'online' && !isHost)) return;
    scoreRecorded = false;
    selectedCell = null;
    builtBoardKey = '';
    G = createInitialGameState(G.mapId || 'classic', G.names.blue, G.names.red, matchMode === 'bot', G.botDiff);
    await pushState();
  };

  function checkEndAndRecordScore() {
    if (!G || G.phase !== 'finished' || scoreRecorded) return;
    scoreRecorded = true;
    if (window.parent && typeof window.parent.saveGameScore === 'function') {
      const won = G.winner === mySide;
      const N = currentMapCfg().size;
      let survivors = 0;
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
        if (G.board[r][c]?.side === mySide) survivors++;
      }
      const pts = won ? (150 + survivors * 5) : Math.max(15, survivors * 2);
      window.parent.saveGameScore('stratego', matchMode, won ? 'win' : 'loss', pts, {
        map: G.mapId,
        turns: G.turnCount,
        survivors,
        reason: G.winReason
      });
    }
  }

  function renderHudPanels() {
    if (!G) return;
    const cfg = currentMapCfg();
    const counts = ARMY_COUNTS[cfg.armySize];
    const enemySide = mySide === 'blue' ? 'red' : 'blue';

    document.getElementById('lbl-my-army').textContent = mySide === 'blue'
      ? `🛡️ Niebiescy (${G.names.blue})`
      : `⚔️ Czerwoni (${G.names.red})`;

    const setupPanel = document.getElementById('zone-setup');
    const rematchBtn = document.getElementById('btn-rematch');

    if (G.phase === 'setup') {
      setupPanel.style.display = 'block';
      rematchBtn.style.display = 'none';
      const amReady = G.ready[mySide];
      document.getElementById('lbl-turn-title').textContent = amReady
        ? '⏳ Czekanie na przeciwnika...'
        : `📐 Rozstawianie figurek (${cfg.name})`;
      document.getElementById('lbl-turn-sub').textContent = amReady
        ? 'Twoje figurki stoją na szachownicy.'
        : `Kliknij dwie swoje figurki w ${cfg.setupRows} dolnych rzędach, aby zamienić je miejscami.`;
      document.getElementById('btn-ready').disabled = amReady;
      document.getElementById('btn-ready').textContent = amReady
        ? '✓ Oczekiwanie na rywala...'
        : '⚔️ Rozpocznij bitwę!';
    } else if (G.phase === 'playing') {
      setupPanel.style.display = 'none';
      rematchBtn.style.display = 'none';
      const myTurn = G.turn === mySide;
      document.getElementById('lbl-turn-title').innerHTML = myTurn
        ? `<span style="color:var(--ok);">👉 Twój ruch (Tura #${G.turnCount})</span>`
        : `<span style="color:var(--gold);">⏳ Ruch wroga: ${esc(G.names[G.turn])}</span>`;
      document.getElementById('lbl-turn-sub').textContent = myTurn
        ? 'Kliknij swoją figurkę, a potem zielony punkt na szachownicy lub czerwony cel ataku.'
        : 'Obserwuj ruch posągów przeciwnika na planszy...';
    } else {
      setupPanel.style.display = 'none';
      rematchBtn.style.display = (matchMode === 'bot' || isHost) ? 'inline-block' : 'none';
      const won = G.winner === mySide;
      document.getElementById('lbl-turn-title').innerHTML = won
        ? `<span style="color:var(--gold);">🏆 ZWYCIĘSTWO!</span>`
        : `<span style="color:var(--warn);">❌ PORAŻKA</span>`;
      document.getElementById('lbl-turn-sub').textContent = G.winReason;
    }

    document.getElementById('clash-text').textContent = G.lastClashText || '';

    const enemyCounts = Object.fromEntries(ROSTER_ORDER.map(rk => [rk, 0]));
    let enemySum = 0;
    for (let r = 0; r < cfg.size; r++) {
      for (let c = 0; c < cfg.size; c++) {
        const u = G.board[r][c];
        if (u && u.side === enemySide) {
          enemyCounts[u.rank]++;
          enemySum++;
        }
      }
    }
    document.getElementById('intel-total').textContent = `${enemySum} / ${cfg.armySize} na stole`;
    document.getElementById('intel-grid').innerHTML = ROSTER_ORDER.map(rk => {
      const d = UNIT_DEFS[rk];
      const rem = enemyCounts[rk];
      const maxC = counts[rk] || 0;
      const customName = themedUnitTitle(rk);
      return `
        <div class="roster-chip ${rem === 0 ? 'wiped' : ''}" title="${esc(customName)}">
          <span>${d.icon} <strong>${rk}</strong> ${esc(customName.split(' ')[0])}</span>
          <strong>${rem}/${maxC}</strong>
        </div>`;
    }).join('');

    document.getElementById('battle-log').innerHTML = G.logs
      .map(l => `<div class="log-row">${esc(l)}</div>`)
      .join('');
  }

  window.render = function () {
    rebuildBoard3DIfNeeded();
    syncAllUnits3D();
    syncHighlights3D();
    renderHudPanels();
  };

  (async function initAuth() {
    const savedSkin = localStorage.getItem('stratego_skin_theme') || 'fantasy';
    const s1 = document.getElementById('menu-skin-select');
    const s2 = document.getElementById('game-skin-select');
    if (s1) s1.value = savedSkin;
    if (s2) s2.value = savedSkin;

    const { data: { session } } = await dbClient.auth.getSession();
    if (session && session.user) {
      currentUser = session.user;
      const pNick = window.parent?.currentPlayerNick;
      const fallback = (currentUser.email || 'Dowodca').split('@')[0];
      myNick = (pNick && pNick !== 'Gracz') ? String(pNick).trim().slice(0, 22) : (fallback.charAt(0).toUpperCase() + fallback.slice(1));
      document.getElementById('online-nick').value = myNick;
      document.getElementById('auth-status').textContent = `Dowódca: ${myNick} • Stół Planszowy, 4 Epoki Figurek, 5 Map`;
    } else {
      document.getElementById('online-nick').value = 'Dowódca';
      document.getElementById('auth-status').textContent = 'Tryb lokalny • Zaloguj się w Hubie, aby grać Online';
    }
  })();

  window.__hubBridge = {
    read: function () {
      if (!G || matchMode !== 'bot') return null;
      const cfg = MAPS[G.mapId] || MAPS.classic;
      return {
        finished: G.phase === 'finished',
        active: G.phase !== 'finished' && (G.turnCount > 1 || G.phase === 'playing'),
        summary: `${cfg.name.split(' ')[0]} • Tura #${G.turnCount}`,
        payload: { G }
      };
    },
    restore: function (_, data) {
      if (!data || !data.G) return false;
      if (botTimer) clearTimeout(botTimer);
      matchMode = 'bot';
      isHost = true;
      mySide = 'blue';
      selectedCell = null;
      builtBoardKey = '';
      G = JSON.parse(JSON.stringify(data.G));
      selectedMapId = G.mapId || 'classic';
      switchView('view-game');
      rebuildBoard3DIfNeeded();
      syncAllUnits3D();
      syncHighlights3D();
      renderHudPanels();
      scheduleBotIfNeeded();
      return true;
    }
  };
})();
