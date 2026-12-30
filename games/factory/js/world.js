window.Factory = window.Factory || {};

const LOCAL_FACTORY_SAVE_KEY = 'andrew_hub_factory_v2_save';

window.Factory.createDefaultTechLevels = function() {
  const levels = {};
  window.Factory.TECH_TREE.forEach(t => { levels[t.id] = 0; });
  return levels;
};

window.Factory.state = {
  camera: { x: 0, y: 0, zoom: 1.0 },
  currentTool: 'belt',
  currentCategory: 'all',
  currentRotation: 1,
  soundEnabled: true,
  showMapLabels: true,

  // Samouczek
  tutorialActive: true,
  tutorialStep: 0,
  tutorialDone: false,

  // Zasoby i statystyki
  matter: 250,
  sciencePoints: 0,
  steelPlates: 0,
  energyCells: 0,
  quantumCores: 0,
  prestigeCount: 0,

  matterPerMinute: 0,
  sciencePerMinute: 0,
  _totalHubDeliveries: 0,
  _isResetting: false,

  // Sieć energetyczna
  powerProducedMW: 0,
  powerDemandMW: 0,
  gridEfficiency: 1.0,
  _powerLinks: [],

  // Poziomy i wyzwania przepustowości
  currentLvlIndex: 0,
  currentLvlProgress: 0,
  rateHoldTimer: 0,
  goalDeliveryTimestamps: [],
  endlessTargetShape: null,
  endlessLevel: 13,

  // 3-etapowa Arka
  arkStage: 1,
  arkDelivered: 0,
  arkIgnitionTimer: 0,
  arkDeliveryTimestamps: [],

  // Kontrakt Orbitalny
  activeContract: null,
  contractCooldown: 45,

  // Technologie z Laboratorium
  tech: window.Factory.createDefaultTechLevels(),

  // Schowek Blueprintów i Inspektor
  blueprintClipboard: null,
  inspectedKey: null,

  // Świat i delty terenu
  mapSeed: 123456,
  lastSaveTime: Date.now(),
  drilledRocks: new Set(),
  bridgedChasms: new Set(),

  patches: new Map(),
  vents: new Set(),
  chasms: new Set(),
  rocks: new Set(),
  clusterLabels: [], // [{ x, y, text, color }]
  grid: new Map(),
  beltItems: []
};

window.Factory.getBeltSpeed = function() {
  const lvl = window.Factory.state.tech.beltSpeed || 0;
  return 1.05 + lvl * 0.28;
};

window.Factory.getMinerCycleSeconds = function() {
  const lvl = window.Factory.state.tech.minerSpeed || 0;
  const prestigeMult = 1 + (window.Factory.state.quantumCores || 0) * 0.25;
  return (2.0 * Math.pow(0.85, lvl)) / prestigeMult;
};

window.Factory.getMachineSpeedMultiplier = function() {
  const lvl = window.Factory.state.tech.machineSpeed || 0;
  const prestigeMult = 1 + (window.Factory.state.quantumCores || 0) * 0.25;
  return (1 / Math.pow(0.87, lvl)) * prestigeMult;
};

window.Factory.getTunnelMaxRange = function() {
  const lvl = window.Factory.state.tech.tunnelRange || 0;
  return [5, 8, 10, 12][Math.min(3, lvl)];
};

window.Factory.getHubSize = function() {
  return 2 + (window.Factory.state.tech.hubSize || 0);
};

window.Factory.isToolUnlocked = function(toolId) {
  const { state, TOOL_MAP } = window.Factory;
  const def = TOOL_MAP[toolId];
  if (!def) return false;
  if (def.requiresTech && !(state.tech[def.requiresTech] > 0)) return false;
  const unlockedLvl = state.currentLvlIndex + 1;
  return unlockedLvl >= (def.unlockedAtLvl || 1) || (state.prestigeCount > 0 && def.unlockedAtLvl <= 3);
};

