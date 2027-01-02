// Fabryka proceduralnych tekstur, brył 3D Havok, Avatara IK (On/Ona/Kij) i WebAudio (v4)
window.GolfAudio = (function () {
  let ctx = null;
  let muted = false;

  function ensureCtx() {
    if (muted) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function playPutt(power01 = 0.5) {
    const ac = ensureCtx();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = 'triangle';
    const baseFreq = 190 + power01 * 150;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(68, now + 0.085);

    const vol = 0.14 + power01 * 0.22;
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + 0.095);
  }

  function playWallHit(speed = 3) {
    const ac = ensureCtx();
    if (!ac) return;
    const now = ac.currentTime;
    const clamped = Math.min(1, Math.max(0.08, speed / 12));
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145 + clamped * 90, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.07);

    gain.gain.setValueAtTime(0.22 * clamped, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  function playBumper() {
    const ac = ensureCtx();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(690, now + 0.09);
    osc.frequency.exponentialRampToValueAtTime(440, now + 0.18);

    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);

    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  function playBoost() {
    const ac = ensureCtx();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(860, now + 0.16);

    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  function playPipe() {
    const ac = ensureCtx();
    if (!ac) return;
    const now = ac.currentTime;
    const notes = [360, 540, 760];
    notes.forEach((f, idx) => {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'sine';
      const t0 = now + idx * 0.045;
      osc.frequency.setValueAtTime(f, t0);
      osc.frequency.exponentialRampToValueAtTime(f * 1.35, t0 + 0.08);
      gain.gain.setValueAtTime(0.16, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.1);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(t0);
      osc.stop(t0 + 0.11);
    });
  }

  function playSand() {
    const ac = ensureCtx();
    if (!ac) return;
    const now = ac.currentTime;
    const len = Math.floor(ac.sampleRate * 0.14);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.45));
    }
    const src = ac.createBufferSource();
    src.buffer = buf;

    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400, now);
    filter.Q.value = 1.8;

    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    src.start(now);
  }

  function playSplash() {
    const ac = ensureCtx();
    if (!ac) return;
    const now = ac.currentTime;
    const len = Math.floor(ac.sampleRate * 0.28);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.35));
    }

    const src = ac.createBufferSource();
    src.buffer = buf;

    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(750, now);
    filter.frequency.exponentialRampToValueAtTime(240, now + 0.26);
    filter.Q.value = 1.4;

    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    src.start(now);
  }

  function playCupDrop() {
    const ac = ensureCtx();
    if (!ac) return;
    const now = ac.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      const t0 = now + idx * 0.065;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.16, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.26);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(t0);
      osc.stop(t0 + 0.28);
    });
  }

  return {
    playPutt,
    playWallHit,
    playBumper,
    playBoost,
    playPipe,
    playSand,
    playSplash,
    playCupDrop,
    toggleMute() {
      muted = !muted;
      return muted;
    },
    setMuted(val) {
      muted = !!val;
    },
    isMuted() {
      return muted;
    }
  };
})();

