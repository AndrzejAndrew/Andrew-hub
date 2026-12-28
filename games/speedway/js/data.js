// Katalog danych, geometria 11 zróżnicowanych owali, nawierzchnie, pogoda, kluby i warsztat
window.SpeedwayData = (function () {
  // 1. NAWIERZCHNIE (wpływają na przyczepność bazową, szybkość odsypu śladów, szprycę i ryzyko uślizgu/upadku)
  const SURFACES = [
    {
      id: 'hard_concrete',
      name: 'Twardy „Beton”',
      desc: 'Uwalcowany, bardzo szybki na starcie i przy kredzie. Mało odsypu po zewnętrznej, łatwiej o zerwanie przyczepności przy za mocnej kontrze.',
      baseGrip: 0.86,
      outsideBoost: 0.96,    // zewnętrzna słabo niesie
      wearRate: 0.45,        // wolno tworzą się koleiny
      slideFriction: 0.88,
      roostAmount: 0.45,     // mało kurzu/szprycy
      balanceDifficulty: 0.35,
      colorBase: '#8c7a65',
      colorGroove: '#695947',
      colorCushion: '#9e8b74'
    },
    {
      id: 'grippy_granite',
      name: 'Przyczepny Granit',
      desc: 'Klasyczny polski sjenit/granit. Duży ciąg pod bandą, wyraźne koleiny i świetne napędzanie po szerokiej.',
      baseGrip: 1.04,
      outsideBoost: 1.16,    // szeroka mocno napędza!
      wearRate: 1.0,
      slideFriction: 0.94,
      roostAmount: 1.0,
      balanceDifficulty: 0.5,
      colorBase: '#785a46',
      colorGroove: '#4f3829',
      colorCushion: '#947158'
    },
    {
      id: 'loose_shale',
      name: 'Sypki / Kopa',
      desc: 'Głęboka, luźna nawierzchnia. Wymaga płynnego gazu i mocnego łamania motocykla, szybko robią się dziury na wejściach w łuki.',
      baseGrip: 0.95,
      outsideBoost: 1.24,    // odsyp pod bandą daje potężny zryw dla odważnych
      wearRate: 1.45,
      slideFriction: 0.84,
      roostAmount: 1.45,
      balanceDifficulty: 0.72,
      colorBase: '#6b4c35',
      colorGroove: '#3f2a1c',
      colorCushion: '#8a6548'
    },
    {
      id: 'heavy_wet',
      name: 'Ciężki po opadach',
      desc: 'Nasiąknięty, zdradliwy tor. Krawężnik bywa śliski jak mydło, dużo ciężkiego błota spod kół.',
      baseGrip: 0.78,
      outsideBoost: 1.05,
      wearRate: 1.35,
      slideFriction: 0.79,
      roostAmount: 1.2,
      balanceDifficulty: 0.82,
      colorBase: '#4d3b2f',
      colorGroove: '#2e221a',
      colorCushion: '#614b3c'
    },
    {
      id: 'ice_sheet',
      name: 'Tafla Lodowa (Ice Speedway)',
      desc: 'Zamarznięty owal pod opony z 28-milimetrowymi kolcami! Szalona przyczepność w złożeniu, ale przekroczenie kąta kończy się natychmiastowym uślizgiem.',
      baseGrip: 1.12,
      outsideBoost: 1.02,
      wearRate: 0.85,        // białe rysy po kolcach zamiast kurzu
      slideFriction: 0.62,   // jak puści kolec, lecisz jak po szkle!
      roostAmount: 1.1,      // lodowy pył
      balanceDifficulty: 1.25,
      isIce: true,
      colorBase: '#cfe8f7',
      colorGroove: '#ffffff',
      colorCushion: '#9ecae6'
    }
  ];

  // 2. POGODA I WARUNKI (modyfikują nawierzchnię, widoczność, oświetlenie jupiterów i reakcje tłumu)
  const WEATHERS = [
    {
      id: 'sunny',
      name: 'Słoneczne popołudnie',
      gripMult: 1.0,
      wearMult: 1.05,        // przesycha w trakcie meczu
      balancePenalty: 0,
      nightLights: false,
      rainIntensity: 0,
      windStrength: 0.35,
      ambientTint: 'rgba(255, 244, 214, 0.05)'
    },
    {
      id: 'floodlights',
      name: 'Wieczór przy jupiterach',
      gripMult: 1.03,        // lekka wilgoć wieczorna wiąże tor
      wearMult: 0.95,
      balancePenalty: 0.03,
      nightLights: true,
      rainIntensity: 0,
      windStrength: 0.25,
      ambientTint: 'rgba(8, 15, 34, 0.42)'
    },
    {
      id: 'overcast_wind',
      name: 'Wietrznie i pochmurno',
      gripMult: 0.97,
      wearMult: 1.1,
      balancePenalty: 0.08,
      nightLights: false,
      rainIntensity: 0,
      windStrength: 0.95,    // mocno powiewają flagi i znosi kurz
      ambientTint: 'rgba(30, 41, 59, 0.16)'
    },
    {
      id: 'rain_drizzle',
      name: 'Deszczowy mecz',
      gripMult: 0.84,
      wearMult: 1.3,
      balancePenalty: 0.22,
      nightLights: true,
      rainIntensity: 0.75,
      windStrength: 0.65,
      ambientTint: 'rgba(15, 23, 42, 0.34)'
    },
    {
      id: 'frost_night',
      name: 'Mroźna noc (-12°C)',
      gripMult: 1.05,
      wearMult: 0.9,
      balancePenalty: 0.15,
      nightLights: true,
      snowIntensity: 0.45,
      rainIntensity: 0,
      windStrength: 0.4,
      icePreferred: true,
      ambientTint: 'rgba(14, 32, 56, 0.38)'
    }
  ];

  // 3. 11 STADIONÓW I GEOMETRIA OWALI
  // Parametry kształtu (w jednostkach świata gry, gdzie kamera dopasowuje zoom do wielkości obiektu):
  // - straightHalf: połowa długości prostej (im mniejsza względem promienia, tym bardziej okrągły tor)
  // - radiusLeft: promień 1. łuku (po lewej stronie ekranu — wjazd po starcie!)
  // - radiusRight: promień 2. łuku (gdy radiusLeft !== radiusRight powstaje autentyczne „JAJKO”!)
  // - trackWidth: szerokość pasa jazdy od białej linii (kredy) do bandy
  // - fenceBounciness / airFence: czy ma dmuchaną bandę na łukach (mniejsza kara przy otarciu niż o stare deski!)
  const STADIUMS = [
    // --- KATEGORIA 1: TORY PODWÓRKOWE / TRENINGOWE (3 warianty) ---
    {
      id: 'backyard_circle',
      tier: 'backyard',
      tierLabel: 'Tor Podwórkowy',
      name: 'Żwirownia „Okrąglak”',
      lengthMeters: 245,
      shapeDesc: 'Niemal okrągły, bardzo krótki tor bez długich prostych — jedziesz w nieustannym ślizgu!',
      straightHalf: 68,
      radiusLeft: 148,
      radiusRight: 148,
      trackWidth: 54,
      defaultSurface: 'loose_shale',
      airFence: false,       // drewniane dechy i opony!
      crowdCapacity: 140,
      standsStyle: 'embankment_cars', // skarpy ziemne, kilka ławek, kibice stojący przy siatce
      infieldColor: '#355e2b',
      unlockLeagueTier: 0
    },
    {
      id: 'backyard_egg',
      tier: 'backyard',
      tierLabel: 'Tor Podwórkowy',
      name: ' poligon „Krzywe Jajo”',
      lengthMeters: 278,
      shapeDesc: 'Wyraźne jajko: szeroki pierwszy łuk i bardzo ciasny, zdradliwy drugi wiraż pod lasem.',
      straightHalf: 118,
      radiusLeft: 158,
      radiusRight: 112,      // efekt jajka!
      trackWidth: 52,
      defaultSurface: 'grippy_granite',
      airFence: false,
      crowdCapacity: 220,
      standsStyle: 'wooden_benches',
      infieldColor: '#3d662e',
      unlockLeagueTier: 0
    },
    {
      id: 'backyard_long',
      tier: 'backyard',
      tierLabel: 'Tor Podwórkowy',
      name: 'Stary Tor Kolejowy',
      lengthMeters: 310,
      shapeDesc: 'Wąska „agrafka” z długimi prostymi i ciasnymi nawrotami jak na starych torach z lat 70.',
      straightHalf: 175,
      radiusLeft: 116,
      radiusRight: 116,
      trackWidth: 46,        // ciasno przy wyprzedzaniu!
      defaultSurface: 'hard_concrete',
      airFence: false,
      crowdCapacity: 320,
      standsStyle: 'wooden_benches',
      infieldColor: '#2f5727',
      unlockLeagueTier: 0
    },

    // --- KATEGORIA 2: STADIONY MIEJSKIE (3 warianty) ---
    {
      id: 'municipal_classic',
      tier: 'municipal',
      tierLabel: 'Stadion Miejski',
      name: 'MOSiR Nadbrzeże',
      lengthMeters: 342,
      shapeDesc: 'Klasyczny, symetryczny owal z jedną krytą trybuną główną i wałem ziemnym na przeciwległej prostej.',
      straightHalf: 162,
      radiusLeft: 146,
      radiusRight: 146,
      trackWidth: 58,
      defaultSurface: 'grippy_granite',
      airFence: true,
      crowdCapacity: 1100,
      standsStyle: 'municipal_single_roof',
      infieldColor: '#28662b',
      unlockLeagueTier: 0
    },
    {
      id: 'municipal_egg',
      tier: 'municipal',
      tierLabel: 'Stadion Miejski',
      name: 'Stadion Górniczy (Jajko)',
      lengthMeters: 358,
      shapeDesc: 'Asymetryczny owal: ciasny pierwszy łuk zaraz po starcie (dużo walki na łokcie!) i łagodny drugi łuk.',
      straightHalf: 168,
      radiusLeft: 124,       // ciasny 1. łuk!
      radiusRight: 164,      // szeroki 2. łuk!
      trackWidth: 60,
      defaultSurface: 'loose_shale',
      airFence: true,
      crowdCapacity: 1500,
      standsStyle: 'municipal_bowl',
      infieldColor: '#2b6e2e',
      unlockLeagueTier: 0
    },
    {
      id: 'municipal_short',
      tier: 'municipal',
      tierLabel: 'Stadion Miejski',
      name: 'Kameralny Owal Północ',
      lengthMeters: 315,
      shapeDesc: 'Krótki, szeroki techniczny stadion w stylu brytyjskim — mnóstwo mijanek po zewnętrznej.',
      straightHalf: 112,
      radiusLeft: 156,
      radiusRight: 156,
      trackWidth: 64,        // bardzo szeroko na łukach
      defaultSurface: 'grippy_granite',
      airFence: true,
      crowdCapacity: 1800,
      standsStyle: 'municipal_single_roof',
      infieldColor: '#256129',
      unlockLeagueTier: 0
    },

    // --- KATEGORIA 3: ARENY KLUBOWE EKSTRALIGI (3 warianty) ---
    {
      id: 'club_motoarena',
      tier: 'club',
      tierLabel: 'Arena Klubowa',
      name: 'Moto-Twierdza Toruńska',
      lengthMeters: 325,
      shapeDesc: 'Nowoczesna, zadaszona nad trybunami arena ze świetnym nachyleniem łuków — stworzona do walki na 3 ścieżki.',
      straightHalf: 138,
      radiusLeft: 154,
      radiusRight: 154,
      trackWidth: 66,
      defaultSurface: 'grippy_granite',
      airFence: true,
      bankedBonus: 1.07,     // lekki profil wiraży pomaga utrzymać prędkość po szerokiej
      crowdCapacity: 3200,
      standsStyle: 'club_modern_roof',
      infieldColor: '#1f6b32',
      unlockLeagueTier: 1
    },
    {
      id: 'club_airport',
      tier: 'club',
      tierLabel: 'Arena Klubowa',
      name: 'Stadion Lotnisko Wschód',
      lengthMeters: 392,
      shapeDesc: 'Długi, piekielnie szybki tor ekstraligowy. Liczy się moc silnika na prostych i odwaga pod samą bandą.',
      straightHalf: 215,
      radiusLeft: 162,
      radiusRight: 162,
      trackWidth: 62,
      defaultSurface: 'hard_concrete',
      airFence: true,
      crowdCapacity: 3600,
      standsStyle: 'club_full_oval',
      infieldColor: '#22632b',
      unlockLeagueTier: 1
    },
    {
      id: 'club_egg_olympic',
      tier: 'club',
      tierLabel: 'Arena Klubowa',
      name: 'Arena Olimpijska (Asymetryczna)',
      lengthMeters: 365,
      shapeDesc: 'Monumentalny, historyczny obiekt klubowy o kształcie lekko spłaszczonego jajka z wysoką wieżą sędziowską.',
      straightHalf: 176,
      radiusLeft: 168,
      radiusRight: 136,
      trackWidth: 63,
      defaultSurface: 'grippy_granite',
      airFence: true,
      crowdCapacity: 4000,
      standsStyle: 'club_full_oval',
      infieldColor: '#1c5e2c',
      unlockLeagueTier: 1
    },

    // --- KATEGORIA 4: TURBO DUŻY STADION NARODOWY (1 wariant) ---
    {
      id: 'national_colossus',
      tier: 'national',
      tierLabel: 'Stadion Narodowy',
      name: 'PGE Kolos Narodowy',
      lengthMeters: 405,
      shapeDesc: 'Gigantyczny, dwupoziomowy kocioł na 55 000 widzów z telebimami, pirotechniką i torem układanym na wielki finał!',
      straightHalf: 218,
      radiusLeft: 176,
      radiusRight: 176,
      trackWidth: 68,
      defaultSurface: 'grippy_granite',
      airFence: true,
      crowdCapacity: 6500,   // gęsta dwupoziomowa reprezentacja sektorów na Canvasie
      standsStyle: 'national_double_deck',
      infieldColor: '#175429',
      unlockLeagueTier: 2
    },

    // --- KATEGORIA 5: BONUSOWY TOR LODOWY (1 wariant) ---
    {
      id: 'bonus_ice_ring',
      tier: 'ice_bonus',
      tierLabel: 'Bonus: Ice Speedway',
      name: 'Lodowy Pierścień Mazury',
      lengthMeters: 330,
      shapeDesc: 'Zamarznięty tor otoczony bandami ze śniegu. Motocykle na kolcach kładą się niemal kierownicą po lodzie — uważaj na balans!',
      straightHalf: 145,
      radiusLeft: 152,
      radiusRight: 152,
      trackWidth: 60,
      defaultSurface: 'ice_sheet',
      forcedSurface: 'ice_sheet',
      airFence: true,
      crowdCapacity: 1900,
      standsStyle: 'winter_snow_stands',
      infieldColor: '#e2f1fa',
      unlockLeagueTier: 0
    }
  ];

  // 4. FIKCYJNA POLSKA EKSTRALIGA ŻUŻLOWA (8 wyrazistych klubów do Kariery i Szybkiego Meczu)
  // Kolory kasków w żużlu są regulaminowe (Czerwony/Niebieski = gospodarze, Biały/Żółty = goście),
  // ale każdy klub ma własne barwy kevlarów, szalików na trybunach, macierzysty stadion i poziom siły!
  const LEAGUE_TEAMS = [
    {
      id: 'motor_wschod',
      name: 'Koziołki Lubliniec',
      short: 'LUB',
      primaryColor: '#facc15',
      secondaryColor: '#1e3a8a',
      homeStadiumId: 'club_airport',
      strength: 92,
      riders: ['B. Zmarzły', 'D. Kuberański', 'J. Holderowicz', 'M. Cierniakowski']
    },
    {
      id: 'sparta_zachod',
      name: 'Gwardia Wrocławska',
      short: 'WRO',
      primaryColor: '#dc2626',
      secondaryColor: '#facc15',
      homeStadiumId: 'club_egg_olympic',
      strength: 90,
      riders: ['A. Łagutow', 'D. Bewleyowski', 'M. Janowczyk', 'B. Kowalski-Jr']
    },
    {
      id: 'katarzynki_grodu',
      name: 'Anioły Grodu Północ',
      short: 'TOR',
      primaryColor: '#2563eb',
      secondaryColor: '#facc15',
      homeStadiumId: 'club_motoarena',
      strength: 87,
      riders: ['E. Sajfutdin', 'R. Lambercik', 'P. Dudziński', 'W. Lampartowicz']
    },
    {
      id: 'stal_rzeka',
      name: 'Stalowi Nadwarcie',
      short: 'GOR',
      primaryColor: '#eab308',
      secondaryColor: '#1d4ed8',
      homeStadiumId: 'municipal_classic',
      strength: 84,
      riders: ['M. Vaculikowski', 'A. Thomsenow', 'S. Woźniacki', 'O. Paluchowski']
    },
    {
      id: 'lwy_jura',
      name: 'Jurajskie Lwy',
      short: 'CZE',
      primaryColor: '#16a34a',
      secondaryColor: '#ffffff',
      homeStadiumId: 'municipal_short',
      strength: 81,
      riders: ['L. Madseniak', 'M. Michelsenow', 'K. Woryński', 'M. Drabikowski']
    },
    {
      id: 'gryfy_zielone',
      name: 'Winne Gryfy Zielona',
      short: 'ZIE',
      primaryColor: '#22c55e',
      secondaryColor: '#facc15',
      homeStadiumId: 'municipal_egg',
      strength: 78,
      riders: ['J. Hampelowski', 'P. Pawlicki-Sr', 'R. Jensenowicz', 'K. Sadurski']
    },
    {
      id: 'byki_poludnie',
      name: 'Rogi Południa',
      short: 'LES',
      primaryColor: '#38bdf8',
      secondaryColor: '#ffffff',
      homeStadiumId: 'backyard_long',
      strength: 75,
      riders: ['J. Kołodziejski', 'A. Lebiediew', 'G. Zengotowicz', 'D. Ratajczak']
    },
    {
      id: 'golebie_wisla',
      name: 'Gołębie Nadwiślańskie',
      short: 'GRU',
      primaryColor: '#0284c7',
      secondaryColor: '#fde047',
      homeStadiumId: 'backyard_egg',
      strength: 73,
      riders: ['M. Frickowski', 'W. Tarasienko', 'K. Łobodziński', 'J. Lidseyowicz']
    }
  ];

  // Regulaminowe kolory kasków żużlowych na polach startowych 1-4 (od krawężnika do bandy)
  const HELMET_COLORS = [
    { id: 'red',    name: 'Czerwony (Pole A)', hex: '#ef4444', stroke: '#991b1b' },
    { id: 'blue',   name: 'Niebieski (Pole B)', hex: '#3b82f6', stroke: '#1e3a8a' },
    { id: 'white',  name: 'Biały (Pole C)',     hex: '#f8fafc', stroke: '#64748b' },
    { id: 'yellow', name: 'Żółty (Pole D)',     hex: '#facc15', stroke: '#854d0e' }
  ];

  // Dziewczyny podprowadzające (Grid Girls) — warianty kolorystyczne parasolek/strojów pod numer biegu
  const GRID_GIRL_THEMES = [
    { outfit: '#dc2626', accent: '#f8fafc', boardBg: '#0f172a', boardText: '#facc15' },
    { outfit: '#2563eb', accent: '#facc15', boardBg: '#0f172a', boardText: '#ffffff' },
    { outfit: '#16a34a', accent: '#ffffff', boardBg: '#111827', boardText: '#4ade80' },
    { outfit: '#9333ea', accent: '#fde047', boardBg: '#0f172a', boardText: '#f472b6' }
  ];

  // 5. WARSZTAT I POJAZDY W KARIERZE (od składaka szkółkowego po fabryczną rakietę GM Grand Prix)
  const BIKES_CATALOG = [
    {
      id: 'bike_school',
      name: 'Jawa 894 Szkółkowa',
      price: 0,
      accel: 0.86,
      topSpeed: 0.88,
      clutchReaction: 0.85,  // refleks spod taśmy
      cornerStability: 0.92, // wybacza drobne błędy
      desc: 'Ciężki, wysłużony sprzęt treningowy. Łatwy do opanowania, ale brakuje mu mocy pod bandą.'
    },
    {
      id: 'bike_secondhand',
      name: ' Jawa Divisov Ligowa',
      price: 1800,
      accel: 0.94,
      topSpeed: 0.95,
      clutchReaction: 0.93,
      cornerStability: 0.95,
      desc: 'Solidny motocykl pierwszoligowy po remoncie korbowodu. Dobrze klei na starcie.'
    },
    {
      id: 'bike_gm_pro',
      name: 'GM Offset Ekstraliga',
      price: 4500,
      accel: 1.03,
      topSpeed: 1.04,
      clutchReaction: 1.02,
      cornerStability: 1.0,
      desc: 'Nowoczesny leżący silnik GM po tuningu. Świetnie napędza się po zewnętrznej części toru.'
    },
    {
      id: 'bike_gp_factory',
      name: 'GM Titanium Grand Prix',
      price: 9200,
      accel: 1.12,
      topSpeed: 1.11,
      clutchReaction: 1.1,
      cornerStability: 1.05,
      desc: 'Tytanowy układ korbowy i perfekcyjne sprzęgło. Rakieta spod taśmy na Stadion Narodowy!'
    }
  ];

  // Drobne ulepszenia podzespołów w obrębie posiadanego motocykla (poziomy 0..4)
  const UPGRADE_PARTS = [
    { id: 'engine',   name: 'Tuning głowicy i gaźnika', baseCost: 450, bonusDesc: '+Prędkość na prostej i po szerokiej' },
    { id: 'clutch',   name: 'Sprzęgło karbonowe',       baseCost: 380, bonusDesc: '+Wyjście spod taśmy startowej' },
    { id: 'sprocket', name: 'Zębatki i przełożenie',    baseCost: 320, bonusDesc: '+Przyspieszenie z wyjścia z łuku' },
    { id: 'tires',    name: 'Komplet świeżych opon',    baseCost: 260, bonusDesc: '+Przyczepność i łatwiejszy balans' }
  ];

  // =========================================================================
  // 6. MATEMATYKA ASYMETRYCZNEGO OWALU („JAJKO”, OKRĄG, AGRAFKA)
  // =========================================================================
  // Tor leży poziomo wokół (0, 0).
  // Jazda w żużlu odbywa się PRZECIWNIE DO RUCHU WSKAZÓWEK ZEGARA (w lewo!):
  // - Dolna prosta (start/meta): jedziemy w LEWO (od +X do -X, y > 0)
  // - 1. Łuk (lewy): środek w (-straightHalf, 0), promień bazowy wewnętrzny = radiusLeft
  // - Górna prosta (przeciwległa): jedziemy w PRAWO (od -X do +X, y < 0)
  // - 2. Łuk (prawy): środek w (+straightHalf, 0), promień bazowy wewnętrzny = radiusRight
  // Gdy radiusLeft !== radiusRight, proste są delikatnie nachylone pod kątem alpha, tworząc gładką styczną („jajko”)!

  function buildTrackGeometry(stadium) {
    const L = stadium.straightHalf;
    const rL = stadium.radiusLeft;   // wewnętrzny promień kredy 1. łuku (lewy)
    const rR = stadium.radiusRight;  // wewnętrzny promień kredy 2. łuku (prawy)
    const W = stadium.trackWidth;
    const D = 2 * L;                 // odległość między środkami łuków

    // Kąt nachylenia prostych stycznych dla asymetrycznego jajka: sin(alpha) = (rR - rL) / D
    const sinA = Math.max(-0.65, Math.min(0.65, (rR - rL) / Math.max(1, D)));
    const alpha = Math.asin(sinA);
    const cosA = Math.cos(alpha);

    // Kąty punktów styczności na obu okręgach (w układzie Canvasa, gdzie +Y jest w dół):
    // Dolna styczna (prosta startowa): normalna skierowana w dół-lewo/prawo pod kątem (PI/2 + alpha)
    const botNormalAng = Math.PI / 2 + alpha;
    const topNormalAng = -Math.PI / 2 - alpha;

    // Kąt opasania lewego łuku (idąc CCW w układzie ekranowym Y-w-dół: malejące kąty od botNormalAng do topNormalAng!)
    // Uwaga: na ekranie (X w prawo, Y w dół) obrót PRZECIWNIE do wskazówek zegara (w lewo z perspektywy motocyklisty!)
    // to zmniejszanie kąta atan2(y, x)!
    // Sprawdzenie: na dolnej prostej (y > 0) jedziemy w lewo (-X), wchodzimy w lewy łuk przy kącie ~ +PI/2 (dół),
    // przechodzimy przez PI (skrajnie lewo, x < 0) do +3*PI/2 (czyli -PI/2, góra)!
    // Zatem na ekranie Y-w-dół jazda żużlowa CCW to ROSNĄCY kąt atan2!
    // Sprawdźmy: ang = +PI/2 -> (0, +r) [dół]; ang = PI -> (-r, 0) [lewo]; ang = 1.5*PI -> (0, -r) [góra]! TAK! Rosnący kąt!

    const leftStartAng = Math.PI / 2 + alpha;           // punkt wejścia w 1. łuk z prostej startowej
    const leftEndAng = 1.5 * Math.PI - alpha;           // punkt wyjścia z 1. łuku na przeciwległą prostą
    const leftSpan = leftEndAng - leftStartAng;         // ~ PI - 2*alpha

    const rightStartAng = -Math.PI / 2 + alpha;         // wejście w 2. łuk z górnej prostej
    const rightEndAng = Math.PI / 2 - alpha;            // wyjście z 2. łuku na prostą startową
    const rightSpan = rightEndAng - rightStartAng;      // ~ PI - 2*alpha + 4*alpha = PI + 2*alpha

    const straightLen = D * cosA;                       // dokładna długość odcinka stycznego

    // Linia startu/mety znajduje się na dolnej prostej (lekko przesunięta w prawo od środka, żeby dojazd do 1. łuku miał właściwy dystans)
    const startT = 0.34; // ułamek na dolnej prostej (0 = wyjście z 2. łuku po prawej, 1 = wejście w 1. łuk po lewej)

    // Funkcja zwracająca punkt na linii o zadanym odsunięciu `offset` od wewnętrznego krawężnika (0 = kreda, W = banda)
    function sampleAtOffset(section, u, offset) {
      const rLeftOff = rL + offset;
      const rRightOff = rR + offset;

      if (section === 'bottom') {
        // Od prawego łuku (rightEndAng) w lewo do lewego łuku (leftStartAng)
        const x0 = L + Math.cos(rightEndAng) * rRightOff;
        const y0 = Math.sin(rightEndAng) * rRightOff;
        const x1 = -L + Math.cos(leftStartAng) * rLeftOff;
        const y1 = Math.sin(leftStartAng) * rLeftOff;
        return {
          x: x0 + (x1 - x0) * u,
          y: y0 + (y1 - y0) * u,
          tangentAngle: Math.atan2(y1 - y0, x1 - x0)
        };
      }
      if (section === 'left_turn') {
        const ang = leftStartAng + leftSpan * u;
        return {
          x: -L + Math.cos(ang) * rLeftOff,
          y: Math.sin(ang) * rLeftOff,
          tangentAngle: ang + Math.PI / 2
        };
      }
      if (section === 'top') {
        const x0 = -L + Math.cos(leftEndAng) * rLeftOff;
        const y0 = Math.sin(leftEndAng) * rLeftOff;
        const x1 = L + Math.cos(rightStartAng) * rRightOff;
        const y1 = Math.sin(rightStartAng) * rRightOff;
        return {
          x: x0 + (x1 - x0) * u,
          y: y0 + (y1 - y0) * u,
          tangentAngle: Math.atan2(y1 - y0, x1 - x0)
        };
      }
      // right_turn
      const ang = rightStartAng + rightSpan * u;
      return {
        x: L + Math.cos(ang) * rRightOff,
        y: Math.sin(ang) * rRightOff,
        tangentAngle: ang + Math.PI / 2
      };
    }

    // Długości 4 sekcji na środku szerokości toru (offset = W * 0.5) do płynnej parametryzacji okrążenia s w [0..1)
    const midR_L = rL + W * 0.5;
    const midR_R = rR + W * 0.5;
    const lenBot = straightLen;
    const lenLeft = leftSpan * midR_L;
    const lenTop = straightLen;
    const lenRight = rightSpan * midR_R;
    const totalMidLen = lenBot + lenLeft + lenTop + lenRight;

    // Punkt startu (s = 0) ustawiamy dokładnie na taśmie startowej na dolnej prostej!
    const rawStartDist = lenBot * startT;

    function getPointAtProgress(lapFrac, laneFrac = 0.5) {
      const sNorm = ((lapFrac % 1) + 1) % 1;
      const dist = (rawStartDist + sNorm * totalMidLen) % totalMidLen;
      const offset = laneFrac * W;

      if (dist < lenBot) {
        return { ...sampleAtOffset('bottom', dist / lenBot, offset), section: 'bottom' };
      }
      const d1 = dist - lenBot;
      if (d1 < lenLeft) {
        return { ...sampleAtOffset('left_turn', d1 / lenLeft, offset), section: 'left_turn' };
      }
      const d2 = d1 - lenLeft;
      if (d2 < lenTop) {
        return { ...sampleAtOffset('top', d2 / lenTop, offset), section: 'top' };
      }
      const d3 = d2 - lenTop;
      return { ...sampleAtOffset('right_turn', d3 / lenRight, offset), section: 'right_turn' };
    }

    // Szybka funkcja rzutowania dowolnego punktu (x, y) na tor:
    // Zwraca:
    // - offsetFromCurb: odległość od wewnętrznej kredy (< 0 oznacza wjazd na murawę = WYKLUCZENIE / KARA, > W oznacza uderzenie w BANDĘ!)
    // - normalX, normalY: wektor od kredy na zewnątrz ku bandzie (do odbić od bandy)
    // - tangentX, tangentY: prawidłowy kierunek jazdy CCW w tym miejscu toru
    // - lapFrac: postęp okrążenia [0..1) liczony od taśmy startowej (do liczenia okrążeń i kolejności na mecie!)
    // - inTurn: 0 na prostej, 1 w łuku (do fizyki kontry i AI)
    function projectPoint(px, py) {
      // Sprawdzamy rzut na 2 odcinki proste (dolny i górny) oraz 2 wycinki łuków i wybieramy najbliższy w sensie geometrycznym
      // 1) Sprawdź kąty względem środków lewego (-L, 0) i prawego (+L, 0) łuku
      const dxL = px - (-L);
      const dyL = py;
      let angL = Math.atan2(dyL, dxL);
      if (angL < 0) angL += Math.PI * 2; // przedział [0..2PI), a leftStartAng..leftEndAng leży w okolicach [PI/2 .. 1.5*PI]

      if (angL >= leftStartAng && angL <= leftEndAng) {
        const distCenter = Math.hypot(dxL, dyL) || 0.001;
        const nx = dxL / distCenter;
        const ny = dyL / distCenter;
        const u = (angL - leftStartAng) / leftSpan;
        const rawDist = lenBot + u * lenLeft;
        const lapFrac = ((rawDist - rawStartDist) / totalMidLen + 1) % 1;
        return {
          offsetFromCurb: distCenter - rL,
          laneFrac: (distCenter - rL) / W,
          normalX: nx,
          normalY: ny,
          tangentX: -ny,
          tangentY: nx,
          lapFrac,
          inTurn: 1,
          turnRadius: rL,
          section: 'left_turn'
        };
      }

      const dxR = px - L;
      const dyR = py;
      let angR = Math.atan2(dyR, dxR); // przedział [-PI..PI], a rightStartAng..rightEndAng leży w okolicach [-PI/2 .. +PI/2]
      if (angR >= rightStartAng && angR <= rightEndAng) {
        const distCenter = Math.hypot(dxR, dyR) || 0.001;
        const nx = dxR / distCenter;
        const ny = dyR / distCenter;
        const u = (angR - rightStartAng) / rightSpan;
        const rawDist = lenBot + lenLeft + lenTop + u * lenRight;
        const lapFrac = ((rawDist - rawStartDist) / totalMidLen + 1) % 1;
        return {
          offsetFromCurb: distCenter - rR,
          laneFrac: (distCenter - rR) / W,
          normalX: nx,
          normalY: ny,
          tangentX: -ny,
          tangentY: nx,
          lapFrac,
          inTurn: 1,
          turnRadius: rR,
          section: 'right_turn'
        };
      }

      // W przeciwnym wypadku punkt jest w pasie prostych (dolna gdy py >= 0, górna gdy py < 0)
      if (py >= 0) {
        const p0 = sampleAtOffset('bottom', 0, 0);
        const p1 = sampleAtOffset('bottom', 1, 0);
        const vx = p1.x - p0.x;
        const vy = p1.y - p0.y;
        const segLenSq = vx * vx + vy * vy;
        const u = Math.max(0, Math.min(1, ((px - p0.x) * vx + (py - p0.y) * vy) / segLenSq));
        const nx = Math.cos(botNormalAng);
        const ny = Math.sin(botNormalAng);
        const cx = p0.x + vx * u;
        const cy = p0.y + vy * u;
        const offset = (px - cx) * nx + (py - cy) * ny;
        const rawDist = u * lenBot;
        const lapFrac = ((rawDist - rawStartDist) / totalMidLen + 1) % 1;
        return {
          offsetFromCurb: offset,
          laneFrac: offset / W,
          normalX: nx,
          normalY: ny,
          tangentX: -ny,
          tangentY: nx,
          lapFrac,
          inTurn: 0,
          turnRadius: Infinity,
          section: 'bottom'
        };
      } else {
        const p0 = sampleAtOffset('top', 0, 0);
        const p1 = sampleAtOffset('top', 1, 0);
        const vx = p1.x - p0.x;
        const vy = p1.y - p0.y;
        const segLenSq = vx * vx + vy * vy;
        const u = Math.max(0, Math.min(1, ((px - p0.x) * vx + (py - p0.y) * vy) / segLenSq));
        const nx = Math.cos(topNormalAng);
        const ny = Math.sin(topNormalAng);
        const cx = p0.x + vx * u;
        const cy = p0.y + vy * u;
        const offset = (px - cx) * nx + (py - cy) * ny;
        const rawDist = lenBot + lenLeft + u * lenTop;
        const lapFrac = ((rawDist - rawStartDist) / totalMidLen + 1) % 1;
        return {
          offsetFromCurb: offset,
          laneFrac: offset / W,
          normalX: nx,
          normalY: ny,
          tangentX: -ny,
          tangentY: nx,
          lapFrac,
          inTurn: 0,
          turnRadius: Infinity,
          section: 'top'
        };
      }
    }

    // Wielokąty obrysu wewnętrznego (kreda) i zewnętrznego (banda) do szybkiego rysowania na Canvasie
    function buildContourPoints(offset, stepsPerTurn = 36) {
      const pts = [];
      pts.push(sampleAtOffset('bottom', 0, offset));
      pts.push(sampleAtOffset('bottom', 1, offset));
      for (let i = 1; i <= stepsPerTurn; i++) {
        pts.push(sampleAtOffset('left_turn', i / stepsPerTurn, offset));
      }
      pts.push(sampleAtOffset('top', 1, offset));
      for (let i = 1; i <= stepsPerTurn; i++) {
        pts.push(sampleAtOffset('right_turn', i / stepsPerTurn, offset));
      }
      return pts;
    }

    // Punkty mocowania taśmy startowej (od słupka wewnętrznego do maszyny przy bandzie)
    const tapeInner = sampleAtOffset('bottom', startT, 0);
    const tapeOuter = sampleAtOffset('bottom', startT, W);

    // Całkowity rozmiar sceny (bounding box ze stadionem i trybunami) do automatycznego skalowania widoku
    const maxR = Math.max(rL, rR) + W;
    const standDepth = stadium.tier === 'national' ? 118 : (stadium.tier === 'club' ? 88 : (stadium.tier === 'municipal' ? 66 : 48));
    const worldHalfW = L + maxR + standDepth + 24;
    const worldHalfH = maxR + standDepth + 24;

    return {
      stadium,
      straightHalf: L,
      radiusLeft: rL,
      radiusRight: rR,
      trackWidth: W,
      alpha,
      leftStartAng,
      leftEndAng,
      rightStartAng,
      rightEndAng,
      totalMidLen,
      tapeInner,
      tapeOuter,
      startNormal: { x: Math.cos(botNormalAng), y: Math.sin(botNormalAng) },
      startTangent: { x: -Math.sin(botNormalAng), y: Math.cos(botNormalAng) },
      worldHalfW,
      worldHalfH,
      innerContour: buildContourPoints(0, 40),
      outerContour: buildContourPoints(W, 44),
      airFenceLeft: stadium.airFence ? Array.from({ length: 29 }, (_, i) => sampleAtOffset('left_turn', i / 28, W + 2)) : [],
      airFenceRight: stadium.airFence ? Array.from({ length: 29 }, (_, i) => sampleAtOffset('right_turn', i / 28, W + 2)) : [],
      sampleAtOffset,
      getPointAtProgress,
      projectPoint
    };
  }

  // Standardowa tabela biegowa 15-biegowego meczu ligowego lub skróconego 7-biegowego meczu (żeby gracz nie czekał na biegi bez swojego udziału, może symulować cudze lub jechać swoje 5 startów!)
  // W Karierze gracz jedzie swoje 5 biegów w meczu (4 zasadnicze + 1 nominowany), a pozostałe biegi kolegów z drużyny rozliczają się błyskawicznie w tle na podstawie siły składów!
  const INDIVIDUAL_TOURNAMENT_HEATS = [
    // Klasyczna rozpiska 5 serii dla 4-osobowych biegów (uproszczony turniej 8 czołowych zawodników = 6 biegów lub pełne 16 zawodników = 20 biegów)
    [0, 1, 2, 3],
    [4, 5, 6, 7],
    [0, 4, 5, 2],
    [1, 6, 3, 7],
    [7, 0, 6, 1],
    [2, 3, 4, 5],
    [5, 7, 0, 3],
    [6, 2, 1, 4]
  ];

  function getStadiumById(id) {
    return STADIUMS.find(s => s.id === id) || STADIUMS[0];
  }

  function getSurfaceById(id) {
    return SURFACES.find(s => s.id === id) || SURFACES[1];
  }

  function getWeatherById(id) {
    return WEATHERS.find(w => w.id === id) || WEATHERS[0];
  }

  function getTeamById(id) {
    return LEAGUE_TEAMS.find(t => t.id === id) || LEAGUE_TEAMS[0];
  }

  function getBikeById(id) {
    return BIKES_CATALOG.find(b => b.id === id) || BIKES_CATALOG[0];
  }

  return {
    SURFACES,
    WEATHERS,
    STADIUMS,
    LEAGUE_TEAMS,
    HELMET_COLORS,
    GRID_GIRL_THEMES,
    BIKES_CATALOG,
    UPGRADE_PARTS,
    INDIVIDUAL_TOURNAMENT_HEATS,
    buildTrackGeometry,
    getStadiumById,
    getSurfaceById,
    getWeatherById,
    getTeamById,
    getBikeById
  };
})();
