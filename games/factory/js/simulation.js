window.Factory = window.Factory || {};

(function() {
  // Nadpisanie przeliczników prędkości zgodnie z nowym balansem PACE z config.js
  window.Factory.getBeltSpeed = function() {
    const { state, PACE } = window.Factory;
    const lvl = state.tech.beltSpeed || 0;
    const base = PACE ? PACE.baseBeltSpeed : 0.75;
    const step = PACE ? PACE.beltSpeedPerLvl : 0.16;
    return base + lvl * step;
  };

  window.Factory.getMinerCycleSeconds = function() {
    const { state, PACE } = window.Factory;
    const lvl = state.tech.minerSpeed || 0;
    const base = PACE ? PACE.baseMinerCycle : 3.2;
    const factor = PACE ? PACE.minerCycleFactor : 0.90;
    const coreBonus = PACE ? PACE.prestigeBonusPerCore : 0.20;
    const prestigeMult = 1 + (state.quantumCores || 0) * coreBonus;
    return (base * Math.pow(factor, lvl)) / prestigeMult;
  };

  window.Factory.getMachineSpeedMultiplier = function() {
    const { state, PACE } = window.Factory;
    const lvl = state.tech.machineSpeed || 0;
    const factor = PACE ? PACE.machineCycleFactor : 0.90;
    const coreBonus = PACE ? PACE.prestigeBonusPerCore : 0.20;
    const prestigeMult = 1 + (state.quantumCores || 0) * coreBonus;
    return (1 / Math.pow(factor, lvl)) * prestigeMult;
  };

  function normalizeShape(shape) {
    if (!shape) return null;
    if (Array.isArray(shape)) return { bottom: shape, top: null };
    return {
      bottom: Array.isArray(shape.bottom) ? shape.bottom : [null, null, null, null],
      top: Array.isArray(shape.top) ? shape.top : null
    };
  }

  function rotateLayerRight(layer) {
    return Array.isArray(layer) ? [layer[3], layer[0], layer[1], layer[2]] : null;
  }

  function rotateLayer180(layer) {
    return Array.isArray(layer) ? [layer[2], layer[3], layer[0], layer[1]] : null;
  }

  function rotateShapeRight(shape) {
    const s = normalizeShape(shape);
    return s ? { bottom: rotateLayerRight(s.bottom), top: s.top ? rotateLayerRight(s.top) : null } : null;
  }

  function rotateShape180(shape) {
    const s = normalizeShape(shape);
    return s ? { bottom: rotateLayer180(s.bottom), top: s.top ? rotateLayer180(s.top) : null } : null;
  }

  function mergeLayers(a, b) {
    if (!a) return b ? [...b] : null;
    if (!b) return [...a];
    if (a[0] && a[1] && a[2] && a[3] && b[0] && b[1] && b[2] && b[3]) {
      return [b[0], b[1], a[2], a[3]];
    }
    let overlap = false;
    for (let i = 0; i < 4; i++) if (a[i] && b[i]) { overlap = true; break; }
    if (!overlap) return [0, 1, 2, 3].map(i => a[i] || b[i] || null);

    const b180 = rotateLayer180(b);
    let overlap180 = false;
    for (let i = 0; i < 4; i++) if (a[i] && b180[i]) { overlap180 = true; break; }
    if (!overlap180) return [0, 1, 2, 3].map(i => a[i] || b180[i] || null);

    const b90 = rotateLayerRight(b);
    return [0, 1, 2, 3].map(i => a[i] || b90[i] || b[i] || null);
  }

  function combineShapes(shapeA, shapeB) {
    const a = normalizeShape(shapeA), b = normalizeShape(shapeB);
    if (!a) return b;
    if (!b) return a;
    return {
      bottom: mergeLayers(a.bottom, b.bottom),
      top: (a.top || b.top) ? mergeLayers(a.top, b.top) : null
    };
  }

  function stackShapes(baseShape, topShape) {
    const base = normalizeShape(baseShape), upper = normalizeShape(topShape);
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
    const sa = normalizeShape(a), sb = normalizeShape(b);
    if (!sa || !sb) return false;
    if (layersEqual(sa.bottom, sb.bottom) && layersEqual(sa.top, sb.top)) return true;
    if (sb.bottom.every(Boolean)) {
      const r180 = rotateShape180(sa);
      if (layersEqual(r180.bottom, sb.bottom) && layersEqual(r180.top, sb.top)) return true;
    }
    return false;
  }

  function shapeHasType(shape, quadType) {
    const s = normalizeShape(shape);
    if (!s) return false;
    return s.bottom.some(q => q && q.type === quadType) || (s.top ? s.top.some(q => q && q.type === quadType) : false);
  }

  function shapeIsColored(shape) {
    const s = normalizeShape(shape);
    if (!s) return false;
    const botCol = s.bottom.some(q => q && q.color && q.color !== 'uncolored');
    const topCol = s.top ? s.top.some(q => q && q.color && q.color !== 'uncolored') : false;
    return botCol || topCol;
  }

  function isFullBaseOfType(shape, quadType) {
    const s = normalizeShape(shape);
    return Boolean(s && !s.top && s.bottom.every(q => q && q.type === quadType));
  }

  function isHybridShape(shape) {
    const s = normalizeShape(shape);
    if (!s) return false;
    if (s.top && s.top.some(Boolean)) return true;
    const types = new Set();
    s.bottom.forEach(q => { if (q) types.add(q.type); });
    return types.size >= 2;
  }

  function getFoundryWasteExit(b) {
    const r = (b.rot || 0) % 4;
    if (r === 0) return { x: b.x + 1, y: b.y - 1 };
    if (r === 1) return { x: b.x + 2, y: b.y + 1 };
    if (r === 2) return { x: b.x,     y: b.y + 2 };
    return { x: b.x - 1, y: b.y };
  }

  function generateEndlessShape(levelNum) {
    const { makeQuad, makeShape, fullLayer } = window.Factory;
    const colors = ['red', 'green', 'blue', 'yellow', 'purple', 'cyan', 'white'];
    const baseTypes = ['circle', 'square', 'star'];
    const c1 = colors[(levelNum * 3) % colors.length];
    const c2 = colors[(levelNum * 5 + 1) % colors.length];
    const c3 = colors[(levelNum * 7 + 2) % colors.length];
    return makeShape(
      [makeQuad(baseTypes[levelNum % 3], c1), makeQuad(baseTypes[levelNum % 3], c1), makeQuad(baseTypes[(levelNum + 1) % 3], c2), makeQuad(baseTypes[(levelNum + 1) % 3], c2)],
      fullLayer(levelNum % 2 === 0 ? 'crystal' : 'star', c3)
    );
  }

  function getMainBuilding(cell) {
    if (!cell) return null;
    return cell.type.endsWith('_sec') ? window.Factory.state.grid.get(cell.partnerKey) : cell;
  }

  function canEnterMachine(nextCell, item) {
    if (!nextCell || !item) return false;
    const { state, ARK_STAGES } = window.Factory;

    if (item.isWaste) {
      if (nextCell.type === 'belt') return true;
      if (nextCell.type === 'incinerator') return (nextCell.fuelTimer || 0) <= 6;
      if (nextCell.type === 'landfill') return (nextCell.storedWaste || 0) < 100;
      if (nextCell.type === 'splitter' || nextCell.type === 'splitter_sec') {
        const m = getMainBuilding(nextCell);
        return Boolean(m && !m.storedItem);
      }
      if (nextCell.type === 'buffer') return (nextCell.bufferQueue?.length || 0) < 40;
      if (nextCell.type === 'tunnel_in') return !nextCell.storedItem;
      if (nextCell.type === 'foundry' || nextCell.type === 'foundry_sec') {
        if (!(state.tech.slagRecycling > 0)) return false;
        const m = getMainBuilding(nextCell);
        return Boolean(m && (m.foundryWasteIn || 0) < 4);
      }
      return false;
    }

    if (nextCell.type === 'belt' || nextCell.type === 'hub') return true;
    if (nextCell.type === 'buffer') return (nextCell.bufferQueue?.length || 0) < 40;
    if (nextCell.type === 'tunnel_in') return !nextCell.storedItem;

    if (nextCell.type === 'splitter' || nextCell.type === 'splitter_sec') {
      const m = getMainBuilding(nextCell);
      return Boolean(m && !m.storedItem);
    }
    if (nextCell.type === 'cutter' || nextCell.type === 'cutter_sec') {
      const m = getMainBuilding(nextCell);
      return Boolean(m && !item.isDye && !m.storedShape && !m.pendingOutLeft && !m.pendingOutRight);
    }

    if (nextCell.type === 'rotator') return !item.isDye && !nextCell.storedShape;
    if (nextCell.type === 'generator') return !item.isDye && shapeHasType(item.shape, 'star') && (nextCell.fuelTimer || 0) <= 8;

    if (nextCell.type === 'merger') return !item.isDye && !nextCell.storedLeft;
    if (nextCell.type === 'merger_sec') {
      const m = getMainBuilding(nextCell);
      return Boolean(m && !item.isDye && !m.storedRight);
    }

    if (nextCell.type === 'synthesizer') return !item.isDye && isFullBaseOfType(item.shape, 'circle') && !nextCell.storedLeft && !nextCell.pendingOutLeft && !nextCell.pendingOutRight;
    if (nextCell.type === 'synthesizer_sec') {
      const m = getMainBuilding(nextCell);
      return Boolean(m && !item.isDye && isFullBaseOfType(item.shape, 'square') && !m.storedRight && !m.pendingOutLeft && !m.pendingOutRight);
    }

    if (nextCell.type === 'painter') return !item.isDye && !nextCell.storedLeft && !nextCell.pendingOutLeft && !nextCell.pendingOutRight;
    if (nextCell.type === 'painter_sec') {
      const m = getMainBuilding(nextCell);
      return Boolean(m && item.isDye && !m.storedRight && !m.pendingOutLeft && !m.pendingOutRight);
    }

    if (nextCell.type === 'mixer') return item.isDye && !nextCell.storedLeft;
    if (nextCell.type === 'mixer_sec') {
      const m = getMainBuilding(nextCell);
      return Boolean(m && item.isDye && !m.storedRight);
    }

    if (nextCell.type === 'stacker') return !item.isDye && !nextCell.storedLeft;
    if (nextCell.type === 'stacker_sec') {
      const m = getMainBuilding(nextCell);
      return Boolean(m && !item.isDye && !m.storedRight);
    }

    if (nextCell.type === 'foundry' || nextCell.type === 'foundry_sec') {
      if (item.isDye) return false;
      const m = getMainBuilding(nextCell);
      if (!m) return false;
      if (shapeHasType(item.shape, 'crystal') && (m.foundryCrystals || 0) < 3) return true;
      if (shapeHasType(item.shape, 'star') && (m.foundryStars || 0) < 3) return true;
      if (isHybridShape(item.shape) && (m.foundryHybrids || 0) < 3) return true;
      return false;
    }

    if (nextCell.type === 'ark' || nextCell.type === 'ark_sec') {
      if (item.isDye || state.arkStage > 3) return false;
      const m = getMainBuilding(nextCell);
      if (!m || !m.isPowered || state.powerProducedMW <= 0) return false;
      const stg = ARK_STAGES[state.arkStage - 1];
      if (!stg) return false;
      if (stg.mode === 'deliver' && state.arkDelivered >= stg.requiredItems) return false;
      return shapesEqual(item.shape, stg.targetShape);
    }

    return false;
  }

  function insertItemIntoMachine(cell, item) {
    const { state } = window.Factory;

    if (cell.type === 'incinerator' && item.isWaste) {
      const durMult = 1 + (state.tech.fuelDuration || 0) * 0.25;
      cell.fuelMax = 16 * durMult;
      cell.fuelTimer = cell.fuelMax;
      return true;
    }
    if (cell.type === 'landfill' && item.isWaste) {
      cell.storedWaste = Math.min(100, (cell.storedWaste || 0) + 1);
      return true;
    }
    if (cell.type === 'generator' && !item.isDye && !item.isWaste) {
      const durMult = 1 + (state.tech.fuelDuration || 0) * 0.25;
      cell.fuelMax = (shapeHasType(item.shape, 'crystal') ? 34 : 20) * durMult;
      cell.fuelTimer = cell.fuelMax;
      return true;
    }
    if (cell.type === 'buffer') {
      cell.bufferQueue = cell.bufferQueue || [];
      cell.bufferQueue.push({ isDye: Boolean(item.isDye), isWaste: Boolean(item.isWaste), dyeColor: item.dyeColor || null, shape: item.shape || null });
      return true;
    }
    if (cell.type === 'tunnel_in') {
      cell.storedItem = { isDye: Boolean(item.isDye), isWaste: Boolean(item.isWaste), dyeColor: item.dyeColor || null, shape: item.shape || null };
      return true;
    }
    if (cell.type === 'splitter' || cell.type === 'splitter_sec') {
      const m = getMainBuilding(cell);
      if (!m) return false;
      m.storedItem = { isDye: Boolean(item.isDye), isWaste: Boolean(item.isWaste), dyeColor: item.dyeColor || null, shape: item.shape || null };
      return true;
    }
    if (cell.type === 'cutter' || cell.type === 'cutter_sec') {
      const m = getMainBuilding(cell);
      if (!m) return false;
      m.storedShape = normalizeShape(item.shape);
      return true;
    }
    if (cell.type === 'rotator') {
      cell.storedShape = normalizeShape(item.shape);
      return true;
    }

    if (['merger', 'painter', 'mixer', 'synthesizer', 'stacker'].includes(cell.type)) {
      cell.storedLeft = item.isDye ? item.dyeColor : normalizeShape(item.shape);
      return true;
    }
    if (['merger_sec', 'painter_sec', 'mixer_sec', 'synthesizer_sec', 'stacker_sec'].includes(cell.type)) {
      const m = getMainBuilding(cell);
      if (!m) return false;
      m.storedRight = item.isDye ? item.dyeColor : normalizeShape(item.shape);
      return true;
    }

    if (cell.type === 'foundry' || cell.type === 'foundry_sec') {
      const m = getMainBuilding(cell);
      if (!m) return false;
      if (item.isWaste) { m.foundryWasteIn = (m.foundryWasteIn || 0) + 1; return true; }
      if (shapeHasType(item.shape, 'crystal') && (m.foundryCrystals || 0) < 3) { m.foundryCrystals = (m.foundryCrystals || 0) + 1; return true; }
      if (shapeHasType(item.shape, 'star') && (m.foundryStars || 0) < 3) { m.foundryStars = (m.foundryStars || 0) + 1; return true; }
      m.foundryHybrids = (m.foundryHybrids || 0) + 1;
      return true;
    }

    if (cell.type === 'ark' || cell.type === 'ark_sec') {
      const nowSec = performance.now() / 1000;
      if (state.arkStage <= 2) state.arkDelivered++;
      else if (state.arkStage === 3) state.arkDeliveryTimestamps.push(nowSec);
      return true;
    }
    return false;
  }

  // Bilans mocy MW (uwzględnia zarówno powerMW maszyn ciężkich, jak i boostMW doładowanych maszyn podstawowych!)
  function updatePowerAndPollution(dt) {
    const { state, TOOL_MAP, ARK_STAGES, PYLON_LINK_RANGE, PYLON_POWER_RADIUS, GEN_POWER_RADIUS } = window.Factory;
    const powerNodes = [];
    const activeSources = [];
    const fullLandfills = [];
    const genMult = 1 + (state.tech.gridEfficiency || 0) * 0.15;
    let totalProduced = 0;

    state.grid.forEach(b => {
      b.isPowered = false;
      b.isPolluted = false;
      if (b.type.endsWith('_sec')) return;

      if (b.type === 'landfill' && (b.storedWaste || 0) >= 100) fullLandfills.push(b);

      if (b.type === 'pylon') {
        powerNodes.push({ b, radius: PYLON_POWER_RADIUS, mw: 0 });
      } else if (b.type === 'geothermal') {
        const mw = state.vents.has(`${b.x},${b.y}`) ? Math.round(18 * genMult) : 0;
        const node = { b, radius: GEN_POWER_RADIUS, mw };
        powerNodes.push(node);
        if (mw > 0) activeSources.push(node);
      } else if (b.type === 'incinerator' || b.type === 'generator') {
        let mw = 0;
        if ((b.fuelTimer || 0) > 0) {
          b.fuelTimer = Math.max(0, b.fuelTimer - dt);
          mw = Math.round((b.type === 'generator' ? 75 : 28) * genMult);
        }
        const node = { b, radius: GEN_POWER_RADIUS, mw };
        powerNodes.push(node);
        if (mw > 0) activeSources.push(node);
      }
    });

    const energized = new Set(activeSources);
    const queue = [...activeSources];
    while (queue.length > 0) {
      const cur = queue.shift();
      for (const other of powerNodes) {
        if (!energized.has(other) && Math.hypot(cur.b.x - other.b.x, cur.b.y - other.b.y) <= PYLON_LINK_RANGE) {
          energized.add(other);
          queue.push(other);
        }
      }
    }
    energized.forEach(n => { totalProduced += n.mw; });

    const links = [];
    for (let i = 0; i < powerNodes.length; i++) {
      for (let j = i + 1; j < powerNodes.length; j++) {
        const n1 = powerNodes[i], n2 = powerNodes[j];
        if (Math.hypot(n1.b.x - n2.b.x, n1.b.y - n2.b.y) <= PYLON_LINK_RANGE) {
          links.push({ x1: n1.b.x, y1: n1.b.y, x2: n2.b.x, y2: n2.b.y, live: energized.has(n1) && energized.has(n2) });
        }
      }
    }
    state._powerLinks = links;

    const energizedArr = Array.from(energized);
    let totalDemand = 0;

    state.grid.forEach(b => {
      if (b.type.endsWith('_sec') || b.type === 'hub') return;
      const def = TOOL_MAP[b.type];
      const halfSpan = def?.size === '3x3' ? 1.0 : (def?.size === '2x2' ? 0.5 : 0);
      const cx = b.x + halfSpan, cy = b.y + halfSpan;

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

      if (b.isPowered && totalProduced > 0) {
        let mwReq = 0;
        if (b.type === 'ark') {
          const stg = ARK_STAGES[Math.min(2, (state.arkStage || 1) - 1)];
          mwReq = stg ? stg.powerMW : 35;
        } else if (def) {
          if (def.powerMW > 0) mwReq = def.powerMW;
          else if (def.boostMW > 0) mwReq = def.boostMW;
        }
        totalDemand += mwReq;
      }

      if (Array.isArray(b.partnerKeys)) {
        b.partnerKeys.forEach(pk => {
          const sec = state.grid.get(pk);
          if (sec) { sec.isPowered = b.isPowered; sec.isPolluted = b.isPolluted; }
        });
      }
    });

    state.powerProducedMW = totalProduced;
    state.powerDemandMW = totalDemand;
    state.gridEfficiency = totalDemand === 0
      ? 1.0
      : (totalProduced >= totalDemand ? 1.0 : Math.max(0.15, totalProduced / totalDemand));
  }

  function updateOrbitalContracts(dt, callbacks) {
    const { state, LEVELS, PACE } = window.Factory;
    if (!(state.tech.orbitalUplink > 0)) return;
    if (!state.activeContract) {
      state.contractCooldown = (state.contractCooldown ?? 35) - dt;
      if (state.contractCooldown <= 0) {
        const maxPool = Math.max(1, Math.min(LEVELS.length, state.currentLvlIndex + 1));
        const picked = LEVELS[Math.floor(Math.random() * maxPool)];
        const req = 22 + Math.floor(Math.random() * 24) + state.currentLvlIndex * 4;
        const mult = 1 + (state.quantumCores || 0) * (PACE?.prestigeBonusPerCore || 0.20);
        state.activeContract = {
          title: `Kontrakt: ${picked.title.split(':').pop().trim()}`,
          targetShape: picked.targetShape, required: req, delivered: 0, timeLeft: 160,
          rewardMatter: Math.round((85 + req * 2.0) * mult),
          rewardScience: Math.round((30 + req * 0.9) * mult),
          rewardSteel: state.currentLvlIndex >= 5 ? 4 : 0
        };
        if (callbacks?.onUIUpdate) callbacks.onUIUpdate();
      }
    } else {
      state.activeContract.timeLeft -= dt;
      if (state.activeContract.timeLeft <= 0) {
        state.activeContract = null;
        state.contractCooldown = 45;
        if (callbacks?.onUIUpdate) callbacks.onUIUpdate();
      }
    }
  }

  window.Factory.updateSimulation = function(dt, callbacks = {}) {
    const {
      state, DIRS, ARK_STAGES, COLOR_MIXES, TOOL_MAP, PACE,
      fullLayer, makeShape, getBeltSpeed, getMinerCycleSeconds,
      getMachineSpeedMultiplier, getTunnelMaxRange
    } = window.Factory;

    updatePowerAndPollution(dt);
    updateOrbitalContracts(dt, callbacks);

    // Mapa zajętości kafelków + rezerwacje dla przedmiotów jadących już na głównej taśmie (zapobiega wciskaniu się z bocznych kopalni na ten sam piksel!)
    const itemByKey = new Map();
    const incomingBeltReserved = new Set();

    for (let i = 0; i < state.beltItems.length; i++) {
      const it = state.beltItems[i];
      const k = `${it.curX},${it.curY}`;
      itemByKey.set(k, it);

      if (it.progress > 0.32) {
        const cell = state.grid.get(k);
        if (cell && cell.type === 'belt') {
          const d = DIRS[cell.rot || 0];
          incomingBeltReserved.add(`${it.curX + d.x},${it.curY + d.y}`);
        }
      }
    }

    const trySpawnFrom = (fromX, fromY, tx, ty, itemProps) => {
      const key = `${tx},${ty}`;
      if (itemByKey.has(key) || incomingBeltReserved.has(key)) return false;
      const targetCell = state.grid.get(key);
      const dx = Math.max(-1, Math.min(1, tx - fromX));
      const dy = Math.max(-1, Math.min(1, ty - fromY));
      const candidate = {
        curX: tx,
        curY: ty,
        enterDX: dx,
        enterDY: dy,
        isDye: Boolean(itemProps.isDye),
        isWaste: Boolean(itemProps.isWaste),
        dyeColor: itemProps.dyeColor || null,
        shape: itemProps.shape || null,
        progress: 0.0
      };
      if (!canEnterMachine(targetCell, candidate)) return false;

      // Jeśli wylot maszyny styka się bezpośrednio z inną maszyną (bez taśmy pośredniej), przekaż od razu do odbiornika
      if (targetCell.type !== 'belt' && targetCell.type !== 'hub') {
        if (insertItemIntoMachine(targetCell, candidate)) {
          incomingBeltReserved.add(key);
          return true;
        }
        return false;
      }

      state.beltItems.push(candidate);
      itemByKey.set(key, candidate);
      return true;
    };

    const machineMult = getMachineSpeedMultiplier();
    const eff = state.gridEfficiency;
    const hasGridPower = state.powerProducedMW > 0;
    const prestigeMult = 1 + (state.quantumCores || 0) * (PACE?.prestigeBonusPerCore || 0.20);
    let uiDirty = false;

    state.grid.forEach(b => {
      if (b.type.endsWith('_sec') || b.type === 'hub' || b.type === 'belt') return;

      const def = TOOL_MAP[b.type];
      const needsPower = def && def.powerMW > 0;
      const isBoostable = def && (def.boostMW || 0) > 0;

      if (needsPower && (!b.isPowered || !hasGridPower)) return;

      const pollutionFactor = b.isPolluted ? 0.5 : 1.0;
      const powerSpeedFactor = needsPower
        ? eff
        : ((isBoostable && b.isPowered && hasGridPower) ? (1.0 + 0.35 * eff) : 1.0);
      const workDt = dt * machineMult * pollutionFactor * powerSpeedFactor;

      // A) EKSTRAKTOR
      if (b.type === 'miner') {
        const patch = state.patches.get(`${b.x},${b.y}`);
        if (!patch) return;
        const minerPowered = b.isPowered && hasGridPower;
        if (patch.subType === 'crystal' && !minerPowered && (state.tech.minerSpeed || 0) < 2) return;

        const minerBoost = minerPowered ? (1.0 + 0.40 * eff) : 1.0;
        const cycle = getMinerCycleSeconds() / (minerBoost * pollutionFactor);
        b.craftProgress = (b.craftProgress || 0) + dt / Math.max(0.35, cycle);
        if (b.craftProgress >= 1) {
          const dir = DIRS[b.rot || 0];
          const payload = patch.kind === 'dye'
            ? { isDye: true, dyeColor: patch.subType }
            : { isDye: false, shape: makeShape(fullLayer(patch.subType, patch.subType === 'crystal' ? 'cyan' : 'uncolored')) };
          if (trySpawnFrom(b.x, b.y, b.x + dir.x, b.y + dir.y, payload)) b.craftProgress = 0;
          else b.craftProgress = 1;
        }
        return;
      }

      // B) WYSYPISKO
      if (b.type === 'landfill' && (b.storedWaste || 0) > 0) {
        b.craftProgress = (b.craftProgress || 0) + dt / (def?.craftTime || 0.45);
        if (b.craftProgress >= 1) {
          const dir = DIRS[b.rot || 0];
          if (trySpawnFrom(b.x, b.y, b.x + dir.x, b.y + dir.y, { isWaste: true })) {
            b.storedWaste--;
            b.craftProgress = 0;
          } else b.craftProgress = 1;
        }
        return;
      }

      // C) MAGAZYN BUFOROWY
      if (b.type === 'buffer' && b.bufferQueue && b.bufferQueue.length > 0) {
        b.craftProgress = (b.craftProgress || 0) + dt / (def?.craftTime || 0.3);
        if (b.craftProgress >= 1) {
          const dir = DIRS[b.rot || 0];
          if (trySpawnFrom(b.x, b.y, b.x + dir.x, b.y + dir.y, b.bufferQueue[0])) {
            b.bufferQueue.shift();
            b.craftProgress = 0;
          } else b.craftProgress = 1;
        }
        return;
      }

      // D) PRZECINARKA 2x1
      if (b.type === 'cutter' && (b.storedShape || b.pendingOutLeft || b.pendingOutRight)) {
        if (b.storedShape) {
          b.craftProgress = (b.craftProgress || 0) + workDt / def.craftTime;
          if (b.craftProgress >= 1) {
            const src = normalizeShape(b.storedShape);
            const leftBot = [null, null, src.bottom[2], src.bottom[3]];
            const rightBot = [src.bottom[0], src.bottom[1], null, null];
            const leftTop = src.top ? [null, null, src.top[2], src.top[3]] : null;
            const rightTop = src.top ? [src.top[0], src.top[1], null, null] : null;

            const hasL = leftBot.some(Boolean) || (leftTop && leftTop.some(Boolean));
            const hasR = rightBot.some(Boolean) || (rightTop && rightTop.some(Boolean));
            b.pendingOutLeft = hasL ? makeShape(leftBot, leftTop) : null;
            b.pendingOutRight = hasR ? makeShape(rightBot, rightTop) : null;
            b.storedShape = null;
          }
        }
        if (!b.storedShape && (b.pendingOutLeft || b.pendingOutRight)) {
          const fwd = DIRS[b.rot], right = DIRS[(b.rot + 1) % 4];
          const secX = b.x + right.x, secY = b.y + right.y;
          const outL = { x: b.x + fwd.x, y: b.y + fwd.y };
          const outR = { x: secX + fwd.x, y: secY + fwd.y };
          const hasTileL = state.grid.has(`${outL.x},${outL.y}`);
          const hasTileR = state.grid.has(`${outR.x},${outR.y}`);

          if (b.pendingOutLeft) {
            if (trySpawnFrom(b.x, b.y, outL.x, outL.y, { shape: b.pendingOutLeft }) || (!hasTileL && hasTileR)) {
              b.pendingOutLeft = null;
            }
          }
          if (b.pendingOutRight) {
            if (trySpawnFrom(secX, secY, outR.x, outR.y, { shape: b.pendingOutRight }) || (!hasTileR && hasTileL)) {
              b.pendingOutRight = null;
            }
          }
          if (!b.pendingOutLeft && !b.pendingOutRight) b.craftProgress = 0;
          else b.craftProgress = 1;
        }
        return;
      }

      // E) ROTATOR 1x1
      if (b.type === 'rotator' && b.storedShape) {
        b.craftProgress = (b.craftProgress || 0) + workDt / def.craftTime;
        if (b.craftProgress >= 1) {
          const dir = DIRS[b.rot];
          if (trySpawnFrom(b.x, b.y, b.x + dir.x, b.y + dir.y, { shape: rotateShapeRight(b.storedShape) })) {
            b.storedShape = null; b.craftProgress = 0;
          } else b.craftProgress = 1;
        }
        return;
      }

      // F) MONTER 2x1
      if (b.type === 'merger' && b.storedLeft && b.storedRight) {
        b.craftProgress = (b.craftProgress || 0) + workDt / def.craftTime;
        if (b.craftProgress >= 1) {
          const fwd = DIRS[b.rot];
          if (trySpawnFrom(b.x, b.y, b.x + fwd.x, b.y + fwd.y, { shape: combineShapes(b.storedLeft, b.storedRight) })) {
            b.storedLeft = null; b.storedRight = null; b.craftProgress = 0;
          } else b.craftProgress = 1;
        }
        return;
      }

      // G) PIĘTROWNIK 2x1
      if (b.type === 'stacker' && b.storedLeft && b.storedRight) {
        b.craftProgress = (b.craftProgress || 0) + workDt / def.craftTime;
        if (b.craftProgress >= 1) {
          const fwd = DIRS[b.rot];
          if (trySpawnFrom(b.x, b.y, b.x + fwd.x, b.y + fwd.y, { shape: stackShapes(b.storedLeft, b.storedRight) })) {
            b.storedLeft = null; b.storedRight = null; b.craftProgress = 0;
          } else b.craftProgress = 1;
        }
        return;
      }

      // H) LAKIERNIA 2x1
      if (b.type === 'painter' && ((b.storedLeft && b.storedRight) || b.pendingOutLeft || b.pendingOutRight)) {
        if (b.storedLeft && b.storedRight) {
          b.craftProgress = (b.craftProgress || 0) + workDt / def.craftTime;
          if (b.craftProgress >= 1) {
            b.pendingOutLeft = paintShape(b.storedLeft, b.storedRight);
            b.pendingOutRight = 'WASTE';
            b.storedLeft = null; b.storedRight = null;
          }
        }
        if (b.pendingOutLeft || b.pendingOutRight) {
          const fwd = DIRS[b.rot], right = DIRS[(b.rot + 1) % 4];
          const secX = b.x + right.x, secY = b.y + right.y;
          const outL = { x: b.x + fwd.x, y: b.y + fwd.y };
          const outR = { x: secX + fwd.x, y: secY + fwd.y };
          if (b.pendingOutLeft && trySpawnFrom(b.x, b.y, outL.x, outL.y, { shape: b.pendingOutLeft })) b.pendingOutLeft = null;
          if (b.pendingOutRight && trySpawnFrom(secX, secY, outR.x, outR.y, { isWaste: true })) b.pendingOutRight = null;
          if (!b.pendingOutLeft && !b.pendingOutRight) b.craftProgress = 0;
          else b.craftProgress = 1;
        }
        return;
      }

      // I) MIESZALNIK 2x1
      if (b.type === 'mixer' && b.storedLeft && b.storedRight) {
        b.craftProgress = (b.craftProgress || 0) + workDt / def.craftTime;
        if (b.craftProgress >= 1) {
          const fwd = DIRS[b.rot];
          const mixed = COLOR_MIXES[`${b.storedLeft}+${b.storedRight}`] || b.storedLeft;
          if (trySpawnFrom(b.x, b.y, b.x + fwd.x, b.y + fwd.y, { isDye: true, dyeColor: mixed })) {
            b.storedLeft = null; b.storedRight = null; b.craftProgress = 0;
          } else b.craftProgress = 1;
        }
        return;
      }

      // J) SYNTEZATOR 2x1
      if (b.type === 'synthesizer' && ((b.storedLeft && b.storedRight) || b.pendingOutLeft || b.pendingOutRight)) {
        if (b.storedLeft && b.storedRight) {
          b.craftProgress = (b.craftProgress || 0) + workDt / def.craftTime;
          if (b.craftProgress >= 1) {
            const sL = normalizeShape(b.storedLeft), sR = normalizeShape(b.storedRight);
            const cCol = sL.bottom[0]?.color || 'uncolored';
            const sqCol = sR.bottom[0]?.color || 'uncolored';
            b.pendingOutLeft = makeShape(fullLayer('star', cCol !== 'uncolored' ? cCol : sqCol));
            b.pendingOutRight = 'WASTE';
            b.storedLeft = null; b.storedRight = null;
          }
        }
        if (b.pendingOutLeft || b.pendingOutRight) {
          const fwd = DIRS[b.rot], right = DIRS[(b.rot + 1) % 4];
          const secX = b.x + right.x, secY = b.y + right.y;
          const outL = { x: b.x + fwd.x, y: b.y + fwd.y };
          const outR = { x: secX + fwd.x, y: secY + fwd.y };
          if (b.pendingOutLeft && trySpawnFrom(b.x, b.y, outL.x, outL.y, { shape: b.pendingOutLeft })) b.pendingOutLeft = null;
          if (b.pendingOutRight && trySpawnFrom(secX, secY, outR.x, outR.y, { isWaste: true })) b.pendingOutRight = null;
          if (!b.pendingOutLeft && !b.pendingOutRight) b.craftProgress = 0;
          else b.craftProgress = 1;
        }
        return;
      }

      // K) KUŹNIA 2x2
      if (b.type === 'foundry') {
        const canCell = (b.foundryStars || 0) >= 1 && (b.foundryCrystals || 0) >= 1;
        const canSteel = (b.foundryHybrids || 0) >= 1;
        const canRecycle = (state.tech.slagRecycling > 0) && (b.foundryWasteIn || 0) >= 2;
        if (!canCell && !canSteel && !canRecycle) { b.craftProgress = 0; return; }

        b.craftProgress = (b.craftProgress || 0) + workDt / def.craftTime;
        if (b.craftProgress >= 1) {
          if (canRecycle && !canCell && !canSteel) {
            b.foundryWasteIn -= 2;
            const gainM = Math.round(8 * prestigeMult);
            state.matter += gainM;
            if (callbacks.onResourceGain) callbacks.onResourceGain(gainM, 0);
            b.craftProgress = 0; uiDirty = true;
            return;
          }
          const exitPos = getFoundryWasteExit(b);
          const fromX = Math.max(b.x, Math.min(b.x + 1, exitPos.x));
          const fromY = Math.max(b.y, Math.min(b.y + 1, exitPos.y));
          if (trySpawnFrom(fromX, fromY, exitPos.x, exitPos.y, { isWaste: true })) {
            const mult = Math.max(1, Math.round(1 * prestigeMult));
            if (canCell) { b.foundryStars--; b.foundryCrystals--; state.energyCells += mult; state.steelPlates += mult; }
            else if (canSteel) { b.foundryHybrids--; state.steelPlates += mult; }
            b.craftProgress = 0; uiDirty = true;
          } else b.craftProgress = 1;
        }
        return;
      }

      // L) ROZDZIELACZ 2x1
      if (b.type === 'splitter' && b.storedItem) {
        const fwd = DIRS[b.rot], right = DIRS[(b.rot + 1) % 4];
        const secX = b.x + right.x, secY = b.y + right.y;
        const leftOut = { fx: b.x, fy: b.y, x: b.x + fwd.x, y: b.y + fwd.y };
        const rightOut = { fx: secX, fy: secY, x: secX + fwd.x, y: secY + fwd.y };
        const mode = (state.tech.smartSplitters > 0 && b.splitterMode) ? b.splitterMode : 'even';

        let order = [];
        if (mode === 'filter_waste') order = b.storedItem.isWaste ? [rightOut] : [leftOut, rightOut];
        else if (mode === 'prio_left') order = [leftOut, rightOut];
        else order = ((b.splitToggle || 0) % 2 === 0) ? [leftOut, rightOut] : [rightOut, leftOut];

        for (let k = 0; k < order.length; k++) {
          const o = order[k];
          if (trySpawnFrom(o.fx, o.fy, o.x, o.y, b.storedItem)) {
            b.storedItem = null;
            b.splitToggle = ((b.splitToggle || 0) + 1) % 2;
            break;
          }
        }
        return;
      }

      // M) TUNEL WEJŚCIOWY
      if (b.type === 'tunnel_in' && b.storedItem) {
        const dir = DIRS[b.rot], maxDist = getTunnelMaxRange();
        for (let dist = 1; dist <= maxDist; dist++) {
          const tx = b.x + dir.x * dist, ty = b.y + dir.y * dist;
          const target = state.grid.get(`${tx},${ty}`);
          if (target && target.type === 'tunnel_out' && target.rot === b.rot) {
            if (trySpawnFrom(target.x, target.y, target.x + dir.x, target.y + dir.y, b.storedItem)) {
              b.storedItem = null;
            }
            break;
          }
        }
      }
    });

    // Ruch przedmiotów na taśmociągach ze stałym odstępem (bez nakładania na siebie!) i odbiór w Rdzeniu
    const baseBeltSpeed = getBeltSpeed();
    const nowSec = performance.now() / 1000;
    let gainedMatter = 0, gainedScience = 0;

    for (let i = state.beltItems.length - 1; i >= 0; i--) {
      const item = state.beltItems[i];
      const curKey = `${item.curX},${item.curY}`;
      const cell = state.grid.get(curKey);
      if (!cell) {
        itemByKey.delete(curKey);
        state.beltItems.splice(i, 1);
        continue;
      }

      // Odbiór w fioletowym Rdzeniu Bazy
      if (cell.type === 'hub') {
        if (item.isWaste) {
          itemByKey.delete(curKey);
          state.beltItems.splice(i, 1);
          continue;
        }
        const s = normalizeShape(item.shape);
        const activeGoal = getActiveLevelGoal();
        const isGoalMatch = !item.isDye && activeGoal && shapesEqual(s, activeGoal.targetShape);
        const isContractMatch = !item.isDye && state.activeContract && shapesEqual(s, state.activeContract.targetShape);

        const hasStar = !item.isDye && shapeHasType(s, 'star');
        const hasCrystal = !item.isDye && shapeHasType(s, 'crystal');
        const isLayered = !item.isDye && Boolean(s?.top);
        const isComplex = !item.isDye && (hasStar || hasCrystal || isLayered || isHybridShape(s) || shapeIsColored(s));

        const baseSci = 1 + (hasStar ? 2 : 0) + (hasCrystal ? 2 : 0) + (isLayered ? 2 : 0);
        const baseMat = 2 + (hasStar ? 3 : 0) + (hasCrystal ? 3 : 0) + (isLayered ? 3 : 0);

        if (isGoalMatch || isContractMatch) {
          gainedScience += Math.max(1, Math.round(baseSci * prestigeMult));
          gainedMatter += Math.max(2, Math.round(baseMat * prestigeMult));
        } else if (isComplex) {
          gainedScience += Math.max(1, Math.round(baseSci * 0.55 * prestigeMult));
          gainedMatter += Math.max(1, Math.round(baseMat * 0.6 * prestigeMult));
        } else {
          // Surowe kształty spoza aktualnego celu dają wyłącznie +1 Materii z recyklingu (0 Nauki)
          gainedMatter += 1;
        }

        state._totalHubDeliveries = (state._totalHubDeliveries || 0) + 1;
        uiDirty = true;

        if (!item.isDye) {
          if (isContractMatch) {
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
          if (isGoalMatch) {
            state.goalDeliveryTimestamps.push(nowSec);
            if (activeGoal.mode === 'count') {
              state.currentLvlProgress++;
              if (state.currentLvlProgress >= activeGoal.requiredCount) advanceMainLevel(callbacks);
            }
          }
        }
        itemByKey.delete(curKey);
        state.beltItems.splice(i, 1);
        continue;
      }

      if (cell.type !== 'belt') {
        if (insertItemIntoMachine(cell, item)) {
          itemByKey.delete(curKey);
          state.beltItems.splice(i, 1);
          uiDirty = true;
        }
        continue;
      }

      // Przesuwanie na taśmie (stała prędkość mechaniczna + pilnowanie odstępu od przedmiotu z przodu!)
      const dir = DIRS[cell.rot || 0];
      const nx = item.curX + dir.x, ny = item.curY + dir.y;
      const nextKey = `${nx},${ny}`;
      const nextCell = state.grid.get(nextKey);
      const aheadItem = itemByKey.get(nextKey);

      const desiredProg = item.progress + dt * baseBeltSpeed;

      if (aheadItem) {
        // Zachowaj pełny odstęp 1 kafelka za poprzedzającym przedmiotem; w korku zatrzymaj na środku (0.5)
        const cap = (nextCell && nextCell.type === 'belt')
          ? Math.max(0.5, Math.min(0.98, aheadItem.progress))
          : 0.5;
        item.progress = item.progress > cap ? item.progress : Math.min(desiredProg, cap);
      } else if (!canEnterMachine(nextCell, item)) {
        // Brak odbiornika lub pełna maszyna przed nami — zatrzymaj czysto na środku kafelka taśmy (0.5)
        item.progress = item.progress > 0.5 ? item.progress : Math.min(desiredProg, 0.5);
      } else {
        item.progress = desiredProg;
        if (item.progress >= 1.0) {
          itemByKey.delete(curKey);
          if (nextCell.type === 'belt' || nextCell.type === 'hub') {
            item.curX = nx;
            item.curY = ny;
            item.enterDX = dir.x;
            item.enterDY = dir.y;
            item.progress = Math.min(0.45, item.progress - 1.0);
            itemByKey.set(nextKey, item);
          } else {
            insertItemIntoMachine(nextCell, item);
            state.beltItems.splice(i, 1);
            uiDirty = true;
          }
        }
      }
    }

    // Okna czasowe dla wyzwań przepustowości (szt./min) oraz Fazy III Rozruchu Arki
    state.goalDeliveryTimestamps = state.goalDeliveryTimestamps.filter(ts => nowSec - ts <= 20);
    const currentGoalRate = Math.round((state.goalDeliveryTimestamps.length / 20) * 60);
    state._liveGoalRate = currentGoalRate;

    const activeGoal = getActiveLevelGoal();
    if (activeGoal && activeGoal.mode === 'rate') {
      if (currentGoalRate >= activeGoal.requiredRate) {
        state.rateHoldTimer = (state.rateHoldTimer || 0) + dt; uiDirty = true;
        if (state.rateHoldTimer >= activeGoal.holdSeconds) { state.rateHoldTimer = 0; advanceMainLevel(callbacks); }
      } else if (state.rateHoldTimer > 0) {
        state.rateHoldTimer = Math.max(0, state.rateHoldTimer - dt * 0.6); uiDirty = true;
      }
    }

    state.arkDeliveryTimestamps = state.arkDeliveryTimestamps.filter(ts => nowSec - ts <= 20);
    const currentArkRate = Math.round((state.arkDeliveryTimestamps.length / 20) * 60);
    state._liveArkRate = currentArkRate;

    if (state.arkStage === 3) {
      let arkEntity = null;
      for (const [, b] of state.grid.entries()) if (b.type === 'ark') { arkEntity = b; break; }
      const stg3 = ARK_STAGES[2];
      if (arkEntity && arkEntity.isPowered && hasGridPower && state.gridEfficiency >= 0.9 && currentArkRate >= stg3.requiredRate) {
        state.arkIgnitionTimer = Math.min(stg3.holdSeconds, (state.arkIgnitionTimer || 0) + dt); uiDirty = true;
        if (state.arkIgnitionTimer >= stg3.holdSeconds) {
          state.arkStage = 4;
          if (callbacks.onArkReady) callbacks.onArkReady();
        }
      } else if (state.arkIgnitionTimer > 0) {
        state.arkIgnitionTimer = Math.max(0, state.arkIgnitionTimer - dt * 0.5); uiDirty = true;
      }
    }

    if (gainedMatter > 0 || gainedScience > 0) {
      state.matter += gainedMatter; state.sciencePoints += gainedScience;
      if (callbacks.onResourceGain) callbacks.onResourceGain(gainedMatter, gainedScience);
    }
    if (uiDirty && callbacks.onUIUpdate) callbacks.onUIUpdate();
  };

  function getActiveLevelGoal() {
    const { state, LEVELS } = window.Factory;
    if (state.currentLvlIndex < LEVELS.length) return LEVELS[state.currentLvlIndex];
    if (!state.endlessTargetShape) state.endlessTargetShape = generateEndlessShape(state.endlessLevel || 13);
    const req = 160 + ((state.endlessLevel || 13) - 12) * 45;
    return {
      lvl: state.endlessLevel || 13, mode: 'count', requiredCount: req,
      title: `Zlecenie Nieskończone #${(state.endlessLevel || 13) - 12}`,
      sub: 'Tryb Nieskończony — buduj wynik do rankingu Andrew Hub!',
      recipeHint: '🧪 <b>Tryb Nieskończony:</b> Połącz kolorowe połówki w Monterze [5] i nałóż górną warstwę w Piętrowniku [Y].',
      targetShape: state.endlessTargetShape
    };
  }

  function advanceMainLevel(callbacks) {
    const { state, LEVELS } = window.Factory;
    const finished = getActiveLevelGoal();
    state.currentLvlProgress = 0; state.rateHoldTimer = 0; state.goalDeliveryTimestamps = [];
    if (state.currentLvlIndex < LEVELS.length) state.currentLvlIndex++;
    else { state.endlessLevel = (state.endlessLevel || 13) + 1; state.endlessTargetShape = generateEndlessShape(state.endlessLevel); }
    if (callbacks?.onLevelUp) callbacks.onLevelUp(finished, getActiveLevelGoal());
  }

  window.Factory.normalizeShape = normalizeShape;
  window.Factory.shapesEqual = shapesEqual;
  window.Factory.getFoundryWasteExit = getFoundryWasteExit;
  window.Factory.getActiveLevelGoal = getActiveLevelGoal;
  window.Factory.canEnterMachine = canEnterMachine;
})();
