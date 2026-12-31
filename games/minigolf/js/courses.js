// Definicje dołków dla Mini-Golf 3D (Babylon.js + Havok)
// Każdy element ma wymiary {w, h, d} oraz pozycję {x, y, z}.
window.GolfCourses = [
  {
    id: 1,
    name: 'Prosty Start',
    par: 2,
    start: { x: 0, y: 0.35, z: -6.5 },
    cup: { x: 0, y: 0, z: 6.2, radius: 0.48 },
    floors: [
      { x: 0, y: -0.25, z: 0, w: 6, h: 0.5, d: 16 }
    ],
    walls: [
      // Bandy zewnętrzne
      { x: -3.2, y: 0.3, z: 0, w: 0.4, h: 0.8, d: 16.8 },
      { x: 3.2, y: 0.3, z: 0, w: 0.4, h: 0.8, d: 16.8 },
      { x: 0, y: 0.3, z: -8.2, w: 6.8, h: 0.8, d: 0.4 },
      { x: 0, y: 0.3, z: 8.2, w: 6.8, h: 0.8, d: 0.4 }
    ],
    obstacles: []
  },
  {
    id: 2,
    name: 'Szykana',
    par: 3,
    start: { x: -1.6, y: 0.35, z: -7.5 },
    cup: { x: 1.6, y: 0, z: 7.2, radius: 0.48 },
    floors: [
      { x: 0, y: -0.25, z: 0, w: 7, h: 0.5, d: 18 }
    ],
    walls: [
      { x: -3.7, y: 0.3, z: 0, w: 0.4, h: 0.8, d: 18.8 },
      { x: 3.7, y: 0.3, z: 0, w: 0.4, h: 0.8, d: 18.8 },
      { x: 0, y: 0.3, z: -9.2, w: 7.8, h: 0.8, d: 0.4 },
      { x: 0, y: 0.3, z: 9.2, w: 7.8, h: 0.8, d: 0.4 },
      // Wewnętrzne przeszkody
      { x: -1.5, y: 0.3, z: -2.2, w: 4.0, h: 0.8, d: 0.5 },
      { x: 1.5, y: 0.3, z: 2.5, w: 4.0, h: 0.8, d: 0.5 }
    ],
    obstacles: []
  },
  {
    id: 3,
    name: 'Brama Strażnika',
    par: 3,
    start: { x: 0, y: 0.35, z: -8.0 },
    cup: { x: 0, y: 0, z: 7.5, radius: 0.48 },
    floors: [
      { x: 0, y: -0.25, z: 0, w: 7.6, h: 0.5, d: 19 }
    ],
    walls: [
      { x: -4.0, y: 0.3, z: 0, w: 0.4, h: 0.8, d: 19.8 },
      { x: 4.0, y: 0.3, z: 0, w: 0.4, h: 0.8, d: 19.8 },
      { x: 0, y: 0.3, z: -9.7, w: 8.4, h: 0.8, d: 0.4 },
      { x: 0, y: 0.3, z: 9.7, w: 8.4, h: 0.8, d: 0.4 }
    ],
    obstacles: [
      // Ruchomy słupek / belka poprzeczna
      { type: 'slider', x: 0, y: 0.35, z: 0.5, w: 2.4, h: 0.9, d: 0.5, rangeX: 2.4, speed: 1.7 }
    ]
  }
];
