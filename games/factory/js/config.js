window.Factory = window.Factory || {};

window.Factory.GRID_SIZE = 42;
window.Factory.PYLON_LINK_RANGE = 7.2;   // Zasięg łączenia przewodów między słupami/elektrowniami
window.Factory.PYLON_POWER_RADIUS = 4.5; // Promień zasilania maszyn wokół słupa
window.Factory.GEN_POWER_RADIUS = 5.2;   // Promień zasilania wokół elektrowni

window.Factory.DIRS = [
  { x: 0, y: -1, angle: 0 },             // 0: N (Góra)
  { x: 1, y: 0, angle: Math.PI / 2 },    // 1: E (Prawo)
  { x: 0, y: 1, angle: Math.PI },        // 2: S (Dół)
  { x: -1, y: 0, angle: -Math.PI / 2 }   // 3: W (Lewo)
];

window.Factory.COLOR_MAP = {
  uncolored: '#9ea7b3',
  red: '#ff4d4f',
  green: '#52c41a',
  blue: '#1890ff',
  yellow: '#fadb14',
  purple: '#a855f7',
  cyan: '#13c2c2',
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

// Tworzenie pojedynczej ćwiartki i pełnego 2-warstwowego kształtu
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

// Katalog wszystkich narzędzi i budynków (jedno źródło prawdy dla UI, inputu, symulacji i renderera)
window.Factory.TOOLS = [
  {
    id: 'belt', name: 'Taśmociąg', icon: '➡️', key: '1', cat: 'logistics',
    costMatter: 1, costSteel: 0, size: '1x1', powerMW: 0, craftTime: 0, unlockedAtLvl: 1,
    hint: 'Transportuje surowce. Przeciągnij LPM, aby zbudować całą linię. W zasięgu sieci ⚡ działa o 25% szybciej.'
  },
  {
    id: 'miner', name: 'Ekstraktor', icon: '⛏️', key: '2', cat: 'processing',
    costMatter: 18, costSteel: 0, size: '1x1', powerMW: 0, craftTime: 2.0, unlockedAtLvl: 1,
    hint: 'Wydobywa Kształty, Barwniki oraz Kryształy 💎 (Kryształ wymaga zasilania ⚡ lub Ekstraktorów Poz. 2). Pod prądem +60% szybciej!'
  },
  {
    id: 'cutter', name: 'Przecinarka', icon: '✂️', key: '3', cat: 'processing',
    costMatter: 35, costSteel: 0, size: '2x1', powerMW: 2, craftTime: 0.85, unlockedAtLvl: 2,
    hint: 'Maszyna 2x1 (Cykl: 0.85s). Wlot w lewy kafel → wyrzuca Lewą połówkę (lewy tor) i Prawą połówkę (prawy tor).'
  },
  {
    id: 'rotator', name: 'Rotator', icon: '🔄', key: '4', cat: 'processing',
    costMatter: 22, costSteel: 0, size: '1x1', powerMW: 0, craftTime: 0.5, unlockedAtLvl: 3,
    hint: 'Obraca kształt (razem z górną warstwą) o 90° w prawo (Cykl: 0.5s).'
  },
  {
    id: 'splitter', name: 'Rozdzielacz', icon: '🔀', key: '0', cat: 'logistics',
    costMatter: 16, costSteel: 0, size: '2x1', powerMW: 0, craftTime: 0.15, unlockedAtLvl: 2,
    hint: 'Maszyna 2x1. Rozdziela strumień na 2 tory. Kliknij wybudowany Rozdzielacz, aby ustawić Priorytet lub Filtr Żużla ☣️!'
  },
  {
    id: 'merger', name: 'Monter', icon: '🧩', key: '5', cat: 'processing',
    costMatter: 45, costSteel: 0, size: '2x1', powerMW: 3, craftTime: 1.2, unlockedAtLvl: 4,
    hint: 'Maszyna 2x1 (Cykl: 1.2s). Skleja części kształtów z lewego i prawego wlotu w jedną hybrydę.'
  },
  {
    id: 'tunnel_in', name: 'Tunel We', icon: '🚇', key: 'q', cat: 'logistics',
    costMatter: 25, costSteel: 0, size: '1x1', powerMW: 0, craftTime: 0, unlockedAtLvl: 4,
    hint: 'Przesyła przedmioty pod ziemią (nad taśmami i rozpadlinami) do Tunelu Wyjściowego w tej samej linii.'
  },
  {
    id: 'tunnel_out', name: 'Tunel Wy', icon: '🛤️', key: 'e', cat: 'logistics',
    costMatter: 25, costSteel: 0, size: '1x1', powerMW: 0, craftTime: 0, unlockedAtLvl: 4,
    hint: 'Odbiera przedmioty z Tunelu Wejściowego ustawionego w tym samym kierunku.'
  },
  {
    id: 'buffer', name: 'Magazyn', icon: '📦', key: 'm', cat: 'logistics',
    costMatter: 55, costSteel: 2, size: '1x1', powerMW: 0, craftTime: 0.22, unlockedAtLvl: 6,
    hint: 'Magazyn Buforowy (mieści 40 szt.). Wyrównuje dostawy przy wyzwaniach przepustowości (szt./min).'
  },
  {
    id: 'bridge', name: 'Pomost', icon: '🌉', key: 'j', cat: 'logistics',
    costMatter: 15, costSteel: 1, size: '1x1', powerMW: 0, craftTime: 0, unlockedAtLvl: 6,
    hint: 'Stalowy Pomost: pozwala zabudować Toksyczną Rozpadlinę / Bagno, aby poprowadzić po nim taśmy i maszyny.'
  },
  {
    id: 'pylon', name: 'Słup Sieci', icon: '🔌', key: 'p', cat: 'power',
    costMatter: 12, costSteel: 0, size: '1x1', powerMW: 0, craftTime: 0, unlockedAtLvl: 5,
    hint: 'Łączy elektrownie w jedną Sieć MW (zasięg linku: 7 pól) i zasila okoliczne maszyny (promień: 4.5 pola).'
  },
  {
    id: 'geothermal', name: 'Geotermia', icon: '🌋', key: 'h', cat: 'power',
    costMatter: 95, costSteel: 0, size: '1x1', powerMW: -18, craftTime: 0, unlockedAtLvl: 5,
    hint: 'Stawiana wyłącznie na Szczelinie Termalnej! Generuje stałe, darmowe +18 MW mocy do sieci.'
  },
  {
    id: 'synthesizer', name: 'Syntezator', icon: '⚗️', key: '8', cat: 'heavy',
    costMatter: 110, costSteel: 0, size: '2x1', powerMW: 10, craftTime: 2.4, unlockedAtLvl: 5,
    hint: '2x1 (Wymaga 10 MW, cykl 2.4s). Lewy wlot: Pełne Koło | Prawy: Pełny Kwadrat → Lewy wylot: Gwiazda ⭐ | Prawy: Żużel ☣️.'
  },
  {
    id: 'landfill', name: 'Wysypisko', icon: '🗑️', key: 'v', cat: 'power',
    costMatter: 25, costSteel: 0, size: '1x1', powerMW: 0, craftTime: 0.35, unlockedAtLvl: 5,
    hint: 'Składuje do 100 szt. Żużla ☣️ (100/100 wywołuje skażenie!). Podłącz taśmę z przodu, by wypompować odpad do Spalarni.'
  },
  {
    id: 'incinerator', name: 'Spalarnia', icon: '🔥', key: 'c', cat: 'power',
    costMatter: 85, costSteel: 0, size: '1x1', powerMW: -28, craftTime: 0, unlockedAtLvl: 6,
    hint: 'Niszczy Żużel ☣️ (1 beczka = 14s pracy) i oddaje do sieci energetycznej +28 MW mocy!'
  },
  {
    id: 'generator', name: 'Reaktor ⭐', icon: '⚡', key: '9', cat: 'power',
    costMatter: 160, costSteel: 4, size: '1x1', powerMW: -75, craftTime: 0, unlockedAtLvl: 7,
    hint: 'Spala kształty zawierające Gwiazdę ⭐ (18s, lub 30s z Kryształem 💎) i generuje potężne +75 MW!'
  },
  {
    id: 'foundry', name: 'Kuźnia 2x2', icon: '🏭', key: 'f', cat: 'heavy',
    costMatter: 180, costSteel: 0, size: '2x2', powerMW: 22, craftTime: 3.4, unlockedAtLvl: 6,
    hint: 'Kuźnia 2x2 (22 MW, cykl 3.4s). Wloty z dowolnego boku: Hybryda → +1 🔩 Stal | Gwiazda+Kryształ → +1 🔋 Ogniwo i +1 🔩 Stal. Odprowadź Żużel ☣️ z portu!'
  },
  {
    id: 'painter', name: 'Lakiernia', icon: '🎨', key: '6', cat: 'heavy',
    costMatter: 65, costSteel: 0, size: '2x1', powerMW: 6, craftTime: 1.5, unlockedAtLvl: 7,
    hint: '2x1 (6 MW, cykl 1.5s). Lewy wlot: Kształt | Prawy: Barwnik → Lewy wylot: Pomalowany kształt | Prawy: Żużel ☣️.'
  },
  {
    id: 'mixer', name: 'Mieszalnik', icon: '🧪', key: '7', cat: 'heavy',
    costMatter: 75, costSteel: 0, size: '2x1', powerMW: 5, craftTime: 1.3, unlockedAtLvl: 8,
    hint: '2x1 (5 MW, cykl 1.3s). Łączy 2 barwniki RGB z lewego i prawego wlotu w nowy kolor (Żółty, Fiolet, Cyan, Biały).'
  },
  {
    id: 'stacker', name: 'Piętrownik', icon: '📚', key: 'y', cat: 'heavy',
    costMatter: 140, costSteel: 6, size: '2x1', powerMW: 10, craftTime: 2.0, unlockedAtLvl: 9,
    hint: '2x1 (10 MW, cykl 2.0s). Nakłada kształt z prawego wlotu jako GÓRNĄ WARSTWĘ na kształt bazowy z lewego wlotu!'
  },
  {
    id: 'ark', name: 'Arka 3x3', icon: '🚀', key: 'g', cat: 'heavy',
    costMatter: 500, costSteel: 20, size: '3x3', powerMW: 35, craftTime: 0, unlockedAtLvl: 10,
    hint: 'Monumentalna Stocznia Arki 3x3! Przejdź 3 fazy konstrukcyjne (Kadłub, Reaktor, 60s Rozruchu 120 MW), aby wykonać Skok!'
  },
  {
    id: 'blueprint', name: 'Schemat', icon: '📐', key: 'z', cat: 'logistics',
    costMatter: 0, costSteel: 0, size: '1x1', powerMW: 0, craftTime: 0, unlockedAtLvl: 1, requiresTech: 'blueprints',
    hint: 'Przeciągnij LPM po fabryce, aby skopiować układ maszyn do schowka, a następnie kliknij LPM, aby wkleić całą linię! [PPM czyści schowek].'
  },
  {
    id: 'delete', name: 'Rozbiórka', icon: '💥', key: 'x', cat: 'logistics',
    costMatter: 0, costSteel: 0, size: '1x1', powerMW: 0, craftTime: 0, unlockedAtLvl: 1,
    hint: 'Usuwa budynki (zwraca 50% Materii) oraz kruszy skały 🪨 po zbadaniu Świdrów Skalnych.'
  }
];

window.Factory.TOOL_MAP = Object.fromEntries(window.Factory.TOOLS.map(t => [t.id, t]));

// Drzewko Badań w Laboratorium (3 gałęzie, 12 technologii)
window.Factory.TECH_TREE = [
  // GAŁĄŹ 1: LOGISTYKA
  {
    id: 'beltSpeed', branch: 'logistics', name: 'Napęd Magnetyczny Taśm',
    maxLvl: 6, baseCost: 25, costMult: 1.65,
    desc: 'Zwiększa bazową prędkość wszystkich taśmociągów o +0.28 kratki/s za poziom.'
  },
  {
    id: 'tunnelRange', branch: 'logistics', name: 'Głębokie Tunele Podziemne',
    maxLvl: 3, baseCost: 45, costMult: 1.9,
    desc: 'Zwiększa maksymalny zasięg Tuneli Podziemnych z 5 na 8, 10 i 12 kratek.'
  },
  {
    id: 'smartSplitters', branch: 'logistics', name: 'Logika Filtrująca Rozdzielaczy',
    maxLvl: 1, baseCost: 55, costMult: 1,
    desc: 'Odblokowuje w Inspektorze Rozdzielacza tryby: Priorytet Lewo/Prawo oraz automatyczny Filtr Żużla ☣️.'
  },
  {
    id: 'blueprints', branch: 'logistics', name: 'Schematy Konstrukcyjne [Z]',
    maxLvl: 1, baseCost: 90, costMult: 1,
    desc: 'Odblokowuje narzędzie Schemat [Z] do zaznaczania, kopiowania i masowego wklejania całych modułów fabryki.'
  },

  // GAŁĄŹ 2: PRZEMYSŁ
  {
    id: 'minerSpeed', branch: 'industry', name: 'Głowice Wydobywcze Mk+',
    maxLvl: 5, baseCost: 30, costMult: 1.7,
    desc: 'Skraca czas wydobycia w Ekstraktorach o 15% za poziom i od Poz. 2 pozwala kopać Kryształy 💎 bez prądu.'
  },
  {
    id: 'machineSpeed', branch: 'industry', name: 'Serwomotory Przemysłowe',
    maxLvl: 5, baseCost: 40, costMult: 1.75,
    desc: 'Skraca czas obróbki (cykl pracy) we wszystkich maszynach przetwórczych i Kuźni 2x2 o 13% za poziom.'
  },
  {
    id: 'rockDrill', branch: 'industry', name: 'Świdry Diamentowe do Skał',
    maxLvl: 1, baseCost: 50, costMult: 1,
    desc: 'Pozwala kruszyć formacje skalne 🪨 na mapie za pomocą narzędzia Rozbiórki [X].'
  },
  {
    id: 'slagRecycling', branch: 'industry', name: 'Przetop Żużla w Kuźni 2x2',
    maxLvl: 1, baseCost: 130, costMult: 1,
    desc: 'Kuźnia 2x2 może przetapiać 2× ☣️ Żużel bezpośrednio na +8 🧱 czystej Materii (zamknięty obieg!).'
  },

  // GAŁĄŹ 3: ENERGETYKA I RDZEŃ
  {
    id: 'hubSize', branch: 'power', name: 'Rozbudowa Portów Rdzenia Bazy',
    maxLvl: 2, baseCost: 65, costMult: 2.1,
    desc: 'Powiększa centralny Hub z 2x2 do 3x3 (Poz. 1) oraz 4x4 (Poz. 2), dając aż 16 portów wlotowych!'
  },
  {
    id: 'gridEfficiency', branch: 'power', name: 'Nadprzewodniki Sieciowe',
    maxLvl: 4, baseCost: 50, costMult: 1.75,
    desc: 'Zwiększa moc MW wytwarzaną przez Geotermię, Spalarnie i Reaktory o +15% za poziom.'
  },
  {
    id: 'fuelDuration', branch: 'power', name: 'Komory Dopalania Paliwa',
    maxLvl: 3, baseCost: 60, costMult: 1.8,
    desc: 'Wydłuża czas spalania Gwiazd w Reaktorach i Żużla w Spalarniach o +25% za poziom.'
  },
  {
    id: 'orbitalUplink', branch: 'power', name: 'Łącze Kontraktów Orbitalnych',
    maxLvl: 1, baseCost: 75, costMult: 1,
    desc: 'Aktywuje cykliczne Kontrakty Orbitalne z dużymi premiami Materii 🧱, Stali 🔩 i Nauki ⚙️.'
  }
];

const { makeQuad: q, makeShape: ms, fullLayer: fl } = window.Factory;

// 12 Etapów progresji (ilościowe + wyzwania przepustowości szt./min)
window.Factory.LEVELS = [
  {
    lvl: 1, mode: 'count', requiredCount: 30,
    title: 'Rozruch Wydobycia: Pełne Koła',
    sub: 'Podłącz 2–3 Ekstraktory na złożu Kół do Rdzenia Bazy',
    targetShape: ms(fl('circle', 'uncolored'))
  },
  {
    lvl: 2, mode: 'count', requiredCount: 45,
    title: 'Cięcie Laserowe: Prawe Połówki Kół',
    sub: 'Odblokowano Przecinarkę [3] oraz Rozdzielacz [0]',
    targetShape: ms([q('circle'), q('circle'), null, null])
  },
  {
    lvl: 3, mode: 'count', requiredCount: 60,
    title: 'Orientacja: Górne Połówki Kwadratów',
    sub: 'Przetnij Kwadrat i obróć połówkę w Rotatorze [4]',
    targetShape: ms([q('square'), null, null, q('square')])
  },
  {
    lvl: 4, mode: 'rate', requiredRate: 10, holdSeconds: 20,
    title: 'Test Przepustowości: 10 Kół/min',
    sub: 'Utrzymaj strumień min. 10 Pełnych Kół/min przez 20 sekund!',
    targetShape: ms(fl('circle', 'uncolored'))
  },
  {
    lvl: 5, mode: 'count', requiredCount: 80,
    title: 'Montaż Hybrydowy: Kwadrat + Koło',
    sub: 'Odblokowano Sieć MW [P], Geotermię [H], Syntezator [8] i Wysypisko [V]',
    targetShape: ms([q('square'), q('square'), q('circle'), q('circle')])
  },
  {
    lvl: 6, mode: 'count', requiredCount: 75,
    title: 'Synteza Gwiezdna i Ciężka Kuźnia',
    sub: 'Wytwórz Gwiazdy ⭐ (odblokowano Kuźnię 2x2 [F], Spalarnię [C] i Magazyn [M])',
    targetShape: ms(fl('star', 'uncolored'))
  },
  {
    lvl: 7, mode: 'count', requiredCount: 100,
    title: 'Przemysł Lakierniczy: Czerwone Gwiazdy',
    sub: 'Pomaluj Gwiazdy w zasilonej Lakierni [6] i utylizuj Żużel w Spalarni',
    targetShape: ms(fl('star', 'red'))
  },
  {
    lvl: 8, mode: 'rate', requiredRate: 14, holdSeconds: 25,
    title: 'Strumień Koloru: 14 Żółtych Kół/min',
    sub: 'Wymieszaj Czerwony + Zielony w Mieszalniku [7] i utrzymaj 14 szt./min (25s)',
    targetShape: ms(fl('circle', 'yellow'))
  },
  {
    lvl: 9, mode: 'count', requiredCount: 110,
    title: 'Inżynieria Warstwowa: Piętrownik [Y]',
    sub: 'Nałóż Czerwone Koło (góra) na Niebieski Kwadrat (baza) w Piętrowniku!',
    targetShape: ms(fl('square', 'blue'), fl('circle', 'red'))
  },
  {
    lvl: 10, mode: 'count', requiredCount: 120,
    title: 'Krystaliczne Ogniwa: Fiolet + Kryształ',
    sub: 'Odblokowano Stocznię Arki 3x3 [G]! Nałóż Kryształ 💎 na Fioletowy Kwadrat',
    targetShape: ms(fl('square', 'purple'), fl('crystal', 'cyan'))
  },
  {
    lvl: 11, mode: 'count', requiredCount: 140,
    title: 'Płyty Poszycia Orbitalnego',
    sub: 'Hybryda Żółto-Niebieska z Białą Gwiazdą na górnej warstwie',
    targetShape: ms([q('square', 'yellow'), q('square', 'yellow'), q('circle', 'blue'), q('circle', 'blue')], fl('star', 'white'))
  },
  {
    lvl: 12, mode: 'rate', requiredRate: 15, holdSeconds: 30,
    title: 'Finał Rdzenia: Złoto-Fioletowy Strumień',
    sub: 'Utrzymaj 15 szt./min przez 30s i ukończ 3 Fazy Stoczni Arki 3x3!',
    targetShape: ms([q('star', 'yellow'), q('star', 'yellow'), q('square', 'purple'), q('square', 'purple')], fl('crystal', 'white'))
  }
];

// Definicja 3 Faz Konstrukcyjnych Stoczni Arki 3x3
window.Factory.ARK_STAGES = [
  {
    stage: 1,
    title: 'Faza I: Szkielet i Poszycie Kadłuba',
    desc: 'Dostarcz taśmociągami do Stoczni 40× Płyt Poszycia (Prawa: Żółty Kwadrat, Lewa: Niebieskie Koło) oraz zgromadź 15 🔩 Stali.',
    mode: 'deliver',
    requiredItems: 40,
    steelCost: 15,
    cellsCost: 0,
    powerMW: 35,
    targetShape: ms([q('square', 'yellow'), q('square', 'yellow'), q('circle', 'blue'), q('circle', 'blue')])
  },
  {
    stage: 2,
    title: 'Faza II: Komora Reaktora Skokowego',
    desc: 'Dostarcz do Stoczni 35× Dwuwarstwowych Rdzeni (Baza: Fioletowy Kwadrat + Góra: Niebieski Kryształ 💎) oraz zgromadź 25 🔋 Ogniw.',
    mode: 'deliver',
    requiredItems: 35,
    steelCost: 10,
    cellsCost: 25,
    powerMW: 60,
    targetShape: ms(fl('square', 'purple'), fl('crystal', 'blue'))
  },
  {
    stage: 3,
    title: 'Faza III: Sekwencja Rozruchu (60s)',
    desc: 'TEST INŻYNIERYJNY: Zasil Stocznię mocą 120 MW (sprawność sieci >= 90%) i utrzymaj dopływ Żółtych Gwiazd min. 12 szt./min przez 60 sekund!',
    mode: 'ignition',
    requiredRate: 12,
    holdSeconds: 60,
    steelCost: 0,
    cellsCost: 0,
    powerMW: 120,
    targetShape: ms(fl('star', 'yellow'))
  }
];