window.Factory.getExtraTiles = function(type, gx, gy, rot) {
  const { TOOL_MAP, DIRS } = window.Factory;
  const def = TOOL_MAP[type];
  if (!def || def.size === '1x1') return [];

  if (def.size === '2x1') {
    const rightDir = DIRS[(rot + 1) % 4];
    return [{ x: gx + rightDir.x, y: gy + rightDir.y }];
  }

  const dim = def.size === '2x2' ? 2 : (def.size === '3x3' ? 3 : 1);
  const tiles = [];
  for (let dx = 0; dx < dim; dx++) {
    for (let dy = 0; dy < dim; dy++) {
      if (dx === 0 && dy === 0) continue;
      tiles.push({ x: gx + dx, y: gy + dy });
    }
  }
  return tiles;
};

function createRNG(seed) {
  let a = seed >>> 0;
  return function() {
    let t = (a += 0x6D2B79F5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

window.Factory.rebuildHub = function() {
  const { state, getHubSize } = window.Factory;
  const size = getHubSize();

  for (const [key, cell] of state.grid.entries()) {
    if (cell.type === 'hub') state.grid.delete(key);
  }

  const startOffset = -Math.floor((size - 2) / 2);
  const endOffset = startOffset + size - 1;

  for (let x = startOffset; x <= endOffset; x++) {
    for (let y = startOffset; y <= endOffset; y++) {
      const key = `${x},${y}`;
      state.rocks.delete(key);
      state.chasms.delete(key);
      state.vents.delete(key);
      state.patches.delete(key);
      state.grid.set(key, { type: 'hub', x, y, rot: 0 });
    }
  }
};

const DEPOSIT_LABEL_META = {
  circle:  { text: '⚪ Złoże Kół',        color: '#cbd5e1' },
  square:  { text: '⬜ Złoże Kwadratów',  color: '#cbd5e1' },
  crystal: { text: '💎 Kryształy',        color: '#38bdf8' },
  red:     { text: '🔴 Barwnik Czerwony', color: '#ff6b6b' },
  green:   { text: '🟢 Barwnik Zielony',  color: '#4ade80' },
  blue:    { text: '🔵 Barwnik Niebieski', color: '#60a5fa' }
};

window.Factory.generateTerrainFromSeed = function(seed) {
  const { state } = window.Factory;
  state.mapSeed = (typeof seed === 'number' && !isNaN(seed)) ? seed : Math.floor(Math.random() * 1000000);
  const rng = createRNG(state.mapSeed);

  state.patches.clear();
  state.rocks.clear();
  state.vents.clear();
  state.chasms.clear();
  state.clusterLabels = [];

  const SAFE_ZONE = 5;
  const isSafe = (gx, gy) => gx >= -SAFE_ZONE && gx <= SAFE_ZONE + 1 && gy >= -SAFE_ZONE && gy <= SAFE_ZONE + 1;

  function placeCluster(cx, cy, r, kind, subType, addLabel = true) {
    const rCeil = Math.ceil(r);
    let placedCount = 0;
    for (let x = -rCeil; x <= rCeil; x++) {
      for (let y = -rCeil; y <= rCeil; y++) {
        const jitter = (rng() - 0.5) * 0.65;
        if (Math.hypot(x, y) <= r + jitter) {
          const gx = cx + x, gy = cy + y;
          if (!isSafe(gx, gy)) {
            const key = `${gx},${gy}`;
            state.rocks.delete(key);
            state.chasms.delete(key);
            state.vents.delete(key);
            state.patches.set(key, { kind, subType });
            placedCount++;
          }
        }
      }
    }
    if (addLabel && placedCount >= 4 && DEPOSIT_LABEL_META[subType]) {
      state.clusterLabels.push({
        x: cx + 0.5,
        y: cy - r * 0.65,
        text: DEPOSIT_LABEL_META[subType].text,
        color: DEPOSIT_LABEL_META[subType].color
      });
    }
  }

  function placeRibbon(targetSet, cx, cy, length, thickness, labelInfo = null) {
    let currX = cx, currY = cy;
    const angle = rng() * Math.PI * 2;
    const dx = Math.cos(angle), dy = Math.sin(angle);
    let midX = cx, midY = cy, count = 0;

    for (let step = 0; step < length; step++) {
      const ox = Math.round(currX + (rng() - 0.5) * 1.4);
      const oy = Math.round(currY + (rng() - 0.5) * 1.4);
      if (step === Math.floor(length / 2)) { midX = ox; midY = oy; }
      for (let rx = -thickness; rx <= thickness; rx++) {
        for (let ry = -thickness; ry <= thickness; ry++) {
          if (Math.hypot(rx, ry) <= thickness + (rng() - 0.5) * 0.45) {
            const gx = ox + rx, gy = oy + ry;
            const key = `${gx},${gy}`;
            if (!isSafe(gx, gy) && !state.patches.has(key) && !state.vents.has(key)) {
              targetSet.add(key);
              count++;
            }
          }
        }
      }
      currX += dx; currY += dy;
    }
    if (labelInfo && count >= 4) {
      state.clusterLabels.push({ x: midX + 0.5, y: midY - 0.6, text: labelInfo.text, color: labelInfo.color });
    }
  }

  // 1. Gwarantowany pierwszy pierścień surowców wokół Huba
  const baseAngle = rng() * Math.PI * 2;
  const starterDefs = [
    { kind: 'shape', subType: 'circle',  dist: 8 + rng() * 2.2, r: 2.8 },
    { kind: 'shape', subType: 'square',  dist: 8 + rng() * 2.2, r: 2.8 },
    { kind: 'shape', subType: 'circle',  dist: 11 + rng() * 2.8, r: 2.5 },
    { kind: 'shape', subType: 'square',  dist: 11 + rng() * 2.8, r: 2.5 },
    { kind: 'dye',   subType: 'red',     dist: 13 + rng() * 3.0, r: 2.3 },
    { kind: 'dye',   subType: 'green',   dist: 13 + rng() * 3.0, r: 2.3 },
    { kind: 'dye',   subType: 'blue',    dist: 13 + rng() * 3.0, r: 2.3 },
    { kind: 'shape', subType: 'crystal', dist: 16 + rng() * 3.0, r: 2.3 },
    { kind: 'shape', subType: 'crystal', dist: 18 + rng() * 3.5, r: 2.4 }
  ];

  starterDefs.forEach((def, idx) => {
    const a = baseAngle + (idx * Math.PI * 2) / starterDefs.length + (rng() - 0.5) * 0.25;
    placeCluster(Math.round(Math.cos(a) * def.dist), Math.round(Math.sin(a) * def.dist), def.r, def.kind, def.subType, true);
  });

  // 2. Szczeliny Geotermalne (3 blisko bazy z podpisem + 12 dalej)
  for (let i = 0; i < 15; i++) {
    const dist = i < 3 ? (9 + rng() * 4.5) : (18 + rng() * 34);
    const a = rng() * Math.PI * 2;
    const vx = Math.round(Math.cos(a) * dist);
    const vy = Math.round(Math.sin(a) * dist);
    const vk = `${vx},${vy}`;
    if (!isSafe(vx, vy) && !state.patches.has(vk)) {
      state.vents.add(vk);
      if (i < 4) {
        state.clusterLabels.push({ x: vx + 0.5, y: vy - 0.55, text: '🌋 Geotermia (+18 MW)', color: '#fb923c' });
      }
    }
  }

  // 3. Dalsze złoża proceduralne
  const shapePool = ['circle', 'square', 'circle', 'square', 'crystal'];
  const dyePool = ['red', 'green', 'blue'];
  for (let i = 0; i < 28; i++) {
    const a = rng() * Math.PI * 2;
    const dist = 19 + rng() * 34;
    const cx = Math.round(Math.cos(a) * dist), cy = Math.round(Math.sin(a) * dist);
    if (rng() < 0.35) {
      placeCluster(cx, cy, 2.0 + rng() * 1.4, 'dye', dyePool[Math.floor(rng() * dyePool.length)], i < 12);
    } else {
      placeCluster(cx, cy, 2.3 + rng() * 1.7, 'shape', shapePool[Math.floor(rng() * shapePool.length)], i < 12);
    }
  }

  // 4. Wyrwy / Rozpadliny (pod Tunele lub Stalowe Pomosty)
  for (let i = 0; i < 14; i++) {
    const a = rng() * Math.PI * 2;
    const dist = 13 + rng() * 36;
    placeRibbon(
      state.chasms,
      Math.round(Math.cos(a) * dist),
      Math.round(Math.sin(a) * dist),
      4 + Math.floor(rng() * 5),
      1,
      i < 4 ? { text: '⛔ Wyrwa (Tunel/Pomost)', color: '#facc15' } : null
    );
  }

  // 5. Głazy Skalne
  for (let i = 0; i < 24; i++) {
    const a = rng() * Math.PI * 2;
    const dist = 10 + rng() * 38;
    placeRibbon(state.rocks, Math.round(Math.cos(a) * dist), Math.round(Math.sin(a) * dist), 3 + Math.floor(rng() * 5), rng() < 0.72 ? 1 : 2);
  }
  for (const ck of state.chasms) state.rocks.delete(ck);

  state.drilledRocks.forEach(k => state.rocks.delete(k));
  state.bridgedChasms.forEach(k => state.chasms.delete(k));
};

window.Factory.initInitialWorld = function(customSeed) {
  const { state, generateTerrainFromSeed, rebuildHub } = window.Factory;
  state.drilledRocks.clear();
  state.bridgedChasms.clear();
  state.grid.clear();
  state.beltItems = [];
  state.inspectedKey = null;
  state._powerLinks = [];
  generateTerrainFromSeed(customSeed);
  rebuildHub();
};

window.Factory.createBuildingEntity = function(type, gx, gy, rot, extraProps = {}) {
  const extraTiles = window.Factory.getExtraTiles(type, gx, gy, rot);
  const partnerKeys = extraTiles.map(t => `${t.x},${t.y}`);
  return {
    type,
    x: gx,
    y: gy,
    rot: rot || 0,
    partnerKey: partnerKeys[0] || null,
    partnerKeys,
    craftProgress: 0,
    fuelTimer: Number(extraProps.fuelTimer) || 0,
    fuelMax: Number(extraProps.fuelMax) || 15,
    storedWaste: Number(extraProps.storedWaste) || 0,
    splitterMode: extraProps.splitterMode || 'even',
    splitToggle: 0,
    storedShape: null,
    storedLeft: null,
    storedRight: null,
    storedItem: null,
    bufferQueue: Array.isArray(extraProps.bufferQueue) ? extraProps.bufferQueue : [],
    foundryHybrids: Number(extraProps.foundryHybrids) || 0,
    foundryStars: Number(extraProps.foundryStars) || 0,
    foundryCrystals: Number(extraProps.foundryCrystals) || 0,
    foundryWasteIn: Number(extraProps.foundryWasteIn) || 0,
    pendingOutLeft: null,
    pendingOutRight: null,
    isPowered: false,
    isPolluted: false
  };
};

window.Factory.serializeGameState = function() {
  const { state } = window.Factory;
  const buildings = [];
  for (const [, b] of state.grid.entries()) {
    if (b.type === 'hub' || b.type.endsWith('_sec')) continue;
    const entry = { t: b.type, x: b.x, y: b.y, r: b.rot || 0 };
    if (b.fuelTimer > 0) entry.ft = Math.round(b.fuelTimer * 10) / 10;
    if (b.storedWaste > 0) entry.sw = b.storedWaste;
    if (b.splitterMode && b.splitterMode !== 'even') entry.sm = b.splitterMode;
    buildings.push(entry);
  }

  return {
    version: 5,
    mapSeed: state.mapSeed,
    lastSaveTime: Date.now(),
    showMapLabels: state.showMapLabels !== false,
    tutorialDone: Boolean(state.tutorialDone),
    tutorialStep: state.tutorialStep || 0,
    matter: Math.floor(state.matter),
    sciencePoints: Math.floor(state.sciencePoints),
    steelPlates: Math.floor(state.steelPlates),
    energyCells: Math.floor(state.energyCells),
    quantumCores: state.quantumCores || 0,
    prestigeCount: state.prestigeCount || 0,
    matterPerMinute: state.matterPerMinute || 0,
    sciencePerMinute: state.sciencePerMinute || 0,
    currentLvlIndex: state.currentLvlIndex,
    currentLvlProgress: state.currentLvlProgress,
    endlessLevel: state.endlessLevel || 13,
    endlessTargetShape: state.endlessTargetShape || null,
    arkStage: state.arkStage || 1,
    arkDelivered: state.arkDelivered || 0,
    tech: { ...state.tech },
    drilledRocks: Array.from(state.drilledRocks),
    bridgedChasms: Array.from(state.bridgedChasms),
    buildings
  };
};

window.Factory.deserializeGameState = function(data) {
  if (!data || (data.version !== 5 && data.version !== 4)) return false;
  const {
    state, LEVELS, generateTerrainFromSeed, rebuildHub,
    getExtraTiles, createBuildingEntity, createDefaultTechLevels
  } = window.Factory;

  state.matter = Number.isFinite(Number(data.matter)) ? Number(data.matter) : 250;
  state.sciencePoints = Number.isFinite(Number(data.sciencePoints)) ? Number(data.sciencePoints) : 0;
  state.steelPlates = Number(data.steelPlates || data.alloyPlates) || 0;
  state.energyCells = Number(data.energyCells) || 0;
  state.quantumCores = Number(data.quantumCores) || 0;
  state.prestigeCount = Number(data.prestigeCount) || 0;
  state.matterPerMinute = Number(data.matterPerMinute) || 0;
  state.sciencePerMinute = Number(data.sciencePerMinute) || 0;
  state.currentLvlIndex = Math.min(Math.max(0, Number(data.currentLvlIndex) || 0), LEVELS.length);
  state.currentLvlProgress = Number(data.currentLvlProgress) || 0;
  state.rateHoldTimer = 0;
  state.goalDeliveryTimestamps = [];
  state.endlessLevel = Number(data.endlessLevel) || 13;
  state.endlessTargetShape = data.endlessTargetShape || null;
  state.arkStage = Number(data.arkStage) || 1;
  state.arkDelivered = Number(data.arkDelivered) || 0;
  state.arkIgnitionTimer = 0;
  state.lastSaveTime = Number(data.lastSaveTime) || Date.now();
  state.showMapLabels = data.showMapLabels !== false;
  state.tutorialDone = Boolean(data.tutorialDone);
  state.tutorialStep = Number(data.tutorialStep) || 0;
  state.tutorialActive = !state.tutorialDone;

  state.tech = { ...createDefaultTechLevels(), ...(data.tech || {}) };
  if (data.version === 4) {
    if (data.beltSpeedLvl) state.tech.beltSpeed = Math.max(0, Number(data.beltSpeedLvl) - 1);
    if (data.minerSpeedLvl) state.tech.minerSpeed = Math.max(0, Number(data.minerSpeedLvl) - 1);
    if (data.hubSize) state.tech.hubSize = Math.max(0, Number(data.hubSize) - 2);
    if (data.rockDrillUnlocked) state.tech.rockDrill = 1;
  }

  state.drilledRocks = new Set(Array.isArray(data.drilledRocks) ? data.drilledRocks : []);
  state.bridgedChasms = new Set(Array.isArray(data.bridgedChasms) ? data.bridgedChasms : []);

  generateTerrainFromSeed(Number(data.mapSeed) || 123456);

  state.grid.clear();
  state.beltItems = [];
  state.inspectedKey = null;

  const list = Array.isArray(data.buildings) ? data.buildings : (Array.isArray(data.grid) ? data.grid : []);
  list.forEach(raw => {
    let type = raw.t || raw.type;
    if (!type || type === 'hub' || type.endsWith('_sec')) return;
    if (type === 'ark_shipyard') type = 'ark';
    const gx = Number(raw.x), gy = Number(raw.y), rot = Number(raw.r ?? raw.rot ?? 0);
    const key = `${gx},${gy}`;

    const entity = createBuildingEntity(type, gx, gy, rot, {
      fuelTimer: raw.ft ?? raw.fuelTimer ?? 0,
      storedWaste: raw.sw ?? raw.storedWaste ?? 0,
      splitterMode: raw.sm || 'even'
    });
    state.rocks.delete(key);
    state.grid.set(key, entity);

    const extra = getExtraTiles(type, gx, gy, rot);
    extra.forEach(t => {
      const tk = `${t.x},${t.y}`;
      state.rocks.delete(tk);
      state.grid.set(tk, {
        type: type + '_sec',
        x: t.x, y: t.y, rot,
        partnerKey: key, mainX: gx, mainY: gy
      });
    });
  });

  rebuildHub();
  return true;
};

window.Factory.saveGame = function() {
  const { state } = window.Factory;
  if (state._isResetting) return;
  try {
    const payload = window.Factory.serializeGameState();
    localStorage.setItem(LOCAL_FACTORY_SAVE_KEY, JSON.stringify(payload));
  } catch (err) {
    console.warn('Błąd zapisu lokalnego Fabryki:', err);
  }
};

window.Factory.loadGame = function() {
  try {
    const raw = localStorage.getItem(LOCAL_FACTORY_SAVE_KEY) || localStorage.getItem('schematic_factory_save_v4');
    if (!raw) return false;
    return window.Factory.deserializeGameState(JSON.parse(raw));
  } catch (err) {
    console.warn('Błąd odczytu zapisu Fabryki:', err);
    return false;
  }
};

// Pełny reset w miejscu (bez wyścigu z beforeunload i przywracaniem chmury z iframe'a Huba)
window.Factory.resetGameCompletely = function() {
  const { state, createDefaultTechLevels, initInitialWorld, serializeGameState } = window.Factory;
  state._isResetting = true;

  localStorage.removeItem(LOCAL_FACTORY_SAVE_KEY);
  localStorage.removeItem('schematic_factory_save_v4');
  localStorage.removeItem('schematic_factory_save_v3');

  state.matter = 250;
  state.sciencePoints = 0;
  state.steelPlates = 0;
  state.energyCells = 0;
  state.quantumCores = 0;
  state.prestigeCount = 0;
  state.matterPerMinute = 0;
  state.sciencePerMinute = 0;
  state._totalHubDeliveries = 0;

  state.powerProducedMW = 0;
  state.powerDemandMW = 0;
  state.gridEfficiency = 1.0;

  state.currentLvlIndex = 0;
  state.currentLvlProgress = 0;
  state.rateHoldTimer = 0;
  state.goalDeliveryTimestamps = [];
  state.endlessTargetShape = null;
  state.endlessLevel = 13;

  state.arkStage = 1;
  state.arkDelivered = 0;
  state.arkIgnitionTimer = 0;
  state.arkDeliveryTimestamps = [];
  state.activeContract = null;
  state.contractCooldown = 45;

  state.tech = createDefaultTechLevels();
  state.blueprintClipboard = null;
  state.inspectedKey = null;
  state.currentTool = 'belt';
  state.tutorialDone = false;
  state.tutorialStep = 0;
  state.tutorialActive = true;

  initInitialWorld(Math.floor(Math.random() * 1000000));

  state._isResetting = false;
  const freshPayload = serializeGameState();
  localStorage.setItem(LOCAL_FACTORY_SAVE_KEY, JSON.stringify(freshPayload));

  try {
    if (window.parent && window.parent !== window) {
      if (typeof window.parent.clearHubSession === 'function') {
        window.parent.clearHubSession('factory');
      }
    }
  } catch (_) {}
};

window.Factory.clearGameSave = window.Factory.resetGameCompletely;
