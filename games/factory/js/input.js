window.Factory = window.Factory || {};

window.Factory.setupInput = function(canvas, hooks = {}) {
  const {
    state, GRID_SIZE, TOOL_MAP, getExtraTiles, createBuildingEntity, Audio
  } = window.Factory;

  let isLeftDown = false;
  let isPanDown = false;
  let panMovedPx = 0;
  let lastClient = { x: 0, y: 0 };
  let hoverGrid = null;
  let dragStart = null;
  let dragEnd = null;
  let bpStart = null;
  let bpEnd = null;

  function setHintWarning(html) {
    const el = document.getElementById('contextHint');
    if (el) el.innerHTML = html;
    Audio.error();
  }

  function screenToWorld(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const sx = (clientX - rect.left) * (canvas.width / (rect.width || canvas.width));
    const sy = (clientY - rect.top) * (canvas.height / (rect.height || canvas.height));
    return {
      x: (sx - state.camera.x) / state.camera.zoom,
      y: (sy - state.camera.y) / state.camera.zoom
    };
  }

  function worldToGrid(wx, wy) {
    return { x: Math.floor(wx / GRID_SIZE), y: Math.floor(wy / GRID_SIZE) };
  }

  function calculateBeltPath(start, end) {
    const path = [];
    let cx = start.x, cy = start.y;
    const stepX = end.x >= start.x ? 1 : -1;
    while (cx !== end.x) {
      path.push({ x: cx, y: cy, rot: stepX > 0 ? 1 : 3 });
      cx += stepX;
    }
    const stepY = end.y >= start.y ? 1 : -1;
    while (cy !== end.y) {
      path.push({ x: cx, y: cy, rot: stepY > 0 ? 2 : 0 });
      cy += stepY;
    }
    const lastRot = path.length > 0 ? path[path.length - 1].rot : state.currentRotation;
    path.push({ x: end.x, y: end.y, rot: lastRot });
    return path;
  }

  // Chroni Hub oraz Wysypiska z zalegającym Żużlem przed nadpisaniem lub usunięciem
  function canClearTile(gx, gy) {
    const key = `${gx},${gy}`;
    const cell = state.grid.get(key);
    if (!cell) return true;
    if (cell.type === 'hub') return false;
    const main = cell.type.endsWith('_sec') ? state.grid.get(cell.partnerKey) : cell;
    if (main && main.type === 'landfill' && (main.storedWaste || 0) > 0) {
      setHintWarning(`<span style="color:#f87171;font-weight:700;">⚠️ Wysypisko zawiera ${main.storedWaste}/100 ☣️ Żużla!</span> Opróżnij je taśmą do Spalarni przed rozbiórką.`);
      return false;
    }
    return true;
  }

  function removeBuildingAt(gx, gy, refund = false) {
    const key = `${gx},${gy}`;
    const existing = state.grid.get(key);
    if (!existing || existing.type === 'hub') return false;
    if (!canClearTile(gx, gy)) return false;

    const mainKey = existing.type.endsWith('_sec') ? existing.partnerKey : key;
    const mainCell = state.grid.get(mainKey) || existing;

    if (refund) {
      const def = TOOL_MAP[mainCell.type];
      if (def) {
        state.matter += Math.floor((def.costMatter || 0) * 0.5);
        state.steelPlates += Math.floor((def.costSteel || 0) * 0.5);
      }
    }

    const keysToDelete = [mainKey, ...(mainCell.partnerKeys || [])];
    const coordsSet = new Set(keysToDelete);
    keysToDelete.forEach(k => state.grid.delete(k));
    state.beltItems = state.beltItems.filter(i => !coordsSet.has(`${i.curX},${i.curY}`));

    if (state.inspectedKey === mainKey) {
      state.inspectedKey = null;
      if (hooks.onInspect) hooks.onInspect(null);
    }
    return true;
  }

  function placeBuilding(toolId, gx, gy, rot, extraProps = {}, silent = false) {
    const def = TOOL_MAP[toolId];
    if (!def) return false;
    const key = `${gx},${gy}`;

    // Stalowy Pomost — wyłącznie na Toksycznej Rozpadlinie
    if (toolId === 'bridge') {
      if (!state.chasms.has(key)) {
        if (!silent) setHintWarning(`<span style="color:#fbbf24;">🌉 Stalowy Pomost</span> stawia się wyłącznie na Toksycznej Rozpadlinie / Bagnie!`);
        return false;
      }
      if (state.matter < def.costMatter || state.steelPlates < def.costSteel) return false;
      state.matter -= def.costMatter;
      state.steelPlates -= def.costSteel;
      state.chasms.delete(key);
      state.bridgedChasms.add(key);
      if (!silent) Audio.build();
      if (hooks.onUIUpdate) hooks.onUIUpdate();
      return true;
    }

    // Geotermia — wyłącznie na Szczelinie Termalnej
    if (toolId === 'geothermal' && !state.vents.has(key)) {
      if (!silent) setHintWarning(`<span style="color:#fb923c;">🌋 Elektrownia Geotermalna</span> wymaga postawienia na pomarańczowej Szczelinie Termalnej!`);
      return false;
    }

    // Nie nadpisuj identycznego budynku z tą samą rotacją (ochrona przed drenowaniem Materii przy ruchu myszą!)
    const curCell = state.grid.get(key);
    if (curCell && curCell.type === toolId && (curCell.rot || 0) === (rot || 0)) {
      return false;
    }

    // Tylko jedna Stocznia Arki 3x3 na mapie naraz
    if (toolId === 'ark') {
      for (const [k, b] of state.grid.entries()) {
        if (b.type === 'ark' && k !== key) {
          if (!silent) setHintWarning(`<span style="color:#38bdf8;">🚀 Stocznia Arki 3x3</span> jest już wybudowana na mapie!`);
          return false;
        }
      }
    }

    if (state.matter < def.costMatter || state.steelPlates < (def.costSteel || 0)) {
      if (!silent) setHintWarning(`<span style="color:#f87171;">⚠️ Brak zasobów!</span> Wymagane: <b>${def.costMatter} 🧱</b>${def.costSteel ? ` oraz <b>${def.costSteel} 🔩 Stali</b>` : ''}.`);
      return false;
    }

    const allTiles = [{ x: gx, y: gy }, ...getExtraTiles(toolId, gx, gy, rot)];
    for (const t of allTiles) {
      const tk = `${t.x},${t.y}`;
      if (state.rocks.has(tk) || state.chasms.has(tk)) return false;
      if (!canClearTile(t.x, t.y)) return false;
    }

    allTiles.forEach(t => removeBuildingAt(t.x, t.y, true));

    state.matter -= def.costMatter;
    state.steelPlates -= (def.costSteel || 0);

    const entity = createBuildingEntity(toolId, gx, gy, rot, extraProps);
    state.grid.set(key, entity);

    const extra = getExtraTiles(toolId, gx, gy, rot);
    extra.forEach(t => {
      state.grid.set(`${t.x},${t.y}`, {
        type: toolId + '_sec',
        x: t.x, y: t.y, rot,
        partnerKey: key, mainX: gx, mainY: gy
      });
    });

    if (!silent) Audio.build();
    if (hooks.onUIUpdate) hooks.onUIUpdate();
    return true;
  }

  function applyToolAt(gx, gy, isDragMove = false) {
    const key = `${gx},${gy}`;

    if (state.currentTool === 'delete') {
      if (state.rocks.has(key)) {
        if (state.tech.rockDrill > 0) {
          state.rocks.delete(key);
          state.drilledRocks.add(key);
          Audio.remove();
        } else if (!isDragMove) {
          setHintWarning(`<span style="color:#fbbf24;">🪨 Skała!</span> Zbadaj <b>Świdry Diamentowe</b> w Laboratorium [T], aby kruszyć góry.`);
        }
        return;
      }
      if (removeBuildingAt(gx, gy, true)) {
        Audio.remove();
        if (hooks.onUIUpdate) hooks.onUIUpdate();
      }
      return;
    }

    // Kliknięcie w istniejący interaktywny budynek (bez przeciągania) otwiera jego Inspektor zamiast go burzyć
    if (!isDragMove) {
      const existing = state.grid.get(key);
      if (existing) {
        const mainKey = existing.type.endsWith('_sec') ? existing.partnerKey : key;
        const mainCell = state.grid.get(mainKey);
        if (mainCell && ['splitter', 'foundry', 'ark', 'buffer', 'landfill', 'generator', 'incinerator'].includes(mainCell.type)) {
          state.inspectedKey = mainKey;
          if (hooks.onInspect) hooks.onInspect(mainKey);
          return;
        }
      }
    }

    placeBuilding(state.currentTool, gx, gy, state.currentRotation);
  }

  function copyBlueprintRect(a, b) {
    const minX = Math.min(a.x, b.x), maxX = Math.max(a.x, b.x);
    const minY = Math.min(a.y, b.y), maxY = Math.max(a.y, b.y);
    const copied = [];
    for (let x = minX; x <= maxX; x++) {
      for (let y = minY; y <= maxY; y++) {
        const cell = state.grid.get(`${x},${y}`);
        if (!cell || cell.type === 'hub' || cell.type === 'ark' || cell.type.endsWith('_sec')) continue;
        copied.push({
          dx: x - minX,
          dy: y - minY,
          type: cell.type,
          rot: cell.rot || 0,
          splitterMode: cell.splitterMode || 'even'
        });
      }
    }
    if (copied.length > 0) {
      state.blueprintClipboard = copied;
      const el = document.getElementById('contextHint');
      if (el) el.innerHTML = `📐 Skopiowano schemat (<b>${copied.length}</b> obiektów). Kliknij LPM, aby wkleić; kliknij PPM, aby wyczyścić schowek.`;
      Audio.build();
    }
  }

  function pasteBlueprintAt(gx, gy) {
    if (!Array.isArray(state.blueprintClipboard)) return;
    let count = 0;
    state.blueprintClipboard.forEach(item => {
      if (window.Factory.isToolUnlocked(item.type)) {
        if (placeBuilding(item.type, gx + item.dx, gy + item.dy, item.rot, { splitterMode: item.splitterMode }, true)) {
          count++;
        }
      }
    });
    if (count > 0) Audio.build();
    else Audio.error();
  }

  // --- MYSZ ---
  window.addEventListener('contextmenu', e => e.preventDefault());

  canvas.addEventListener('mousedown', (e) => {
    lastClient = { x: e.clientX, y: e.clientY };
    const w = screenToWorld(e.clientX, e.clientY);
    const g = worldToGrid(w.x, w.y);
    hoverGrid = g;

    if (e.button === 0) {
      isLeftDown = true;
      if (state.currentTool === 'belt') {
        dragStart = g; dragEnd = g;
      } else if (state.currentTool === 'blueprint') {
        if (state.blueprintClipboard) {
          pasteBlueprintAt(g.x, g.y);
          isLeftDown = false;
        } else {
          bpStart = g; bpEnd = g;
        }
      } else {
        applyToolAt(g.x, g.y, false);
      }
    } else if (e.button === 1 || e.button === 2) {
      isPanDown = true;
      panMovedPx = 0;
    }
  });

  window.addEventListener('mousemove', (e) => {
    const dx = e.clientX - lastClient.x;
    const dy = e.clientY - lastClient.y;
    lastClient = { x: e.clientX, y: e.clientY };

    if (isPanDown) {
      panMovedPx += Math.hypot(dx, dy);
      state.camera.x += dx;
      state.camera.y += dy;
      return;
    }

    const w = screenToWorld(e.clientX, e.clientY);
    const g = worldToGrid(w.x, w.y);
    hoverGrid = g;

    if (isLeftDown) {
      if (state.currentTool === 'belt') dragEnd = g;
      else if (state.currentTool === 'blueprint' && bpStart) bpEnd = g;
      else applyToolAt(g.x, g.y, true);
    }
  });

  window.addEventListener('mouseup', (e) => {
    if (e.button === 0 && isLeftDown) {
      isLeftDown = false;
      if (state.currentTool === 'belt' && dragStart && dragEnd) {
        const path = calculateBeltPath(dragStart, dragEnd);
        let placedAny = false;
        path.forEach(node => {
          if (placeBuilding('belt', node.x, node.y, node.rot, {}, true)) placedAny = true;
        });
        if (placedAny) Audio.build();
      } else if (state.currentTool === 'blueprint' && bpStart && bpEnd) {
        copyBlueprintRect(bpStart, bpEnd);
      }
      dragStart = null; dragEnd = null;
      bpStart = null; bpEnd = null;
    }

    if ((e.button === 1 || e.button === 2) && isPanDown) {
      isPanDown = false;
      // Krótkie kliknięcie PPM czyści schowek Schematu lub otwiera Inspektor budynku
      if (panMovedPx < 6) {
        if (state.currentTool === 'blueprint' && state.blueprintClipboard) {
          state.blueprintClipboard = null;
          const el = document.getElementById('contextHint');
          if (el) el.innerHTML = TOOL_MAP.blueprint.hint;
        } else if (hoverGrid) {
          const cell = state.grid.get(`${hoverGrid.x},${hoverGrid.y}`);
          const mKey = cell ? (cell.type.endsWith('_sec') ? cell.partnerKey : `${hoverGrid.x},${hoverGrid.y}`) : null;
          state.inspectedKey = mKey;
          if (hooks.onInspect) hooks.onInspect(mKey);
        }
      }
    }
  });

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.14 : 0.88;
    const mouseW = screenToWorld(e.clientX, e.clientY);
    const newZoom = Math.max(0.28, Math.min(2.6, state.camera.zoom * factor));
    const rect = canvas.getBoundingClientRect();
    const sx = (e.clientX - rect.left) * (canvas.width / (rect.width || canvas.width));
    const sy = (e.clientY - rect.top) * (canvas.height / (rect.height || canvas.height));
    state.camera.x = sx - mouseW.x * newZoom;
    state.camera.y = sy - mouseW.y * newZoom;
    state.camera.zoom = newZoom;
  }, { passive: false });

  // --- DOTYK (TELEFON / TABLET: 1 palec przesuwa lub stawia tapnięciem, 2 palce pinch-zoom) ---
  let touchStartPos = null;
  let touchMoved = 0;
  let pinchDist = null;

  canvas.addEventListener('touchstart', (e) => {
    if (e.touches.length === 1) {
      const t = e.touches[0];
      touchStartPos = { x: t.clientX, y: t.clientY };
      lastClient = { x: t.clientX, y: t.clientY };
      touchMoved = 0;
      const w = screenToWorld(t.clientX, t.clientY);
      hoverGrid = worldToGrid(w.x, w.y);
    } else if (e.touches.length === 2) {
      pinchDist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
    }
  }, { passive: true });

  canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    if (e.touches.length === 1 && touchStartPos) {
      const t = e.touches[0];
      const dx = t.clientX - lastClient.x;
      const dy = t.clientY - lastClient.y;
      lastClient = { x: t.clientX, y: t.clientY };
      touchMoved += Math.hypot(dx, dy);
      state.camera.x += dx;
      state.camera.y += dy;
    } else if (e.touches.length === 2 && pinchDist) {
      const newDist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      const midX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
      const midY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
      const mw = screenToWorld(midX, midY);
      const newZoom = Math.max(0.3, Math.min(2.4, state.camera.zoom * (newDist / pinchDist)));
      pinchDist = newDist;
      const rect = canvas.getBoundingClientRect();
      const sx = (midX - rect.left) * (canvas.width / (rect.width || canvas.width));
      const sy = (midY - rect.top) * (canvas.height / (rect.height || canvas.height));
      state.camera.x = sx - mw.x * newZoom;
      state.camera.y = sy - mw.y * newZoom;
      state.camera.zoom = newZoom;
    }
  }, { passive: false });

  canvas.addEventListener('touchend', (e) => {
    if (touchStartPos && touchMoved < 10 && e.touches.length === 0) {
      const w = screenToWorld(touchStartPos.x, touchStartPos.y);
      const g = worldToGrid(w.x, w.y);
      if (state.currentTool === 'blueprint' && state.blueprintClipboard) {
        pasteBlueprintAt(g.x, g.y);
      } else {
        applyToolAt(g.x, g.y, false);
      }
    }
    if (e.touches.length < 2) pinchDist = null;
    if (e.touches.length === 0) touchStartPos = null;
  });

  // --- KLAWIATURA ---
  window.addEventListener('keydown', (e) => {
    if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
    const k = e.key.toLowerCase();

    if (k === 'r') {
      state.currentRotation = (state.currentRotation + 1) % 4;
      return;
    }
    if (k === 't') {
      if (hooks.onToggleLab) hooks.onToggleLab();
      return;
    }
    if (e.code === 'Space') {
      e.preventDefault();
      if (hooks.onCenterHub) hooks.onCenterHub();
      return;
    }
    if (e.key === 'Delete' || e.key === 'Backspace') {
      if (hooks.onToolSelect) hooks.onToolSelect('delete');
      return;
    }

    const matched = window.Factory.TOOLS.find(t => t.key === k);
    if (matched && hooks.onToolSelect) {
      hooks.onToolSelect(matched.id);
    }
  });

  return {
    getDragPreview: () => (isLeftDown && state.currentTool === 'belt' && dragStart && dragEnd)
      ? calculateBeltPath(dragStart, dragEnd)
      : null,
    getBlueprintRect: () => (isLeftDown && state.currentTool === 'blueprint' && bpStart && bpEnd)
      ? {
          minX: Math.min(bpStart.x, bpEnd.x),
          maxX: Math.max(bpStart.x, bpEnd.x),
          minY: Math.min(bpStart.y, bpEnd.y),
          maxY: Math.max(bpStart.y, bpEnd.y)
        }
      : null,
    getHoverTile: () => hoverGrid
  };
};
