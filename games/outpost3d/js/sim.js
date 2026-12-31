// Logika świata, generator mapy, taśmociągi, sieć MW, flow-field i fale wrogów dla Posterunek 3D
window.OutpostSim = (function () {
  const C = window.OutpostConfig;
  const CORE_MIN = 18; // Rdzeń 3x3 zajmuje kafelki 18, 19, 20 w obu osiach
  const CORE_MAX = 20;

  function idx(gx, gz) {
    return gz * C.GRID_SIZE + gx;
  }

  function inBounds(gx, gz) {
    return gx >= 0 && gz >= 0 && gx < C.GRID_SIZE && gz < C.GRID_SIZE;
  }

  function isCoreTile(gx, gz) {
    return gx >= CORE_MIN && gx <= CORE_MAX && gz >= CORE_MIN && gz <= CORE_MAX;
  }

  // Tworzy świeży stan gry wraz z proceduralną mapą złóż i skał
  function createNewState(seed) {
    const s = seed || Math.floor(Math.random() * 900000 + 100000);
    let rngState = s;
    const rand = () => {
      rngState = (rngState * 1664525 + 1013904223) % 4294967296;
      return rngState / 4294967296;
    };

    const terrain = new Array(C.GRID_SIZE * C.GRID_SIZE).fill(null);

    const placeCluster = (kind, cx, cz, count) => {
      let x = cx, z = cz;
      for (let i = 0; i < count; i++) {
        if (inBounds(x, z) && !isCoreTile(x, z)) {
          const distCore = Math.max(Math.abs(x - 19), Math.abs(z - 19));
          const nearBorder = x <= 1 || z <= 1 || x >= C.GRID_SIZE - 2 || z >= C.GRID_SIZE - 2;
          if (distCore >= 3 && !nearBorder) {
            terrain[idx(x, z)] = kind;
          }
        }
        const d = C.DIRS[Math.floor(rand() * 4)];
        x = Math.max(2, Math.min(C.GRID_SIZE - 3, x + d.dx));
        z = Math.max(2, Math.min(C.GRID_SIZE - 3, z + d.dz));
      }
    };

    // Gwarantowane startowe złoża Żelaza i Miedzi blisko Rdzenia
    placeCluster('iron', 14, 19, 8);
    placeCluster('iron', 24, 21, 8);
    placeCluster('copper', 19, 13, 7);
    placeCluster('copper', 20, 25, 7);

    // Dalsze złoża surowców (w tym Kryształ)
    for (let i = 0; i < 6; i++) {
      placeCluster('iron', Math.floor(4 + rand() * 32), Math.floor(4 + rand() * 32), 7);
    }
    for (let i = 0; i < 5; i++) {
      placeCluster('copper', Math.floor(4 + rand() * 32), Math.floor(4 + rand() * 32), 6);
    }
    placeCluster('crystal', 11, 11, 6);
    placeCluster('crystal', 28, 28, 6);
    placeCluster('crystal', 11, 28, 5);
    placeCluster('crystal', 28, 11, 5);

    // Naturalne formacje skalne urozmaicające obronę
    for (let i = 0; i < 14; i++) {
      const rx = Math.floor(4 + rand() * 32);
      const rz = Math.floor(4 + rand() * 32);
      if (Math.hypot(rx - 19, rz - 19) > 6.5) {
        placeCluster('rock', rx, rz, 4);
      }
    }

    const startPos = C.gridToWorld(19, 16);

    const state = {
      version: 1,
      seed: s,
      resources: { iron: 130, copper: 65, crystal: 0 },
      coreHp: 1000,
      coreMaxHp: 1000,
      wave: 1,
      waveTimer: 75.0,
      waveActive: false,
      spawnQueue: [],
      spawnCooldown: 0,
      kills: 0,
      victoryReached: false,
      endless: false,
      gameOver: false,
      tech: {
        mechWeapons: 0,
        mechEngineering: 0,
        beltSpeed: 0,
        minerSpeed: 0,
        turretPower: 0,
        structuralArmor: 0,
        gridEfficiency: 0
      },
      power: { gen: 20, use: 0, eff: 1.0 },
      mech: {
        x: startPos.x,
        z: startPos.z,
        angle: Math.PI,
        gunCd: 0,
        mineProgress: 0
      },
      terrain,
      buildings: {}, // klucz "gx,gz" -> obiekt budynku
      enemies: [],   // lista aktywnych wrogów
      nextId: 1
    };

    return state;
  }

  function bKey(gx, gz) {
    return `${gx},${gz}`;
  }

  function getBuildingMaxHp(state, type) {
    const def = C.BUILDING_MAP[type];
    if (!def) return 100;
    const armorMult = 1 + (state.tech.structuralArmor || 0) * 0.25;
    return Math.round(def.hp * armorMult);
  }

  function canAfford(state, cost) {
    return (
      state.resources.iron >= (cost.iron || 0) &&
      state.resources.copper >= (cost.copper || 0) &&
      state.resources.crystal >= (cost.crystal || 0)
    );
  }

  function payCost(state, cost) {
    state.resources.iron -= (cost.iron || 0);
    state.resources.copper -= (cost.copper || 0);
    state.resources.crystal -= (cost.crystal || 0);
  }

  function refundCost(state, cost, ratio = 0.6) {
    state.resources.iron += Math.round((cost.iron || 0) * ratio);
    state.resources.copper += Math.round((cost.copper || 0) * ratio);
    state.resources.crystal += Math.round((cost.crystal || 0) * ratio);
  }

  // Walidacja postawienia budynku na kafelku (gx, gz)
  function checkPlacement(state, type, gx, gz) {
    if (!inBounds(gx, gz)) return { ok: false, reason: 'Poza sektorem' };
    if (isCoreTile(gx, gz)) return { ok: false, reason: 'Strefa Rdzenia Bazy' };

    const terr = state.terrain[idx(gx, gz)];
    if (terr === 'rock') return { ok: false, reason: 'Skała blokuje budowę' };

    const existing = state.buildings[bKey(gx, gz)];
    if (type === 'delete') {
      return existing ? { ok: true } : { ok: false, reason: 'Brak budynku do rozbiórki' };
    }

    if (existing) {
      // Pozwól na szybkie obracanie taśmociągu w miejscu bez rozbiórki
      if (existing.type === 'belt' && type === 'belt') return { ok: true, rotateOnly: true };
      return { ok: false, reason: 'Pole zajęte' };
    }

    if (type === 'miner' && (!terr || terr === 'rock')) {
      return { ok: false, reason: 'Ekstraktor wymaga złoża 🔩 / 🟠 / 💎' };
    }

    const wPos = C.gridToWorld(gx, gz);
    const maxRange = C.MECH.buildRange + (state.tech.mechEngineering || 0) * 1.8;
    const distMech = Math.hypot(wPos.x - state.mech.x, wPos.z - state.mech.z);
    if (distMech > maxRange) {
      return { ok: false, reason: 'Podejdź bliżej mechem' };
    }

    const def = C.BUILDING_MAP[type];
    if (!canAfford(state, def.cost)) {
      return { ok: false, reason: 'Brak surowców w Rdzeniu' };
    }

    return { ok: true };
  }

  // Przeliczenie sieci energetycznej MW (BFS od Rdzenia + lokalne klastry)
  function recalcPowerAndFlow(state, runtime) {
    const genMult = 1 + (state.tech.gridEfficiency || 0) * 0.25;
    const nodes = [
      { gx: 19, gz: 19, linkRange: 8.0, powerRadius: 6.5, isCore: true }
    ];

    const bList = Object.values(state.buildings);
    for (const b of bList) {
      b.powered = false;
      const def = C.BUILDING_MAP[b.type];
      if (b.type === 'pylon' || b.type === 'solar' || b.type === 'reactor') {
        nodes.push({
          gx: b.gx,
          gz: b.gz,
          linkRange: def.linkRange || 6.5,
          powerRadius: def.powerRadius || 4.5,
          bld: b
        });
      }
    }

    // Łączymy węzły energetyczne połączone z Rdzeniem (indeks 0)
    const visited = new Set([0]);
    const queue = [0];
    while (queue.length > 0) {
      const curIdx = queue.shift();
      const cur = nodes[curIdx];
      for (let i = 1; i < nodes.length; i++) {
        if (visited.has(i)) continue;
        const other = nodes[i];
        const maxLink = Math.max(cur.linkRange, other.linkRange);
        if (Math.hypot(cur.gx - other.gx, cur.gz - other.gz) <= maxLink) {
          visited.add(i);
          queue.push(i);
        }
      }
    }

    const activeNodes = Array.from(visited).map(i => nodes[i]);

    // Oznacz budynki znajdujące się w promieniu zasilania aktywnych węzłów
    let totalGen = Math.round(20 * genMult); // Rdzeń bazowo daje 20 MW
    let totalUse = 0;

    for (const b of bList) {
      const inCoverage = activeNodes.some(n => Math.hypot(b.gx - n.gx, b.gz - n.gz) <= n.powerRadius);
      b.powered = inCoverage;
      if (!inCoverage) continue;

      const def = C.BUILDING_MAP[b.type];
      if (b.type === 'solar') {
        totalGen += Math.round(def.powerGen * genMult);
      } else if (b.type === 'reactor') {
        const raw = b.fuelTimer > 0 ? def.powerGenBoost : def.powerGen;
        totalGen += Math.round(raw * genMult);
      }

      if (def.powerUse > 0) {
        totalUse += def.powerUse;
      }
    }

    state.power.gen = totalGen;
    state.power.use = totalUse;
    state.power.eff = totalUse <= 0 ? 1.0 : Math.min(1.0, totalGen / totalUse);

    // Przelicz mapę ścieżek (Flow-Field) dla wrogów idących do Rdzenia
    if (runtime) {
      const size = C.GRID_SIZE * C.GRID_SIZE;
      const dist = new Float32Array(size);
      dist.fill(9999);
      const pq = [];

      for (let gz = CORE_MIN; gz <= CORE_MAX; gz++) {
        for (let gx = CORE_MIN; gx <= CORE_MAX; gx++) {
          dist[idx(gx, gz)] = 0;
          pq.push({ gx, gz, d: 0 });
        }
      }

      while (pq.length > 0) {
        // Prosty wybór najmniejszego kosztu (dla siatki 40x40 zajmuje < 0.4 ms)
        let bestI = 0;
        for (let i = 1; i < pq.length; i++) {
          if (pq[i].d < pq[bestI].d) bestI = i;
        }
        const cur = pq.splice(bestI, 1)[0];
        if (cur.d > dist[idx(cur.gx, cur.gz)]) continue;

        for (const dir of C.DIRS) {
          const nx = cur.gx + dir.dx;
          const nz = cur.gz + dir.dz;
          if (!inBounds(nx, nz)) continue;
          if (state.terrain[idx(nx, nz)] === 'rock') continue;

          // Budynki (szczególnie mury) podnoszą koszt przejścia, więc wrogowie wybierają korytarze,
          // a jeśli korytarz jest zamurowany — przebijają się przez mur
          let stepCost = 1;
          const b = state.buildings[bKey(nx, nz)];
          if (b) {
            stepCost = b.type === 'wall' ? 14 : 5;
          }

          const nd = cur.d + stepCost;
          const nIdx = idx(nx, nz);
          if (nd < dist[nIdx]) {
            dist[nIdx] = nd;
            pq.push({ gx: nx, gz: nz, d: nd });
          }
        }
      }
      runtime.flowDist = dist;
    }
  }

  // Próba przekazania 1 sztuki surowca na docelowy kafelek (gx, gz)
  function tryAcceptItemAt(state, gx, gz, resType) {
    if (!inBounds(gx, gz)) return false;

    // 1. Centralny Rdzeń 3x3 połyka każdy dostarczony surowiec
    if (isCoreTile(gx, gz)) {
      state.resources[resType] = (state.resources[resType] || 0) + 1;
      return true;
    }

    const target = state.buildings[bKey(gx, gz)];
    if (!target) return false;

    // 2. Wolny taśmociąg lub rozdzielacz
    if (target.type === 'belt') {
      if (!target.item) {
        target.item = { res: resType, progress: 0 };
        return true;
      }
      return false;
    }

    if (target.type === 'splitter') {
      if (!target.buffer) {
        target.buffer = resType;
        return true;
      }
      return false;
    }

    // 3. Wieżyczki zasilane amunicją z taśm
    const def = C.BUILDING_MAP[target.type];
    if (def && def.isTurret && def.ammoMax > 0) {
      if (!def.ammoTypes.includes(resType)) return false;
      if ((target.ammo || 0) >= def.ammoMax) return false;
      target.ammo = (target.ammo || 0) + 2; // 1 bryłka rudy = 2 ładunki amunicji!
      if (target.ammo > def.ammoMax) target.ammo = def.ammoMax;
      target.ammoType = resType;
      return true;
    }

    // 4. Reaktor Kryształowy zasilany Kryształem z taśmy (+105 MW)
    if (target.type === 'reactor' && resType === 'crystal') {
      if ((target.fuelStock || 0) < 5) {
        target.fuelStock = (target.fuelStock || 0) + 1;
        return true;
      }
    }

    return false;
  }

  // Generator składu kolejnej fali wrogów
  function buildWaveQueue(waveNum) {
    const q = [];
    const scouts = 4 + Math.floor(waveNum * 1.8);
    const raiders = waveNum >= 2 ? Math.floor((waveNum - 1) * 1.5) : 0;
    const tanks = waveNum >= 4 ? Math.floor((waveNum - 2) * 0.7) : 0;
    const bosses = (waveNum % 5 === 0) ? Math.max(1, Math.floor(waveNum / 5)) : 0;

    for (let i = 0; i < scouts; i++) q.push('scout');
    for (let i = 0; i < raiders; i++) q.push('raider');
    for (let i = 0; i < tanks; i++) q.push('tank');
    for (let i = 0; i < bosses; i++) q.push('boss');
    return q;
  }

  function triggerNextWave(state, earlyBonus = false) {
    if (state.gameOver) return;
    if (earlyBonus && !state.waveActive && state.waveTimer > 3) {
      const bonusIron = Math.round(state.waveTimer * 0.45);
      const bonusCopper = Math.round(state.waveTimer * 0.25);
      state.resources.iron += bonusIron;
      state.resources.copper += bonusCopper;
    }
    const added = buildWaveQueue(state.wave);
    state.spawnQueue.push(...added);
    state.waveActive = true;
    state.waveTimer = 55.0;
    state.spawnCooldown = 0.2;
  }

  function spawnEnemyFromQueue(state, callbacks) {
    if (state.spawnQueue.length === 0) return;
    const kind = state.spawnQueue.shift();
    const def = C.ENEMIES[kind] || C.ENEMIES.scout;

    // Losowa krawędź sektora
    const edge = Math.floor(Math.random() * 4);
    const posIdx = Math.floor(2 + Math.random() * (C.GRID_SIZE - 4));
    let gx = 0, gz = 0;
    if (edge === 0) { gx = posIdx; gz = C.GRID_SIZE - 1; }
    else if (edge === 1) { gx = C.GRID_SIZE - 1; gz = posIdx; }
    else if (edge === 2) { gx = posIdx; gz = 0; }
    else { gx = 0; gz = posIdx; }

    const wPos = C.gridToWorld(gx, gz);
    const hpScale = 1 + (state.wave - 1) * 0.14;
    const enemy = {
      id: state.nextId++,
      kind,
      x: wPos.x,
      z: wPos.z,
      angle: 0,
      hp: Math.round(def.hp * hpScale),
      maxHp: Math.round(def.hp * hpScale),
      attackCd: 0
    };
    state.enemies.push(enemy);
    if (callbacks && callbacks.onEnemySpawned) callbacks.onEnemySpawned(enemy);
  }

  // Główny krok symulacji wywoływany co klatkę z deltaTime (dt)
  function stepSimulation(state, runtime, dt, callbacks) {
    if (state.gameOver) return;

    const beltSpeed = C.BUILDING_MAP.belt.speed * (1 + (state.tech.beltSpeed || 0) * 0.25);
    const minerMult = Math.pow(0.84, state.tech.minerSpeed || 0);
    const turretDmgMult = 1 + (state.tech.turretPower || 0) * 0.22;
    const powerEff = state.power.eff;
    let powerDirty = false;

    // 1. Budynki: Ekstraktory, Rozdzielacze, Taśmociągi, Reaktory i Wieżyczki
    const bList = Object.values(state.buildings);
    for (const b of bList) {
      if (b.type === 'miner') {
        const ore = state.terrain[idx(b.gx, b.gz)];
        if (!ore || ore === 'rock') continue;
        const pwrBoost = b.powered ? 1.6 * Math.max(0.4, powerEff) : 1.0;
        b.timer = (b.timer || 0) + dt * pwrBoost;
        const needed = C.BUILDING_MAP.miner.cycle * minerMult;
        if (b.timer >= needed) {
          const d = C.DIRS[b.dir || 0];
          if (tryAcceptItemAt(state, b.gx + d.dx, b.gz + d.dz, ore)) {
            b.timer = 0;
          } else {
            b.timer = needed; // Czeka na zwolnienie taśmy przed wylotem
          }
        }
      } else if (b.type === 'belt') {
        if (b.item) {
          b.item.progress += beltSpeed * dt;
          if (b.item.progress >= 1.0) {
            const d = C.DIRS[b.dir || 0];
            if (tryAcceptItemAt(state, b.gx + d.dx, b.gz + d.dz, b.item.res)) {
              if (callbacks && callbacks.onBeltItemTransferred) {
                callbacks.onBeltItemTransferred(b);
              }
              b.item = null;
            } else {
              b.item.progress = 1.0; // Zator na końcu taśmy
            }
          }
        }
      } else if (b.type === 'splitter') {
        if (b.buffer) {
          // Kolejno próbuje: Lewo (-1), Przód (0), Prawo (+1)
          const offsets = [3, 0, 1];
          const startIdx = b.rr || 0;
          for (let k = 0; k < 3; k++) {
            const outDir = C.DIRS[((b.dir || 0) + offsets[(startIdx + k) % 3]) % 4];
            if (tryAcceptItemAt(state, b.gx + outDir.dx, b.gz + outDir.dz, b.buffer)) {
              b.buffer = null;
              b.rr = (startIdx + k + 1) % 3;
              break;
            }
          }
        }
      } else if (b.type === 'reactor') {
        const wasBoosted = (b.fuelTimer || 0) > 0;
        if (b.fuelTimer > 0) {
          b.fuelTimer = Math.max(0, b.fuelTimer - dt);
        }
        if ((b.fuelTimer || 0) <= 0 && (b.fuelStock || 0) > 0) {
          b.fuelStock -= 1;
          b.fuelTimer = C.BUILDING_MAP.reactor.fuelDuration;
        }
        const nowBoosted = (b.fuelTimer || 0) > 0;
        if (wasBoosted !== nowBoosted) powerDirty = true;
      } else if (b.type === 'turret_gun' || b.type === 'turret_laser' || b.type === 'turret_artillery') {
        const def = C.BUILDING_MAP[b.type];
        if (b.cd > 0) {
          const cdRate = def.powerUse > 0 ? (b.powered ? Math.max(0.2, powerEff) : 0) : 1.0;
          b.cd = Math.max(0, b.cd - dt * cdRate);
        }
        if (state.enemies.length === 0 || (b.cd || 0) > 0) continue;
        if (def.powerUse > 0 && (!b.powered || powerEff < 0.15)) continue;
        if (def.ammoMax > 0 && (b.ammo || 0) <= 0) continue;

        const wPos = C.gridToWorld(b.gx, b.gz);
        let target = null;
        let bestD = def.range;
        for (const en of state.enemies) {
          const d = Math.hypot(en.x - wPos.x, en.z - wPos.z);
          if (d <= bestD) {
            bestD = d;
            target = en;
          }
        }

        if (target) {
          b.aimAngle = Math.atan2(target.x - wPos.x, target.z - wPos.z);
          b.cd = def.fireRate;
          let ammoMult = 1.0;
          if (def.ammoMax > 0) {
            b.ammo -= 1;
            const rInfo = C.RESOURCES[b.ammoType || 'iron'];
            if (rInfo) ammoMult = rInfo.ammoDmgMult;
          }
          const finalDmg = Math.round(def.damage * turretDmgMult * ammoMult);
          if (callbacks && callbacks.onTurretFire) {
            callbacks.onTurretFire(b, wPos, target, finalDmg, def);
          }
        }
      }
    }

    if (powerDirty) recalcPowerAndFlow(state, runtime);

    // 2. Zegar fal i spawnowanie wrogów
    if (!state.waveActive) {
      state.waveTimer -= dt;
      if (state.waveTimer <= 0) {
        triggerNextWave(state, false);
        if (callbacks && callbacks.onWaveStarted) callbacks.onWaveStarted(state.wave);
      }
    } else {
      if (state.spawnQueue.length > 0) {
        state.spawnCooldown -= dt;
        if (state.spawnCooldown <= 0) {
          state.spawnCooldown = Math.max(0.28, 0.88 - state.wave * 0.03);
          spawnEnemyFromQueue(state, callbacks);
        }
      } else if (state.enemies.length === 0) {
        // Fala pokonana!
        const finishedWave = state.wave;
        state.waveActive = false;
        state.wave += 1;
        state.waveTimer = 50.0;
        if (callbacks && callbacks.onWaveCleared) callbacks.onWaveCleared(finishedWave);
      }
    }

    // 3. Ruch wrogów po Flow-Field i ataki na budynki / Rdzeń
    const coreWorld = C.gridToWorld(19, 19);
    for (let i = state.enemies.length - 1; i >= 0; i--) {
      const en = state.enemies[i];
      const def = C.ENEMIES[en.kind] || C.ENEMIES.scout;
      if (en.attackCd > 0) en.attackCd = Math.max(0, en.attackCd - dt);

      // Sprawdź dystans do Rdzenia 3x3
      const distCore = Math.max(Math.abs(en.x - coreWorld.x), Math.abs(en.z - coreWorld.z));
      if (distCore <= 3.35) {
        if (en.attackCd <= 0) {
          en.attackCd = def.attackRate;
          state.coreHp = Math.max(0, state.coreHp - def.damage);
          if (callbacks && callbacks.onCoreHit) callbacks.onCoreHit(en);
          if (state.coreHp <= 0) {
            state.gameOver = true;
            if (callbacks && callbacks.onGameOver) callbacks.onGameOver();
            return;
          }
        }
        continue;
      }

      // Wybór najlepszego sąsiedniego kafelka wg Flow-Field
      const g = C.worldToGrid(en.x, en.z);
      let bestDir = null;
      let bestCost = Infinity;

      if (runtime && runtime.flowDist && inBounds(g.gx, g.gz)) {
        for (const dir of C.DIRS) {
          const nx = g.gx + dir.dx;
          const nz = g.gz + dir.dz;
          if (!inBounds(nx, nz)) continue;
          const cVal = runtime.flowDist[idx(nx, nz)];
          if (cVal < bestCost) {
            bestCost = cVal;
            bestDir = { gx: nx, gz: nz };
          }
        }
      }

      let targetWorld = coreWorld;
      let blockingBld = null;
      if (bestDir) {
        blockingBld = state.buildings[bKey(bestDir.gx, bestDir.gz)] || null;
        targetWorld = C.gridToWorld(bestDir.gx, bestDir.gz);
      }

      // Jeśli na wybranym kafelku stoi budynek (np. Mur lub Wieżyczka), wróg go atakuje!
      if (blockingBld && Math.hypot(targetWorld.x - en.x, targetWorld.z - en.z) <= 1.75) {
        en.angle = Math.atan2(targetWorld.x - en.x, targetWorld.z - en.z);
        if (en.attackCd <= 0) {
          en.attackCd = def.attackRate;
          blockingBld.hp -= def.damage;
          if (blockingBld.hp <= 0) {
            delete state.buildings[bKey(blockingBld.gx, blockingBld.gz)];
            recalcPowerAndFlow(state, runtime);
            if (callbacks && callbacks.onBuildingDestroyed) callbacks.onBuildingDestroyed(blockingBld);
          }
        }
      } else {
        const dx = targetWorld.x - en.x;
        const dz = targetWorld.z - en.z;
        const len = Math.hypot(dx, dz) || 1;
        en.angle = Math.atan2(dx, dz);
        en.x += (dx / len) * def.speed * dt;
        en.z += (dz / len) * def.speed * dt;
      }
    }
  }

  function damageEnemy(state, enemy, dmg, callbacks) {
    if (!enemy || enemy.hp <= 0) return;
    enemy.hp -= dmg;
    if (enemy.hp <= 0) {
      const def = C.ENEMIES[enemy.kind] || C.ENEMIES.scout;
      state.resources.iron += def.reward.iron;
      state.resources.copper += def.reward.copper;
      state.resources.crystal += def.reward.crystal;
      state.kills += 1;

      const idxEn = state.enemies.indexOf(enemy);
      if (idxEn !== -1) state.enemies.splice(idxEn, 1);
      if (callbacks && callbacks.onEnemyKilled) callbacks.onEnemyKilled(enemy);
    }
  }

  return {
    CORE_MIN,
    CORE_MAX,
    idx,
    bKey,
    inBounds,
    isCoreTile,
    createNewState,
    getBuildingMaxHp,
    canAfford,
    payCost,
    refundCost,
    checkPlacement,
    recalcPowerAndFlow,
    triggerNextWave,
    stepSimulation,
    damageEnemy
  };
})();
