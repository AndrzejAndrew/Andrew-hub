window.Factory = window.Factory || {};

(function() {
  // Lekki, bezplikowy syntezator dźwięków fabrycznych WebAudio
  let audioCtx = null;
  function ensureAudio() {
    if (!window.Factory.state.soundEnabled) return null;
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  window.Factory.Audio = {
    playTone(freq, dur = 0.07, type = 'sine', vol = 0.06) {
      const ctx = ensureAudio();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + dur);
    },
    build() { this.playTone(460, 0.05, 'triangle', 0.05); },
    remove() { this.playTone(190, 0.07, 'sawtooth', 0.045); },
    error() { this.playTone(140, 0.12, 'square', 0.05); },
    levelUp() {
      [523, 659, 784, 1046].forEach((f, idx) => {
        setTimeout(() => this.playTone(f, 0.16, 'triangle', 0.07), idx * 75);
      });
    }
  };

  function drawShapeLayer(ctx, layer, size) {
    if (!Array.isArray(layer)) return;
    const { COLOR_MAP } = window.Factory;
    const half = size / 2;
    const radius = size / 2;

    for (let q = 0; q < 4; q++) {
      const quad = layer[q];
      if (!quad || typeof quad !== 'object') continue;
      ctx.save();
      ctx.rotate((q * Math.PI) / 2 - Math.PI / 2);
      ctx.fillStyle = COLOR_MAP[quad.color] || COLOR_MAP.uncolored;
      ctx.strokeStyle = '#0b0e14';
      ctx.lineWidth = Math.max(1.1, size * 0.055);

      ctx.beginPath();
      if (quad.type === 'circle') {
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, radius, 0, Math.PI / 2);
        ctx.closePath();
      } else if (quad.type === 'star') {
        ctx.moveTo(0, 0);
        ctx.lineTo(radius * 0.46, 0);
        ctx.lineTo(radius * 1.12, radius * 1.12);
        ctx.lineTo(0, radius * 0.46);
        ctx.closePath();
      } else if (quad.type === 'crystal') {
        // Szlifowany kryształ (diamentowy grot)
        ctx.moveTo(0, 0);
        ctx.lineTo(radius * 0.78, 0);
        ctx.lineTo(radius * 0.96, radius * 0.42);
        ctx.lineTo(radius * 0.42, radius * 0.96);
        ctx.lineTo(0, radius * 0.78);
        ctx.closePath();
      } else {
        ctx.rect(0, 0, half, half);
      }
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  // Rysuje kształt 1- lub 2-warstwowy
  window.Factory.drawShape = function(ctx, x, y, rawShape, size) {
    const s = window.Factory.normalizeShape(rawShape);
    if (!s) return;
    ctx.save();
    ctx.translate(x, y);
    drawShapeLayer(ctx, s.bottom, size);
    if (s.top && s.top.some(Boolean)) {
      ctx.shadowColor = 'rgba(0,0,0,0.65)';
      ctx.shadowBlur = 3;
      drawShapeLayer(ctx, s.top, size * 0.56);
    }
    ctx.restore();
  };

  window.Factory.drawDyeDrop = function(ctx, x, y, color, size) {
    const { COLOR_MAP } = window.Factory;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = COLOR_MAP[color] || '#ff4d4f';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath();
    ctx.arc(-size * 0.1, -size * 0.1, size * 0.09, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  window.Factory.drawWaste = function(ctx, x, y, size) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#1f2937';
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#4ade80';
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  window.Factory.drawTerrainTile = function(ctx, gx, gy, nowSec) {
    const { GRID_SIZE, COLOR_MAP, state } = window.Factory;
    const key = `${gx},${gy}`;
    const px = gx * GRID_SIZE;
    const py = gy * GRID_SIZE;

    // 1. Stalowy Pomost nad rozpadliną
    if (state.bridgedChasms.has(key)) {
      ctx.fillStyle = '#1e2633';
      ctx.fillRect(px + 1, py + 1, GRID_SIZE - 2, GRID_SIZE - 2);
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(px + 3, py + 3, GRID_SIZE - 6, GRID_SIZE - 6);
      ctx.beginPath();
      ctx.moveTo(px + 4, py + 4); ctx.lineTo(px + GRID_SIZE - 4, py + GRID_SIZE - 4);
      ctx.moveTo(px + GRID_SIZE - 4, py + 4); ctx.lineTo(px + 4, py + GRID_SIZE - 4);
      ctx.stroke();
    }

    // 2. Toksyczna Rozpadlina / Bagno
    if (state.chasms.has(key)) {
      ctx.fillStyle = '#071510';
      ctx.fillRect(px, py, GRID_SIZE, GRID_SIZE);
      ctx.strokeStyle = 'rgba(34, 197, 94, 0.32)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(px + 3, py + 3, GRID_SIZE - 6, GRID_SIZE - 6);
      return;
    }

    // 3. Szczelina Geotermalna
    if (state.vents.has(key)) {
      const pulse = 0.55 + 0.35 * Math.sin(nowSec * 3.5 + gx + gy);
      ctx.fillStyle = '#261409';
      ctx.fillRect(px, py, GRID_SIZE, GRID_SIZE);
      ctx.fillStyle = `rgba(249, 115, 22, ${pulse})`;
      ctx.beginPath();
      ctx.arc(px + GRID_SIZE / 2, py + GRID_SIZE / 2, GRID_SIZE * 0.32, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    // 4. Złoża Surowców (Koło, Kwadrat, Kryształ, Barwniki)
    const patch = state.patches.get(key);
    if (patch) {
      ctx.fillStyle = '#141a24';
      ctx.fillRect(px, py, GRID_SIZE, GRID_SIZE);
      const cx = px + GRID_SIZE / 2;
      const cy = py + GRID_SIZE / 2;

      if (patch.kind === 'shape') {
        if (patch.subType === 'circle') {
          ctx.fillStyle = 'rgba(158, 167, 179, 0.35)';
          ctx.beginPath();
          ctx.arc(cx, cy, GRID_SIZE * 0.31, 0, Math.PI * 2);
          ctx.fill();
        } else if (patch.subType === 'crystal') {
          ctx.fillStyle = 'rgba(56, 189, 248, 0.48)';
          ctx.strokeStyle = '#7dd3fc';
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(cx, cy - GRID_SIZE * 0.33);
          ctx.lineTo(cx + GRID_SIZE * 0.28, cy);
          ctx.lineTo(cx, cy + GRID_SIZE * 0.33);
          ctx.lineTo(cx - GRID_SIZE * 0.28, cy);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else {
          ctx.fillStyle = 'rgba(158, 167, 179, 0.35)';
          const sz = GRID_SIZE * 0.54;
          ctx.fillRect(cx - sz / 2, cy - sz / 2, sz, sz);
        }
      } else if (patch.kind === 'dye') {
        ctx.fillStyle = COLOR_MAP[patch.subType] || '#ff4d4f';
        ctx.globalAlpha = 0.46;
        ctx.beginPath();
        ctx.arc(cx, cy, GRID_SIZE * 0.29, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1.0;
      }
    }

    // 5. Skała
    if (state.rocks.has(key)) {
      ctx.fillStyle = '#252b36';
      ctx.strokeStyle = '#3d4758';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px + 6, py + 4);
      ctx.lineTo(px + GRID_SIZE - 5, py + 7);
      ctx.lineTo(px + GRID_SIZE - 4, py + GRID_SIZE - 5);
      ctx.lineTo(px + 5, py + GRID_SIZE - 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  };

  function drawProgressStrip(ctx, x, y, w, prog, color = '#38bdf8') {
    if (!prog || prog <= 0.02) return;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(x, y, w, 4);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w * Math.min(1, prog), 4);
  }

  window.Factory.drawBuilding = function(ctx, gx, gy, type, rot, alpha = 1.0, bObj = null, nowSec = 0) {
    if (!type || type.endsWith('_sec') || type === 'delete' || type === 'blueprint') return;
    const { GRID_SIZE, DIRS, TOOL_MAP, state, getFoundryWasteExit } = window.Factory;
    const G = GRID_SIZE;
    const dirObj = DIRS[rot || 0] || DIRS[0];

    // 1. KUŹNIA KOMPONENTÓW 2x2
    if (type === 'foundry') {
      const px = gx * G, py = gy * G, sz = G * 2;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#1d222c';
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2.5;
      ctx.fillRect(px + 2, py + 2, sz - 4, sz - 4);
      ctx.strokeRect(px + 2, py + 2, sz - 4, sz - 4);

      const activeGlow = bObj && bObj.isPowered && state.powerProducedMW > 0;
      ctx.fillStyle = activeGlow ? '#f59e0b' : '#334155';
      ctx.beginPath();
      ctx.arc(px + sz / 2, py + sz / 2 - 4, 17, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#0b0e14';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🏭 2x2', px + sz / 2, py + sz / 2 - 4);

      if (bObj) {
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '9.5px sans-serif';
        ctx.fillText(
          `H:${bObj.foundryHybrids || 0} ⭐:${bObj.foundryStars || 0} 💎:${bObj.foundryCrystals || 0}`,
          px + sz / 2, py + sz - 15
        );
        drawProgressStrip(ctx, px + 8, py + sz - 8, sz - 16, bObj.craftProgress, '#fb923c');
      }

      // Wskaźnik dokładnego kafelka wylotu Żużla
      const exitTile = getFoundryWasteExit({ x: gx, y: gy, rot: rot || 0 });
      const exCx = exitTile.x * G + G / 2;
      const exCy = exitTile.y * G + G / 2;
      const clampX = Math.max(px + 10, Math.min(px + sz - 10, exCx));
      const clampY = Math.max(py + 10, Math.min(py + sz - 10, exCy));
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.arc(clampX, clampY, 6, 0, Math.PI * 2);
      ctx.fill();

      if (bObj && (!bObj.isPowered || state.powerProducedMW <= 0)) {
        drawNoPowerBadge(ctx, px + sz - 13, py + 13);
      }
      ctx.restore();
      return;
    }

    // 2. STOCZNIA ARKI 3x3 (zmienia wygląd z postępem 3 faz)
    if (type === 'ark') {
      const px = gx * G, py = gy * G, sz = G * 3;
      const stg = state.arkStage || 1;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = stg >= 4 ? '#4ade80' : '#38bdf8';
      ctx.lineWidth = 3;
      ctx.fillRect(px + 2, py + 2, sz - 4, sz - 4);
      ctx.strokeRect(px + 2, py + 2, sz - 4, sz - 4);

      // Pierścień doku orbitalnego
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px + sz / 2, py + sz / 2 - 6, sz * 0.31, 0, Math.PI * 2);
      ctx.stroke();

      // Sylwetka Arki rozbudowywana z fazami I -> II -> III -> IV
      ctx.fillStyle = stg >= 4 ? '#4ade80' : (stg === 3 ? '#facc15' : '#38bdf8');
      ctx.beginPath();
      ctx.moveTo(px + sz / 2, py + 18);
      ctx.lineTo(px + sz / 2 + (12 + stg * 4), py + sz / 2 + 16);
      ctx.lineTo(px + sz / 2 - (12 + stg * 4), py + sz / 2 + 16);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 10.5px sans-serif';
      ctx.textAlign = 'center';
      const label = stg >= 4 ? 'ARKA GOTOWA DO SKOKU!' : `STOCZNIA ARKI • FAZA ${stg}/3`;
      ctx.fillText(label, px + sz / 2, py + sz - 12);

      if (bObj && (!bObj.isPowered || state.powerProducedMW <= 0)) {
        drawNoPowerBadge(ctx, px + sz - 15, py + 15);
      }
      ctx.restore();
      return;
    }

    const cx = gx * G + G / 2;
    const cy = gy * G + G / 2;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(cx, cy);
    ctx.rotate(dirObj.angle);

    const def = TOOL_MAP[type];
    const is2x1 = def && def.size === '2x1';
    const wSpan = is2x1 ? G * 2 - 4 : G - 4;

    if (type === 'belt') {
      ctx.fillStyle = '#181e27';
      ctx.strokeStyle = (bObj && bObj.isPowered) ? '#3b82f6' : '#2d3646';
      ctx.lineWidth = 1.6;
      ctx.fillRect(-G / 2 + 2, -G / 2 + 2, G - 4, G - 4);
      ctx.strokeRect(-G / 2 + 2, -G / 2 + 2, G - 4, G - 4);

      const shift = ((nowSec * 14) % 10) - 5;
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.moveTo(0, -G * 0.23 + shift * 0.4);
      ctx.lineTo(G * 0.18, G * 0.12 + shift * 0.4);
      ctx.lineTo(-G * 0.18, G * 0.12 + shift * 0.4);
      ctx.closePath();
      ctx.fill();
    } else if (type === 'hub') {
      ctx.fillStyle = '#5b21b6';
      ctx.strokeStyle = '#a855f7';
      ctx.lineWidth = 2;
      ctx.fillRect(-G / 2 + 1, -G / 2 + 1, G - 2, G - 2);
      ctx.strokeRect(-G / 2 + 1, -G / 2 + 1, G - 2, G - 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.arc(0, 0, G * 0.2, 0, Math.PI * 2);
      ctx.stroke();
    } else if (type === 'pylon') {
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.fillRect(-G / 2 + 5, -G / 2 + 5, G - 10, G - 10);
      ctx.strokeRect(-G / 2 + 5, -G / 2 + 5, G - 10, G - 10);
      ctx.fillStyle = '#7dd3fc';
      ctx.beginPath();
      ctx.arc(0, 0, 6, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Uniwersalna obudowa dla maszyn 1x1 i 2x1 z ikoną i kierunkami portów
      const palette = {
        miner: ['#14532d', '#4ade80'],
        cutter: ['#78350f', '#fbbf24'],
        rotator: ['#1e3a8a', '#60a5fa'],
        splitter: ['#334155', '#94a3b8'],
        merger: ['#7f1d1d', '#f87171'],
        tunnel_in: ['#3b0764', '#c084fc'],
        tunnel_out: ['#3b0764', '#c084fc'],
        buffer: ['#3f2e18', '#f59e0b'],
        bridge: ['#1e293b', '#64748b'],
        geothermal: ['#7c2d12', '#fb923c'],
        synthesizer: ['#0c4a6e', '#38bdf8'],
        landfill: ['#1f2937', (bObj && bObj.storedWaste >= 100) ? '#ef4444' : '#4ade80'],
        incinerator: ['#311015', (bObj && bObj.fuelTimer > 0) ? '#f97316' : '#64748b'],
        generator: ['#422006', (bObj && bObj.fuelTimer > 0) ? '#facc15' : '#64748b'],
        painter: ['#713f12', '#facc15'],
        mixer: ['#4c1d95', '#a78bfa'],
        stacker: ['#134e4a', '#2dd4bf']
      };
      const [bg, border] = palette[type] || ['#1e293b', '#64748b'];

      ctx.fillStyle = bg;
      ctx.strokeStyle = border;
      ctx.lineWidth = 2;
      ctx.fillRect(-G / 2 + 2, -G / 2 + 2, wSpan, G - 4);
      ctx.strokeRect(-G / 2 + 2, -G / 2 + 2, wSpan, G - 4);

      // Strzałki wylotowe z przodu (góra w układzie lokalnym)
      if (!['geothermal', 'incinerator', 'generator', 'bridge', 'tunnel_in'].includes(type)) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(-5, -G / 2 + 8);
        ctx.lineTo(5, -G / 2 + 8);
        ctx.lineTo(0, -G / 2 + 2);
        ctx.closePath();
        ctx.fill();
      }

      // Drugi port wylotowy na prawym segmencie 2x1
      if (['cutter', 'splitter', 'painter', 'synthesizer'].includes(type)) {
        ctx.fillStyle = ['painter', 'synthesizer'].includes(type) ? '#4ade80' : '#38bdf8';
        ctx.beginPath();
        ctx.moveTo(G - 5, -G / 2 + 8);
        ctx.lineTo(G + 5, -G / 2 + 8);
        ctx.lineTo(G, -G / 2 + 2);
        ctx.closePath();
        ctx.fill();
      }

      // Ikona na środku obudowy (odwrócona o -angle, żeby zawsze stała prosto)
      ctx.save();
      ctx.translate(is2x1 ? G * 0.5 : 0, 1);
      ctx.rotate(-dirObj.angle);
      ctx.fillStyle = '#f8fafc';
      ctx.font = '14px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (type === 'landfill' && bObj) {
        ctx.font = 'bold 10px sans-serif';
        ctx.fillText(`${bObj.storedWaste || 0}`, 0, 1);
      } else if (type === 'buffer' && bObj) {
        ctx.font = 'bold 10px sans-serif';
        ctx.fillText(`📦${bObj.bufferQueue?.length || 0}`, 0, 1);
      } else {
        ctx.fillText(def ? def.icon : '⚙️', 0, 1);
      }
      ctx.restore();

      // Pasek cyklu pracy lub paliwa
      if (bObj) {
        if ((type === 'generator' || type === 'incinerator') && bObj.fuelTimer > 0) {
          drawProgressStrip(ctx, -G / 2 + 5, G / 2 - 8, wSpan - 6, bObj.fuelTimer / (bObj.fuelMax || 15), '#facc15');
        } else if (bObj.craftProgress > 0) {
          drawProgressStrip(ctx, -G / 2 + 5, G / 2 - 8, wSpan - 6, bObj.craftProgress, '#38bdf8');
        }
      }

      if (bObj && def && def.powerMW > 0 && (!bObj.isPowered || state.powerProducedMW <= 0)) {
        ctx.save();
        ctx.translate(is2x1 ? G * 0.5 : 0, -G * 0.25);
        ctx.rotate(-dirObj.angle);
        drawNoPowerBadge(ctx, 0, 0);
        ctx.restore();
      }
    }

    ctx.restore();
  };

  function drawNoPowerBadge(ctx, x, y) {
    ctx.fillStyle = 'rgba(239, 68, 68, 0.92)';
    ctx.beginPath();
    ctx.arc(x, y, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('⚡', x, y);
  }

  // Główna funkcja renderująca świat na Canvasie
  window.Factory.renderWorld = function(ctx, canvas, inputApi, nowMs) {
    const {
      GRID_SIZE, DIRS, TOOL_MAP, PYLON_POWER_RADIUS, GEN_POWER_RADIUS,
      state, drawTerrainTile, drawBuilding, drawShape, drawDyeDrop, drawWaste, getTunnelMaxRange
    } = window.Factory;
    const nowSec = nowMs / 1000;
    const G = GRID_SIZE;

    ctx.fillStyle = '#0b0e14';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.save();
    ctx.translate(state.camera.x, state.camera.y);
    ctx.scale(state.camera.zoom, state.camera.zoom);

    const startCol = Math.floor((-state.camera.x / state.camera.zoom) / G) - 1;
    const endCol = startCol + Math.ceil(canvas.width / state.camera.zoom / G) + 2;
    const startRow = Math.floor((-state.camera.y / state.camera.zoom) / G) - 1;
    const endRow = startRow + Math.ceil(canvas.height / state.camera.zoom / G) + 2;

    // 1. Teren
    for (let x = startCol; x <= endCol; x++) {
      for (let y = startRow; y <= endRow; y++) {
        drawTerrainTile(ctx, x, y, nowSec);
      }
    }

    // 2. Siatka kafelków
    ctx.strokeStyle = 'rgba(30, 41, 59, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = startCol; x <= endCol; x++) {
      ctx.moveTo(x * G, startRow * G);
      ctx.lineTo(x * G, endRow * G);
    }
    for (let y = startRow; y <= endRow; y++) {
      ctx.moveTo(startCol * G, y * G);
      ctx.lineTo(endCol * G, y * G);
    }
    ctx.stroke();

    // 3. Strefy zasilania (widoczne mocniej przy budowie sieci) i chmury skażenia z pełnych Wysypisk
    const showPowerZones = ['pylon', 'geothermal', 'incinerator', 'generator'].includes(state.currentTool);
    state.grid.forEach(b => {
      if (b.type.endsWith('_sec')) return;
      if (showPowerZones && ['pylon', 'geothermal', 'incinerator', 'generator'].includes(b.type)) {
        const rad = b.type === 'pylon' ? PYLON_POWER_RADIUS : GEN_POWER_RADIUS;
        ctx.fillStyle = 'rgba(56, 189, 248, 0.06)';
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(b.x * G + G / 2, b.y * G + G / 2, rad * G, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      if (b.type === 'landfill' && (b.storedWaste || 0) >= 100) {
        ctx.fillStyle = 'rgba(239, 68, 68, 0.1)';
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.4)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(b.x * G + G / 2, b.y * G + G / 2, 4.5 * G, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    });

    // 4. Linie połączeń tuneli podziemnych
    const maxTunnel = getTunnelMaxRange();
    state.grid.forEach(b => {
      if (b.type === 'tunnel_in') {
        const dir = DIRS[b.rot || 0];
        for (let d = 1; d <= maxTunnel; d++) {
          const tx = b.x + dir.x * d, ty = b.y + dir.y * d;
          const tCell = state.grid.get(`${tx},${ty}`);
          if (tCell && tCell.type === 'tunnel_out' && tCell.rot === b.rot) {
            ctx.strokeStyle = 'rgba(192, 132, 252, 0.55)';
            ctx.lineWidth = 2;
            ctx.setLineDash([4, 4]);
            ctx.beginPath();
            ctx.moveTo(b.x * G + G / 2, b.y * G + G / 2);
            ctx.lineTo(tx * G + G / 2, ty * G + G / 2);
            ctx.stroke();
            ctx.setLineDash([]);
            break;
          }
        }
      }
    });

    // 5. Budynki
    state.grid.forEach(b => {
      if (b.x < startCol - 3 || b.x > endCol + 3 || b.y < startRow - 3 || b.y > endRow + 3) return;
      drawBuilding(ctx, b.x, b.y, b.type, b.rot, 1.0, b, nowSec);
    });

    // 6. Przewody energetyczne łączące Słupy i Elektrownie
    if (Array.isArray(state._powerLinks)) {
      state._powerLinks.forEach(lnk => {
        ctx.strokeStyle = lnk.live ? 'rgba(250, 204, 21, 0.65)' : 'rgba(100, 116, 139, 0.35)';
        ctx.lineWidth = lnk.live ? 2.0 : 1.2;
        ctx.beginPath();
        ctx.moveTo(lnk.x1 * G + G / 2, lnk.y1 * G + G / 2);
        ctx.lineTo(lnk.x2 * G + G / 2, lnk.y2 * G + G / 2);
        ctx.stroke();
      });
    }

    // 7. Przedmioty na taśmociągach
    for (let i = 0; i < state.beltItems.length; i++) {
      const item = state.beltItems[i];
      if (item.curX < startCol - 1 || item.curX > endCol + 1 || item.curY < startRow - 1 || item.curY > endRow + 1) continue;
      const cell = state.grid.get(`${item.curX},${item.curY}`);
      let px = item.curX * G + G / 2;
      let py = item.curY * G + G / 2;
      if (cell && cell.type === 'belt') {
        const dir = DIRS[cell.rot || 0];
        px += dir.x * (item.progress - 0.5) * G;
        py += dir.y * (item.progress - 0.5) * G;
      }
      if (item.isWaste) drawWaste(ctx, px, py, G * 0.4);
      else if (item.isDye) drawDyeDrop(ctx, px, py, item.dyeColor, G * 0.4);
      else drawShape(ctx, px, py, item.shape, G * 0.42);
    }

    // 8. Podgląd przeciągania taśmociągu, Schematu [Z] lub ducha budynku pod kursorem
    if (inputApi) {
      const beltDrag = inputApi.getDragPreview();
      const bpRect = inputApi.getBlueprintRect();
      const hover = inputApi.getHoverTile();

      if (beltDrag) {
        beltDrag.forEach(node => {
          drawBuilding(ctx, node.x, node.y, 'belt', node.rot, 0.5, null, nowSec);
        });
      } else if (bpRect) {
        const rx = bpRect.minX * G, ry = bpRect.minY * G;
        const rw = (bpRect.maxX - bpRect.minX + 1) * G;
        const rh = (bpRect.maxY - bpRect.minY + 1) * G;
        ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.fillRect(rx, ry, rw, rh);
        ctx.strokeRect(rx, ry, rw, rh);
      } else if (hover) {
        if (state.currentTool === 'blueprint' && state.blueprintClipboard) {
          state.blueprintClipboard.forEach(entry => {
            drawBuilding(ctx, hover.x + entry.dx, hover.y + entry.dy, entry.type, entry.rot, 0.48, null, nowSec);
          });
        } else if (state.currentTool === 'delete') {
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 2;
          ctx.strokeRect(hover.x * G + 2, hover.y * G + 2, G - 4, G - 4);
        } else {
          const def = TOOL_MAP[state.currentTool];
          const afford = def && state.matter >= def.costMatter && state.steelPlates >= (def.costSteel || 0);
          drawBuilding(ctx, hover.x, hover.y, state.currentTool, state.currentRotation, afford ? 0.46 : 0.2, null, nowSec);
        }
      }
    }

    ctx.restore();
  };
})();