window.GolfModels = (function () {
  const BALL_RADIUS = 0.20;
  const WATER_Y = -1.15;

  // --- 1. GENERATOR TEKSTUR Z CANVAS DATA-URI ---
  function canvasToTexture(scene, name, width, height, drawFn) {
    const c = document.createElement('canvas');
    c.width = width;
    c.height = height;
    const ctx = c.getContext('2d');
    drawFn(ctx, width, height);
    const tex = new BABYLON.Texture(
      c.toDataURL('image/png'),
      scene,
      false,
      true,
      BABYLON.Texture.TRILINEAR_SAMPLINGMODE
    );
    tex.name = name;
    tex.wrapU = BABYLON.Texture.WRAP_ADDRESSMODE;
    tex.wrapV = BABYLON.Texture.WRAP_ADDRESSMODE;
    return tex;
  }

  function applyWorldPlanarUV(mesh, scale = 0.42, ox = 0, oy = 0, oz = 0) {
    const pos = mesh.getVerticesData(BABYLON.VertexBuffer.PositionKind);
    const norm = mesh.getVerticesData(BABYLON.VertexBuffer.NormalKind);
    if (!pos) return;
    const count = pos.length / 3;
    const uvs = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
      const wx = pos[i * 3] + ox;
      const wy = pos[i * 3 + 1] + oy;
      const wz = pos[i * 3 + 2] + oz;
      const ny = norm ? Math.abs(norm[i * 3 + 1]) : 1;
      if (ny > 0.45) {
        uvs[i * 2] = wx * scale;
        uvs[i * 2 + 1] = wz * scale;
      } else {
        uvs[i * 2] = (wx + wz) * scale;
        uvs[i * 2 + 1] = wy * scale;
      }
    }
    mesh.setVerticesData(BABYLON.VertexBuffer.UVKind, uvs, true);
  }

  function applyRampUV(mesh, width, length, goingUp = true) {
    const pos = mesh.getVerticesData(BABYLON.VertexBuffer.PositionKind);
    const norm = mesh.getVerticesData(BABYLON.VertexBuffer.NormalKind);
    if (!pos) return;
    const count = pos.length / 3;
    const uvs = new Float32Array(count * 2);
    const dirSign = goingUp ? 1 : -1;
    for (let i = 0; i < count; i++) {
      const lx = pos[i * 3];
      const ly = pos[i * 3 + 1];
      const lz = pos[i * 3 + 2];
      const ny = norm ? norm[i * 3 + 1] : 1;
      if (ny > 0.45) {
        uvs[i * 2] = lx / Math.max(0.5, width) + 0.5;
        uvs[i * 2 + 1] = (lz / 1.35) * dirSign + 0.5;
      } else {
        uvs[i * 2] = (lx + lz) * 0.5;
        uvs[i * 2 + 1] = ly * 0.5;
      }
    }
    mesh.setVerticesData(BABYLON.VertexBuffer.UVKind, uvs, true);
  }

  function createMaterials(scene) {
    const turfTex = canvasToTexture(scene, 'turfTex', 256, 256, (ctx) => {
      ctx.fillStyle = '#1f8a4c';
      ctx.fillRect(0, 0, 256, 256);
      ctx.fillStyle = '#279e59';
      ctx.fillRect(0, 0, 128, 128);
      ctx.fillRect(128, 128, 128, 128);

      ctx.fillStyle = 'rgba(255,255,255,0.04)';
      for (let x = 0; x < 256; x += 16) {
        ctx.fillRect(x, 0, 6, 256);
      }

      for (let i = 0; i < 2400; i++) {
        const x = Math.random() * 256;
        const y = Math.random() * 256;
        ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
        ctx.fillRect(x, y, 2, 2);
      }
    });

    const turfMat = new BABYLON.StandardMaterial('turfMat', scene);
    turfMat.diffuseTexture = turfTex;
    turfMat.specularColor = new BABYLON.Color3(0.05, 0.08, 0.05);

    const rampTex = canvasToTexture(scene, 'rampTex', 256, 256, (ctx) => {
      ctx.fillStyle = '#166d3b';
      ctx.fillRect(0, 0, 256, 256);
      ctx.fillStyle = '#eab308';
      ctx.fillRect(0, 0, 16, 256);
      ctx.fillRect(240, 0, 16, 256);

      ctx.strokeStyle = 'rgba(190, 242, 100, 0.82)';
      ctx.lineWidth = 20;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(54, 178);
      ctx.lineTo(128, 76);
      ctx.lineTo(202, 178);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 6;
      ctx.stroke();
    });

    const rampMat = new BABYLON.StandardMaterial('rampMat', scene);
    rampMat.diffuseTexture = rampTex;
    rampMat.specularColor = new BABYLON.Color3(0.08, 0.1, 0.08);

    const sandTex = canvasToTexture(scene, 'sandTex', 256, 256, (ctx) => {
      ctx.fillStyle = '#eab66a';
      ctx.fillRect(0, 0, 256, 256);

      ctx.strokeStyle = 'rgba(180, 120, 45, 0.28)';
      ctx.lineWidth = 4;
      for (let y = 10; y < 256; y += 18) {
        ctx.beginPath();
        for (let x = 0; x <= 256; x += 16) {
          const wy = y + Math.sin((x / 256) * Math.PI * 4) * 3.5;
          if (x === 0) ctx.moveTo(x, wy);
          else ctx.lineTo(x, wy);
        }
        ctx.stroke();
      }

      for (let i = 0; i < 1800; i++) {
        ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,248,220,0.18)' : 'rgba(146,92,28,0.14)';
        ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
      }
    });
    const sandMat = new BABYLON.StandardMaterial('sandMat', scene);
    sandMat.diffuseTexture = sandTex;
    sandMat.specularColor = new BABYLON.Color3(0.04, 0.04, 0.03);

    const sandRimMat = new BABYLON.StandardMaterial('sandRimMat', scene);
    sandRimMat.diffuseColor = new BABYLON.Color3(0.68, 0.53, 0.31);
    sandRimMat.specularColor = new BABYLON.Color3(0.04, 0.04, 0.04);

    const iceTex = canvasToTexture(scene, 'iceTex', 256, 256, (ctx) => {
      const grad = ctx.createLinearGradient(0, 0, 256, 256);
      grad.addColorStop(0, '#bae6fd');
      grad.addColorStop(0.5, '#7dd3fc');
      grad.addColorStop(1, '#e0f2fe');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 256);

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 18; i++) {
        const x0 = Math.random() * 256;
        const y0 = Math.random() * 256;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x0 + (Math.random() - 0.5) * 90, y0 + (Math.random() - 0.5) * 90);
        ctx.stroke();
      }
    });
    const iceMat = new BABYLON.StandardMaterial('iceMat', scene);
    iceMat.diffuseTexture = iceTex;
    iceMat.emissiveColor = new BABYLON.Color3(0.08, 0.22, 0.32);
    iceMat.specularColor = new BABYLON.Color3(0.85, 0.95, 1.0);
    iceMat.specularPower = 96;

    const boostTex = canvasToTexture(scene, 'boostTex', 256, 256, (ctx) => {
      ctx.fillStyle = '#06281e';
      ctx.fillRect(0, 0, 256, 256);

      ctx.fillStyle = '#10b981';
      ctx.fillRect(0, 0, 14, 256);
      ctx.fillRect(242, 0, 14, 256);

      for (const cy of [82, 198]) {
        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 22;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(46, cy + 44);
        ctx.lineTo(128, cy - 34);
        ctx.lineTo(210, cy + 44);
        ctx.stroke();

        ctx.strokeStyle = '#ecfdf5';
        ctx.lineWidth = 7;
        ctx.stroke();
      }
    });
    const boostMat = new BABYLON.StandardMaterial('boostMat', scene);
    boostMat.diffuseTexture = boostTex;
    boostMat.emissiveColor = new BABYLON.Color3(0.08, 0.42, 0.26);
    boostMat.specularColor = new BABYLON.Color3(0.2, 0.5, 0.3);

    const slopeTex = canvasToTexture(scene, 'slopeTex', 256, 256, (ctx) => {
      ctx.fillStyle = 'rgba(20, 83, 45, 0.52)';
      ctx.fillRect(0, 0, 256, 256);

      ctx.strokeStyle = 'rgba(253, 224, 71, 0.72)';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const cx of [72, 184]) {
        for (const cy of [84, 188]) {
          ctx.beginPath();
          ctx.moveTo(cx - 26, cy + 22);
          ctx.lineTo(cx, cy - 20);
          ctx.lineTo(cx + 26, cy + 22);
          ctx.stroke();
        }
      }
    });
    const slopeMat = new BABYLON.StandardMaterial('slopeMat', scene);
    slopeMat.diffuseTexture = slopeTex;
    slopeMat.diffuseTexture.hasAlpha = true;
    slopeMat.useAlphaFromDiffuseTexture = true;
    slopeMat.alpha = 0.78;
    slopeMat.emissiveColor = new BABYLON.Color3(0.12, 0.14, 0.03);

    const woodTex = canvasToTexture(scene, 'woodTex', 256, 128, (ctx) => {
      ctx.fillStyle = '#8b5229';
      ctx.fillRect(0, 0, 256, 128);
      for (let y = 0; y < 128; y += 16) {
        ctx.fillStyle = (y / 16) % 2 === 0 ? '#7c4722' : '#94592e';
        ctx.fillRect(0, y, 256, 15);
        ctx.fillStyle = 'rgba(38, 18, 6, 0.35)';
        ctx.fillRect(0, y + 15, 256, 1);
      }
    });

    const woodMat = new BABYLON.StandardMaterial('woodMat', scene);
    woodMat.diffuseTexture = woodTex;
    woodMat.specularColor = new BABYLON.Color3(0.16, 0.12, 0.08);

    const darkWoodMat = new BABYLON.StandardMaterial('darkWoodMat', scene);
    darkWoodMat.diffuseColor = new BABYLON.Color3(0.34, 0.2, 0.11);
    darkWoodMat.specularColor = new BABYLON.Color3(0.06, 0.05, 0.04);

    const launchTex = canvasToTexture(scene, 'launchTex', 256, 64, (ctx) => {
      ctx.fillStyle = '#facc15';
      ctx.fillRect(0, 0, 256, 64);
      ctx.fillStyle = '#1e293b';
      for (let x = -64; x < 320; x += 48) {
        ctx.beginPath();
        ctx.moveTo(x, 64);
        ctx.lineTo(x + 24, 0);
        ctx.lineTo(x + 44, 0);
        ctx.lineTo(x + 20, 64);
        ctx.closePath();
        ctx.fill();
      }
    });
    const launchMat = new BABYLON.StandardMaterial('launchMat', scene);
    launchMat.diffuseTexture = launchTex;
    launchMat.emissiveColor = new BABYLON.Color3(0.15, 0.12, 0.02);

    const waterTex = canvasToTexture(scene, 'waterTex', 256, 256, (ctx) => {
      ctx.fillStyle = '#0c5a8a';
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.22)';
      ctx.lineWidth = 3;
      for (let y = 16; y < 256; y += 32) {
        ctx.beginPath();
        for (let x = 0; x <= 256; x += 16) {
          const wy = y + Math.sin((x / 256) * Math.PI * 4) * 5;
          if (x === 0) ctx.moveTo(x, wy);
          else ctx.lineTo(x, wy);
        }
        ctx.stroke();
      }
    });
    waterTex.uScale = 22;
    waterTex.vScale = 22;

    const waterMat = new BABYLON.StandardMaterial('waterMat', scene);
    waterMat.diffuseTexture = waterTex;
    waterMat.specularColor = new BABYLON.Color3(0.35, 0.48, 0.58);

    const earthMat = new BABYLON.StandardMaterial('earthMat', scene);
    earthMat.diffuseColor = new BABYLON.Color3(0.31, 0.24, 0.18);
    earthMat.specularColor = new BABYLON.Color3(0.03, 0.03, 0.03);

    const shoreMat = new BABYLON.StandardMaterial('shoreMat', scene);
    shoreMat.diffuseColor = new BABYLON.Color3(0.76, 0.72, 0.61);
    shoreMat.specularColor = new BABYLON.Color3(0.08, 0.08, 0.08);

    const stoneMat = new BABYLON.StandardMaterial('stoneMat', scene);
    stoneMat.diffuseColor = new BABYLON.Color3(0.78, 0.82, 0.87);
    stoneMat.specularColor = new BABYLON.Color3(0.12, 0.12, 0.12);

    const darkSteelMat = new BABYLON.StandardMaterial('darkSteelMat', scene);
    darkSteelMat.diffuseColor = new BABYLON.Color3(0.2, 0.25, 0.33);
    darkSteelMat.specularColor = new BABYLON.Color3(0.55, 0.6, 0.68);

    const curbMat = new BABYLON.StandardMaterial('curbMat', scene);
    curbMat.diffuseColor = new BABYLON.Color3(0.91, 0.93, 0.96);
    curbMat.emissiveColor = new BABYLON.Color3(0.08, 0.09, 0.1);

    const roofMat = new BABYLON.StandardMaterial('roofMat', scene);
    roofMat.diffuseColor = new BABYLON.Color3(0.78, 0.2, 0.18);
    roofMat.specularColor = new BABYLON.Color3(0.15, 0.1, 0.1);

    const hazardMat = new BABYLON.StandardMaterial('hazardMat', scene);
    hazardMat.diffuseColor = new BABYLON.Color3(0.94, 0.58, 0.12);
    hazardMat.emissiveColor = new BABYLON.Color3(0.18, 0.08, 0.0);

    const spinnerArmMat = new BABYLON.StandardMaterial('spinnerArmMat', scene);
    spinnerArmMat.diffuseColor = new BABYLON.Color3(0.96, 0.75, 0.14);
    spinnerArmMat.emissiveColor = new BABYLON.Color3(0.16, 0.11, 0.01);
    spinnerArmMat.specularColor = new BABYLON.Color3(0.4, 0.4, 0.3);

    const bumperMat = new BABYLON.StandardMaterial('bumperMat', scene);
    bumperMat.diffuseColor = new BABYLON.Color3(0.95, 0.24, 0.42);
    bumperMat.emissiveColor = new BABYLON.Color3(0.32, 0.05, 0.14);
    bumperMat.specularColor = new BABYLON.Color3(0.6, 0.6, 0.6);

    const bumperRingMat = new BABYLON.StandardMaterial('bumperRingMat', scene);
    bumperRingMat.diffuseColor = new BABYLON.Color3(1, 0.88, 0.25);
    bumperRingMat.emissiveColor = new BABYLON.Color3(0.42, 0.32, 0.05);

    const cupDarkMat = new BABYLON.StandardMaterial('cupDarkMat', scene);
    cupDarkMat.diffuseColor = new BABYLON.Color3(0.05, 0.07, 0.1);
    cupDarkMat.specularColor = BABYLON.Color3.Black();

    const cupSleeveMat = new BABYLON.StandardMaterial('cupSleeveMat', scene);
    cupSleeveMat.diffuseColor = new BABYLON.Color3(0.88, 0.91, 0.94);
    cupSleeveMat.emissiveColor = new BABYLON.Color3(0.1, 0.11, 0.12);
    cupSleeveMat.specularColor = new BABYLON.Color3(0.15, 0.15, 0.15);

    const poleMat = new BABYLON.StandardMaterial('poleMat', scene);
    poleMat.diffuseColor = new BABYLON.Color3(0.92, 0.94, 0.98);
    poleMat.specularColor = new BABYLON.Color3(0.5, 0.5, 0.5);

    const flagMat = new BABYLON.StandardMaterial('flagMat', scene);
    flagMat.diffuseColor = new BABYLON.Color3(0.94, 0.22, 0.22);
    flagMat.emissiveColor = new BABYLON.Color3(0.25, 0.04, 0.04);
    flagMat.backFaceCulling = false;

    const ballTex = canvasToTexture(scene, 'ballTex', 128, 128, (ctx) => {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, 128, 128);
      ctx.fillStyle = '#cbd5e1';
      for (let r = 8; r < 128; r += 16) {
        const offset = (r / 16) % 2 === 0 ? 0 : 8;
        for (let c = 8; c < 128; c += 16) {
          ctx.beginPath();
          ctx.arc((c + offset) % 128, r, 3.1, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    });

    const ballMat = new BABYLON.StandardMaterial('ballMat', scene);
    ballMat.diffuseTexture = ballTex;
    ballMat.specularColor = new BABYLON.Color3(0.55, 0.55, 0.55);
    ballMat.specularPower = 48;

    return {
      turfMat,
      rampMat,
      sandMat,
      sandRimMat,
      iceMat,
      boostTex,
      boostMat,
      slopeMat,
      woodMat,
      darkWoodMat,
      launchMat,
      waterTex,
      waterMat,
      earthMat,
      shoreMat,
      stoneMat,
      darkSteelMat,
      curbMat,
      roofMat,
      hazardMat,
      spinnerArmMat,
      bumperMat,
      bumperRingMat,
      cupDarkMat,
      cupSleeveMat,
      poleMat,
      flagMat,
      ballMat
    };
  }

  function applyTheme(scene, mats, themeName) {
    if (!scene || !mats) return;
    if (themeName === 'light') {
      scene.clearColor = new BABYLON.Color4(0.76, 0.88, 0.98, 1);
      scene.fogColor = new BABYLON.Color3(0.76, 0.88, 0.98);
      mats.turfMat.emissiveColor = new BABYLON.Color3(0.02, 0.05, 0.02);
      mats.woodMat.emissiveColor = BABYLON.Color3.Black();
    } else if (themeName === 'terminal') {
      scene.clearColor = new BABYLON.Color4(0.01, 0.04, 0.02, 1);
      scene.fogColor = new BABYLON.Color3(0.01, 0.04, 0.02);
      mats.turfMat.emissiveColor = new BABYLON.Color3(0.0, 0.16, 0.05);
      mats.woodMat.emissiveColor = new BABYLON.Color3(0.0, 0.2, 0.06);
    } else {
      scene.clearColor = new BABYLON.Color4(0.05, 0.11, 0.2, 1);
      scene.fogColor = new BABYLON.Color3(0.05, 0.11, 0.2);
      mats.turfMat.emissiveColor = BABYLON.Color3.Black();
      mats.woodMat.emissiveColor = BABYLON.Color3.Black();
    }
  }

  // --- 2. POMOCNICY FIZYKI I FUNDAMENTÓW WYSPO-MOSTÓW ---
  function addStaticBox(scene, runtime, name, opts, mat, physProps, shadowGen) {
    const mesh = BABYLON.MeshBuilder.CreateBox(name, {
      width: opts.w,
      height: opts.h,
      depth: opts.d
    }, scene);
    mesh.position.set(opts.x, opts.y, opts.z);
    if (opts.rotY) mesh.rotation.y = opts.rotY;
    if (opts.quat) mesh.rotationQuaternion = opts.quat;
    if (mat) mesh.material = mat;
    if (opts.invisible) {
      mesh.isVisible = false;
    } else {
      mesh.receiveShadows = true;
      if (shadowGen && opts.castShadow) {
        shadowGen.addShadowCaster(mesh);
      }
    }
    mesh.parent = runtime.root;

    const agg = new BABYLON.PhysicsAggregate(
      mesh,
      BABYLON.PhysicsShapeType.BOX,
      {
        mass: 0,
        restitution: physProps?.restitution ?? 0.2,
        friction: physProps?.friction ?? 0.55
      },
      scene
    );
    runtime.aggregates.push(agg);
    return { mesh, agg };
  }

  function buildSlabSupport(scene, runtime, mats, f, idx, shadowGen) {
    const topY = f.y + f.h / 2;
    const botY = f.y - f.h / 2;

    if (topY > 0.15 && f.w <= 3.5) {
      const postH = Math.max(0.4, botY - WATER_Y + 0.1);
      const postY = WATER_Y + postH / 2 - 0.05;
      const pxOff = Math.max(0.4, f.w / 2 - 0.22);
      const pzOff = Math.max(0.5, f.d / 2 - 0.35);

      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz], pIdx) => {
        const post = BABYLON.MeshBuilder.CreateCylinder(`bridgePost_${idx}_${pIdx}`, {
          diameter: 0.28,
          height: postH,
          tessellation: 10
        }, scene);
        post.position.set(f.x + sx * pxOff, postY, f.z + sz * pzOff);
        post.material = mats.darkWoodMat;
        post.parent = runtime.root;
        if (shadowGen) shadowGen.addShadowCaster(post);
      });

      [-1, 1].forEach((side, sIdx) => {
        const curb = BABYLON.MeshBuilder.CreateBox(`bridgeCurb_${idx}_${sIdx}`, {
          width: 0.12,
          height: f.h + 0.03,
          depth: f.d
        }, scene);
        curb.position.set(f.x + side * (f.w / 2 + 0.04), f.y + 0.015, f.z);
        curb.material = mats.curbMat;
        curb.isPickable = false;
        curb.parent = runtime.root;
      });
      return;
    }

    const baseW = f.w + 0.84;
    const baseD = f.d + 0.84;
    const subH = Math.max(0.3, botY - WATER_Y);
    const subY = WATER_Y + subH / 2;

    const pedestal = BABYLON.MeshBuilder.CreateBox(`pedestal_${idx}`, {
      width: baseW,
      height: subH,
      depth: baseD
    }, scene);
    pedestal.position.set(f.x, subY, f.z);
    pedestal.material = topY > 0.15 ? mats.stoneMat : mats.earthMat;
    pedestal.receiveShadows = true;
    pedestal.parent = runtime.root;

    const shore = BABYLON.MeshBuilder.CreateBox(`shoreline_${idx}`, {
      width: baseW + 0.24,
      height: 0.1,
      depth: baseD + 0.24
    }, scene);
    shore.position.set(f.x, WATER_Y + 0.03, f.z);
    shore.material = mats.shoreMat;
    shore.parent = runtime.root;
  }

  // --- 3. WPUSZCZONY DOŁEK 3D (CSG + UKRYTE KOLIDERY HAVOK) ---
  function buildFloorWithCupCutout(scene, runtime, mats, f, cup, shadowGen) {
    const minX = f.x - f.w / 2;
    const maxX = f.x + f.w / 2;
    const minZ = f.z - f.d / 2;
    const maxZ = f.z + f.d / 2;
    const topY = f.y + f.h / 2;
    const r = cup.radius || 0.44;

    let csgOk = false;
    try {
      if (BABYLON.CSG) {
        const boxTmp = BABYLON.MeshBuilder.CreateBox('csgBoxTmp', {
          width: f.w,
          height: f.h,
          depth: f.d
        }, scene);
        boxTmp.position.set(f.x, f.y, f.z);
        boxTmp.computeWorldMatrix(true);

        const cylTmp = BABYLON.MeshBuilder.CreateCylinder('csgCylTmp', {
          diameter: r * 2,
          height: f.h + 0.4,
          tessellation: 32
        }, scene);
        cylTmp.position.set(cup.x, f.y, cup.z);
        cylTmp.computeWorldMatrix(true);

        const carved = BABYLON.CSG.FromMesh(boxTmp).subtract(BABYLON.CSG.FromMesh(cylTmp));
        const visualMesh = carved.toMesh('floorWithCupVisual', mats.turfMat, scene, false);
        applyWorldPlanarUV(visualMesh, 0.42, 0, 0, 0);
        visualMesh.receiveShadows = true;
        visualMesh.parent = runtime.root;

        boxTmp.dispose();
        cylTmp.dispose();
        csgOk = true;
      }
    } catch (e) {
      console.warn('CSG cutout fallback:', e);
    }

    const hx1 = cup.x - r;
    const hx2 = cup.x + r;
    const hz1 = cup.z - r;
    const hz2 = cup.z + r;

    let partIdx = 0;
    const addStrip = (x1, x2, z1, z2) => {
      const sw = x2 - x1;
      const sd = z2 - z1;
      if (sw <= 0.02 || sd <= 0.02) return;
      const cx = (x1 + x2) / 2;
      const cz = (z1 + z2) / 2;
      const res = addStaticBox(scene, runtime, 'floorCupStrip_' + (++partIdx), {
        x: cx,
        y: f.y,
        z: cz,
        w: sw,
        h: f.h,
        d: sd,
        invisible: csgOk
      }, mats.turfMat, { restitution: 0.15, friction: 0.6 }, shadowGen);
      if (!csgOk) applyWorldPlanarUV(res.mesh, 0.42, cx, f.y, cz);
    };

    addStrip(minX, hx1, minZ, maxZ);
    addStrip(hx2, maxX, minZ, maxZ);
    addStrip(hx1, hx2, minZ, hz1);
    addStrip(hx1, hx2, hz2, maxZ);

    const wedgeThick = r * 0.45;
    const wedgeWidth = r * 0.95;
    const radialCenter = r + wedgeThick / 2;
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz], i) => {
      addStaticBox(scene, runtime, 'cupCorner_' + i, {
        x: cup.x + sx * (radialCenter / Math.SQRT2),
        y: f.y - 0.001,
        z: cup.z + sz * (radialCenter / Math.SQRT2),
        w: wedgeWidth,
        h: f.h - 0.002,
        d: wedgeThick,
        rotY: (sx * sz > 0) ? -Math.PI / 4 : Math.PI / 4,
        invisible: csgOk
      }, mats.turfMat, { restitution: 0.1, friction: 0.6 }, null);
    });

    buildSlabSupport(scene, runtime, mats, f, 'cup', shadowGen);

    const pitDepth = 0.34;
    addStaticBox(scene, runtime, 'cupBottomPhys', {
      x: cup.x,
      y: topY - pitDepth - 0.06,
      z: cup.z,
      w: r * 2.4,
      h: 0.12,
      d: r * 2.4,
      invisible: true
    }, null, { restitution: 0.04, friction: 0.92 }, null);

    const wallOff = r + 0.06;
    [
      { x: cup.x - wallOff, z: cup.z, w: 0.12, d: r * 2.2 },
      { x: cup.x + wallOff, z: cup.z, w: 0.12, d: r * 2.2 },
      { x: cup.x, z: cup.z - wallOff, w: r * 2.2, d: 0.12 },
      { x: cup.x, z: cup.z + wallOff, w: r * 2.2, d: 0.12 }
    ].forEach((pw, idx) => {
      addStaticBox(scene, runtime, 'cupPitWallPhys_' + idx, {
        x: pw.x,
        y: topY - pitDepth / 2,
        z: pw.z,
        w: pw.w,
        h: pitDepth,
        d: pw.d,
        invisible: true
      }, null, { restitution: 0.04, friction: 0.85 }, null);
    });

    const upperSleeve = BABYLON.MeshBuilder.CreateTube('cupUpperSleeve', {
      path: [
        new BABYLON.Vector3(cup.x, topY - 0.006, cup.z),
        new BABYLON.Vector3(cup.x, topY - 0.11, cup.z)
      ],
      radius: r * 0.992,
      tessellation: 32,
      sideOrientation: BABYLON.Mesh.DOUBLESIDE
    }, scene);
    upperSleeve.material = mats.cupSleeveMat;
    upperSleeve.parent = runtime.root;

    const lowerSleeve = BABYLON.MeshBuilder.CreateTube('cupLowerSleeve', {
      path: [
        new BABYLON.Vector3(cup.x, topY - 0.11, cup.z),
        new BABYLON.Vector3(cup.x, topY - pitDepth, cup.z)
      ],
      radius: r * 0.99,
      tessellation: 32,
      sideOrientation: BABYLON.Mesh.DOUBLESIDE
    }, scene);
    lowerSleeve.material = mats.cupDarkMat;
    lowerSleeve.parent = runtime.root;

    const cupFloorDisc = BABYLON.MeshBuilder.CreateCylinder('cupFloorDisc', {
      diameter: r * 1.98,
      height: 0.02,
      tessellation: 32
    }, scene);
    cupFloorDisc.position.set(cup.x, topY - pitDepth + 0.01, cup.z);
    cupFloorDisc.material = mats.cupDarkMat;
    cupFloorDisc.parent = runtime.root;

    const flushRim = BABYLON.MeshBuilder.CreateTorus('cupFlushRim', {
      diameter: r * 1.985,
      thickness: 0.018,
      tessellation: 32
    }, scene);
    flushRim.position.set(cup.x, topY - 0.003, cup.z);
    flushRim.material = mats.cupSleeveMat;
    flushRim.parent = runtime.root;

    const pinRoot = new BABYLON.TransformNode('flagPinRoot', scene);
    pinRoot.position.set(cup.x, topY, cup.z);
    pinRoot.parent = runtime.root;

    const pole = BABYLON.MeshBuilder.CreateCylinder('flagPole', {
      diameter: 0.052,
      height: 2.55,
      tessellation: 10
    }, scene);
    pole.position.y = 0.96;
    pole.material = mats.poleMat;
    pole.parent = pinRoot;
    if (shadowGen) shadowGen.addShadowCaster(pole);

    const finial = BABYLON.MeshBuilder.CreateSphere('flagFinial', { diameter: 0.13 }, scene);
    finial.position.y = 2.25;
    finial.material = mats.bumperRingMat;
    finial.parent = pinRoot;

    const cloth = BABYLON.MeshBuilder.CreatePlane('flagCloth', {
      width: 0.78,
      height: 0.46
    }, scene);
    cloth.position.set(0.41, 1.96, 0);
    cloth.material = mats.flagMat;
    cloth.parent = pinRoot;
    if (shadowGen) shadowGen.addShadowCaster(cloth);

    runtime.flagPin = {
      root: pinRoot,
      cloth,
      baseY: topY,
      cupX: cup.x,
      cupZ: cup.z
    };
  }

  // --- 4. STREFY TERENOWE I RURY TELEPORTÓW ---
  function buildZones(scene, runtime, mats, zonesList) {
    (zonesList || []).forEach((z, idx) => {
      const topY = z.y || 0;
      if (z.type === 'sand') {
        const pad = BABYLON.MeshBuilder.CreateBox('sandPad_' + idx, {
          width: z.w,
          height: 0.022,
          depth: z.d
        }, scene);
        pad.position.set(z.x, topY + 0.011, z.z);
        pad.material = mats.sandMat;
        applyWorldPlanarUV(pad, 0.55, z.x, topY, z.z);
        pad.receiveShadows = true;
        pad.isPickable = false;
        pad.parent = runtime.root;

        const borderThick = 0.07;
        const borders = [
          { x: z.x, z: z.z - z.d / 2, w: z.w + borderThick, d: borderThick },
          { x: z.x, z: z.z + z.d / 2, w: z.w + borderThick, d: borderThick },
          { x: z.x - z.w / 2, z: z.z, w: borderThick, d: z.d },
          { x: z.x + z.w / 2, z: z.z, w: borderThick, d: z.d }
        ];
        borders.forEach((b, bIdx) => {
          const rim = BABYLON.MeshBuilder.CreateBox(`sandRim_${idx}_${bIdx}`, {
            width: b.w,
            height: 0.032,
            depth: b.d
          }, scene);
          rim.position.set(b.x, topY + 0.014, b.z);
          rim.material = mats.sandRimMat;
          rim.isPickable = false;
          rim.parent = runtime.root;
        });
      } else if (z.type === 'ice') {
        const pad = BABYLON.MeshBuilder.CreateBox('icePad_' + idx, {
          width: z.w,
          height: 0.024,
          depth: z.d
        }, scene);
        pad.position.set(z.x, topY + 0.012, z.z);
        pad.material = mats.iceMat;
        applyWorldPlanarUV(pad, 0.35, z.x, topY, z.z);
        pad.receiveShadows = true;
        pad.isPickable = false;
        pad.parent = runtime.root;
      } else if (z.type === 'boost') {
        const pad = BABYLON.MeshBuilder.CreateGround('boostPad_' + idx, {
          width: z.w,
          height: z.d
        }, scene);
        pad.position.set(z.x, topY + 0.018, z.z);
        pad.rotation.y = Math.atan2(z.dirX || 0, z.dirZ || 1);
        pad.material = mats.boostMat;
        pad.isPickable = false;
        pad.parent = runtime.root;
      } else if (z.type === 'slope') {
        const pad = BABYLON.MeshBuilder.CreateGround('slopePad_' + idx, {
          width: z.w,
          height: z.d
        }, scene);
        pad.position.set(z.x, topY + 0.016, z.z);
        pad.rotation.y = Math.atan2(z.forceX || 0, z.forceZ || 0);
        pad.material = mats.slopeMat;
        pad.isPickable = false;
        pad.parent = runtime.root;
      }

      runtime.zones.push({
        ...z,
        y: topY,
        minX: z.x - z.w / 2,
        maxX: z.x + z.w / 2,
        minZ: z.z - z.d / 2,
        maxZ: z.z + z.d / 2
      });
    });
  }

  function buildPipes(scene, runtime, mats, pipesList, shadowGen) {
    (pipesList || []).forEach((p, idx) => {
      const col = BABYLON.Color3.FromHexString(p.color || '#38bdf8');
      const pipeMat = new BABYLON.StandardMaterial(`pipeMat_${idx}`, scene);
      pipeMat.diffuseColor = col;
      pipeMat.emissiveColor = col.scale(0.28);
      pipeMat.specularColor = new BABYLON.Color3(0.6, 0.65, 0.7);
      runtime.tempMaterials.push(pipeMat);

      const glowMat = new BABYLON.StandardMaterial(`pipeGlow_${idx}`, scene);
      glowMat.diffuseColor = BABYLON.Color3.Black();
      glowMat.emissiveColor = col.scale(0.95);
      runtime.tempMaterials.push(glowMat);

      const inRoot = new BABYLON.TransformNode(`pipeIn_${idx}`, scene);
      inRoot.position.set(p.inX, p.inY || 0, p.inZ);
      inRoot.parent = runtime.root;

      const inTube = BABYLON.MeshBuilder.CreateCylinder(`pipeInTube_${idx}`, {
        diameter: 0.92,
        height: 0.78,
        tessellation: 20
      }, scene);
      inTube.rotation.x = Math.PI / 2;
      inTube.position.y = 0.34;
      inTube.material = pipeMat;
      inTube.parent = inRoot;
      if (shadowGen) shadowGen.addShadowCaster(inTube);

      const inCore = BABYLON.MeshBuilder.CreateCylinder(`pipeInCore_${idx}`, {
        diameter: 0.72,
        height: 0.82,
        tessellation: 18
      }, scene);
      inCore.rotation.x = Math.PI / 2;
      inCore.position.y = 0.34;
      inCore.material = mats.cupDarkMat;
      inCore.parent = inRoot;

      const inRing = BABYLON.MeshBuilder.CreateTorus(`pipeInRing_${idx}`, {
        diameter: 0.96,
        thickness: 0.11,
        tessellation: 24
      }, scene);
      inRing.rotation.x = Math.PI / 2;
      inRing.position.set(0, 0.34, -0.39);
      inRing.material = glowMat;
      inRing.parent = inRoot;

      const inRingBack = inRing.clone(`pipeInRingBack_${idx}`);
      inRingBack.position.z = 0.39;
      inRingBack.parent = inRoot;

      const outYaw = Math.atan2(p.dirX || 0, p.dirZ || 1);
      const outRoot = new BABYLON.TransformNode(`pipeOut_${idx}`, scene);
      outRoot.position.set(p.outX, p.outY || 0, p.outZ);
      outRoot.rotation.y = outYaw;
      outRoot.parent = runtime.root;

      const outTube = BABYLON.MeshBuilder.CreateCylinder(`pipeOutTube_${idx}`, {
        diameterTop: 0.82,
        diameterBottom: 0.94,
        height: 0.72,
        tessellation: 20
      }, scene);
      outTube.rotation.x = Math.PI / 2;
      outTube.position.set(0, 0.32, -0.22);
      outTube.material = pipeMat;
      outTube.parent = outRoot;
      if (shadowGen) shadowGen.addShadowCaster(outTube);

      const outCore = BABYLON.MeshBuilder.CreateCylinder(`pipeOutCore_${idx}`, {
        diameter: 0.66,
        height: 0.75,
        tessellation: 18
      }, scene);
      outCore.rotation.x = Math.PI / 2;
      outCore.position.set(0, 0.32, -0.21);
      outCore.material = mats.cupDarkMat;
      outCore.parent = outRoot;

      const outRing = BABYLON.MeshBuilder.CreateTorus(`pipeOutRing_${idx}`, {
        diameter: 0.88,
        thickness: 0.1,
        tessellation: 24
      }, scene);
      outRing.rotation.x = Math.PI / 2;
      outRing.position.set(0, 0.32, 0.14);
      outRing.material = glowMat;
      outRing.parent = outRoot;

      const outArrow = BABYLON.MeshBuilder.CreateCylinder(`pipeOutArrow_${idx}`, {
        diameterTop: 0.02,
        diameterBottom: 0.46,
        height: 0.48,
        tessellation: 3
      }, scene);
      outArrow.rotation.x = Math.PI / 2;
      outArrow.scaling.set(1.1, 1.0, 0.18);
      outArrow.position.set(0, 0.03, 0.62);
      outArrow.material = glowMat;
      outArrow.isPickable = false;
      outArrow.parent = outRoot;

      runtime.animated.push({
        kind: 'pipeRing',
        rings: [inRing, inRingBack, outRing]
      });

      const dLen = Math.hypot(p.dirX || 0, p.dirZ || 1) || 1;
      runtime.pipes.push({
        inX: p.inX,
        inY: p.inY || 0,
        inZ: p.inZ,
        outX: p.outX,
        outY: p.outY || 0,
        outZ: p.outZ,
        dirX: (p.dirX || 0) / dLen,
        dirZ: (p.dirZ || 1) / dLen,
        exitSpeed: p.exitSpeed || 6.5
      });
    });
  }

  // --- 5. BUDOWA KOMPLETNEGO TORU ---
  function buildCourse(scene, mats, courseDef, shadowGen) {
    const runtime = {
      courseDef,
      root: new BABYLON.TransformNode('courseRoot_' + courseDef.id, scene),
      aggregates: [],
      animated: [],
      bumpers: [],
      zones: [],
      pipes: [],
      tempMaterials: [],
      flagPin: null,
      waterTex: mats.waterTex,
      boostTex: mats.boostTex,
      cup: courseDef.cup,
      dispose() {
        for (const agg of this.aggregates) {
          try { agg.dispose(); } catch (_) {}
        }
        this.aggregates.length = 0;
        for (const tm of this.tempMaterials) {
          try { tm.dispose(); } catch (_) {}
        }
        this.tempMaterials.length = 0;
        try { this.root.dispose(); } catch (_) {}
      }
    };

    const water = BABYLON.MeshBuilder.CreateGround('waterPlane', {
      width: 120,
      height: 120
    }, scene);
    water.position.y = WATER_Y;
    water.material = mats.waterMat;
    water.parent = runtime.root;

    const cup = courseDef.cup;
    const floors = courseDef.floors || [];

    floors.forEach((f, idx) => {
      const topY = f.y + f.h / 2;
      const hasCup =
        cup &&
        cup.x >= f.x - f.w / 2 &&
        cup.x <= f.x + f.w / 2 &&
        cup.z >= f.z - f.d / 2 &&
        cup.z <= f.z + f.d / 2 &&
        Math.abs(topY - cup.y) < 0.08;

      if (hasCup) {
        buildFloorWithCupCutout(scene, runtime, mats, f, cup, shadowGen);
      } else {
        const isNarrowBridge = topY > 0.15 && f.w <= 3.5;
        const slabMat = isNarrowBridge ? mats.woodMat : mats.turfMat;
        const res = addStaticBox(scene, runtime, 'floor_' + idx, f, slabMat, {
          restitution: 0.15,
          friction: 0.6
        }, shadowGen);

        if (!isNarrowBridge) {
          applyWorldPlanarUV(res.mesh, 0.42, f.x, f.y, f.z);
        }
        buildSlabSupport(scene, runtime, mats, f, idx, shadowGen);
      }
    });

    (courseDef.ramps || []).forEach((r, idx) => {
      const dz = r.z2 - r.z1;
      const dy = r.y2 - r.y1;
      const len = Math.hypot(dz, dy);
      if (len < 0.05) return;

      const thickness = 0.36;
      const forward = new BABYLON.Vector3(0, dy / len, dz / len);
      const signZ = dz >= 0 ? 1 : -1;
      const up = new BABYLON.Vector3(0, (dz / len) * signZ, (-dy / len) * signZ).normalize();
      const quat = BABYLON.Quaternion.FromLookDirectionLH(forward, up);

      const topMid = new BABYLON.Vector3(r.x, (r.y1 + r.y2) / 2, (r.z1 + r.z2) / 2);
      const center = topMid.subtract(up.scale(thickness / 2));

      const goingUp = r.y2 >= r.y1;
      const rampRes = addStaticBox(scene, runtime, 'ramp_' + idx, {
        x: center.x,
        y: center.y,
        z: center.z,
        w: r.w,
        h: thickness,
        d: len,
        quat,
        castShadow: true
      }, mats.rampMat, { restitution: 0.12, friction: 0.55 }, shadowGen);

      applyRampUV(rampRes.mesh, r.w, len, goingUp);

      if (r.sideWalls) {
        const railW = 0.32;
        const railH = 0.52;
        [-1, 1].forEach((side, sIdx) => {
          const sideOffset = side * (r.w / 2 + railW / 2);
          const railCenter = topMid
            .add(new BABYLON.Vector3(sideOffset, 0, 0))
            .add(up.scale(railH / 2 - 0.08));
          addStaticBox(scene, runtime, `rampRail_${idx}_${sIdx}`, {
            x: railCenter.x,
            y: railCenter.y,
            z: railCenter.z,
            w: railW,
            h: railH,
            d: len,
            quat: quat.clone(),
            castShadow: true
          }, mats.woodMat, { restitution: 0.68, friction: 0.2 }, shadowGen);
        });
      } else {
        [-1, 1].forEach((side, sIdx) => {
          const trimCenter = topMid
            .add(new BABYLON.Vector3(side * (r.w / 2 + 0.04), 0, 0))
            .subtract(up.scale(thickness / 2 - 0.015));
          const trim = BABYLON.MeshBuilder.CreateBox(`rampTrim_${idx}_${sIdx}`, {
            width: 0.1,
            height: thickness + 0.03,
            depth: len
          }, scene);
          trim.position.copyFrom(trimCenter);
          trim.rotationQuaternion = quat.clone();
          trim.material = mats.curbMat;
          trim.isPickable = false;
          trim.parent = runtime.root;
        });
      }

      const highZ = r.y2 >= r.y1 ? r.z2 : r.z1;
      const highY = Math.max(r.y1, r.y2);
      const touchesUpperFloor = floors.some(f =>
        Math.abs((f.y + f.h / 2) - highY) < 0.12 &&
        highZ >= f.z - f.d / 2 - 0.25 &&
        highZ <= f.z + f.d / 2 + 0.25
      );
      const touchesOtherRamp = (courseDef.ramps || []).some((other, oIdx) =>
        oIdx !== idx &&
        ((Math.abs(other.z1 - highZ) < 0.1 && Math.abs(other.y1 - highY) < 0.1) ||
         (Math.abs(other.z2 - highZ) < 0.1 && Math.abs(other.y2 - highY) < 0.1))
      );

      if (!touchesUpperFloor && !touchesOtherRamp && highY > 0.2) {
        const lipStrip = BABYLON.MeshBuilder.CreateBox(`jumpLip_${idx}`, {
          width: r.w + 0.04,
          height: 0.08,
          depth: 0.36
        }, scene);
        const lipPos = new BABYLON.Vector3(r.x, highY, highZ - signZ * 0.18).subtract(up.scale(0.03));
        lipStrip.position.copyFrom(lipPos);
        lipStrip.rotationQuaternion = quat.clone();
        lipStrip.material = mats.launchMat;
        lipStrip.isPickable = false;
        lipStrip.parent = runtime.root;

        const legH = highY - WATER_Y - 0.15;
        [-1, 1].forEach((side, lIdx) => {
          const leg = BABYLON.MeshBuilder.CreateCylinder(`jumpLeg_${idx}_${lIdx}`, {
            diameter: 0.3,
            height: legH,
            tessellation: 10
          }, scene);
          leg.position.set(r.x + side * (r.w / 2 - 0.25), WATER_Y + legH / 2, highZ - signZ * 0.22);
          leg.material = mats.darkWoodMat;
          leg.parent = runtime.root;
          if (shadowGen) shadowGen.addShadowCaster(leg);
        });
      }
    });

    (courseDef.walls || []).forEach((w, idx) => {
      addStaticBox(scene, runtime, 'wall_' + idx, {
        ...w,
        castShadow: true
      }, mats.woodMat, { restitution: 0.72, friction: 0.18 }, shadowGen);

      const skirtH = 0.43;
      const fascia = BABYLON.MeshBuilder.CreateBox('wallFascia_' + idx, {
        width: w.w,
        height: skirtH,
        depth: w.d
      }, scene);
      fascia.position.set(w.x, w.y - w.h / 2 - skirtH / 2 + 0.01, w.z);
      if (w.rotY) fascia.rotation.y = w.rotY;
      fascia.material = mats.darkWoodMat;
      fascia.isPickable = false;
      fascia.parent = runtime.root;
    });

    buildZones(scene, runtime, mats, courseDef.zones);
    buildPipes(scene, runtime, mats, courseDef.pipes, shadowGen);

    (courseDef.obstacles || []).forEach((obs, idx) => {
      if (obs.type === 'slider') {
        const mesh = BABYLON.MeshBuilder.CreateBox('slider_' + idx, {
          width: obs.w,
          height: obs.h,
          depth: obs.d
        }, scene);
        mesh.position.set(obs.x, obs.y, obs.z);
        mesh.rotationQuaternion = BABYLON.Quaternion.Identity();
        mesh.material = mats.hazardMat;
        mesh.parent = runtime.root;
        if (shadowGen) shadowGen.addShadowCaster(mesh);

        const agg = new BABYLON.PhysicsAggregate(
          mesh,
          BABYLON.PhysicsShapeType.BOX,
          { mass: 1, restitution: 0.78, friction: 0.2 },
          scene
        );
        agg.body.setMotionType(BABYLON.PhysicsMotionType.ANIMATED);
        agg.body.disablePreStep = false;
        runtime.aggregates.push(agg);

        runtime.animated.push({
          kind: 'slider',
          mesh,
          baseX: obs.x,
          y: obs.y,
          z: obs.z,
          rangeX: obs.rangeX ?? 2.0,
          speed: obs.speed ?? 1.8,
          phase: obs.phase ?? 0
        });
      } else if (obs.type === 'spinner') {
        const baseTopY = obs.y || 0;
        const rad = obs.radius || 1.25;
        const numBars = (obs.blades || 2) >= 4 ? 2 : 1;

        const hub = BABYLON.MeshBuilder.CreateCylinder(`spinHub_${idx}`, {
          diameter: 0.44,
          height: 0.54,
          tessellation: 16
        }, scene);
        hub.position.set(obs.x, baseTopY + 0.27, obs.z);
        hub.material = mats.darkSteelMat;
        hub.parent = runtime.root;
        if (shadowGen) shadowGen.addShadowCaster(hub);

        const cap = BABYLON.MeshBuilder.CreateSphere(`spinCap_${idx}`, { diameter: 0.36 }, scene);
        cap.position.set(obs.x, baseTopY + 0.56, obs.z);
        cap.material = mats.hazardMat;
        cap.parent = runtime.root;

        const bars = [];
        for (let b = 0; b < numBars; b++) {
          const bar = BABYLON.MeshBuilder.CreateBox(`spinner_${idx}_${b}`, {
            width: rad * 2,
            height: 0.34,
            depth: 0.24
          }, scene);
          bar.position.set(obs.x, baseTopY + 0.22, obs.z);
          bar.rotationQuaternion = BABYLON.Quaternion.Identity();
          bar.material = mats.spinnerArmMat;
          bar.parent = runtime.root;
          if (shadowGen) shadowGen.addShadowCaster(bar);

          const agg = new BABYLON.PhysicsAggregate(
            bar,
            BABYLON.PhysicsShapeType.BOX,
            { mass: 1, restitution: 0.82, friction: 0.15 },
            scene
          );
          agg.body.setMotionType(BABYLON.PhysicsMotionType.ANIMATED);
          agg.body.disablePreStep = false;
          runtime.aggregates.push(agg);
          bars.push(bar);
        }

        runtime.animated.push({
          kind: 'spinner',
          bars,
          speed: obs.speed ?? 1.8,
          phase: obs.phase ?? 0
        });
      } else if (obs.type === 'gate') {
        const baseTopY = obs.y || 0;
        const gw = obs.w || 2.1;
        const gh = obs.h || 0.65;
        const gd = obs.d || 0.45;
        const liftH = obs.liftH || 0.85;
        const postH = gh + liftH + 0.32;

        [-1, 1].forEach((side, pIdx) => {
          addStaticBox(scene, runtime, `gatePost_${idx}_${pIdx}`, {
            x: obs.x + side * (gw / 2 + 0.18),
            y: baseTopY + postH / 2,
            z: obs.z,
            w: 0.32,
            h: postH,
            d: gd + 0.16,
            castShadow: true
          }, mats.darkSteelMat, { restitution: 0.6, friction: 0.25 }, shadowGen);
        });

        const lintel = BABYLON.MeshBuilder.CreateBox(`gateLintel_${idx}`, {
          width: gw + 0.72,
          height: 0.22,
          depth: gd + 0.2
        }, scene);
        lintel.position.set(obs.x, baseTopY + postH + 0.11, obs.z);
        lintel.material = mats.darkSteelMat;
        lintel.parent = runtime.root;

        const door = BABYLON.MeshBuilder.CreateBox(`gate_${idx}`, {
          width: gw - 0.04,
          height: gh,
          depth: gd
        }, scene);
        door.position.set(obs.x, baseTopY + gh / 2, obs.z);
        door.rotationQuaternion = BABYLON.Quaternion.Identity();
        door.material = mats.hazardMat;
        door.parent = runtime.root;
        if (shadowGen) shadowGen.addShadowCaster(door);

        const agg = new BABYLON.PhysicsAggregate(
          door,
          BABYLON.PhysicsShapeType.BOX,
          { mass: 1, restitution: 0.72, friction: 0.2 },
          scene
        );
        agg.body.setMotionType(BABYLON.PhysicsMotionType.ANIMATED);
        agg.body.disablePreStep = false;
        runtime.aggregates.push(agg);

        runtime.animated.push({
          kind: 'gate',
          mesh: door,
          closedY: baseTopY + gh / 2,
          liftH,
          speed: obs.speed ?? 1.9,
          phase: obs.phase ?? 0
        });
      } else if (obs.type === 'windmill') {
        const bx = obs.x;
        const by = obs.y || 0;
        const bz = obs.z;

        [-0.74, 0.74].forEach((dx, pIdx) => {
          addStaticBox(scene, runtime, `wmPillar_${idx}_${pIdx}`, {
            x: bx + dx,
            y: by + 0.32,
            z: bz,
            w: 0.44,
            h: 0.64,
            d: 0.85,
            castShadow: true
          }, mats.stoneMat, { restitution: 0.65, friction: 0.25 }, shadowGen);
        });

        addStaticBox(scene, runtime, `wmTower_${idx}`, {
          x: bx,
          y: by + 1.48,
          z: bz,
          w: 1.82,
          h: 1.68,
          d: 0.9,
          castShadow: true
        }, mats.stoneMat, { restitution: 0.5, friction: 0.3 }, shadowGen);

        const roof = BABYLON.MeshBuilder.CreateCylinder(`wmRoof_${idx}`, {
          diameterTop: 0.08,
          diameterBottom: 2.25,
          height: 0.95,
          tessellation: 8
        }, scene);
        roof.position.set(bx, by + 2.78, bz);
        roof.material = mats.roofMat;
        roof.parent = runtime.root;
        if (shadowGen) shadowGen.addShadowCaster(roof);

        const pivotY = by + 1.48;
        const pivotZ = bz - 0.52;
        const hub = BABYLON.MeshBuilder.CreateCylinder(`wmHub_${idx}`, {
          diameter: 0.34,
          height: 0.28,
          tessellation: 14
        }, scene);
        hub.rotation.x = Math.PI / 2;
        hub.position.set(bx, pivotY, pivotZ);
        hub.material = mats.woodMat;
        hub.parent = runtime.root;

        const armLen = Math.min(1.26, (obs.bladeLen || 1.85) * 0.68);
        const armCenterOffset = 0.18 + armLen / 2;
        const blades = [];

        for (let b = 0; b < 4; b++) {
          const blade = BABYLON.MeshBuilder.CreateBox(`wmBlade_${idx}_${b}`, {
            width: 0.44,
            height: armLen,
            depth: 0.12
          }, scene);
          blade.position.set(bx, pivotY, pivotZ);
          blade.rotationQuaternion = BABYLON.Quaternion.Identity();
          blade.material = mats.hazardMat;
          blade.parent = runtime.root;
          if (shadowGen) shadowGen.addShadowCaster(blade);

          const agg = new BABYLON.PhysicsAggregate(
            blade,
            BABYLON.PhysicsShapeType.BOX,
            { mass: 1, restitution: 0.75, friction: 0.2 },
            scene
          );
          agg.body.setMotionType(BABYLON.PhysicsMotionType.ANIMATED);
          agg.body.disablePreStep = false;
          runtime.aggregates.push(agg);
          blades.push(blade);
        }

        runtime.animated.push({
          kind: 'windmill',
          blades,
          pivotX: bx,
          pivotY,
          pivotZ,
          armCenterOffset,
          speed: obs.speed ?? 1.45
        });
      } else if (obs.type === 'bumper') {
        const rad = obs.radius || 0.52;
        const h = 0.52;
        const cyl = BABYLON.MeshBuilder.CreateCylinder('bumper_' + idx, {
          diameter: rad * 2,
          height: h,
          tessellation: 24
        }, scene);
        cyl.position.set(obs.x, obs.y, obs.z);
        cyl.material = mats.bumperMat;
        cyl.parent = runtime.root;
        cyl.metadata = { isBumper: true, pulse: 0 };
        if (shadowGen) shadowGen.addShadowCaster(cyl);

        const capRing = BABYLON.MeshBuilder.CreateTorus('bumperCap_' + idx, {
          diameter: rad * 1.85,
          thickness: 0.09,
          tessellation: 24
        }, scene);
        capRing.position.y = h / 2 - 0.02;
        capRing.material = mats.bumperRingMat;
        capRing.parent = cyl;

        const agg = new BABYLON.PhysicsAggregate(
          cyl,
          BABYLON.PhysicsShapeType.CYLINDER,
          { mass: 0, restitution: 1.32, friction: 0.04 },
          scene
        );
        runtime.aggregates.push(agg);
        runtime.bumpers.push(cyl);
      }
    });

    return runtime;
  }

  function updateObstacles(runtime, timeSec, dt, ballPos) {
    if (!runtime) return;

    if (runtime.waterTex) {
      runtime.waterTex.uOffset = (timeSec * 0.035) % 1;
      runtime.waterTex.vOffset = (Math.sin(timeSec * 0.4) * 0.04) % 1;
    }

    if (runtime.boostTex) {
      runtime.boostTex.vOffset = (-timeSec * 1.35) % 1;
    }

    for (const item of runtime.animated) {
      if (item.kind === 'slider') {
        item.mesh.position.x = item.baseX + Math.sin(timeSec * item.speed + item.phase) * item.rangeX;
      } else if (item.kind === 'spinner') {
        const baseYaw = timeSec * item.speed + item.phase;
        for (let i = 0; i < item.bars.length; i++) {
          const yaw = baseYaw + (i * Math.PI) / 2;
          BABYLON.Quaternion.RotationAxisToRef(BABYLON.Axis.Y, yaw, item.bars[i].rotationQuaternion);
        }
      } else if (item.kind === 'gate') {
        const raw = Math.sin(timeSec * item.speed + item.phase);
        const factor = Math.max(0, Math.min(1, raw * 1.15 + 0.5));
        item.mesh.position.y = item.closedY + factor * item.liftH;
      } else if (item.kind === 'pipeRing') {
        const s = 1 + Math.sin(timeSec * 5.2) * 0.06;
        for (const r of item.rings) {
          r.scaling.set(s, s, 1);
        }
      } else if (item.kind === 'windmill') {
        const baseAngle = timeSec * item.speed;
        for (let i = 0; i < item.blades.length; i++) {
          const theta = baseAngle + (i * Math.PI) / 2;
          const blade = item.blades[i];
          blade.position.set(
            item.pivotX + Math.sin(theta) * item.armCenterOffset,
            item.pivotY - Math.cos(theta) * item.armCenterOffset,
            item.pivotZ
          );
          BABYLON.Quaternion.RotationAxisToRef(BABYLON.Axis.Z, theta, blade.rotationQuaternion);
        }
      }
    }

    for (const bmp of runtime.bumpers) {
      if (bmp.metadata && bmp.metadata.pulse > 0) {
        bmp.metadata.pulse = Math.max(0, bmp.metadata.pulse - dt * 5.5);
        const s = 1 + bmp.metadata.pulse * 0.24;
        bmp.scaling.set(s, 1, s);
      }
    }

    if (runtime.flagPin) {
      const fp = runtime.flagPin;
      fp.cloth.rotation.y = Math.sin(timeSec * 4.2) * 0.16;
      let targetLift = 0;
      if (ballPos) {
        const dist = Math.hypot(ballPos.x - fp.cupX, ballPos.z - fp.cupZ);
        if (dist < 1.85) {
          targetLift = Math.min(0.95, (1.85 - dist) * 0.75);
        }
      }
      fp.root.position.y += (fp.baseY + targetLift - fp.root.position.y) * Math.min(1, dt * 9);
    }
  }

  // --- 6. AVATAR GRACZA 3D v2 (2-BONE IK RAMION + WAHADŁO PUTTERA PRZEZ ŚRODEK PIŁKI) ---
  // Ustawia obiekt z osią +Y pomiędzy punktami pStart i pEnd w układzie rodzica
  function orientSegmentBetween(node, pStart, pEnd, baseSpan) {
    const dx = pEnd.x - pStart.x;
    const dy = pEnd.y - pStart.y;
    const dz = pEnd.z - pStart.z;
    const len = Math.hypot(dx, dy, dz);
    if (len < 0.0001) return;

    node.position.set(
      (pStart.x + pEnd.x) * 0.5,
      (pStart.y + pEnd.y) * 0.5,
      (pStart.z + pEnd.z) * 0.5
    );

    const inv = 1 / len;
    const dir = new BABYLON.Vector3(dx * inv, dy * inv, dz * inv);
    const axis = BABYLON.Vector3.Cross(BABYLON.Axis.Y, dir);
    const dot = Math.max(-1, Math.min(1, dir.y));

    if (!node.rotationQuaternion) {
      node.rotationQuaternion = BABYLON.Quaternion.Identity();
    }
    if (axis.lengthSquared() > 0.00001) {
      axis.normalize();
      BABYLON.Quaternion.RotationAxisToRef(axis, Math.acos(dot), node.rotationQuaternion);
    } else if (dot < 0) {
      BABYLON.Quaternion.RotationAxisToRef(BABYLON.Axis.X, Math.PI, node.rotationQuaternion);
    } else {
      node.rotationQuaternion.copyFromFloats(0, 0, 0, 1);
    }

    if (baseSpan && baseSpan > 0) {
      node.scaling.y = len / baseSpan;
    }
  }

  // Rozwiązuje pozycję 3D łokcia dla dwusegmentowego ramienia (Bark -> Łokieć -> Dłoń na kiju)
  function solveTwoBoneIK(shoulderPos, handPos, lenUpper, lenLower, bendHintVec) {
    const diff = handPos.subtract(shoulderPos);
    const rawDist = diff.length();
    if (rawDist < 0.001) {
      return shoulderPos.add(new BABYLON.Vector3(0, -lenUpper, 0));
    }

    const dir = diff.scale(1 / rawDist);
    const maxReach = lenUpper + lenLower - 0.004;
    const minReach = Math.abs(lenUpper - lenLower) + 0.02;
    const d = Math.max(minReach, Math.min(maxReach, rawDist));

    const a = (lenUpper * lenUpper - lenLower * lenLower + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, lenUpper * lenUpper - a * a));

    // Rzutowanie podpowiedzi kierunku zgięcia łokcia na płaszczyznę prostopadłą do linii Bark->Dłoń
    const proj = bendHintVec.subtract(dir.scale(BABYLON.Vector3.Dot(bendHintVec, dir)));
    let perp;
    if (proj.lengthSquared() > 0.0001) {
      perp = proj.normalize();
    } else {
      perp = BABYLON.Vector3.Cross(dir, BABYLON.Axis.Y).normalize();
    }

    return shoulderPos.add(dir.scale(a)).add(perp.scale(h));
  }

  // Mały błysk pierścienia w chwili kontaktu główki kija z piłką
  function spawnStrikeFlash(scene, worldPos) {
    if (!scene || !worldPos) return;
    const mat = new BABYLON.StandardMaterial('strikeFlashMat', scene);
    mat.emissiveColor = new BABYLON.Color3(0.95, 0.98, 1.0);
    mat.diffuseColor = BABYLON.Color3.Black();
    mat.alpha = 0.9;

    const ring = BABYLON.MeshBuilder.CreateTorus('strikeFlashRing', {
      diameter: 0.24,
      thickness: 0.035,
      tessellation: 24
    }, scene);
    ring.position.set(worldPos.x, worldPos.y + 0.06, worldPos.z);
    ring.material = mat;
    ring.isPickable = false;

    let t = 0;
    const obs = scene.onBeforeRenderObservable.add(() => {
      const dt = Math.min(0.05, scene.getEngine().getDeltaTime() / 1000);
      t += dt;
      const s = 1 + t * 8.5;
      ring.scaling.set(s, 1, s);
      mat.alpha = Math.max(0, 0.9 * (1 - t / 0.18));
      if (t >= 0.18) {
        scene.onBeforeRenderObservable.remove(obs);
        ring.dispose();
        mat.dispose();
      }
    });
  }

  function createGolferAvatar(scene, shadowGen) {
    const mkMat = (name, hex, spec = 0.15) => {
      const m = new BABYLON.StandardMaterial(name, scene);
      m.diffuseColor = BABYLON.Color3.FromHexString(hex);
      m.specularColor = new BABYLON.Color3(spec, spec, spec);
      return m;
    };

    const avatarMats = {
      skin: mkMat('avSkin', '#f2be9b', 0.12),
      shoeWhite: mkMat('avShoe', '#f8fafc', 0.24),
      shoeSole: mkMat('avSole', '#1e293b', 0.1),
      glove: mkMat('avGlove', '#ffffff', 0.22),
      eye: mkMat('avEye', '#0f172a', 0.35),
      // Mężczyzna (On)
      malePolo: mkMat('avMalePolo', '#0284c7', 0.16),
      malePants: mkMat('avMalePants', '#cfc0aa', 0.1),
      maleCap: mkMat('avMaleCap', '#0f172a', 0.22),
      maleHair: mkMat('avMaleHair', '#3f2312', 0.12),
      beltBuckle: mkMat('avBeltBuckle', '#fbbf24', 0.65),
      // Kobieta (Ona)
      femPolo: mkMat('avFemPolo', '#e11d48', 0.18),
      femSkirt: mkMat('avFemSkirt', '#f8fafc', 0.16),
      femHair: mkMat('avFemHair', '#7c3f12', 0.24),
      // Putter 3D
      clubGrip: mkMat('avClubGrip', '#111827', 0.22),
      clubShaft: mkMat('avClubShaft', '#e2e8f0', 0.92),
      clubHead: mkMat('avClubHead', '#334155', 0.78),
      clubFace: mkMat('avClubFace', '#cbd5e1', 0.88)
    };

    const humanMeshes = [];
    const maleMeshes = [];
    const femaleMeshes = [];
    const clubMeshes = [];

    const reg = (mesh, list, castShad = true) => {
      mesh.isPickable = false;
      list.push(mesh);
      if (shadowGen && castShad) shadowGen.addShadowCaster(mesh);
      return mesh;
    };

    // Węzeł główny stoi na murawie dokładnie pod środkiem piłki, oś +Z celuje prosto w stronę strzału
    const root = new BABYLON.TransformNode('golferRoot', scene);

    // Subtelny cień kontaktowy pod stopami postaci
    const groundShadowMat = new BABYLON.StandardMaterial('avGroundShadowMat', scene);
    groundShadowMat.diffuseColor = BABYLON.Color3.Black();
    groundShadowMat.specularColor = BABYLON.Color3.Black();
    groundShadowMat.alpha = 0.26;

    const stanceShadow = BABYLON.MeshBuilder.CreateDisc('avStanceShadow', {
      radius: 0.34,
      tessellation: 20
    }, scene);
    stanceShadow.rotation.x = Math.PI / 2;
    stanceShadow.scaling.set(0.85, 1.35, 1);
    stanceShadow.material = groundShadowMat;
    stanceShadow.isPickable = false;
    stanceShadow.parent = root;
    humanMeshes.push(stanceShadow);

    // --- A. ZAOKRĄGLONE BUTY SPORTOWE I PRZEGUBOWE NOGI (UDA + KOLANA + ŁYDKI) ---
    const shoes = [];
    const maleThighs = [];
    const maleCalves = [];
    const maleKnees = [];
    const femThighs = [];
    const femCalves = [];
    const femKnees = [];
    const femSocks = [];

    for (let i = 0; i < 2; i++) {
      const shoeNode = new BABYLON.TransformNode('avShoeNode_' + i, scene);
      shoeNode.parent = root;

      const sole = reg(BABYLON.MeshBuilder.CreateCapsule('avShoeSole_' + i, {
        radius: 0.058,
        height: 0.27,
        tessellation: 14
      }, scene), humanMeshes);
      sole.rotation.x = Math.PI / 2;
      sole.scaling.set(1.05, 1.0, 0.38);
      sole.position.set(0, 0.022, 0.03);
      sole.material = avatarMats.shoeSole;
      sole.parent = shoeNode;

      const upper = reg(BABYLON.MeshBuilder.CreateCapsule('avShoeUpper_' + i, {
        radius: 0.056,
        height: 0.25,
        tessellation: 14
      }, scene), humanMeshes);
      upper.rotation.x = Math.PI / 2;
      upper.scaling.set(1.0, 1.0, 0.72);
      upper.position.set(0, 0.052, 0.025);
      upper.material = avatarMats.shoeWhite;
      upper.parent = shoeNode;

      const maleStripe = reg(BABYLON.MeshBuilder.CreateBox('avShoeMStripe_' + i, {
        width: 0.116,
        height: 0.028,
        depth: 0.09
      }, scene), maleMeshes, false);
      maleStripe.position.set(0, 0.058, -0.02);
      maleStripe.material = avatarMats.malePolo;
      maleStripe.parent = shoeNode;

      const femStripe = reg(BABYLON.MeshBuilder.CreateBox('avShoeFStripe_' + i, {
        width: 0.116,
        height: 0.028,
        depth: 0.09
      }, scene), femaleMeshes, false);
      femStripe.position.set(0, 0.058, -0.02);
      femStripe.material = avatarMats.femPolo;
      femStripe.parent = shoeNode;

      const sock = reg(BABYLON.MeshBuilder.CreateCylinder('avFemSock_' + i, {
        diameterTop: 0.098,
        diameterBottom: 0.104,
        height: 0.09,
        tessellation: 12
      }, scene), femaleMeshes, false);
      sock.position.set(0, 0.10, -0.03);
      sock.material = avatarMats.shoeWhite;
      sock.parent = shoeNode;
      femSocks.push(sock);

      shoes.push(shoeNode);

      // Spodnie (On): udo + kolano + łydka
      const mThigh = reg(BABYLON.MeshBuilder.CreateCapsule('avMThigh_' + i, {
        radius: 0.078,
        height: 0.44,
        tessellation: 12
      }, scene), maleMeshes);
      mThigh.material = avatarMats.malePants;
      mThigh.parent = root;
      maleThighs.push(mThigh);

      const mCalf = reg(BABYLON.MeshBuilder.CreateCapsule('avMCalf_' + i, {
        radius: 0.066,
        height: 0.42,
        tessellation: 12
      }, scene), maleMeshes);
      mCalf.material = avatarMats.malePants;
      mCalf.parent = root;
      maleCalves.push(mCalf);

      const mKnee = reg(BABYLON.MeshBuilder.CreateSphere('avMKnee_' + i, {
        diameter: 0.142,
        segments: 10
      }, scene), maleMeshes);
      mKnee.material = avatarMats.malePants;
      mKnee.parent = root;
      maleKnees.push(mKnee);

      // Nogi (Ona): udo + kolano + łydka
      const fThigh = reg(BABYLON.MeshBuilder.CreateCapsule('avFThigh_' + i, {
        radius: 0.064,
        height: 0.40,
        tessellation: 12
      }, scene), femaleMeshes);
      fThigh.material = avatarMats.skin;
      fThigh.parent = root;
      femThighs.push(fThigh);

      const fCalf = reg(BABYLON.MeshBuilder.CreateCapsule('avFCalf_' + i, {
        radius: 0.052,
        height: 0.40,
        tessellation: 12
      }, scene), femaleMeshes);
      fCalf.material = avatarMats.skin;
      fCalf.parent = root;
      femCalves.push(fCalf);

      const fKnee = reg(BABYLON.MeshBuilder.CreateSphere('avFKnee_' + i, {
        diameter: 0.114,
        segments: 10
      }, scene), femaleMeshes);
      fKnee.material = avatarMats.skin;
      fKnee.parent = root;
      femKnees.push(fKnee);
    }

    // --- B. BIODRA / SPÓDNICZKA ORAZ PROFILOWANY TUŁÓW Z BARKAMI ---
    const pelvisNode = new BABYLON.TransformNode('avPelvisNode', scene);
    pelvisNode.rotationQuaternion = BABYLON.Quaternion.Identity();
    pelvisNode.parent = root;

    const malePelvis = reg(BABYLON.MeshBuilder.CreateSphere('avMalePelvis', {
      diameterX: 0.36,
      diameterY: 0.24,
      diameterZ: 0.25,
      segments: 14
    }, scene), maleMeshes);
    malePelvis.material = avatarMats.malePants;
    malePelvis.parent = pelvisNode;

    const belt = reg(BABYLON.MeshBuilder.CreateCylinder('avMaleBelt', {
      diameterTop: 0.355,
      diameterBottom: 0.36,
      height: 0.045,
      tessellation: 16
    }, scene), maleMeshes);
    belt.scaling.set(1.0, 1, 0.72);
    belt.position.y = 0.07;
    belt.material = avatarMats.shoeSole;
    belt.parent = pelvisNode;

    const buckle = reg(BABYLON.MeshBuilder.CreateBox('avBeltBuckleMesh', {
      width: 0.055,
      height: 0.05,
      depth: 0.03
    }, scene), maleMeshes, false);
    buckle.position.set(0, 0.07, 0.128);
    buckle.material = avatarMats.beltBuckle;
    buckle.parent = pelvisNode;

    const femSkirt = reg(BABYLON.MeshBuilder.CreateCylinder('avFemSkirt', {
      diameterTop: 0.30,
      diameterBottom: 0.48,
      height: 0.29,
      tessellation: 22
    }, scene), femaleMeshes);
    femSkirt.scaling.set(1.0, 1, 0.78);
    femSkirt.position.y = -0.04;
    femSkirt.material = avatarMats.femSkirt;
    femSkirt.parent = pelvisNode;

    const femSkirtTrim = reg(BABYLON.MeshBuilder.CreateTorus('avFemSkirtTrim', {
      diameter: 0.47,
      thickness: 0.022,
      tessellation: 22
    }, scene), femaleMeshes, false);
    femSkirtTrim.scaling.set(1.0, 1, 0.78);
    femSkirtTrim.position.y = -0.175;
    femSkirtTrim.material = avatarMats.femPolo;
    femSkirtTrim.parent = pelvisNode;

    // Kręgosłup (+Y wzdłuż pleców, +Z przód klatki piersiowej, ±X barki)
    const spineNode = new BABYLON.TransformNode('avSpineNode', scene);
    spineNode.rotationQuaternion = BABYLON.Quaternion.Identity();
    spineNode.parent = root;

    // Tułów męski (atletyczny kształt polo z zaokrągloną górą klatki i plisą guzików)
    const maleTorsoLow = reg(BABYLON.MeshBuilder.CreateCylinder('avMaleTorsoLow', {
      diameterTop: 0.41,
      diameterBottom: 0.34,
      height: 0.42,
      tessellation: 16
    }, scene), maleMeshes);
    maleTorsoLow.scaling.set(1.0, 1, 0.68);
    maleTorsoLow.position.y = 0.24;
    maleTorsoLow.material = avatarMats.malePolo;
    maleTorsoLow.parent = spineNode;

    const maleChestTop = reg(BABYLON.MeshBuilder.CreateSphere('avMaleChestTop', {
      diameterX: 0.43,
      diameterY: 0.22,
      diameterZ: 0.29,
      segments: 14
    }, scene), maleMeshes);
    maleChestTop.position.y = 0.43;
    maleChestTop.material = avatarMats.malePolo;
    maleChestTop.parent = spineNode;

    const maleCollar = reg(BABYLON.MeshBuilder.CreateTorus('avMaleCollar', {
      diameter: 0.17,
      thickness: 0.036,
      tessellation: 16
    }, scene), maleMeshes, false);
    maleCollar.position.set(0, 0.51, 0.01);
    maleCollar.material = avatarMats.shoeWhite;
    maleCollar.parent = spineNode;

    const malePlacket = reg(BABYLON.MeshBuilder.CreateBox('avMalePlacket', {
      width: 0.042,
      height: 0.14,
      depth: 0.02
    }, scene), maleMeshes, false);
    malePlacket.position.set(0, 0.43, 0.142);
    malePlacket.material = avatarMats.shoeWhite;
    malePlacket.parent = spineNode;

    // Tułów damski (taliowane sportowe polo)
    const femTorsoLow = reg(BABYLON.MeshBuilder.CreateCylinder('avFemTorsoLow', {
      diameterTop: 0.35,
      diameterBottom: 0.285,
      height: 0.40,
      tessellation: 16
    }, scene), femaleMeshes);
    femTorsoLow.scaling.set(1.0, 1, 0.68);
    femTorsoLow.position.y = 0.23;
    femTorsoLow.material = avatarMats.femPolo;
    femTorsoLow.parent = spineNode;

    const femChestTop = reg(BABYLON.MeshBuilder.CreateSphere('avFemChestTop', {
      diameterX: 0.36,
      diameterY: 0.21,
      diameterZ: 0.26,
      segments: 14
    }, scene), femaleMeshes);
    femChestTop.position.y = 0.41;
    femChestTop.material = avatarMats.femPolo;
    femChestTop.parent = spineNode;

    const femCollar = reg(BABYLON.MeshBuilder.CreateTorus('avFemCollar', {
      diameter: 0.155,
      thickness: 0.032,
      tessellation: 16
    }, scene), femaleMeshes, false);
    femCollar.position.set(0, 0.49, 0.01);
    femCollar.material = avatarMats.femSkirt;
    femCollar.parent = spineNode;

    const femPlacket = reg(BABYLON.MeshBuilder.CreateBox('avFemPlacket', {
      width: 0.036,
      height: 0.12,
      depth: 0.02
    }, scene), femaleMeshes, false);
    femPlacket.position.set(0, 0.41, 0.126);
    femPlacket.material = avatarMats.femSkirt;
    femPlacket.parent = spineNode;

    // Szyja łącząca tułów z głową
    const neck = reg(BABYLON.MeshBuilder.CreateCylinder('avNeck', {
      diameterTop: 0.105,
      diameterBottom: 0.12,
      height: 0.12,
      tessellation: 12
    }, scene), humanMeshes, false);
    neck.position.set(0, 0.54, 0.01);
    neck.material = avatarMats.skin;
    neck.parent = spineNode;

    // Markery barków w przestrzeni spineNode (do odczytu dokładnych pozycji 3D dla IK)
    const shoulderMarkerL = new BABYLON.TransformNode('avShoulderMarkerL', scene);
    shoulderMarkerL.parent = spineNode;
    const shoulderMarkerR = new BABYLON.TransformNode('avShoulderMarkerR', scene);
    shoulderMarkerR.parent = spineNode;

    // Zaokrąglone główki barków (rękawki na styku z tułowiem)
    const maleShoulderCaps = [-1, 1].map((side, i) => {
      const cap = reg(BABYLON.MeshBuilder.CreateSphere('avMShCap_' + i, {
        diameter: 0.138,
        segments: 10
      }, scene), maleMeshes);
      cap.position.set(side * 0.20, 0.44, 0);
      cap.material = avatarMats.malePolo;
      cap.parent = spineNode;
      return cap;
    });

    const femShoulderCaps = [-1, 1].map((side, i) => {
      const cap = reg(BABYLON.MeshBuilder.CreateSphere('avFShCap_' + i, {
        diameter: 0.118,
        segments: 10
      }, scene), femaleMeshes);
      cap.position.set(side * 0.172, 0.42, 0);
      cap.material = avatarMats.femPolo;
      cap.parent = spineNode;
      return cap;
    });

    // --- C. GŁOWA, TWARZ, CZAPKA / DASZEK I KUCYK ---
    const headNode = new BABYLON.TransformNode('avHeadNode', scene);
    headNode.position.set(0, 0.65, 0.02);
    headNode.parent = spineNode;

    const headSphere = reg(BABYLON.MeshBuilder.CreateSphere('avHead', {
      diameterX: 0.265,
      diameterY: 0.285,
      diameterZ: 0.275,
      segments: 16
    }, scene), humanMeshes);
    headSphere.material = avatarMats.skin;
    headSphere.parent = headNode;

    const nose = reg(BABYLON.MeshBuilder.CreateSphere('avNose', {
      diameter: 0.042,
      segments: 8
    }, scene), humanMeshes, false);
    nose.position.set(0, -0.01, 0.138);
    nose.material = avatarMats.skin;
    nose.parent = headNode;

    [-0.048, 0.048].forEach((ex, i) => {
      const eye = reg(BABYLON.MeshBuilder.CreateSphere('avEye_' + i, {
        diameter: 0.032,
        segments: 8
      }, scene), humanMeshes, false);
      eye.position.set(ex, 0.014, 0.128);
      eye.material = avatarMats.eye;
      eye.parent = headNode;
    });

    // Czapka i fryzura męska (włosy z tyłu i po bokach pod czapką)
    const maleHairCup = reg(BABYLON.MeshBuilder.CreateSphere('avMaleHairCup', {
      diameter: 0.282,
      slice: 0.62,
      segments: 14
    }, scene), maleMeshes);
    maleHairCup.rotation.x = -0.52;
    maleHairCup.position.set(0, 0.01, -0.008);
    maleHairCup.material = avatarMats.maleHair;
    maleHairCup.parent = headNode;

    const maleCapCrown = reg(BABYLON.MeshBuilder.CreateSphere('avMaleCap', {
      diameter: 0.292,
      slice: 0.52,
      segments: 14
    }, scene), maleMeshes);
    maleCapCrown.position.y = 0.024;
    maleCapCrown.rotation.x = -0.08;
    maleCapCrown.material = avatarMats.maleCap;
    maleCapCrown.parent = headNode;

    const maleBrim = reg(BABYLON.MeshBuilder.CreateCylinder('avMaleBrim', {
      diameter: 0.27,
      height: 0.02,
      tessellation: 16
    }, scene), maleMeshes);
    maleBrim.scaling.set(0.88, 1, 1.15);
    maleBrim.position.set(0, 0.038, 0.105);
    maleBrim.rotation.x = 0.16;
    maleBrim.material = avatarMats.maleCap;
    maleBrim.parent = headNode;

    // Fryzura damska, sportowy daszek i dwuczęściowy kucyk
    const femHairCrown = reg(BABYLON.MeshBuilder.CreateSphere('avFemHairCrown', {
      diameter: 0.294,
      slice: 0.68,
      segments: 16
    }, scene), femaleMeshes);
    femHairCrown.position.set(0, 0.014, -0.006);
    femHairCrown.rotation.x = -0.36;
    femHairCrown.material = avatarMats.femHair;
    femHairCrown.parent = headNode;

    const femVisorBand = reg(BABYLON.MeshBuilder.CreateTorus('avFemVisorBand', {
      diameter: 0.286,
      thickness: 0.036,
      tessellation: 20
    }, scene), femaleMeshes);
    femVisorBand.position.y = 0.042;
    femVisorBand.rotation.x = 0.06;
    femVisorBand.material = avatarMats.shoeWhite;
    femVisorBand.parent = headNode;

    const femVisorBrim = reg(BABYLON.MeshBuilder.CreateCylinder('avFemBrim', {
      diameter: 0.272,
      height: 0.018,
      tessellation: 16
    }, scene), femaleMeshes);
    femVisorBrim.scaling.set(0.9, 1, 1.18);
    femVisorBrim.position.set(0, 0.042, 0.112);
    femVisorBrim.rotation.x = 0.18;
    femVisorBrim.material = avatarMats.femPolo;
    femVisorBrim.parent = headNode;

    const ponytailPivot = new BABYLON.TransformNode('avPonytailPivot', scene);
    ponytailPivot.position.set(0, 0.035, -0.142);
    ponytailPivot.parent = headNode;

    const hairTie = reg(BABYLON.MeshBuilder.CreateSphere('avHairTie', {
      diameter: 0.055,
      segments: 8
    }, scene), femaleMeshes, false);
    hairTie.material = avatarMats.femPolo;
    hairTie.parent = ponytailPivot;

    const ponytailBody = reg(BABYLON.MeshBuilder.CreateCapsule('avPonytail', {
      radius: 0.042,
      height: 0.27,
      tessellation: 10
    }, scene), femaleMeshes);
    ponytailBody.position.set(0, -0.10, -0.055);
    ponytailBody.rotation.x = 0.45;
    ponytailBody.material = avatarMats.femHair;
    ponytailBody.parent = ponytailPivot;

    // --- D. RAMIONA 2-BONE IK (2 ODDZIELNE RĘCE: LEAD + TRAIL, ZERO KRZYŻOWANIA) ---
    const UPPER_ARM_LEN = 0.29;
    const FOREARM_LEN = 0.28;

    const makeIKArm = (tag) => {
      const upperNode = new BABYLON.TransformNode('avUpperArm_' + tag, scene);
      upperNode.parent = root;

      const skinUpper = reg(BABYLON.MeshBuilder.CreateCapsule('avUpperSkin_' + tag, {
        radius: 0.044,
        height: UPPER_ARM_LEN + 0.05,
        tessellation: 10
      }, scene), humanMeshes);
      skinUpper.material = avatarMats.skin;
      skinUpper.parent = upperNode;

      // Rękawek koszulki polo na górnej połowie ramienia (przy barku, czyli -Y dla wektora Bark->Łokieć? Uwaga: orientSegment ustawia +Y od pStart(Bark) do pEnd(Łokieć), więc bark jest na -Y!)
      const maleSleeve = reg(BABYLON.MeshBuilder.CreateCylinder('avMSleeve_' + tag, {
        diameterTop: 0.118,
        diameterBottom: 0.126,
        height: 0.14,
        tessellation: 12
      }, scene), maleMeshes);
      maleSleeve.position.y = -UPPER_ARM_LEN * 0.24;
      maleSleeve.material = avatarMats.malePolo;
      maleSleeve.parent = upperNode;

      const femSleeve = reg(BABYLON.MeshBuilder.CreateCylinder('avFSleeve_' + tag, {
        diameterTop: 0.102,
        diameterBottom: 0.11,
        height: 0.10,
        tessellation: 12
      }, scene), femaleMeshes);
      femSleeve.position.y = -UPPER_ARM_LEN * 0.29;
      femSleeve.material = avatarMats.femPolo;
      femSleeve.parent = upperNode;

      const elbowSphere = reg(BABYLON.MeshBuilder.CreateSphere('avElbow_' + tag, {
        diameter: 0.088,
        segments: 10
      }, scene), humanMeshes);
      elbowSphere.material = avatarMats.skin;
      elbowSphere.parent = root;

      const foreNode = new BABYLON.TransformNode('avForearm_' + tag, scene);
      foreNode.parent = root;

      const skinFore = reg(BABYLON.MeshBuilder.CreateCapsule('avForeSkin_' + tag, {
        radius: 0.039,
        height: FOREARM_LEN + 0.04,
        tessellation: 10
      }, scene), humanMeshes);
      skinFore.material = avatarMats.skin;
      skinFore.parent = foreNode;

      const handSphere = reg(BABYLON.MeshBuilder.CreateSphere('avHand_' + tag, {
        diameter: tag === 'lead' ? 0.104 : 0.098,
        segments: 10
      }, scene), humanMeshes);
      handSphere.material = tag === 'lead' ? avatarMats.glove : avatarMats.skin;
      handSphere.parent = root;

      return { upperNode, elbowSphere, foreNode, handSphere };
    };

    const leadArm = makeIKArm('lead');
    const trailArm = makeIKArm('trail');

    // --- E. TRÓJWYMIAROWY KIJ GOLFOWY (PUTTER Z GRIPEM, SZYJKĄ HOSEL I LINIĄ CELOWNICZĄ) ---
    const gripMesh = reg(BABYLON.MeshBuilder.CreateCapsule('avPutterGrip', {
      radius: 0.023,
      height: 0.27,
      tessellation: 12
    }, scene), clubMeshes);
    gripMesh.material = avatarMats.clubGrip;
    gripMesh.parent = root;

    const shaftMesh = reg(BABYLON.MeshBuilder.CreateCylinder('avPutterShaft', {
      diameterTop: 0.024,
      diameterBottom: 0.019,
      height: 0.72,
      tessellation: 12
    }, scene), clubMeshes);
    shaftMesh.material = avatarMats.clubShaft;
    shaftMesh.parent = root;

    const bladeRoot = new BABYLON.TransformNode('avPutterBladeRoot', scene);
    bladeRoot.rotationQuaternion = BABYLON.Quaternion.Identity();
    bladeRoot.parent = root;

    // Główna stalowa główka puttera (stopa płasko nad trawą, lico skierowane w +Z)
    const bladeBody = reg(BABYLON.MeshBuilder.CreateBox('avPutterBlade', {
      width: 0.25,
      height: 0.068,
      depth: 0.072
    }, scene), clubMeshes);
    bladeBody.material = avatarMats.clubHead;
    bladeBody.parent = bladeRoot;

    // Jasne frezowane lico uderzające w piłkę (+Z)
    const strikeFace = reg(BABYLON.MeshBuilder.CreateBox('avPutterStrikeFace', {
      width: 0.23,
      height: 0.056,
      depth: 0.008
    }, scene), clubMeshes, false);
    strikeFace.position.set(0, 0, 0.034);
    strikeFace.material = avatarMats.clubFace;
    strikeFace.parent = bladeRoot;

    // Tylny kołnierz typu half-mallet z białym paskiem celowniczym
    const rearFlange = reg(BABYLON.MeshBuilder.CreateCylinder('avPutterFlange', {
      diameter: 0.17,
      height: 0.032,
      tessellation: 18
    }, scene), clubMeshes);
    rearFlange.position.set(0, -0.016, -0.032);
    rearFlange.material = avatarMats.clubHead;
    rearFlange.parent = bladeRoot;

    const sightStripe = reg(BABYLON.MeshBuilder.CreateBox('avPutterSightStripe', {
      width: 0.024,
      height: 0.036,
      depth: 0.11
    }, scene), clubMeshes, false);
    sightStripe.position.set(0, 0.02, -0.022);
    sightStripe.material = avatarMats.shoeWhite;
    sightStripe.parent = bladeRoot;

    const hoselSocket = reg(BABYLON.MeshBuilder.CreateCylinder('avPutterHosel', {
      diameter: 0.03,
      height: 0.06,
      tessellation: 10
    }, scene), clubMeshes, false);
    hoselSocket.position.set(-0.085, 0.038, 0.005);
    hoselSocket.material = avatarMats.clubShaft;
    hoselSocket.parent = bladeRoot;

    const avatar = {
      scene,
      root,
      stanceShadow,
      shoes,
      maleThighs,
      maleCalves,
      maleKnees,
      femThighs,
      femCalves,
      femKnees,
      pelvisNode,
      spineNode,
      shoulderMarkerL,
      shoulderMarkerR,
      maleShoulderCaps,
      femShoulderCaps,
      headNode,
      ponytailPivot,
      leadArm,
      trailArm,
      gripMesh,
      shaftMesh,
      bladeRoot,
      hoselSocket,
      UPPER_ARM_LEN,
      FOREARM_LEN,
      mats: avatarMats,
      humanMeshes,
      maleMeshes,
      femaleMeshes,
      clubMeshes,
      mode: 'male',
      sideSign: 1,
      currentAlpha: 1,
      swingAnim: {
        active: false,
        timer: 0,
        startPower: 0,
        impactFired: false,
        onImpact: null
      },
      celebrateTimer: 0
    };

    setGolferMode(avatar, 'male');
    return avatar;
  }

  function setGolferMode(avatar, mode) {
    if (!avatar) return;
    avatar.mode = mode || 'male';
    const showHuman = avatar.mode !== 'club';
    const showMale = avatar.mode === 'male';
    const showFemale = avatar.mode === 'female';

    avatar.humanMeshes.forEach(m => m.setEnabled(showHuman));
    avatar.maleMeshes.forEach(m => m.setEnabled(showMale));
    avatar.femaleMeshes.forEach(m => m.setEnabled(showFemale));
    avatar.clubMeshes.forEach(m => m.setEnabled(true));
  }

  // Uruchamia zamach z opcjonalnym callbackiem onImpact wywoływanym dokładnie w chwili trafienia kija w piłkę
  function triggerGolferSwing(avatar, power01 = 0.5, onImpact = null) {
    if (!avatar) {
      if (typeof onImpact === 'function') onImpact();
      return;
    }
    avatar.swingAnim.active = true;
    avatar.swingAnim.timer = 0;
    avatar.swingAnim.startPower = Math.max(0.12, power01);
    avatar.swingAnim.impactFired = false;
    avatar.swingAnim.onImpact = typeof onImpact === 'function' ? onImpact : null;
  }

  function triggerGolferCelebrate(avatar) {
    if (!avatar) return;
    avatar.celebrateTimer = 1.1;
  }

  function chooseStanceSide(courseDef, ballPos, dirVec) {
    if (!courseDef || !courseDef.walls || !ballPos || !dirVec) return 1;
    const leftX = -dirVec.z;
    const leftZ = dirVec.x;
    const testX = ballPos.x + leftX * 0.72;
    const testZ = ballPos.z + leftZ * 0.72;

    for (const w of courseDef.walls) {
      if (w.rotY) continue;
      if (Math.abs(w.y - ballPos.y) > 0.65) continue;
      const halfW = w.w / 2 + 0.28;
      const halfD = w.d / 2 + 0.28;
      if (testX >= w.x - halfW && testX <= w.x + halfW && testZ >= w.z - halfD && testZ <= w.z + halfD) {
        return -1;
      }
    }
    return 1;
  }

  function applyAvatarAlpha(avatar, targetAlpha) {
    if (Math.abs(avatar.currentAlpha - targetAlpha) < 0.02) return;
    avatar.currentAlpha = targetAlpha;
    for (const m of Object.values(avatar.mats)) {
      m.alpha = targetAlpha;
    }
  }

  function updateGolferAvatar(avatar, opts) {
    if (!avatar || !opts || !opts.ballPos) return;
    const {
      ballPos,
      canShoot,
      isAiming,
      dirVec,
      power01,
      timeSec,
      dt,
      cameraPos,
      courseDef
    } = opts;

    if (avatar.celebrateTimer > 0) {
      avatar.celebrateTimer = Math.max(0, avatar.celebrateTimer - dt);
    }

    const swinging = avatar.swingAnim.active;
    const visible = canShoot || swinging || avatar.celebrateTimer > 0;
    avatar.root.setEnabled(visible);
    if (!visible) return;

    // Ustawienie układu odniesienia pod stojącą piłką (+Z = linia celowania, piłka ma środek w (0, 0.20, 0))
    if (canShoot && !swinging) {
      const groundY = ballPos.y - BALL_RADIUS;
      avatar.root.position.set(ballPos.x, groundY, ballPos.z);
      if (dirVec && (dirVec.x !== 0 || dirVec.z !== 0)) {
        avatar.root.rotation.y = Math.atan2(dirVec.x, dirVec.z);
        avatar.sideSign = chooseStanceSide(courseDef, ballPos, dirVec);
      }
    }

    const s = avatar.sideSign;

    // --- 1. WYLICZENIE KĄTA WAHADŁA GOLFOWEGO phi ---
    // phi < 0: odprowadzenie kija w tył (-Z, backswing)
    // phi = 0: lico kija 5 mm za piłką na x = 0 (address / kontakt)
    // phi > 0: przejście przez piłkę (+Z) i wykończenie uderzenia (follow-through)
    const IMPACT_TIME = 0.095;
    let phi = 0;
    let hopY = 0;
    let followLook = 0;

    if (swinging) {
      avatar.swingAnim.timer += dt;
      const t = avatar.swingAnim.timer;
      const p = avatar.swingAnim.startPower;
      const phiBack = -(0.24 + p * 0.78);
      const phiImpact = 0.035;
      const phiFinish = 0.40 + p * 0.50;

      if (t < IMPACT_TIME) {
        // Błyskawiczny downswing przyspieszający w sam środek piłki
        const k = t / IMPACT_TIME;
        phi = phiBack + (phiImpact - phiBack) * (k * k);
      } else {
        // DOKŁADNY MOMENT UDERZENIA KIJA W PIŁKĘ!
        if (!avatar.swingAnim.impactFired) {
          avatar.swingAnim.impactFired = true;
          spawnStrikeFlash(avatar.scene, avatar.root.position);
          if (avatar.swingAnim.onImpact) {
            const cb = avatar.swingAnim.onImpact;
            avatar.swingAnim.onImpact = null;
            cb();
          }
        }

        if (t < 0.30) {
          const k = (t - IMPACT_TIME) / (0.30 - IMPACT_TIME);
          const ease = 1 - Math.pow(1 - k, 3);
          phi = phiImpact + (phiFinish - phiImpact) * ease;
          followLook = ease * 0.52;
        } else if (t < 0.76) {
          phi = phiFinish;
          followLook = 0.52;
        } else {
          avatar.swingAnim.active = false;
          phi = 0;
        }
      }
    } else if (avatar.celebrateTimer > 0) {
      hopY = Math.abs(Math.sin(avatar.celebrateTimer * 9.5)) * 0.13;
      phi = 0.58;
      followLook = 0.55;
    } else if (isAiming && power01 > 0.01) {
      phi = -(0.14 + power01 * 0.86);
    } else {
      // Subtelny waggle przymiarkowy tuż za piłką
      phi = -0.025 + Math.sin(timeSec * 2.5) * 0.022;
    }

    // --- 2. KINEMATYKA PUTTERA 3D (Zawsze trafia w (0, 0.08..0.16, 0) w przestrzeni root!) ---
    // Punkt zawieszenia wahadła na wysokości mostka (-0.312*s, 1.04, -0.245)
    const hubX = -0.312 * s;
    const hubY = 1.04 + hopY;
    const hubZ = -0.245;

    // Oś kija w spoczynku (kąt lie ~13.8° od pionu, prosto od uchwytu do szyjki hosel)
    const uDownX = 0.2396 * s;
    const uDownY = -0.9709;
    const cosP = Math.cos(phi);
    const sinP = Math.sin(phi);

    // Wektor promieniowy wzdłuż szaftu podczas obrotu o kąt phi w nachylonej płaszczyźnie zamachu
    const radX = uDownX * cosP;
    const radY = uDownY * cosP;
    const radZ = sinP;

    const ptOnShaft = (r) => new BABYLON.Vector3(
      hubX + radX * r,
      hubY + radY * r,
      hubZ + radZ * r
    );

    const pGripTop = ptOnShaft(0.225);
    const pLeadHand = ptOnShaft(0.295);
    const pTrailHand = ptOnShaft(0.382);
    const pGripBot = ptOnShaft(0.455);
    const pHosel = ptOnShaft(0.968);

    // Środek główki puttera: odsunięty od szyjki hosel o +0.080*s na sam środek linii strzału (x = 0 przy phi = 0!)
    const headCenter = new BABYLON.Vector3(
      pHosel.x + 0.080 * s,
      pHosel.y - 0.024 * cosP,
      pHosel.z
    );

    avatar.bladeRoot.position.copyFrom(headCenter);
    avatar.hoselSocket.position.x = -0.080 * s;

    // Orientacja główki puttera: stopa płasko nad murawą w chwili kontaktu (phi = 0), lico prostopadłe do łuku
    const bladeFwd = new BABYLON.Vector3(0, -sinP * 0.88, cosP).normalize();
    const bladeUp = new BABYLON.Vector3(0, cosP, sinP * 0.88).normalize();
    BABYLON.Quaternion.FromLookDirectionLHToRef(bladeFwd, bladeUp, avatar.bladeRoot.rotationQuaternion);

    // Uchwyt (grip) oraz stalowy szaft połączone bezszwowo od gripTop do pHosel
    orientSegmentBetween(avatar.gripMesh, pGripTop, pGripBot, 0.27);
    orientSegmentBetween(avatar.shaftMesh, pGripBot, pHosel, 0.72);

    // W trybie 'Sam kij' postać jest ukryta — sam putter jest już idealnie spozycjonowany za piłką
    if (avatar.mode === 'club') {
      applyAvatarAlpha(avatar, 1.0);
      return;
    }

    // --- 3. POZYCJA STÓP, NÓG, BIODER I SKRĘTU TUŁOWIA ---
    const breathY = Math.sin(timeSec * 2.8) * 0.008 + hopY;
    const stanceX = -0.58 * s;

    avatar.stanceShadow.position.set(stanceX + 0.04 * s, 0.006, -0.14);

    // Stopy rozstawione na szerokość barków wzdłuż linii strzału: lead (+0.03), trail (-0.31)
    const footConfigs = [
      { z: 0.03, flare: -0.13 },
      { z: -0.31, flare: 0.13 }
    ];

    const hipCenter = new BABYLON.Vector3(-0.60 * s, 0.71 + breathY, -0.14);
    const hipTwist = phi * 0.16;

    for (let i = 0; i < 2; i++) {
      const fc = footConfigs[i];
      const shoe = avatar.shoes[i];
      shoe.position.set(stanceX, Math.max(0, hopY * 0.6), fc.z);
      shoe.rotation.y = s * (Math.PI / 2) + s * fc.flare;

      const anklePos = new BABYLON.Vector3(stanceX - 0.02 * s, 0.09 + hopY * 0.6, fc.z);
      // Lekko ugięte, atletyczne kolana wysunięte o 6 cm w stronę piłki
      const kneePos = new BABYLON.Vector3(stanceX + 0.06 * s, 0.40 + breathY * 0.5, fc.z * 0.94 - 0.01);
      const hipZOff = i === 0 ? 0.105 : -0.105;
      const hipJoint = new BABYLON.Vector3(
        hipCenter.x + Math.sin(hipTwist) * hipZOff * s,
        hipCenter.y - 0.02,
        hipCenter.z + Math.cos(hipTwist) * hipZOff
      );

      if (avatar.mode === 'male') {
        orientSegmentBetween(avatar.maleCalves[i], anklePos, kneePos, 0.42);
        orientSegmentBetween(avatar.maleThighs[i], kneePos, hipJoint, 0.44);
        avatar.maleKnees[i].position.copyFrom(kneePos);
      } else {
        orientSegmentBetween(avatar.femCalves[i], anklePos, kneePos, 0.40);
        orientSegmentBetween(avatar.femThighs[i], kneePos, hipJoint, 0.40);
        avatar.femKnees[i].position.copyFrom(kneePos);
      }
    }

    // Orientacja bioder i pochylonego kręgosłupa (~20° nad piłką) ze skrętem barków podczas zamachu
    const chestTwist = phi * 0.46;
    const pelvisFwd = new BABYLON.Vector3(
      Math.cos(hipTwist) * s,
      0,
      Math.sin(hipTwist)
    ).normalize();
    BABYLON.Quaternion.FromLookDirectionLHToRef(pelvisFwd, BABYLON.Axis.Y, avatar.pelvisNode.rotationQuaternion);
    avatar.pelvisNode.position.copyFrom(hipCenter);

    const neckTarget = new BABYLON.Vector3(-0.42 * s, 1.19 + breathY, -0.14);
    const spineUp = neckTarget.subtract(hipCenter).normalize();
    const rawChestFwd = new BABYLON.Vector3(
      Math.cos(chestTwist) * s,
      -0.32,
      Math.sin(chestTwist)
    );
    const chestFwd = rawChestFwd.subtract(spineUp.scale(BABYLON.Vector3.Dot(rawChestFwd, spineUp))).normalize();
    BABYLON.Quaternion.FromLookDirectionLHToRef(chestFwd, spineUp, avatar.spineNode.rotationQuaternion);
    avatar.spineNode.position.copyFrom(hipCenter);

    const shHalfW = avatar.mode === 'male' ? 0.20 : 0.172;
    const shY = avatar.mode === 'male' ? 0.44 : 0.42;
    avatar.shoulderMarkerL.position.set(-shHalfW, shY, 0);
    avatar.shoulderMarkerR.position.set(shHalfW, shY, 0);

    // Głowa pochylona wzrokiem na piłkę + płynny obrót podbródka w stronę dołka przy follow-through
    avatar.headNode.rotation.x = 0.30 - followLook * 0.22;
    avatar.headNode.rotation.y = -s * (followLook + chestTwist * 0.22);

    if (avatar.mode === 'female' && avatar.ponytailPivot) {
      avatar.ponytailPivot.rotation.z = s * (phi * 0.32) + Math.sin(timeSec * 3.6) * 0.04;
      avatar.ponytailPivot.rotation.x = 0.08 + Math.abs(phi) * 0.14;
    }

    // --- 4. ROZWIĄZANIE 2-BONE IK DLA OBU RAMION W PRZESTRZENI ROOT ---
    avatar.spineNode.computeWorldMatrix(true);
    avatar.shoulderMarkerL.computeWorldMatrix(true);
    avatar.shoulderMarkerR.computeWorldMatrix(true);

    const invRootMat = BABYLON.Matrix.Invert(avatar.root.computeWorldMatrix(true));
    const shPosA = BABYLON.Vector3.TransformCoordinates(avatar.shoulderMarkerL.getAbsolutePosition(), invRootMat);
    const shPosB = BABYLON.Vector3.TransformCoordinates(avatar.shoulderMarkerR.getAbsolutePosition(), invRootMat);

    // Bark bliższy strony celu (+Z) to zawsze Bark Prowadzący (Lead -> górna rękawiczka), dalszy (-Z) to Trail!
    // Dzięki temu ramiona NIGDY nie mogą się skrzyżować niezależnie od strony ustawienia (s = +1 lub -1).
    const leadShoulder = shPosA.z >= shPosB.z ? shPosA : shPosB;
    const trailShoulder = shPosA.z >= shPosB.z ? shPosB : shPosA;

    const leadBendHint = new BABYLON.Vector3(-0.35 * s, -0.48, 0.82);
    const trailBendHint = new BABYLON.Vector3(-0.48 * s, -0.58, -0.72);

    const leadElbow = solveTwoBoneIK(leadShoulder, pLeadHand, avatar.UPPER_ARM_LEN, avatar.FOREARM_LEN, leadBendHint);
    const trailElbow = solveTwoBoneIK(trailShoulder, pTrailHand, avatar.UPPER_ARM_LEN, avatar.FOREARM_LEN, trailBendHint);

    orientSegmentBetween(avatar.leadArm.upperNode, leadShoulder, leadElbow, avatar.UPPER_ARM_LEN);
    avatar.leadArm.elbowSphere.position.copyFrom(leadElbow);
    orientSegmentBetween(avatar.leadArm.foreNode, leadElbow, pLeadHand, avatar.FOREARM_LEN);
    avatar.leadArm.handSphere.position.copyFrom(pLeadHand);

    orientSegmentBetween(avatar.trailArm.upperNode, trailShoulder, trailElbow, avatar.UPPER_ARM_LEN);
    avatar.trailArm.elbowSphere.position.copyFrom(trailElbow);
    orientSegmentBetween(avatar.trailArm.foreNode, trailElbow, pTrailHand, avatar.FOREARM_LEN);
    avatar.trailArm.handSphere.position.copyFrom(pTrailHand);

    // --- 5. PÓŁPRZEZROCZYSTOŚĆ GDY KAMERA PATRZY PROSTO PRZEZ PLECY GOLFISTY ---
    let desiredAlpha = 1.0;
    if (cameraPos) {
      const anchorWorld = avatar.root.position;
      const golferWorld = avatar.pelvisNode.getAbsolutePosition();
      const dCamGolfer = BABYLON.Vector3.Distance(cameraPos, golferWorld);
      const dCamAnchor = BABYLON.Vector3.Distance(cameraPos, anchorWorld);
      if (dCamGolfer < dCamAnchor + 0.3) {
        const toBall = anchorWorld.subtract(cameraPos).normalize();
        const toGolfer = golferWorld.subtract(cameraPos).normalize();
        if (BABYLON.Vector3.Dot(toBall, toGolfer) > 0.94 || dCamGolfer < 2.2) {
          desiredAlpha = 0.32;
        }
      }
    }
    applyAvatarAlpha(avatar, desiredAlpha);
  }

  // --- 7. PIŁKA GOLFOWA, CELOWNIK SLINGSHOT 3D I KONFETTI ---
  function createBall(scene, mats, startPos, shadowGen) {
    const mesh = BABYLON.MeshBuilder.CreateSphere('golfBall', {
      diameter: BALL_RADIUS * 2,
      segments: 20
    }, scene);
    mesh.position.set(startPos.x, startPos.y, startPos.z);
    mesh.rotationQuaternion = BABYLON.Quaternion.Identity();
    mesh.material = mats.ballMat;
    if (shadowGen) shadowGen.addShadowCaster(mesh);

    const agg = new BABYLON.PhysicsAggregate(
      mesh,
      BABYLON.PhysicsShapeType.SPHERE,
      {
        mass: 1,
        restitution: 0.42,
        friction: 0.42
      },
      scene
    );
    agg.body.setLinearDamping(0.68);
    agg.body.setAngularDamping(0.74);
    agg.body.setCollisionCallbackEnabled(true);

    return { mesh, agg, radius: BALL_RADIUS };
  }

  function createAimingRig(scene) {
    const root = new BABYLON.TransformNode('aimRigRoot', scene);

    const ringMat = new BABYLON.StandardMaterial('aimRingMat', scene);
    ringMat.emissiveColor = new BABYLON.Color3(0.22, 0.74, 0.97);
    ringMat.diffuseColor = BABYLON.Color3.Black();
    ringMat.alpha = 0.85;

    const readyRing = BABYLON.MeshBuilder.CreateTorus('readyRing', {
      diameter: 0.66,
      thickness: 0.04,
      tessellation: 32
    }, scene);
    readyRing.material = ringMat;
    readyRing.isPickable = false;
    readyRing.parent = root;

    const arrowMat = new BABYLON.StandardMaterial('aimArrowMat', scene);
    arrowMat.emissiveColor = new BABYLON.Color3(0.13, 0.77, 0.37);
    arrowMat.diffuseColor = BABYLON.Color3.Black();

    const dots = [];
    for (let i = 0; i < 8; i++) {
      const dot = BABYLON.MeshBuilder.CreateSphere('aimDot_' + i, {
        diameter: i === 7 ? 0.16 : 0.11,
        segments: 8
      }, scene);
      dot.material = arrowMat;
      dot.isPickable = false;
      dot.setEnabled(false);
      dots.push(dot);
    }

    const head = BABYLON.MeshBuilder.CreateCylinder('aimHead', {
      diameterTop: 0,
      diameterBottom: 0.32,
      height: 0.38,
      tessellation: 12
    }, scene);
    head.material = arrowMat;
    head.isPickable = false;
    head.setEnabled(false);

    return { root, readyRing, ringMat, arrowMat, dots, head };
  }

  function updateAimingRig(rig, ballPos, canShoot, isAiming, dirVec, power01, timeSec) {
    if (!rig || !ballPos) return;
    rig.root.position.set(ballPos.x, ballPos.y - BALL_RADIUS + 0.025, ballPos.z);

    if (canShoot) {
      rig.readyRing.setEnabled(true);
      const s = 1 + Math.sin(timeSec * 4.5) * 0.08;
      rig.readyRing.scaling.set(s, 1, s);
    } else {
      rig.readyRing.setEnabled(false);
    }

    if (!isAiming || power01 <= 0.02 || !dirVec) {
      rig.dots.forEach(d => d.setEnabled(false));
      rig.head.setEnabled(false);
      return;
    }

    const r = Math.min(1, power01 * 1.8);
    const g = Math.min(1, (1 - power01) * 1.7 + 0.15);
    rig.arrowMat.emissiveColor.set(r, g, 0.14);

    const maxLen = 0.7 + power01 * 3.8;
    const count = rig.dots.length;
    for (let i = 0; i < count; i++) {
      const t = (i + 1) / (count + 1);
      const dist = 0.28 + maxLen * t;
      const d = rig.dots[i];
      d.position.set(
        ballPos.x + dirVec.x * dist,
        ballPos.y - 0.04,
        ballPos.z + dirVec.z * dist
      );
      d.setEnabled(true);
    }

    const headDist = 0.34 + maxLen;
    rig.head.position.set(
      ballPos.x + dirVec.x * headDist,
      ballPos.y - 0.04,
      ballPos.z + dirVec.z * headDist
    );
    const yaw = Math.atan2(dirVec.x, dirVec.z);
    rig.head.rotation.set(Math.PI / 2, yaw, 0);
    rig.head.setEnabled(true);
  }

  function spawnCupCelebration(scene, pos) {
    const colors = [
      new BABYLON.Color3(0.22, 0.74, 0.97),
      new BABYLON.Color3(0.98, 0.75, 0.14),
      new BABYLON.Color3(0.13, 0.77, 0.37),
      new BABYLON.Color3(0.96, 0.25, 0.37)
    ];
    const pieces = [];
    for (let i = 0; i < 22; i++) {
      const m = new BABYLON.StandardMaterial('confMat_' + i, scene);
      m.emissiveColor = colors[i % colors.length];
      m.diffuseColor = BABYLON.Color3.Black();
      m.backFaceCulling = false;

      const p = BABYLON.MeshBuilder.CreatePlane('conf_' + i, { size: 0.14 }, scene);
      p.material = m;
      p.position.set(pos.x, pos.y + 0.15, pos.z);
      const ang = (i / 22) * Math.PI * 2 + Math.random() * 0.3;
      const spd = 1.4 + Math.random() * 2.2;
      pieces.push({
        mesh: p,
        mat: m,
        vx: Math.cos(ang) * spd,
        vy: 3.2 + Math.random() * 2.6,
        vz: Math.sin(ang) * spd,
        rx: (Math.random() - 0.5) * 10,
        ry: (Math.random() - 0.5) * 10
      });
    }

    let life = 0;
    const obs = scene.onBeforeRenderObservable.add(() => {
      const dt = Math.min(0.05, scene.getEngine().getDeltaTime() / 1000);
      life += dt;
      for (const c of pieces) {
        c.vy -= 8.5 * dt;
        c.mesh.position.x += c.vx * dt;
        c.mesh.position.y += c.vy * dt;
        c.mesh.position.z += c.vz * dt;
        c.mesh.rotation.x += c.rx * dt;
        c.mesh.rotation.y += c.ry * dt;
      }
      if (life > 1.25) {
        scene.onBeforeRenderObservable.remove(obs);
        for (const c of pieces) {
          c.mesh.dispose();
          c.mat.dispose();
        }
      }
    });
  }

  return {
    BALL_RADIUS,
    createMaterials,
    applyTheme,
    buildCourse,
    updateObstacles,
    createGolferAvatar,
    setGolferMode,
    triggerGolferSwing,
    triggerGolferCelebrate,
    updateGolferAvatar,
    createBall,
    createAimingRig,
    updateAimingRig,
    spawnCupCelebration
  };
})();
