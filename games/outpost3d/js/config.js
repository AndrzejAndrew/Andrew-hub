// Konfiguracja świata, budynków, fal wrogów i badań dla Posterunek 3D
window.OutpostConfig = (function () {
  const GRID_SIZE = 40;       // Siatka 40x40 kafelków (środek w 20,20)
  const TILE_SIZE = 2.0;      // Rozmiar 1 kafelka w jednostkach 3D Babylon.js
  const CORE_SIZE = 3;        // Centralny Rdzeń zajmuje 3x3 kafelki (18..20, 18..20)

  // Kierunki w układzie lewoskrętnym Babylon.js (+Z = Północ ↑, +X = Wschód →)
  // Math.atan2(dx, dz) pokrywa się bezpośrednio z polem angle!
  const DIRS = [
    { id: 0, label: 'N ↑', dx: 0,  dz: 1,  angle: 0 },
    { id: 1, label: 'E →', dx: 1,  dz: 0,  angle: Math.PI / 2 },
    { id: 2, label: 'S ↓', dx: 0,  dz: -1, angle: Math.PI },
    { id: 3, label: 'W ←', dx: -1, dz: 0,  angle: -Math.PI / 2 }
  ];

  const RESOURCES = {
    iron:    { id: 'iron',    name: 'Żelazo',   icon: '🔩', color: '#94a3b8', ammoDmgMult: 1.0 },
    copper:  { id: 'copper',  name: 'Miedź',    icon: '🟠', color: '#f97316', ammoDmgMult: 1.45 },
    crystal: { id: 'crystal', name: 'Kryształ', icon: '💎', color: '#38bdf8', ammoDmgMult: 2.1 }
  };

  // Parametry bazowe Mecha Inżynieryjnego
  const MECH = {
    speed: 9.5,            // jednostki 3D / s
    buildRange: 11.5,      // zasięg ramienia budowlanego w jednostkach 3D
    mineRange: 8.5,        // zasięg lasera górniczego / naprawczego
    mineInterval: 0.55,    // czas wydobycia 1 szt. surowca ręcznie (s)
    repairPerSec: 65,      // punkty HP naprawiane na sekundę laserem PPM
    gunRange: 14.5,        // zasięg działka pokładowego LPM
    gunCooldown: 0.24,     // s między strzałami mecha
    gunDamage: 18          // bazowe obrażenia pocisku mecha
  };

  // Katalog budynków i narzędzi paska budowy
  const BUILDINGS = [
    {
      id: 'belt',
      key: '1',
      name: 'Taśmociąg',
      icon: '➡️',
      cost: { iron: 2, copper: 0, crystal: 0 },
      hp: 70,
      powerGen: 0,
      powerUse: 0,
      rotatable: true,
      speed: 2.2, // kafelki / s
      desc: 'Transportuje surowce do Rdzenia, Działek i Reaktorów. Przeciągnij LPM, aby ułożyć linię.'
    },
    {
      id: 'miner',
      key: '2',
      name: 'Ekstraktor',
      icon: '⛏️',
      cost: { iron: 16, copper: 0, crystal: 0 },
      hp: 160,
      powerGen: 0,
      powerUse: 0, // działa bez prądu, ale w zasięgu sieci MW przyspiesza o +60%
      rotatable: true,
      cycle: 1.55,
      desc: 'Stawiany na złożu Żelaza, Miedzi lub Kryształu. W zasięgu sieci ⚡ kopie o 60% szybciej.'
    },
    {
      id: 'splitter',
      key: '3',
      name: 'Rozdzielacz',
      icon: '🔀',
      cost: { iron: 10, copper: 4, crystal: 0 },
      hp: 130,
      powerGen: 0,
      powerUse: 0,
      rotatable: true,
      desc: 'Przyjmuje surowce od tyłu i rozdziela je naprzemiennie w Lewo, Przód i Prawo.'
    },
    {
      id: 'wall',
      key: '4',
      name: 'Mur Pancerny',
      icon: '🧱',
      cost: { iron: 8, copper: 0, crystal: 0 },
      hp: 460,
      powerGen: 0,
      powerUse: 0,
      rotatable: false,
      desc: 'Ciężka zapora blokująca natarcie wrogów i chroniąca wieżyczki oraz taśmociągi.'
    },
    {
      id: 'turret_gun',
      key: '5',
      name: 'Działko',
      icon: '🔫',
      cost: { iron: 28, copper: 8, crystal: 0 },
      hp: 240,
      powerGen: 0,
      powerUse: 0,
      rotatable: false,
      isTurret: true,
      ammoMax: 24,
      ammoTypes: ['iron', 'copper'],
      range: 12.5,
      fireRate: 0.34,
      damage: 22,
      desc: 'Wieżyczka kinetyczna. Nie wymaga prądu, ale musi otrzymywać Żelazo lub Miedź (+45% obr.) z taśmociągu!'
    },
    {
      id: 'turret_laser',
      key: '6',
      name: 'Wieża Laser',
      icon: '⚡',
      cost: { iron: 35, copper: 26, crystal: 6 },
      hp: 220,
      powerGen: 0,
      powerUse: 12,
      rotatable: false,
      isTurret: true,
      ammoMax: 0,
      range: 15.0,
      fireRate: 0.48,
      damage: 34,
      desc: 'Precyzyjny emiter wiązki. Nie potrzebuje amunicji z taśm, ale pobiera 12 MW z sieci energetycznej.'
    },
    {
      id: 'turret_artillery',
      key: '7',
      name: 'Moździerz',
      icon: '💥',
      cost: { iron: 55, copper: 35, crystal: 16 },
      hp: 270,
      powerGen: 0,
      powerUse: 8,
      rotatable: false,
      isTurret: true,
      ammoMax: 16,
      ammoTypes: ['copper', 'crystal'],
      range: 20.0,
      fireRate: 1.65,
      damage: 62,
      splashRadius: 4.2,
      desc: 'Ciężka artyleria obszarowa (8 MW). Wymaga dostaw Miedzi lub Kryształu (+110% obr.) z taśmociągu.'
    },
    {
      id: 'pylon',
      key: '8',
      name: 'Słup Sieci',
      icon: '🔌',
      cost: { iron: 8, copper: 6, crystal: 0 },
      hp: 110,
      powerGen: 0,
      powerUse: 0,
      rotatable: false,
      linkRange: 7.5,   // w kafelkach
      powerRadius: 5.2, // promień zasilania budynków w kafelkach
      desc: 'Rozprowadza energię ⚡ MW z Rdzenia, Paneli i Reaktorów do Wież i Ekstraktorów.'
    },
    {
      id: 'solar',
      key: '9',
      name: 'Panel Solar',
      icon: '☀️',
      cost: { iron: 20, copper: 18, crystal: 0 },
      hp: 140,
      powerGen: 15,
      powerUse: 0,
      rotatable: false,
      powerRadius: 4.0,
      desc: 'Wytwarza stałe +15 MW czystej energii elektrycznej do sieci.'
    },
    {
      id: 'reactor',
      key: '0',
      name: 'Reaktor 💎',
      icon: '🔮',
      cost: { iron: 65, copper: 45, crystal: 20 },
      hp: 300,
      powerGen: 50,
      powerGenBoost: 105, // gdy spala Kryształ dostarczony taśmą!
      powerUse: 0,
      rotatable: false,
      powerRadius: 5.5,
      fuelDuration: 12.0,
      desc: 'Generuje +50 MW bazowo lub aż +105 MW, gdy doprowadzisz do niego taśmociągiem Kryształ 💎!'
    },
    {
      id: 'delete',
      key: 'x',
      name: 'Rozbiórka',
      icon: '🗑️',
      cost: { iron: 0, copper: 0, crystal: 0 },
      hp: 0,
      powerGen: 0,
      powerUse: 0,
      rotatable: false,
      desc: 'Demontuje wybrany budynek i zwraca 60% jego kosztu do magazynu Rdzenia.'
    }
  ];

  const BUILDING_MAP = Object.fromEntries(BUILDINGS.map(b => [b.id, b]));

  // Drzewko Badań w Laboratorium Inżynieryjnym [T]
  const TECH_TREE = [
    {
      id: 'mechWeapons',
      name: 'Przeciążenie Działka Mecha',
      maxLvl: 5,
      baseCost: { iron: 45, copper: 25, crystal: 0 },
      costMult: 1.65,
      desc: 'Zwiększa obrażenia i szybkostrzelność działka pokładowego Mecha o +28% za poziom.'
    },
    {
      id: 'mechEngineering',
      name: 'Wiązka Górniczo-Naprawcza',
      maxLvl: 4,
      baseCost: { iron: 35, copper: 20, crystal: 0 },
      costMult: 1.6,
      desc: 'Przyspiesza ręczne wydobycie i naprawę struktur PPM o +35% oraz zwiększa zasięg budowy.'
    },
    {
      id: 'beltSpeed',
      name: 'Napęd Magnetyczny Taśm',
      maxLvl: 5,
      baseCost: { iron: 40, copper: 20, crystal: 4 },
      costMult: 1.7,
      desc: 'Zwiększa prędkość przesyłu surowców na wszystkich taśmociągach o +25% za poziom.'
    },
    {
      id: 'minerSpeed',
      name: 'Głowice Wiertnicze Mk+',
      maxLvl: 5,
      baseCost: { iron: 50, copper: 25, crystal: 5 },
      costMult: 1.75,
      desc: 'Skraca cykl pracy wszystkich Ekstraktorów o 16% za poziom.'
    },
    {
      id: 'turretPower',
      name: 'Kalibracja Ogniowa Wież',
      maxLvl: 5,
      baseCost: { iron: 60, copper: 40, crystal: 12 },
      costMult: 1.8,
      desc: 'Zwiększa obrażenia Działek, Wież Laserowych i Moździerzy o +22% za poziom.'
    },
    {
      id: 'structuralArmor',
      name: 'Pancerz Kompozytowy Bazy',
      maxLvl: 4,
      baseCost: { iron: 70, copper: 30, crystal: 10 },
      costMult: 1.75,
      desc: 'Dodaje +300 maks. HP Rdzeniowi Bazy oraz wzmacnia wytrzymałość Murów i Wież o +25%.'
    },
    {
      id: 'gridEfficiency',
      name: 'Nadprzewodniki Sieci MW',
      maxLvl: 4,
      baseCost: { iron: 45, copper: 45, crystal: 15 },
      costMult: 1.8,
      desc: 'Zwiększa produkcję mocy MW w Rdzeniu, Panelach Solarnych i Reaktorach o +25% za poziom.'
    }
  ];

  // Typy jednostek wroga w falach
  const ENEMIES = {
    scout: {
      id: 'scout',
      name: 'Zwiadowca',
      hp: 48,
      speed: 5.4,
      damage: 11,
      attackRate: 0.75,
      scale: 0.85,
      color: '#f43f5e',
      reward: { iron: 3, copper: 1, crystal: 0 }
    },
    raider: {
      id: 'raider',
      name: 'Szturmowiec',
      hp: 105,
      speed: 3.7,
      damage: 20,
      attackRate: 0.95,
      scale: 1.05,
      color: '#fb923c',
      reward: { iron: 5, copper: 3, crystal: 0 }
    },
    tank: {
      id: 'tank',
      name: 'Krab Oblężniczy',
      hp: 290,
      speed: 2.25,
      damage: 42,
      attackRate: 1.3,
      scale: 1.38,
      color: '#a855f7',
      reward: { iron: 10, copper: 6, crystal: 2 }
    },
    boss: {
      id: 'boss',
      name: 'Lewiatan Sektora',
      hp: 1150,
      speed: 1.75,
      damage: 85,
      attackRate: 1.45,
      scale: 1.95,
      color: '#ef4444',
      reward: { iron: 40, copper: 30, crystal: 15 }
    }
  };

  // Pomocnik przeliczania współrzędnych siatki (gx, gz) na świat 3D (x, z)
  function gridToWorld(gx, gz) {
    const half = GRID_SIZE / 2;
    return {
      x: (gx - half + 0.5) * TILE_SIZE,
      z: (gz - half + 0.5) * TILE_SIZE
    };
  }

  function worldToGrid(wx, wz) {
    const half = GRID_SIZE / 2;
    return {
      gx: Math.floor(wx / TILE_SIZE + half),
      gz: Math.floor(wz / TILE_SIZE + half)
    };
  }

  function getTechCost(tech, currentLvl) {
    const mult = Math.pow(tech.costMult, currentLvl);
    return {
      iron: Math.round(tech.baseCost.iron * mult),
      copper: Math.round(tech.baseCost.copper * mult),
      crystal: Math.round(tech.baseCost.crystal * mult)
    };
  }

  return {
    GRID_SIZE,
    TILE_SIZE,
    CORE_SIZE,
    DIRS,
    RESOURCES,
    MECH,
    BUILDINGS,
    BUILDING_MAP,
    TECH_TREE,
    ENEMIES,
    gridToWorld,
    worldToGrid,
    getTechCost
  };
})();
