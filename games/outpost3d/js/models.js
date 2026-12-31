// Proceduralne modele 3D Babylon.js, materiały zsynchronizowane z motywami Huba oraz syntezator WebAudio
window.OutpostModels = (function () {
  const C = window.OutpostConfig;
  let mats = {};
  let sharedMeshes = {};

  function color3(hex) {
    return BABYLON.Color3.FromHexString(hex);
  }

  // Buduje bibliotekę współdzielonych materiałów 3D (wysoka wydajność przy setkach obiektów)
  function initMaterials(scene) {
    mats = {};

    const makeStd = (name, diffHex, specHex = '#1e293b', emiHex = '#000000', alpha = 1) => {
      const m = new BABYLON.StandardMaterial(name, scene);
      m.diffuseColor = color3(diffHex);
      m.specularColor = color3(specHex);
      m.emissiveColor = color3(emiHex);
      m.specularPower = 32;
      if (alpha < 1) m.alpha = alpha;
      return m;
    };

    mats.steel      = makeStd('steel', '#64748b', '#94a3b8');
    mats.darkMetal  = makeStd('darkMetal', '#1e293b', '#334155');
    mats.armor      = makeStd('armor', '#475569', '#64748b');
    mats.beltTrack  = makeStd('beltTrack', '#0f172a', '#1e293b');
    mats.beltArrow  = makeStd('beltArrow', '#38bdf8', '#7dd3fc', '#0ea5e9');
    mats.accent     = makeStd('accent', '#0ea5e9', '#bae6fd', '#0284c7');
    mats.gold       = makeStd('gold', '#f59e0b', '#fde68a', '#b45309');
    mats.solarBlue  = makeStd('solarBlue', '#1d4ed8', '#93c5fd', '#1e3a8a');

    // Surowce i złoża
    mats.iron       = makeStd('iron', '#cbd5e1', '#ffffff', '#334155');
    mats.copper     = makeStd('copper', '#ea580c', '#fed7aa', '#7c2d12');
    mats.crystal    = makeStd('crystal', '#38bdf8', '#ffffff', '#0284c7');
    mats.rock       = makeStd('rock', '#334155', '#0f172a');

    // Mech gracza
    mats.mechBody   = makeStd('mechBody', '#0284c7', '#e0f2fe', '#0369a1');
    mats.mechVisor  = makeStd('mechVisor', '#fde047', '#ffffff', '#eab308');

    // Wrogowie
    mats.enemyScout  = makeStd('enemyScout', '#e11d48', '#fda4af', '#881337');
    mats.enemyRaider = makeStd('enemyRaider', '#ea580c', '#fdba74', '#7c2d12');
    mats.enemyTank   = makeStd('enemyTank', '#9333ea', '#d8b4fe', '#581c87');
    mats.enemyBoss   = makeStd('enemyBoss', '#dc2626', '#fecaca', '#7f1d1d');
    mats.enemyEye    = makeStd('enemyEye', '#fef08a', '#ffffff', '#ef4444');

    // Efekty, lasery i duch budowy (ghost)
    mats.ghostOk    = makeStd('ghostOk', '#22c55e', '#86efac', '#16a34a', 0.48);
    mats.ghostBad   = makeStd('ghostBad', '#ef4444', '#fca5a5', '#b91c1c', 0.48);
    mats.laserCyan  = makeStd('laserCyan', '#38bdf8', '#ffffff', '#38bdf8');
    mats.laserGreen = makeStd('laserGreen', '#4ade80', '#ffffff', '#22c55e');
    mats.bulletMat  = makeStd('bulletMat', '#fde047', '#ffffff', '#f59e0b');
    mats.plasmaMat  = makeStd('plasmaMat', '#c084fc', '#ffffff', '#9333ea');

    // Tekstura podłoża z siatką taktyczną 40x40
    const groundTex = new BABYLON.DynamicTexture('groundGridTex', { width: 256, height: 256 }, scene, false);
    mats.ground = new BABYLON.StandardMaterial('groundMat', scene);
    mats.ground.diffuseTexture = groundTex;
    mats.ground.specularColor = new BABYLON.Color3(0.06, 0.08, 0.1);
    mats.groundTex = groundTex;

    drawGroundTexture('dark');
    initSharedItemTemplates(scene);
  }

  function drawGroundTexture(theme) {
    if (!mats.groundTex) return;
    const ctx = mats.groundTex.getContext();
    if (theme === 'light') {
      ctx.fillStyle = '#cbd5e1';
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.16)';
    } else if (theme === 'terminal') {
      ctx.fillStyle = '#031208';
      ctx.strokeStyle = 'rgba(34, 197, 94, 0.28)';
    } else {
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
    }
    ctx.fillRect(0, 0, 256, 256);
    ctx.lineWidth = 4;
    ctx.strokeRect(0, 0, 256, 256);

    // Drobny krzyżyk w centrum kafelka
    ctx.fillStyle = ctx.strokeStyle;
    ctx.fillRect(126, 120, 4, 16);
    ctx.fillRect(120, 126, 16, 4);
    mats.groundTex.update();
  }

  // Dopasowanie kolorystyki 3D do aktywnego motywu Andrew Hub (dark / light / terminal)
  function applyTheme(scene, theme) {
    if (!scene) return;
    if (theme === 'light') {
      scene.clearColor = new BABYLON.Color4(0.85, 0.89, 0.94, 1);
      scene.fogColor = color3('#dbeafe');
    } else if (theme === 'terminal') {
      scene.clearColor = new BABYLON.Color4(0.01, 0.05, 0.02, 1);
      scene.fogColor = color3('#020b05');
    } else {
      scene.clearColor = new BABYLON.Color4(0.04, 0.07, 0.12, 1);
      scene.fogColor = color3('#0b111e');
    }
    drawGroundTexture(theme);
  }

  function initSharedItemTemplates(scene) {
    sharedMeshes = {};
    const ironTpl = BABYLON.MeshBuilder.CreateBox('tpl_iron', { width: 0.48, height: 0.24, depth: 0.36 }, scene);
    ironTpl.material = mats.iron;
    ironTpl.setEnabled(false);

    const copperTpl = BABYLON.MeshBuilder.CreateCylinder('tpl_copper', { diameter: 0.44, height: 0.28, tessellation: 10 }, scene);
    copperTpl.material = mats.copper;
    copperTpl.setEnabled(false);

    const crystalTpl = BABYLON.MeshBuilder.CreatePolyhedron('tpl_crystal', { type: 1, size: 0.24 }, scene);
    crystalTpl.material = mats.crystal;
    crystalTpl.setEnabled(false);

    sharedMeshes.iron = ironTpl;
    sharedMeshes.copper = copperTpl;
    sharedMeshes.crystal = crystalTpl;
  }

  // Płyta sektora 40x40
  function createGround(scene) {
    const total = C.GRID_SIZE * C.TILE_SIZE;
    const ground = BABYLON.MeshBuilder.CreateGround('sectorGround', { width: total, height: total }, scene);
    mats.ground.diffuseTexture.uScale = C.GRID_SIZE;
    mats.ground.diffuseTexture.vScale = C.GRID_SIZE;
    ground.material = mats.ground;
    ground.isPickable = true;
    return ground;
  }

  // Złoża surowców i skały na mapie
  function createTerrainNode(scene, kind, wx, wz) {
    const root = new BABYLON.TransformNode(`terrain_${kind}`, scene);
    root.position.set(wx, 0, wz);

    if (kind === 'rock') {
      const r1 = BABYLON.MeshBuilder.CreatePolyhedron('rock1', { type: 2, size: 0.68 }, scene);
      r1.position.set(-0.1, 0.48, 0.06);
      r1.scaling.set(1.1, 1.35, 1.0);
      r1.material = mats.rock;
      r1.parent = root;

      const r2 = BABYLON.MeshBuilder.CreatePolyhedron('rock2', { type: 2, size: 0.42 }, scene);
      r2.position.set(0.38, 0.28, -0.25);
      r2.material = mats.rock;
      r2.parent = root;
      return root;
    }

    // Płytka złoża + 3 bryłki rudy/kryształu
    const mat = kind === 'iron' ? mats.iron : (kind === 'copper' ? mats.copper : mats.crystal);
    const pad = BABYLON.MeshBuilder.CreateCylinder('orePad', { diameter: 1.55, height: 0.07, tessellation: 8 }, scene);
    pad.position.y = 0.035;
    pad.material = mat;
    pad.parent = root;

    const offsets = [[-0.32, -0.24, 0.28], [0.34, 0.18, 0.24], [-0.04, 0.34, 0.32]];
    offsets.forEach(([ox, oz, sz], idx) => {
      const nugget = kind === 'crystal'
        ? BABYLON.MeshBuilder.CreateCylinder(`crys_${idx}`, { diameterTop: 0.04, diameterBottom: sz, height: sz * 2.5, tessellation: 6 }, scene)
        : BABYLON.MeshBuilder.CreatePolyhedron(`ore_${idx}`, { type: 1, size: sz * 0.65 }, scene);
      nugget.position.set(ox, sz * 0.8, oz);
      nugget.rotation.set(idx * 0.2, idx * 1.1, (idx - 1) * 0.18);
      nugget.material = mat;
      nugget.parent = root;
    });

    return root;
  }

  // Centralny Rdzeń Bazy 3x3
  function createCoreMesh(scene, wx, wz) {
    const root = new BABYLON.TransformNode('coreRoot', scene);
    root.position.set(wx, 0, wz);

    const base = BABYLON.MeshBuilder.CreateBox('coreBase', { width: 5.5, height: 0.45, depth: 5.5 }, scene);
    base.position.y = 0.225;
    base.material = mats.darkMetal;
    base.parent = root;

    const mid = BABYLON.MeshBuilder.CreateBox('coreMid', { width: 3.8, height: 1.1, depth: 3.8 }, scene);
    mid.position.y = 0.95;
    mid.material = mats.armor;
    mid.parent = root;

    const tower = BABYLON.MeshBuilder.CreateCylinder('coreSpire', { diameterTop: 1.1, diameterBottom: 2.1, height: 2.1, tessellation: 8 }, scene);
    tower.position.y = 2.4;
    tower.material = mats.steel;
    tower.parent = root;

    const orb = BABYLON.MeshBuilder.CreatePolyhedron('coreOrb', { type: 1, size: 0.72 }, scene);
    orb.position.y = 3.95;
    orb.material = mats.crystal;
    orb.parent = root;

    const ring = BABYLON.MeshBuilder.CreateTorus('coreRing', { diameter: 2.7, thickness: 0.16, tessellation: 24 }, scene);
    ring.position.y = 2.8;
    ring.material = mats.accent;
    ring.parent = root;

    root.metadata = { orb, ring };
    return root;
  }

  // Sterowany Mech Inżynieryjny Gracza
  function createMechMesh(scene) {
    const root = new BABYLON.TransformNode('playerMech', scene);

    // Podwozie kroczące / poduszkowe
    const pelvis = BABYLON.MeshBuilder.CreateCylinder('mechPelvis', { diameter: 1.15, height: 0.35, tessellation: 8 }, scene);
    pelvis.position.y = 0.55;
    pelvis.material = mats.darkMetal;
    pelvis.parent = root;

    const legL = BABYLON.MeshBuilder.CreateBox('legL', { width: 0.32, height: 0.65, depth: 0.52 }, scene);
    legL.position.set(-0.48, 0.32, 0);
    legL.material = mats.armor;
    legL.parent = root;

    const legR = legL.clone('legR');
    legR.position.x = 0.48;
    legR.parent = root;

    // Obracany tors z kabiną, działkiem i laserem inżynieryjnym
    const torsoNode = new BABYLON.TransformNode('mechTorsoNode', scene);
    torsoNode.position.y = 1.05;
    torsoNode.parent = root;

    const hull = BABYLON.MeshBuilder.CreateBox('mechHull', { width: 1.18, height: 0.82, depth: 1.05 }, scene);
    hull.material = mats.mechBody;
    hull.parent = torsoNode;

    const visor = BABYLON.MeshBuilder.CreateBox('mechVisor', { width: 0.78, height: 0.26, depth: 0.16 }, scene);
    visor.position.set(0, 0.12, 0.52);
    visor.material = mats.mechVisor;
    visor.parent = torsoNode;

    // Prawe ramię: działko bojowe
    const gun = BABYLON.MeshBuilder.CreateCylinder('mechGun', { diameter: 0.22, height: 1.15, tessellation: 8 }, scene);
    gun.rotation.x = Math.PI / 2;
    gun.position.set(0.72, 0.02, 0.48);
    gun.material = mats.steel;
    gun.parent = torsoNode;

    // Lewe ramię: emiter lasera górniczego / naprawczego
    const laserArm = BABYLON.MeshBuilder.CreateCylinder('mechLaserArm', { diameterTop: 0.14, diameterBottom: 0.26, height: 0.95, tessellation: 8 }, scene);
    laserArm.rotation.x = Math.PI / 2;
    laserArm.position.set(-0.72, 0.02, 0.42);
    laserArm.material = mats.accent;
    laserArm.parent = torsoNode;

    // Pierścień zasięgu na ziemi (delikatny znacznik pozycji mecha)
    const ring = BABYLON.MeshBuilder.CreateTorus('mechRing', { diameter: 1.9, thickness: 0.07, tessellation: 24 }, scene);
    ring.position.y = 0.05;
    ring.material = mats.accent;
    ring.parent = root;

    root.metadata = { torsoNode, legL, legR };
    return root;
  }

  // Proceduralne modele 3D wszystkich budynków z paska budowy
  function createBuildingMesh(scene, type, dirId = 0, isGhost = false) {
    const root = new BABYLON.TransformNode(`bld_${type}`, scene);
    const dirObj = C.DIRS[dirId] || C.DIRS[0];
    root.rotation.y = dirObj.angle;
    root.metadata = {};

    const applyGhost = (mesh) => {
      if (isGhost) mesh.material = mats.ghostOk;
      mesh.isPickable = false;
    };

    if (type === 'belt') {
      const frame = BABYLON.MeshBuilder.CreateBox('beltFrame', { width: 1.48, height: 0.18, depth: 1.96 }, scene);
      frame.position.y = 0.09;
      frame.material = mats.beltTrack;
      frame.parent = root;
      applyGhost(frame);

      // Strzałka kierunku przepływu (+Z) wyraźnie widoczna w rzucie izometrycznym
      const arrow = BABYLON.MeshBuilder.CreateCylinder('beltArrow', { diameterTop: 0.02, diameterBottom: 0.72, height: 0.65, tessellation: 3 }, scene);
      arrow.rotation.x = Math.PI / 2;
      arrow.position.set(0, 0.2, 0.12);
      arrow.scaling.set(1.1, 1.0, 0.25);
      arrow.material = mats.beltArrow;
      arrow.parent = root;
      applyGhost(arrow);
      return root;
    }

    if (type === 'miner') {
      const base = BABYLON.MeshBuilder.CreateBox('minerBase', { width: 1.72, height: 0.55, depth: 1.72 }, scene);
      base.position.y = 0.28;
      base.material = mats.darkMetal;
      base.parent = root;
      applyGhost(base);

      const arch = BABYLON.MeshBuilder.CreateBox('minerArch', { width: 1.35, height: 0.95, depth: 0.45 }, scene);
      arch.position.y = 0.95;
      arch.material = mats.gold;
      arch.parent = root;
      applyGhost(arch);

      const drill = BABYLON.MeshBuilder.CreateCylinder('minerDrill', { diameterTop: 0.55, diameterBottom: 0.06, height: 1.15, tessellation: 6 }, scene);
      drill.position.y = 0.62;
      drill.material = mats.steel;
      drill.parent = root;
      applyGhost(drill);

      // Rynna wylotowa z przodu (+Z)
      const chute = BABYLON.MeshBuilder.CreateBox('minerChute', { width: 0.68, height: 0.34, depth: 0.48 }, scene);
      chute.position.set(0, 0.26, 0.85);
      chute.material = mats.beltArrow;
      chute.parent = root;
      applyGhost(chute);

      root.metadata.rotor = drill;
      return root;
    }

    if (type === 'splitter') {
      const box = BABYLON.MeshBuilder.CreateBox('splitBox', { width: 1.65, height: 0.68, depth: 1.65 }, scene);
      box.position.y = 0.34;
      box.material = mats.armor;
      box.parent = root;
      applyGhost(box);

      // 3 porty wylotowe: Lewo (-X), Przód (+Z), Prawo (+X)
      const ports = [[0, 0.86], [-0.86, 0], [0.86, 0]];
      ports.forEach(([px, pz], idx) => {
        const p = BABYLON.MeshBuilder.CreateBox(`sp_${idx}`, { width: 0.46, height: 0.32, depth: 0.46 }, scene);
        p.position.set(px, 0.24, pz);
        p.material = mats.beltArrow;
        p.parent = root;
        applyGhost(p);
      });
      return root;
    }

    if (type === 'wall') {
      const w1 = BABYLON.MeshBuilder.CreateBox('wallMain', { width: 1.92, height: 1.35, depth: 1.92 }, scene);
      w1.position.y = 0.675;
      w1.material = mats.armor;
      w1.parent = root;
      applyGhost(w1);

      const cap = BABYLON.MeshBuilder.CreateBox('wallCap', { width: 1.55, height: 0.22, depth: 1.55 }, scene);
      cap.position.y = 1.42;
      cap.material = mats.steel;
      cap.parent = root;
      applyGhost(cap);
      return root;
    }

    if (type === 'turret_gun' || type === 'turret_laser' || type === 'turret_artillery') {
      const ped = BABYLON.MeshBuilder.CreateCylinder('turretPed', { diameterTop: 1.35, diameterBottom: 1.78, height: 0.58, tessellation: 8 }, scene);
      ped.position.y = 0.29;
      ped.material = mats.darkMetal;
      ped.parent = root;
      applyGhost(ped);

      const head = new BABYLON.TransformNode('turretHead', scene);
      head.position.y = 0.78;
      head.parent = root;
      root.metadata.head = head;

      if (type === 'turret_gun') {
        const mount = BABYLON.MeshBuilder.CreateBox('gunMount', { width: 1.05, height: 0.55, depth: 1.05 }, scene);
        mount.material = mats.steel;
        mount.parent = head;
        applyGhost(mount);

        for (const ox of [-0.26, 0.26]) {
          const barrel = BABYLON.MeshBuilder.CreateCylinder('gunBarrel', { diameter: 0.18, height: 1.25, tessellation: 8 }, scene);
          barrel.rotation.x = Math.PI / 2;
          barrel.position.set(ox, 0.05, 0.68);
          barrel.material = mats.gold;
          barrel.parent = head;
          applyGhost(barrel);
        }
      } else if (type === 'turret_laser') {
        const spire = BABYLON.MeshBuilder.CreateCylinder('laserSpire', { diameterTop: 0.35, diameterBottom: 0.95, height: 1.15, tessellation: 6 }, scene);
        spire.position.y = 0.32;
        spire.material = mats.armor;
        spire.parent = head;
        applyGhost(spire);

        const emitter = BABYLON.MeshBuilder.CreatePolyhedron('laserCrystal', { type: 1, size: 0.36 }, scene);
        emitter.position.set(0, 0.85, 0.18);
        emitter.material = mats.crystal;
        emitter.parent = head;
        applyGhost(emitter);
      } else {
        const mount = BABYLON.MeshBuilder.CreateBox('artMount', { width: 1.25, height: 0.68, depth: 1.25 }, scene);
        mount.material = mats.armor;
        mount.parent = head;
        applyGhost(mount);

        const tube = BABYLON.MeshBuilder.CreateCylinder('artTube', { diameterTop: 0.48, diameterBottom: 0.58, height: 1.45, tessellation: 10 }, scene);
        tube.rotation.x = Math.PI / 3.2;
        tube.position.set(0, 0.48, 0.42);
        tube.material = mats.copper;
        tube.parent = head;
        applyGhost(tube);
      }
      return root;
    }

    if (type === 'pylon') {
      const foot = BABYLON.MeshBuilder.CreateCylinder('pylonFoot', { diameter: 1.1, height: 0.25, tessellation: 6 }, scene);
      foot.position.y = 0.125;
      foot.material = mats.darkMetal;
      foot.parent = root;
      applyGhost(foot);

      const mast = BABYLON.MeshBuilder.CreateCylinder('pylonMast', { diameterTop: 0.16, diameterBottom: 0.34, height: 2.1, tessellation: 6 }, scene);
      mast.position.y = 1.15;
      mast.material = mats.steel;
      mast.parent = root;
      applyGhost(mast);

      const orb = BABYLON.MeshBuilder.CreateSphere('pylonOrb', { diameter: 0.48, segments: 10 }, scene);
      orb.position.y = 2.3;
      orb.material = mats.accent;
      orb.parent = root;
      applyGhost(orb);
      return root;
    }

    if (type === 'solar') {
      const stand = BABYLON.MeshBuilder.CreateCylinder('solarStand', { diameter: 0.45, height: 0.65, tessellation: 6 }, scene);
      stand.position.y = 0.32;
      stand.material = mats.darkMetal;
      stand.parent = root;
      applyGhost(stand);

      const panel = BABYLON.MeshBuilder.CreateBox('solarPanel', { width: 1.78, height: 0.12, depth: 1.68 }, scene);
      panel.position.y = 0.72;
      panel.rotation.x = -0.32;
      panel.material = mats.solarBlue;
      panel.parent = root;
      applyGhost(panel);
      return root;
    }

    if (type === 'reactor') {
      const base = BABYLON.MeshBuilder.CreateCylinder('reactBase', { diameter: 1.85, height: 0.72, tessellation: 8 }, scene);
      base.position.y = 0.36;
      base.material = mats.darkMetal;
      base.parent = root;
      applyGhost(base);

      const core = BABYLON.MeshBuilder.CreatePolyhedron('reactCore', { type: 1, size: 0.52 }, scene);
      core.position.y = 1.25;
      core.material = mats.crystal;
      core.parent = root;
      applyGhost(core);

      const ring = BABYLON.MeshBuilder.CreateTorus('reactRing', { diameter: 1.45, thickness: 0.14, tessellation: 18 }, scene);
      ring.position.y = 1.25;
      ring.material = mats.gold;
      ring.parent = root;
      applyGhost(ring);

      root.metadata.rotor = core;
      return root;
    }

    return root;
  }

  function setGhostValid(ghostRoot, isValid) {
    if (!ghostRoot) return;
    const mat = isValid ? mats.ghostOk : mats.ghostBad;
    ghostRoot.getChildMeshes().forEach(m => { m.material = mat; });
  }

  // Instancja surowca jadącego na taśmociągu (zero duplikowania geometrii)
  function createBeltItemInstance(resType, idSuffix) {
    const tpl = sharedMeshes[resType] || sharedMeshes.iron;
    const inst = tpl.createInstance(`item_${resType}_${idSuffix}`);
    inst.isPickable = false;
    return inst;
  }

  // Modele 3D jednostek wroga (pająki / drony szturmowe)
  function createEnemyMesh(scene, kind) {
    const def = C.ENEMIES[kind] || C.ENEMIES.scout;
    const root = new BABYLON.TransformNode(`enemy_${kind}`, scene);
    const bodyMat = kind === 'boss' ? mats.enemyBoss
      : (kind === 'tank' ? mats.enemyTank : (kind === 'raider' ? mats.enemyRaider : mats.enemyScout));

    const s = def.scale;

    const hull = BABYLON.MeshBuilder.CreatePolyhedron('enHull', { type: 2, size: 0.55 * s }, scene);
    hull.position.y = 0.58 * s;
    hull.scaling.set(1.0, 0.72, 1.35);
    hull.material = bodyMat;
    hull.parent = root;

    const eye = BABYLON.MeshBuilder.CreateBox('enEye', { width: 0.52 * s, height: 0.18 * s, depth: 0.2 * s }, scene);
    eye.position.set(0, 0.62 * s, 0.56 * s);
    eye.material = mats.enemyEye;
    eye.parent = root;

    // 4 odnóża boczne
    const legOffsets = [[-0.55, 0.35], [0.55, 0.35], [-0.58, -0.35], [0.58, -0.35]];
    legOffsets.forEach(([lx, lz], idx) => {
      const leg = BABYLON.MeshBuilder.CreateBox(`enLeg_${idx}`, { width: 0.18 * s, height: 0.52 * s, depth: 0.18 * s }, scene);
      leg.position.set(lx * s, 0.28 * s, lz * s);
      leg.rotation.z = lx < 0 ? 0.35 : -0.35;
      leg.material = mats.darkMetal;
      leg.parent = root;
    });

    return root;
  }

  // Rysuje tymczasową wiązkę lasera 3D między dwoma punktami
  function createBeamMesh(scene, p1, p2, kind = 'cyan', thickness = 0.12) {
    const dist = BABYLON.Vector3.Distance(p1, p2);
    const cyl = BABYLON.MeshBuilder.CreateCylinder('beam', { diameter: thickness, height: Math.max(0.1, dist), tessellation: 6 }, scene);
    cyl.material = kind === 'green' ? mats.laserGreen : (kind === 'plasma' ? mats.plasmaMat : mats.laserCyan);
    cyl.isPickable = false;

    const mid = BABYLON.Vector3.Center(p1, p2);
    cyl.position.copyFrom(mid);

    const dir = p2.subtract(p1).normalize();
    const up = new BABYLON.Vector3(0, 1, 0);
    const axis = BABYLON.Vector3.Cross(up, dir);
    const dot = BABYLON.Vector3.Dot(up, dir);
    if (axis.lengthSquared() > 0.0001) {
      axis.normalize();
      const angle = Math.acos(Math.max(-1, Math.min(1, dot)));
      cyl.rotationQuaternion = BABYLON.Quaternion.RotationAxis(axis, angle);
    }
    return cyl;
  }

  // Bezplikowy syntezator dźwięku WebAudio
  const Audio = (function () {
    let ctx = null;
    let enabled = true;

    function ensure() {
      if (!enabled) return null;
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) ctx = new AC();
      }
      if (ctx && ctx.state === 'suspended') ctx.resume();
      return ctx;
    }

    function tone(freq, dur = 0.08, type = 'sine', vol = 0.04, slideTo = null) {
      const ac = ensure();
      if (!ac) return;
      try {
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = type;
        const now = ac.currentTime;
        osc.frequency.setValueAtTime(freq, now);
        if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);

        gain.gain.setValueAtTime(vol, now);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);

        osc.connect(gain);
        gain.connect(ac.destination);
        osc.start(now);
        osc.stop(now + dur + 0.01);
      } catch (_) {}
    }

    return {
      setEnabled(val) { enabled = !!val; },
      isEnabled() { return enabled; },
      build()     { tone(520, 0.07, 'triangle', 0.04, 760); },
      demolish()  { tone(240, 0.1, 'sawtooth', 0.04, 110); },
      mine()      { tone(680, 0.05, 'sine', 0.025, 880); },
      shootGun()  { tone(420, 0.05, 'square', 0.028, 180); },
      shootLaser(){ tone(980, 0.09, 'sawtooth', 0.026, 460); },
      shootArt()  { tone(180, 0.2, 'sawtooth', 0.05, 65); },
      explosion() { tone(135, 0.22, 'sawtooth', 0.055, 42); },
      upgrade()   { tone(540, 0.16, 'triangle', 0.05, 1080); },
      waveAlert() {
        tone(340, 0.18, 'sawtooth', 0.05, 520);
        setTimeout(() => tone(520, 0.22, 'sawtooth', 0.05, 680), 160);
      }
    };
  })();

  function getMaterials() {
    return mats;
  }

  return {
    initMaterials,
    applyTheme,
    getMaterials,
    createGround,
    createTerrainNode,
    createCoreMesh,
    createMechMesh,
    createBuildingMesh,
    setGhostValid,
    createBeltItemInstance,
    createEnemyMesh,
    createBeamMesh,
    Audio
  };
})();
