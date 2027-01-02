// Katalog 18 dołków dla Mini-Golf 3D (Babylon.js + Havok)
// Dołki 1–9: Pole Klasyczne (tier: 'classic')
// Dołki 10–18: Pole Mistrzowskie (tier: 'pro')
// Konwencja wysokości: płyta murawy o h = 0.5 i powierzchni na topY ma środek w f.y = topY - 0.25.

window.GolfCourses = [
  // =========================================================================
  // POLE KLASYCZNE (DOŁKI 1–9) — ZBALANSOWANE Z NOWYMI PRZESZKODAMI
  // =========================================================================

  // 1. Oaza na Starcie — centralny romb i boczne bunkry wymuszają grę pod kątem lub od bandy
  {
    id: 1,
    tier: 'classic',
    name: 'Oaza na Starcie',
    par: 2,
    start: { x: 0, y: 0.21, z: -6.5 },
    cup: { x: 0, y: 0, z: 6.2, radius: 0.44 },
    floors: [
      { x: 0, y: -0.25, z: 0, w: 5.8, h: 0.5, d: 16 }
    ],
    ramps: [],
    walls: [
      { x: -3.1, y: 0.2, z: 0, w: 0.4, h: 0.55, d: 16.8 },
      { x: 3.1, y: 0.2, z: 0, w: 0.4, h: 0.55, d: 16.8 },
      { x: 0, y: 0.2, z: -8.2, w: 6.6, h: 0.55, d: 0.4 },
      { x: 0, y: 0.2, z: 8.2, w: 6.6, h: 0.55, d: 0.4 },
      // Centralny rombowy filar blokujący prostą linię
      { x: 0, y: 0.22, z: -0.4, w: 1.15, h: 0.6, d: 1.15, rotY: Math.PI / 4 }
    ],
    zones: [
      { type: 'sand', x: -2.0, y: 0, z: 2.5, w: 1.35, d: 2.6 },
      { type: 'sand', x: 2.0, y: 0, z: 2.5, w: 1.35, d: 2.6 }
    ],
    obstacles: [],
    pipes: []
  },

  // 2. Zakręt Rykoszetu — zakręt L ze skośną bandą 45°, bunkrem w narożniku i krzyżakiem
  {
    id: 2,
    tier: 'classic',
    name: 'Zakręt Rykoszetu',
    par: 3,
    start: { x: -3.5, y: 0.21, z: -6.5 },
    cup: { x: 5.0, y: 0, z: 4.5, radius: 0.44 },
    floors: [
      { x: -3.5, y: -0.25, z: 0, w: 5.0, h: 0.5, d: 15 },
      { x: 2.5, y: -0.25, z: 4.5, w: 7.0, h: 0.5, d: 6.0 }
    ],
    ramps: [],
    walls: [
      { x: -6.2, y: 0.2, z: 0, w: 0.4, h: 0.55, d: 15.4 },
      { x: -3.5, y: 0.2, z: -7.7, w: 5.8, h: 0.55, d: 0.4 },
      { x: -0.8, y: 0.2, z: -3.1, w: 0.4, h: 0.55, d: 9.2 },
      { x: 0, y: 0.2, z: 7.7, w: 12.8, h: 0.55, d: 0.4 },
      { x: 2.6, y: 0.2, z: 1.3, w: 7.2, h: 0.55, d: 0.4 },
      { x: 6.2, y: 0.2, z: 4.5, w: 0.4, h: 0.55, d: 6.8 },
      { x: -4.7, y: 0.22, z: 6.2, w: 3.6, h: 0.6, d: 0.4, rotY: -Math.PI / 4 }
    ],
    zones: [
      { type: 'sand', x: -1.9, y: 0, z: 2.6, w: 1.6, d: 1.9 }
    ],
    obstacles: [
      { type: 'spinner', x: 1.8, y: 0, z: 4.5, radius: 1.45, speed: 1.7, blades: 2, phase: 0 }
    ],
    pipes: []
  },

  // 3. Brama Strażnika — podwójna asymetryczna szykana, suwak i pułapka piaskowa za dołkiem
  {
    id: 3,
    tier: 'classic',
    name: 'Brama Strażnika',
    par: 3,
    start: { x: 1.4, y: 0.21, z: -7.8 },
    cup: { x: -1.2, y: 0, z: 7.2, radius: 0.44 },
    floors: [
      { x: 0, y: -0.25, z: 0, w: 6.8, h: 0.5, d: 18.4 }
    ],
    ramps: [],
    walls: [
      { x: -3.6, y: 0.2, z: 0, w: 0.4, h: 0.55, d: 19.2 },
      { x: 3.6, y: 0.2, z: 0, w: 0.4, h: 0.55, d: 19.2 },
      { x: 0, y: 0.2, z: -9.4, w: 7.6, h: 0.55, d: 0.4 },
      { x: 0, y: 0.2, z: 9.4, w: 7.6, h: 0.55, d: 0.4 },
      // Szykana 1 (przejście z lewej)
      { x: 0.9, y: 0.2, z: -3.4, w: 4.8, h: 0.55, d: 0.45 },
      // Szykana 2 (przejście z prawej)
      { x: -0.9, y: 0.2, z: 0.6, w: 4.8, h: 0.55, d: 0.45 }
    ],
    zones: [
      { type: 'sand', x: 0, y: 0, z: 8.5, w: 5.8, d: 1.1 }
    ],
    obstacles: [
      { type: 'slider', x: 0, y: 0.28, z: 4.2, w: 2.5, h: 0.6, d: 0.5, rangeX: 2.0, speed: 2.0, phase: 0 }
    ],
    pipes: []
  },

  // 4. Obrotowy Mostek — start i dołek po przekątnej + krzyżak obracający się na wąskiej kładce
  {
    id: 4,
    tier: 'classic',
    name: 'Obrotowy Mostek',
    par: 3,
    start: { x: -1.9, y: 0.21, z: -8.2 },
    cup: { x: 1.9, y: 0, z: 8.2, radius: 0.44 },
    floors: [
      { x: 0, y: -0.25, z: -6.8, w: 6.4, h: 0.5, d: 6.0 },
      { x: 0, y: 0.35, z: 0, w: 2.2, h: 0.5, d: 3.6 },
      { x: 0, y: -0.25, z: 6.8, w: 6.4, h: 0.5, d: 6.0 }
    ],
    ramps: [
      { x: 0, z1: -3.8, y1: 0, z2: -1.8, y2: 0.6, w: 2.2, sideWalls: false },
      { x: 0, z1: 1.8, y1: 0.6, z2: 3.8, y2: 0, w: 2.2, sideWalls: false }
    ],
    walls: [
      { x: -3.4, y: 0.2, z: -6.8, w: 0.4, h: 0.55, d: 6.4 },
      { x: 3.4, y: 0.2, z: -6.8, w: 0.4, h: 0.55, d: 6.4 },
      { x: 0, y: 0.2, z: -10.0, w: 7.2, h: 0.55, d: 0.4 },
      { x: -2.15, y: 0.2, z: -3.8, w: 2.1, h: 0.55, d: 0.4 },
      { x: 2.15, y: 0.2, z: -3.8, w: 2.1, h: 0.55, d: 0.4 },
      { x: -3.4, y: 0.2, z: 6.8, w: 0.4, h: 0.55, d: 6.4 },
      { x: 3.4, y: 0.2, z: 6.8, w: 0.4, h: 0.55, d: 6.4 },
      { x: 0, y: 0.2, z: 10.0, w: 7.2, h: 0.55, d: 0.4 },
      { x: -2.15, y: 0.2, z: 3.8, w: 2.1, h: 0.55, d: 0.4 },
      { x: 2.15, y: 0.2, z: 3.8, w: 2.1, h: 0.55, d: 0.4 }
    ],
    zones: [
      { type: 'sand', x: -1.9, y: 0, z: 7.4, w: 2.0, d: 2.4 }
    ],
    obstacles: [
      { type: 'spinner', x: 0, y: 0.6, z: 0, radius: 1.05, speed: 1.85, blades: 2, phase: 0.5 },
      { type: 'bumper', x: 0, y: 0.25, z: 5.5, radius: 0.48 }
    ],
    pipes: []
  },

  // 5. Stary Wiatrak — bunkry przed skrzydłami wiatraka oraz boczny spadek greenu za tunelem
  {
    id: 5,
    tier: 'classic',
    name: 'Stary Wiatrak',
    par: 3,
    start: { x: 0, y: 0.21, z: -8.0 },
    cup: { x: -1.3, y: 0, z: 7.6, radius: 0.44 },
    floors: [
      { x: 0, y: -0.25, z: 0, w: 6.8, h: 0.5, d: 19 }
    ],
    ramps: [],
    walls: [
      { x: -3.6, y: 0.2, z: 0, w: 0.4, h: 0.55, d: 19.8 },
      { x: 3.6, y: 0.2, z: 0, w: 0.4, h: 0.55, d: 19.8 },
      { x: 0, y: 0.2, z: -9.7, w: 7.6, h: 0.55, d: 0.4 },
      { x: 0, y: 0.2, z: 9.7, w: 7.6, h: 0.55, d: 0.4 },
      { x: -2.15, y: 0.45, z: 0.2, w: 2.5, h: 1.0, d: 0.6 },
      { x: 2.15, y: 0.45, z: 0.2, w: 2.5, h: 1.0, d: 0.6 }
    ],
    zones: [
      { type: 'sand', x: -2.1, y: 0, z: -1.6, w: 2.1, d: 1.8 },
      { type: 'sand', x: 2.1, y: 0, z: -1.6, w: 2.1, d: 1.8 },
      { type: 'slope', x: 0, y: 0, z: 4.2, w: 5.8, d: 3.4, forceX: 2.4, forceZ: 0 },
      { type: 'sand', x: 2.2, y: 0, z: 6.8, w: 1.8, d: 2.6 }
    ],
    obstacles: [
      { type: 'windmill', x: 0, y: 0, z: 0.2, speed: 1.55, bladeLen: 1.85 }
    ],
    pipes: []
  },

  // 6. Lot nad Przepaścią — boczny najazd z dopalaczem na skocznię + ruchomy strażnik lądowiska
  {
    id: 6,
    tier: 'classic',
    name: 'Lot nad Przepaścią',
    par: 3,
    start: { x: -1.6, y: 0.21, z: -8.4 },
    cup: { x: 1.8, y: 0, z: 8.0, radius: 0.44 },
    floors: [
      { x: 0, y: -0.25, z: -6.4, w: 6.2, h: 0.5, d: 6.4 },
      { x: 0, y: -0.25, z: 5.8, w: 7.2, h: 0.5, d: 8.4 }
    ],
    ramps: [
      { x: 0, z1: -3.2, y1: 0, z2: -0.8, y2: 0.64, w: 2.8, sideWalls: true }
    ],
    walls: [
      { x: -3.3, y: 0.2, z: -6.4, w: 0.4, h: 0.55, d: 6.8 },
      { x: 3.3, y: 0.2, z: -6.4, w: 0.4, h: 0.55, d: 6.8 },
      { x: 0, y: 0.2, z: -9.8, w: 7.0, h: 0.55, d: 0.4 },
      { x: -3.8, y: 0.2, z: 5.8, w: 0.4, h: 0.55, d: 8.8 },
      { x: 3.8, y: 0.2, z: 5.8, w: 0.4, h: 0.55, d: 8.8 },
      { x: 0, y: 0.2, z: 10.2, w: 8.0, h: 0.55, d: 0.4 },
      // Osłona przed dołkiem na wyspie lądowania
      { x: 1.8, y: 0.2, z: 6.1, w: 2.1, h: 0.55, d: 0.4 }
    ],
    zones: [
      { type: 'boost', x: 0, y: 0, z: -4.3, w: 2.2, d: 1.7, dirX: 0, dirZ: 1, force: 9.0 },
      { type: 'sand', x: -2.1, y: 0, z: 7.2, w: 2.2, d: 2.8 }
    ],
    obstacles: [
      { type: 'slider', x: 0, y: 0.28, z: 3.6, w: 2.3, h: 0.6, d: 0.5, rangeX: 2.1, speed: 1.9, phase: 0.3 }
    ],
    pipes: []
  },

  // 7. Aleja Pinballowa — lodowe rynny boczne, skośne odbłyśniki, bumpery i krzyżak przed flagą
  {
    id: 7,
    tier: 'classic',
    name: 'Aleja Pinballowa',
    par: 3,
    start: { x: 0, y: 0.21, z: -8.4 },
    cup: { x: 0, y: 0, z: 8.0, radius: 0.44 },
    floors: [
      { x: 0, y: -0.25, z: 0, w: 7.6, h: 0.5, d: 20 }
    ],
    ramps: [],
    walls: [
      { x: -4.0, y: 0.2, z: 0, w: 0.4, h: 0.55, d: 20.8 },
      { x: 4.0, y: 0.2, z: 0, w: 0.4, h: 0.55, d: 20.8 },
      { x: 0, y: 0.2, z: -10.2, w: 8.4, h: 0.55, d: 0.4 },
      { x: 0, y: 0.2, z: 10.2, w: 8.4, h: 0.55, d: 0.4 },
      { x: -3.0, y: 0.22, z: 9.1, w: 2.1, h: 0.6, d: 0.4, rotY: -Math.PI / 4 },
      { x: 3.0, y: 0.22, z: 9.1, w: 2.1, h: 0.6, d: 0.4, rotY: Math.PI / 4 }
    ],
    zones: [
      { type: 'ice', x: -2.8, y: 0, z: 0.5, w: 1.5, d: 11.0 },
      { type: 'ice', x: 2.8, y: 0, z: 0.5, w: 1.5, d: 11.0 }
    ],
    obstacles: [
      { type: 'bumper', x: 0, y: 0.25, z: -3.6, radius: 0.58 },
      { type: 'bumper', x: -1.45, y: 0.25, z: -0.6, radius: 0.54 },
      { type: 'bumper', x: 1.45, y: 0.25, z: -0.6, radius: 0.54 },
      { type: 'bumper', x: 0, y: 0.25, z: 2.3, radius: 0.56 },
      { type: 'spinner', x: 0, y: 0, z: 5.5, radius: 1.4, speed: 1.95, blades: 2, phase: 0 }
    ],
    pipes: []
  },

  // 8. Kuźnia Młotów — dwa suwaki w przeciwfazie, podnoszona brama na skrócie i piaszczysty objazd
  {
    id: 8,
    tier: 'classic',
    name: 'Kuźnia Młotów',
    par: 4,
    start: { x: -1.8, y: 0.21, z: -8.8 },
    cup: { x: 1.8, y: 0, z: 8.6, radius: 0.44 },
    floors: [
      { x: 0, y: -0.25, z: 0, w: 7.6, h: 0.5, d: 21 }
    ],
    ramps: [],
    walls: [
      { x: -4.0, y: 0.2, z: 0, w: 0.4, h: 0.55, d: 21.8 },
      { x: 4.0, y: 0.2, z: 0, w: 0.4, h: 0.55, d: 21.8 },
      { x: 0, y: 0.2, z: -10.7, w: 8.4, h: 0.55, d: 0.4 },
      { x: 0, y: 0.2, z: 10.7, w: 8.4, h: 0.55, d: 0.4 },
      // Mur środkowy dzielący skrót z bramą (lewo) od piaszczystego objazdu (prawo)
      { x: 0.2, y: 0.2, z: 0, w: 3.4, h: 0.55, d: 0.5 }
    ],
    zones: [
      { type: 'sand', x: 2.8, y: 0, z: 0, w: 1.7, d: 3.8 }
    ],
    obstacles: [
      { type: 'slider', x: 0, y: 0.28, z: -4.2, w: 2.6, h: 0.6, d: 0.5, rangeX: 2.1, speed: 2.1, phase: 0 },
      { type: 'gate', x: -2.6, y: 0, z: 0, w: 2.1, h: 0.65, d: 0.48, liftH: 0.85, speed: 1.85, phase: 0 },
      { type: 'slider', x: 0, y: 0.28, z: 4.4, w: 2.6, h: 0.6, d: 0.5, rangeX: 2.1, speed: 2.1, phase: Math.PI }
    ],
    pipes: []
  },

  // 9. Taras Mistrzów — finał Pola Klasycznego: wiatrak, stromy podjazd na y = 0.9 i 4-ramienny krzyżak
  {
    id: 9,
    tier: 'classic',
    name: 'Taras Mistrzów',
    par: 4,
    start: { x: 0, y: 0.21, z: -9.5 },
    cup: { x: 0, y: 0.9, z: 8.6, radius: 0.44 },
    floors: [
      { x: 0, y: -0.25, z: -6.5, w: 7.4, h: 0.5, d: 8.0 },
      { x: 0, y: 0.65, z: 6.4, w: 7.4, h: 0.5, d: 8.0 }
    ],
    ramps: [
      { x: 0, z1: -2.5, y1: 0, z2: 2.4, y2: 0.9, w: 3.0, sideWalls: true }
    ],
    walls: [
      { x: -3.9, y: 0.2, z: -6.5, w: 0.4, h: 0.55, d: 8.4 },
      { x: 3.9, y: 0.2, z: -6.5, w: 0.4, h: 0.55, d: 8.4 },
      { x: 0, y: 0.2, z: -10.7, w: 8.2, h: 0.55, d: 0.4 },
      { x: -2.6, y: 0.2, z: -2.5, w: 2.2, h: 0.55, d: 0.4 },
      { x: 2.6, y: 0.2, z: -2.5, w: 2.2, h: 0.55, d: 0.4 },
      { x: -3.9, y: 1.1, z: 6.4, w: 0.4, h: 0.55, d: 8.4 },
      { x: 3.9, y: 1.1, z: 6.4, w: 0.4, h: 0.55, d: 8.4 },
      { x: 0, y: 1.1, z: 10.6, w: 8.2, h: 0.55, d: 0.4 },
      { x: -2.6, y: 1.1, z: 2.4, w: 2.2, h: 0.55, d: 0.4 },
      { x: 2.6, y: 1.1, z: 2.4, w: 2.2, h: 0.55, d: 0.4 }
    ],
    zones: [
      { type: 'sand', x: -2.4, y: 0, z: -4.2, w: 1.8, d: 2.0 },
      { type: 'sand', x: 2.4, y: 0, z: -4.2, w: 1.8, d: 2.0 }
    ],
    obstacles: [
      { type: 'windmill', x: 0, y: 0, z: -5.5, speed: 1.6, bladeLen: 1.9 },
      { type: 'spinner', x: 0, y: 0.9, z: 4.8, radius: 1.35, speed: 1.65, blades: 4, phase: 0 },
      { type: 'bumper', x: -1.75, y: 1.15, z: 7.1, radius: 0.48 },
      { type: 'bumper', x: 1.75, y: 1.15, z: 7.1, radius: 0.48 }
    ],
    pipes: []
  },

  // =========================================================================
  // POLE MISTRZOWSKIE (DOŁKI 10–18) — WYSOKIE WYZWANIE
  // =========================================================================

  // 10. Lodowy Slalom — śliska grobla w kształcie litery S bez bocznych barierek nad wodą
  {
    id: 10,
    tier: 'pro',
    name: 'Lodowy Slalom',
    par: 3,
    start: { x: -2.0, y: 0.21, z: -8.2 },
    cup: { x: 2.2, y: 0, z: 8.6, radius: 0.44 },
    floors: [
      { x: -2.0, y: -0.25, z: -7.5, w: 5.2, h: 0.5, d: 5.0 },
      { x: -2.0, y: -0.25, z: -2.0, w: 2.8, h: 0.5, d: 6.0 },
      { x: 0.1, y: -0.25, z: 0, w: 4.2, h: 0.5, d: 2.8 },
      { x: 2.2, y: -0.25, z: 3.4, w: 2.8, h: 0.5, d: 6.0 },
      { x: 2.2, y: -0.25, z: 8.5, w: 5.4, h: 0.5, d: 4.4 }
    ],
    ramps: [],
    walls: [
      // Osłona wyspy startowej
      { x: -2.0, y: 0.2, z: -10.2, w: 5.6, h: 0.55, d: 0.4 },
      { x: -4.8, y: 0.2, z: -7.5, w: 0.4, h: 0.55, d: 5.4 },
      { x: 0.8, y: 0.2, z: -7.5, w: 0.4, h: 0.55, d: 5.4 },
      // Skośne bandy prowadzące na załamaniach lodowej grobli
      { x: -2.4, y: 0.22, z: 0.4, w: 2.5, h: 0.6, d: 0.4, rotY: -Math.PI / 4 },
      { x: 2.6, y: 0.22, z: -0.4, w: 2.5, h: 0.6, d: 0.4, rotY: -Math.PI / 4 },
      // Osłona wyspy końcowej
      { x: 2.2, y: 0.2, z: 10.9, w: 5.8, h: 0.55, d: 0.4 },
      { x: -0.7, y: 0.2, z: 8.5, w: 0.4, h: 0.55, d: 4.8 },
      { x: 5.1, y: 0.2, z: 8.5, w: 0.4, h: 0.55, d: 4.8 }
    ],
    zones: [
      { type: 'ice', x: -2.0, y: 0, z: -2.2, w: 2.4, d: 5.4 },
      { type: 'ice', x: 2.2, y: 0, z: 3.4, w: 2.4, d: 5.2 }
    ],
    obstacles: [
      { type: 'spinner', x: 2.2, y: 0, z: 3.4, radius: 1.15, speed: 1.75, blades: 2, phase: 0 }
    ],
    pipes: []
  },

  // 11. Dwie Rury — wybór między strzeżonym skrótem (błękitna rura) a bezpieczniejszym objazdem (fioletowa)
  {
    id: 11,
    tier: 'pro',
    name: 'Dwie Rury',
    par: 3,
    start: { x: 0, y: 0.21, z: -9.0 },
    cup: { x: 0, y: 0.6, z: 8.6, radius: 0.44 },
    floors: [
      // Wyspa 1: wybór rury
      { x: 0, y: -0.25, z: -6.8, w: 7.6, h: 0.5, d: 6.8 },
      // Wyspa 2: pośrednia (dla fioletowej rury)
      { x: 1.6, y: -0.25, z: 0.2, w: 4.4, h: 0.5, d: 4.4 },
      // Wyspa 3: podwyższony taras z dołkiem (y = 0.6)
      { x: 0, y: 0.35, z: 7.4, w: 7.2, h: 0.5, d: 6.4 }
    ],
    ramps: [
      { x: 1.6, z1: 2.4, y1: 0, z2: 4.2, y2: 0.6, w: 2.2, sideWalls: false }
    ],
    walls: [
      { x: -4.0, y: 0.2, z: -6.8, w: 0.4, h: 0.55, d: 7.2 },
      { x: 4.0, y: 0.2, z: -6.8, w: 0.4, h: 0.55, d: 7.2 },
      { x: 0, y: 0.2, z: -10.4, w: 8.4, h: 0.55, d: 0.4 },
      { x: 0, y: 0.2, z: -3.2, w: 8.4, h: 0.55, d: 0.4 },
      // Wyspa 2
      { x: -0.8, y: 0.2, z: 0.2, w: 0.4, h: 0.55, d: 4.8 },
      { x: 4.0, y: 0.2, z: 0.2, w: 0.4, h: 0.55, d: 4.8 },
      { x: 1.6, y: 0.2, z: -2.2, w: 5.2, h: 0.55, d: 0.4 },
      // Wyspa 3 (y = 0.6 -> w.y = 0.8)
      { x: -3.8, y: 0.8, z: 7.4, w: 0.4, h: 0.55, d: 6.8 },
      { x: 3.8, y: 0.8, z: 7.4, w: 0.4, h: 0.55, d: 6.8 },
      { x: 0, y: 0.8, z: 10.8, w: 8.0, h: 0.55, d: 0.4 },
      { x: -1.65, y: 0.8, z: 4.2, w: 4.3, h: 0.55, d: 0.4 }
    ],
    zones: [
      { type: 'sand', x: 2.2, y: 0, z: -6.2, w: 2.4, d: 2.0 }
    ],
    obstacles: [
      { type: 'slider', x: -2.1, y: 0.28, z: -5.8, w: 1.8, h: 0.6, d: 0.45, rangeX: 1.2, speed: 2.4, phase: 0 },
      { type: 'bumper', x: 0, y: 0.85, z: 6.6, radius: 0.48 }
    ],
    pipes: [
      // Błękitna rura (trudniejszy wlot -> bezpośredni skok na górną wyspę przed dołek)
      {
        inX: -2.2, inY: 0, inZ: -4.0,
        outX: -1.8, outY: 0.6, outZ: 5.4,
        dirX: 0.42, dirZ: 0.91, exitSpeed: 6.8,
        color: '#38bdf8'
      },
      // Fioletowa rura (łatwiejszy wlot -> zrzut na wyspę pośrednią przed wąski podjazd)
      {
        inX: 2.2, inY: 0, inZ: -4.0,
        outX: 1.6, outY: 0, outZ: -1.1,
        dirX: 0, dirZ: 1, exitSpeed: 6.2,
        color: '#a855f7'
      }
    ]
  },

  // 12. Wydmy Faraona — stromy grzbiet 3D w poprzek toru, rozległe bunkry i pochylnie
  {
    id: 12,
    tier: 'pro',
    name: 'Wydmy Faraona',
    par: 4,
    start: { x: 2.0, y: 0.21, z: -9.0 },
    cup: { x: -2.0, y: 0, z: 8.4, radius: 0.44 },
    floors: [
      { x: 0, y: -0.25, z: -6.5, w: 8.0, h: 0.5, d: 8.0 },
      { x: 0, y: -0.25, z: 6.5, w: 8.0, h: 0.5, d: 8.0 }
    ],
    ramps: [
      // Grzbiet piramidy: podjazd na y = 0.72 i zjazd na y = 0
      { x: 0, z1: -2.5, y1: 0, z2: 0, y2: 0.72, w: 8.0, sideWalls: true },
      { x: 0, z1: 0, y1: 0.72, z2: 2.5, y2: 0, w: 8.0, sideWalls: true }
    ],
    walls: [
      { x: -4.2, y: 0.2, z: -6.5, w: 0.4, h: 0.55, d: 8.4 },
      { x: 4.2, y: 0.2, z: -6.5, w: 0.4, h: 0.55, d: 8.4 },
      { x: 0, y: 0.2, z: -10.7, w: 8.8, h: 0.55, d: 0.4 },
      { x: -4.2, y: 0.2, z: 6.5, w: 0.4, h: 0.55, d: 8.4 },
      { x: 4.2, y: 0.2, z: 6.5, w: 0.4, h: 0.55, d: 8.4 },
      { x: 0, y: 0.2, z: 10.7, w: 8.8, h: 0.55, d: 0.4 },
      // Dwa obeliski na samym szczycie grzbietu zawężające prześwit
      { x: -2.3, y: 0.98, z: 0, w: 2.6, h: 0.65, d: 0.55 },
      { x: 2.3, y: 0.98, z: 0, w: 2.6, h: 0.65, d: 0.55 }
    ],
    zones: [
      { type: 'sand', x: -2.2, y: 0, z: -6.2, w: 2.8, d: 3.4 },
      { type: 'sand', x: 2.2, y: 0, z: 5.0, w: 2.8, d: 3.2 },
      { type: 'sand', x: -2.0, y: 0, z: 4.2, w: 2.2, d: 1.8 },
      { type: 'slope', x: 0, y: 0, z: 7.5, w: 3.2, d: 4.0, forceX: 2.6, forceZ: 0 }
    ],
    obstacles: [
      { type: 'spinner', x: 0, y: 0, z: 5.6, radius: 1.5, speed: -1.8, blades: 4, phase: 0 }
    ],
    pipes: []
  },

  // 13. Katapulta Turbo — daleki skok z pasem Boost nad 4-metrową przepaścią na oblodzone lądowisko
  {
    id: 13,
    tier: 'pro',
    name: 'Katapulta Turbo',
    par: 3,
    start: { x: 0, y: 0.21, z: -9.4 },
    cup: { x: -2.1, y: 0, z: 8.4, radius: 0.44 },
    floors: [
      { x: 0, y: -0.25, z: -7.5, w: 6.4, h: 0.5, d: 6.0 },
      { x: 0, y: -0.25, z: 6.2, w: 7.6, h: 0.5, d: 8.8 }
    ],
    ramps: [
      { x: 0, z1: -4.5, y1: 0, z2: -2.0, y2: 0.82, w: 2.8, sideWalls: true }
    ],
    walls: [
      { x: -3.4, y: 0.2, z: -7.5, w: 0.4, h: 0.55, d: 6.4 },
      { x: 3.4, y: 0.2, z: -7.5, w: 0.4, h: 0.55, d: 6.4 },
      { x: 0, y: 0.2, z: -10.7, w: 7.2, h: 0.55, d: 0.4 },
      { x: -4.0, y: 0.2, z: 6.2, w: 0.4, h: 0.55, d: 9.2 },
      { x: 4.0, y: 0.2, z: 6.2, w: 0.4, h: 0.55, d: 9.2 },
      { x: 0, y: 0.2, z: 10.8, w: 8.4, h: 0.55, d: 0.4 },
      { x: 2.8, y: 0.22, z: 9.6, w: 2.2, h: 0.6, d: 0.4, rotY: Math.PI / 4 }
    ],
    zones: [
      { type: 'boost', x: 0, y: 0, z: -5.3, w: 2.2, d: 1.8, dirX: 0, dirZ: 1, force: 13.0 },
      { type: 'ice', x: 0, y: 0, z: 5.2, w: 2.6, d: 5.6 },
      { type: 'sand', x: 0, y: 0, z: 9.6, w: 3.2, d: 1.4 }
    ],
    obstacles: [
      { type: 'spinner', x: 0, y: 0, z: -7.0, radius: 1.25, speed: 1.85, blades: 2, phase: 0 },
      { type: 'bumper', x: -1.8, y: 0.25, z: 4.8, radius: 0.52 },
      { type: 'bumper', x: 1.8, y: 0.25, z: 4.8, radius: 0.52 }
    ],
    pipes: []
  },

  // 14. Bliźniacze Wiatraki — dwa przeciwbieżne wiatraki obok siebie + brama czasowa w murze
  {
    id: 14,
    tier: 'pro',
    name: 'Bliźniacze Wiatraki',
    par: 4,
    start: { x: 0, y: 0.21, z: -9.2 },
    cup: { x: 0, y: 0, z: 8.6, radius: 0.44 },
    floors: [
      { x: 0, y: -0.25, z: 0, w: 8.8, h: 0.5, d: 21 }
    ],
    ramps: [],
    walls: [
      { x: -4.6, y: 0.2, z: 0, w: 0.4, h: 0.55, d: 21.8 },
      { x: 4.6, y: 0.2, z: 0, w: 0.4, h: 0.55, d: 21.8 },
      { x: 0, y: 0.2, z: -10.7, w: 9.6, h: 0.55, d: 0.4 },
      { x: 0, y: 0.2, z: 10.7, w: 9.6, h: 0.55, d: 0.4 },
      // Przegrody w linii wiatraków (z = -2.2) — zostawiają tylko 2 tunele pod śmigłami
      { x: 0, y: 0.45, z: -2.2, w: 1.7, h: 1.0, d: 0.65 },
      { x: -3.75, y: 0.45, z: -2.2, w: 1.4, h: 1.0, d: 0.65 },
      { x: 3.75, y: 0.45, z: -2.2, w: 1.4, h: 1.0, d: 0.65 },
      // Drugi mur obronny (z = 3.2) z bramą czasową pośrodku i bocznymi szczelinami
      { x: -2.2, y: 0.2, z: 3.2, w: 2.2, h: 0.55, d: 0.5 },
      { x: 2.2, y: 0.2, z: 3.2, w: 2.2, h: 0.55, d: 0.5 }
    ],
    zones: [
      { type: 'sand', x: -3.8, y: 0, z: 3.2, w: 1.0, d: 2.8 },
      { type: 'sand', x: 3.8, y: 0, z: 3.2, w: 1.0, d: 2.8 }
    ],
    obstacles: [
      { type: 'windmill', x: -2.2, y: 0, z: -2.2, speed: 1.65, bladeLen: 1.8 },
      { type: 'windmill', x: 2.2, y: 0, z: -2.2, speed: -1.65, bladeLen: 1.8 },
      { type: 'gate', x: 0, y: 0, z: 3.2, w: 2.1, h: 0.65, d: 0.48, liftH: 0.85, speed: 2.0, phase: 0.5 },
      { type: 'bumper', x: -1.4, y: 0.25, z: 6.4, radius: 0.5 },
      { type: 'bumper', x: 1.4, y: 0.25, z: 6.4, radius: 0.5 }
    ],
    pipes: []
  },

  // 15. Spirala Architekta — zawijany tor wokół otwartej laguny z 3 narożnikami 45°
  {
    id: 15,
    tier: 'pro',
    name: 'Spirala Architekta',
    par: 4,
    start: { x: -5.2, y: 0.21, z: -6.6 },
    cup: { x: -0.9, y: 0, z: -3.2, radius: 0.44 },
    floors: [
      // Ramię 1 (lewe: x = -6.6 .. -3.8, z = -8.0 .. 6.0)
      { x: -5.2, y: -0.25, z: -1.0, w: 2.8, h: 0.5, d: 14.0 },
      // Ramię 2 (górne: x = -3.8 .. 3.8, z = 3.2 .. 6.0)
      { x: 0, y: -0.25, z: 4.6, w: 7.6, h: 0.5, d: 2.8 },
      // Ramię 3 (prawe: x = 3.8 .. 6.6, z = -5.4 .. 6.0)
      { x: 5.2, y: -0.25, z: 0.3, w: 2.8, h: 0.5, d: 11.4 },
      // Sanktuarium z dołkiem (x = -2.6 .. 3.8, z = -5.4 .. -1.0)
      { x: 0.6, y: -0.25, z: -3.2, w: 6.4, h: 0.5, d: 4.4 }
    ],
    ramps: [],
    walls: [
      // Zewnętrzny obrys spirali
      { x: -5.2, y: 0.2, z: -8.2, w: 3.2, h: 0.55, d: 0.4 },
      { x: -6.8, y: 0.2, z: -1.0, w: 0.4, h: 0.55, d: 14.4 },
      { x: 0, y: 0.2, z: 6.2, w: 14.0, h: 0.55, d: 0.4 },
      { x: 6.8, y: 0.2, z: 0.3, w: 0.4, h: 0.55, d: 11.8 },
      { x: 2.1, y: 0.2, z: -5.6, w: 9.8, h: 0.55, d: 0.4 },
      // Wewnętrzne krawędzie wokół laguny (zostawiają otwarte widoki, ale chronią zakręty)
      { x: -3.6, y: 0.2, z: -2.4, w: 0.4, h: 0.55, d: 11.2 },
      { x: 0, y: 0.2, z: 3.0, w: 7.2, h: 0.55, d: 0.4 },
      { x: 3.6, y: 0.2, z: 1.0, w: 0.4, h: 0.55, d: 4.0 },
      { x: -2.8, y: 0.2, z: -3.2, w: 0.4, h: 0.55, d: 4.8 },
      { x: 0.4, y: 0.2, z: -0.8, w: 6.4, h: 0.55, d: 0.4 },
      // 3 lustra bilardowe 45° w narożnikach spirali
      { x: -5.5, y: 0.22, z: 4.9, w: 2.4, h: 0.6, d: 0.4, rotY: -Math.PI / 4 },
      { x: 5.5, y: 0.22, z: 4.9, w: 2.4, h: 0.6, d: 0.4, rotY: Math.PI / 4 },
      { x: 5.5, y: 0.22, z: -4.3, w: 2.4, h: 0.6, d: 0.4, rotY: -Math.PI / 4 }
    ],
    zones: [
      { type: 'boost', x: -5.2, y: 0, z: -1.5, w: 1.8, d: 2.4, dirX: 0, dirZ: 1, force: 8.5 },
      { type: 'ice', x: 0, y: 0, z: 4.6, w: 4.6, d: 2.2 },
      { type: 'sand', x: 5.2, y: 0, z: 0.2, w: 1.6, d: 2.6 }
    ],
    obstacles: [
      { type: 'spinner', x: 1.6, y: 0, z: -3.2, radius: 1.15, speed: 1.9, blades: 2, phase: 0 }
    ],
    pipes: []
  },

  // 16. Karuzela Chaosu — centralna sala z 3 zazębiającymi się krzyżakami i złotą rurą skrótu
  {
    id: 16,
    tier: 'pro',
    name: 'Karuzela Chaosu',
    par: 4,
    start: { x: 0, y: 0.21, z: -8.6 },
    cup: { x: 0, y: 0.75, z: 9.4, radius: 0.44 },
    floors: [
      { x: 0, y: -0.25, z: -7.0, w: 5.4, h: 0.5, d: 5.0 },
      { x: 0, y: -0.25, z: -0.2, w: 9.2, h: 0.5, d: 8.6 },
      { x: 0, y: 0.50, z: 9.0, w: 6.4, h: 0.5, d: 4.6 }
    ],
    ramps: [
      { x: 0, z1: 4.1, y1: 0, z2: 6.7, y2: 0.75, w: 2.4, sideWalls: false }
    ],
    walls: [
      { x: -2.9, y: 0.2, z: -7.0, w: 0.4, h: 0.55, d: 5.4 },
      { x: 2.9, y: 0.2, z: -7.0, w: 0.4, h: 0.55, d: 5.4 },
      { x: 0, y: 0.2, z: -9.7, w: 6.2, h: 0.55, d: 0.4 },
      // Centralna sala
      { x: -4.8, y: 0.2, z: -0.2, w: 0.4, h: 0.55, d: 9.0 },
      { x: 4.8, y: 0.2, z: -0.2, w: 0.4, h: 0.55, d: 9.0 },
      { x: -3.75, y: 0.2, z: -4.7, w: 2.1, h: 0.55, d: 0.4 },
      { x: 3.75, y: 0.2, z: -4.7, w: 2.1, h: 0.55, d: 0.4 },
      { x: -2.9, y: 0.2, z: 4.3, w: 3.4, h: 0.55, d: 0.4 },
      { x: 2.9, y: 0.2, z: 4.3, w: 3.4, h: 0.55, d: 0.4 },
      // Górny taras (y = 0.75 -> w.y = 0.95)
      { x: -3.4, y: 0.95, z: 9.0, w: 0.4, h: 0.55, d: 5.0 },
      { x: 3.4, y: 0.95, z: 9.0, w: 0.4, h: 0.55, d: 5.0 },
      { x: 0, y: 0.95, z: 11.5, w: 7.2, h: 0.55, d: 0.4 },
      { x: -2.3, y: 0.95, z: 6.7, w: 2.2, h: 0.55, d: 0.4 },
      { x: 2.3, y: 0.95, z: 6.7, w: 2.2, h: 0.55, d: 0.4 }
    ],
    zones: [
      { type: 'ice', x: 0, y: 0, z: -0.2, w: 5.2, d: 5.2 },
      { type: 'sand', x: 3.4, y: 0, z: 2.5, w: 1.8, d: 2.2 }
    ],
    obstacles: [
      { type: 'spinner', x: 0, y: 0, z: -1.8, radius: 1.55, speed: 1.75, blades: 4, phase: 0 },
      { type: 'spinner', x: -2.3, y: 0, z: 0.8, radius: 1.45, speed: -1.95, blades: 4, phase: 0.4 },
      { type: 'spinner', x: 2.3, y: 0, z: 0.8, radius: 1.45, speed: -1.95, blades: 4, phase: 0.4 },
      { type: 'bumper', x: -1.5, y: 1.0, z: 8.2, radius: 0.45 },
      { type: 'bumper', x: 1.5, y: 1.0, z: 8.2, radius: 0.45 }
    ],
    pipes: [
      {
        inX: -3.5, inY: 0, inZ: 3.2,
        outX: -2.0, outY: 0.75, outZ: 7.6,
        dirX: 0.55, dirZ: 0.83, exitSpeed: 5.2,
        color: '#f59e0b'
      }
    ]
  },

  // 17. Lodowy Most Mgieł — kładka ze suwakiem, wiatrak na lodzie i rura na wysoką wyspę (y = 0.9)
  {
    id: 17,
    tier: 'pro',
    name: 'Lodowy Most Mgieł',
    par: 4,
    start: { x: -1.8, y: 0.21, z: -9.4 },
    cup: { x: 1.6, y: 0.9, z: 9.2, radius: 0.44 },
    floors: [
      // Wyspa 1: start (z = -11.0 .. -5.8)
      { x: 0, y: -0.25, z: -8.4, w: 6.2, h: 0.5, d: 5.2 },
      // Wąski mostek (y_top = 0.55, z = -4.0 .. -0.8)
      { x: 0, y: 0.30, z: -2.4, w: 2.0, h: 0.5, d: 3.2 },
      // Wyspa 2: lodowa twierdza z wiatrakiem i wlotem rury (z = 1.0 .. 6.2)
      { x: 0, y: -0.25, z: 3.6, w: 6.8, h: 0.5, d: 5.2 },
      // Wyspa 3: górna sanktuarium (y_top = 0.9, z = 7.2 .. 11.6)
      { x: 0, y: 0.65, z: 9.4, w: 6.8, h: 0.5, d: 4.4 }
    ],
    ramps: [
      { x: 0, z1: -5.8, y1: 0, z2: -4.0, y2: 0.55, w: 2.0, sideWalls: false },
      { x: 0, z1: -0.8, y1: 0.55, z2: 1.0, y2: 0, w: 2.0, sideWalls: false }
    ],
    walls: [
      { x: -3.3, y: 0.2, z: -8.4, w: 0.4, h: 0.55, d: 5.6 },
      { x: 3.3, y: 0.2, z: -8.4, w: 0.4, h: 0.55, d: 5.6 },
      { x: 0, y: 0.2, z: -11.2, w: 7.0, h: 0.55, d: 0.4 },
      { x: -2.05, y: 0.2, z: -5.8, w: 2.1, h: 0.55, d: 0.4 },
      { x: 2.05, y: 0.2, z: -5.8, w: 2.1, h: 0.55, d: 0.4 },
      // Wyspa 2
      { x: -3.6, y: 0.2, z: 3.6, w: 0.4, h: 0.55, d: 5.6 },
      { x: 3.6, y: 0.2, z: 3.6, w: 0.4, h: 0.55, d: 5.6 },
      { x: 0, y: 0.2, z: 6.4, w: 7.6, h: 0.55, d: 0.4 },
      { x: -2.15, y: 0.45, z: 3.3, w: 2.5, h: 1.0, d: 0.55 },
      { x: 2.15, y: 0.45, z: 3.3, w: 2.5, h: 1.0, d: 0.55 },
      // Wyspa 3 (y = 0.9 -> w.y = 1.1)
      { x: -3.6, y: 1.1, z: 9.4, w: 0.4, h: 0.55, d: 4.8 },
      { x: 3.6, y: 1.1, z: 9.4, w: 0.4, h: 0.55, d: 4.8 },
      { x: 0, y: 1.1, z: 11.8, w: 7.6, h: 0.55, d: 0.4 },
      { x: 0, y: 1.1, z: 7.0, w: 7.6, h: 0.55, d: 0.4 }
    ],
    zones: [
      { type: 'slope', x: 0, y: 0, z: -7.4, w: 5.2, d: 2.2, forceX: 2.2, forceZ: 0 },
      { type: 'ice', x: 0, y: 0, z: 2.1, w: 5.6, d: 2.0 },
      { type: 'sand', x: 0, y: 0.9, z: 10.6, w: 5.6, d: 1.1 }
    ],
    obstacles: [
      { type: 'slider', x: 0, y: 0.82, z: -2.4, w: 1.1, h: 0.55, d: 0.45, rangeX: 0.95, speed: 2.2, phase: 0 },
      { type: 'windmill', x: 0, y: 0, z: 3.3, speed: 1.7, bladeLen: 1.85 },
      { type: 'spinner', x: 0, y: 0.9, z: 9.2, radius: 1.1, speed: 2.0, blades: 2, phase: 0 }
    ],
    pipes: [
      {
        inX: 0, inY: 0, inZ: 5.3,
        outX: -2.2, outY: 0.9, outZ: 8.6,
        dirX: 1, dirZ: 0.15, exitSpeed: 6.4,
        color: '#38bdf8'
      }
    ]
  },

  // 18. Cytadela Królewska (PAR 5) — Wielki 3-poziomowy Finał (y = 0 -> 0.75 -> 1.50) ze skrótem szmaragdowej rury
  {
    id: 18,
    tier: 'pro',
    name: 'Cytadela Królewska',
    par: 5,
    start: { x: 0, y: 0.21, z: -10.6 },
    cup: { x: 0, y: 1.5, z: 11.4, radius: 0.44 },
    floors: [
      // Poziom 1: Dolny dziedziniec (y = 0, z = -12.0 .. -4.4)
      { x: 0, y: -0.25, z: -8.2, w: 8.4, h: 0.5, d: 7.6 },
      // Poziom 2: Środkowy bastion (y = 0.75, z = -1.4 .. 5.0)
      { x: 0, y: 0.50, z: 1.8, w: 8.4, h: 0.5, d: 6.4 },
      // Poziom 3: Królewski Donżon (y = 1.50, z = 8.0 .. 13.6)
      { x: 0, y: 1.25, z: 10.8, w: 7.0, h: 0.5, d: 5.6 }
    ],
    ramps: [
      { x: 0, z1: -4.4, y1: 0, z2: -1.4, y2: 0.75, w: 3.0, sideWalls: true },
      { x: 0, z1: 5.0, y1: 0.75, z2: 8.0, y2: 1.50, w: 2.5, sideWalls: false }
    ],
    walls: [
      // Poziom 1 (w.y = 0.2)
      { x: -4.4, y: 0.2, z: -8.2, w: 0.4, h: 0.55, d: 8.0 },
      { x: 4.4, y: 0.2, z: -8.2, w: 0.4, h: 0.55, d: 8.0 },
      { x: 0, y: 0.2, z: -12.2, w: 9.2, h: 0.55, d: 0.4 },
      { x: -2.95, y: 0.2, z: -4.4, w: 2.9, h: 0.55, d: 0.4 },
      { x: 2.95, y: 0.2, z: -4.4, w: 2.9, h: 0.55, d: 0.4 },
      { x: -2.4, y: 0.45, z: -7.5, w: 2.9, h: 1.0, d: 0.55 },
      { x: 2.4, y: 0.45, z: -7.5, w: 2.9, h: 1.0, d: 0.55 },
      // Poziom 2 (y = 0.75 -> w.y = 0.95)
      { x: -4.4, y: 0.95, z: 1.8, w: 0.4, h: 0.55, d: 6.8 },
      { x: 4.4, y: 0.95, z: 1.8, w: 0.4, h: 0.55, d: 6.8 },
      { x: -2.95, y: 0.95, z: -1.4, w: 2.9, h: 0.55, d: 0.4 },
      { x: 2.95, y: 0.95, z: -1.4, w: 2.9, h: 0.55, d: 0.4 },
      { x: -2.85, y: 0.95, z: 5.0, w: 3.1, h: 0.55, d: 0.4 },
      { x: 2.85, y: 0.95, z: 5.0, w: 3.1, h: 0.55, d: 0.4 },
      // Poziom 3 (y = 1.50 -> w.y = 1.70)
      { x: -3.7, y: 1.7, z: 10.8, w: 0.4, h: 0.55, d: 6.0 },
      { x: 3.7, y: 1.7, z: 10.8, w: 0.4, h: 0.55, d: 6.0 },
      { x: 0, y: 1.7, z: 13.8, w: 7.8, h: 0.55, d: 0.4 },
      { x: -2.45, y: 1.7, z: 8.0, w: 2.3, h: 0.55, d: 0.4 },
      { x: 2.45, y: 1.7, z: 8.0, w: 2.3, h: 0.55, d: 0.4 }
    ],
    zones: [
      { type: 'sand', x: 2.6, y: 0, z: -5.6, w: 2.4, d: 1.8 },
      { type: 'boost', x: 0, y: 0, z: -5.3, w: 2.0, d: 1.5, dirX: 0, dirZ: 1, force: 8.5 },
      { type: 'ice', x: 0, y: 0.75, z: 1.8, w: 3.6, d: 4.8 },
      { type: 'slope', x: -1.8, y: 1.5, z: 10.2, w: 2.2, d: 3.2, forceX: -2.3, forceZ: 0 },
      { type: 'slope', x: 1.8, y: 1.5, z: 10.2, w: 2.2, d: 3.2, forceX: 2.3, forceZ: 0 }
    ],
    obstacles: [
      { type: 'windmill', x: 0, y: 0, z: -7.5, speed: 1.65, bladeLen: 1.85 },
      { type: 'slider', x: -2.8, y: 0.28, z: -6.2, w: 1.5, h: 0.6, d: 0.42, rangeX: 0.9, speed: 2.5, phase: 0 },
      { type: 'spinner', x: 0, y: 0.75, z: 1.8, radius: 1.6, speed: -1.85, blades: 4, phase: 0.2 },
      { type: 'gate', x: 0, y: 0.75, z: 4.4, w: 2.3, h: 0.65, d: 0.45, liftH: 0.85, speed: 1.9, phase: 0 },
      { type: 'bumper', x: -1.35, y: 1.75, z: 10.1, radius: 0.48 },
      { type: 'bumper', x: 1.35, y: 1.75, z: 10.1, radius: 0.48 }
    ],
    pipes: [
      // Ukryty szmaragdowy skrót za suwakiem na lewej flance Poziomu 1 -> skok na Poziom 2
      {
        inX: -3.1, inY: 0, inZ: -5.2,
        outX: -2.8, outY: 0.75, outZ: 3.2,
        dirX: 0.68, dirZ: 0.73, exitSpeed: 6.2,
        color: '#22c55e'
      }
    ]
  }
];
