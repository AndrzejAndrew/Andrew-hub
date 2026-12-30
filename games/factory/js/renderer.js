window.Factory = window.Factory || {};

(function() {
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
    playTone(freq, dur = 0.07, type = 'sine', vol = 0.055) {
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
    build() { this.playTone(480, 0.05, 'triangle', 0.05); },
    remove() { this.playTone(195, 0.07, 'sawtooth', 0.045); },
    error() { this.playTone(145, 0.12, 'square', 0.05); },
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
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = Math.max(1.2, size * 0.06);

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
        ctx.moveTo(0, 0);
        ctx.lineTo(radius * 0.78, 0);
        ctx.lineTo(radius * 0.98, radius * 0.42);
        ctx.lineTo(radius * 0.42, radius * 0.98);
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

  window.Factory.drawShape = function(ctx, x, y, rawShape, size) {
    const s = window.Factory.normalizeShape(rawShape);
    if (!s) return;
    ctx.save();
    ctx.translate(x, y);
    drawShapeLayer(ctx, s.bottom, size);
    if (s.top && s.top.some(Boolean)) {
      ctx.shadowColor = 'rgba(0,0,0,0.7)';
      ctx.shadowBlur = 3;
      drawShapeLayer(ctx, s.top, size * 0.56);
    }
    ctx.restore();
  };

  function traceDropletPath(ctx, r) {
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.25);
    ctx.bezierCurveTo(r * 1.1, -r * 0.25, r * 1.05, r * 1.05, 0, r * 1.05);
    ctx.bezierCurveTo(-r * 1.05, r * 1.05, -r * 1.1, -r * 0.25, 0, -r * 1.25);
    ctx.closePath();
  }

  window.Factory.drawDyeDrop = function(ctx, x, y, color, size) {
    const { COLOR_MAP } = window.Factory;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = COLOR_MAP[color] || '#ff4d4f';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.3;
    traceDropletPath(ctx, size * 0.34);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath();
    ctx.arc(-size * 0.09, size * 0.08, size * 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  window.Factory.drawWaste = function(ctx, x, y, size) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#1f2937';
    ctx.strokeStyle = '#84cc16';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#a3e635';
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  window.Factory.drawTerrainTile = function(ctx, gx, gy, nowSec) {
    const { GRID_SIZE, COLOR_MAP, state } = window.Factory;
    const key = `${gx},${gy}`;
    const G = GRID_SIZE;
    const px = gx * G, py = gy * G;
    const cx = px + G / 2, cy = py + G / 2;

    if (state.bridgedChasms.has(key)) {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(px + 1, py + 1, G - 2, G - 2);
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 1.3;
      ctx.strokeRect(px + 3, py + 3, G - 6, G - 6);
      ctx.beginPath();
      ctx.moveTo(px + 5, py + 5); ctx.lineTo(px + G - 5, py + G - 5);
      ctx.moveTo(px + G - 5, py + 5); ctx.lineTo(px + 5, py + G - 5);
      ctx.stroke();
    }

    if (state.chasms.has(key)) {
      ctx.fillStyle = '#05080f';
      ctx.fillRect(px, py, G, G);
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.52)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.strokeRect(px + 2, py + 2, G - 4, G - 4);
      ctx.setLineDash([]);
      return;
    }

    if (state.vents.has(key)) {
      const pulse = 0.65 + 0.32 * Math.sin(nowSec * 3.2 + gx * 0.7 + gy);
      ctx.fillStyle = '#231610';
      ctx.fillRect(px + 1, py + 1, G - 2, G - 2);
      ctx.strokeStyle = '#7c2d12';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(px + 2, py + 2, G - 4, G - 4);

      ctx.fillStyle = '#3b180c';
      ctx.beginPath();
      ctx.arc(cx, cy, G * 0.35, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = `rgba(251, 146, 60, ${pulse})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - 10, cy - 6); ctx.lineTo(cx + 9, cy + 7);
      ctx.moveTo(cx + 8, cy - 8); ctx.lineTo(cx - 7, cy + 9);
      ctx.stroke();

      ctx.fillStyle = `rgba(253, 186, 116, ${pulse})`;
      ctx.beginPath();
      ctx.arc(cx, cy, G * 0.16, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    const patch = state.patches.get(key);
    if (patch) {
      ctx.fillStyle = '#172234';
      ctx.fillRect(px + 1, py + 1, G - 2, G - 2);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 2, py + 2, G - 4, G - 4);

      if (patch.kind === 'shape') {
        if (patch.subType === 'circle') {
          ctx.fillStyle = 'rgba(203, 213, 225, 0.34)';
          ctx.strokeStyle = 'rgba(226, 232, 240, 0.65)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(cx, cy, G * 0.28, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (patch.subType === 'crystal') {
          ctx.fillStyle = 'rgba(45, 212, 191, 0.35)';
          ctx.strokeStyle = '#5eead4';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(cx, cy - G * 0.32);
          ctx.lineTo(cx + G * 0.26, cy);
          ctx.lineTo(cx, cy + G * 0.32);
          ctx.lineTo(cx - G * 0.26, cy);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else {
          const sz = G * 0.5;
          ctx.fillStyle = 'rgba(203, 213, 225, 0.34)';
          ctx.strokeStyle = 'rgba(226, 232, 240, 0.65)';
          ctx.lineWidth = 1.6;
          ctx.fillRect(cx - sz / 2, cy - sz / 2, sz, sz);
          ctx.strokeRect(cx - sz / 2, cy - sz / 2, sz, sz);
        }
      } else if (patch.kind === 'dye') {
        ctx.save();
        ctx.translate(cx, cy + 1);
        ctx.fillStyle = COLOR_MAP[patch.subType] || '#ff4d4f';
        ctx.globalAlpha = 0.62;
        traceDropletPath(ctx, G * 0.23);
        ctx.fill();
        ctx.globalAlpha = 0.9;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
      }
    }

    if (state.rocks.has(key)) {
      ctx.fillStyle = '#2b3545';
      ctx.strokeStyle = '#4b5b73';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px + 7, py + 4);
      ctx.lineTo(px + G - 5, py + 7);
      ctx.lineTo(px + G - 3, py + G - 6);
      ctx.lineTo(px + 6, py + G - 4);
      ctx.lineTo(px + 3, py + G * 0.45);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#39465b';
      ctx.beginPath();
      ctx.moveTo(px + 8, py + 6);
      ctx.lineTo(px + G * 0.62, py + 9);
      ctx.lineTo(px + G * 0.46, py + G * 0.52);
      ctx.closePath();
      ctx.fill();
    }
  };

  function drawProgressStrip(ctx, x, y, w, prog, color = '#38bdf8') {
    if (!prog || prog <= 0.02) return;
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.fillRect(x, y, w, 4);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w * Math.min(1, prog), 4);
  }

  function drawInputSocket(ctx, centerX, halfG) {
    ctx.fillStyle = '#0ea5e9';
    ctx.strokeStyle = '#bae6fd';
    ctx.lineWidth = 1;
    ctx.fillRect(centerX - 7, halfG - 6, 14, 5);
    ctx.strokeRect(centerX - 7, halfG - 6, 14, 5);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(centerX - 3.5, halfG - 2);
    ctx.lineTo(centerX + 3.5, halfG - 2);
    ctx.lineTo(centerX, halfG - 6.5);
    ctx.closePath();
    ctx.fill();
  }

  function drawOutputPort(ctx, centerX, halfG, color = '#4ade80') {
    ctx.fillStyle = color;
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(centerX - 6.5, -halfG + 8);
    ctx.lineTo(centerX + 6.5, -halfG + 8);
    ctx.lineTo(centerX, -halfG + 1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Mała podpowiedź symbolu składnika/produktu przy konkretnym porcie na obudowie maszyny 2x1
  function drawUprightGlyph(ctx, lx, ly, rotAngle, text, color = '#e2e8f0', fontSize = 9) {
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(-rotAngle);
    ctx.fillStyle = color;
    ctx.font = `bold ${fontSize}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 0, 0);
    ctx.restore();
  }

  function drawNoPowerBadge(ctx, x, y) {
    ctx.fillStyle = 'rgba(239, 68, 68, 0.94)';
    ctx.beginPath();
    ctx.arc(x, y, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('⚡', x, y);
  }

  function isTunnelLinked(b, state, DIRS, maxRange) {
    if (!b || b.type !== 'tunnel_in') return true;
    const dir = DIRS[b.rot || 0];
    for (let d = 1; d <= maxRange; d++) {
      const t = state.grid.get(`${b.x + dir.x * d},${b.y + dir.y * d}`);
      if (t && t.type === 'tunnel_out' && t.rot === b.rot) return true;
    }
    return false;
  }

  window.Factory.drawBuilding = function(ctx, gx, gy, type, rot, alpha = 1.0, bObj = null, nowSec = 0) {
    if (!type || type.endsWith('_sec') || type === 'delete' || type === 'blueprint') return;
    const { GRID_SIZE, DIRS, TOOL_MAP, state, getFoundryWasteExit, getTunnelMaxRange } = window.Factory;
    const G = GRID_SIZE;
    const dirObj = DIRS[rot || 0] || DIRS[0];

    // 1. KUŹNIA 2x2
    if (type === 'foundry') {
      const px = gx * G, py = gy * G, sz = G * 2;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#1e2533';
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2.5;
      ctx.fillRect(px + 2, py + 2, sz - 4, sz - 4);
      ctx.strokeRect(px + 2, py + 2, sz - 4, sz - 4);

      const activeGlow = bObj && bObj.isPowered && state.powerProducedMW > 0;
      ctx.fillStyle = activeGlow ? '#f59e0b' : '#334155';
      ctx.beginPath();
      ctx.arc(px + sz / 2, py + sz / 2 - 5, 17, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#0b0e14';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🏭 2x2', px + sz / 2, py + sz / 2 - 5);

      if (bObj) {
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '9.5px sans-serif';
        ctx.fillText(`H:${bObj.foundryHybrids || 0} ⭐:${bObj.foundryStars || 0} 💎:${bObj.foundryCrystals || 0}`, px + sz / 2, py + sz - 15);
        drawProgressStrip(ctx, px + 8, py + sz - 8, sz - 16, bObj.craftProgress, '#fb923c');
      }

      // Wyraźny port wylotu Żużla z symbolem ☣️
      const exitTile = getFoundryWasteExit({ x: gx, y: gy, rot: rot || 0 });
      const exCx = Math.max(px + 11, Math.min(px + sz - 11, exitTile.x * G + G / 2));
      const exCy = Math.max(py + 11, Math.min(py + sz - 11, exitTile.y * G + G / 2));
      ctx.fillStyle = '#84cc16';
      ctx.beginPath();
      ctx.arc(exCx, exCy, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#090d16';
      ctx.font = 'bold 9px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('☣', exCx, exCy + 0.5);

      if (bObj && (!bObj.isPowered || state.powerProducedMW <= 0)) {
        drawNoPowerBadge(ctx, px + sz - 13, py + 13);
      }
      ctx.restore();
      return;
    }

    // 2. STOCZNIA ARKI 3x3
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

      ctx.strokeStyle = 'rgba(56, 189, 248, 0.38)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px + sz / 2, py + sz / 2 - 6, sz * 0.31, 0, Math.PI * 2);
      ctx.stroke();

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
      ctx.fillText(stg >= 4 ? 'ARKA GOTOWA DO SKOKU!' : `STOCZNIA ARKI • FAZA ${stg}/3`, px + sz / 2, py + sz - 12);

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
    const halfG = G / 2;

    if (type === 'belt') {
      ctx.fillStyle = '#1b2434';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.6;
      ctx.fillRect(-halfG + 2, -halfG + 2, G - 4, G - 4);
      ctx.strokeRect(-halfG + 2, -halfG + 2, G - 4, G - 4);

      const shift = ((nowSec * 9) % 10) - 5;
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.moveTo(0, -G * 0.22 + shift * 0.35);
      ctx.lineTo(G * 0.17, G * 0.12 + shift * 0.35);
      ctx.lineTo(-G * 0.17, G * 0.12 + shift * 0.35);
      ctx.closePath();
      ctx.fill();
    } else if (type === 'hub') {
      ctx.fillStyle = '#5b21b6';
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 2.2;
      ctx.fillRect(-halfG + 1, -halfG + 1, G - 2, G - 2);
      ctx.strokeRect(-halfG + 1, -halfG + 1, G - 2, G - 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.82)';
      ctx.beginPath();
      ctx.arc(0, 0, G * 0.2, 0, Math.PI * 2);
      ctx.stroke();
    } else if (type === 'pylon') {
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.fillRect(-halfG + 5, -halfG + 5, G - 10, G - 10);
      ctx.strokeRect(-halfG + 5, -halfG + 5, G - 10, G - 10);
      ctx.fillStyle = '#7dd3fc';
      ctx.beginPath();
      ctx.arc(0, 0, 6, 0, Math.PI * 2);
      ctx.fill();
    } else {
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
      const isBoostedNow = bObj && def && (def.boostMW || 0) > 0 && bObj.isPowered && state.powerProducedMW > 0;

      ctx.fillStyle = bg;
      ctx.strokeStyle = isBoostedNow ? '#fde047' : border;
      ctx.lineWidth = isBoostedNow ? 2.4 : 2;
      ctx.fillRect(-halfG + 2, -halfG + 2, wSpan, G - 4);
      ctx.strokeRect(-halfG + 2, -halfG + 2, wSpan, G - 4);

      // Gniazda IN (niebieski tył)
      if (['rotator', 'tunnel_in', 'buffer', 'landfill', 'incinerator', 'generator'].includes(type)) {
        drawInputSocket(ctx, 0, halfG);
      } else if (is2x1) {
        drawInputSocket(ctx, 0, halfG);
        drawInputSocket(ctx, G, halfG);
      }

      // Strzałki OUT (zielony przód + limonkowy wylot Żużla)
      if (!['geothermal', 'incinerator', 'generator', 'bridge', 'tunnel_in'].includes(type)) {
        drawOutputPort(ctx, 0, halfG, '#4ade80');
      }
      if (['cutter', 'splitter'].includes(type)) {
        drawOutputPort(ctx, G, halfG, '#4ade80');
      } else if (['painter', 'synthesizer'].includes(type)) {
        drawOutputPort(ctx, G, halfG, '#a3e635');
      }

      // Oznaczenia receptur bezpośrednio przy gniazdach IN/OUT maszyn 2x1!
      if (type === 'cutter') {
        ctx.strokeStyle = 'rgba(255,255,255,0.42)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(halfG, -halfG + 6);
        ctx.lineTo(halfG, halfG - 6);
        ctx.stroke();
        drawUprightGlyph(ctx, 0, -halfG + 14, dirObj.angle, '◐', '#fde68a', 9);
        drawUprightGlyph(ctx, G, -halfG + 14, dirObj.angle, '◑', '#fde68a', 9);
      } else if (type === 'synthesizer') {
        drawUprightGlyph(ctx, 0, halfG - 12, dirObj.angle, '⚪', '#e2e8f0', 8.5);
        drawUprightGlyph(ctx, G, halfG - 12, dirObj.angle, '⬜', '#e2e8f0', 8.5);
        drawUprightGlyph(ctx, 0, -halfG + 14, dirObj.angle, '⭐', '#fde047', 9);
        drawUprightGlyph(ctx, G, -halfG + 14, dirObj.angle, '☣', '#bef264', 9.5);
      } else if (type === 'painter') {
        drawUprightGlyph(ctx, 0, halfG - 12, dirObj.angle, '◈', '#e2e8f0', 9);
        drawUprightGlyph(ctx, G, halfG - 12, dirObj.angle, '💧', '#93c5fd', 8.5);
        drawUprightGlyph(ctx, G, -halfG + 14, dirObj.angle, '☣', '#bef264', 9.5);
      } else if (type === 'stacker') {
        drawUprightGlyph(ctx, 0, halfG - 12, dirObj.angle, '1', '#99f6e4', 9);
        drawUprightGlyph(ctx, G, halfG - 12, dirObj.angle, '2', '#fde047', 9);
      }

      // Wyraźne szewrony kierunku przesyłu podziemnego na Tunelach
      if (type === 'tunnel_in' || type === 'tunnel_out') {
        ctx.strokeStyle = '#e9d5ff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-6, -2); ctx.lineTo(0, -9); ctx.lineTo(6, -2);
        ctx.moveTo(-6, 5);  ctx.lineTo(0, -2); ctx.lineTo(6, 5);
        ctx.stroke();
      }

      // Ikona główna maszyny
      if (type !== 'tunnel_in' && type !== 'tunnel_out') {
        ctx.save();
        ctx.translate(is2x1 ? G * 0.5 : 0, 0);
        ctx.rotate(-dirObj.angle);
        ctx.fillStyle = '#f8fafc';
        ctx.font = '14px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        if (type === 'landfill' && bObj) {
          ctx.font = 'bold 10px sans-serif';
          ctx.fillText(`${bObj.storedWaste || 0}/100`, 0, 0);
        } else if (type === 'buffer' && bObj) {
          ctx.font = 'bold 10px sans-serif';
          ctx.fillText(`📦${bObj.bufferQueue?.length || 0}`, 0, 0);
        } else {
          ctx.fillText(def ? def.icon : '⚙️', 0, 0);
        }
        ctx.restore();
      }

      if (bObj) {
        if ((type === 'generator' || type === 'incinerator') && bObj.fuelTimer > 0) {
          drawProgressStrip(ctx, -halfG + 5, halfG - 11, wSpan - 6, bObj.fuelTimer / (bObj.fuelMax || 16), '#facc15');
        } else if (bObj.craftProgress > 0) {
          drawProgressStrip(ctx, -halfG + 5, halfG - 11, wSpan - 6, bObj.craftProgress, isBoostedNow ? '#fde047' : '#38bdf8');
        }
      }

      // Znaczek braku zasilania dla maszyn ciężkich lub braku pary dla Tunelu Wejściowego
      if (bObj && def && def.powerMW > 0 && (!bObj.isPowered || state.powerProducedMW <= 0)) {
        ctx.save();
        ctx.translate(is2x1 ? G * 0.5 : 0, -G * 0.25);
        ctx.rotate(-dirObj.angle);
        drawNoPowerBadge(ctx, 0, 0);
        ctx.restore();
      } else if (bObj && type === 'tunnel_in' && !isTunnelLinked(bObj, state, DIRS, getTunnelMaxRange())) {
        drawUprightGlyph(ctx, 11, -11, dirObj.angle, '?', '#fbbf24', 11);
      }
    }

    ctx.restore();
  };

  function drawMapClusterLabels(ctx, startCol, endCol, startRow, endRow) {
    const { state, GRID_SIZE } = window.Factory;
    if (!state.showMapLabels || state.camera.zoom < 0.42) return;
    const G = GRID_SIZE;

    ctx.save();
    ctx.font = 'bold 11px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (const lbl of state.clusterLabels) {
      if (lbl.x < startCol - 2 || lbl.x > endCol + 2 || lbl.y < startRow - 2 || lbl.y > endRow + 2) continue;
      const px = lbl.x * G, py = lbl.y * G;
      const w = ctx.measureText(lbl.text).width + 14;
      ctx.fillStyle = 'rgba(13, 19, 31, 0.84)';
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.32)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(px - w / 2, py - 10, w, 20, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = lbl.color || '#e2e8f0';
      ctx.fillText(lbl.text, px, py + 0.5);
    }
    ctx.restore();
  }

  window.Factory.renderWorld = function(ctx, canvas, inputApi, nowMs) {
    const {
      GRID_SIZE, DIRS, TOOL_MAP, PYLON_POWER_RADIUS, GEN_POWER_RADIUS,
      state, drawTerrainTile, drawBuilding, drawShape, drawDyeDrop, drawWaste, getTunnelMaxRange
    } = window.Factory;
    const nowSec = nowMs / 1000;
    const G = GRID_SIZE;

    ctx.fillStyle = '#101724';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.save();
    ctx.translate(state.camera.x, state.camera.y);
    ctx.scale(state.camera.zoom, state.camera.zoom);

    const startCol = Math.floor((-state.camera.x / state.camera.zoom) / G) - 1;
    const endCol = startCol + Math.ceil(canvas.width / state.camera.zoom / G) + 2;
    const startRow = Math.floor((-state.camera.y / state.camera.zoom) / G) - 1;
    const endRow = startRow + Math.ceil(canvas.height / state.camera.zoom / G) + 2;

    for (let x = startCol; x <= endCol; x++) {
      for (let y = startRow; y <= endRow; y++) {
        drawTerrainTile(ctx, x, y, nowSec);
      }
    }

    ctx.lineWidth = 1;
    for (let x = startCol; x <= endCol; x++) {
      ctx.strokeStyle = (x % 4 === 0) ? 'rgba(71, 85, 105, 0.42)' : 'rgba(51, 65, 85, 0.25)';
      ctx.beginPath();
      ctx.moveTo(x * G, startRow * G);
      ctx.lineTo(x * G, endRow * G);
      ctx.stroke();
    }
    for (let y = startRow; y <= endRow; y++) {
      ctx.strokeStyle = (y % 4 === 0) ? 'rgba(71, 85, 105, 0.42)' : 'rgba(51, 65, 85, 0.25)';
      ctx.beginPath();
      ctx.moveTo(startCol * G, y * G);
      ctx.lineTo(endCol * G, y * G);
      ctx.stroke();
    }

    drawMapClusterLabels(ctx, startCol, endCol, startRow, endRow);

    const showPowerZones = ['pylon', 'geothermal', 'incinerator', 'generator'].includes(state.currentTool);
    state.grid.forEach(b => {
      if (b.type.endsWith('_sec')) return;
      if (showPowerZones && ['pylon', 'geothermal', 'incinerator', 'generator'].includes(b.type)) {
        const rad = b.type === 'pylon' ? PYLON_POWER_RADIUS : GEN_POWER_RADIUS;
        ctx.fillStyle = 'rgba(56, 189, 248, 0.07)';
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.3)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(b.x * G + G / 2, b.y * G + G / 2, rad * G, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      if (b.type === 'landfill' && (b.storedWaste || 0) >= 100) {
        ctx.fillStyle = 'rgba(239, 68, 68, 0.12)';
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.48)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(b.x * G + G / 2, b.y * G + G / 2, 4.5 * G, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    });

    const maxTunnel = getTunnelMaxRange();
    state.grid.forEach(b => {
      if (b.type === 'tunnel_in') {
        const dir = DIRS[b.rot || 0];
        for (let d = 1; d <= maxTunnel; d++) {
          const tx = b.x + dir.x * d, ty = b.y + dir.y * d;
          const tCell = state.grid.get(`${tx},${ty}`);
          if (tCell && tCell.type === 'tunnel_out' && tCell.rot === b.rot) {
            ctx.strokeStyle = 'rgba(192, 132, 252, 0.65)';
            ctx.lineWidth = 2.2;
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

    state.grid.forEach(b => {
      if (b.x < startCol - 3 || b.x > endCol + 3 || b.y < startRow - 3 || b.y > endRow + 3) return;
      drawBuilding(ctx, b.x, b.y, b.type, b.rot, 1.0, b, nowSec);
    });
    if (state.showMapLabels && state.camera.zoom >= 0.45) {
      ctx.fillStyle = '#e9d5ff';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🏰 RDZEŃ BAZY (Wloty z każdej strony)', G, -8);
    }

    if (Array.isArray(state._powerLinks)) {
      state._powerLinks.forEach(lnk => {
        ctx.strokeStyle = lnk.live ? 'rgba(250, 204, 21, 0.72)' : 'rgba(100, 116, 139, 0.38)';
        ctx.lineWidth = lnk.live ? 2.1 : 1.2;
        ctx.beginPath();
        ctx.moveTo(lnk.x1 * G + G / 2, lnk.y1 * G + G / 2);
        ctx.lineTo(lnk.x2 * G + G / 2, lnk.y2 * G + G / 2);
        ctx.stroke();
      });
    }

    // Przedmioty na taśmach z dwuetapową interpolacją (wejście -> środek -> wyjście)
    for (let i = 0; i < state.beltItems.length; i++) {
      const item = state.beltItems[i];
      if (item.curX < startCol - 1 || item.curX > endCol + 1 || item.curY < startRow - 1 || item.curY > endRow + 1) continue;
      const cell = state.grid.get(`${item.curX},${item.curY}`);
      const cx = item.curX * G + G / 2;
      const cy = item.curY * G + G / 2;
      let px = cx, py = cy;

      if (cell && cell.type === 'belt') {
        const outDir = DIRS[cell.rot || 0];
        const inDX = typeof item.enterDX === 'number' ? item.enterDX : outDir.x;
        const inDY = typeof item.enterDY === 'number' ? item.enterDY : outDir.y;

        if (item.progress < 0.5) {
          const t = item.progress / 0.5; // 0..1 od krawędzi wejścia do środka kafelka
          px = (cx - inDX * 0.5 * G) + inDX * 0.5 * G * t;
          py = (cy - inDY * 0.5 * G) + inDY * 0.5 * G * t;
        } else {
          const t = (item.progress - 0.5) / 0.5; // 0..1 od środka kafelka do krawędzi wyjścia
          px = cx + outDir.x * 0.5 * G * t;
          py = cy + outDir.y * 0.5 * G * t;
        }
      }

      if (item.isWaste) drawWaste(ctx, px, py, G * 0.39);
      else if (item.isDye) drawDyeDrop(ctx, px, py, item.dyeColor, G * 0.39);
      else drawShape(ctx, px, py, item.shape, G * 0.40);
    }

    if (inputApi) {
      const beltDrag = inputApi.getDragPreview();
      const bpRect = inputApi.getBlueprintRect();
      const hover = inputApi.getHoverTile();

      if (beltDrag) {
        beltDrag.forEach(node => drawBuilding(ctx, node.x, node.y, 'belt', node.rot, 0.52, null, nowSec));
      } else if (bpRect) {
        const rx = bpRect.minX * G, ry = bpRect.minY * G;
        const rw = (bpRect.maxX - bpRect.minX + 1) * G, rh = (bpRect.maxY - bpRect.minY + 1) * G;
        ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.fillRect(rx, ry, rw, rh);
        ctx.strokeRect(rx, ry, rw, rh);
      } else if (hover) {
        if (state.currentTool === 'blueprint' && state.blueprintClipboard) {
          state.blueprintClipboard.forEach(entry => {
            drawBuilding(ctx, hover.x + entry.dx, hover.y + entry.dy, entry.type, entry.rot, 0.5, null, nowSec);
          });
        } else if (state.currentTool === 'delete') {
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 2;
          ctx.strokeRect(hover.x * G + 2, hover.y * G + 2, G - 4, G - 4);
        } else {
          const def = TOOL_MAP[state.currentTool];
          const afford = def && state.matter >= def.costMatter && state.steelPlates >= (def.costSteel || 0);
          drawBuilding(ctx, hover.x, hover.y, state.currentTool, state.currentRotation, afford ? 0.55 : 0.22, null, nowSec);
        }
      }
    }

    ctx.restore();
  };
})();
