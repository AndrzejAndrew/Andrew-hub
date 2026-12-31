// Fabryka proceduralnych tekstur, brył 3D z fizyką Havok oraz dźwięków WebAudio dla Mini-Golf 3D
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
    // Grzechot wpadnięcia do kubka + krótki akord zwycięstwa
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

  // --- 1. PROCEDURALNE TEKSTURY I MATERIAŁY ---
  function makeTurfTexture(scene) {
    const tex = new BABYLON.DynamicTexture('turfTex', { width: 256, height: 256 }, scene, true);
    const ctx = tex.getContext();

    // Szachownica strzyżonej murawy
    ctx.fillStyle = '#1f7a44';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#258b4e';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillRect(128, 128, 128, 128);

    // Drobne źdźbła
    for (let i = 0; i < 3200; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.055)';
      ctx.fillRect(x, y, 2, 2);
    }

    tex.update();
    tex.wrapU = BABYLON.Texture.WRAP_ADDRESSMODE;
    tex.wrapV = BABYLON.Texture.WRAP_ADDRESSMODE;
    return tex;
  }

  function makeWoodTexture(scene) {
    const tex = new BABYLON.DynamicTexture('woodTex', { width: 256, height: 128 }, scene, true);
    const ctx = tex.getContext();
    ctx.fillStyle = '#854d27';
    ctx.fillRect(0, 0, 256, 128);

    for (let y = 0; y < 128; y += 4) {
      ctx.fillStyle = y % 8 === 0 ? 'rgba(52, 24, 9, 0.22)' : 'rgba(255, 208, 155, 0.08)';
      ctx.fillRect(0, y, 256, 2);
    }
    tex.update();
    tex.wrapU = BABYLON.Texture.WRAP_ADDRESSMODE;
    tex.wrapV = BABYLON.Texture.WRAP_ADDRESSMODE;
    return tex;
  }

  function makeGolfBallTexture(scene) {
    const tex = new BABYLON.DynamicTexture('ballTex', { width: 128, height: 128 }, scene, true);
    const ctx = tex.getContext();
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 128, 128);

    // WGŁĘBIENIA (dimples) piłeczki golfowej
    ctx.fillStyle = '#cbd5e1';
    for (let r = 8; r < 128; r += 16) {
      const offset = (r / 16) % 2 === 0 ? 0 : 8;
      for (let c = 8; c < 128; c += 16) {
        ctx.beginPath();
        ctx.arc((c + offset) % 128, r, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    tex.update();
    return tex;
  }

  function createMaterials(scene) {
    const turfTex = makeTurfTexture(scene);
    const turfMat = new BABYLON.StandardMaterial('turfMat', scene);
    turfMat.diffuseTexture = turfTex;
    turfMat.specularColor = new BABYLON.Color3(0.06, 0.08, 0.06);

    const earthMat = new BABYLON.StandardMaterial('earthMat', scene);
    earthMat.diffuseColor = new BABYLON.Color3(0.24, 0.19, 0.15);
    earthMat.specularColor = new BABYLON.Color3(0.03, 0.03, 0.03);

    const woodMat = new BABYLON.StandardMaterial('woodMat', scene);
    woodMat.diffuseTexture = makeWoodTexture(scene);
    woodMat.specularColor = new BABYLON.Color3(0.18, 0.14, 0.1);

    const stoneMat = new BABYLON.StandardMaterial('stoneMat', scene);
    stoneMat.diffuseColor = new BABYLON.Color3(0.82, 0.85, 0.9);
    stoneMat.specularColor = new BABYLON.Color3(0.12, 0.12, 0.12);

    const roofMat = new BABYLON.StandardMaterial('roofMat', scene);
    roofMat.diffuseColor = new BABYLON.Color3(0.76, 0.2, 0.18);
    roofMat.specularColor = new BABYLON.Color3(0.15, 0.1, 0.1);

    const hazardMat = new BABYLON.StandardMaterial('hazardMat', scene);
    hazardMat.diffuseColor = new BABYLON.Color3(0.92, 0.58, 0.12);
    hazardMat.emissiveColor = new BABYLON.Color3(0.18, 0.08, 0.0);

    const bumperMat = new BABYLON.StandardMaterial('bumperMat', scene);
    bumperMat.diffuseColor = new BABYLON.Color3(0.95, 0.24, 0.42);
    bumperMat.emissiveColor = new BABYLON.Color3(0.35, 0.06, 0.15);
    bumperMat.specularColor = new BABYLON.Color3(0.6, 0.6, 0.6);

    const bumperRingMat = new BABYLON.StandardMaterial('bumperRingMat', scene);
    bumperRingMat.diffuseColor = new BABYLON.Color3(1, 0.88, 0.25);
    bumperRingMat.emissiveColor = new BABYLON.Color3(0.45, 0.35, 0.05);

    const waterMat = new BABYLON.StandardMaterial('waterMat', scene);
    waterMat.diffuseColor = new BABYLON.Color3(0.06, 0.38, 0.62);
    waterMat.specularColor = new BABYLON.Color3(0.45, 0.55, 0.65);
    waterMat.alpha = 0.92;

    const cupDarkMat = new BABYLON.StandardMaterial('cupDarkMat', scene);
    cupDarkMat.diffuseColor = new BABYLON.Color3(0.05, 0.07, 0.1);
    cupDarkMat.specularColor = BABYLON.Color3.Black();

    const cupRimMat = new BABYLON.StandardMaterial('cupRimMat', scene);
    cupRimMat.diffuseColor = new BABYLON.Color3(0.94, 0.96, 0.98);
    cupRimMat.emissiveColor = new BABYLON.Color3(0.15, 0.16, 0.18);

    const poleMat = new BABYLON.StandardMaterial('poleMat', scene);
    poleMat.diffuseColor = new BABYLON.Color3(0.92, 0.94, 0.98);
    poleMat.specularColor = new BABYLON.Color3(0.5, 0.5, 0.5);

    const flagMat = new BABYLON.StandardMaterial('flagMat', scene);
    flagMat.diffuseColor = new BABYLON.Color3(0.94, 0.24, 0.24);
    flagMat.emissiveColor = new BABYLON.Color3(0.25, 0.04, 0.04);
    flagMat.backFaceCulling = false;

    const ballMat = new BABYLON.StandardMaterial('ballMat', scene);
    ballMat.diffuseTexture = makeGolfBallTexture(scene);
    ballMat.specularColor = new BABYLON.Color3(0.55, 0.55, 0.55);
    ballMat.specularPower = 48;

    return {
      turfTex,
      turfMat,
      earthMat,
      woodMat,
      stoneMat,
      roofMat,
      hazardMat,
      bumperMat,
      bumperRingMat,
      waterMat,
      cupDarkMat,
      cupRimMat,
      poleMat,
      flagMat,
      ballMat
    };
  }

  // Reakcja sceny 3D na zmianę motywu w Andrew Hub (default / dark / light / terminal)
  function applyTheme(scene, mats, themeName) {
    if (!scene || !mats) return;
    if (themeName === 'light') {
      scene.clearColor = new BABYLON.Color4(0.82, 0.91, 0.98, 1);
      scene.fogColor = new BABYLON.Color3(0.82, 0.91, 0.98);
      mats.waterMat.diffuseColor = new BABYLON.Color3(0.16, 0.56, 0.84);
      mats.turfMat.emissiveColor = new BABYLON.Color3(0.02, 0.05, 0.02);
      mats.woodMat.emissiveColor = BABYLON.Color3.Black();
    } else if (themeName === 'terminal') {
      scene.clearColor = new BABYLON.Color4(0.01, 0.03, 0.01, 1);
      scene.fogColor = new BABYLON.Color3(0.01, 0.03, 0.01);
      mats.waterMat.diffuseColor = new BABYLON.Color3(0.01, 0.14, 0.06);
      mats.turfMat.emissiveColor = new BABYLON.Color3(0.0, 0.14, 0.04);
      mats.woodMat.emissiveColor = new BABYLON.Color3(0.0, 0.22, 0.07);
    } else {
      scene.clearColor = new BABYLON.Color4(0.05, 0.09, 0.16, 1);
      scene.fogColor = new BABYLON.Color3(0.05, 0.09, 0.16);
      mats.waterMat.diffuseColor = new BABYLON.Color3(0.06, 0.36, 0.58);
      mats.turfMat.emissiveColor = BABYLON.Color3.Black();
      mats.woodMat.emissiveColor = BABYLON.Color3.Black();
    }
  }

  // --- 2. POMOCNICY BUDOWY PŁYT I FIZYKI HAVOK ---
  function makeTiledTurfMat(scene, baseMats, w, d, idx) {
    const m = baseMats.turfMat.clone('turfClone_' + idx);
    const t = baseMats.turfTex.clone();
    t.uScale = Math.max(1, w / 2.2);
    t.vScale = Math.max(1, d / 2.2);
    m.diffuseTexture = t;
    return m;
  }

  function addStaticBox(scene, runtime, name, opts, mat, physProps, shadowGen) {
    const mesh = BABYLON.MeshBuilder.CreateBox(name, {
      width: opts.w,
      height: opts.h,
      depth: opts.d
    }, scene);
    mesh.position.set(opts.x, opts.y, opts.z);
    if (opts.rotY) {
      mesh.rotation.y = opts.rotY;
    }
    if (opts.quat) {
      mesh.rotationQuaternion = opts.quat;
    }
    mesh.material = mat;
    mesh.receiveShadows = true;
    if (shadowGen && opts.castShadow) {
      shadowGen.addShadowCaster(mesh);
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

  // Rozcina płytę podłogi wokół otworu dołka na gładki ośmiokąt + buduje kubek, kołnierz i flagę
  function buildFloorWithCupCutout(scene, runtime, mats, f, cup, shadowGen) {
    const minX = f.x - f.w / 2;
    const maxX = f.x + f.w / 2;
    const minZ = f.z - f.d / 2;
    const maxZ = f.z + f.d / 2;
    const topY = f.y + f.h / 2;
    const r = cup.radius || 0.44;

    const hx1 = cup.x - r;
    const hx2 = cup.x + r;
    const hz1 = cup.z - r;
    const hz2 = cup.z + r;

    let partIdx = 0;
    const addStrip = (x1, x2, z1, z2) => {
      const sw = x2 - x1;
      const sd = z2 - z1;
      if (sw <= 0.02 || sd <= 0.02) return;
      const mat = makeTiledTurfMat(scene, mats, sw, sd, 'cup_' + (partIdx++));
      runtime.clonedMaterials.push(mat);
      addStaticBox(scene, runtime, 'floorCupStrip_' + partIdx, {
        x: (x1 + x2) / 2,
        y: f.y,
        z: (z1 + z2) / 2,
        w: sw,
        h: f.h,
        d: sd
      }, mat, { restitution: 0.15, friction: 0.6 }, shadowGen);
    };

    // 4 główne pasy wokół kwadratowego wycięcia
    addStrip(minX, hx1, minZ, maxZ);
    addStrip(hx2, maxX, minZ, maxZ);
    addStrip(hx1, hx2, minZ, hz1);
    addStrip(hx1, hx2, hz2, maxZ);

    // 4 narożne kliny pod kątem 45°, zamieniające kwadrat w okrągły otwór o promieniu r
    const wedgeThick = r * 0.45;
    const wedgeWidth = r * 0.95;
    const radialCenter = r + wedgeThick / 2;
    const corners = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
    corners.forEach(([sx, sz], i) => {
      addStaticBox(scene, runtime, 'cupCorner_' + i, {
        x: cup.x + sx * (radialCenter / Math.SQRT2),
        y: f.y - 0.001,
        z: cup.z + sz * (radialCenter / Math.SQRT2),
        w: wedgeWidth,
        h: f.h - 0.002,
        d: wedgeThick,
        rotY: (sx * sz > 0) ? -Math.PI / 4 : Math.PI / 4
      }, mats.turfMat, { restitution: 0.1, friction: 0.6 }, null);
    });

    // Podstawa ziemna z wycięciem pod kubkiem (wizualny cokół wyspy)
    const skirt = BABYLON.MeshBuilder.CreateBox('islandSkirtCup', {
      width: f.w - 0.15,
      height: 0.9,
      depth: f.d - 0.15
    }, scene);
    skirt.position.set(f.x, f.y - f.h / 2 - 0.45, f.z);
    skirt.material = mats.earthMat;
    skirt.parent = runtime.root;

    // Fizyczne dno kubka (0.36 poniżej poziomu trawy) + ścianki boczne studzienki
    const pitDepth = 0.36;
    addStaticBox(scene, runtime, 'cupBottom', {
      x: cup.x,
      y: topY - pitDepth - 0.08,
      z: cup.z,
      w: r * 2.5,
      h: 0.16,
      d: r * 2.5
    }, mats.cupDarkMat, { restitution: 0.05, friction: 0.9 }, null);

    const wallOff = r + 0.07;
    const pitWalls = [
      { x: cup.x - wallOff, z: cup.z, w: 0.14, d: r * 2.3 },
      { x: cup.x + wallOff, z: cup.z, w: 0.14, d: r * 2.3 },
      { x: cup.x, z: cup.z - wallOff, w: r * 2.3, d: 0.14 },
      { x: cup.x, z: cup.z + wallOff, w: r * 2.3, d: 0.14 }
    ];
    pitWalls.forEach((pw, idx) => {
      addStaticBox(scene, runtime, 'cupPitWall_' + idx, {
        x: pw.x,
        y: topY - pitDepth / 2,
        z: pw.z,
        w: pw.w,
        h: pitDepth,
        d: pw.d
      }, mats.cupDarkMat, { restitution: 0.05, friction: 0.8 }, null);
    });

    // Wizualny ciemny cylinder wnętrza kubka oraz biały pierścień na krawędzi trawy
    const liner = BABYLON.MeshBuilder.CreateCylinder('cupLiner', {
      diameter: r * 1.98,
      height: pitDepth,
      tessellation: 28,
      sideOrientation: BABYLON.Mesh.BACKSIDE
    }, scene);
    liner.position.set(cup.x, topY - pitDepth / 2 - 0.005, cup.z);
    liner.material = mats.cupDarkMat;
    liner.parent = runtime.root;

    const rim = BABYLON.MeshBuilder.CreateTorus('cupRim', {
      diameter: r * 2.02,
      thickness: 0.038,
      tessellation: 32
    }, scene);
    rim.position.set(cup.x, topY + 0.004, cup.z);
    rim.material = mats.cupRimMat;
    rim.parent = runtime.root;

    // Chorągiewka na maszcie (unosi się automatycznie, gdy piłka zbliża się do dołka)
    const pinRoot = new BABYLON.TransformNode('flagPinRoot', scene);
    pinRoot.position.set(cup.x, topY, cup.z);
    pinRoot.parent = runtime.root;

    const pole = BABYLON.MeshBuilder.CreateCylinder('flagPole', {
      diameter: 0.055,
      height: 2.35,
      tessellation: 10
    }, scene);
    pole.position.y = 1.0;
    pole.material = mats.poleMat;
    pole.parent = pinRoot;
    if (shadowGen) shadowGen.addShadowCaster(pole);

    const finial = BABYLON.MeshBuilder.CreateSphere('flagFinial', { diameter: 0.13 }, scene);
    finial.position.y = 2.18;
    finial.material = mats.bumperRingMat;
    finial.parent = pinRoot;

    const cloth = BABYLON.MeshBuilder.CreatePlane('flagCloth', {
      width: 0.78,
      height: 0.46
    }, scene);
    cloth.position.set(0.41, 1.9, 0);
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

  // --- 3. BUDOWA CAŁEGO DOŁKA ---
  function buildCourse(scene, mats, courseDef, shadowGen) {
    const runtime = {
      root: new BABYLON.TransformNode('courseRoot_' + courseDef.id, scene),
      aggregates: [],
      animated: [],
      bumpers: [],
      clonedMaterials: [],
      flagPin: null,
      cup: courseDef.cup,
      dispose() {
        for (const agg of this.aggregates) {
          try { agg.dispose(); } catch (_) {}
        }
        this.aggregates.length = 0;
        for (const cm of this.clonedMaterials) {
          try { cm.dispose(false, true); } catch (_) {}
        }
        this.clonedMaterials.length = 0;
        try { this.root.dispose(); } catch (_) {}
      }
    };

    // Otaczająca tafla wody (poniżej toru, na y = -1.15)
    const water = BABYLON.MeshBuilder.CreateGround('waterPlane', {
      width: 90,
      height: 90
    }, scene);
    water.position.y = -1.15;
    water.material = mats.waterMat;
    water.parent = runtime.root;

    const cup = courseDef.cup;

    // 1. Płyty murawy (z wycięciem otworu na płycie zawierającej cup)
    (courseDef.floors || []).forEach((f, idx) => {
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
        const mat = makeTiledTurfMat(scene, mats, f.w, f.d, idx);
        runtime.clonedMaterials.push(mat);
        addStaticBox(scene, runtime, 'floor_' + idx, f, mat, {
          restitution: 0.15,
          friction: 0.6
        }, shadowGen);

        // Ziemny cokół pod płytą
        const skirt = BABYLON.MeshBuilder.CreateBox('skirt_' + idx, {
          width: Math.max(0.4, f.w - 0.14),
          height: 0.85,
          depth: Math.max(0.4, f.d - 0.14)
        }, scene);
        skirt.position.set(f.x, f.y - f.h / 2 - 0.42, f.z);
        skirt.material = mats.earthMat;
        skirt.parent = runtime.root;
      }
    });

    // 2. Gładkie podjazdy / skocznie (ramps)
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

      const mat = makeTiledTurfMat(scene, mats, r.w, len, 'ramp_' + idx);
      runtime.clonedMaterials.push(mat);

      addStaticBox(scene, runtime, 'ramp_' + idx, {
        x: center.x,
        y: center.y,
        z: center.z,
        w: r.w,
        h: thickness,
        d: len,
        quat
      }, mat, { restitution: 0.12, friction: 0.55 }, shadowGen);

      // Opcjonalne barierki boczne biegnące idealnie pod kątem podjazdu
      if (r.sideWalls) {
        const railW = 0.32;
        const railH = 0.48;
        [-1, 1].forEach((side, sIdx) => {
          const sideOffset = side * (r.w / 2 + railW / 2);
          const railCenter = topMid
            .add(new BABYLON.Vector3(sideOffset, 0, 0))
            .add(up.scale(railH / 2 - 0.06));
          addStaticBox(scene, runtime, `rampRail_${idx}_${sIdx}`, {
            x: railCenter.x,
            y: railCenter.y,
            z: railCenter.z,
            w: railW,
            h: railH,
            d: len,
            quat: quat.clone()
          }, mats.woodMat, { restitution: 0.68, friction: 0.2 }, shadowGen);
        });
      }
    });

    // 3. Bandy drewniane (walls)
    (courseDef.walls || []).forEach((w, idx) => {
      addStaticBox(scene, runtime, 'wall_' + idx, {
        ...w,
        castShadow: true
      }, mats.woodMat, { restitution: 0.72, friction: 0.18 }, shadowGen);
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
        // Wieża wiatraka z otwartym tunelem pośrodku (prześwit X: -0.52 .. +0.52, Y: 0 .. 0.62)
        const bx = obs.x;
        const by = obs.y || 0;
        const bz = obs.z;

        // Dwa filary boczne tunelu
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

        // Górny korpus wieży nad tunelem
        addStaticBox(scene, runtime, `wmTower_${idx}`, {
          x: bx,
          y: by + 1.48,
          z: bz,
          w: 1.82,
          h: 1.68,
          d: 0.9,
          castShadow: true
        }, mats.stoneMat, { restitution: 0.5, friction: 0.3 }, shadowGen);

        // Stożkowy czerwony dach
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

        // Piasta wirnika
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

        // 4 kinematyczne łopaty Havok (omiatają wejście do tunelu tuż nad trawą)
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

  // Aktualizacja ruchomych przeszkód, rozbłysku bumperów oraz unoszenia flagi
  function updateObstacles(runtime, timeSec, dt, ballPos) {
    if (!runtime) return;

    for (const item of runtime.animated) {
      if (item.kind === 'slider') {
        const nx = item.baseX + Math.sin(timeSec * item.speed + item.phase) * item.rangeX;
        item.mesh.position.x = nx;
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

    // Sprężysta animacja odbicia bumpera po kontakcie
    for (const bmp of runtime.bumpers) {
      if (bmp.metadata && bmp.metadata.pulse > 0) {
        bmp.metadata.pulse = Math.max(0, bmp.metadata.pulse - dt * 5.5);
        const s = 1 + bmp.metadata.pulse * 0.24;
        bmp.scaling.set(s, 1, s);
      }
    }

    // Lekkie uniesienie chorągiewki, gdy piłka jest blisko dołka + powiewanie na wietrze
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

  // --- 4. PIŁKA GOLFOWA + CELOWNIK SLINGSHOT 3D ---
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
    // Włączamy zdarzenia kolizji Havok, aby odgrywać dźwięk odbić od band i bumperów
    agg.body.setCollisionCallbackEnabled(true);

    return { mesh, agg, radius: BALL_RADIUS };
  }

  function createAimingRig(scene) {
    const root = new BABYLON.TransformNode('aimRigRoot', scene);

    const ringMat = new BABYLON.StandardMaterial('aimRingMat', scene);
    ringMat.emissiveColor = new BABYLON.Color3(0.22, 0.74, 0.97);
    ringMat.diffuseColor = BABYLON.Color3.Black();
    ringMat.alpha = 0.85;

    // Pulsujący pierścień wokół nieruchomej piłki informujący, że można uderzać
    const readyRing = BABYLON.MeshBuilder.CreateTorus('readyRing', {
      diameter: 0.66,
      thickness: 0.04,
      tessellation: 32
    }, scene);
    readyRing.material = ringMat;
    readyRing.isPickable = false;
    readyRing.parent = root;

    // Strzałka kierunku strzału (kropkowana linia trajektorii + grot)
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

    // Kolor strzałki przechodzi płynnie od zielonego przez złoty do czerwonego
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

  // Lekki rozbłysk konfetti 3D po trafieniu do dołka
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
