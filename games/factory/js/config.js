window.Factory = window.Factory || {};

window.Factory.GRID_SIZE = 44;
window.Factory.PYLON_LINK_RANGE = 7.2;
window.Factory.PYLON_POWER_RADIUS = 4.5;
window.Factory.GEN_POWER_RADIUS = 5.2;

// Parametry zbalansowanego, spokojniejszego tempa rozgrywki
window.Factory.PACE = {
  baseBeltSpeed: 0.75,      // kratki/s na Poz. 0 (czytelny ruch i realna przepustowość taśmy)
  beltSpeedPerLvl: 0.16,
  baseMinerCycle: 3.2,      // sekundy na 1 surowiec na Poz. 0
  minerCycleFactor: 0.90,   // -10% czasu cyklu za poziom
  machineCycleFactor: 0.90, // -10% czasu cyklu za poziom
  prestigeBonusPerCore: 0.20
};

window.Factory.DIRS = [
  { x: 0, y: -1, angle: 0 },             // 0: N (Góra)
  { x: 1, y: 0, angle: Math.PI / 2 },    // 1: E (Prawo)
  { x: 0, y: 1, angle: Math.PI },        // 2: S (Dół)
  { x: -1, y: 0, angle: -Math.PI / 2 }   // 3: W (Lewo)
];

window.Factory.COLOR_MAP = {
  uncolored: '#cbd5e1',
  red: '#ff4d4f',
  green: '#4ade80',
  blue: '#38bdf8',
  yellow: '#facc15',
  purple: '#c084fc',
  cyan: '#2dd4bf',
  white: '#ffffff'
};

window.Factory.COLOR_MIXES = {
  'red+green': 'yellow',   'green+red': 'yellow',
  'red+blue': 'purple',    'blue+red': 'purple',
  'green+blue': 'cyan',    'blue+green': 'cyan',
  'yellow+blue': 'white',  'blue+yellow': 'white',
  'purple+green': 'white', 'green+purple': 'white',
  'cyan+red': 'white',     'red+cyan': 'white'
};

window.Factory.makeQuad = function(type, color = 'uncolored') {
  return type ? { type, color } : null;
};

window.Factory.makeShape = function(bottomQuads, topQuads = null) {
  const cleanLayer = (arr) => {
    if (!Array.isArray(arr)) return null;
    const mapped = [0, 1, 2, 3].map(i => (arr[i] ? { type: arr[i].type, color: arr[i].color || 'uncolored' } : null));
    return mapped.some(Boolean) ? mapped : null;
  };
  const b = cleanLayer(bottomQuads) || [null, null, null, null];
  const t = cleanLayer(topQuads);
  return { bottom: b, top: t };
};

window.Factory.fullLayer = function(type, color = 'uncolored') {
  const q = window.Factory.makeQuad(type, color);
  return [{ ...q }, { ...q }, { ...q }, { ...q }];
};

