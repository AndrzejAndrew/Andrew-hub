// Fabryka modeli 3D i proceduralnych tekstur dla Highway Pursuit 3D (Three.js)
window.HPModels = (function () {
  function makeNoiseTexture(baseHex, noiseAmt, w = 128, h = 128, streakY = false) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < w * h * 0.45; i++) {
      const x = Math.floor(Math.random() * w);
      const y = Math.floor(Math.random() * h);
      const v = (Math.random() - 0.5) * noiseAmt;
      ctx.fillStyle = v > 0 ? `rgba(255,255,255,${v})` : `rgba(0,0,0,${-v})`;
      ctx.fillRect(x, y, streakY ? 1 : 2, streakY ? 5 : 2);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  function createTextures() {
    // Ziarnisty ciemny asfalt z pasami jak w klasycznym Highway Pursuit
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#2b2625';
    ctx.fillRect(0, 0, 256, 256);

    for (let i = 0; i < 9000; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.08)';
      ctx.fillRect(x, y, 2, 3);
    }
    // Białe ciągłe linie krawędziowe i przerywane pasy wewnętrzne (3 pasy ruchu)
    ctx.fillStyle = 'rgba(235, 240, 245, 0.55)';
    ctx.fillRect(6, 0, 4, 256);
    ctx.fillRect(246, 0, 4, 256);

    ctx.fillStyle = 'rgba(226, 232, 240, 0.26)';
    ctx.fillRect(85, 20, 3, 110);
    ctx.fillRect(168, 20, 3, 110);

    const roadTex = new THREE.CanvasTexture(c);
    roadTex.wrapS = THREE.RepeatWrapping;
    roadTex.wrapT = THREE.RepeatWrapping;
    roadTex.repeat.set(1, 22);

    const grassTex = makeNoiseTexture('#23491d', 0.12, 128, 128, false);
    grassTex.repeat.set(18, 36);

    const waterTex = makeNoiseTexture('#465b6e', 0.09, 128, 128, true);
    waterTex.repeat.set(14, 24);

    return { roadTex, grassTex, waterTex };
  }

  function addWheels(group, halfW, frontZ, rearZ, radius = 0.36, width = 0.24) {
    const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 14);
    tireGeo.rotateZ(Math.PI / 2);
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x111318, roughness: 0.85 });

    const rimGeo = new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, width + 0.02, 10);
    rimGeo.rotateZ(Math.PI / 2);
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.7, roughness: 0.3 });

    const positions = [
      [-halfW, radius, frontZ], [halfW, radius, frontZ],
      [-halfW, radius, rearZ],  [halfW, radius, rearZ]
    ];
    const wheels = [];
    for (const [wx, wy, wz] of positions) {
      const wg = new THREE.Group();
      const tire = new THREE.Mesh(tireGeo, tireMat);
      tire.castShadow = true;
      const rim = new THREE.Mesh(rimGeo, rimMat);
      wg.add(tire, rim);
      wg.position.set(wx, wy, wz);
      group.add(wg);
      wheels.push(wg);
    }
    return wheels;
  }

  // Tworzy profilowaną kabinę ze skośną przednią i tylną szybą (zamiast klocka!)
  function createSlopedCabin(wTop, wBot, h, lenTop, lenBot, matBody, matGlass) {
    const g = new THREE.Group();

    // Rdzeń dachu
    const roofGeo = new THREE.BoxGeometry(wTop, h, lenTop);
    const roof = new THREE.Mesh(roofGeo, matBody);
    roof.castShadow = true;
    g.add(roof);

    // Przednia szyba (pochylona tafla)
    const wsGeo = new THREE.PlaneGeometry(wTop * 0.92, h * 1.32);
    const ws = new THREE.Mesh(wsGeo, matGlass);
    ws.position.set(0, 0.02, -(lenTop / 2 + (lenBot - lenTop) * 0.28));
    ws.rotation.x = -0.58;
    g.add(ws);

    // Tylna szyba (pochylona jak w fastbacku ze screenów oryginału!)
    const rwGeo = new THREE.PlaneGeometry(wTop * 0.9, h * 1.36);
    const rw = new THREE.Mesh(rwGeo, matGlass);
    rw.position.set(0, 0.02, lenTop / 2 + (lenBot - lenTop) * 0.3);
    rw.rotation.x = 0.62;
    g.add(rw);

    // Boczne szyby
    const sideGeo = new THREE.PlaneGeometry(lenTop * 0.88, h * 0.72);
    const sL = new THREE.Mesh(sideGeo, matGlass);
    sL.position.set(-wTop / 2 - 0.01, 0.03, 0);
    sL.rotation.y = -Math.PI / 2;
    const sR = new THREE.Mesh(sideGeo, matGlass);
    sR.position.set(wTop / 2 + 0.01, 0.03, 0);
    sR.rotation.y = Math.PI / 2;
    g.add(sL, sR);

    return g;
  }

  function buildVehicleMesh(kind, hexColor = 0x38bdf8) {
    const root = new THREE.Group();

    const paintMat = new THREE.MeshStandardMaterial({
      color: hexColor,
      metalness: kind === 'player' ? 0.72 : 0.42,
      roughness: kind === 'player' ? 0.22 : 0.36
    });
    const darkTrim = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x091322, metalness: 0.85, roughness: 0.12 });
    const headMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
    const tailMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });

    // 1. ZIELONY WÓZ ZAOPATRZENIOWY (WEAPONS VAN Z RAMPĄ)
    if (kind === 'van') {
      const cabMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.45, metalness: 0.25 });
      const boxMat = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.5, metalness: 0.2 });

      const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.55, 6.4), darkTrim);
      chassis.position.y = 0.55;
      chassis.castShadow = true;

      const cargo = new THREE.Mesh(new THREE.BoxGeometry(2.42, 1.85, 4.6), boxMat);
      cargo.position.set(0, 1.65, 0.85);
      cargo.castShadow = true;

      const cab = new THREE.Mesh(new THREE.BoxGeometry(2.28, 1.45, 1.65), cabMat);
      cab.position.set(0, 1.42, -2.35);
      cab.castShadow = true;

      const ws = new THREE.Mesh(new THREE.PlaneGeometry(1.95, 0.75), glassMat);
      ws.position.set(0, 1.68, -3.19);
      ws.rotation.y = Math.PI;

      // Wysunięta rampa najazdowa z tyłu ze świecącymi strzałkami
      const ramp = new THREE.Mesh(
        new THREE.BoxGeometry(2.1, 0.12, 1.85),
        new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x14532d, roughness: 0.4 })
      );
      ramp.position.set(0, 0.34, 3.85);
      ramp.rotation.x = 0.22;

      root.add(chassis, cargo, cab, ws, ramp);
      root.userData.wheels = addWheels(root, 1.15, -2.15, 1.95, 0.46, 0.3);
      return root;
    }

    // 2. PANCERNA LIMUZYNA / SWAT SUV (KULOODPORNY TYŁ)
    if (kind === 'armored') {
      const armorMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6, roughness: 0.35 });
      const plateMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.8, roughness: 0.25 });

      const body = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.82, 4.7), armorMat);
      body.position.y = 0.72;
      body.castShadow = true;

      const upper = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.72, 2.95), armorMat);
      upper.position.set(0, 1.42, 0.2);
      upper.castShadow = true;

      const bullbar = new THREE.Mesh(new THREE.BoxGeometry(2.24, 0.55, 0.35), plateMat);
      bullbar.position.set(0, 0.65, 2.38);

      const tL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.16, 0.08), tailMat);
      tL.position.set(-0.72, 0.85, 2.36);
      const tR = tL.clone(); tR.position.x = 0.72;

      root.add(body, upper, bullbar, tL, tR);
      root.userData.wheels = addWheels(root, 1.06, -1.5, 1.5, 0.42, 0.28);
      return root;
    }

    // 3. SPORTOWE COUPE GRACZA (SREBRNY SUPERSAMOCHÓD), FIOLETOWY ŚCIGACZ LUB AUTO CYWILNE
    const isSport = (kind === 'player' || kind === 'enforcer');
    const carW = isSport ? 1.96 : 1.88;
    const carLen = isSport ? 4.35 : 4.15;
    const bodyH = isSport ? 0.58 : 0.66;

    // Dolna bryła nadwozia + ścięty przód (maska)
    const lower = new THREE.Mesh(new THREE.BoxGeometry(carW, bodyH, carLen), paintMat);
    lower.position.y = 0.6;
    lower.castShadow = true;
    root.add(lower);

    // Profilowane nadkola / progi
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(carW + 0.08, 0.18, carLen * 0.82), darkTrim);
    skirt.position.y = 0.36;
    root.add(skirt);

    // Kabina fastback z ciemnymi szybami (identyczna sylwetka jak na screenach z 2003!)
    const cabin = createSlopedCabin(
      carW * 0.82, carW * 0.94,
      isSport ? 0.52 : 0.58,
      isSport ? 1.75 : 2.0,
      isSport ? 2.55 : 2.65,
      paintMat, glassMat
    );
    cabin.position.set(0, 0.6 + bodyH / 2 + 0.24, isSport ? 0.18 : 0.08);
    root.add(cabin);

    // Pasy wyścigowe na fioletowym ścigaczu (Enforcer)
    if (kind === 'enforcer') {
      const stripeMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
      const s1 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, carLen - 0.1), stripeMat);
      s1.position.set(-0.24, 0.91, 0);
      const s2 = s1.clone(); s2.position.x = 0.24;
      root.add(s1, s2);
    }

    // Spojler i podwójny wydech dla srebrnego auta gracza
    if (kind === 'player') {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(carW * 0.92, 0.08, 0.32), paintMat);
      wing.position.set(0, 1.04, carLen / 2 - 0.18);
      const postL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.2, 0.18), darkTrim);
      postL.position.set(-0.65, 0.94, carLen / 2 - 0.18);
      const postR = postL.clone(); postR.position.x = 0.65;
      root.add(wing, postL, postR);
    }

    // Światła tylne (widoczne od strony kamery!) i przednie
    const tlL = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.15, 0.08), tailMat);
    tlL.position.set(-carW * 0.32, 0.66, carLen / 2 + 0.01);
    const tlR = tlL.clone(); tlR.position.x = carW * 0.32;

    const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.14, 0.08), headMat);
    hlL.position.set(-carW * 0.32, 0.62, -carLen / 2 - 0.01);
    const hlR = hlL.clone(); hlR.position.x = carW * 0.32;

    // Tablica rejestracyjna z tyłu
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.14, 0.06), darkTrim);
    plate.position.set(0, 0.52, carLen / 2 + 0.01);

    root.add(tlL, tlR, hlL, hlR, plate);
    root.userData.wheels = addWheels(root, carW / 2 - 0.02, -1.32, 1.32, 0.36, 0.24);
    return root;
  }

  // 4. TRÓJWYMIAROWY ŚMIGŁOWIEC POŚCIGOWY Z WIRNIKIEM 3D
  function buildHelicopterMesh() {
    const g = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.55, roughness: 0.35 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.8, roughness: 0.15 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.8 });

    // Kadłub
    const fuselage = new THREE.Mesh(new THREE.SphereGeometry(1.45, 16, 12), bodyMat);
    fuselage.scale.set(1.0, 0.85, 1.75);
    fuselage.castShadow = true;

    const cockpit = new THREE.Mesh(new THREE.SphereGeometry(1.08, 14, 10), glassMat);
    cockpit.scale.set(0.92, 0.75, 1.15);
    cockpit.position.set(0, 0.05, -1.05);

    // Belka ogonowa i statecznik
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.42, 4.2, 10), bodyMat);
    tail.rotation.x = Math.PI / 2;
    tail.position.set(0, 0.25, 3.1);

    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.15, 0.75), bodyMat);
    fin.position.set(0, 0.65, 5.0);

    // Płozy
    const skidGeo = new THREE.CylinderGeometry(0.07, 0.07, 3.2, 8);
    skidGeo.rotateX(Math.PI / 2);
    const skidL = new THREE.Mesh(skidGeo, darkMat); skidL.position.set(-0.95, -1.25, -0.1);
    const skidR = skidL.clone(); skidR.position.x = 0.95;

    // Wirnik główny z półprzezroczystym dyskiem pędu powietrza (jak na screenie 2!)
    const rotorGroup = new THREE.Group();
    rotorGroup.position.set(0, 1.32, 0);

    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(4.8, 28),
      new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.2, side: THREE.DoubleSide })
    );
    disc.rotation.x = -Math.PI / 2;

    const blade1 = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.05, 0.28), darkMat);
    const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 9.4), darkMat);
    rotorGroup.add(disc, blade1, blade2);

    g.add(fuselage, cockpit, tail, fin, skidL, skidR, rotorGroup);
    g.userData.rotor = rotorGroup;
    return g;
  }

  // 5. TRÓJWYMIAROWE DRZEWA NA POBOCZU
  function buildTreeMesh() {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.34, 1.6, 8),
      new THREE.MeshStandardMaterial({ color: 0x3f2718, roughness: 0.9 })
    );
    trunk.position.y = 0.8;
    trunk.castShadow = true;

    const leafMat = new THREE.MeshStandardMaterial({ color: 0x18421b, roughness: 0.85 });
    const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.45, 1), leafMat);
    c1.position.y = 2.3;
    c1.castShadow = true;

    const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.05, 1), leafMat);
    c2.position.set(0.35, 3.35, -0.2);
    c2.castShadow = true;

    g.add(trunk, c1, c2);
    return g;
  }

  return {
    createTextures,
    buildVehicleMesh,
    buildHelicopterMesh,
    buildTreeMesh
  };
})();
