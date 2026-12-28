// Katalog danych, poprawiona geometria 11 owali (prawdziwy kierunek żużlowy CCW — ciągle w lewo!), nawierzchnie, pogoda, kluby i warsztat
window.SpeedwayData = (function () {
  const SURFACES = [
    {
      id: 'hard_concrete',
      name: 'Twardy „Beton”',
      desc: 'Uwalcowany, szybki na starcie i przy kredzie. Mało odsypu po zewnętrznej, łatwiej o uślizg przy za mocnej kontrze.',
      baseGrip: 0.90,
      outsideBoost: 0.97,
      wearRate: 0.45,
      slideFriction: 0.88,
      roostAmount: 0.45,
      balanceDifficulty: 0.30,
      colorBase: '#8c7a65',
      colorGroove: '#695947',
      colorCushion: '#9e8b74'
    },
    {
      id: 'grippy_granite',
      name: 'Przyczepny Granit',
      desc: 'Klasyczny polski sjenit/granit. Duży ciąg pod bandą, wyraźne koleiny i świetne napędzanie po szerokiej.',
      baseGrip: 1.05,
      outsideBoost: 1.15,
      wearRate: 1.0,
      slideFriction: 0.94,
      roostAmount: 1.0,
      balanceDifficulty: 0.42,
      colorBase: '#785a46',
      colorGroove: '#4f3829',
      colorCushion: '#947158'
    },
    {
      id: 'loose_shale',
      name: 'Sypki / Kopa',
      desc: 'Głęboka, luźna nawierzchnia. Wymaga płynnego gazu i łamania motocykla, odsyp pod bandą mocno napędza!',
      baseGrip: 0.97,
      outsideBoost: 1.22,
      wearRate: 1.4,
      slideFriction: 0.85,
      roostAmount: 1.4,
      balanceDifficulty: 0.60,
      colorBase: '#6b4c35',
      colorGroove: '#3f2a1c',
      colorCushion: '#8a6548'
    },
    {
      id: 'heavy_wet',
      name: 'Ciężki po opadach',
      desc: 'Nasiąknięty, zdradliwy tor. Krawężnik bywa śliski, dużo ciężkiego błota spod kół.',
      baseGrip: 0.82,
      outsideBoost: 1.05,
      wearRate: 1.3,
      slideFriction: 0.80,
      roostAmount: 1.2,
      balanceDifficulty: 0.68,
      colorBase: '#4d3b2f',
      colorGroove: '#2e221a',
      colorCushion: '#614b3c'
    },
    {
      id: 'ice_sheet',
      name: 'Tafla Lodowa (Ice Speedway)',
      desc: 'Zamarznięty owal pod opony z 28-milimetrowymi kolcami! Duża przyczepność w złożeniu, ale uważaj na przeciągnięcie kąta.',
      baseGrip: 1.12,
      outsideBoost: 1.02,
      wearRate: 0.85,
      slideFriction: 0.68,
      roostAmount: 1.1,
      balanceDifficulty: 0.95,
      isIce: true,
      colorBase: '#cfe8f7',
      colorGroove: '#ffffff',
      colorCushion: '#9ecae6'
    }
  ];

  const WEATHERS = [
    {
      id: 'sunny',
      name: 'Słoneczne popołudnie',
      gripMult: 1.0,
      wearMult: 1.05,
      balancePenalty: 0,
      nightLights: false,
      rainIntensity: 0,
      windStrength: 0.35,
      ambientTint: 'rgba(255, 244, 214, 0.04)'
    },
    {
      id: 'floodlights',
      name: 'Wieczór przy jupiterach',
      gripMult: 1.03,
      wearMult: 0.95,
      balancePenalty: 0.02,
      nightLights: true,
      rainIntensity: 0,
      windStrength: 0.25,
      ambientTint: 'rgba(8, 15, 34, 0.40)'
    },
    {
      id: 'overcast_wind',
      name: 'Wietrznie i pochmurno',
      gripMult: 0.97,
      wearMult: 1.1,
      balancePenalty: 0.05,
      nightLights: false,
      rainIntensity: 0,
      windStrength: 0.95,
      ambientTint: 'rgba(30, 41, 59, 0.14)'
    },
    {
      id: 'rain_drizzle',
      name: 'Deszczowy mecz',
      gripMult: 0.88,
      wearMult: 1.25,
      balancePenalty: 0.14,
      nightLights: true,
      rainIntensity: 0.75,
      windStrength: 0.65,
      ambientTint: 'rgba(15, 23, 42, 0.32)'
    },
    {
      id: 'frost_night',
      name: 'Mroźna noc (-12°C)',
      gripMult: 1.05,
      wearMult: 0.9,
      balancePenalty: 0.10,
      nightLights: true,
      snowIntensity: 0.45,
      rainIntensity: 0,
      windStrength: 0.4,
      icePreferred: true,
      ambientTint: 'rgba(14, 32, 56, 0.36)'
    }
  ];

  // Szerokości torów (trackWidth) zostały lekko powiększone, żeby walka 4 motocykli ramię w ramię była czytelna i dawała miejsce na mijanki!
  const STADIUMS = [
    // --- TORY PODWÓRKOWE (3) ---
    {
      id: 'backyard_circle',
      tier: 'backyard',
      tierLabel: 'Tor Podwórkowy',
      name: 'Żwirownia „Okrąglak”',
      lengthMeters: 245,
      shapeDesc: 'Niemal okrągły, bardzo krótki tor bez długich prostych — jedziesz w nieustannym ślizgu!',
      straightHalf: 72,
      radiusLeft: 152,
      radiusRight: 152,
      trackWidth: 68,
      defaultSurface: 'loose_shale',
      airFence: false,
      crowdCapacity: 140,
      standsStyle: 'embankment_cars',
      infieldColor: '#355e2b',
      unlockLeagueTier: 0
    },
    {
      id: 'backyard_egg',
      tier: 'backyard',
      tierLabel: 'Tor Podwórkowy',
      name: 'Poligon „Krzywe Jajo”',
      lengthMeters: 278,
      shapeDesc: 'Wyraźne jajko: szeroki pierwszy łuk po starcie i bardzo ciasny, techniczny drugi wiraż pod lasem.',
      straightHalf: 124,
      radiusLeft: 116,       // 2. łuk (lewy) ciasny
      radiusRight: 162,      // 1. łuk (prawy) szeroki
      trackWidth: 66,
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
      shapeDesc: 'Wąska „agrafka” z długimi prostymi i ciasnymi nawrotami jak na torach z lat 70.',
      straightHalf: 180,
      radiusLeft: 122,
      radiusRight: 122,
      trackWidth: 60,
      defaultSurface: 'hard_concrete',
      airFence: false,
      crowdCapacity: 320,
      standsStyle: 'wooden_benches',
      infieldColor: '#2f5727',
      unlockLeagueTier: 0
    },

    // --- STADIONY MIEJSKIE (3) ---
    {
      id: 'municipal_classic',
      tier: 'municipal',
      tierLabel: 'Stadion Miejski',
      name: 'MOSiR Nadbrzeże',
      lengthMeters: 342,
      shapeDesc: 'Klasyczny, symetryczny owal z jedną krytą trybuną główną i wałem ziemnym na przeciwległej prostej.',
      straightHalf: 166,
      radiusLeft: 150,
      radiusRight: 150,
      trackWidth: 72,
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
      straightHalf: 172,
      radiusLeft: 168,
      radiusRight: 128,
      trackWidth: 74,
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
      straightHalf: 116,
      radiusLeft: 158,
      radiusRight: 158,
      trackWidth: 78,
      defaultSurface: 'grippy_granite',
      airFence: true,
      crowdCapacity: 1800,
      standsStyle: 'municipal_single_roof',
      infieldColor: '#256129',
      unlockLeagueTier: 0
    },

    // --- ARENY KLUBOWE EKSTRALIGI (3) ---
    {
      id: 'club_motoarena',
      tier: 'club',
      tierLabel: 'Arena Klubowa',
      name: 'Moto-Twierdza Toruńska',
      lengthMeters: 325,
      shapeDesc: 'Nowoczesna, zadaszona nad trybunami arena ze świetnym nachyleniem łuków — stworzona do walki na 3 ścieżki.',
      straightHalf: 142,
      radiusLeft: 156,
      radiusRight: 156,
      trackWidth: 80,
      defaultSurface: 'grippy_granite',
      airFence: true,
      bankedBonus: 1.07,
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
      straightHalf: 220,
      radiusLeft: 164,
      radiusRight: 164,
      trackWidth: 76,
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
      straightHalf: 178,
      radiusLeft: 138,
      radiusRight: 172,
      trackWidth: 76,
      defaultSurface: 'grippy_granite',
      airFence: true,
      crowdCapacity: 4000,
      standsStyle: 'club_full_oval',
      infieldColor: '#1c5e2c',
      unlockLeagueTier: 1
    },

    // --- TURBO DUŻY STADION NARODOWY (1) ---
    {
      id: 'national_colossus',
      tier: 'national',
      tierLabel: 'Stadion Narodowy',
      name: 'PGE Kolos Narodowy',
      lengthMeters: 405,
      shapeDesc: 'Gigantyczny, dwupoziomowy kocioł na 55 000 widzów z telebimami i torem układanym na wielki finał!',
      straightHalf: 222,
      radiusLeft: 178,
      radiusRight: 178,
      trackWidth: 82,
      defaultSurface: 'grippy_granite',
      airFence: true,
      crowdCapacity: 6500,
      standsStyle: 'national_double_deck',
      infieldColor: '#175429',
      unlockLeagueTier: 2
    },

    // --- BONUSOWY TOR LODOWY (1) ---
    {
      id: 'bonus_ice_ring',
      tier: 'ice_bonus',
      tierLabel: 'Bonus: Ice Speedway',
      name: 'Lodowy Pierścień Mazury',
      lengthMeters: 330,
      shapeDesc: 'Zamarznięty tor otoczony bandami ze śniegu. Motocykle na kolcach kładą się niemal kierownicą po lodzie — uważaj na balans!',
      straightHalf: 148,
      radiusLeft: 154,
      radiusRight: 154,
      trackWidth: 74,
      defaultSurface: 'ice_sheet',
      forcedSurface: 'ice_sheet',
      airFence: true,
      crowdCapacity: 1900,
      standsStyle: 'winter_snow_stands',
      infieldColor: '#e2f1fa',
      unlockLeagueTier: 0
    }
  ];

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

  const HELMET_COLORS = [
    { id: 'red',    name: 'Czerwony (Pole A)', hex: '#ef4444', stroke: '#991b1b' },
    { id: 'blue',   name: 'Niebieski (Pole B)', hex: '#3b82f6', stroke: '#1e3a8a' },
    { id: 'white',  name: 'Biały (Pole C)',     hex: '#f8fafc', stroke: '#64748b' },
    { id: 'yellow', name: 'Żółty (Pole D)',     hex: '#facc15', stroke: '#854d0e' }
  ];

  const GRID_GIRL_THEMES = [
    { outfit: '#dc2626', accent: '#f8fafc', boardBg: '#0f172a', boardText: '#facc15' },
    { outfit: '#2563eb', accent: '#facc15', boardBg: '#0f172a', boardText: '#ffffff' },
    { outfit: '#16a34a', accent: '#ffffff', boardBg: '#111827', boardText: '#4ade80' },
    { outfit: '#9333ea', accent: '#fde047', boardBg: '#0f172a', boardText: '#f472b6' }
  ];

  const BIKES_CATALOG = [
    {
      id: 'bike_school',
      name: 'Jawa 894 Szkółkowa',
      price: 0,
      accel: 0.90,
      topSpeed: 0.91,
      clutchReaction: 0.88,
      cornerStability: 0.96,
      desc: 'Ciężki, stabilny sprzęt treningowy. Wybacza błędy, ale brakuje mu mocy pod bandą.'
    },
    {
      id: 'bike_secondhand',
      name: 'Jawa Divisov Ligowa',
      price: 1800,
      accel: 0.96,
      topSpeed: 0.97,
      clutchReaction: 0.95,
      cornerStability: 0.98,
      desc: 'Solidny motocykl pierwszoligowy po remoncie korbowodu. Dobrze klei na starcie.'
    },
    {
      id: 'bike_gm_pro',
      name: 'GM Offset Ekstraliga',
      price: 4500,
      accel: 1.04,
      topSpeed: 1.05,
      clutchReaction: 1.03,
      cornerStability: 1.02,
      desc: 'Nowoczesny leżący silnik GM po tuningu. Świetnie napędza się po zewnętrznej części toru.'
    },
    {
      id: 'bike_gp_factory',
      name: 'GM Titanium Grand Prix',
      price: 9200,
      accel: 1.12,
      topSpeed: 1.11,
      clutchReaction: 1.10,
      cornerStability: 1.06,
      desc: 'Tytanowy układ korbowy i perfekcyjne sprzęgło. Rakieta spod taśmy na Stadion Narodowy!'
    }
  ];

  const UPGRADE_PARTS = [
    { id: 'engine',   name: 'Tuning głowicy i gaźnika', baseCost: 450, bonusDesc: '+Prędkość na prostej i po szerokiej' },
    { id: 'clutch',   name: 'Sprzęgło karbonowe',       baseCost: 380, bonusDesc: '+Wyjście spod taśmy startowej' },
    { id: 'sprocket', name: 'Zębatki i przełożenie',    baseCost: 320, bonusDesc: '+Przyspieszenie z wyjścia z łuku' },
    { id: 'tires',    name: 'Komplet świeżych opon',    baseCost: 260, bonusDesc: '+Przyczepność i łatwiejszy balans' }
  ];

  // =========================================================================
  // POPRAWIONA GEOMETRIA ŻUŻLOWA (PRAWDZIWY RUCH PRZECIWNIE DO ZEGARA — W LEWO!)
  // =========================================================================
  // Na ekranie Canvas 2D (+X w prawo, +Y w dół):
  // Ruch PRZECIWNIE DO WSKAZÓWEK ZEGARA (zawodnik ma murawę ZAWSZE po LEWEJ ręce i ciągle skręca W LEWO!):
  // 1) Dolna prosta (start/meta, y > 0): jedziemy z LEWEJ NA PRAWĄ (+X), murawa jest wyżej (po lewej ręce jeźdźca)!
  // 2) 1. Łuk (prawy wiraż, środek +L, 0): kąt MALEJE od +PI/2 (dół) przez 0 (prawo) do -PI/2 (góra)!
  // 3) Górna prosta (przeciwległa, y < 0): jedziemy z PRAWEJ NA LEWĄ (-X)!
  // 4) 2. Łuk (lewy wiraż, środek -L, 0): kąt MALEJE od -PI/2 (czyli +1.5*PI, góra) przez PI (lewo) do +PI/2 (dół)!
  function buildTrackGeometry(stadium) {
    const L = stadium.straightHalf;
    const rL = stadium.radiusLeft;   // 2. łuk (po lewej stronie ekranu)
    const rR = stadium.radiusRight;  // 1. łuk (po prawej stronie ekranu — wjazd po starcie!)
    const W = stadium.trackWidth;
    const D = 2 * L;

    // Dla jajka (rR !== rL): sin(alpha) = (rR - rL) / D
    const sinA = Math.max(-0.55, Math.min(0.55, (rR - rL) / Math.max(1, D)));
    const alpha = Math.asin(sinA);
    const cosA = Math.cos(alpha);

    // Wektory normalne skierowane NA ZEWNĄTRZ toru (od murawy ku bandzie):
    // Dolna styczna: normalna skierowana w dół-lewo/prawo pod kątem (PI/2 + alpha)
    // Górna styczna: normalna skierowana w górę pod kątem (-PI/2 - alpha)
    const botNormalAng = Math.PI / 2 + alpha;
    const topNormalAng = -Math.PI / 2 - alpha;

    // Zakresy kątów dla 1. łuku (PRAWY okrąg, środek +L, 0) — jazda CCW = MALEJĄCY kąt od botRigthAng do topRightAng:
    const rightStartAng = Math.PI / 2 + alpha;   // dół prawego łuku (~ +90°)
    const rightEndAng = -Math.PI / 2 - alpha;    // góra prawego łuku (~ -90°)
    const rightSpan = rightStartAng - rightEndAng; // dodatnia rozpiętość kąta (~ PI + 2*alpha)

    // Zakresy kątów dla 2. łuku (LEWY okrąg, środek -L, 0) — jazda CCW = MALEJĄCY kąt od topLeftAng do botLeftAng:
    const leftStartAng = 1.5 * Math.PI - alpha;  // góra lewego łuku (~ +270°, czyli -90°)
    const leftEndAng = Math.PI / 2 + alpha;      // dół lewego łuku (~ +90°)
    const leftSpan = leftStartAng - leftEndAng;  // dodatnia rozpiętość kąta (~ PI - 2*alpha)

    const straightLen = D * cosA;
    const startT = 0.44; // taśma startowa na dolnej prostej (jedziemy od u=0 po lewej ku u=1 po prawej w 1. łuk!)

    function sampleAtOffset(section, u, offset) {
      const rLeftOff = rL + offset;
      const rRightOff = rR + offset;

      if (section === 'bottom') {
        // Od wyjścia z lewego (2.) łuku w PRAWO do wejścia w prawy (1.) łuk!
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
      if (section === 'right_turn') {
        // 1. Łuk (prawy): kąt maleje od rightStartAng do rightEndAng -> styczna CCW to (ang - PI/2)!
        const ang = rightStartAng - rightSpan * u;
        return {
          x: L + Math.cos(ang) * rRightOff,
          y: Math.sin(ang) * rRightOff,
          tangentAngle: ang - Math.PI / 2
        };
      }
      if (section === 'top') {
        // Przeciwległa prosta: od góry prawego (1.) łuku w LEWO do góry lewego (2.) łuku!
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
      // left_turn — 2. Łuk (lewy): kąt maleje od leftStartAng do leftEndAng -> styczna CCW to (ang - PI/2)!
      const ang = leftStartAng - leftSpan * u;
      return {
        x: -L + Math.cos(ang) * rLeftOff,
        y: Math.sin(ang) * rLeftOff,
        tangentAngle: ang - Math.PI / 2
      };
    }

    const midR_L = rL + W * 0.5;
    const midR_R = rR + W * 0.5;
    const lenBot = straightLen;
    const lenRight = rightSpan * midR_R;
    const lenTop = straightLen;
    const lenLeft = leftSpan * midR_L;
    const totalMidLen = lenBot + lenRight + lenTop + lenLeft;

    const rawStartDist = lenBot * startT;

    function getPointAtProgress(lapFrac, laneFrac = 0.5) {
      const sNorm = ((lapFrac % 1) + 1) % 1;
      const dist = (rawStartDist + sNorm * totalMidLen) % totalMidLen;
      const offset = laneFrac * W;

      if (dist < lenBot) {
        return { ...sampleAtOffset('bottom', dist / lenBot, offset), section: 'bottom' };
      }
      const d1 = dist - lenBot;
      if (d1 < lenRight) {
        return { ...sampleAtOffset('right_turn', d1 / lenRight, offset), section: 'right_turn' };
      }
      const d2 = d1 - lenRight;
      if (d2 < lenTop) {
        return { ...sampleAtOffset('top', d2 / lenTop, offset), section: 'top' };
      }
      const d3 = d2 - lenTop;
      return { ...sampleAtOffset('left_turn', d3 / lenLeft, offset), section: 'left_turn' };
    }

    // Spójny rzut punktu (px, py) na owal CCW:
    // Dla każdego punktu na ekranie:
    // - normal = (nx, ny) wskazuje NA ZEWNĄTRZ ku bandzie
    // - tangent = (ny, -nx) wskazuje NAPRZÓD w kierunku jazdy CCW (w lewo z perspektywy motocyklisty!)
    // Sprawdzenie: na dolnej prostej normal = (0, +1) [w dół] -> tangent = (+1, 0) [w prawo]!
    // Na prawym skraju 1. łuku normal = (+1, 0) [w prawo] -> tangent = (0, -1) [w górę]!
    // Na górnej prostej normal = (0, -1) [w górę] -> tangent = (-1, 0) [w lewo]! ZGADZA SIĘ W 100%!
    function projectPoint(px, py) {
      // 1) Sprawdź 1. łuk (prawy: środek +L, 0, zakres kątów [rightEndAng .. rightStartAng], ok. [-PI/2 .. +PI/2])
      const dxR = px - L;
      const dyR = py;
      const angR = Math.atan2(dyR, dxR); // [-PI .. PI]
      if (angR >= rightEndAng && angR <= rightStartAng) {
        const distC = Math.hypot(dxR, dyR) || 0.001;
        const nx = dxR / distC;
        const ny = dyR / distC;
        const u = (rightStartAng - angR) / rightSpan; // 0 na dole -> 1 na górze!
        const rawDist = lenBot + u * lenRight;
        const lapFrac = ((rawDist - rawStartDist) / totalMidLen + 1) % 1;
        return {
          offsetFromCurb: distC - rR,
          laneFrac: (distC - rR) / W,
          normalX: nx,
          normalY: ny,
          tangentX: ny,
          tangentY: -nx,
          lapFrac,
          inTurn: 1,
          turnRadius: rR,
          section: 'right_turn'
        };
      }

      // 2) Sprawdź 2. łuk (lewy: środek -L, 0, zakres kątów [leftEndAng .. leftStartAng], ok. [+PI/2 .. +1.5*PI])
      const dxL = px - (-L);
      const dyL = py;
      let angL = Math.atan2(dyL, dxL);
      if (angL < 0) angL += Math.PI * 2; // [0 .. 2*PI)
      if (angL >= leftEndAng && angL <= leftStartAng) {
        const distC = Math.hypot(dxL, dyL) || 0.001;
        const nx = dxL / distC;
        const ny = dyL / distC;
        const u = (leftStartAng - angL) / leftSpan; // 0 na górze -> 1 na dole!
        const rawDist = lenBot + lenRight + lenTop + u * lenLeft;
        const lapFrac = ((rawDist - rawStartDist) / totalMidLen + 1) % 1;
        return {
          offsetFromCurb: distC - rL,
          laneFrac: (distC - rL) / W,
          normalX: nx,
          normalY: ny,
          tangentX: ny,
          tangentY: -nx,
          lapFrac,
          inTurn: 1,
          turnRadius: rL,
          section: 'left_turn'
        };
      }

      // 3) Dolna prosta (py >= 0) lub Górna prosta (py < 0)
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
          tangentX: ny,
          tangentY: -nx,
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
        const rawDist = lenBot + lenRight + u * lenTop;
        const lapFrac = ((rawDist - rawStartDist) / totalMidLen + 1) % 1;
        return {
          offsetFromCurb: offset,
          laneFrac: offset / W,
          normalX: nx,
          normalY: ny,
          tangentX: ny,
          tangentY: -nx,
          lapFrac,
          inTurn: 0,
          turnRadius: Infinity,
          section: 'top'
        };
      }
    }

    function buildContourPoints(offset, stepsPerTurn = 36) {
      const pts = [];
      pts.push(sampleAtOffset('bottom', 0, offset));
      pts.push(sampleAtOffset('bottom', 1, offset));
      for (let i = 1; i <= stepsPerTurn; i++) {
        pts.push(sampleAtOffset('right_turn', i / stepsPerTurn, offset));
      }
      pts.push(sampleAtOffset('top', 1, offset));
      for (let i = 1; i <= stepsPerTurn; i++) {
        pts.push(sampleAtOffset('left_turn', i / stepsPerTurn, offset));
      }
      return pts;
    }

    const tapeInner = sampleAtOffset('bottom', startT, 0);
    const tapeOuter = sampleAtOffset('bottom', startT, W);

    const maxR = Math.max(rL, rR) + W;
    const standDepth = stadium.tier === 'national' ? 108 : (stadium.tier === 'club' ? 78 : (stadium.tier === 'municipal' ? 58 : 42));
    const worldHalfW = L + maxR + standDepth + 16;
    const worldHalfH = maxR + standDepth + 16;

    return {
      stadium,
      straightHalf: L,
      radiusLeft: rL,
      radiusRight: rR,
      trackWidth: W,
      alpha,
      startT,
      leftStartAng,
      leftEndAng,
      rightStartAng,
      rightEndAng,
      totalMidLen,
      tapeInner,
      tapeOuter,
      startNormal: { x: Math.cos(botNormalAng), y: Math.sin(botNormalAng) },
      startTangent: { x: Math.sin(botNormalAng), y: -Math.cos(botNormalAng) },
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

  const INDIVIDUAL_TOURNAMENT_HEATS = [
    [0, 1, 2, 3],
    [4, 5, 6, 7],
    [0, 4, 5, 2],
    [1, 6, 3, 7],
    [7, 0, 6, 1],
    [2, 3, 4, 5],
    [5, 7, 0, 3],
    [6, 2, 1, 4]
  ];

  function getStadiumById(id) { return STADIUMS.find(s => s.id === id) || STADIUMS[0]; }
  function getSurfaceById(id) { return SURFACES.find(s => s.id === id) || SURFACES[1]; }
  function getWeatherById(id) { return WEATHERS.find(w => w.id === id) || WEATHERS[0]; }
  function getTeamById(id) { return LEAGUE_TEAMS.find(t => t.id === id) || LEAGUE_TEAMS[0]; }
  function getBikeById(id) { return BIKES_CATALOG.find(b => b.id === id) || BIKES_CATALOG[0]; }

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