// powerMW > 0  => maszyna WYMAGA zasilania z sieci MW, aby pracować.
// boostMW > 0  => maszyna działa na 100% BEZ prądu, a w zasięgu sieci pobiera boostMW i dostaje Doładowanie (+35%/+40% prędkości)!
window.Factory.TOOLS = [
  {
    id: 'belt', name: 'Taśmociąg', icon: '➡️', key: '1', cat: 'logistics',
    costMatter: 1, costSteel: 0, size: '1x1', powerMW: 0, boostMW: 0, craftTime: 0, unlockedAtLvl: 1,
    hint: 'Transportuje przedmioty ze stałą prędkością (0 MW). Ulepszysz go w Badaniach [T].'
  },
  {
    id: 'miner', name: 'Ekstraktor', icon: '⛏️', key: '2', cat: 'processing',
    costMatter: 20, costSteel: 0, size: '1x1', powerMW: 0, boostMW: 3, craftTime: 3.2, unlockedAtLvl: 1,
    hint: 'Wydobywa surowiec co 3.2s (bez prądu). W zasięgu sieci pobiera 3 MW i kopie o +40% szybciej (oraz wydobywa Kryształ 💎)!'
  },
  {
    id: 'cutter', name: 'Przecinarka', icon: '✂️', key: '3', cat: 'processing',
    costMatter: 38, costSteel: 0, size: '2x1', powerMW: 0, boostMW: 3, craftTime: 1.5, unlockedAtLvl: 2,
    hint: 'Cykl: 1.5s (bez prądu; z siecią 3 MW = +35% szybciej). Wlot z tyłu → Lewy przód: Lewa połówka (◐) | Prawy przód: Prawa połówka (◑).'
  },
  {
    id: 'rotator', name: 'Rotator', icon: '🔄', key: '4', cat: 'processing',
    costMatter: 24, costSteel: 0, size: '1x1', powerMW: 0, boostMW: 2, craftTime: 0.9, unlockedAtLvl: 3,
    hint: 'Cykl: 0.9s (z siecią 2 MW = +35% szybciej). Obraca kształt o 90° w prawo.'
  },
  {
    id: 'splitter', name: 'Rozdzielacz', icon: '🔀', key: '0', cat: 'logistics',
    costMatter: 18, costSteel: 0, size: '2x1', powerMW: 0, boostMW: 0, craftTime: 0.15, unlockedAtLvl: 2,
    hint: '2x1 (0 MW). Dzieli strumień na 2 przednie tory. Kliknij go na mapie, aby ustawić Priorytet lub Filtr Żużla ☣️!'
  },
  {
    id: 'merger', name: 'Monter', icon: '🧩', key: '5', cat: 'processing',
    costMatter: 50, costSteel: 0, size: '2x1', powerMW: 0, boostMW: 4, craftTime: 2.2, unlockedAtLvl: 4,
    hint: 'Cykl: 2.2s (z siecią 4 MW = +35% szybciej). Łączy połówki z lewego i prawego wlotu IN w jedną hybrydę.'
  },
  {
    id: 'tunnel_in', name: 'Tunel We', icon: '🚇', key: 'q', cat: 'logistics',
    costMatter: 28, costSteel: 0, size: '1x1', powerMW: 0, boostMW: 0, craftTime: 0, unlockedAtLvl: 4,
    hint: 'Przesyła przedmioty pod ziemią w kierunku strzałki ⟫ do Tunelu Wyjściowego [E] (ustaw oba w tym samym kierunku!).'
  },
  {
    id: 'tunnel_out', name: 'Tunel Wy', icon: '🛤️', key: 'e', cat: 'logistics',
    costMatter: 28, costSteel: 0, size: '1x1', powerMW: 0, boostMW: 0, craftTime: 0, unlockedAtLvl: 4,
    hint: 'Odbiera przedmioty z Tunelu Wejściowego [Q] skierowanego w tę samą stronę.'
  },
  {
    id: 'buffer', name: 'Magazyn', icon: '📦', key: 'm', cat: 'logistics',
    costMatter: 60, costSteel: 2, size: '1x1', powerMW: 0, boostMW: 0, craftTime: 0.3, unlockedAtLvl: 6,
    hint: 'Magazyn Buforowy (40 szt.). Wyrównuje dostawy przy wyzwaniach przepustowości (szt./min).'
  },
  {
    id: 'bridge', name: 'Pomost', icon: '🌉', key: 'j', cat: 'logistics',
    costMatter: 18, costSteel: 1, size: '1x1', powerMW: 0, boostMW: 0, craftTime: 0, unlockedAtLvl: 6,
    hint: 'Stalowy Pomost: przykrywa czarną Wyrwę, pozwalając prowadzić po niej taśmy i budować maszyny.'
  },
  {
    id: 'pylon', name: 'Słup Sieci', icon: '🔌', key: 'p', cat: 'power',
    costMatter: 14, costSteel: 0, size: '1x1', powerMW: 0, boostMW: 0, craftTime: 0, unlockedAtLvl: 5,
    hint: 'Łączy Elektrownie przewodami (do 7 kratek) i zasila/doładowuje maszyny w promieniu 4.5 pola.'
  },
  {
    id: 'geothermal', name: 'Geotermia', icon: '🌋', key: 'h', cat: 'power',
    costMatter: 100, costSteel: 0, size: '1x1', powerMW: -18, boostMW: 0, craftTime: 0, unlockedAtLvl: 5,
    hint: 'Stawiana na pomarańczowej Szczelinie Geotermalnej! Wytwarza stałe, darmowe +18 MW energii.'
  },
  {
    id: 'synthesizer', name: 'Syntezator', icon: '⚗️', key: '8', cat: 'heavy',
    costMatter: 125, costSteel: 0, size: '2x1', powerMW: 12, boostMW: 0, craftTime: 3.8, unlockedAtLvl: 5,
    hint: 'Wymaga 12 MW ⚡ (Cykl: 3.8s). Lewy IN (⚪): Pełne Koło + Prawy IN (⬜): Pełny Kwadrat → Lewy OUT: Gwiazda ⭐ | Prawy OUT: Żużel ☣️.'
  },
  {
    id: 'landfill', name: 'Wysypisko', icon: '🗑️', key: 'v', cat: 'power',
    costMatter: 28, costSteel: 0, size: '1x1', powerMW: 0, boostMW: 0, craftTime: 0.45, unlockedAtLvl: 5,
    hint: 'Mieści do 100 ☣️ Żużla (100/100 wywołuje skażenie -50% prędkości wokół!). Wyprowadź odpad z przodu do Spalarni.'
  },
  {
    id: 'incinerator', name: 'Spalarnia', icon: '🔥', key: 'c', cat: 'power',
    costMatter: 95, costSteel: 0, size: '1x1', powerMW: -28, boostMW: 0, craftTime: 0, unlockedAtLvl: 6,
    hint: 'Spala toksyczny Żużel ☣️ (16s na beczkę) i generuje +28 MW mocy do sieci!'
  },
  {
    id: 'generator', name: 'Reaktor ⭐', icon: '⚡', key: '9', cat: 'power',
    costMatter: 180, costSteel: 4, size: '1x1', powerMW: -75, boostMW: 0, craftTime: 0, unlockedAtLvl: 7,
    hint: 'Spala Gwiazdy ⭐ (20s, lub 34s z Kryształem 💎) i oddaje potężne +75 MW mocy!'
  },
  {
    id: 'foundry', name: 'Kuźnia 2x2', icon: '🏭', key: 'f', cat: 'heavy',
    costMatter: 200, costSteel: 0, size: '2x2', powerMW: 24, boostMW: 0, craftTime: 5.0, unlockedAtLvl: 6,
    hint: 'Wymaga 24 MW ⚡ (Cykl: 5.0s). Wlot z każdego boku: Hybryda → +1 🔩 Stal | Gwiazda+Kryształ → +1 🔋 Ogniwo i +1 🔩 Stal. Odprowadź Żużel ☣️!'
  },
  {
    id: 'painter', name: 'Lakiernia', icon: '🎨', key: '6', cat: 'heavy',
    costMatter: 75, costSteel: 0, size: '2x1', powerMW: 8, boostMW: 0, craftTime: 2.6, unlockedAtLvl: 7,
    hint: 'Wymaga 8 MW ⚡ (Cykl: 2.6s). Lewy IN: Kształt + Prawy IN (💧): Barwnik → Lewy OUT: Pomalowany kształt | Prawy OUT: Żużel ☣️.'
  },
  {
    id: 'mixer', name: 'Mieszalnik', icon: '🧪', key: '7', cat: 'heavy',
    costMatter: 85, costSteel: 0, size: '2x1', powerMW: 6, boostMW: 0, craftTime: 2.2, unlockedAtLvl: 8,
    hint: 'Wymaga 6 MW ⚡ (Cykl: 2.2s). Miesza dwa barwniki RGB z lewego i prawego wlotu w nowy kolor.'
  },
  {
    id: 'stacker', name: 'Piętrownik', icon: '📚', key: 'y', cat: 'heavy',
    costMatter: 155, costSteel: 6, size: '2x1', powerMW: 12, boostMW: 0, craftTime: 3.2, unlockedAtLvl: 9,
    hint: 'Wymaga 12 MW ⚡ (Cykl: 3.2s). Nakłada kształt z prawego IN [2] jako górną warstwę na podstawę z lewego IN [1].'
  },
  {
    id: 'ark', name: 'Arka 3x3', icon: '🚀', key: 'g', cat: 'heavy',
    costMatter: 550, costSteel: 22, size: '3x3', powerMW: 35, boostMW: 0, craftTime: 0, unlockedAtLvl: 10,
    hint: 'Monumentalna Stocznia Arki 3x3! Ukończ 3 Fazy konstrukcyjne, aby wykonać Skok Międzyplanetarny.'
  },
  {
    id: 'blueprint', name: 'Schemat', icon: '📐', key: 'z', cat: 'logistics',
    costMatter: 0, costSteel: 0, size: '1x1', powerMW: 0, boostMW: 0, craftTime: 0, unlockedAtLvl: 1, requiresTech: 'blueprints',
    hint: 'Zaznacz prostokąt LPM, aby skopiować moduł fabryki, po czym kliknij LPM, by go powielić (PPM czyści schowek).'
  },
  {
    id: 'delete', name: 'Rozbiórka', icon: '💥', key: 'x', cat: 'logistics',
    costMatter: 0, costSteel: 0, size: '1x1', powerMW: 0, boostMW: 0, craftTime: 0, unlockedAtLvl: 1,
    hint: 'Usuwa budynki (zwraca 50% kosztu) oraz kruszy Głazy Skalne 🪨 po zbadaniu Świdrów Diamentowych.'
  }
];

