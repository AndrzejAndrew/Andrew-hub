// Główny kontroler 3D Babylon.js, kamery izometrycznej, sterowania PC/Mobile i mostka Andrew Hub
window.OutpostGame = (function () {
  const C = window.OutpostConfig;
  const M = window.OutpostModels;
  const S = window.OutpostSim;

  const SAVE_KEY = 'andrew_hub_outpost3d_save_v1';
  const BEST_KEY = 'andrew_hub_outpost3d_best_v1';

  const canvas = document.getElementById('renderCanvas');
  let engine = null;
  let scene = null;
  let camera = null;
  let groundMesh = null;
  let coreMesh = null;
  let mechMesh = null;

  // Stan i struktury wykonawcze 3D
  let state = null;
  const runtime = {
    flowDist: null,
    terrainNodes: [],
    buildingMeshes: new Map(), // "gx,gz" -> TransformNode
    beltItemMeshes: new Map(), // "gx,gz" -> InstancedMesh
    enemyMeshes: new Map(),    // enemy.id -> TransformNode
    projectiles: [],           // { mesh, x, y, z, tx, tz, target, speed, dmg, splash, ttl }
    fxBeams: [],               // { mesh, ttl }
    particles: []              // { mesh, vx, vy, vz, ttl }
  };

  // Sterowanie i narzędzia budowy
  const input = {
    keys: {},
    joyX: 0,
    joyY: 0,
    selectedTool: null, // np. 'belt', 'miner' albo null (tryb działka bojowego)
    buildDir: 0,        // 0=N, 1=E, 2=S, 3=W
    camQuarter: 0,      // 0..3 (obrót izometryczny co 90 stopni)
    camZoom: 27,
    hoverGrid: null,    // { gx, gz, wx, wz }
    inspectedKey: null,
    lmbDown: false,
    rmbDown: false,
    mobMining: false,
    mobShooting: false,
    lastDragGrid: null,
    ghostMesh: null,
    ghostType: null,
    saveTimer: 0,
    scoreSubmitted: false
  };

  const el = (id) => document.getElementById(id);

  function showBanner(msg, durationMs = 3200) {
    const b = el('waveBanner');
    if (!b) return;
    b.textContent = msg;
    b.style.display = 'block';
    clearTimeout(b._t);
    b._t = setTimeout(() => { b.style.display = 'none'; }, durationMs);
  }

  // --- EFEKTY CZĄSTECZKOWE, POCISKI I WIĄZKI 3D ---
  function spawnBeam(p1, p2, kind = 'cyan', ttl = 0.11, thickness = 0.12) {
    const mesh = M.createBeamMesh(scene, p1, p2, kind, thickness);
    runtime.fxBeams.push({ mesh, ttl });
  }

  function spawnExplosion(wx, wy, wz, matName = 'gold', count = 10) {
    const mats = M.getMaterials();
    const mat = mats[matName] || mats.gold;
    for (let i = 0; i < count; i++) {
      const box = BABYLON.MeshBuilder.CreateBox('fxP', { size: 0.24 }, scene);
      box.position.set(wx, wy, wz);
      box.material = mat;
      box.isPickable = false;
      runtime.particles.push({
        mesh: box,
        vx: (Math.random() - 0.5) * 11,
        vy: 3 + Math.random() * 7,
        vz: (Math.random() - 0.5) * 11,
        ttl: 0.42 + Math.random() * 0.2
      });
    }
  }

  function spawnProjectile(x, y, z, target, speed, dmg, splash = 0, isArtillery = false) {
    const mats = M.getMaterials();
    const mesh = BABYLON.MeshBuilder.CreateSphere('proj', { diameter: isArtillery ? 0.44 : 0.24, segments: 6 }, scene);
    mesh.position.set(x, y, z);
    mesh.material = isArtillery ? mats.plasmaMat : mats.bulletMat;
    mesh.isPickable = false;
    runtime.projectiles.push({
      mesh,
      x, y, z,
      tx: target.x,
      tz: target.z,
      target,
      speed,
      dmg,
      splash,
      isArtillery,
      ttl: 2.4
    });
  }

  // --- ODBUDOWA I SYNCHRONIZACJA SCENY 3D ZE STANEM ---
  function clearRuntimeMeshes() {
    runtime.terrainNodes.forEach(n => n.dispose());
    runtime.terrainNodes = [];

    runtime.buildingMeshes.forEach(n => n.dispose());
    runtime.buildingMeshes.clear();

    runtime.beltItemMeshes.forEach(n => n.dispose());
    runtime.beltItemMeshes.clear();

    runtime.enemyMeshes.forEach(n => n.dispose());
    runtime.enemyMeshes.clear();

    runtime.projectiles.forEach(p => p.mesh.dispose());
    runtime.projectiles = [];

    runtime.fxBeams.forEach(b => b.mesh.dispose());
    runtime.fxBeams = [];

    runtime.particles.forEach(p => p.mesh.dispose());
    runtime.particles = [];

    if (coreMesh) { coreMesh.dispose(); coreMesh = null; }
    if (mechMesh) { mechMesh.dispose(); mechMesh = null; }
  }

  function rebuildWorld3D() {
    clearRuntimeMeshes();

    // Złoża i skały (zamrażamy macierze statycznych brył dla wysokiego FPS na PC i Mobile)
    for (let gz = 0; gz < C.GRID_SIZE; gz++) {
      for (let gx = 0; gx < C.GRID_SIZE; gx++) {
        const kind = state.terrain[S.idx(gx, gz)];
        if (!kind) continue;
        const w = C.gridToWorld(gx, gz);
        const node = M.createTerrainNode(scene, kind, w.x, w.z);
        node.computeWorldMatrix(true);
        node.getChildMeshes().forEach(m => {
          m.isPickable = false;
          m.computeWorldMatrix(true);
          m.freezeWorldMatrix();
        });
        runtime.terrainNodes.push(node);
      }
    }

    // Rdzeń 3x3 w (19, 19)
    const cw = C.gridToWorld(19, 19);
    coreMesh = M.createCoreMesh(scene, cw.x, cw.z);
    coreMesh.getChildMeshes().forEach(m => { m.isPickable = false; });

    // Mech gracza
    mechMesh = M.createMechMesh(scene);
    mechMesh.position.set(state.mech.x, 0, state.mech.z);
    mechMesh.getChildMeshes().forEach(m => { m.isPickable = false; });

    // Budynki
    for (const b of Object.values(state.buildings)) {
      addBuildingMesh3D(b);
    }

    // Aktywni wrogowie (przy wczytaniu sesji w trakcie fali)
    for (const en of state.enemies) {
      const em = M.createEnemyMesh(scene, en.kind);
      em.position.set(en.x, 0, en.z);
      em.getChildMeshes().forEach(m => { m.isPickable = false; });
      runtime.enemyMeshes.set(en.id, em);
    }

    S.recalcPowerAndFlow(state, runtime);
    refreshBuildBar();
    updateTopHud();
  }

  function addBuildingMesh3D(b) {
    const key = S.bKey(b.gx, b.gz);
    const old = runtime.buildingMeshes.get(key);
    if (old) old.dispose();

    const w = C.gridToWorld(b.gx, b.gz);
    const node = M.createBuildingMesh(scene, b.type, b.dir || 0, false);
    node.position.set(w.x, 0, w.z);
    runtime.buildingMeshes.set(key, node);
  }

  function removeBuildingMesh3D(gx, gz) {
    const key = S.bKey(gx, gz);
    const node = runtime.buildingMeshes.get(key);
    if (node) {
      node.dispose();
      runtime.buildingMeshes.delete(key);
    }
    const itemInst = runtime.beltItemMeshes.get(key);
    if (itemInst) {
      itemInst.dispose();
      runtime.beltItemMeshes.delete(key);
    }
  }

  // --- BUDOWANIE, OBRACANIE I ROZBIÓRKA ---
  function setGhostTool(toolId) {
    input.selectedTool = toolId;
    if (input.ghostMesh) {
      input.ghostMesh.dispose();
      input.ghostMesh = null;
      input.ghostType = null;
    }
    if (toolId && toolId !== 'delete') {
      input.ghostMesh = M.createBuildingMesh(scene, toolId, input.buildDir, true);
      input.ghostType = toolId;
      input.ghostMesh.setEnabled(false);
    }
    refreshBuildBar();
    const def = toolId ? C.BUILDING_MAP[toolId] : null;
    el('buildHintBar').textContent = def
      ? `${def.icon} ${def.name}: ${def.desc}`
      : 'Tryb bojowy: LPM strzał z działka Mecha • PPM ręczny laser górniczy i naprawa.';
  }

  function rotateBuildDirection() {
    input.buildDir = (input.buildDir + 1) % 4;
    const d = C.DIRS[input.buildDir];
    el('btnRotateDir').textContent = `🔄 Kierunek: ${d.label}`;
    if (input.ghostMesh) {
      input.ghostMesh.rotation.y = d.angle;
    }
  }

  function tryApplyToolAt(gx, gz, forceDir = null) {
    if (!input.selectedTool || state.gameOver) return false;
    const dirToUse = forceDir !== null ? forceDir : input.buildDir;
    const check = S.checkPlacement(state, input.selectedTool, gx, gz);

    if (!check.ok) return false;

    const key = S.bKey(gx, gz);
    if (input.selectedTool === 'delete') {
      const existing = state.buildings[key];
      if (!existing) return false;
      const def = C.BUILDING_MAP[existing.type];
      if (def) S.refundCost(state, def.cost, 0.6);
      delete state.buildings[key];
      removeBuildingMesh3D(gx, gz);
      S.recalcPowerAndFlow(state, runtime);
      M.Audio.demolish();
      if (input.inspectedKey === key) input.inspectedKey = null;
      persistLocal();
      return true;
    }

    if (check.rotateOnly) {
      const b = state.buildings[key];
      if (b.dir === dirToUse) return false;
      b.dir = dirToUse;
      const mesh = runtime.buildingMeshes.get(key);
      if (mesh) mesh.rotation.y = C.DIRS[dirToUse].angle;
      M.Audio.build();
      return true;
    }

    const def = C.BUILDING_MAP[input.selectedTool];
    S.payCost(state, def.cost);
    const maxHp = S.getBuildingMaxHp(state, def.id);
    const newBld = {
      type: def.id,
      gx,
      gz,
      dir: def.rotatable ? dirToUse : 0,
      hp: maxHp,
      maxHp,
      ammo: def.ammoMax ? Math.min(6, def.ammoMax) : 0,
      ammoType: def.ammoTypes ? def.ammoTypes[0] : null,
      timer: 0,
      cd: 0
    };
    state.buildings[key] = newBld;
    addBuildingMesh3D(newBld);
    S.recalcPowerAndFlow(state, runtime);
    M.Audio.build();
    input.inspectedKey = key;
    persistLocal();
    return true;
  }

  // --- RUCH MECHA, LASER GÓRNICZO-NAPRAWCZY I DZIAŁKO ---
  function updateMechAndActions(dt) {
    let rawX = input.joyX;
    let rawY = input.joyY;
    if (input.keys['KeyW'] || input.keys['ArrowUp']) rawY += 1;
    if (input.keys['KeyS'] || input.keys['ArrowDown']) rawY -= 1;
    if (input.keys['KeyD'] || input.keys['ArrowRight']) rawX += 1;
    if (input.keys['KeyA'] || input.keys['ArrowLeft']) rawX -= 1;

    const camAngle = -Math.PI / 2 + input.camQuarter * (Math.PI / 2);
    const fwdX = -Math.cos(camAngle);
    const fwdZ = -Math.sin(camAngle);
    const rightX = fwdZ;
    const rightZ = -fwdX;

    let moveX = rightX * rawX + fwdX * rawY;
    let moveZ = rightZ * rawX + fwdZ * rawY;
    const moveLen = Math.hypot(moveX, moveZ);

    if (moveLen > 0.05) {
      moveX /= moveLen;
      moveZ /= moveLen;
      const step = C.MECH.speed * Math.min(1, moveLen) * dt;
      const limit = (C.GRID_SIZE * C.TILE_SIZE) / 2 - 1.2;

      const tryPos = (nx, nz) => {
        const g = C.worldToGrid(nx, nz);
        if (!S.inBounds(g.gx, g.gz)) return false;
        if (state.terrain[S.idx(g.gx, g.gz)] === 'rock') return false;
        if (S.isCoreTile(g.gx, g.gz)) return false;
        const b = state.buildings[S.bKey(g.gx, g.gz)];
        if (b && b.type !== 'belt') return false;
        return true;
      };

      const candX = Math.max(-limit, Math.min(limit, state.mech.x + moveX * step));
      const candZ = Math.max(-limit, Math.min(limit, state.mech.z + moveZ * step));
      if (tryPos(candX, state.mech.z)) state.mech.x = candX;
      if (tryPos(state.mech.x, candZ)) state.mech.z = candZ;
      state.mech.angle = Math.atan2(moveX, moveZ);
    }

    if (input.hoverGrid && !moveLen) {
      state.mech.angle = Math.atan2(input.hoverGrid.wx - state.mech.x, input.hoverGrid.wz - state.mech.z);
    }

    if (state.mech.gunCd > 0) state.mech.gunCd = Math.max(0, state.mech.gunCd - dt);

    // Strzał z działka pokładowego Mecha
    const wantsShoot = (input.lmbDown && !input.selectedTool) || input.mobShooting;
    if (wantsShoot && state.mech.gunCd <= 0) {
      const wepMult = 1 + (state.tech.mechWeapons || 0) * 0.28;
      let target = null;
      const aimX = input.hoverGrid && !input.mobShooting ? input.hoverGrid.wx : state.mech.x;
      const aimZ = input.hoverGrid && !input.mobShooting ? input.hoverGrid.wz : state.mech.z;
      let bestScore = Infinity;

      for (const en of state.enemies) {
        const dMech = Math.hypot(en.x - state.mech.x, en.z - state.mech.z);
        if (dMech > C.MECH.gunRange) continue;
        const dAim = Math.hypot(en.x - aimX, en.z - aimZ);
        if (dAim < bestScore) {
          bestScore = dAim;
          target = en;
        }
      }

      if (target) {
        state.mech.angle = Math.atan2(target.x - state.mech.x, target.z - state.mech.z);
        state.mech.gunCd = C.MECH.gunCooldown / wepMult;
        const dmg = Math.round(C.MECH.gunDamage * wepMult);
        spawnProjectile(state.mech.x, 1.15, state.mech.z, target, 34, dmg, 0, false);
        M.Audio.shootGun();
      }
    }

    // Laser górniczo-naprawczy Mecha
    const wantsMine = (input.rmbDown && !input.selectedTool) || input.mobMining;
    if (wantsMine) {
      const engMult = 1 + (state.tech.mechEngineering || 0) * 0.35;
      const maxR = C.MECH.mineRange + (state.tech.mechEngineering || 0) * 1.2;

      let targetTile = null;
      if (input.hoverGrid && !input.mobMining) {
        const d = Math.hypot(input.hoverGrid.wx - state.mech.x, input.hoverGrid.wz - state.mech.z);
        if (d <= maxR) targetTile = input.hoverGrid;
      }

      if (!targetTile) {
        const mg = C.worldToGrid(state.mech.x, state.mech.z);
        let bestD = maxR;
        for (let dz = -5; dz <= 5; dz++) {
          for (let dx = -5; dx <= 5; dx++) {
            const gx = mg.gx + dx, gz = mg.gz + dz;
            if (!S.inBounds(gx, gz)) continue;
            const w = C.gridToWorld(gx, gz);
            const dist = Math.hypot(w.x - state.mech.x, w.z - state.mech.z);
            if (dist > bestD) continue;
            const b = state.buildings[S.bKey(gx, gz)];
            const ore = state.terrain[S.idx(gx, gz)];
            if ((b && b.hp < b.maxHp) || (ore && ore !== 'rock')) {
              bestD = dist;
              targetTile = { gx, gz, wx: w.x, wz: w.z };
            }
          }
        }
      }

      if (targetTile) {
        state.mech.angle = Math.atan2(targetTile.wx - state.mech.x, targetTile.wz - state.mech.z);
        const p1 = new BABYLON.Vector3(state.mech.x, 1.15, state.mech.z);
        const p2 = new BABYLON.Vector3(targetTile.wx, 0.4, targetTile.wz);
        const b = state.buildings[S.bKey(targetTile.gx, targetTile.gz)];
        const ore = state.terrain[S.idx(targetTile.gx, targetTile.gz)];

        if (b && b.hp < b.maxHp) {
          b.hp = Math.min(b.maxHp, b.hp + C.MECH.repairPerSec * engMult * dt);
          spawnBeam(p1, p2, 'green', 0.05, 0.11);
          el('mechStatusText').textContent = `🔧 Naprawa: ${C.BUILDING_MAP[b.type].name} (${Math.round((b.hp / b.maxHp) * 100)}%)`;
        } else if (S.isCoreTile(targetTile.gx, targetTile.gz) && state.coreHp < state.coreMaxHp) {
          state.coreHp = Math.min(state.coreMaxHp, state.coreHp + C.MECH.repairPerSec * 0.7 * engMult * dt);
          spawnBeam(p1, p2, 'green', 0.05, 0.13);
          el('mechStatusText').textContent = `🔧 Naprawa Rdzenia Bazy (${Math.round(state.coreHp)} / ${state.coreMaxHp})`;
        } else if (ore && ore !== 'rock') {
          spawnBeam(p1, p2, 'cyan', 0.05, 0.11);
          state.mech.mineProgress += dt * engMult;
          if (state.mech.mineProgress >= C.MECH.mineInterval) {
            state.mech.mineProgress = 0;
            state.resources[ore] += 1;
            M.Audio.mine();
            const rInfo = C.RESOURCES[ore];
            el('mechStatusText').textContent = `⛏️ Wydobyto ręcznie: +1 ${rInfo.icon} ${rInfo.name}`;
          }
        }
      }
    }

    if (mechMesh) {
      mechMesh.position.set(state.mech.x, 0, state.mech.z);
      if (mechMesh.metadata && mechMesh.metadata.torsoNode) {
        mechMesh.metadata.torsoNode.rotation.y = state.mech.angle;
      }
    }
  }

  // --- AKTUALIZACJA WIZUALNA 3D CO KLATKĘ ---
  const simCallbacks = {
    onEnemySpawned(enemy) {
      const m = M.createEnemyMesh(scene, enemy.kind);
      m.position.set(enemy.x, 0, enemy.z);
      m.getChildMeshes().forEach(cm => { cm.isPickable = false; });
      runtime.enemyMeshes.set(enemy.id, m);
    },
    onEnemyKilled(enemy) {
      const m = runtime.enemyMeshes.get(enemy.id);
      if (m) { m.dispose(); runtime.enemyMeshes.delete(enemy.id); }
      spawnExplosion(enemy.x, 0.6, enemy.z, 'enemyScout', 9);
      M.Audio.explosion();
    },
    onBeltItemTransferred(belt) {
      const key = S.bKey(belt.gx, belt.gz);
      const inst = runtime.beltItemMeshes.get(key);
      if (inst) { inst.dispose(); runtime.beltItemMeshes.delete(key); }
    },
    onTurretFire(b, wPos, target, finalDmg, def) {
      if (b.type === 'turret_laser') {
        spawnBeam(
          new BABYLON.Vector3(wPos.x, 1.55, wPos.z),
          new BABYLON.Vector3(target.x, 0.6, target.z),
          'cyan',
          0.12,
          0.15
        );
        S.damageEnemy(state, target, finalDmg, simCallbacks);
        M.Audio.shootLaser();
      } else if (b.type === 'turret_artillery') {
        spawnProjectile(wPos.x, 1.5, wPos.z, target, 19, finalDmg, def.splashRadius || 4.0, true);
        M.Audio.shootArt();
      } else {
        spawnProjectile(wPos.x, 1.1, wPos.z, target, 32, finalDmg, 0, false);
        M.Audio.shootGun();
      }
    },
    onBuildingDestroyed(b) {
      const w = C.gridToWorld(b.gx, b.gz);
      removeBuildingMesh3D(b.gx, b.gz);
      spawnExplosion(w.x, 0.7, w.z, 'copper', 12);
      M.Audio.explosion();
    },
    onWaveStarted(waveNum) {
      M.Audio.waveAlert();
      showBanner(`⚠️ FALA ${waveNum} NADCIĄGA Z KRAWĘDZI SEKTORA!`);
    },
    onWaveCleared(clearedWave) {
      persistLocal();
      if (clearedWave >= 10 && !state.victoryReached) {
        state.victoryReached = true;
        submitHubScore('win');
        openEndModal(true);
      } else {
        showBanner(`✅ Fala ${clearedWave} odparta! Przygotuj obronę na kolejną.`);
      }
    },
    onCoreHit() {
      showBanner('🚨 UWAGA! RDZEŃ BAZY JEST ATAKOWANY!', 1500);
    },
    onGameOver() {
      submitHubScore('loss');
      openEndModal(false);
    }
  };

  function updateVisuals3D(dt, timeSec) {
    if (coreMesh && coreMesh.metadata) {
      coreMesh.metadata.orb.rotation.y += 1.4 * dt;
      coreMesh.metadata.ring.rotation.z = Math.sin(timeSec * 2) * 0.25;
      coreMesh.metadata.ring.rotation.y -= 0.9 * dt;
    }

    for (const [key, b] of Object.entries(state.buildings)) {
      const node = runtime.buildingMeshes.get(key);
      if (node && node.metadata) {
        if (node.metadata.rotor) {
          const spd = b.type === 'reactor' && b.fuelTimer > 0 ? 5.5 : 2.6;
          node.metadata.rotor.rotation.y += spd * dt;
        }
        if (node.metadata.head && typeof b.aimAngle === 'number') {
          node.metadata.head.rotation.y = b.aimAngle - (node.rotation.y || 0);
        }
      }

      if (b.type === 'belt') {
        let inst = runtime.beltItemMeshes.get(key);
        if (b.item) {
          if (!inst || inst._resType !== b.item.res) {
            if (inst) inst.dispose();
            inst = M.createBeltItemInstance(b.item.res, key);
            inst._resType = b.item.res;
            runtime.beltItemMeshes.set(key, inst);
          }
          const w = C.gridToWorld(b.gx, b.gz);
          const d = C.DIRS[b.dir || 0];
          const offset = (b.item.progress - 0.5) * C.TILE_SIZE;
          inst.position.set(w.x + d.dx * offset, 0.32, w.z + d.dz * offset);
        } else if (inst) {
          inst.dispose();
          runtime.beltItemMeshes.delete(key);
        }
      }
    }

    for (const en of state.enemies) {
      const m = runtime.enemyMeshes.get(en.id);
      if (m) {
        m.position.set(en.x, 0, en.z);
        m.rotation.y = en.angle;
      }
    }

    for (let i = runtime.projectiles.length - 1; i >= 0; i--) {
      const p = runtime.projectiles[i];
      p.ttl -= dt;
      if (p.target && p.target.hp > 0 && !p.isArtillery) {
        p.tx = p.target.x;
        p.tz = p.target.z;
      }
      const dx = p.tx - p.x;
      const dz = p.tz - p.z;
      const dist = Math.hypot(dx, dz);
      const step = p.speed * dt;

      if (dist <= step || p.ttl <= 0) {
        if (p.splash > 0) {
          spawnExplosion(p.tx, 0.6, p.tz, 'copper', 14);
          M.Audio.explosion();
          const snapshot = [...state.enemies];
          for (const en of snapshot) {
            if (Math.hypot(en.x - p.tx, en.z - p.tz) <= p.splash) {
              S.damageEnemy(state, en, p.dmg, simCallbacks);
            }
          }
        } else if (p.target && p.target.hp > 0) {
          S.damageEnemy(state, p.target, p.dmg, simCallbacks);
        }
        p.mesh.dispose();
        runtime.projectiles.splice(i, 1);
      } else {
        p.x += (dx / dist) * step;
        p.z += (dz / dist) * step;
        const arcY = p.isArtillery ? Math.sin(Math.min(1, dist / 14) * Math.PI) * 2.6 : 0;
        p.mesh.position.set(p.x, p.y + arcY, p.z);
      }
    }

    for (let i = runtime.fxBeams.length - 1; i >= 0; i--) {
      runtime.fxBeams[i].ttl -= dt;
      if (runtime.fxBeams[i].ttl <= 0) {
        runtime.fxBeams[i].mesh.dispose();
        runtime.fxBeams.splice(i, 1);
      }
    }

    for (let i = runtime.particles.length - 1; i >= 0; i--) {
      const pt = runtime.particles[i];
      pt.ttl -= dt;
      pt.mesh.position.x += pt.vx * dt;
      pt.mesh.position.y += pt.vy * dt;
      pt.mesh.position.z += pt.vz * dt;
      pt.vy -= 18 * dt;
      if (pt.ttl <= 0) {
        pt.mesh.dispose();
        runtime.particles.splice(i, 1);
      }
    }

    if (input.ghostMesh) {
      if (input.hoverGrid && input.selectedTool && input.selectedTool !== 'delete') {
        input.ghostMesh.setEnabled(true);
        input.ghostMesh.position.set(input.hoverGrid.wx, 0, input.hoverGrid.wz);
        const check = S.checkPlacement(state, input.selectedTool, input.hoverGrid.gx, input.hoverGrid.gz);
        M.setGhostValid(input.ghostMesh, check.ok);
      } else {
        input.ghostMesh.setEnabled(false);
      }
    }

    if (camera) {
      const targetAlpha = -Math.PI / 2 + input.camQuarter * (Math.PI / 2);
      camera.alpha += (targetAlpha - camera.alpha) * Math.min(1, 10 * dt);
      camera.radius += (input.camZoom - camera.radius) * Math.min(1, 10 * dt);
      camera.target.x += (state.mech.x - camera.target.x) * Math.min(1, 8 * dt);
      camera.target.z += (state.mech.z - camera.target.z) * Math.min(1, 8 * dt);
    }
  }

  // --- INTERFEJS HUD, PASEK BUDOWY I LABORATORIUM BADAŃ ---
  function refreshBuildBar() {
    const wrap = el('buildBar');
    if (!wrap) return;
    wrap.innerHTML = C.BUILDINGS.map(b => {
      const active = input.selectedTool === b.id ? 'active' : '';
      const afford = b.id === 'delete' || S.canAfford(state, b.cost);
      const cls = `tool-btn ${active} ${afford ? '' : 'unaffordable'}`;
      const costParts = [];
      if (b.cost.iron) costParts.push(`${b.cost.iron}🔩`);
      if (b.cost.copper) costParts.push(`${b.cost.copper}🟠`);
      if (b.cost.crystal) costParts.push(`${b.cost.crystal}💎`);
      const costTxt = b.id === 'delete' ? 'Zwrot 60%' : costParts.join(' ');
      return `
        <button class="${cls}" data-tool="${b.id}">
          <span class="tool-key">${b.key.toUpperCase()}</span>
          <span class="tool-icon">${b.icon}</span>
          <span class="tool-name">${b.name}</span>
          <span class="tool-cost">${costTxt}</span>
        </button>`;
    }).join('');

    wrap.querySelectorAll('[data-tool]').forEach(btn => {
      btn.addEventListener('click', () => {
        const tid = btn.getAttribute('data-tool');
        setGhostTool(input.selectedTool === tid ? null : tid);
      });
    });
  }

  function updateTopHud() {
    if (!state) return;
    el('resIron').textContent = String(state.resources.iron);
    el('resCopper').textContent = String(state.resources.copper);
    el('resCrystal').textContent = String(state.resources.crystal);

    const hpPct = Math.max(0, Math.min(100, (state.coreHp / state.coreMaxHp) * 100));
    el('hudCoreBar').style.width = `${hpPct}%`;
    el('hudCoreHp').textContent = `${Math.round(state.coreHp)} / ${state.coreMaxHp}`;

    const pPill = el('hudPowerPill');
    el('hudPowerText').textContent = `${state.power.gen} / ${state.power.use} MW`;
    pPill.className = 'res-pill ' + (
      state.power.use > state.power.gen ? 'power-low'
        : (state.power.use > state.power.gen * 0.85 ? 'power-warn' : 'power-ok')
    );

    el('hudWaveNum').textContent = String(state.wave);
    if (state.waveActive) {
      const rem = state.enemies.length + state.spawnQueue.length;
      el('hudWaveTimer').textContent = `Wrogowie: ${rem}`;
      el('btnNextWave').disabled = true;
    } else {
      const sec = Math.max(0, Math.ceil(state.waveTimer));
      const mm = String(Math.floor(sec / 60)).padStart(2, '0');
      const ss = String(sec % 60).padStart(2, '0');
      el('hudWaveTimer').textContent = `${mm}:${ss}`;
      el('btnNextWave').disabled = false;
    }

    document.querySelectorAll('.tool-btn[data-tool]').forEach(btn => {
      const tid = btn.getAttribute('data-tool');
      if (tid === 'delete') return;
      const def = C.BUILDING_MAP[tid];
      btn.classList.toggle('unaffordable', !S.canAfford(state, def.cost));
    });

    const insp = el('inspectorPanel');
    const b = input.inspectedKey ? state.buildings[input.inspectedKey] : null;
    if (!b) {
      insp.style.display = 'none';
    } else {
      const def = C.BUILDING_MAP[b.type];
      insp.style.display = 'block';
      el('inspTitle').textContent = `${def.icon} ${def.name}`;
      el('inspHp').textContent = `${Math.round(b.hp)} / ${b.maxHp} HP`;
      const lines = [];
      if (def.powerUse > 0) {
        lines.push(`Zasilanie: ${b.powered ? `⚡ Aktywne (${Math.round(state.power.eff * 100)}%)` : '❌ Brak sieci MW'}`);
      } else if (b.type === 'miner') {
        lines.push(`Tryb wiertła: ${b.powered ? '⚡ Doładowane (+60%)' : 'Standardowe (podłącz Słup ⚡)'}`);
      }
      if (def.ammoMax > 0) {
        const aRes = b.ammoType ? C.RESOURCES[b.ammoType] : null;
        lines.push(`Magazynek: ${b.ammo || 0} / ${def.ammoMax} ${aRes ? aRes.icon : ''}`);
      }
      if (b.type === 'reactor') {
        lines.push(`Kryształ 💎: ${b.fuelTimer > 0 ? `🔥 Dopalacz +105 MW (${Math.ceil(b.fuelTimer)}s)` : 'Bazowe +50 MW (podaj 💎 taśmą)'}`);
      }
      el('inspBody').innerHTML = lines.join('<br/>') || def.desc;
    }
  }

  function renderTechModal() {
    const wrap = el('techListWrap');
    wrap.innerHTML = C.TECH_TREE.map(t => {
      const lvl = state.tech[t.id] || 0;
      const isMax = lvl >= t.maxLvl;
      const cost = C.getTechCost(t, lvl);
      const afford = !isMax && S.canAfford(state, cost);
      const costStr = isMax
        ? 'MAKSYMALNY POZIOM'
        : `${cost.iron}🔩 ${cost.copper}🟠 ${cost.crystal ? cost.crystal + '💎' : ''}`;

      return `
        <div class="tech-card">
          <div>
            <h4><span>${t.name}</span><span class="tech-lvl">Poz. ${lvl} / ${t.maxLvl}</span></h4>
            <p class="tech-desc">${t.desc}</p>
          </div>
          <div class="tech-foot">
            <span class="tech-cost">${costStr}</span>
            <button class="btn btn-small ${afford ? 'btn-accent' : ''}" data-buy-tech="${t.id}" ${afford ? '' : 'disabled'}>
              ${isMax ? '✓ Gotowe' : 'Zbadaj'}
            </button>
          </div>
        </div>`;
    }).join('');

    wrap.querySelectorAll('[data-buy-tech]').forEach(btn => {
      btn.addEventListener('click', () => {
        const tid = btn.getAttribute('data-buy-tech');
        const tech = C.TECH_TREE.find(x => x.id === tid);
        const lvl = state.tech[tid] || 0;
        if (!tech || lvl >= tech.maxLvl) return;
        const cost = C.getTechCost(tech, lvl);
        if (!S.canAfford(state, cost)) return;

        S.payCost(state, cost);
        state.tech[tid] = lvl + 1;

        if (tid === 'structuralArmor') {
          state.coreMaxHp = 1000 + state.tech.structuralArmor * 300;
          state.coreHp = Math.min(state.coreMaxHp, state.coreHp + 300);
          for (const b of Object.values(state.buildings)) {
            const newMax = S.getBuildingMaxHp(state, b.type);
            b.hp += Math.max(0, newMax - b.maxHp);
            b.maxHp = newMax;
          }
        }
        S.recalcPowerAndFlow(state, runtime);
        M.Audio.upgrade();
        persistLocal();
        renderTechModal();
        updateTopHud();
      });
    });
  }

  // --- ZAPIS LOKALNY, MOSTEK CHMURY ANDREW HUB I RANKING ---
  function persistLocal() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  function calcScorePoints() {
    const survived = Math.max(0, state.wave - 1);
    return survived * 250 + state.kills * 12 + Math.round(state.coreHp * 0.2);
  }

  async function submitHubScore(resultKind) {
    if (input.scoreSubmitted) return;
    const pts = calcScorePoints();
    if (pts <= 0) return;
    input.scoreSubmitted = true;

    const prevBest = Number(localStorage.getItem(BEST_KEY) || 0);
    if (pts > prevBest) {
      try { localStorage.setItem(BEST_KEY, String(pts)); } catch (_) {}
    }

    if (window.parent && typeof window.parent.saveGameScore === 'function') {
      try {
        await window.parent.saveGameScore('outpost3d', 'survival', resultKind, pts, {
          wavesSurvived: Math.max(0, state.wave - 1),
          kills: state.kills
        });
      } catch (_) {}
    }
  }

  function openEndModal(isVictory) {
    const pts = calcScorePoints();
    el('endModalTitle').textContent = isVictory
      ? '🏆 Sektor Obronił 10 Fal!'
      : '💥 Rdzeń Bazy Zniszczony!';
    el('endModalSummary').textContent =
      `Przetrwano fal: ${Math.max(0, state.wave - 1)} • Zniszczone jednostki: ${state.kills} • Wynik rankingowy: ${pts} pkt`;
    el('btnContinueEndless').style.display = isVictory ? 'inline-flex' : 'none';
    el('endModal').style.display = 'flex';
  }

  function resetMission() {
    try { localStorage.removeItem(SAVE_KEY); } catch (_) {}
    if (window.parent && typeof window.parent.clearHubSession === 'function') {
      try { window.parent.clearHubSession('outpost3d'); } catch (_) {}
    }
    input.scoreSubmitted = false;
    input.inspectedKey = null;
    setGhostTool(null);
    el('endModal').style.display = 'none';
    state = S.createNewState();
    rebuildWorld3D();
    persistLocal();
    showBanner('🤖 Nowy sektor zainicjowany — zbuduj ekstraktory i obronę Rdzenia!');
  }

  // Mostek zapisu hybrydowego PC <-> Telefon w Andrew Hub
  window.__hubBridge = {
    read: function () {
      if (!state) return null;
      const bCount = Object.keys(state.buildings).length;
      const hasProgress = bCount > 0 || state.wave > 1 || state.kills > 0;
      return {
        finished: Boolean(state.gameOver),
        active: hasProgress && !state.gameOver,
        summary: `Fala ${state.wave} • Budynki: ${bCount} • Rdzeń: ${Math.round(state.coreHp)} HP`,
        payload: {
          state: JSON.parse(JSON.stringify(state))
        }
      };
    },
    restore: function (_, data) {
      if (!data || !data.state || !scene) return false;
      state = JSON.parse(JSON.stringify(data.state));
      input.scoreSubmitted = false;
      setGhostTool(null);
      rebuildWorld3D();
      showBanner(`💾 Wczytano posterunek z chmury (Fala ${state.wave})`);
      return true;
    }
  };

  // --- OBSŁUGA ZDARZEŃ MYSZY, KLAWIATURY, DOTYKU I MOTYWÓW ---
  function updateHoverFromPointer() {
    if (!scene || !groundMesh) return;
    const pick = scene.pick(scene.pointerX, scene.pointerY, (m) => m === groundMesh);
    if (pick && pick.hit && pick.pickedPoint) {
      const g = C.worldToGrid(pick.pickedPoint.x, pick.pickedPoint.z);
      if (S.inBounds(g.gx, g.gz)) {
        if (input.hoverGrid && input.hoverGrid.gx === g.gx && input.hoverGrid.gz === g.gz) {
          return;
        }
        const w = C.gridToWorld(g.gx, g.gz);
        input.hoverGrid = { gx: g.gx, gz: g.gz, wx: w.x, wz: w.z };

        const terr = state.terrain[S.idx(g.gx, g.gz)];
        const b = state.buildings[S.bKey(g.gx, g.gz)];
        let desc = `Pole [${g.gx}, ${g.gz}]`;
        if (S.isCoreTile(g.gx, g.gz)) desc += ' • 🛡️ Rdzeń Bazy (wprowadź tu taśmociągi)';
        else if (b) desc += ` • ${C.BUILDING_MAP[b.type].icon} ${C.BUILDING_MAP[b.type].name}`;
        else if (terr === 'rock') desc += ' • 🪨 Skała nieprzekraczalna';
        else if (terr) desc += ` • Złoże: ${C.RESOURCES[terr].icon} ${C.RESOURCES[terr].name}`;
        else desc += ' • Pusty teren budowlany';
        el('tileScannerText').textContent = desc;
        return;
      }
    }
    input.hoverGrid = null;
  }

  function bindEvents() {
    // Odsunięcie górnego paska od przycisków powrotu / pełnego ekranu w iframe Andrew Hub
    if (window.self !== window.top) {
      document.documentElement.classList.add('in-hub');
    }

    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    let lastPickX = -999;
    let lastPickY = -999;

    canvas.addEventListener('pointermove', () => {
      if (Math.abs(scene.pointerX - lastPickX) + Math.abs(scene.pointerY - lastPickY) < 3) return;
      lastPickX = scene.pointerX;
      lastPickY = scene.pointerY;

      updateHoverFromPointer();
      // Przeciąganie linii taśmociągów lub murów z automatycznym kierunkiem
      if (input.lmbDown && input.hoverGrid && input.selectedTool) {
        const cur = input.hoverGrid;
        if (!input.lastDragGrid || cur.gx !== input.lastDragGrid.gx || cur.gz !== input.lastDragGrid.gz) {
          let autoDir = null;
          if (input.selectedTool === 'belt' && input.lastDragGrid) {
            const dx = cur.gx - input.lastDragGrid.gx;
            const dz = cur.gz - input.lastDragGrid.gz;
            const match = C.DIRS.find(d => d.dx === dx && d.dz === dz);
            if (match) {
              autoDir = match.id;
              input.buildDir = match.id;
              el('btnRotateDir').textContent = `🔄 Kierunek: ${match.label}`;
              if (input.ghostMesh) input.ghostMesh.rotation.y = match.angle;
              tryApplyToolAt(input.lastDragGrid.gx, input.lastDragGrid.gz, match.id);
            }
          }
          tryApplyToolAt(cur.gx, cur.gz, autoDir);
          input.lastDragGrid = { gx: cur.gx, gz: cur.gz };
        }
      }
    });

    canvas.addEventListener('pointerdown', (e) => {
      updateHoverFromPointer();
      if (e.button === 2) {
        if (input.selectedTool) {
          setGhostTool(null);
        } else {
          input.rmbDown = true;
        }
        return;
      }
      if (e.button === 0) {
        input.lmbDown = true;
        if (input.hoverGrid) {
          if (input.selectedTool) {
            tryApplyToolAt(input.hoverGrid.gx, input.hoverGrid.gz);
            input.lastDragGrid = { gx: input.hoverGrid.gx, gz: input.hoverGrid.gz };
          } else {
            const key = S.bKey(input.hoverGrid.gx, input.hoverGrid.gz);
            input.inspectedKey = state.buildings[key] ? key : null;
          }
        }
      }
    });

    window.addEventListener('pointerup', (e) => {
      if (e.button === 0) { input.lmbDown = false; input.lastDragGrid = null; }
      if (e.button === 2) { input.rmbDown = false; }
    });

    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      input.camZoom = Math.max(13, Math.min(44, input.camZoom + Math.sign(e.deltaY) * 2.2));
    }, { passive: false });

    window.addEventListener('keydown', (e) => {
      input.keys[e.code] = true;
      const k = e.key.toLowerCase();
      if (k === 'r') rotateBuildDirection();
      else if (k === 'q') input.camQuarter -= 1;
      else if (k === 'e') input.camQuarter += 1;
      else if (k === 't') {
        const m = el('techModal');
        if (m.style.display === 'none') { renderTechModal(); m.style.display = 'flex'; }
        else m.style.display = 'none';
      } else if (k === 'h') {
        const hm = el('helpModal');
        hm.style.display = hm.style.display === 'none' ? 'flex' : 'none';
      } else if (k === 'm') {
        el('btnToggleSound').click();
      } else if (e.key === 'Escape') {
        setGhostTool(null);
        el('techModal').style.display = 'none';
        el('helpModal').style.display = 'none';
      } else {
        const found = C.BUILDINGS.find(b => b.key === k);
        if (found) setGhostTool(input.selectedTool === found.id ? null : found.id);
      }
    });

    window.addEventListener('keyup', (e) => {
      input.keys[e.code] = false;
    });

    el('btnRotateDir').addEventListener('click', rotateBuildDirection);
    el('btnNextWave').addEventListener('click', () => {
      S.triggerNextWave(state, true);
      simCallbacks.onWaveStarted(state.wave);
      updateTopHud();
    });
    el('btnOpenTech').addEventListener('click', () => {
      renderTechModal();
      el('techModal').style.display = 'flex';
    });
    el('btnCloseTech').addEventListener('click', () => { el('techModal').style.display = 'none'; });
    el('btnToggleCam').addEventListener('click', () => { input.camQuarter += 1; });
    el('btnToggleSound').addEventListener('click', () => {
      const next = !M.Audio.isEnabled();
      M.Audio.setEnabled(next);
      el('btnToggleSound').textContent = next ? '🔊' : '🔇';
    });
    el('btnHelp').addEventListener('click', () => { el('helpModal').style.display = 'flex'; });
    el('btnCloseHelp').addEventListener('click', () => { el('helpModal').style.display = 'none'; });
    el('btnResetGame').addEventListener('click', () => {
      if (confirm('Rozpocząć nową misję na świeżo wygenerowanej mapie?')) resetMission();
    });
    el('btnContinueEndless').addEventListener('click', () => {
      state.endless = true;
      el('endModal').style.display = 'none';
    });
    el('btnRestartEnd').addEventListener('click', resetMission);

    // Wirtualny dżojstik i przyciski mobilne
    const joyZone = el('joyZone');
    const joyStick = el('joyStick');
    let joyPtr = null;

    const updateJoy = (clientX, clientY) => {
      const rect = joyZone.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const maxR = 34;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxR) { dx = (dx / dist) * maxR; dy = (dy / dist) * maxR; }
      joyStick.style.transform = `translate(${dx}px, ${dy}px)`;
      input.joyX = dx / maxR;
      input.joyY = -dy / maxR;
    };

    joyZone.addEventListener('pointerdown', (e) => {
      joyPtr = e.pointerId;
      joyZone.setPointerCapture(e.pointerId);
      updateJoy(e.clientX, e.clientY);
    });
    joyZone.addEventListener('pointermove', (e) => {
      if (e.pointerId === joyPtr) updateJoy(e.clientX, e.clientY);
    });
    const resetJoy = (e) => {
      if (e.pointerId === joyPtr) {
        joyPtr = null;
        joyStick.style.transform = 'translate(0px, 0px)';
        input.joyX = 0;
        input.joyY = 0;
      }
    };
    joyZone.addEventListener('pointerup', resetJoy);
    joyZone.addEventListener('pointercancel', resetJoy);

    const bindHoldBtn = (id, prop) => {
      const b = el(id);
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); input[prop] = true; });
      b.addEventListener('pointerup', () => { input[prop] = false; });
      b.addEventListener('pointerleave', () => { input[prop] = false; });
    };
    bindHoldBtn('btnMobMine', 'mobMining');
    bindHoldBtn('btnMobShoot', 'mobShooting');
    el('btnMobRotate').addEventListener('click', rotateBuildDirection);
    el('btnMobCancel').addEventListener('click', () => setGhostTool(null));

    // Bezpieczny mostek motywów Andrew Hub (bez pętli zwrotnej MutationObserver!)
    let appliedTheme = null;
    const syncTheme = (forcedTheme) => {
      const th = (typeof forcedTheme === 'string' && forcedTheme)
        ? forcedTheme
        : (document.body.getAttribute('data-hub-theme')
          || document.documentElement.getAttribute('data-hub-theme')
          || 'dark');

      if (th === appliedTheme) return;
      appliedTheme = th;

      if (document.documentElement.getAttribute('data-hub-theme') !== th) {
        document.documentElement.setAttribute('data-hub-theme', th);
      }
      M.applyTheme(scene, th);
    };
    syncTheme();

    // Obserwujemy wyłącznie body (gdzie app.js Huba ustawia motyw), a zapisujemy na documentElement z blokadą zmiany
    const obs = new MutationObserver(() => syncTheme());
    obs.observe(document.body, { attributes: true, attributeFilter: ['data-hub-theme'] });
    window.addEventListener('message', (ev) => {
      if (ev.data && ev.data.type === 'HUB_THEME_SYNC' && ev.data.theme) {
        syncTheme(ev.data.theme);
      }
    });
  }

  // --- START SILNIKA BABYLON.JS ---
  function init() {
    try {
      if (typeof BABYLON === 'undefined') {
        throw new Error('Nie udało się załadować biblioteki Babylon.js z CDN.');
      }

      engine = new BABYLON.Engine(canvas, true, { powerPreference: 'high-performance' });
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      engine.setHardwareScalingLevel(1 / dpr);

      scene = new BABYLON.Scene(engine);
      scene.fogMode = BABYLON.Scene.FOGMODE_LINEAR;
      scene.fogStart = 48;
      scene.fogEnd = 96;

      camera = new BABYLON.ArcRotateCamera('isoCam', -Math.PI / 2, 0.88, input.camZoom, BABYLON.Vector3.Zero(), scene);

      const hemi = new BABYLON.HemisphericLight('hemi', new BABYLON.Vector3(0.2, 1, 0.1), scene);
      hemi.intensity = 0.78;
      hemi.groundColor = new BABYLON.Color3(0.12, 0.16, 0.24);

      const dirLight = new BABYLON.DirectionalLight('sun', new BABYLON.Vector3(-0.6, -1, -0.45), scene);
      dirLight.intensity = 0.75;

      M.initMaterials(scene);
      groundMesh = M.createGround(scene);
      groundMesh.computeWorldMatrix(true);
      groundMesh.freezeWorldMatrix();

      let loaded = null;
      try {
        const raw = localStorage.getItem(SAVE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && !parsed.gameOver && parsed.terrain) loaded = parsed;
        }
      } catch (_) {}

      state = loaded || S.createNewState();
      camera.target.set(state.mech.x, 0, state.mech.z);

      rebuildWorld3D();
      bindEvents();

      el('loadingOverlay').style.display = 'none';

      let hudAcc = 0;
      let elapsed = 0;
      scene.onBeforeRenderObservable.add(() => {
        const dt = Math.min(0.05, engine.getDeltaTime() / 1000);
        elapsed += dt;

        if (!state.gameOver) {
          updateMechAndActions(dt);
          S.stepSimulation(state, runtime, dt, simCallbacks);
        }
        updateVisuals3D(dt, elapsed);

        hudAcc += dt;
        input.saveTimer += dt;
        if (hudAcc >= 0.12) {
          hudAcc = 0;
          updateTopHud();
        }
        if (input.saveTimer >= 6.0 && !state.gameOver) {
          input.saveTimer = 0;
          persistLocal();
        }
      });

      engine.runRenderLoop(() => {
        scene.render();
      });

      window.addEventListener('resize', () => {
        engine.resize();
      });
    } catch (err) {
      console.error('Posterunek 3D init error:', err);
      if (el('loadingText')) {
        el('loadingText').textContent = 'Błąd uruchamiania WebGL / Babylon.js: ' + (err.message || err);
      }
    }
  }

  const api = { init, resetMission };
  window.OutpostGame = api;
  init();
  return api;
})();
