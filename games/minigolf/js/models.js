// Fabryka proceduralnych tekstur, brył 3D z fizyką Havok oraz dźwięków WebAudio dla Mini-Golf 3D (v2)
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

  // --- 1. NIEZAWODNY GENERATOR TEKSTUR Z CANVAS DATA-URI (ZERO BŁĘDÓW CLONE) ---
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

  // Jednolite mapowanie UV murawy w przestrzeni świata — szachownica trawy styka się bez szwów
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

  // Mapowanie UV na pochyłych podjazdach — wyśrodkowuje strzałki ▲ wzdłuż kierunku jazdy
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
    // 1. Soczysta zielona murawa w szachownicę
    const turfTex = canvasToTexture(scene, 'turfTex', 256, 256, (ctx) => {
      ctx.fillStyle = '#1f8a4c';
      ctx.fillRect(0, 0, 256, 256);
      ctx.fillStyle = '#279e59';
      ctx.fillRect(0, 0, 128, 128);
      ctx.fillRect(128, 128, 128, 128);

      // Subtelne linie koszenia
      ctx.fillStyle = 'rgba(255,255,255,0.04)';
      for (let x = 0; x < 256; x += 16) {
        ctx.fillRect(x, 0, 6, 256);
      }

      for (let i = 0; i < 2600; i++) {
        const x = Math.random() * 256;
        const y = Math.random() * 256;
        ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
        ctx.fillRect(x, y, 2, 2);
      }
    });

    const turfMat = new BABYLON.StandardMaterial('turfMat', scene);
    turfMat.diffuseTexture = turfTex;
    turfMat.specularColor = new BABYLON.Color3(0.05, 0.08, 0.05);

    // 2. Tekstura podjazdów i skoczni ze strzałkami ▲ pokazującymi wzniesienie
    const rampTex = canvasToTexture(scene, 'rampTex', 256, 256, (ctx) => {
      ctx.fillStyle = '#166d3b';
      ctx.fillRect(0, 0, 256, 256);

      // Boczne pasy prowadzące
      ctx.fillStyle = '#eab308';
      ctx.fillRect(0, 0, 16, 256);
      ctx.fillRect(240, 0, 16, 256);

      // Wyraźny jasny szewron (strzałka w górę stoku)
      ctx.strokeStyle = 'rgba(190, 242, 100, 0.82)';
      ctx.lineWidth = 20;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      // Uwaga: na płaszczyźnie UV v rośnie w górę stoku (oś Y canvasu jest odwrócona przez invertY=true)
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

    // 3. Deski drewniane na mostki i bandy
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

    // 4. Żółto-czarny próg skoczni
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

    // 5. Teksturowana tafla wody z falami (daje od razu głębię i widoczność przerw)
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

    const curbMat = new BABYLON.StandardMaterial('curbMat', scene);
    curbMat.diffuseColor = new BABYLON.Color3(0.91, 0.93, 0.96);
    curbMat.emissiveColor = new BABYLON.Color3(0.08, 0.09, 0.1);

    const roofMat = new BABYLON.StandardMaterial('roofMat', scene);
    roofMat.diffuseColor = new BABYLON.Color3(0.78, 0.2, 0.18);
    roofMat.specularColor = new BABYLON.Color3(0.15, 0.1, 0.1);

    const hazardMat = new BABYLON.StandardMaterial('hazardMat', scene);
    hazardMat.diffuseColor = new BABYLON.Color3(0.94, 0.58, 0.12);
    hazardMat.emissiveColor = new BABYLON.Color3(0.18, 0.08, 0.0);

    const bumperMat = new BABYLON.StandardMaterial('bumperMat', scene);
    bumperMat.diffuseColor = new BABYLON.Color3(0.95, 0.24, 0.42);
    bumperMat.emissiveColor = new BABYLON.Color3(0.32, 0.05, 0.14);
    bumperMat.specularColor = new BABYLON.Color3(0.6, 0.6, 0.6);

    const bumperRingMat = new BABYLON.StandardMaterial('bumperRingMat', scene);
    bumperRingMat.diffuseColor = new BABYLON.Color3(1, 0.88, 0.25);
    bumperRingMat.emissiveColor = new BABYLON.Color3(0.42, 0.32, 0.05);

    const cupDarkMat = new BABYLON.StandardMaterial('cupDarkMat', scene);
    cupDarkMat.diffuseColor = new BABYLON.Color3(0.06, 0.08, 0.11);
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
      woodMat,
      darkWoodMat,
      launchMat,
      waterTex,
      waterMat,
      earthMat,
      shoreMat,
      stoneMat,
      curbMat,
      roofMat,
      hazardMat,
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

  // Buduje solidny fundament pod płytą podłogi (ziemny cokół z brzegiem, pale mostku albo kamienny bastion)
  function buildSlabSupport(scene, runtime, mats, f, idx, shadowGen) {
    const topY = f.y + f.h / 2;
    const botY = f.y - f.h / 2;

    if (topY > 0.15 && f.w <= 3.5) {
      // Wąska podwyższona kładka mostku (np. Dołek 4): drewniane pale wbite w wodę + jasne krawężniki boczne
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

      // Krawężniki obrysowe kładki (wizualne — pokazują dokładnie szerokość mostku)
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

    // Poszerzamy cokół o +0.84, aby podpierał również zewnętrzne drewniane bandy (brak wiszącej ramki!)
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

    // Kamienno-piaskowa opaska linii brzegowej na styku z wodą
    const shore = BABYLON.MeshBuilder.CreateBox(`shoreline_${idx}`, {
      width: baseW + 0.24,
      height: 0.1,
      depth: baseD + 0.24
    }, scene);
    shore.position.set(f.x, WATER_Y + 0.03, f.z);
    shore.material = mats.shoreMat;
    shore.parent = runtime.root;
  }

  // --- 3. PRAWDZIWY WPUSZCZONY DOŁEK 3D (CSG + UKRYTE KOLIDERY HAVOK) ---
  function buildFloorWithCupCutout(scene, runtime, mats, f, cup, shadowGen) {
    const minX = f.x - f.w / 2;
    const maxX = f.x + f.w / 2;
    const minZ = f.z - f.d / 2;
    const maxZ = f.z + f.d / 2;
    const topY = f.y + f.h / 2;
    const r = cup.radius || 0.44;

    // A. Gładka wizualna płyta murawy z wyciętym okrągłym otworem CSG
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

    // B. Niewidoczne kolidery fizyczne Havok wokół otworu (szybkie i niezawodne bryły BOX)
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

    // Fundament całej wyspy pod płytą z dołkiem
    buildSlabSupport(scene, runtime, mats, f, 'cup', shadowGen);

    // C. Fizyczna studzienka dołka (100% ukryta: invisible = true, mieści się wewnątrz grubości płyty 0.50m)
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

    // D. Wizualne wnętrze kubka golfowego (wszystko poniżej poziomu trawy topY!)
    // Górna jasna tulejka golfowa wpuszczona lekko poniżej krawędzi darni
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

    // Głębsza ciemna część kubka + dno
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

    // Subtelny, zlicowany z trawą kołnierz otworu (y <= topY, zero wystawania!)
    const flushRim = BABYLON.MeshBuilder.CreateTorus('cupFlushRim', {
      diameter: r * 1.985,
      thickness: 0.018,
      tessellation: 32
    }, scene);
    flushRim.position.set(cup.x, topY - 0.003, cup.z);
    flushRim.material = mats.cupSleeveMat;
    flushRim.parent = runtime.root;

    // E. Chorągiewka osadzona na dnie kubka
    const pinRoot = new BABYLON.TransformNode('flagPinRoot', scene);
    pinRoot.position.set(cup.x, topY, cup.z);
    pinRoot.parent = runtime.root;

    const pole = BABYLON.MeshBuilder.CreateCylinder('flagPole', {
      diameter: 0.052,
      height: 2.55,
      tessellation: 10
    }, scene);
    pole.position.y = 0.96; // dół tyczki sięga do topY - 0.315 (na samo dno kubka)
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

  // --- 4. BUDOWA KOMPLETNEGO TORU ---
  function buildCourse(scene, mats, courseDef, shadowGen) {
    const runtime = {
      root: new BABYLON.TransformNode('courseRoot_' + courseDef.id, scene),
      aggregates: [],
      animated: [],
      bumpers: [],
      flagPin: null,
      waterTex: mats.waterTex,
      cup: courseDef.cup,
      dispose() {
        for (const agg of this.aggregates) {
          try { agg.dispose(); } catch (_) {}
        }
        this.aggregates.length = 0;
        try { this.root.dispose(); } catch (_) {}
      }
    };

    // Teksturowana tafla wody
    const water = BABYLON.MeshBuilder.CreateGround('waterPlane', {
      width: 110,
      height: 110
    }, scene);
    water.position.y = WATER_Y;
    water.material = mats.waterMat;
    water.parent = runtime.root;

    const cup = courseDef.cup;
    const floors = courseDef.floors || [];

    // 1. Płyty murawy / kładki mostków + solidne cokoły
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

    // 2. Czytelne podjazdy i skocznie (strzałki nachylenia + krawężniki + podpory skoczni)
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
        // Niskie jasne krawężniki obrysowe (nie blokują spadnięcia piłki z wąskiego podjazdu, ale rysują wyraźną bryłę 3D)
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

      // Sprawdź, czy górny koniec rampy wisi nad wodą (skocznia, np. Dołek 6)
      const highZ = r.y2 >= r.y1 ? r.z2 : r.z1;
      const highY = Math.max(r.y1, r.y2);
      const touchesUpperFloor = floors.some(f =>
        Math.abs((f.y + f.h / 2) - highY) < 0.12 &&
        highZ >= f.z - f.d / 2 - 0.25 &&
        highZ <= f.z + f.d / 2 + 0.25
      );

      if (!touchesUpperFloor && highY > 0.2) {
        // Żółto-czarna belka progu skoczni + pionowe drewniane podpory aż do wody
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

    // 3. Drewniane bandy ze zlicowanym cokołem dolnym (zero szpary między ramką a podłożem!)
    (courseDef.walls || []).forEach((w, idx) => {
      addStaticBox(scene, runtime, 'wall_' + idx, {
        ...w,
        castShadow: true
      }, mats.woodMat, { restitution: 0.72, friction: 0.18 }, shadowGen);

      // Dolna listwa maskująca, która łączy spód bandy ze spodem płyty murawy i cokołem wyspy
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

    // 4. Przeszkody specjalne (slider, windmill, bumper)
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

    // Delikatny ruch fal na wodzie
    if (runtime.waterTex) {
      runtime.waterTex.uOffset = (timeSec * 0.035) % 1;
      runtime.waterTex.vOffset = (Math.sin(timeSec * 0.4) * 0.04) % 1;
    }

    for (const item of runtime.animated) {
      if (item.kind === 'slider') {
        item.mesh.position.x = item.baseX + Math.sin(timeSec * item.speed + item.phase) * item.rangeX;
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

  // --- 5. PIŁKA GOLFOWA + CELOWNIK SLINGSHOT 3D ---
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
    createBall,
    createAimingRig,
    updateAimingRig,
    spawnCupCelebration
  };
})();
