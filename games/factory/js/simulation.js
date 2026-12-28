window.Factory = window.Factory || {};

(function() {
  function normalizeShape(shape) {
    if (!shape) return null;
    if (Array.isArray(shape)) {
      return { bottom: shape, top: null };
    }
    return {
      bottom: Array.isArray(shape.bottom) ? shape.bottom : [null, null, null, null],
      top: Array.isArray(shape.top) ? shape.top : null
    };
  }

  function rotateLayerRight(layer) {
    if (!Array.isArray(layer)) return null;
    return [layer[3], layer[0], layer[1], layer[2]];
  }

  function rotateLayer180(layer) {
    if (!Array.isArray(layer)) return null;
    return [layer[2], layer[3], layer[0], layer[1]];
  }

  function rotateShapeRight(shape) {
    const s = normalizeShape(shape);
    if (!s) return null;
    return {
      bottom: rotateLayerRight(s.bottom),
      top: s.top ? rotateLayerRight(s.top) : null
    };
  }

  function rotateShape180(shape) {
    const s = normalizeShape(shape);
    if (!s) return null;
    return {
      bottom: rotateLayer180(s.bottom),
      top: s.top ? rotateLayer180(s.top) : null
    };
  }

  function mergeLayers(a, b) {
    if (!a) return b ? [...b] : null;
    if (!b) return [...a];

    const isFullA = a[0] && a[1] && a[2] && a[3];
    const isFullB = b[0] && b[1] && b[2] && b[3];
    if (isFullA && isFullB) {
      return [b[0], b[1], a[2], a[3]];
    }

    let overlap = false;
    for (let i = 0; i < 4; i++) {
      if (a[i] && b[i]) { overlap = true; break; }
    }
    if (!overlap) {
      return [0, 1, 2, 3].map(i => a[i] || b[i] || null);
    }

    const b180 = rotateLayer180(b);
    let overlap180 = false;
    for (let i = 0; i < 4; i++) {
      if (a[i] && b180[i]) { overlap180 = true; break; }
    }
    if (!overlap180) {
      return [0, 1, 2, 3].map(i => a[i] || b180[i] || null);
    }

    const b90 = rotateLayerRight(b);
    return [0, 1, 2, 3].map(i => a[i] || b90[i] || b[i] || null);
  }

  function combineShapes(shapeA, shapeB) {
    const a = normalizeShape(shapeA);
    const b = normalizeShape(shapeB);
    if (!a) return b;
    if (!b) return a;
    const mergedTop = (a.top || b.top) ? mergeLayers(a.top, b.top) : null;
    return {
      bottom: mergeLayers(a.bottom, b.bottom),
      top: mergedTop
    };
  }

  // Piętrownik (Stacker): nakłada dolną warstwę prawego wejścia jako górną warstwę lewego wejścia
  function stackShapes(baseShape, topShape) {
    const base = normalizeShape(baseShape);
    const upper = normalizeShape(topShape);
    if (!base) return upper;
    if (!upper) return base;
    return {
      bottom: base.bottom.map(q => (q ? { ...q } : null)),
      top: (upper.bottom || upper.top).map(q => (q ? { ...q } : null))
    };
  }

  function paintShape(shape, dyeColor) {
    const s = normalizeShape(shape);
    if (!s) return null;
    return {
      bottom: s.bottom.map(q => (q ? { type: q.type, color: dyeColor } : null)),
      top: s.top ? s.top.map(q => (q ? { type: q.type, color: dyeColor } : null)) : null
    };
  }

  function layersEqual(la, lb) {
    const emptyA = !la || la.every(q => !q);
    const emptyB = !lb || lb.every(q => !q);
    if (emptyA && emptyB) return true;
    if (emptyA || emptyB) return false;
    for (let i = 0; i < 4; i++) {
      const qa = la[i], qb = lb[i];
      if (!qa && !qb) continue;
      if (!qa || !qb) return false;
      if (qa.type !== qb.type || qa.color !== qb.color) return false;
    }
    return true;
  }

  function shapesEqual(a, b) {
    const sa = normalizeShape(a);
    const sb = normalizeShape(b);
    if (!sa || !sb) return false;
    if (layersEqual(sa.bottom, sb.bottom) && layersEqual(sa.top, sb.top)) return true;

    const isFullTarget = sb.bottom.every(Boolean);
    if (isFullTarget) {
      const rot180 = rotateShape180(sa);
      if (layersEqual(rot180.bottom, sb.bottom) && layersEqual(rot180.top, sb.top)) return true;
    }
    return false;
  }

  function shapeHasType(shape, quadType) {
    const s = normalizeShape(shape);
    if (!s) return false;
    const inBot = s.bottom.some(q => q && q.type === quadType);
    const inTop = s.top ? s.top.some(q => q && q.type === quadType) : false;
    return inBot || inTop;
  }

  function isFullBaseOfType(shape, quadType) {
    const s = normalizeShape(shape);
    if (!s || s.top) return false;
    return s.bottom.every(q => q && q.type === quadType);
  }

  // Hybryda do wytopu Stali w Kuźni 2x2: min. 2 różne figury w podstawie lub kształt 2-warstwowy
  function isHybridShape(shape) {
    const s = normalizeShape(shape);
    if (!s) return false;
    if (s.top && s.top.some(Boolean)) return true;
    const types = new Set();
    s.bottom.forEach(q => { if (q) types.add(q.type); });
    return types.size >= 2;
  }

  // Wyznacza współrzędne portu wylotowego Żużla dla Kuźni 2x2 zależnie od jej rotacji
  function getFoundryWasteExit(b) {
    const r = (b.rot || 0) % 4;
    if (r === 0) return { x: b.x + 1, y: b.y - 1 };
    if (r === 1) return { x: b.x + 2, y: b.y + 1 };
    if (r === 2) return { x: b.x,     y: b.y + 2 };
    return { x: b.x - 1, y: b.y };
  }

  // Proceduralny cel dla Trybu Nieskończonego (Etap 13+)
  function generateEndlessShape(levelNum) {
    const { makeQuad, makeShape, fullLayer } = window.Factory;
    const colors = ['red', 'green', 'blue', 'yellow', 'purple', 'cyan', 'white'];
    const baseTypes = ['circle', 'square', 'star'];
    const c1 = colors[(levelNum * 3) % colors.length];
    const c2 = colors[(levelNum * 5 + 1) % colors.length];
    const c3 = colors[(levelNum * 7 + 2) % colors.length];
    const t1 = baseTypes[levelNum % baseTypes.length];
    const t2 = baseTypes[(levelNum + 1) % baseTypes.length];
    const topType = levelNum % 2 === 0 ? 'crystal' : 'star';

    return makeShape(
      [makeQuad(t1, c1), makeQuad(t1, c1), makeQuad(t2, c2), makeQuad(t2, c2)],
      fullLayer(topType, c3)
    );
  }

  // Sprawdza, czy dany przedmiot może wjechać do wskazanego kafelka docelowego
  function canEnterMachine(nextCell, item) {
    if (!nextCell || !item) return false;
    const { state, ARK_STAGES } = window.Factory;

    // 1. Odpad toksyczny (Żużel)
    if (item.isWaste) {
      if (nextCell.type === 'belt') return true;
      if (nextCell.type === 'incinerator') return (nextCell.fuelTimer || 0) <= 6;
      if (nextCell.type === 'landfill') return (nextCell.storedWaste || 0) < 100;
      if (nextCell.type === 'splitter') return !nextCell.storedItem;
      if (nextCell.type === 'buffer') return (nextCell.bufferQueue?.length || 0) < 40;
      if (nextCell.type === 'tunnel_in') return !nextCell.storedItem;
      if (nextCell.type === 'foundry' || nextCell.type === 'foundry_sec') {
        if (!(state.tech.slagRecycling > 0)) return false;
        const main = nextCell.type === 'foundry' ? nextCell : state.grid.get(nextCell.partnerKey);
        return Boolean(main && (main.foundryWasteIn || 0) < 4);
      }
      return false;
    }

    // 2. Zwykłe odbiorniki uniwersalne
    if (nextCell.type === 'belt' || nextCell.type === 'hub') return true;
    if (nextCell.type === 'splitter') return !nextCell.storedItem;
    if (nextCell.type === 'buffer') return (nextCell.bufferQueue?.length || 0) < 40;
    if (nextCell.type === 'tunnel_in') return !nextCell.storedItem;

    // 3. Maszyny 1x1
    if (nextCell.type === 'rotator') return !item.isDye && !nextCell.storedShape;
    if (nextCell.type === 'generator') {
      return !item.isDye && shapeHasType(item.shape, 'star') && (nextCell.fuelTimer || 0) <= 8;
    }

    // 4. Maszyny 2x1 (lewy i prawy wlot)
    if (nextCell.type === 'cutter') return !item.isDye && !nextCell.storedShape;
    if (nextCell.type === 'merger') return !item.isDye && !nextCell.storedLeft;
    if (nextCell.type === 'merger_sec') {
      const main = state.grid.get(nextCell.partnerKey);
      return Boolean(main && !item.isDye && !main.storedRight);
    }

    if (nextCell.type === 'synthesizer') return !item.isDye && isFullBaseOfType(item.shape, 'circle') && !nextCell.storedLeft;
    if (nextCell.type === 'synthesizer_sec') {
      const main = state.grid.get(nextCell.partnerKey);
      return Boolean(main && !item.isDye && isFullBaseOfType(item.shape, 'square') && !main.storedRight);
    }

    if (nextCell.type === 'painter') return !item.isDye && !nextCell.storedLeft;
    if (nextCell.type === 'painter_sec') {
      const main = state.grid.get(nextCell.partnerKey);
      return Boolean(main && item.isDye && !main.storedRight);
    }

    if (nextCell.type === 'mixer') return item.isDye && !nextCell.storedLeft;
    if (nextCell.type === 'mixer_sec') {
      const main = state.grid.get(nextCell.partnerKey);
      return Boolean(main && item.isDye && !main.storedRight);
    }

    if (nextCell.type === 'stacker') return !item.isDye && !nextCell.storedLeft;
    if (nextCell.type === 'stacker_sec') {
      const main = state.grid.get(nextCell.partnerKey);
      return Boolean(main && !item.isDye && !main.storedRight);
    }

    // 5. Kuźnia Komponentów 2x2 (dowolny z 4 kafelków wpuszcza surowce do bufora wsadu)
    if (nextCell.type === 'foundry' || nextCell.type === 'foundry_sec') {
      if (item.isDye) return false;
      const main = nextCell.type === 'foundry' ? nextCell : state.grid.get(nextCell.partnerKey);
      if (!main) return false;
      if (shapeHasType(item.shape, 'crystal') && (main.foundryCrystals || 0) < 3) return true;
      if (shapeHasType(item.shape, 'star') && (main.foundryStars || 0) < 3) return true;
      if (isHybridShape(item.shape) && (main.foundryHybrids || 0) < 3) return true;
      return false;
    }

    // 6. Stocznia Arki 3x3 (dowolny z 9 kafelków przyjmuje kształt wymagany w aktualnej Fazie I–III)
    if (nextCell.type === 'ark' || nextCell.type === 'ark_sec') {
      if (item.isDye || state.arkStage > 3) return false;
      const main = nextCell.type === 'ark' ? nextCell : state.grid.get(nextCell.partnerKey);
      if (!main || !main.isPowered) return false;
      const stageDef = ARK_STAGES[state.arkStage - 1];
      if (!stageDef) return false;
      if (stageDef.mode === 'deliver' && state.arkDelivered >= stageDef.requiredItems) return false;
      return shapesEqual(item.shape, stageDef.targetShape);
    }

    return false;
  }

  // Umieszcza przedmiot wewnątrz maszyny po wjechaniu z taśmy
  function insertItemIntoMachine(cell, item) {
    const { state } = window.Factory;

    if (cell.type === 'incinerator' && item.isWaste) {
      const durMult = 1 + (state.tech.fuelDuration || 0) * 0.25;
      cell.fuelMax = 14 * durMult;
      cell.fuelTimer = cell.fuelMax;
      return true;
    }
    if (cell.type === 'landfill' && item.isWaste) {
      cell.storedWaste = Math.min(100, (cell.storedWaste || 0) + 1);
      return true;
    }
    if (cell.type === 'generator' && !item.isDye && !item.isWaste) {
      const hasCrystal = shapeHasType(item.shape, 'crystal');
      const durMult = 1 + (state.tech.fuelDuration || 0) * 0.25;
      cell.fuelMax = (hasCrystal ? 30 : 18) * durMult;
      cell.fuelTimer = cell.fuelMax;
      return true;
    }
    if (cell.type === 'buffer') {
      cell.bufferQueue = cell.bufferQueue || [];
      cell.bufferQueue.push({
        isDye: Boolean(item.isDye),
        isWaste: Boolean(item.isWaste),
        dyeColor: item.dyeColor || null,
        shape: item.shape || null
      });
      return true;
    }
    if (cell.type === 'splitter' || cell.type === 'tunnel_in') {
      cell.storedItem = {
        isDye: Boolean(item.isDye),
        isWaste: Boolean(item.isWaste),
        dyeColor: item.dyeColor || null,
        shape: item.shape || null
      };
      return true;
    }
    if (cell.type === 'cutter' || cell.type === 'rotator') {
      cell.storedShape = normalizeShape(item.shape);
      return true;
    }

    if (['merger', 'painter', 'mixer', 'synthesizer', 'stacker'].includes(cell.type)) {
      cell.storedLeft = item.isDye ? item.dyeColor : normalizeShape(item.shape);
      return true;
    }
    if (['merger_sec', 'painter_sec', 'mixer_sec', 'synthesizer_sec', 'stacker_sec'].includes(cell.type)) {
      const main = state.grid.get(cell.partnerKey);
      if (!main) return false;
      main.storedRight = item.isDye ? item.dyeColor : normalizeShape(item.shape);
      return true;
    }

    if (cell.type === 'foundry' || cell.type === 'foundry_sec') {
      const main = cell.type === 'foundry' ? cell : state.grid.get(cell.partnerKey);
      if (!main) return false;
      if (item.isWaste) {
        main.foundryWasteIn = (main.foundryWasteIn || 0) + 1;
        return true;
      }
      if (shapeHasType(item.shape, 'crystal') && (main.foundryCrystals || 0) < 3) {
        main.foundryCrystals = (main.foundryCrystals || 0) + 1;
        return true;
      }
      if (shapeHasType(item.shape, 'star') && (main.foundryStars || 0) < 3) {
        main.foundryStars = (main.foundryStars || 0) + 1;
        return true;
      }
      main.foundryHybrids = (main.foundryHybrids || 0) + 1;
      return true;
    }

    if (cell.type === 'ark' || cell.type === 'ark_sec') {
      const nowSec = performance.now() / 1000;
      if (state.arkStage <= 2) {
        state.arkDelivered++;
      } else if (state.arkStage === 3) {
        state.arkDeliveryTimestamps.push(nowSec);
      }
      return true;
    }

    return false;
  }

  // Oblicza sieć energetyczną MW (BFS po słupach i elektrowniach) oraz strefy skażenia z Wysypisk
  function updatePowerAndPollution(dt) {
    const {
      state, TOOL_MAP, ARK_STAGES,
      PYLON_LINK_RANGE, PYLON_POWER_RADIUS, GEN_POWER_RADIUS
    } = window.Factory;

    const powerNodes = [];
    const activeSources = [];
    const fullLandfills = [];
    const genMult = 1 + (state.tech.gridEfficiency || 0) * 0.15;

    let totalProduced = 0;

    state.grid.forEach(b => {
      b.isPowered = false;
      b.isPolluted = false;
      if (b.type.endsWith('_sec')) return;

      if (b.type === 'landfill' && (b.storedWaste || 0) >= 100) {
        fullLandfills.push(b);
      }

      if (b.type === 'pylon') {
        powerNodes.push({ b, isSource: false, radius: PYLON_POWER_RADIUS, mw: 0 });
      } else if (b.type === 'geothermal') {
        const onVent = state.vents.has(`${b.x},${b.y}`);
        const mw = onVent ? Math.round(18 * genMult) : 0;
        const node = { b, isSource: mw > 0, radius: GEN_POWER_RADIUS, mw };
        powerNodes.push(node);
        if (mw > 0) activeSources.push(node);
      } else if (b.type === 'incinerator' || b.type === 'generator') {
        let mw = 0;
        if ((b.fuelTimer || 0) > 0) {
          b.fuelTimer = Math.max(0, b.fuelTimer - dt);
          const baseMW = b.type === 'generator' ? 75 : 28;
          mw = Math.round(baseMW * genMult);
        }
        const node = { b, isSource: mw > 0, radius: GEN_POWER_RADIUS, mw };
        powerNodes.push(node);
        if (mw > 0) activeSources.push(node);
      }
    });

    // BFS: aktywne elektrownie zasilają połączone z nimi Słupy Energetyczne
    const energizedNodes = new Set(activeSources);
    const queue = [...activeSources];
    while (queue.length > 0) {
      const cur = queue.shift();
      for (const other of powerNodes) {
        if (energizedNodes.has(other)) continue;
        if (Math.hypot(cur.b.x - other.b.x, cur.b.y - other.b.y) <= PYLON_LINK_RANGE) {
          energizedNodes.add(other);
          queue.push(other);
        }
      }
    }

    energizedNodes.forEach(n => { totalProduced += n.mw; });

    // Zapisz listę aktywnych połączeń kablowych dla renderera
    const links = [];
    const nodeArr = Array.from(powerNodes);
    for (let i = 0; i < nodeArr.length; i++) {
      for (let j = i + 1; j < nodeArr.length; j++) {
        const n1 = nodeArr[i], n2 = nodeArr[j];
        if (Math.hypot(n1.b.x - n2.b.x, n1.b.y - n2.b.y) <= PYLON_LINK_RANGE) {
          links.push({
            x1: n1.b.x, y1: n1.b.y, x2: n2.b.x, y2: n2.b.y,
            live: energizedNodes.has(n1) && energizedNodes.has(n2)
          });
        }
      }
    }
    state._powerLinks = links;

    // Sprawdź, które budynki leżą w promieniu zasilonego węzła lub skażonego wysypiska
    const energizedArr = Array.from(energizedNodes);
    let totalDemand = 0;

    state.grid.forEach(b => {
      if (b.type.endsWith('_sec') || b.type === 'hub') return;

      // Środek geometryczny budynku (dla 2x2 i 3x3 liczony od środka bryły)
      const def = TOOL_MAP[b.type];
      const halfSpan = def?.size === '3x3' ? 1.0 : (def?.size === '2x2' ? 0.5 : 0);
      const cx = b.x + halfSpan;
      const cy = b.y + halfSpan;

      for (const en of energizedArr) {
        if (Math.hypot(cx - en.b.x, cy - en.b.y) <= en.radius + halfSpan) {
          b.isPowered = true;
          break;
        }
      }

      for (const lf of fullLandfills) {
        if (b !== lf && Math.hypot(cx - lf.x, cy - lf.y) <= 4.5) {
          b.isPolluted = true;
          break;
        }
      }

      if (b.isPowered) {
        let mwReq = def && def.powerMW > 0 ? def.powerMW : 0;
        if (b.type === 'ark') {
          const stg = ARK_STAGES[Math.min(2, (state.arkStage || 1) - 1)];
          mwReq = stg ? stg.powerMW : 35;
        }
        totalDemand += mwReq;
      }

      if (Array.isArray(b.partnerKeys)) {
        b.partnerKeys.forEach(pk => {
          const sec = state.grid.get(pk);
          if (sec) {
            sec.isPowered = b.isPowered;
            sec.isPolluted = b.isPolluted;
          }
        });
      }
    });

    state.powerProducedMW = totalProduced;
    state.powerDemandMW = totalDemand;
    state.gridEfficiency = totalDemand === 0
      ? 1.0
      : (totalProduced >= totalDemand ? 1.0 : Math.max(0.15, totalProduced / totalDemand));
  }

  // Aktualizacja opcjonalnych Kontraktów Orbitalnych (po zbadaniu orbitalUplink)
  function updateOrbitalContracts(dt, callbacks) {
    const { state, LEVELS } = window.Factory;
    if (!(state.tech.orbitalUplink > 0)) return;

    if (!state.activeContract) {
      state.contractCooldown = (state.contractCooldown ?? 30) - dt;
      if (state.contractCooldown <= 0) {
        const maxPool = Math.max(1, Math.min(LEVELS.length, state.currentLvlIndex + 1));
        const picked = LEVELS[Math.floor(Math.random() * maxPool)];
        const req = 20 + Math.floor(Math.random() * 25) + state.currentLvlIndex * 4;
        const mult = 1 + (state.quantumCores || 0) * 0.25;
        state.activeContract = {
          title: `Kontrakt: ${picked.title.split(':').pop().trim()}`,
          targetShape: picked.targetShape,
          required: req,
          delivered: 0,
          timeLeft: 135,
          rewardMatter: Math.round((95 + req * 2.4) * mult),
          rewardScience: Math.round((35 + req * 1.1) * mult),
          rewardSteel: state.currentLvlIndex >= 5 ? 4 : 0
        };
        if (callbacks?.onUIUpdate) callbacks.onUIUpdate();
      }
    } else {
      state.activeContract.timeLeft -= dt;
      if (state.activeContract.timeLeft <= 0) {
        state.activeContract = null;
        state.contractCooldown = 40;
        if (callbacks?.onUIUpdate) callbacks.onUIUpdate();
      }
    }
  }

  // Główny krok symulacji wywoływany w każdej klatce z realnym deltaTime (dt w sekundach)
  window.Factory.updateSimulation = function(dt, callbacks = {}) {
    const {
      state, DIRS, LEVELS, ARK_STAGES, COLOR_MIXES, TOOL_MAP,
      fullLayer, makeShape, getBeltSpeed, getMinerCycleSeconds,
      getMachineSpeedMultiplier, getTunnelMaxRange
    } = window.Factory;

    // 1. Sieć energetyczna i skażenie
    updatePowerAndPollution(dt);
    updateOrbitalContracts(dt, callbacks);

    // 2. Zbuduj mapę zajętości kafelków O(1)
    const occupied = new Set();
    for (let i = 0; i < state.beltItems.length; i++) {
      const it = state.beltItems[i];
      occupied.add(`${it.curX},${it.curY}`);
    }

    const trySpawnOnTile = (tx, ty, itemProps) => {
      const key = `${tx},${ty}`;
      if (occupied.has(key)) return false;
      const targetCell = state.grid.get(key);
      const candidate = {
        curX: tx,
        curY: ty,
        isDye: Boolean(itemProps.isDye),
        isWaste: Boolean(itemProps.isWaste),
        dyeColor: itemProps.dyeColor || null,
        shape: itemProps.shape || null,
        progress: 0
      };
      if (!canEnterMachine(targetCell, candidate)) return false;
      state.beltItems.push(candidate);
      occupied.add(key);
      return true;
    };

    const machineMult = getMachineSpeedMultiplier();
    const eff = state.gridEfficiency;
    const prestigeMult = 1 + (state.quantumCores || 0) * 0.25;
    let uiDirty = false;

    // 3. Praca wszystkich maszyn przetwórczych i wydobywczych
    state.grid.forEach(b => {
      if (b.type.endsWith('_sec') || b.type === 'hub' || b.type === 'belt') return;

      const def = TOOL_MAP[b.type];
      const needsPower = def && def.powerMW > 0;
      if (needsPower && (!b.isPowered || state.powerProducedMW <= 0)) {
        return;
      }

      const pollutionFactor = b.isPolluted ? 0.5 : 1.0;
      const powerSpeedFactor = needsPower ? eff : (b.isPowered ? 1.0 + 0.35 * eff : 1.0);
      const workDt = dt * machineMult * pollutionFactor * powerSpeedFactor;

      // A) EKSTRAKTOR
      if (b.type === 'miner') {
        const patch = state.patches.get(`${b.x},${b.y}`);
        if (!patch) return;
        // Złoże Kryształu wymaga zasilania lub Głowic Wydobywczych Poz. 2+
        if (patch.subType === 'crystal' && !b.isPowered && (state.tech.minerSpeed || 0) < 2) {
          return;
        }
        const cycle = getMinerCycleSeconds() / ((b.isPowered ? 1.6 * eff : 1.0) * pollutionFactor);
        b.craftProgress = (b.craftProgress || 0) + dt / Math.max(0.2, cycle);

        if (b.craftProgress >= 1) {
          const dir = DIRS[b.rot || 0];
          const tx = b.x + dir.x, ty = b.y + dir.y;
          const payload = patch.kind === 'dye'
            ? { isDye: true, dyeColor: patch.subType }
            : { isDye: false, shape: makeShape(fullLayer(patch.subType, patch.subType === 'crystal' ? 'cyan' : 'uncolored')) };
          if (trySpawnOnTile(tx, ty, payload)) {
            b.craftProgress = 0;
          } else {
            b.craftProgress = 1;
          }
        }
        return;
      }

      // B) WYSYPISKO (wypompowuje Żużel na taśmę z przodu)
      if (b.type === 'landfill' && (b.storedWaste || 0) > 0) {
        b.craftProgress = (b.craftProgress || 0) + dt / 0.35;
        if (b.craftProgress >= 1) {
          const dir = DIRS[b.rot || 0];
          if (trySpawnOnTile(b.x + dir.x, b.y + dir.y, { isWaste: true })) {
            b.storedWaste--;
            b.craftProgress = 0;
          } else {
            b.craftProgress = 1;
          }
        }
        return;
      }

      // C) MAGAZYN BUFOROWY (1x1)
      if (b.type === 'buffer' && b.bufferQueue && b.bufferQueue.length > 0) {
        b.craftProgress = (b.craftProgress || 0) + dt / 0.22;
        if (b.craftProgress >= 1) {
          const dir = DIRS[b.rot || 0];
          if (trySpawnOnTile(b.x + dir.x, b.y + dir.y, b.bufferQueue[0])) {
            b.bufferQueue.shift();
            b.craftProgress = 0;
          } else {
            b.craftProgress = 1;
          }
        }
        return;
      }

      // D) PRZECINARKA 2x1
      if (b.type === 'cutter' && b.storedShape) {
        b.craftProgress = (b.craftProgress || 0) + workDt / def.craftTime;
        if (b.craftProgress >= 1) {
          const fwd = DIRS[b.rot];
          const right = DIRS[(b.rot + 1) % 4];
          const outL = { x: b.x + fwd.x, y: b.y + fwd.y };
          const outR = { x: b.x + right.x + fwd.x, y: b.y + right.y + fwd.y };

          const src = normalizeShape(b.storedShape);
          const leftBot = [null, null, src.bottom[2], src.bottom[3]];
          const rightBot = [src.bottom[0], src.bottom[1], null, null];
          const leftTop = src.top ? [null, null, src.top[2], src.top[3]] : null;
          const rightTop = src.top ? [src.top[0], src.top[1], null, null] : null;

          const hasL = leftBot.some(Boolean) || (leftTop && leftTop.some(Boolean));
          const hasR = rightBot.some(Boolean) || (rightTop && rightTop.some(Boolean));

          if (!b.pendingOutLeft && hasL) b.pendingOutLeft = makeShape(leftBot, leftTop);
          if (!b.pendingOutRight && hasR) b.pendingOutRight = makeShape(rightBot, rightTop);

          if (b.pendingOutLeft && trySpawnOnTile(outL.x, outL.y, { shape: b.pendingOutLeft })) {
            b.pendingOutLeft = null;
          }
          if (b.pendingOutRight && trySpawnOnTile(outR.x, outR.y, { shape: b.pendingOutRight })) {
            b.pendingOutRight = null;
          }
          if (!b.pendingOutLeft && !b.pendingOutRight) {
            b.storedShape = null;
            b.craftProgress = 0;
          } else {
            b.craftProgress = 1;
          }
        }
        return;
      }

      // E) ROTATOR 1x1
      if (b.type === 'rotator' && b.storedShape) {
        b.craftProgress = (b.craftProgress || 0) + workDt / def.craftTime;
        if (b.craftProgress >= 1) {
          const dir = DIRS[b.rot];
          if (trySpawnOnTile(b.x + dir.x, b.y + dir.y, { shape: rotateShapeRight(b.storedShape) })) {
            b.storedShape = null;
            b.craftProgress = 0;
          } else {
            b.craftProgress = 1;
          }
        }
        return;
      }

      // F) MONTER 2x1
      if (b.type === 'merger' && b.storedLeft && b.storedRight) {
        b.craftProgress = (b.craftProgress || 0) + workDt / def.craftTime;
        if (b.craftProgress >= 1) {
          const fwd = DIRS[b.rot];
          if (trySpawnOnTile(b.x + fwd.x, b.y + fwd.y, { shape: combineShapes(b.storedLeft, b.storedRight) })) {
            b.storedLeft = null;
            b.storedRight = null;
            b.craftProgress = 0;
          } else {
            b.craftProgress = 1;
          }
        }
        return;
      }

      // G) PIĘTROWNIK 2x1 (Stacker)
      if (b.type === 'stacker' && b.storedLeft && b.storedRight) {
        b.craftProgress = (b.craftProgress || 0) + workDt / def.craftTime;
        if (b.craftProgress >= 1) {
          const fwd = DIRS[b.rot];
          if (trySpawnOnTile(b.x + fwd.x, b.y + fwd.y, { shape: stackShapes(b.storedLeft, b.storedRight) })) {
            b.storedLeft = null;
            b.storedRight = null;
            b.craftProgress = 0;
          } else {
            b.craftProgress = 1;
          }
        }
        return;
      }

      // H) LAKIERNIA 2x1
      if (b.type === 'painter' && b.storedLeft && b.storedRight) {
        b.craftProgress = (b.craftProgress || 0) + workDt / def.craftTime;
        if (b.craftProgress >= 1) {
          const fwd = DIRS[b.rot];
          const right = DIRS[(b.rot + 1) % 4];
          const outL = { x: b.x + fwd.x, y: b.y + fwd.y };
          const outR = { x: b.x + right.x + fwd.x, y: b.y + right.y + fwd.y };

          if (!b.pendingOutLeft && !b.pendingOutRight) {
            b.pendingOutLeft = paintShape(b.storedLeft, b.storedRight);
            b.pendingOutRight = 'WASTE';
          }
          if (b.pendingOutLeft && trySpawnOnTile(outL.x, outL.y, { shape: b.pendingOutLeft })) {
            b.pendingOutLeft = null;
          }
          if (b.pendingOutRight && trySpawnOnTile(outR.x, outR.y, { isWaste: true })) {
            b.pendingOutRight = null;
          }
          if (!b.pendingOutLeft && !b.pendingOutRight) {
            b.storedLeft = null;
            b.storedRight = null;
            b.craftProgress = 0;
          } else {
            b.craftProgress = 1;
          }
        }
        return;
      }

      // I) MIESZALNIK BARW 2x1
      if (b.type === 'mixer' && b.storedLeft && b.storedRight) {
        b.craftProgress = (b.craftProgress || 0) + workDt / def.craftTime;
        if (b.craftProgress >= 1) {
          const fwd = DIRS[b.rot];
          const mixed = COLOR_MIXES[`${b.storedLeft}+${b.storedRight}`] || b.storedLeft;
          if (trySpawnOnTile(b.x + fwd.x, b.y + fwd.y, { isDye: true, dyeColor: mixed })) {
            b.storedLeft = null;
            b.storedRight = null;
            b.craftProgress = 0;
          } else {
            b.craftProgress = 1;
          }
        }
        return;
      }

      // J) SYNTEZATOR 2x1 (Koło + Kwadrat -> Gwiazda + Żużel)
      if (b.type === 'synthesizer' && b.storedLeft && b.storedRight) {
        b.craftProgress = (b.craftProgress || 0) + workDt / def.craftTime;
        if (b.craftProgress >= 1) {
          const fwd = DIRS[b.rot];
          const right = DIRS[(b.rot + 1) % 4];
          const outL = { x: b.x + fwd.x, y: b.y + fwd.y };
          const outR = { x: b.x + right.x + fwd.x, y: b.y + right.y + fwd.y };

          if (!b.pendingOutLeft && !b.pendingOutRight) {
            const sL = normalizeShape(b.storedLeft);
            const sR = normalizeShape(b.storedRight);
            const cCol = sL.bottom[0]?.color || 'uncolored';
            const sqCol = sR.bottom[0]?.color || 'uncolored';
            const starCol = cCol !== 'uncolored' ? cCol : sqCol;
            b.pendingOutLeft = makeShape(fullLayer('star', starCol));
            b.pendingOutRight = 'WASTE';
          }
          if (b.pendingOutLeft && trySpawnOnTile(outL.x, outL.y, { shape: b.pendingOutLeft })) {
            b.pendingOutLeft = null;
          }
          if (b.pendingOutRight && trySpawnOnTile(outR.x, outR.y, { isWaste: true })) {
            b.pendingOutRight = null;
          }
          if (!b.pendingOutLeft && !b.pendingOutRight) {
            b.storedLeft = null;
            b.storedRight = null;
            b.craftProgress = 0;
          } else {
            b.craftProgress = 1;
          }
        }
        return;
      }

      // K) KUŹNIA KOMPONENTÓW 2x2 (3 receptury: Ogniwo+Stal, Stal, Przetop Żużla)
      if (b.type === 'foundry') {
        const canCellRecipe = (b.foundryStars || 0) >= 1 && (b.foundryCrystals || 0) >= 1;
        const canSteelRecipe = (b.foundryHybrids || 0) >= 1;
        const canRecycleRecipe = (state.tech.slagRecycling > 0) && (b.foundryWasteIn || 0) >= 2;

        if (!canCellRecipe && !canSteelRecipe && !canRecycleRecipe) {
          b.craftProgress = 0;
          return;
        }

        b.craftProgress = (b.craftProgress || 0) + workDt / def.craftTime;
        if (b.craftProgress >= 1) {
          if (canRecycleRecipe && !canCellRecipe && !canSteelRecipe) {
            b.foundryWasteIn -= 2;
            const gainM = Math.round(8 * prestigeMult);
            state.matter += gainM;
            if (callbacks.onResourceGain) callbacks.onResourceGain(gainM, 0);
            b.craftProgress = 0;
            uiDirty = true;
            return;
          }

          // Receptury hutnicze wymagają drożnego portu wylotowego Żużla!
          const exitPos = getFoundryWasteExit(b);
          if (trySpawnOnTile(exitPos.x, exitPos.y, { isWaste: true })) {
            const mult = Math.max(1, Math.round(1 * prestigeMult));
            if (canCellRecipe) {
              b.foundryStars--;
              b.foundryCrystals--;
              state.energyCells += mult;
              state.steelPlates += mult;
            } else if (canSteelRecipe) {
              b.foundryHybrids--;
              state.steelPlates += mult;
            }
            b.craftProgress = 0;
            uiDirty = true;
          } else {
            b.craftProgress = 1;
          }
        }
        return;
      }

      // L) ROZDZIELACZ 2x1 (obsługa trybów: even, prio_left, filter_waste)
      if (b.type === 'splitter' && b.storedItem) {
        const fwd = DIRS[b.rot];
        const right = DIRS[(b.rot + 1) % 4];
        const leftOut = { x: b.x + fwd.x, y: b.y + fwd.y };
        const rightOut = { x: b.x + right.x + fwd.x, y: b.y + right.y + fwd.y };
        const mode = (state.tech.smartSplitters > 0 && b.splitterMode) ? b.splitterMode : 'even';

        let order = [];
        if (mode === 'filter_waste') {
          order = b.storedItem.isWaste ? [rightOut] : [leftOut, rightOut];
        } else if (mode === 'prio_left') {
          order = [leftOut, rightOut];
        } else {
          const idx = (b.splitToggle || 0) % 2;
          order = idx === 0 ? [leftOut, rightOut] : [rightOut, leftOut];
        }

        for (let k = 0; k < order.length; k++) {
          const pos = order[k];
          if (trySpawnOnTile(pos.x, pos.y, b.storedItem)) {
            b.storedItem = null;
            b.splitToggle = ((b.splitToggle || 0) + 1) % 2;
            break;
          }
        }
        return;
      }

      // M) TUNEL WEJŚCIOWY
      if (b.type === 'tunnel_in' && b.storedItem) {
        const dir = DIRS[b.rot];
        const maxDist = getTunnelMaxRange();
        for (let dist = 1; dist <= maxDist; dist++) {
          const tx = b.x + dir.x * dist;
          const ty = b.y + dir.y * dist;
          const target = state.grid.get(`${tx},${ty}`);
          if (target && target.type === 'tunnel_out' && target.rot === b.rot) {
            const destX = target.x + dir.x;
            const destY = target.y + dir.y;
            if (trySpawnOnTile(destX, destY, b.storedItem)) {
              b.storedItem = null;
            }
            break;
          }
        }
      }
    });

    // 4. Ruch przedmiotów na taśmociągach oraz odbiór w Hubie
    const baseBeltSpeed = getBeltSpeed();
    const nowSec = performance.now() / 1000;
    let gainedMatter = 0;
    let gainedScience = 0;

    for (let i = state.beltItems.length - 1; i >= 0; i--) {
      const item = state.beltItems[i];
      const curKey = `${item.curX},${item.curY}`;
      const cell = state.grid.get(curKey);

      if (!cell) {
        occupied.delete(curKey);
        state.beltItems.splice(i, 1);
        continue;
      }

      // Odbiór w głównym Hubie
      if (cell.type === 'hub') {
        if (item.isWaste) {
          // Żużel nie ma prawa wjechać do Huba - utylizacja awaryjna z karą
          occupied.delete(curKey);
          state.beltItems.splice(i, 1);
          continue;
        }

        const s = normalizeShape(item.shape);
        const hasStar = !item.isDye && shapeHasType(s, 'star');
        const hasCrystal = !item.isDye && shapeHasType(s, 'crystal');
        const isLayered = !item.isDye && Boolean(s?.top);

        const baseSci = (hasStar ? 4 : 1) + (hasCrystal ? 3 : 0) + (isLayered ? 3 : 0);
        const baseMat = (hasStar ? 7 : 2) + (hasCrystal ? 5 : 0) + (isLayered ? 5 : 0);

        gainedScience += Math.max(1, Math.round(baseSci * prestigeMult));
        gainedMatter += Math.max(1, Math.round(baseMat * prestigeMult));
        uiDirty = true;

        if (!item.isDye) {
          // Sprawdź aktywny Kontrakt Orbitalny
          if (state.activeContract && shapesEqual(s, state.activeContract.targetShape)) {
            state.activeContract.delivered++;
            if (state.activeContract.delivered >= state.activeContract.required) {
              const c = state.activeContract;
              gainedMatter += c.rewardMatter;
              gainedScience += c.rewardScience;
              state.steelPlates += c.rewardSteel || 0;
              state.activeContract = null;
              state.contractCooldown = 45;
              if (callbacks.onContractComplete) callbacks.onContractComplete(c);
            }
          }

          // Sprawdź główny Cel Poziomu (lub Tryb Nieskończony 13+)
          const activeGoal = getActiveLevelGoal();
          if (activeGoal && shapesEqual(s, activeGoal.targetShape)) {
            state.goalDeliveryTimestamps.push(nowSec);
            if (activeGoal.mode === 'count') {
              state.currentLvlProgress++;
              if (state.currentLvlProgress >= activeGoal.requiredCount) {
                advanceMainLevel(callbacks);
              }
            }
          }
        }

        occupied.delete(curKey);
        state.beltItems.splice(i, 1);
        continue;
      }

      // Jeśli przedmiot wjechał bezpośrednio do maszyny (np. podany z innej maszyny obok lub na taśmie)
      if (cell.type !== 'belt') {
        if (insertItemIntoMachine(cell, item)) {
          occupied.delete(curKey);
          state.beltItems.splice(i, 1);
          uiDirty = true;
        }
        continue;
      }

      // Przesuwanie na taśmociągu
      const beltBoost = cell.isPowered ? (1 + 0.25 * eff) : 1.0;
      item.progress += dt * baseBeltSpeed * beltBoost;

      if (item.progress >= 1.0) {
        const dir = DIRS[cell.rot || 0];
        const nx = item.curX + dir.x;
        const ny = item.curY + dir.y;
        const nextKey = `${nx},${ny}`;
        const nextCell = state.grid.get(nextKey);

        if (!occupied.has(nextKey) && canEnterMachine(nextCell, item)) {
          occupied.delete(curKey);
          if (nextCell.type === 'belt' || nextCell.type === 'hub') {
            item.curX = nx;
            item.curY = ny;
            item.progress = 0;
            occupied.add(nextKey);
          } else {
            insertItemIntoMachine(nextCell, item);
            state.beltItems.splice(i, 1);
            uiDirty = true;
          }
        } else {
          item.progress = 1.0;
        }
      }
    }

    // 5. Okna czasowe dla wyzwań przepustowości (szt./min) oraz Fazy III Rozruchu Arki
    state.goalDeliveryTimestamps = state.goalDeliveryTimestamps.filter(ts => nowSec - ts <= 20);
    const currentGoalRate = Math.round((state.goalDeliveryTimestamps.length / 20) * 60);
    state._liveGoalRate = currentGoalRate;

    const activeGoal = getActiveLevelGoal();
    if (activeGoal && activeGoal.mode === 'rate') {
      if (currentGoalRate >= activeGoal.requiredRate) {
        state.rateHoldTimer = (state.rateHoldTimer || 0) + dt;
        uiDirty = true;
        if (state.rateHoldTimer >= activeGoal.holdSeconds) {
          state.rateHoldTimer = 0;
          advanceMainLevel(callbacks);
        }
      } else if (state.rateHoldTimer > 0) {
        state.rateHoldTimer = Math.max(0, state.rateHoldTimer - dt * 0.6);
        uiDirty = true;
      }
    }

    // Faza III Arki: 60s test mocy 120 MW + paliwa gwiezdnego
    state.arkDeliveryTimestamps = state.arkDeliveryTimestamps.filter(ts => nowSec - ts <= 20);
    const currentArkRate = Math.round((state.arkDeliveryTimestamps.length / 20) * 60);
    state._liveArkRate = currentArkRate;

    if (state.arkStage === 3) {
      let arkEntity = null;
      for (const [, b] of state.grid.entries()) {
        if (b.type === 'ark') { arkEntity = b; break; }
      }
      const stg3 = ARK_STAGES[2];
      if (arkEntity && arkEntity.isPowered && state.gridEfficiency >= 0.9 && currentArkRate >= stg3.requiredRate) {
        state.arkIgnitionTimer = Math.min(stg3.holdSeconds, (state.arkIgnitionTimer || 0) + dt);
        uiDirty = true;
        if (state.arkIgnitionTimer >= stg3.holdSeconds) {
          state.arkStage = 4; // Arka gotowa do wystrzelenia!
          if (callbacks.onArkReady) callbacks.onArkReady();
        }
      } else if (state.arkIgnitionTimer > 0) {
        state.arkIgnitionTimer = Math.max(0, state.arkIgnitionTimer - dt * 0.5);
        uiDirty = true;
      }
    }

    if (gainedMatter > 0 || gainedScience > 0) {
      state.matter += gainedMatter;
      state.sciencePoints += gainedScience;
      if (callbacks.onResourceGain) callbacks.onResourceGain(gainedMatter, gainedScience);
    }

    if (uiDirty && callbacks.onUIUpdate) {
      callbacks.onUIUpdate();
    }
  };

  function getActiveLevelGoal() {
    const { state, LEVELS } = window.Factory;
    if (state.currentLvlIndex < LEVELS.length) {
      return LEVELS[state.currentLvlIndex];
    }
    if (!state.endlessTargetShape) {
      state.endlessTargetShape = generateEndlessShape(state.endlessLevel || 13);
    }
    const req = 120 + ((state.endlessLevel || 13) - 12) * 35;
    return {
      lvl: state.endlessLevel || 13,
      mode: 'count',
      requiredCount: req,
      title: `Zlecenie Nieskończone #${(state.endlessLevel || 13) - 12}`,
      sub: 'Tryb Nieskończony — buduj wynik do rankingu Andrew Hub!',
      targetShape: state.endlessTargetShape
    };
  }

  function advanceMainLevel(callbacks) {
    const { state, LEVELS } = window.Factory;
    const finished = getActiveLevelGoal();
    state.currentLvlProgress = 0;
    state.rateHoldTimer = 0;
    state.goalDeliveryTimestamps = [];

    if (state.currentLvlIndex < LEVELS.length) {
      state.currentLvlIndex++;
    } else {
      state.endlessLevel = (state.endlessLevel || 13) + 1;
      state.endlessTargetShape = generateEndlessShape(state.endlessLevel);
    }

    const next = getActiveLevelGoal();
    if (callbacks?.onLevelUp) callbacks.onLevelUp(finished, next);
  }

  window.Factory.normalizeShape = normalizeShape;
  window.Factory.shapesEqual = shapesEqual;
  window.Factory.getFoundryWasteExit = getFoundryWasteExit;
  window.Factory.getActiveLevelGoal = getActiveLevelGoal;
  window.Factory.canEnterMachine = canEnterMachine;
})();
