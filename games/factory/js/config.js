window.Factory = window.Factory || {};

window.Factory.GRID_SIZE = 42;
window.Factory.PYLON_LINK_RANGE = 7.2;
window.Factory.PYLON_POWER_RADIUS = 4.5;
window.Factory.GEN_POWER_RADIUS = 5.2;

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

// UWAGA: Maszyny z Etapów 1-4 (Przecinarka, Rotator, Rozdzielacz, Monter) mają powerMW: 0 (działają bez prądu!)
window.Factory.TOOLS = [
  {
    id: 'belt', name: 'Taśmociąg', icon: '➡️', key: '1', cat: 'logistics',
    costMatter: 1, costSteel: 0, size: '1x1', powerMW: 0, craftTime: 0, unlockedAtLvl: 1,
    hint: 'Transportuje surowce. Przeciągnij LPM od zielonego wyjścia maszyny aż do Rdzenia Bazy.'
  },
  {
    id: 'miner', name: 'Ekstraktor', icon: '⛏️', key: '2', cat: 'processing',
    costMatter: 18, costSteel: 0, size: '1x1', powerMW: 0, craftTime: 2.0, unlockedAtLvl: 1,
    hint: 'Postaw na złożu Kół, Kwadratów lub Barwników. Obróć [R], by zielony wylot kierował na taśmociąg!'
  },
  {
    id: 'cutter', name: 'Przecinarka', icon: '✂️', key: '3', cat: 'processing',
    costMatter: 35, costSteel: 0, size: '2x1', powerMW: 0, craftTime: 0.85, unlockedAtLvl: 2,
    hint: '2x1 (Bez prądu!). Wepnij taśmę w dowolny niebieski port IN z tyłu → z przodu wychodzi Lewa połówka (L) i Prawa połówka (P).'
  },
  {
    id: 'rotator', name: 'Rotator', icon: '🔄', key: '4', cat: 'processing',
    costMatter: 22, costSteel: 0, size: '1x1', powerMW: 0, craftTime: 0.5, unlockedAtLvl: 3,
    hint: 'Obraca kształt o 90° zgodnie z ruchem wskazówek zegara (IN z tyłu → OUT z przodu).'
  },
  {
    id: 'splitter', name: 'Rozdzielacz', icon: '🔀', key: '0', cat: 'logistics',
    costMatter: 16, costSteel: 0, size: '2x1', powerMW: 0, craftTime: 0.15, unlockedAtLvl: 2,
    hint: '2x1. Wepnij taśmę w dowolny niebieski port z tyłu → dzieli strumień na 2 przednie tory. Kliknij go na mapie, by ustawić Filtr!'
  },
  {
    id: 'merger', name: 'Monter', icon: '🧩', key: '5', cat: 'processing',
    costMatter: 45, costSteel: 0, size: '2x1', powerMW: 0, craftTime: 1.2, unlockedAtLvl: 4,
    hint: '2x1 (Bez prądu!). Podaj dwa fragmenty kształtów do lewego i prawego niebieskiego wlotu IN → wyjedzie sklejona hybryda.'
  },
  {
    id: 'tunnel_in', name: 'Tunel We', icon: '🚇', key: 'q', cat: 'logistics',
    costMatter: 25, costSteel: 0, size: '1x1', powerMW: 0, craftTime: 0, unlockedAtLvl: 4,
    hint: 'Przesyła surowce pod ziemią (nad innymi taśmami i nad Wyrwami!) do Tunelu Wyjściowego [E] w tej samej linii.'
  },
  {
    id: 'tunnel_out', name: 'Tunel Wy', icon: '🛤️', key: 'e', cat: 'logistics',
    costMatter: 25, costSteel: 0, size: '1x1', powerMW: 0, craftTime: 0, unlockedAtLvl: 4,
    hint: 'Odbiera przedmioty z Tunelu Wejściowego [Q] skierowanego w tę samą stronę.'
  },
  {
    id: 'buffer', name: 'Magazyn', icon: '📦', key: 'm', cat: 'logistics',
    costMatter: 55, costSteel: 2, size: '1x1', powerMW: 0, craftTime: 0.22, unlockedAtLvl: 6,
    hint: 'Magazyn Buforowy (40 szt.). Idealny do stabilizacji strumienia przy wyzwaniach przepustowości (szt./min).'
  },
  {
    id: 'bridge', name: 'Pomost', icon: '🌉', key: 'j', cat: 'logistics',
    costMatter: 15, costSteel: 1, size: '1x1', powerMW: 0, craftTime: 0, unlockedAtLvl: 6,
    hint: 'Stalowy Pomost: zakrywa czarną Wyrwę (z żółto-czarnymi pasami), pozwalając budować na niej taśmy.'
  },
  {
    id: 'pylon', name: 'Słup Sieci', icon: '🔌', key: 'p', cat: 'power',
    costMatter: 12, costSteel: 0, size: '1x1', powerMW: 0, craftTime: 0, unlockedAtLvl: 5,
    hint: 'Łączy Elektrownie przewodami (do 7 kratek) i zasila okoliczne maszyny w promieniu 4.5 pola.'
  },
  {
    id: 'geothermal', name: 'Geotermia', icon: '🌋', key: 'h', cat: 'power',
    costMatter: 95, costSteel: 0, size: '1x1', powerMW: -18, craftTime: 0, unlockedAtLvl: 5,
    hint: 'Postaw na pomarańczowej Szczelinie Geotermalnej! Daje darmowe, stałe +18 MW mocy do sieci.'
  },
  {
    id: 'synthesizer', name: 'Syntezator', icon: '⚗️', key: '8', cat: 'heavy',
    costMatter: 110, costSteel: 0, size: '2x1', powerMW: 10, craftTime: 2.4, unlockedAtLvl: 5,
    hint: '2x1 (Wymaga 10 MW ⚡). Lewy IN: Pełne Koło | Prawy IN: Pełny Kwadrat → Lewy OUT: Gwiazda ⭐ | Prawy OUT: Żużel ☣️.'
  },
  {
    id: 'landfill', name: 'Wysypisko', icon: '🗑️', key: 'v', cat: 'power',
    costMatter: 25, costSteel: 0, size: '1x1', powerMW: 0, craftTime: 0.35, unlockedAtLvl: 5,
    hint: 'Magazynuje do 100 szt. Żużla ☣️. Podłącz taśmę z przodu (OUT), by wypompować odpad do Spalarni.'
  },
  {
    id: 'incinerator', name: 'Spalarnia', icon: '🔥', key: 'c', cat: 'power',
    costMatter: 85, costSteel: 0, size: '1x1', powerMW: -28, craftTime: 0, unlockedAtLvl: 6,
    hint: 'Utylizuje Żużel ☣️ i wytwarza z niego +28 MW czystej energii elektrycznej!'
  },
  {
    id: 'generator', name: 'Reaktor ⭐', icon: '⚡', key: '9', cat: 'power',
    costMatter: 160, costSteel: 4, size: '1x1', powerMW: -75, craftTime: 0, unlockedAtLvl: 7,
    hint: 'Spala Gwiazdy ⭐ i zasila fabrykę potężną mocą +75 MW!'
  },
  {
    id: 'foundry', name: 'Kuźnia 2x2', icon: '🏭', key: 'f', cat: 'heavy',
    costMatter: 180, costSteel: 0, size: '2x2', powerMW: 22, craftTime: 3.4, unlockedAtLvl: 6,
    hint: 'Kuźnia 2x2 (22 MW ⚡). Wlot z każdego boku: Hybryda → +1 🔩 Stal | Gwiazda+Kryształ → +1 🔋 Ogniwo i +1 🔩 Stal. Odprowadź Żużel ☣️!'
  },
  {
    id: 'painter', name: 'Lakiernia', icon: '🎨', key: '6', cat: 'heavy',
    costMatter: 65, costSteel: 0, size: '2x1', powerMW: 6, craftTime: 1.5, unlockedAtLvl: 7,
    hint: '2x1 (6 MW ⚡). Lewy IN: Kształt | Prawy IN: Barwnik → Lewy OUT: Pomalowany kształt | Prawy OUT: Żużel ☣️.'
  },
  {
    id: 'mixer', name: 'Mieszalnik', icon: '🧪', key: '7', cat: 'heavy',
    costMatter: 75, costSteel: 0, size: '2x1', powerMW: 5, craftTime: 1.3, unlockedAtLvl: 8,
    hint: '2x1 (5 MW ⚡). Łączy dwa barwniki RGB z lewego i prawego wlotu w nowy kolor.'
  },
  {
    id: 'stacker', name: 'Piętrownik', icon: '📚', key: 'y', cat: 'heavy',
    costMatter: 140, costSteel: 6, size: '2x1', powerMW: 10, craftTime: 2.0, unlockedAtLvl: 9,
    hint: '2x1 (10 MW ⚡). Nakłada kształt z prawego IN jako GÓRNĄ WARSTWĘ na kształt bazowy z lewego IN!'
  },
  {
    id: 'ark', name: 'Arka 3x3', icon: '🚀', key: 'g', cat: 'heavy',
    costMatter: 500, costSteel: 20, size: '3x3', powerMW: 35, craftTime: 0, unlockedAtLvl: 10,
    hint: 'Stocznia Arki 3x3! Ukończ 3 Fazy konstrukcyjne, aby wykonać Skok Międzyplanetarny.'
  },
  {
    id: 'blueprint', name: 'Schemat', icon: '📐', key: 'z', cat: 'logistics',
    costMatter: 0, costSteel: 0, size: '1x1', powerMW: 0, craftTime: 0, unlockedAtLvl: 1, requiresTech: 'blueprints',
    hint: 'Zaznacz prostokąt LPM, aby skopiować układ maszyn, po czym kliknij LPM, by wkleić kopię (PPM czyści schowek).'
  },
  {
    id: 'delete', name: 'Rozbiórka', icon: '💥', key: 'x', cat: 'logistics',
    costMatter: 0, costSteel: 0, size: '1x1', powerMW: 0, craftTime: 0, unlockedAtLvl: 1,
    hint: 'Usuwa budynki (zwraca 50% kosztu) oraz kruszy Skały 🪨 po zbadaniu Świdrów Diamentowych.'
  }
];

