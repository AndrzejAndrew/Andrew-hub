// Katalog 9 dołków dla Mini-Golf 3D (Babylon.js + Havok)
// Konwencja wysokości: górna powierzchnia głównej murawy to y = 0 (bryła podłogi ma y = -0.25, h = 0.5).
// Płyta podłogi zawierająca współrzędne (cup.x, cup.z) na wysokości cup.y jest w models.js
// automatycznie rozcinana wokół otworu, tworząc prawdziwy, fizyczny dołek 3D.

window.GolfCourses = [
  // 1. Rozgrzewka
  {
    id: 1,
    name: 'Prosty Start',
    par: 2,
    start: { x: 0, y: 0.21, z: -6.5 },
    cup: { x: 0, y: 0, z: 6.2, radius: 0.44 },
    floors: [
      { x: 0, y: -0.25, z: 0, w: 5.6, h: 0.5, d: 16 }
    ],
    ramps: [],
    walls: [
      { x: -3.0, y: 0.2, z: 0, w: 0.4, h: 0.55, d: 16.8 },
      { x: 3.0, y: 0.2, z: 0, w: 0.4, h: 0.55, d: 16.8 },
      { x: 0, y: 0.2, z: -8.2, w: 6.4, h: 0.55, d: 0.4 },
      { x: 0, y: 0.2, z: 8.2, w: 6.4, h: 0.55, d: 0.4 }
    ],
    obstacles: []
  },

  // 2. Zakręt L z ukośną bandą bilardową 45°
  {
    id: 2,
    name: 'Zakręt Rykoszetu',
    par: 3,
    start: { x: -3.5, y: 0.21, z: -6.5 },
    cup: { x: 5.2, y: 0, z: 4.5, radius: 0.44 },
    floors: [
      { x: -3.5, y: -0.25, z: 0, w: 5.0, h: 0.5, d: 15 },
      { x: 2.5, y: -0.25, z: 4.5, w: 7.0, h: 0.5, d: 6.0 }
    ],
    ramps: [],
    walls: [
      // Lewe ramię pionowe
      { x: -6.2, y: 0.2, z: 0, w: 0.4, h: 0.55, d: 15.4 },
      { x: -3.5, y: 0.2, z: -7.7, w: 5.8, h: 0.55, d: 0.4 },
      { x: -0.8, y: 0.2, z: -3.1, w: 0.4, h: 0.55, d: 9.2 },
      // Górne ramię poziome
      { x: 0, y: 0.2, z: 7.7, w: 12.8, h: 0.55, d: 0.4 },
      { x: 2.6, y: 0.2, z: 1.3, w: 7.2, h: 0.55, d: 0.4 },
      { x: 6.2, y: 0.2, z: 4.5, w: 0.4, h: 0.55, d: 6.8 },
      // Skośny narożnik 45° odbijający piłkę w prawo
      { x: -4.7, y: 0.22, z: 6.2, w: 3.6, h: 0.6, d: 0.4, rotY: -Math.PI / 4 }
    ],
    obstacles: []
  },

  // 3. Szykana + ruchoma brama
  {
    id: 3,
    name: 'Brama Strażnika',
    par: 3,
    start: { x: 0, y: 0.21, z: -7.6 },
    cup: { x: 0, y: 0, z: 7.4, radius: 0.44 },
    floors: [
      { x: 0, y: -0.25, z: 0, w: 6.8, h: 0.5, d: 18 }
    ],
    ramps: [],
    walls: [
      { x: -3.6, y: 0.2, z: 0, w: 0.4, h: 0.55, d: 18.8 },
      { x: 3.6, y: 0.2, z: 0, w: 0.4, h: 0.55, d: 18.8 },
      { x: 0, y: 0.2, z: -9.2, w: 7.6, h: 0.55, d: 0.4 },
      { x: 0, y: 0.2, z: 9.2, w: 7.6, h: 0.55, d: 0.4 },
      { x: -2.0, y: 0.2, z: -2.8, w: 2.8, h: 0.55, d: 0.45 },
      { x: 2.0, y: 0.2, z: -2.8, w: 2.8, h: 0.55, d: 0.45 }
    ],
    obstacles: [
      { type: 'slider', x: 0, y: 0.25, z: 2.2, w: 2.5, h: 0.6, d: 0.5, rangeX: 2.1, speed: 1.8, phase: 0 }
    ]
  },

  // 4. Wąski mostek nad wodą (dwa podjazdy + kładka bez bocznych barierek)
  {
    id: 4,
    name: 'Wąski Mostek',
    par: 3,
    start: { x: 0, y: 0.21, z: -8.2 },
    cup: { x: 0, y: 0, z: 8.2, radius: 0.44 },
    floors: [
      { x: 0, y: -0.25, z: -6.8, w: 6.4, h: 0.5, d: 6.0 },
      { x: 0, y: 0.35, z: 0, w: 2.1, h: 0.5, d: 3.6 },
      { x: 0, y: -0.25, z: 6.8, w: 6.4, h: 0.5, d: 6.0 }
    ],
    ramps: [
      { x: 0, z1: -3.8, y1: 0, z2: -1.8, y2: 0.6, w: 2.1, sideWalls: false },
      { x: 0, z1: 1.8, y1: 0.6, z2: 3.8, y2: 0, w: 2.1, sideWalls: false }
    ],
    walls: [
      // Wyspa startowa
      { x: -3.4, y: 0.2, z: -6.8, w: 0.4, h: 0.55, d: 6.4 },
      { x: 3.4, y: 0.2, z: -6.8, w: 0.4, h: 0.55, d: 6.4 },
      { x: 0, y: 0.2, z: -10.0, w: 7.2, h: 0.55, d: 0.4 },
      { x: -2.15, y: 0.2, z: -3.8, w: 2.1, h: 0.55, d: 0.4 },
      { x: 2.15, y: 0.2, z: -3.8, w: 2.1, h: 0.55, d: 0.4 },
      // Wyspa z dołkiem
      { x: -3.4, y: 0.2, z: 6.8, w: 0.4, h: 0.55, d: 6.4 },
      { x: 3.4, y: 0.2, z: 6.8, w: 0.4, h: 0.55, d: 6.4 },
      { x: 0, y: 0.2, z: 10.0, w: 7.2, h: 0.55, d: 0.4 },
      { x: -2.15, y: 0.2, z: 3.8, w: 2.1, h: 0.55, d: 0.4 },
      { x: 2.15, y: 0.2, z: 3.8, w: 2.1, h: 0.55, d: 0.4 }
    ],
    obstacles: []
  },

  // 5. Klasyczny Wiatrak z obrotowymi łopatami
  {
    id: 5,
    name: 'Stary Wiatrak',
    par: 3,
    start: { x: 0, y: 0.21, z: -8.0 },
    cup: { x: 0, y: 0, z: 7.6, radius: 0.44 },
    floors: [
      { x: 0, y: -0.25, z: 0, w: 6.6, h: 0.5, d: 19 }
    ],
    ramps: [],
    walls: [
      { x: -3.5, y: 0.2, z: 0, w: 0.4, h: 0.55, d: 19.8 },
      { x: 3.5, y: 0.2, z: 0, w: 0.4, h: 0.55, d: 19.8 },
      { x: 0, y: 0.2, z: -9.7, w: 7.4, h: 0.55, d: 0.4 },
      { x: 0, y: 0.2, z: 9.7, w: 7.4, h: 0.55, d: 0.4 },
      // Murki po bokach wiatraka z prześwitem na środku
      { x: -2.1, y: 0.45, z: 0.4, w: 2.4, h: 1.0, d: 0.6 },
      { x: 2.1, y: 0.45, z: 0.4, w: 2.4, h: 1.0, d: 0.6 }
    ],
    obstacles: [
      { type: 'windmill', x: 0, y: 0, z: 0.4, speed: 1.45, bladeLen: 1.85 }
    ]
  },

  // 6. Skocznia nad przerwą
  {
    id: 6,
    name: 'Lot nad Przepaścią',
    par: 3,
    start: { x: 0, y: 0.21, z: -8.2 },
    cup: { x: 0, y: 0, z: 7.8, radius: 0.44 },
    floors: [
      { x: 0, y: -0.25, z: -6.4, w: 6.0, h: 0.5, d: 6.4 },
      { x: 0, y: -0.25, z: 5.8, w: 6.8, h: 0.5, d: 8.4 }
    ],
    ramps: [
      // Krótka rampa wyrzucająca piłkę w powietrze nad przerwą z = -0.8 .. +1.6
      { x: 0, z1: -3.2, y1: 0, z2: -0.8, y2: 0.62, w: 3.2, sideWalls: true }
    ],
    walls: [
      { x: -3.2, y: 0.2, z: -6.4, w: 0.4, h: 0.55, d: 6.8 },
      { x: 3.2, y: 0.2, z: -6.4, w: 0.4, h: 0.55, d: 6.8 },
      { x: 0, y: 0.2, z: -9.8, w: 6.8, h: 0.55, d: 0.4 },
      // Wyspa lądowania
      { x: -3.6, y: 0.2, z: 5.8, w: 0.4, h: 0.55, d: 8.8 },
      { x: 3.6, y: 0.2, z: 5.8, w: 0.4, h: 0.55, d: 8.8 },
      { x: 0, y: 0.2, z: 10.2, w: 7.6, h: 0.55, d: 0.4 }
    ],
    obstacles: []
  },

  // 7. Pinball / Bumpery sprężyste
  {
    id: 7,
    name: 'Aleja Pinballowa',
    par: 3,
    start: { x: 0, y: 0.21, z: -8.2 },
    cup: { x: 0, y: 0, z: 8.0, radius: 0.44 },
    floors: [
      { x: 0, y: -0.25, z: 0, w: 7.4, h: 0.5, d: 19.6 }
    ],
    ramps: [],
    walls: [
      { x: -3.9, y: 0.2, z: 0, w: 0.4, h: 0.55, d: 20.4 },
      { x: 3.9, y: 0.2, z: 0, w: 0.4, h: 0.55, d: 20.4 },
      { x: 0, y: 0.2, z: -10.0, w: 8.2, h: 0.55, d: 0.4 },
      { x: 0, y: 0.2, z: 10.0, w: 8.2, h: 0.55, d: 0.4 }
    ],
    obstacles: [
      { type: 'bumper', x: 0, y: 0.25, z: -2.8, radius: 0.55 },
      { type: 'bumper', x: -1.7, y: 0.25, z: 0.2, radius: 0.55 },
      { type: 'bumper', x: 1.7, y: 0.25, z: 0.2, radius: 0.55 },
      { type: 'bumper', x: -0.9, y: 0.25, z: 3.4, radius: 0.5 },
      { type: 'bumper', x: 0.9, y: 0.25, z: 3.4, radius: 0.5 }
    ]
  },

  // 8. Podwójne suwaki w przeciwfazie + szykana
  {
    id: 8,
    name: 'Kuźnia Młotów',
    par: 4,
    start: { x: -1.8, y: 0.21, z: -8.8 },
    cup: { x: 1.8, y: 0, z: 8.6, radius: 0.44 },
    floors: [
      { x: 0, y: -0.25, z: 0, w: 7.4, h: 0.5, d: 21 }
    ],
    ramps: [],
    walls: [
      { x: -3.9, y: 0.2, z: 0, w: 0.4, h: 0.55, d: 21.8 },
      { x: 3.9, y: 0.2, z: 0, w: 0.4, h: 0.55, d: 21.8 },
      { x: 0, y: 0.2, z: -10.7, w: 8.2, h: 0.55, d: 0.4 },
      { x: 0, y: 0.2, z: 10.7, w: 8.2, h: 0.55, d: 0.4 },
      { x: 1.1, y: 0.2, z: 0, w: 4.8, h: 0.55, d: 0.45 }
    ],
    obstacles: [
      { type: 'slider', x: 0, y: 0.25, z: -3.8, w: 2.6, h: 0.6, d: 0.5, rangeX: 2.1, speed: 2.0, phase: 0 },
      { type: 'slider', x: 0, y: 0.25, z: 4.2, w: 2.6, h: 0.6, d: 0.5, rangeX: 2.1, speed: 2.0, phase: Math.PI }
    ]
  },

  // 9. Finał: podjazd na podwyższony taras zamkowy (y = 0.9) z wiatrakiem i bumperami
  {
    id: 9,
    name: 'Taras Mistrzów',
    par: 4,
    start: { x: 0, y: 0.21, z: -9.5 },
    cup: { x: 0, y: 0.9, z: 8.6, radius: 0.44 },
    floors: [
      // Dolny dziedziniec (y = 0)
      { x: 0, y: -0.25, z: -6.5, w: 7.2, h: 0.5, d: 8.0 },
      // Górny taras (powierzchnia na y = 0.9 -> środek bryły y = 0.65, h = 0.5)
      { x: 0, y: 0.65, z: 6.2, w: 7.2, h: 0.5, d: 7.6 }
    ],
    ramps: [
      { x: 0, z1: -2.5, y1: 0, z2: 2.4, y2: 0.9, w: 3.4, sideWalls: true }
    ],
    walls: [
      // Dolny dziedziniec
      { x: -3.8, y: 0.2, z: -6.5, w: 0.4, h: 0.55, d: 8.4 },
      { x: 3.8, y: 0.2, z: -6.5, w: 0.4, h: 0.55, d: 8.4 },
      { x: 0, y: 0.2, z: -10.7, w: 8.0, h: 0.55, d: 0.4 },
      { x: -2.65, y: 0.2, z: -2.5, w: 1.9, h: 0.55, d: 0.4 },
      { x: 2.65, y: 0.2, z: -2.5, w: 1.9, h: 0.55, d: 0.4 },
      // Górny taras (bandy na wysokości y = 1.1)
      { x: -3.8, y: 1.1, z: 6.2, w: 0.4, h: 0.55, d: 8.0 },
      { x: 3.8, y: 1.1, z: 6.2, w: 0.4, h: 0.55, d: 8.0 },
      { x: 0, y: 1.1, z: 10.2, w: 8.0, h: 0.55, d: 0.4 },
      { x: -2.65, y: 1.1, z: 2.4, w: 1.9, h: 0.55, d: 0.4 },
      { x: 2.65, y: 1.1, z: 2.4, w: 1.9, h: 0.55, d: 0.4 }
    ],
    obstacles: [
      { type: 'windmill', x: 0, y: 0, z: -5.2, speed: 1.55, bladeLen: 1.9 },
      { type: 'bumper', x: -1.6, y: 1.15, z: 5.4, radius: 0.5 },
      { type: 'bumper', x: 1.6, y: 1.15, z: 5.4, radius: 0.5 }
    ]
  }
];
