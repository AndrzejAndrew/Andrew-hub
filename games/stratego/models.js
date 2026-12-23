// Generator stołu "Szachów Czarodziejów" oraz rzeźbionych figurek bitewnych w 4 epokach (Fantasy, Napoleon, WW2, Sci-Fi)
window.StrategoModels = (function () {
  const standeeTexCache = new Map();

  // Słownik nazw i detali rzeźbiarskich dla 4 skórek tematycznych
  const THEMES = {
    fantasy: {
      id: 'fantasy',
      label: '♟️ Magiczne Szachy / Fantasy',
      boardLight: 0xd6d3c9,
      boardDark: 0x47535e,
      frameWood: 0x3b2314,
      blueTint: '#3b82f6',
      redTint: '#ef4444',
      statueLight: '#e7e5e4',
      statueMid: '#a8a29e',
      statueDark: '#44403c',
      units: {
        '10': { title: 'Król / Marszałek' },
        '9':  { title: 'Arcymag' },
        '8':  { title: 'Paladyn' },
        '7':  { title: 'Czempion' },
        '6':  { title: 'Rycerz' },
        '5':  { title: 'Halabardnik' },
        '4':  { title: 'Strażnik' },
        '3':  { title: 'Krasnolud Saper' },
        '2':  { title: 'Elfi Łucznik' },
        '1':  { title: 'Skrytobójca' },
        'B':  { title: 'Runa Wybuchu' },
        'F':  { title: 'Święty Graal / Sztandar' }
      }
    },
    napoleon: {
      id: 'napoleon',
      label: '🦅 Wojny Napoleońskie',
      boardLight: 0xdfd3b8,
      boardDark: 0x5c5346,
      frameWood: 0x451a03,
      blueTint: '#1d4ed8',
      redTint: '#b91c1c',
      statueLight: '#fde68a',
      statueMid: '#b48a4e',
      statueDark: '#452c14',
      units: {
        '10': { title: 'Marszałek Cesarstwa' },
        '9':  { title: 'Generał Dywizji' },
        '8':  { title: 'Pułkownik Gwardii' },
        '7':  { title: 'Major Kirasjerów' },
        '6':  { title: 'Kapitan Grenadierów' },
        '5':  { title: 'Porucznik Fizylierów' },
        '4':  { title: 'Sierżant Piechoty' },
        '3':  { title: 'Saper z Toporem' },
        '2':  { title: 'Huzar Zwiadu' },
        '1':  { title: 'Szpieg Dyplomata' },
        'B':  { title: 'Beczka Prochu' },
        'F':  { title: 'Orzeł Sztandarowy' }
      }
    },
    ww2: {
      id: 'ww2',
      label: '🪖 II Wojna Światowa',
      boardLight: 0xcbd5c0,
      boardDark: 0x4b5842,
      frameWood: 0x27272a,
      blueTint: '#2563eb',
      redTint: '#dc2626',
      statueLight: '#d9e2cf',
      statueMid: '#7c8c6e',
      statueDark: '#2f3829',
      units: {
        '10': { title: 'Marszałek Polny' },
        '9':  { title: 'Generał Sztabowy' },
        '8':  { title: 'Pułkownik Pancerny' },
        '7':  { title: 'Major Komandosów' },
        '6':  { title: 'Kapitan Piechoty' },
        '5':  { title: 'Porucznik' },
        '4':  { title: 'Sierżant CKM' },
        '3':  { title: 'Saper Minowy' },
        '2':  { title: 'Zwiadowca z Lornetką' },
        '1':  { title: 'Agent Wywiadu' },
        'B':  { title: 'Mina Przeciwpancerna' },
        'F':  { title: 'Sztab Operacyjny' }
      }
    },
    scifi: {
      id: 'scifi',
      label: '🚀 Sci-Fi / Mechy',
      boardLight: 0x94a3b8,
      boardDark: 0x1e293b,
      frameWood: 0x0f172a,
      blueTint: '#06b6d4',
      redTint: '#f43f5e',
      statueLight: '#e0f2fe',
      statueMid: '#64748b',
      statueDark: '#0f172a',
      units: {
        '10': { title: 'Tytan Dowódczy' },
        '9':  { title: 'Egzomech Alfa' },
        '8':  { title: 'Komandor Floty' },
        '7':  { title: 'Ciężki Szturmowiec' },
        '6':  { title: 'Kapitan Gwardii' },
        '5':  { title: 'Operator Plazmy' },
        '4':  { title: 'Żołnierz Taktyczny' },
        '3':  { title: 'Inżynier Rozbrojeń' },
        '2':  { title: 'Dron Zwiadowczy' },
        '1':  { title: 'Cyber-Infiltrator' },
        'B':  { title: 'Mina Fuzyjna' },
        'F':  { title: 'Rdzeń Dowodzenia' }
      }
    }
  };

  let activeThemeId = localStorage.getItem('stratego_skin_theme') || 'fantasy';
  function getTheme() { return THEMES[activeThemeId] || THEMES.fantasy; }
  function setThemeId(id) {
    if (THEMES[id]) {
      activeThemeId = id;
      localStorage.setItem('stratego_skin_theme', id);
    }
  }

  // Rysuje rzeźbiarską sylwetkę postaci (wektorowe cieniowanie marmuru/brązu/stali na przezroczystym tle 256x320!)
  function drawSculptedSilhouette(ctx, rank, themeId, side, isHiddenEnemy) {
    const th = THEMES[themeId] || THEMES.fantasy;
    const isBlue = side === 'blue';
    const accent = isBlue ? th.blueTint : th.redTint;

    ctx.save();
    // Efekt głębokiego cienia rzeźbiarskiego (jak w figurkach kolekcjonerskich)
    ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 4;

    const grad = ctx.createLinearGradient(55, 25, 200, 265);
    if (isHiddenEnemy) {
      // Tajemniczy, zakapturzony posąg z ciemnego obsydianu/kamienia (widać, że to figura, ale jej ranga jest zakryta płaszczem!)
      grad.addColorStop(0, isBlue ? '#3b82f6' : '#ef4444');
      grad.addColorStop(0.35, isBlue ? '#1e3a8a' : '#7f1d1d');
      grad.addColorStop(1, '#090d16');
    } else {
      grad.addColorStop(0, th.statueLight);
      grad.addColorStop(0.5, th.statueMid);
      grad.addColorStop(1, th.statueDark);
    }

    ctx.fillStyle = grad;
    ctx.strokeStyle = isHiddenEnemy ? accent : '#1c1917';
    ctx.lineWidth = 4.5;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    if (isHiddenEnemy) {
      // Zakapturzona statua Strażnika Tajemnicy ze skrzyżowanymi rękami na tarczy
      ctx.beginPath();
      ctx.moveTo(64, 255);
      ctx.quadraticCurveTo(58, 150, 86, 108); // lewy płaszcz
      ctx.quadraticCurveTo(96, 48, 128, 42);  // szczyt kaptura
      ctx.quadraticCurveTo(160, 48, 170, 108);
      ctx.quadraticCurveTo(198, 150, 192, 255);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Wnętrze kaptura i świecące oczy posągu
      ctx.fillStyle = '#090d16';
      ctx.beginPath();
      ctx.arc(128, 86, 22, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = isBlue ? '#60a5fa' : '#f87171';
      ctx.beginPath();
      ctx.arc(119, 86, 3.5, 0, Math.PI * 2);
      ctx.arc(137, 86, 3.5, 0, Math.PI * 2);
      ctx.fill();

      // Duża gotycka tarcza z przodu posągu
      ctx.fillStyle = isBlue ? '#1d4ed8' : '#b91c1c';
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(96, 130);
      ctx.lineTo(160, 130);
      ctx.lineTo(156, 190);
      ctx.lineTo(128, 222);
      ctx.lineTo(100, 190);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fde68a';
      ctx.font = '900 38px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('?', 128, 174);
      ctx.restore();
      return;
    }

    // --- SZCZEGÓŁOWE SYLWETKI RZEŹBIONE DLA POSZCZEGÓLNYCH RANG ---
    if (rank === 'F') {
      // SZTANDAR / RELIKWIA NA KAMIENNYM OŁTARZU
      ctx.beginPath();
      ctx.roundRect(82, 205, 92, 48, 8);
      ctx.fill(); ctx.stroke();

      // Drzewce sztandaru
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(104, 248); ctx.lineTo(104, 34); ctx.stroke();

      // Bogata chorągiew w kolorze armii ze złotym obszyciem
      ctx.fillStyle = accent;
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(108, 46);
      ctx.quadraticCurveTo(158, 36, 204, 58);
      ctx.lineTo(182, 102);
      ctx.lineTo(206, 142);
      ctx.quadraticCurveTo(154, 156, 108, 142);
      ctx.closePath();
      ctx.fill(); ctx.stroke();

      // Złoty orzeł / korona na szczycie drzewca
      ctx.fillStyle = '#fde047';
      ctx.beginPath(); ctx.arc(104, 28, 11, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      return;
    }

    if (rank === 'B') {
      // BOMBA / MINA / BECZKA PROCHU (zależnie od epoki!)
      if (themeId === 'napoleon') {
        // Dębowa beczka prochu z żelaznymi obręczami i płonącym lontem
        ctx.fillStyle = '#78350f';
        ctx.strokeStyle = '#1c1917';
        ctx.beginPath();
        ctx.ellipse(128, 175, 52, 68, 0, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 7;
        ctx.beginPath(); ctx.moveTo(79, 145); ctx.lineTo(177, 145); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(79, 202); ctx.lineTo(177, 202); ctx.stroke();
      } else if (themeId === 'scifi') {
        // Rdzeń plazmowy z pierścieniami magnetycznymi
        ctx.fillStyle = '#0f172a'; ctx.strokeStyle = accent; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(128, 165, 54, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath(); ctx.arc(128, 165, 26, 0, Math.PI * 2); ctx.fill();
      } else {
        // Żeliwna kolczasta kula minowa z iskrzącym lontem
        const bGrad = ctx.createRadialGradient(110, 145, 8, 128, 172, 62);
        bGrad.addColorStop(0, '#64748b'); bGrad.addColorStop(1, '#0f172a');
        ctx.fillStyle = bGrad;
        ctx.beginPath(); ctx.arc(128, 174, 54, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        // Kolce
        for (const ang of [-2.4, -1.57, -0.7, 0, 3.14]) {
          ctx.beginPath();
          ctx.moveTo(128 + Math.cos(ang) * 50, 174 + Math.sin(ang) * 50);
          ctx.lineTo(128 + Math.cos(ang) * 72, 174 + Math.sin(ang) * 72);
          ctx.stroke();
        }
      }
      // Płonąca iskra u góry
      ctx.fillStyle = '#f97316';
      ctx.beginPath(); ctx.arc(146, 92, 16, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath(); ctx.arc(146, 92, 8, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      return;
    }

    // --- SYLWETKA WOJOWNIKA / OFICERA (RZEŹBIONE POPIERSIE I UZBROJENIE JAK NA ZDJĘCIACH FIGUREK!) ---
    const rNum = Number(rank) || 4;
    const isHeavy = rNum >= 7 || rank === '3';

    // Peleryna w kolorze armii za plecami dla wyższych rang (7..10) oraz Szpiega (1)
    if (rNum >= 7 || rank === '1') {
      ctx.fillStyle = rank === '1' ? '#1e293b' : accent;
      ctx.beginPath();
      ctx.moveTo(86, 108);
      ctx.quadraticCurveTo(48, 175, 56, 252);
      ctx.lineTo(200, 252);
      ctx.quadraticCurveTo(208, 175, 170, 108);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    }

    // Nogi i ciężki pancerz / mundur tułowia
    ctx.fillStyle = grad;
    ctx.beginPath();
    const wShoulder = isHeavy ? 62 : 48;
    ctx.moveTo(86, 254);
    ctx.lineTo(94, 188);
    ctx.lineTo(128 - wShoulder, 124); // lewy bark
    ctx.quadraticCurveTo(128, 104, 128 + wShoulder, 124); // prawy bark
    ctx.lineTo(162, 188);
    ctx.lineTo(170, 254);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Szarfa / pas armii na piersi (żeby z daleka było widać przynależność Niebieski vs Czerwony!)
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.roundRect(92, 166, 72, 18, 5);
    ctx.fill(); ctx.stroke();

    // Naramienniki rzeźbione (jak u krasnoluda / rycerza / generała)
    if (isHeavy) {
      ctx.fillStyle = rNum >= 9 ? '#fbbf24' : grad;
      ctx.beginPath(); ctx.arc(128 - wShoulder + 4, 126, 20, Math.PI * 0.8, Math.PI * 2.1); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(128 + wShoulder - 4, 126, 20, Math.PI * 0.9, Math.PI * 2.2); ctx.fill(); ctx.stroke();
    }

    // Głowa
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(128, 84, 23, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();

    // Broda krasnoludzka dla Sapera (3) i Władcy (10) w trybie Fantasy!
    if (themeId === 'fantasy' && (rank === '3' || rank === '10' || rank === '8')) {
      ctx.fillStyle = th.statueLight;
      ctx.beginPath();
      ctx.moveTo(108, 92);
      ctx.lineTo(128, 138);
      ctx.lineTo(148, 92);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    }

    // --- NAKRYCIE GŁOWY ZALEŻNE OD EPOKI I RANGI ---
    ctx.fillStyle = rNum >= 9 ? '#fbbf24' : (themeId === 'ww2' ? '#4d5e42' : grad);
    if (themeId === 'napoleon' && rNum >= 8) {
      // Słynny kapelusz napoleoński (bikorn) z pióropuszem — jak na Twoim zdjęciu sztabowca!
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.moveTo(74, 76);
      ctx.quadraticCurveTo(128, 28, 182, 76);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath(); ctx.ellipse(134, 34, 9, 20, 0.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (themeId === 'ww2') {
      // Hełm stalowy M1 z gwiazdkami (jak na zdjęciu generała!)
      ctx.beginPath();
      ctx.arc(128, 78, 27, Math.PI, 0);
      ctx.lineTo(159, 82); ctx.lineTo(97, 82); ctx.closePath();
      ctx.fill(); ctx.stroke();
    } else if (rank === '1') {
      // Kaptur skrytobójcy / kapelusz szpiega
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.moveTo(94, 80); ctx.lineTo(128, 42); ctx.lineTo(162, 80); ctx.closePath();
      ctx.fill(); ctx.stroke();
    } else if (rank === '10') {
      // Wielka korona królewska / hełm skrzydlaty
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.moveTo(98, 68); ctx.lineTo(94, 36); ctx.lineTo(114, 52);
      ctx.lineTo(128, 28); ctx.lineTo(142, 52); ctx.lineTo(162, 36); ctx.lineTo(158, 68);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    } else {
      // Klasyczny szyszak rycerski / krasnoludzki z grzebieniem
      ctx.beginPath();
      ctx.arc(128, 76, 26, Math.PI, 0);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      if (rNum >= 6) {
        ctx.fillStyle = accent;
        ctx.beginPath(); ctx.ellipse(128, 42, 8, 16, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
    }

    // --- CHARAKTERYSTYCZNA BROŃ W DŁONIACH FIGURKI (CZYTELNA Z DALEKA!) ---
    ctx.strokeStyle = th.statueLight;
    ctx.fillStyle = th.statueMid;
    ctx.lineWidth = 6;

    if (rank === '2') {
      // ZWIADOWCA (2): Wielki refleksyjny łuk elficki (Fantasy) lub lornetka/szabla — dokładnie jak na zdjęciach łuczników!
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(162, 152, 68, -Math.PI * 0.44, Math.PI * 0.44);
      ctx.stroke();
      // Cięciwa i strzała
      ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(174, 86); ctx.lineTo(174, 218); ctx.stroke();
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(118, 152); ctx.lineTo(228, 152); ctx.stroke();
    } else if (rank === '3') {
      // SAPER (3): Wielki dwustronny kilof bojowy / topór saperski (jak u Twojego krasnoluda na 5. zdjęciu!)
      ctx.strokeStyle = '#92400e'; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(182, 245); ctx.lineTo(196, 62); ctx.stroke();
      ctx.fillStyle = '#cbd5e1'; ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(146, 82); ctx.quadraticCurveTo(196, 46, 238, 86);
      ctx.quadraticCurveTo(196, 74, 146, 82);
      ctx.fill(); ctx.stroke();
    } else if (rank === '1') {
      // SZPIEG (1): Zakrzywiony sztylet skrytobójcy ze szmaragdowym połyskiem
      ctx.strokeStyle = '#34d399'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(164, 178); ctx.quadraticCurveTo(202, 145, 198, 98); ctx.stroke();
    } else if (rNum >= 9) {
      // MARSZAŁEK / GENERAŁ (9-10): Wielki dwuręczny miecz królewski / buława + złota tarcza
      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(194, 248); ctx.lineTo(194, 34); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(172, 102); ctx.lineTo(216, 102); ctx.stroke();
    } else {
      // OFICEROWIE (4-8): Miecz / halabarda + tarcza rycerska z boku
      ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 6.5;
      ctx.beginPath(); ctx.moveTo(192, 246); ctx.lineTo(192, 54); ctx.stroke();
      // Tarcza na lewym ramieniu
      ctx.fillStyle = accent; ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(54, 134); ctx.lineTo(96, 134); ctx.lineTo(92, 196); ctx.lineTo(75, 218); ctx.lineTo(58, 196);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    }

    ctx.restore();
  }

  function getStandeeTexture(side, rank, def, hiddenEnemy, memoryKnown) {
    const key = `${activeThemeId}_${side}_${rank}_${hiddenEnemy ? 'hid' : 'vis'}_${memoryKnown ? 'mem' : '0'}`;
    if (standeeTexCache.has(key)) return standeeTexCache.get(key);

    const c = document.createElement('canvas');
    c.width = 256; c.height = 320;
    const ctx = c.getContext('2d');

    // Jeśli wróg został już wcześniej rozpoznany w walce (memoryKnown), rysujemy jego prawdziwą rzeźbę ze złotą poświatą!
    drawSculptedSilhouette(ctx, rank, activeThemeId, side, hiddenEnemy && !memoryKnown);

    // Okrągły, czytelny medalion z numerem rangi u samego dołu podstawy (jak na podstawkach gier bitewnych — nie zasłania rzeźby!)
    if (!hiddenEnemy || memoryKnown) {
      const mx = 128, my = 274;
      ctx.fillStyle = side === 'blue' ? '#1e3a8a' : '#7f1d1d';
      ctx.strokeStyle = memoryKnown ? '#fbbf24' : '#fde68a';
      ctx.lineWidth = memoryKnown ? 7 : 4.5;

      ctx.beginPath();
      ctx.roundRect(62, my - 26, 132, 50, 25);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fde047';
      ctx.font = '900 32px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${rank} • ${def.short}`, mx, my + 1);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 4;
    standeeTexCache.set(key, tex);
    return tex;
  }

  // Tworzy figurkę 3D na okrągłym, rzeźbionym postumencie (jak na Twoich grafikach figurek 2 i 5!)
  function createUnitPiece3D(unit, def, viewerSide, revealAll = false) {
    const th = getTheme();
    const root = new THREE.Group();
    const isBlue = unit.side === 'blue';
    const ringHex = isBlue ? 0x2563eb : 0xdc2626;

    // 1. Szeroka, fazowana czarno-złota podstawka figurki bitewnej (z wyraźnym odstępem od krawędzi pola!)
    const baseOuter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.38, 0.11, 24),
      new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.45, metalness: 0.4 })
    );
    baseOuter.position.y = 0.055;
    baseOuter.castShadow = true;
    baseOuter.receiveShadow = true;
    root.add(baseOuter);

    // Kolorowy pierścień frakcji na podstawce (Niebieski vs Czerwony)
    const teamRim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.29, 0.31, 0.13, 24),
      new THREE.MeshStandardMaterial({
        color: (unit.revealed && unit.side !== viewerSide) ? 0xfbbf24 : ringHex,
        roughness: 0.32,
        metalness: 0.5
      })
    );
    teamRim.position.y = 0.065;
    root.add(teamRim);

    // Kamienny bruk na wierzchu podstawki
    const stoneTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.26, 0.145, 20),
      new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.85 })
    );
    stoneTop.position.y = 0.072;
    root.add(stoneTop);

    // 2. Rzeźbiona sylwetka postaci (Standee 2.5D lekko pochylone pod kątem kamery — 100% czytelne i zero brzydkich kul z Blendera!)
    const hiddenEnemy = (unit.side !== viewerSide) && !revealAll;
    const tex = getStandeeTexture(unit.side, unit.rank, def, hiddenEnemy, !!unit.revealed);

    const figMat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      alphaTest: 0.08,
      side: THREE.DoubleSide
    });

    const figPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 1.08), figMat);
    figPlane.position.set(0, 0.61, 0.04);
    figPlane.rotation.x = -0.34; // idealnie zwrócone ku oczom gracza!
    root.add(figPlane);

    // Zapisujemy referencję, żeby w widoku 2D z góry położyć figurkę bardziej płasko, a podczas walki odsłonić jej prawdziwą rzeźbę!
    root.userData = {
      figPlane,
      unit,
      def,
      revealTrueSculpture: () => {
        const trueTex = getStandeeTexture(unit.side, unit.rank, def, false, true);
        figPlane.material.map = trueTex;
        figPlane.material.needsUpdate = true;
      }
    };

    return root;
  }

  function createRockObstacle3D() {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.9, flatShading: true });
    const peakMat = new THREE.MeshStandardMaterial({ color: 0xa8a29e, roughness: 0.75, flatShading: true });

    const r1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.38, 0), mat);
    r1.position.set(-0.05, 0.25, 0.04);
    r1.scale.set(1.0, 1.4, 0.95);
    r1.castShadow = true;

    const r2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.26, 0), peakMat);
    r2.position.set(0.18, 0.16, -0.12);
    r2.castShadow = true;

    g.add(r1, r2);
    return g;
  }

  function createBridgeTile3D() {
    const g = new THREE.Group();
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xa8a29e, roughness: 0.75 });
    const archMat = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.85 });

    const deck = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.1, 0.94), stoneMat);
    deck.position.y = 0.05;
    deck.receiveShadow = true;

    const railL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.22, 0.94), archMat);
    railL.position.set(-0.4, 0.15, 0);
    railL.castShadow = true;
    const railR = railL.clone(); railR.position.x = 0.4;

    g.add(deck, railL, railR);
    return g;
  }

  // Narożny kandelabr / pochodnia (klimat Szachów Czarodziejów z Harry'ego Pottera!)
  function createCornerBrazier3D() {
    const g = new THREE.Group();
    const bronze = new THREE.MeshStandardMaterial({ color: 0x92400e, metalness: 0.65, roughness: 0.35 });
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.55, 8), bronze);
    pillar.position.y = 0.22;
    pillar.castShadow = true;

    const flame = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.16, 0),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
    );
    flame.position.y = 0.62;
    g.add(pillar, flame);
    return g;
  }

  return {
    THEMES,
    getTheme,
    setThemeId,
    createUnitPiece3D,
    createRockObstacle3D,
    createBridgeTile3D,
    createCornerBrazier3D
  };
})();