window.Factory.TOOL_MAP = Object.fromEntries(window.Factory.TOOLS.map(t => [t.id, t]));

window.Factory.TECH_TREE = [
  { id: 'beltSpeed', branch: 'logistics', name: 'Napęd Magnetyczny Taśm', maxLvl: 6, baseCost: 25, costMult: 1.65, desc: 'Zwiększa prędkość taśmociągów o +0.28 kratki/s za poziom.' },
  { id: 'tunnelRange', branch: 'logistics', name: 'Głębokie Tunele Podziemne', maxLvl: 3, baseCost: 45, costMult: 1.9, desc: 'Zwiększa zasięg Tuneli z 5 na 8, 10 i 12 kratek.' },
  { id: 'smartSplitters', branch: 'logistics', name: 'Logika Filtrująca Rozdzielaczy', maxLvl: 1, baseCost: 55, costMult: 1, desc: 'Odblokowuje po kliknięciu Rozdzielacza tryby: Priorytet oraz Filtr Żużla ☣️.' },
  { id: 'blueprints', branch: 'logistics', name: 'Schematy Konstrukcyjne [Z]', maxLvl: 1, baseCost: 90, costMult: 1, desc: 'Odblokowuje kopiowanie i masowe wklejanie całych linii produkcyjnych.' },
  { id: 'minerSpeed', branch: 'industry', name: 'Głowice Wydobywcze Mk+', maxLvl: 5, baseCost: 30, costMult: 1.7, desc: 'Skraca cykl Ekstraktorów o 15%/poz. i od Poz. 2 kopie Kryształy 💎 bez prądu.' },
  { id: 'machineSpeed', branch: 'industry', name: 'Serwomotory Przemysłowe', maxLvl: 5, baseCost: 40, costMult: 1.75, desc: 'Skraca czas obróbki we wszystkich maszynach i Kuźni 2x2 o 13% za poziom.' },
  { id: 'rockDrill', branch: 'industry', name: 'Świdry Diamentowe do Skał', maxLvl: 1, baseCost: 50, costMult: 1, desc: 'Pozwala kruszyć głazy skalne 🪨 narzędziem Rozbiórki [X].' },
  { id: 'slagRecycling', branch: 'industry', name: 'Przetop Żużla w Kuźni 2x2', maxLvl: 1, baseCost: 130, costMult: 1, desc: 'Kuźnia 2x2 przetapia 2× ☣️ Żużel bezpośrednio na +8 🧱 Materii.' },
  { id: 'hubSize', branch: 'power', name: 'Rozbudowa Portów Rdzenia', maxLvl: 2, baseCost: 65, costMult: 2.1, desc: 'Powiększa fioletowy Rdzeń Bazy z 2x2 do 3x3 oraz 4x4 (więcej wlotów!).' },
  { id: 'gridEfficiency', branch: 'power', name: 'Nadprzewodniki Sieciowe', maxLvl: 4, baseCost: 50, costMult: 1.75, desc: 'Zwiększa moc MW wytwarzaną przez wszystkie Elektrownie o +15% za poziom.' },
  { id: 'fuelDuration', branch: 'power', name: 'Komory Dopalania Paliwa', maxLvl: 3, baseCost: 60, costMult: 1.8, desc: 'Wydłuża czas spalania paliwa w Reaktorach i Spalarniach o +25% za poziom.' },
  { id: 'orbitalUplink', branch: 'power', name: 'Łącze Kontraktów Orbitalnych', maxLvl: 1, baseCost: 75, costMult: 1, desc: 'Uruchamia dodatkowe Kontrakty Orbitalne z premiami Materii, Stali i Nauki.' }
];