window.Factory.TOOL_MAP = Object.fromEntries(window.Factory.TOOLS.map(t => [t.id, t]));

// Zbalansowane koszty Badań (rozwój rozłożony na całą kampanię zamiast wymaksowania w kilka minut)
window.Factory.TECH_TREE = [
  { id: 'beltSpeed', branch: 'logistics', name: 'Napęd Magnetyczny Taśm', maxLvl: 6, baseCost: 45, costMult: 1.9, desc: 'Zwiększa prędkość wszystkich taśmociągów o +0.16 kratki/s za poziom.' },
  { id: 'tunnelRange', branch: 'logistics', name: 'Głębokie Tunele Podziemne', maxLvl: 3, baseCost: 75, costMult: 2.1, desc: 'Zwiększa zasięg Tuneli Podziemnych z 5 na 8, 10 i 12 kratek.' },
  { id: 'smartSplitters', branch: 'logistics', name: 'Logika Filtrująca Rozdzielaczy', maxLvl: 1, baseCost: 90, costMult: 1, desc: 'Odblokowuje po kliknięciu Rozdzielacza tryby: Priorytet Lewo oraz Filtr Żużla ☣️.' },
  { id: 'blueprints', branch: 'logistics', name: 'Schematy Konstrukcyjne [Z]', maxLvl: 1, baseCost: 160, costMult: 1, desc: 'Odblokowuje kopiowanie i masowe wklejanie całych linii produkcyjnych.' },

  { id: 'minerSpeed', branch: 'industry', name: 'Głowice Wydobywcze Mk+', maxLvl: 5, baseCost: 55, costMult: 1.95, desc: 'Skraca cykl wydobycia Ekstraktorów o 10%/poz. i od Poz. 2 kopie Kryształy 💎 bez prądu.' },
  { id: 'machineSpeed', branch: 'industry', name: 'Serwomotory Przemysłowe', maxLvl: 5, baseCost: 70, costMult: 1.95, desc: 'Skraca czas cyklu obróbki we wszystkich maszynach i Kuźni 2x2 o 10% za poziom.' },
  { id: 'rockDrill', branch: 'industry', name: 'Świdry Diamentowe do Skał', maxLvl: 1, baseCost: 85, costMult: 1, desc: 'Pozwala kruszyć głazy skalne 🪨 narzędziem Rozbiórki [X].' },
  { id: 'slagRecycling', branch: 'industry', name: 'Przetop Żużla w Kuźni 2x2', maxLvl: 1, baseCost: 220, costMult: 1, desc: 'Kuźnia 2x2 przetapia 2× ☣️ Żużel bezpośrednio na +8 🧱 czystej Materii.' },

  { id: 'hubSize', branch: 'power', name: 'Rozbudowa Portów Rdzenia', maxLvl: 2, baseCost: 120, costMult: 2.3, desc: 'Powiększa fioletowy Rdzeń Bazy z 2x2 do 3x3 oraz 4x4 (aż 16 portów wlotowych!).' },
  { id: 'gridEfficiency', branch: 'power', name: 'Nadprzewodniki Sieciowe', maxLvl: 4, baseCost: 80, costMult: 1.9, desc: 'Zwiększa moc MW wytwarzaną przez wszystkie Elektrownie o +15% za poziom.' },
  { id: 'fuelDuration', branch: 'power', name: 'Komory Dopalania Paliwa', maxLvl: 3, baseCost: 95, costMult: 2.0, desc: 'Wydłuża czas spalania paliwa w Reaktorach i Spalarniach o +25% za poziom.' },
  { id: 'orbitalUplink', branch: 'power', name: 'Łącze Kontraktów Orbitalnych', maxLvl: 1, baseCost: 130, costMult: 1, desc: 'Uruchamia cykliczne Kontrakty Orbitalne z premiami Materii, Stali i Nauki.' }
];

