// Silnik Stratego 3D (Three.js): 5 Map Taktycznych, Płynne Animacje Ruchów i Starć, AI Bota + Online Supabase
(function () {
  const SUPABASE_URL = 'https://wtgibsqcxwkylhsfidgy.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_Xa3OHOsKSa0_ZTJiHRY45A_fpUfBgpp';
  const dbClient = (window.parent && window.parent.dbClient) || window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

  // Definicje jednostek i liczebność zależna od rozmiaru mapy (standard 40, mała 24, duża 48)
  const UNIT_DEFS = {
    '10': { rank: '10', num: 10, name: 'Marszałek', short: 'MAR', icon: '👑', movable: true },
    '9':  { rank: '9',  num: 9,  name: 'Generał',   short: 'GEN', icon: '⭐', movable: true },
    '8':  { rank: '8',  num: 8,  name: 'Pułkownik', short: 'PŁK', icon: '🎖️', movable: true },
    '7':  { rank: '7',  num: 7,  name: 'Major',     short: 'MJR', icon: '⚔️', movable: true },
    '6':  { rank: '6',  num: 6,  name: 'Kapitan',   short: 'KPT', icon: '🛡️', movable: true },
    '5':  { rank: '5',  num: 5,  name: 'Porucznik', short: 'POR', icon: '🗡️', movable: true },
    '4':  { rank: '4',  num: 4,  name: 'Sierżant',  short: 'SIER',icon: '🪖', movable: true },
    '3':  { rank: '3',  num: 3,  name: 'Saper',     short: 'SAP', icon: '🧨', movable: true },
    '2':  { rank: '2',  num: 2,  name: 'Zwiadowca', short: 'ZWD', icon: '🔭', movable: true },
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

  // 5 MAP TAKTYCZNYCH (teren: 0 = trawa, 1 = woda/jezioro [blokada], 2 = skały/góry [blokada], 3 = kamienny most [przejście!])
  const MAPS = {
    classic: {
      id: 'classic', name: 'Klasyczne Jeziora (10×10)', size: 10, setupRows: 4, armySize: 40,
      desc: 'Tradycyjna plansza turniejowa z 2 jeziorami i 3 przesmykami.',
      terrainFn: (r, c) => ((r === 4 || r === 5) && (c === 2 || c === 3 || c === 6 || c === 7)) ? 1 : 0
    },
    river: {
      id: 'river', name: 'Dolina Rzeczna — 3 Mosty (10×10)', size: 10, setupRows: 4, armySize: 40,
      desc: 'Szeroka rzeka dzieli armie. Przeprawa możliwa wyłącznie przez 3 kamienne mosty!',
      terrainFn: (r, c) => {
        if (r === 4 || r === 5) {
          if (c === 1 || c === 4 || c === 5 || c === 8) return 3; // mosty
          return 1; // rzeka
        }
        return 0;
      }
    },
    pass: {
      id: 'pass', name: 'Górska Twierdza (10×10)', size: 10, setupRows: 4, armySize: 40,
      desc: 'Skalny masyw w centrum wymusza oskrzydlanie i walkę o wąski wąwóz środkowy.',
      terrainFn: (r, c) => {
        if ((r === 4 || r === 5) && (c === 3 || c === 4 || c === 6)) return 2; // skały
        if (r === 4 && c === 1) return 2;
        if (r === 5 && c === 8) return 2;
        return 0;
      }
    },
    skirmish: {
      id: 'skirmish', name: 'Szybka Potyczka (8×8 • 24 pionki)', size: 8, setupRows: 3, armySize: 24,
      desc: 'Zwarty front 8×8 z dwoma stawami — dynamiczna, krótka bitwa po 24 jednostki.',
      terrainFn: (r, c) => ((r === 3 || r === 4) && (c === 2 || c === 5)) ? 1 : 0
    },
    archipelago: {
      id: 'archipelago', name: 'Wielka Kampania — Archipelag (12×12 • 48 pionków)', size: 12, setupRows: 4, armySize: 48,
      desc: 'Rozległa mapa 12×12 z jeziorami, wyspą centralną, mostami i granią skalną.',
      terrainFn: (r, c) => {
        if ((r === 5 || r === 6) && (c === 2 || c === 3 || c === 8 || c === 9)) return 1;
        if ((r === 5 || r === 6) && (c === 4 || c === 7)) return 3; // mosty przy jeziorach
        if (r === 5 && c === 5) return 2;
        if (r === 6 && c === 6) return 2;
        return 0;
      }
    }
  };
  window.STRATEGO_MAPS = MAPS;

  // --- SCENA THREE.JS ---
  const stageEl = document.getElementById('stratego-3d-stage');
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x08101d);

  const camera = new THREE.PerspectiveCamera(40, 1, 0.5, 90);
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(560, 560);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  stageEl.insertBefore(renderer.domElement, stageEl.firstChild);

  const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x14281d, 0.85);
  scene.add(hemi);

  const dirLight = new THREE.DirectionalLight(0xfffbeb, 1.05);
  dirLight.position.set(-10, 18, 12);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.width = 1024;
  dirLight.shadow.mapSize.height = 1024;
  dirLight.shadow.camera.left = -10;
  dirLight.shadow.camera.right = 10;
  dirLight.shadow.camera.top = 10;
  dirLight.shadow.camera.bottom = -10;
  scene.add(dirLight);

  const boardGroup = new THREE.Group();
  const highlightsGroup = new THREE.Group();
  const unitsGroup = new THREE.Group();
  const fxGroup = new THREE.Group();
  scene.add(boardGroup, highlightsGroup, unitsGroup, fxGroup);

  const raycaster = new THREE.Raycaster();
  const pointerNDC = new THREE.Vector2();
  let tileMeshes = [];               // klikalne kafelki z userData { r, c }
  let unitMeshesById = new Map();    // unit.id -> THREE.Group

  let camViewMode = '3d';            // '3d' | 'top'
  let animSpeedSetting = 'normal';   // 'slow' | 'normal' | 'fast'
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

  function esc(s) {
    return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function currentMapCfg() {
    return MAPS[G?.mapId || selectedMapId] || MAPS.classic;
  }

  function isBlockedTerrain(mapCfg, r, c) {
    const t = mapCfg.terrainFn(r, c);
    return t === 1 || t === 2;
  }

  // Konwersja (r, c) planszy na współrzędne 3D (X, Z) z uwzględnieniem obrotu dla gracza Czerwonego!
  function boardToWorld(r, c) {
    const N = currentMapCfg().size;
    const half = (N - 1) / 2;
    const flip = (mySide === 'red');
    const vr = flip ? (N - 1 - r) : r;
    const vc = flip ? (N - 1 - c) : c;
    return { x: vc - half, z: vr - half };
  }

  function updateCameraPosition() {
    const N = currentMapCfg().size;
    const distScale = N / 10;
    if (camViewMode === 'top') {
      camera.position.set(0, 16.2 * distScale, 0.01);
      camera.lookAt(0, 0, 0);
    } else {
      camera.position.set(0, 12.2 * distScale, 10.6 * distScale);
      camera.lookAt(0, -0.2, 0.45 * distScale);
    }
  }

  window.toggleCameraAngle = function () {
    camViewMode = camViewMode === '3d' ? 'top' : '3d';
    const btn = document.getElementById('btn-cam-view');
    if (btn) btn.textContent = camViewMode === '3d' ? '🎥 Widok: 3D Sztabowy' : '🗺️ Widok: 2D z góry';
    updateCameraPosition();
  };

  window.setAnimSpeed = function (val) {
    animSpeedSetting = val;
  };

  function speedDurationFactor() {
    if (animSpeedSetting === 'slow') return 1.55;
    if (animSpeedSetting === 'fast') return 0.58;
    return 1.0;
  }

  // --- BUDOWA PLANSZY 3D DLA WYBRANEJ MAPY ---
  let builtBoardKey = '';
  function rebuildBoard3DIfNeeded() {
    const cfg = currentMapCfg();
    const key = `${cfg.id}_${mySide}`;
    if (builtBoardKey === key) return;
    builtBoardKey = key;

    while (boardGroup.children.length) boardGroup.remove(boardGroup.children[0]);
    tileMeshes = [];

    const N = cfg.size;
    updateCameraPosition();

    // Drewniano-stalowa rama stołu taktycznego
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6, metalness: 0.35 });
    const tableBase = new THREE.Mesh(new THREE.BoxGeometry(N + 0.6, 0.24, N + 0.6), frameMat);
    tableBase.position.y = -0.14;
    tableBase.receiveShadow = true;
    boardGroup.add(tableBase);

    const grassA = new THREE.MeshStandardMaterial({ color: 0x1d3f2b, roughness: 0.88 });
    const grassB = new THREE.MeshStandardMaterial({ color: 0x173322, roughness: 0.9 });
    const waterMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.22, metalness: 0.45 });

    const tileGeo = new THREE.BoxGeometry(0.96, 0.08, 0.96);

    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        const tType = cfg.terrainFn(r, c);
        const pos = boardToWorld(r, c);

        let mat = ((r + c) % 2 === 0) ? grassA : grassB;
        if (tType === 1 || tType === 3) mat = waterMat;

        const tile = new THREE.Mesh(tileGeo, mat);
        tile.position.set(pos.x, tType === 1 ? -0.03 : 0, pos.z);
        tile.receiveShadow = true;
        tile.userData = { r, c, terrain: tType };
        boardGroup.add(tile);
        tileMeshes.push(tile);

        if (tType === 2) {
          const rock = window.StrategoModels.createRockObstacle3D();
          rock.position.set(pos.x, 0.04, pos.z);
          boardGroup.add(rock);
        } else if (tType === 3) {
          const bridge = window.StrategoModels.createBridgeTile3D();
          bridge.position.set(pos.x, 0.01, pos.z);
          boardGroup.add(bridge);
        }
      }
    }
  }

  // Synchronizacja figurek 3D ze stanem logicznym G.board
  function syncAllUnits3D() {
    while (unitsGroup.children.length) unitsGroup.remove(unitsGroup.children[0]);
    unitMeshesById.clear();
    if (!G) return;

    const N = currentMapCfg().size;
    const revealAll = (G.phase === 'finished');

    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        const u = G.board[r][c];
        if (!u) continue;
        const pos = boardToWorld(r, c);
        const mesh = window.StrategoModels.createUnitPiece3D(u, UNIT_DEFS[u.rank], mySide, revealAll);
        mesh.position.set(pos.x, 0.04, pos.z);
        unitsGroup.add(mesh);
        unitMeshesById.set(u.id, mesh);
      }
    }
  }

  // Podświetlenia na planszy 3D (wybrany pionek, dozwolone pola ruchu, czerwone cele ataku, złoty ślad ostatniego ruchu!)
  function syncHighlights3D() {
    while (highlightsGroup.children.length) highlightsGroup.remove(highlightsGroup.children[0]);
    if (!G) return;
    const cfg = currentMapCfg();

    const addSquareRing = (r, c, colorHex, opacity = 0.75) => {
      const pos = boardToWorld(r, c);
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.36, 0.47, 4),
        new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity, side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.rotation.z = Math.PI / 4;
      ring.position.set(pos.x, 0.055, pos.z);
      highlightsGroup.add(ring);
    };

    // Strefa rozstawiania w fazie setup
    if (G.phase === 'setup' && !G.ready[mySide]) {
      for (let r = 0; r < cfg.size; r++) {
        if (!isMySetupRow(r)) continue;
        for (let c = 0; c < cfg.size; c++) {
          addSquareRing(r, c, 0x38bdf8, 0.22);
        }
      }
    }

    // Ostatni ruch na planszy + strzałka łącząca pole startowe z docelowym!
    if (G.lastMove) {
      addSquareRing(G.lastMove.from.r, G.lastMove.from.c, 0x38bdf8, 0.65);
      addSquareRing(G.lastMove.to.r, G.lastMove.to.c, 0xfbbf24, 0.9);

      const pA = boardToWorld(G.lastMove.from.r, G.lastMove.from.c);
      const pB = boardToWorld(G.lastMove.to.r, G.lastMove.to.c);
      const dx = pB.x - pA.x, dz = pB.z - pA.z;
      const len = Math.hypot(dx, dz);
      if (len > 0.1) {
        const lineMesh = new THREE.Mesh(
          new THREE.PlaneGeometry(0.11, len),
          new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.48, side: THREE.DoubleSide })
        );
        lineMesh.rotation.x = -Math.PI / 2;
        lineMesh.rotation.z = -Math.atan2(dx, dz);
        lineMesh.position.set((pA.x + pB.x) / 2, 0.05, (pA.z + pB.z) / 2);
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
            addSquareRing(t.r, t.c, 0xf43f5e, 0.95);
          } else {
            const dot = new THREE.Mesh(
              new THREE.CircleGeometry(0.17, 16),
              new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.85 })
            );
            dot.rotation.x = -Math.PI / 2;
            dot.position.set(pos.x, 0.06, pos.z);
            highlightsGroup.add(dot);
          }
        }
      }
    }
  }

  // Pętla renderująca WebGL
  function renderLoop() {
    renderer.render(scene, camera);
    requestAnimationFrame(renderLoop);
  }
  requestAnimationFrame(renderLoop);

  // Obsługa kliknięcia myszą / dotykiem w pole 3D (Raycasting)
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

  // --- WIDOWISKOWA ANIMACJA MARSZU I STARCIA (ŻEBY GRACZ DOKŁADNIE WIDZIAŁ RUCH WROGA!) ---
  function sleep(ms) {
    return new Promise(res => setTimeout(res, ms));
  }

  function showClashBannerOverlay(attUnit, defUnit, resultLabel) {
    const el = document.getElementById('clash-popup');
    if (!el) return;
    const aDef = UNIT_DEFS[attUnit.rank];
    const dDef = UNIT_DEFS[defUnit.rank];
    const aColor = attUnit.side === 'blue' ? '#60a5fa' : '#f87171';
    const dColor = defUnit.side === 'blue' ? '#60a5fa' : '#f87171';

    el.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:center;gap:14px;">
        <div style="text-align:center;">
          <div style="font-size:1.5rem;">${aDef.icon}</div>
          <strong style="color:${aColor};">${aDef.name} [${attUnit.rank}]</strong>
        </div>
        <div style="font-size:1.25rem;font-weight:900;color:#fbbf24;">⚔️ VS</div>
        <div style="text-align:center;">
          <div style="font-size:1.5rem;">${dDef.icon}</div>
          <strong style="color:${dColor};">${dDef.name} [${defUnit.rank}]</strong>
        </div>
      </div>
      <div style="margin-top:6px;font-size:0.84rem;color:#fde68a;font-weight:700;">${esc(resultLabel)}</div>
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

    // FAZA 1: Podświetlenie pionka, który rozpoczyna ruch (szczególnie ważne, gdy rusza się przeciwnik!)
    if (evObj.attUnit.side !== mySide && attMesh) {
      const beacon = new THREE.Mesh(
        new THREE.RingGeometry(0.42, 0.56, 24),
        new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide })
      );
      beacon.rotation.x = -Math.PI / 2;
      beacon.position.set(pFrom.x, 0.07, pFrom.z);
      fxGroup.add(beacon);

      const prepMs = 460 * factor;
      const t0 = performance.now();
      await new Promise(resolve => {
        function pulseFrame(now) {
          const k = Math.min(1, (now - t0) / prepMs);
          const sc = 1 + Math.sin(k * Math.PI * 2) * 0.18;
          beacon.scale.set(sc, sc, 1);
          attMesh.position.y = 0.04 + Math.sin(k * Math.PI) * 0.16;
          if (k < 1) requestAnimationFrame(pulseFrame);
          else resolve();
        }
        requestAnimationFrame(pulseFrame);
      });
      fxGroup.remove(beacon);
    }

    // FAZA 2: Płynny przemarsz figurki z pola startowego na docelowe (z zatrzymaniem tuż przed obrońcą w razie walki)
    if (attMesh) {
      const stopRatio = defMesh ? 0.72 : 1.0;
      const targetX = pFrom.x + (pTo.x - pFrom.x) * stopRatio;
      const targetZ = pFrom.z + (pTo.z - pFrom.z) * stopRatio;
      const dist = Math.hypot(pTo.x - pFrom.x, pTo.z - pFrom.z);
      const slideMs = Math.min(1050, (440 + dist * 95) * factor);

      const tStart = performance.now();
      await new Promise(resolve => {
        function slideFrame(now) {
          const t = Math.min(1, (now - tStart) / slideMs);
          const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
          attMesh.position.x = pFrom.x + (targetX - pFrom.x) * ease;
          attMesh.position.z = pFrom.z + (targetZ - pFrom.z) * ease;
          attMesh.position.y = 0.04 + Math.sin(t * Math.PI) * 0.22;
          if (t < 1) requestAnimationFrame(slideFrame);
          else resolve();
        }
        requestAnimationFrame(slideFrame);
      });
    }

    // FAZA 3: Jeśli to STARCIE — obróć ukrytą figurkę wroga o 180°, pokaż kartę pojedynku i animację zwycięzcy!
    if (evObj.defUnit) {
      const enemyMesh = evObj.attUnit.side !== mySide ? attMesh : defMesh;
      if (enemyMesh) {
        // Obrót wrogiego monolitu o 180°, odsłaniający jego przednią tarczę z rangą!
        const flipMs = 340 * factor;
        const tF = performance.now();
        await new Promise(resolve => {
          function flipFrame(now) {
            const t = Math.min(1, (now - tF) / flipMs);
            enemyMesh.rotation.y = t * Math.PI;
            if (t < 1) requestAnimationFrame(flipFrame);
            else resolve();
          }
          requestAnimationFrame(flipFrame);
        });
      }

      showClashBannerOverlay(evObj.attUnit, evObj.defUnit, evObj.shortResult);
      await sleep(1250 * factor);
      hideClashBannerOverlay();
    }
  }

  // --- GENERATOR FORMACJI DOPASOWANY DO DOWOLNEJ MAPY (8x8, 10x10, 12x12) ---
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
      if (idx !== -1) return pool.splice(idx, 1)[0];
      return null;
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
      // Fałszywy bunkier w rogu, prawdziwa Flaga bliżej środka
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
      // Szpica Szturmowa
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

    // Zadbaj, żeby na froncie (rząd 0) naprzeciw przejść i mostów stali Zwiadowcy/Oficerowie, a nie same Bomby
    for (let c = 0; c < C; c++) {
      if (!grid[0][c] && pool.includes('2') && Math.random() < 0.45) {
        grid[0][c] = take('2');
      }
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
    // Najpierw wyczyść strefę tej strony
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
      lastClashText: `Mapa: ${cfg.name}. Rozstaw swoje ${cfg.armySize} jednostek i rozpocznij bitwę!`,
      logs: [`Teatr działań: ${cfg.name} (${cfg.armySize} pionków na stronę).`],
      winner: null,
      winReason: ''
    };
  }

  // --- START Z BOTEM ORAZ ONLINE ---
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

    G = createInitialGameState(selectedMapId, myNick || 'Ty', 'Sztab Czerwonych (Bot)', true, botDiff);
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

  // --- FAZA ROZSTAWIANIA ---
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
      G.lastClashText = '🎺 Obie armie zajęły pozycje! Niebiescy wykonują pierwszy rozkaz.';
      addLog('Bitwa rozpoczęta! Pierwszy ruch należy do Niebieskich.');
    } else {
      G.lastClashText = 'Twoja armia jest gotowa. Oczekiwanie na zakończenie rozstawiania przez przeciwnika...';
    }
    await pushState();
  };

  // --- RUCHY I POJEDYNKI Z ANIMACJĄ 3D ---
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
          if (!occ) {
            targets.push({ r: nr, c: nc, attack: false });
          } else {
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
      const aDef = UNIT_DEFS[att.rank], dDef = UNIT_DEFS[def.rank];
      if (outcome === 'flag') shortResult = `🚩 ZDOBYTO FLAGĘ WROGA!`;
      else if (outcome === 'attacker') {
        shortResult = (att.rank === '1' && def.rank === '10')
          ? `🕵️ Szpieg eliminuje Marszałka!`
          : (def.rank === 'B' ? `🧨 Saper rozbroił Bombę!` : `Zwycięża ${aDef.name} (${att.rank})!`);
      } else if (outcome === 'defender') {
        shortResult = def.rank === 'B'
          ? `💥 Jednostka wpadła na Bombę!`
          : `Atak odparty — wygrywa ${dDef.name} (${def.rank})!`;
      } else {
        shortResult = `⚖️ Równe rangi (${att.rank}) — obie jednostki giną!`;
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

    // Najpierw odegraj płynną animację 3D na ekranie!
    isAnimatingAction = true;
    await animateStep3D(evObj);
    isAnimatingAction = false;

    // Następnie zaktualizuj stan planszy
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
        ? `🔭 ${sideLabel} Zwiadowca (2) przebiegł ${dist} pola.`
        : `${sideLabel} oddział przemieścił się na nową pozycję.`;
    } else {
      const aDef = UNIT_DEFS[att.rank], dDef = UNIT_DEFS[def.rank];
      if (outcome === 'flag') {
        G.board[toR][toC] = att;
        G.phase = 'finished';
        G.winner = att.side;
        G.winReason = 'Zdobyto Flagę wroga!';
        const msg = `🚩 ${sideLabel} ${aDef.name} (${att.rank}) zdobywa FLAGĘ przeciwnika!`;
        G.lastClashText = msg;
        addLog(msg);
        await pushState();
        return;
      }
      if (outcome === 'attacker') {
        att.revealed = true;
        G.board[toR][toC] = att;
        const msg = `⚔️ ${aDef.icon} ${aDef.name} (${att.rank}) pokonuje: ${dDef.icon} ${dDef.name} (${def.rank})!`;
        G.lastClashText = msg;
        addLog(msg);
      } else if (outcome === 'defender') {
        def.revealed = true;
        G.board[toR][toC] = def;
        const msg = def.rank === 'B'
          ? `💥 ${aDef.icon} ${aDef.name} (${att.rank}) wyleciał na wrogiej BOMBIE!`
          : `🛡️ Obrona skuteczna! ${dDef.icon} ${dDef.name} (${def.rank}) odpiera atak (${aDef.name} ${att.rank}).`;
        G.lastClashText = msg;
        addLog(msg);
      } else {
        G.board[toR][toC] = null;
        const msg = `⚖️ Obustronna strata na randze ${att.rank} (${aDef.name}).`;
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

  // --- AI BOTA (Z CZYTELNYM ODSTĘPEM PRZED RUCHEM) ---
  function scheduleBotIfNeeded() {
    if (botTimer) { clearTimeout(botTimer); botTimer = null; }
    if (matchMode !== 'bot' || !G || G.phase !== 'playing' || G.turn !== 'red' || isAnimatingAction) return;
    const waitMs = Math.round(620 * speedDurationFactor());
    botTimer = setTimeout(runBotMove, waitMs);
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

  // --- PANEL BOCZNY SZTABU ---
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
        ? '⏳ Oczekiwanie na przeciwnika...'
        : `📐 Rozstawianie armii (${cfg.name})`;
      document.getElementById('lbl-turn-sub').textContent = amReady
        ? 'Twoje oddziały stoją na pozycjach.'
        : `Kliknij dwie własne figurki w ${cfg.setupRows} dolnych rzędach, aby zamienić je miejscami.`;
      document.getElementById('btn-ready').disabled = amReady;
      document.getElementById('btn-ready').textContent = amReady
        ? '✓ Oczekiwanie na rywala...'
        : '⚔️ Armia rozstawiona — Rozpocznij bitwę!';
    } else if (G.phase === 'playing') {
      setupPanel.style.display = 'none';
      rematchBtn.style.display = 'none';
      const myTurn = G.turn === mySide;
      document.getElementById('lbl-turn-title').innerHTML = myTurn
        ? `<span style="color:var(--ok);">👉 Twój rozkaz (Tura #${G.turnCount})</span>`
        : `<span style="color:var(--gold);">⏳ Ruch wroga: ${esc(G.names[G.turn])}</span>`;
      document.getElementById('lbl-turn-sub').textContent = myTurn
        ? 'Kliknij swoją figurkę 3D, a następnie zielony punkt ruchu lub czerwony cel ataku.'
        : 'Obserwuj ruch oddziałów przeciwnika na stole...';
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
    document.getElementById('intel-total').textContent = `${enemySum} / ${cfg.armySize} na polu`;
    document.getElementById('intel-grid').innerHTML = ROSTER_ORDER.map(rk => {
      const d = UNIT_DEFS[rk];
      const rem = enemyCounts[rk];
      const maxC = counts[rk] || 0;
      return `
        <div class="roster-chip ${rem === 0 ? 'wiped' : ''}">
          <span>${d.icon} <strong>${rk}</strong> ${d.short}</span>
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

  // --- AUTORYZACJA I MOSTEK ZAPISU DLA ANDREW HUBA ---
  (async function initAuth() {
    const { data: { session } } = await dbClient.auth.getSession();
    if (session && session.user) {
      currentUser = session.user;
      const pNick = window.parent?.currentPlayerNick;
      const fallback = (currentUser.email || 'Dowodca').split('@')[0];
      myNick = (pNick && pNick !== 'Gracz') ? String(pNick).trim().slice(0, 22) : (fallback.charAt(0).toUpperCase() + fallback.slice(1));
      document.getElementById('online-nick').value = myNick;
      document.getElementById('auth-status').textContent = `Dowódca: ${myNick} • Stół 3D, 5 Map Taktycznych, Boty i Online`;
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