const { makeQuad: q, makeShape: ms, fullLayer: fl } = window.Factory;

window.Factory.LEVELS = [
  { lvl: 1, mode: 'count', requiredCount: 30, title: 'Rozruch Wydobycia: Pełne Koła', sub: 'Postaw Ekstraktory [2] na złożu Kół i połącz taśmą [1] z fioletowym Rdzeniem', targetShape: ms(fl('circle', 'uncolored')) },
  { lvl: 2, mode: 'count', requiredCount: 45, title: 'Cięcie Laserowe: Prawe Połówki Kół', sub: 'Wepnij Koła w niebieski tył Przecinarki [3] i poprowadź PRAWY wylot do Rdzenia', targetShape: ms([q('circle'), q('circle'), null, null]) },
  { lvl: 3, mode: 'count', requiredCount: 60, title: 'Orientacja: Górne Połówki Kwadratów', sub: 'Przetnij Kwadrat w Przecinarce [3] i obróć połówkę w Rotatorze [4]', targetShape: ms([q('square'), null, null, q('square')]) },
  { lvl: 4, mode: 'rate', requiredRate: 10, holdSeconds: 20, title: 'Test Przepustowości: 10 Kół/min', sub: 'Utrzymaj dostawy min. 10 Pełnych Kół/min przez 20 sekund!', targetShape: ms(fl('circle', 'uncolored')) },
  { lvl: 5, mode: 'count', requiredCount: 80, title: 'Montaż Hybrydowy: Kwadrat + Koło', sub: 'Połącz Prawy Kwadrat i Lewe Koło w Monterze [5] (odblokowano też Prąd ⚡!)', targetShape: ms([q('square'), q('square'), q('circle'), q('circle')]) },
  { lvl: 6, mode: 'count', requiredCount: 75, title: 'Synteza Gwiezdna i Ciężka Kuźnia', sub: 'Zasil Syntezator [8] prądem z Geotermii [H] + Słupów [P] i odprowadź Żużel!', targetShape: ms(fl('star', 'uncolored')) },
  { lvl: 7, mode: 'count', requiredCount: 100, title: 'Przemysł Lakierniczy: Czerwone Gwiazdy', sub: 'Pomaluj Gwiazdy w zasilonej Lakierni [6] i spalaj Żużel w Spalarni [C]', targetShape: ms(fl('star', 'red')) },
  { lvl: 8, mode: 'rate', requiredRate: 14, holdSeconds: 25, title: 'Strumień Koloru: 14 Żółtych Kół/min', sub: 'Wymieszaj Czerwony + Zielony w Mieszalniku [7] i utrzymaj 14 szt./min', targetShape: ms(fl('circle', 'yellow')) },
  { lvl: 9, mode: 'count', requiredCount: 110, title: 'Inżynieria Warstwowa: Piętrownik [Y]', sub: 'Nałóż Czerwone Koło (prawy wlot) na Niebieski Kwadrat (lewy wlot)!', targetShape: ms(fl('square', 'blue'), fl('circle', 'red')) },
  { lvl: 10, mode: 'count', requiredCount: 120, title: 'Krystaliczne Ogniwa: Fiolet + Kryształ', sub: 'Odblokowano Stocznię Arki 3x3 [G]! Nałóż Kryształ 💎 na Fioletowy Kwadrat', targetShape: ms(fl('square', 'purple'), fl('crystal', 'cyan')) },
  { lvl: 11, mode: 'count', requiredCount: 140, title: 'Płyty Poszycia Orbitalnego', sub: 'Hybryda Żółto-Niebieska z Białą Gwiazdą na górnej warstwie', targetShape: ms([q('square', 'yellow'), q('square', 'yellow'), q('circle', 'blue'), q('circle', 'blue')], fl('star', 'white')) },
  { lvl: 12, mode: 'rate', requiredRate: 15, holdSeconds: 30, title: 'Finał Rdzenia: Złoto-Fioletowy Strumień', sub: 'Utrzymaj 15 szt./min przez 30s i ukończ 3 Fazy Stoczni Arki 3x3!', targetShape: ms([q('star', 'yellow'), q('star', 'yellow'), q('square', 'purple'), q('square', 'purple')], fl('crystal', 'white')) }
];