const { makeQuad: q, makeShape: ms, fullLayer: fl } = window.Factory;

// 12 Etapów z jasną podpowiedzią receptury (recipeHint) wyświetlaną bezpośrednio w karcie Celu!
window.Factory.LEVELS = [
  {
    lvl: 1, mode: 'count', requiredCount: 35,
    title: 'Rozruch Wydobycia: Pełne Koła',
    sub: 'Podłącz 2–4 Ekstraktory na złożu Kół do fioletowego Rdzenia',
    recipeHint: '🧪 <b>Jak uzyskać:</b> Postaw ⛏️ Ekstraktory [2] na ⚪ Złożu Kół i połącz ➡️ Taśmociągiem [1] z Rdzeniem Bazy.',
    targetShape: ms(fl('circle', 'uncolored'))
  },
  {
    lvl: 2, mode: 'count', requiredCount: 65,
    title: 'Cięcie Laserowe: Prawe Połówki Kół',
    sub: 'Odblokowano Przecinarkę [3] oraz Rozdzielacz [0]',
    recipeHint: '🧪 <b>Receptura:</b> ⚪ Pełne Koło → niebieski tył ✂️ Przecinarki [3] → odbierz <b>PRAWY</b> zielony wylot (◑).',
    targetShape: ms([q('circle'), q('circle'), null, null])
  },
  {
    lvl: 3, mode: 'count', requiredCount: 95,
    title: 'Orientacja: Górne Połówki Kwadratów',
    sub: 'Przetnij Kwadrat i obróć połówkę o 90° w Rotatorze [4]',
    recipeHint: '🧪 <b>Receptura:</b> ⬜ Kwadrat → ✂️ Przecinarka [3] (lewy wylot ◐ daje obrót po 1× 🔄 Rotatorze [4], prawy ◑ po 3×).',
    targetShape: ms([q('square'), null, null, q('square')])
  },
  {
    lvl: 4, mode: 'rate', requiredRate: 12, holdSeconds: 30,
    title: 'Test Przepustowości: 12 Kół/min',
    sub: 'Utrzymaj dostawy min. 12 Pełnych Kół/min przez 30 sekund!',
    recipeHint: '🧪 <b>Wskazówka:</b> 1 Ekstraktor kopie ~18 szt./min, a taśma niesie ~45/min — rozbuduj kopalnię do min. 2–3 linii!',
    targetShape: ms(fl('circle', 'uncolored'))
  },
  {
    lvl: 5, mode: 'count', requiredCount: 130,
    title: 'Montaż Hybrydowy: Kwadrat + Koło',
    sub: 'Odblokowano Monter [5], Sieć MW [P], Geotermię [H] i Syntezator [8]',
    recipeHint: '🧪 <b>Receptura:</b> Prawa połówka ⬜ Kwadratu + Lewa połówka ⚪ Koła → dwa tylne wloty 🧩 Montera [5].',
    targetShape: ms([q('square'), q('square'), q('circle'), q('circle')])
  },
  {
    lvl: 6, mode: 'count', requiredCount: 120,
    title: 'Synteza Gwiezdna i Ciężka Kuźnia',
    sub: 'Zasil Syntezator [8] prądem i odbierz toksyczny Żużel ☣️!',
    recipeHint: '🧪 <b>Synteza Gwiezdna:</b> ⚪ Pełne Koło (Lewy IN) + ⬜ Pełny Kwadrat (Prawy IN) w zasilonym ⚡ ⚗️ Syntezatorze [8] → Lewy OUT: ⭐ Gwiazda | Prawy OUT: ☣️ Żużel (odprowadź do 🗑️ Wysypiska [V] lub 🔥 Spalarni [C]!).',
    targetShape: ms(fl('star', 'uncolored'))
  },
  {
    lvl: 7, mode: 'count', requiredCount: 160,
    title: 'Przemysł Lakierniczy: Czerwone Gwiazdy',
    sub: 'Pomaluj Gwiazdy w Lakierni [6] i spalaj Żużel na prąd w Spalarni [C]',
    recipeHint: '🧪 <b>Receptura:</b> ⭐ Gwiazda (Lewy IN) + 🔴 Czerwony Barwnik (Prawy IN) w zasilonej 🎨 Lakierni [6] (odprowadź ☣️ Żużel z prawego OUT!).',
    targetShape: ms(fl('star', 'red'))
  },
  {
    lvl: 8, mode: 'rate', requiredRate: 15, holdSeconds: 35,
    title: 'Strumień Koloru: 15 Żółtych Kół/min',
    sub: 'Wymieszaj barwy i utrzymaj przepływ 15 szt./min przez 35 sekund',
    recipeHint: '🧪 <b>Receptura:</b> 🔴 Czerwony + 🟢 Zielony w 🧪 Mieszalniku [7] = 🟡 Żółty Barwnik → połącz z ⚪ Kołem w 🎨 Lakierni [6]. Użyj 📦 Magazynów [M] do stabilizacji zrzutu!',
    targetShape: ms(fl('circle', 'yellow'))
  },
  {
    lvl: 9, mode: 'count', requiredCount: 180,
    title: 'Inżynieria Warstwowa: Piętrownik [Y]',
    sub: 'Buduj komponenty dwuwarstwowe i wytapiaj Stal 🔩 w Kuźni 2x2',
    recipeHint: '🧪 <b>Receptura:</b> 🔵 Niebieski Kwadrat (Lewy IN [1] — dół) + 🔴 Czerwone Koło (Prawy IN [2] — góra) w zasilonym 📚 Piętrowniku [Y].',
    targetShape: ms(fl('square', 'blue'), fl('circle', 'red'))
  },
  {
    lvl: 10, mode: 'count', requiredCount: 210,
    title: 'Krystaliczne Ogniwa: Fiolet + Kryształ',
    sub: 'Odblokowano Stocznię Arki 3x3 [G]! Czas na produkcję Ogniw 🔋',
    recipeHint: '🧪 <b>Receptura:</b> 🟣 Fioletowy Kwadrat (🔴+🔵 → Lakiernia) na Lewy IN [1] + 💎 Kryształ (zasilony Ekstraktor) na Prawy IN [2] w 📚 Piętrowniku [Y].',
    targetShape: ms(fl('square', 'purple'), fl('crystal', 'cyan'))
  },
  {
    lvl: 11, mode: 'count', requiredCount: 240,
    title: 'Płyty Poszycia Orbitalnego',
    sub: 'Złożony pancerz hybrydowy z Białą Gwiazdą na górnej warstwie',
    recipeHint: '🧪 <b>Receptura:</b> Dół [1]: Hybryda (Prawy 🟡 Kwadrat + Lewe 🔵 Koło) + Góra [2]: ⚪ Biała Gwiazda (🟡 Żółty + 🔵 Niebieski = Biały Barwnik).',
    targetShape: ms([q('square', 'yellow'), q('square', 'yellow'), q('circle', 'blue'), q('circle', 'blue')], fl('star', 'white'))
  },
  {
    lvl: 12, mode: 'rate', requiredRate: 18, holdSeconds: 45,
    title: 'Finał Rdzenia: Złoto-Fioletowy Strumień',
    sub: 'Utrzymaj 18 szt./min przez 45s oraz ukończ 3 Fazy Stoczni Arki 3x3!',
    recipeHint: '🧪 <b>Receptura:</b> Dół [1]: Prawa 🟡 Gwiazda + Lewy 🟣 Kwadrat | Góra [2]: ⚪ Biały Kryształ 💎 (pomalowany Białym Barwnikiem).',
    targetShape: ms([q('star', 'yellow'), q('star', 'yellow'), q('square', 'purple'), q('square', 'purple')], fl('crystal', 'white'))
  }
];

