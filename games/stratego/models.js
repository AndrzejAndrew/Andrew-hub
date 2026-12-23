// Modele 3D jednostek, plakietki rangowe HD oraz teren (jeziora, mosty, skały) dla Stratego 3D
window.StrategoModels = (function () {
  const badgeCache = new Map();

  // Rysuje wyraźną, ostrą tarczę z rangą i symbolem na przedniej ścianie figurki
  function getRankBadgeTexture(side, rank, def, hiddenBack = false, memoryKnown = false) {
    const key = `${side}_${rank}_${hiddenBack ? 'back' : 'front'}_${memoryKnown ? 'mem' : '0'}`;
    if (badgeCache.has(key)) return badgeCache.get(key);

    const c = document.createElement('canvas');
    c.width = 160; c.height = 192;
    const ctx = c.getContext('2d');

    // Tło herbowe
    const grad = ctx.createLinearGradient(0, 0, 0, 192);
    if (side === 'blue') {
      grad.addColorStop(0, '#2563eb');
      grad.addColorStop(1, '#172554');
    } else {
      grad.addColorStop(0, '#dc2626');
      grad.addColorStop(1, '#450a0a');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(6, 6, 148, 180, 22);
    ctx.fill();

    // Obramowanie (złote dla rozpoznanych jednostek wroga!)
    ctx.lineWidth = memoryKnown ? 9 : 5;
    ctx.strokeStyle = memoryKnown ? '#fbbf24' : (side === 'blue' ? '#93c5fd' : '#fca5a5');
    ctx.stroke();

    if (hiddenBack && !memoryKnown) {
      // Zakryty grzbiet wroga (herb ze skrzyżowanymi mieczami / tarczą)
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.beginPath();
      ctx.arc(80, 96, 44, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = 'bold 54px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fde68a';
      ctx.fillText('🛡️', 80, 98);
    } else {
      // Duży numer rangi w lewym górnym rogu
      ctx.fillStyle = '#fde047';
      ctx.font = '900 44px Inter, system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(String(rank), 18, 14);

      if (memoryKnown && hiddenBack) {
        ctx.font = '24px sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText('👁️', 142, 16);
      }

      // Ikona w centrum
      ctx.font = '60px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(def.icon, 80, 102);

      // Skrót nazwy u dołu
      ctx.fillStyle = '#f8fafc';
      ctx.font = '800 24px Inter, system-ui, sans-serif';
      ctx.fillText(def.short, 80, 162);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 4;
    badgeCache.set(key, tex);
    return tex;
  }

  // Buduje unikalną rzeźbę 3D na szczycie postumentu zależnie od rangi jednostki!
  function buildUnitSculpture(rank, sideHex, goldMat, steelMat, darkMat) {
    const g = new THREE.Group();
    const armyMat = new THREE.MeshStandardMaterial({ color: sideHex, roughness: 0.35, metalness: 0.3 });

    if (rank === 'F') {
      // FLAGA: wysoki złoty maszt + pofalowany proporzec
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 1.05, 10), goldMat);
      pole.position.set(-0.14, 0.52, 0);
      const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.3, 0.06), armyMat);
      cloth.position.set(0.1, 0.82, 0);
      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 10), goldMat);
      finial.position.set(-0.14, 1.06, 0);
      g.add(pole, cloth, finial);
      return g;
    }

    if (rank === 'B') {
      // BOMBA: czarna kula morska z kolcami i żarzącym się czerwonym lontem
      const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 14), darkMat);
      sphere.position.y = 0.34;
      g.add(sphere);
      const spikeGeo = new THREE.ConeGeometry(0.055, 0.16, 8);
      const dirs = [[1,0,0],[-1,0,0],[0,1,0],[0,0,1],[0,0,-1]];
      dirs.forEach(([dx, dy, dz]) => {
        const sp = new THREE.Mesh(spikeGeo, steelMat);
        sp.position.set(dx * 0.28, 0.34 + dy * 0.28, dz * 0.28);
        if (dx === 1) sp.rotation.z = -Math.PI / 2;
        if (dx === -1) sp.rotation.z = Math.PI / 2;
        if (dz === 1) sp.rotation.x = Math.PI / 2;
        if (dz === -1) sp.rotation.x = -Math.PI / 2;
        g.add(sp);
      });
      const spark = new THREE.Mesh(
        new THREE.SphereGeometry(0.075, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xff4d00 })
      );
      spark.position.set(0.08, 0.72, 0);
      g.add(spark);
      return g;
    }

    // Korpus popiersia żołnierza dla wszystkich jednostek ruchomych (1..10)
    const torsoHeight = 0.28 + (Number(rank) || 1) * 0.022;
    const torso = new THREE.Mesh(
      new THREE.CylinderGeometry(0.17, 0.23, torsoHeight, 12),
      rank === '1' ? darkMat : armyMat
    );
    torso.position.y = torsoHeight / 2 + 0.06;
    torso.castShadow = true;

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.135, 14, 12),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45 })
    );
    const headY = torsoHeight + 0.17;
    head.position.y = headY;
    g.add(torso, head);

    if (rank === '1') {
      // SZPIEG (1): ciemny kapelusz z rondem (fedora) i peleryna
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.03, 14), darkMat);
      brim.position.y = headY + 0.07;
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.14, 12), darkMat);
      crown.position.y = headY + 0.14;
      g.add(brim, crown);
    } else if (rank === '2') {
      // ZWIADOWCA (2): lekka czapka + podwójna lornetka z przodu
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.18), armyMat);
      visor.position.set(0, headY + 0.08, 0.05);
      const binoL = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.16, 8), steelMat);
      binoL.rotation.x = Math.PI / 2;
      binoL.position.set(-0.055, headY - 0.02, 0.15);
      const binoR = binoL.clone(); binoR.position.x = 0.055;
      g.add(visor, binoL, binoR);
    } else if (rank === '3') {
      // SAPER (3): szeroki złoto-stalowy hełm inżynieryjny + czerwony ładunek wybuchowy
      const helm = new THREE.Mesh(new THREE.SphereGeometry(0.165, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), goldMat);
      helm.position.y = headY + 0.02;
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.025, 14), goldMat);
      rim.position.y = headY + 0.03;
      const tnt = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.2, 0.1),
        new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 })
      );
      tnt.position.set(0.19, 0.24, 0.06);
      g.add(helm, rim, tnt);
    } else if (['4', '5', '6'].includes(rank)) {
      // SIERŻANT / PORUCZNIK / KAPITAN: stalowy hełm rycerski + naramienniki i tarcza/miecz
      const helm = new THREE.Mesh(new THREE.SphereGeometry(0.155, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.6), steelMat);
      helm.position.y = headY + 0.02;
      g.add(helm);
      if (rank === '6') {
        const crest = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.14, 0.24), goldMat);
        crest.position.y = headY + 0.16;
        g.add(crest);
      }
    } else if (['7', '8'].includes(rank)) {
      // MAJOR / PUŁKOWNIK: złote epolety i wysoki pióropusz oficerski
      const epL = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), goldMat);
      epL.position.set(-0.2, torsoHeight + 0.02, 0);
      const epR = epL.clone(); epR.position.x = 0.2;
      const shako = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.13, 0.18, 12), armyMat);
      shako.position.y = headY + 0.12;
      const plume = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.16, 8), goldMat);
      plume.position.y = headY + 0.27;
      g.add(epL, epR, shako, plume);
    } else if (rank === '9') {
      // GENERAŁ (9): złoty napierśnik i gwiazda generalska nad hełmem
      const epL = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), goldMat);
      epL.position.set(-0.21, torsoHeight + 0.03, 0);
      const epR = epL.clone(); epR.position.x = 0.21;
      const helm = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.14, 0.15, 12), goldMat);
      helm.position.y = headY + 0.1;
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), goldMat);
      star.position.y = headY + 0.28;
      g.add(epL, epR, helm, star);
    } else if (rank === '10') {
      // MARSZAŁEK (10): korona królewska/marszałkowska i złota buława!
      const epL = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), goldMat);
      epL.position.set(-0.22, torsoHeight + 0.03, 0);
      const epR = epL.clone(); epR.position.x = 0.22;
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.13, 0.18, 8), goldMat);
      crown.position.y = headY + 0.13;
      const baton = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.45, 8), goldMat);
      baton.rotation.z = -0.35;
      baton.position.set(0.22, 0.35, 0.1);
      g.add(epL, epR, crown, baton);
    }

    return g;
  }

  // Tworzy kompletną figurkę Stratego 3D: okrągła podstawa + rzeźbiona jednostka + ukośna tarcza rangowa
  function createUnitPiece3D(unit, def, viewerSide, revealAll = false) {
    const root = new THREE.Group();
    const isBlue = unit.side === 'blue';
    const sideHex = isBlue ? 0x2563eb : 0xdc2626;
    const darkSideHex = isBlue ? 0x1e3a8a : 0x7f1d1d;

    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.72, roughness: 0.25 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.75, roughness: 0.28 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.65, metalness: 0.25 });
    const baseMat = new THREE.MeshStandardMaterial({ color: darkSideHex, roughness: 0.45, metalness: 0.3 });

    // Postument ze złotym pierścieniem
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.41, 0.14, 20), baseMat);
    pedestal.position.y = 0.07;
    pedestal.castShadow = true;
    pedestal.receiveShadow = true;
    root.add(pedestal);

    if (unit.revealed && unit.side !== viewerSide) {
      const memRing = new THREE.Mesh(
        new THREE.RingGeometry(0.41, 0.47, 24),
        new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide })
      );
      memRing.rotation.x = -Math.PI / 2;
      memRing.position.y = 0.02;
      root.add(memRing);
    }

    const isFriendly = (unit.side === viewerSide) || revealAll;

    if (isFriendly) {
      // Widzimy pełny model 3D naszej jednostki oraz wyraźną tarczę z rangą od strony kamery!
      const sculp = buildUnitSculpture(unit.rank, sideHex, goldMat, steelMat, darkMat);
      sculp.position.set(0, 0.08, -0.05);
      root.add(sculp);

      const frontTex = getRankBadgeTexture(unit.side, unit.rank, def, false, false);
      const shield = new THREE.Mesh(
        new THREE.PlaneGeometry(0.56, 0.66),
        new THREE.MeshBasicMaterial({ map: frontTex, transparent: true })
      );
      // Pochylona w stronę kamery gracza (+Z), żeby była czytelna zarówno w 3D jak i z góry!
      shield.position.set(0, 0.42, 0.25);
      shield.rotation.x = -0.46;
      root.add(shield);
    } else {
      // WROGA WIEŻYCZKA UKRYTA (klasyczny monolit Stratego ze ściętym szczytem, tyłem do nas!)
      // Jeśli jednostka była już odkryta w walce (unit.revealed), ma małą plakietkę wywiadu ze złotą ramką!
      const towerMat = new THREE.MeshStandardMaterial({ color: sideHex, roughness: 0.38, metalness: 0.28 });
      const monolith = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.86, 0.34), towerMat);
      monolith.position.y = 0.5;
      monolith.castShadow = true;

      const archTop = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.34, 16), towerMat);
      archTop.rotation.z = Math.PI / 2;
      archTop.rotation.y = Math.PI / 2;
      archTop.position.y = 0.93;
      archTop.castShadow = true;

      // Tył skierowany do nas (+Z): herb lub zapamiętana przez wywiad ranga
      const backTex = getRankBadgeTexture(unit.side, unit.rank, def, true, !!unit.revealed);
      const backPlate = new THREE.Mesh(
        new THREE.PlaneGeometry(0.56, 0.72),
        new THREE.MeshBasicMaterial({ map: backTex, transparent: true })
      );
      backPlate.position.set(0, 0.54, 0.18);
      backPlate.rotation.x = -0.15;

      // Przód schowany po drugiej stronie (-Z): pełna ranga, którą zobaczymy, gdy figurka OBRÓCI SIĘ o 180° podczas pojedynku!
      const secretFrontTex = getRankBadgeTexture(unit.side, unit.rank, def, false, true);
      const frontPlate = new THREE.Mesh(
        new THREE.PlaneGeometry(0.56, 0.72),
        new THREE.MeshBasicMaterial({ map: secretFrontTex, transparent: true })
      );
      frontPlate.position.set(0, 0.54, -0.18);
      frontPlate.rotation.y = Math.PI;
      frontPlate.rotation.x = 0.15;

      root.add(monolith, archTop, backPlate, frontPlate);
    }

    return root;
  }

  // Buduje dekorację terenu dla specjalnych pól mapy (skała górska, kamienny most, woda)
  function createRockObstacle3D() {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.88, flatShading: true });
    const snowMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.7, flatShading: true });

    const r1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.46, 0), mat);
    r1.position.set(-0.06, 0.28, 0.05);
    r1.scale.set(1.0, 1.35, 0.95);
    r1.castShadow = true;

    const r2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), mat);
    r2.position.set(0.22, 0.18, -0.14);
    r2.castShadow = true;

    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.24, 5), snowMat);
    cap.position.set(-0.06, 0.62, 0.05);

    g.add(r1, r2, cap);
    return g;
  }

  function createBridgeTile3D() {
    const g = new THREE.Group();
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x78502b, roughness: 0.8 });
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.7 });

    const deck = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.1, 0.98), woodMat);
    deck.position.y = 0.04;
    deck.receiveShadow = true;

    const railL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.22, 0.98), stoneMat);
    railL.position.set(-0.44, 0.14, 0);
    const railR = railL.clone(); railR.position.x = 0.44;

    g.add(deck, railL, railR);
    return g;
  }

  return {
    createUnitPiece3D,
    createRockObstacle3D,
    createBridgeTile3D
  };
})();