window.Factory.ARK_STAGES = [
  { stage: 1, title: 'Faza I: Szkielet i Poszycie Kadłuba', desc: 'Dostarcz do Stoczni 40× Płyt Poszycia (Prawa: Żółty Kwadrat, Lewa: Niebieskie Koło) oraz zgromadź 15 🔩 Stali.', mode: 'deliver', requiredItems: 40, steelCost: 15, cellsCost: 0, powerMW: 35, targetShape: ms([q('square', 'yellow'), q('square', 'yellow'), q('circle', 'blue'), q('circle', 'blue')]) },
  { stage: 2, title: 'Faza II: Komora Reaktora Skokowego', desc: 'Dostarcz do Stoczni 35× Rdzeni (Fioletowy Kwadrat + Niebieski Kryształ 💎 na górze) oraz zgromadź 25 🔋 Ogniw.', mode: 'deliver', requiredItems: 35, steelCost: 10, cellsCost: 25, powerMW: 60, targetShape: ms(fl('square', 'purple'), fl('crystal', 'blue')) },
  { stage: 3, title: 'Faza III: Sekwencja Rozruchu (60s)', desc: 'Zasil Stocznię mocą 120 MW (sprawność >= 90%) i utrzymaj dopływ Żółtych Gwiazd min. 12 szt./min przez 60s!', mode: 'ignition', requiredRate: 12, holdSeconds: 60, steelCost: 0, cellsCost: 0, powerMW: 120, targetShape: ms(fl('star', 'yellow')) }
];