window.Factory.ARK_STAGES = [
  {
    stage: 1,
    title: 'Faza I: Szkielet i Poszycie Kadłuba',
    desc: 'Dostarcz do Stoczni 45× Płyt Poszycia (Prawa: Żółty Kwadrat, Lewa: Niebieskie Koło) oraz zgromadź 18 🔩 Stali z Kuźni 2x2.',
    mode: 'deliver', requiredItems: 45, steelCost: 18, cellsCost: 0, powerMW: 35,
    targetShape: ms([q('square', 'yellow'), q('square', 'yellow'), q('circle', 'blue'), q('circle', 'blue')])
  },
  {
    stage: 2,
    title: 'Faza II: Komora Reaktora Skokowego',
    desc: 'Dostarcz do Stoczni 40× Rdzeni (Baza: Fioletowy Kwadrat + Góra: Niebieski Kryształ 💎) oraz zgromadź 28 🔋 Ogniw z Kuźni 2x2.',
    mode: 'deliver', requiredItems: 40, steelCost: 12, cellsCost: 28, powerMW: 65,
    targetShape: ms(fl('square', 'purple'), fl('crystal', 'blue'))
  },
  {
    stage: 3,
    title: 'Faza III: Sekwencja Rozruchu (60s)',
    desc: 'Zasil Stocznię mocą 120 MW (sprawność sieci >= 90%) i utrzymaj dopływ Żółtych Gwiazd min. 12 szt./min przez 60 sekund!',
    mode: 'ignition', requiredRate: 12, holdSeconds: 60, steelCost: 0, cellsCost: 0, powerMW: 120,
    targetShape: ms(fl('star', 'yellow'))
  }
];
