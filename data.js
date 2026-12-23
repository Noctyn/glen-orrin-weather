/* Glen Orrin — 24-Hour Weather Schedule, Exact 4-Color Palettes & Pixel Bitmaps */

window.WeatherData = (() => {
  // Exact 4-color palettes [dark, midDark, midLight, light] sampled from reference frames
  // plus outer viewport backdrop color
  const KEYFRAMES = [
    {
      hour: 0,
      outer: '#162d44',
      pal: ['#081428', '#183860', '#6094ac', '#f8e4b0'],
      cloud: 0.08, rain: 0, mist: 0.12, night: 1.0, sunset: 0, birds: 0, cabinLit: 1.0,
    },
    {
      hour: 5,
      outer: '#1d324c',
      pal: ['#0c1a30', '#244068', '#6a96ae', '#f8e4b4'],
      cloud: 0.12, rain: 0, mist: 0.25, night: 0.92, sunset: 0, birds: 0.1, cabinLit: 0.95,
    },
    {
      hour: 6,
      outer: '#d7a28c',
      pal: ['#242e48', '#a04d5c', '#e6947c', '#fce4bc'],
      cloud: 0.25, rain: 0, mist: 0.65, night: 0.25, sunset: 0.25, birds: 0.6, cabinLit: 0.45,
    },
    {
      hour: 7,
      outer: '#f3caa7',
      pal: ['#243048', '#c45458', '#f8a47c', '#fce8c0'],
      cloud: 0.30, rain: 0, mist: 0.85, night: 0, sunset: 0.18, birds: 1.0, cabinLit: 0.0,
    },
    {
      hour: 8,
      outer: '#f0dfb6',
      pal: ['#143844', '#48907e', '#efb886', '#fceec4'],
      cloud: 0.32, rain: 0, mist: 0.35, night: 0, sunset: 0, birds: 0.65, cabinLit: 0.0,
    },
    {
      hour: 10,
      outer: '#ede2b6',
      pal: ['#103c48', '#148894', '#84d0c0', '#fcf0cc'],
      cloud: 0.36, rain: 0, mist: 0.08, night: 0, sunset: 0, birds: 0.25, cabinLit: 0.0,
    },
    {
      hour: 12,
      outer: '#e8e1be',
      pal: ['#0c3848', '#1474a8', '#74c4cc', '#fcf4d8'],
      cloud: 0.42, rain: 0, mist: 0.0, night: 0, sunset: 0, birds: 0.15, cabinLit: 0.0,
    },
    {
      hour: 13,
      outer: '#e2dcc0',
      pal: ['#0c3848', '#1b72a0', '#7cc0c6', '#fbf1d6'],
      cloud: 0.58, rain: 0, mist: 0.0, night: 0, sunset: 0, birds: 0.0, cabinLit: 0.0,
    },
    {
      hour: 14,
      outer: '#d8d4b7',
      pal: ['#0c3848', '#287094', '#84b8bc', '#f8ecd4'],
      cloud: 0.84, rain: 0.06, mist: 0.18, night: 0, sunset: 0, birds: 0.0, cabinLit: 0.1,
    },
    {
      hour: 15,
      outer: '#91a699',
      pal: ['#102028', '#34585c', '#80a098', '#e8e8c4'],
      cloud: 1.0, rain: 1.0, mist: 0.32, night: 0, sunset: 0, birds: 0.0, cabinLit: 0.55,
    },
    {
      hour: 16,
      outer: '#93a899',
      pal: ['#102028', '#34585c', '#82a296', '#eae8c2'],
      cloud: 0.96, rain: 0.92, mist: 0.28, night: 0, sunset: 0, birds: 0.0, cabinLit: 0.55,
    },
    {
      hour: 17,
      outer: '#acb58c',
      pal: ['#102428', '#34605c', '#98ac84', '#f4e8bc'],
      cloud: 0.65, rain: 0.16, mist: 0.18, night: 0, sunset: 0.22, birds: 0.2, cabinLit: 0.25,
    },
    {
      hour: 18,
      outer: '#d8b67b',
      pal: ['#1f1f28', '#78483c', '#d09c5a', '#fae4a6'],
      cloud: 0.44, rain: 0, mist: 0.12, night: 0, sunset: 0.65, birds: 0.5, cabinLit: 0.65,
    },
    {
      hour: 19,
      outer: '#efb66f',
      pal: ['#281820', '#a83428', '#f0903c', '#fce094'],
      cloud: 0.38, rain: 0, mist: 0.10, night: 0, sunset: 1.0, birds: 0.85, cabinLit: 1.0,
    },
    {
      hour: 20,
      outer: '#c9846c',
      pal: ['#142038', '#385c7c', '#e88c72', '#fce4b8'],
      cloud: 0.28, rain: 0, mist: 0.08, night: 0.55, sunset: 0.55, birds: 0.25, cabinLit: 1.0,
    },
    {
      hour: 21,
      outer: '#2d3f58',
      pal: ['#0a1830', '#1d3e66', '#7294a8', '#f8e4b2'],
      cloud: 0.12, rain: 0, mist: 0.06, night: 0.92, sunset: 0.08, birds: 0.0, cabinLit: 1.0,
    },
    {
      hour: 22,
      outer: '#162d44',
      pal: ['#081428', '#183860', '#6094ac', '#f8e4b0'],
      cloud: 0.06, rain: 0, mist: 0.06, night: 1.0, sunset: 0, birds: 0.0, cabinLit: 1.0,
    },
    {
      hour: 23,
      outer: '#162d44',
      pal: ['#081428', '#183860', '#6094ac', '#f8e4b0'],
      cloud: 0.06, rain: 0, mist: 0.08, night: 1.0, sunset: 0, birds: 0.0, cabinLit: 1.0,
    },
  ];

  // Hourly forecast entries 0..23 (12 am .. 11 pm)
  // barHeight in virtual pixels (matching the reference bar silhouette)
  const HOURS = [
    { hour: 0,  temp: 6,  condition: 'Clear night',    barH: 7,  rainy: false, icon: 'moon' },
    { hour: 1,  temp: 6,  condition: 'Clear night',    barH: 6,  rainy: false, icon: 'moon' },
    { hour: 2,  temp: 5,  condition: 'Clear night',    barH: 6,  rainy: false, icon: 'moon' },
    { hour: 3,  temp: 5,  condition: 'Clear night',    barH: 6,  rainy: false, icon: 'moon' },
    { hour: 4,  temp: 5,  condition: 'Clear night',    barH: 5,  rainy: false, icon: 'moon' },
    { hour: 5,  temp: 5,  condition: 'Clear night',    barH: 5,  rainy: false, icon: 'moon' },
    { hour: 6,  temp: 6,  condition: 'Morning mist',   barH: 7,  rainy: false, icon: 'sun'  },
    { hour: 7,  temp: 7,  condition: 'Morning mist',   barH: 8,  rainy: false, icon: 'sun'  },
    { hour: 8,  temp: 9,  condition: 'Sunny',          barH: 10, rainy: false, icon: 'sun'  },
    { hour: 9,  temp: 11, condition: 'Sunny',          barH: 13, rainy: false, icon: 'sun'  },
    { hour: 10, temp: 14, condition: 'Sunny',          barH: 16, rainy: false, icon: 'sun'  },
    { hour: 11, temp: 16, condition: 'Sunny',          barH: 18, rainy: false, icon: 'sun'  },
    { hour: 12, temp: 17, condition: 'Sunny',          barH: 20, rainy: false, icon: 'sun'  },
    { hour: 13, temp: 17, condition: 'Clouding over',  barH: 22, rainy: false, icon: 'sun'  },
    { hour: 14, temp: 16, condition: 'Clouding over',  barH: 21, rainy: false, icon: 'sun'  },
    { hour: 15, temp: 14, condition: 'Heavy rain',     barH: 16, rainy: true,  icon: 'drop' },
    { hour: 16, temp: 13, condition: 'Heavy rain',     barH: 14, rainy: true,  icon: 'drop' },
    { hour: 17, temp: 13, condition: 'Clearing',       barH: 12, rainy: false, icon: 'sun'  },
    { hour: 18, temp: 12, condition: 'Clearing',       barH: 13, rainy: false, icon: 'sun'  },
    { hour: 19, temp: 11, condition: 'Sunset 8:02 pm', barH: 12, rainy: false, icon: 'sun'  },
    { hour: 20, temp: 10, condition: 'Clear night',    barH: 11, rainy: false, icon: 'moon' },
    { hour: 21, temp: 9,  condition: 'Clear night',    barH: 10, rainy: false, icon: 'moon' },
    { hour: 22, temp: 8,  condition: 'Clear night',    barH: 8,  rainy: false, icon: 'moon' },
    { hour: 23, temp: 7,  condition: 'Clear night',    barH: 8,  rainy: false, icon: 'moon' },
  ];

  function formatHourLabel(hourInt) {
    const h = ((Math.round(hourInt) % 24) + 24) % 24;
    if (h === 0) return '12 am';
    if (h === 12) return 'Noon';
    if (h < 12) return `${h} am`;
    return `${h - 12} pm`;
  }

  function hexToRgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function rgbToHex(r, g, b) {
    return (
      '#' +
      [r, g, b]
        .map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'))
        .join('')
    );
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function lerpRgb(c1, c2, t) {
    return [
      Math.round(lerp(c1[0], c2[0], t)),
      Math.round(lerp(c1[1], c2[1], t)),
      Math.round(lerp(c1[2], c2[2], t)),
    ];
  }

  // Pre-parse RGB values on keyframes
  for (const kf of KEYFRAMES) {
    kf.outerRgb = hexToRgb(kf.outer);
    kf.palRgb = kf.pal.map(hexToRgb);
  }

  function sampleAtmosphere(hourFloat) {
    const h = Math.max(0, Math.min(23, hourFloat));
    let k0 = KEYFRAMES[0];
    let k1 = KEYFRAMES[KEYFRAMES.length - 1];
    for (let i = 0; i < KEYFRAMES.length - 1; i++) {
      if (h >= KEYFRAMES[i].hour && h <= KEYFRAMES[i + 1].hour) {
        k0 = KEYFRAMES[i];
        k1 = KEYFRAMES[i + 1];
        break;
      }
    }
    const span = k1.hour - k0.hour || 1;
    const rawT = Math.max(0, Math.min(1, (h - k0.hour) / span));
    // Smoothstep for organic atmosphere transitions
    const t = rawT * rawT * (3 - 2 * rawT);

    const palRgb = [0, 1, 2, 3].map(idx => lerpRgb(k0.palRgb[idx], k1.palRgb[idx], t));
    const outerRgb = lerpRgb(k0.outerRgb, k1.outerRgb, t);

    return {
      palRgb,
      palHex: palRgb.map(c => rgbToHex(c[0], c[1], c[2])),
      outerRgb,
      outerHex: rgbToHex(outerRgb[0], outerRgb[1], outerRgb[2]),
      cloud: lerp(k0.cloud, k1.cloud, t),
      rain: lerp(k0.rain, k1.rain, t),
      mist: lerp(k0.mist, k1.mist, t),
      night: lerp(k0.night, k1.night, t),
      sunset: lerp(k0.sunset, k1.sunset, t),
      birds: lerp(k0.birds, k1.birds, t),
      cabinLit: lerp(k0.cabinLit, k1.cabinLit, t),
    };
  }

  function getHourInfo(hourFloat) {
    const idx = Math.max(0, Math.min(23, Math.round(hourFloat)));
    return HOURS[idx];
  }

  // 8x8 Bayer ordered dithering matrix (normalized to [0, 1))
  const BAYER_8X8_RAW = [
     0, 48, 12, 60,  3, 51, 15, 63,
    32, 16, 44, 28, 35, 19, 47, 31,
     8, 56,  4, 52, 11, 59,  7, 55,
    40, 24, 36, 20, 43, 27, 39, 23,
     2, 50, 14, 62,  1, 49, 13, 61,
    34, 18, 46, 30, 33, 17, 45, 29,
    10, 58,  6, 54,  9, 57,  5, 53,
    42, 26, 38, 22, 41, 25, 37, 21,
  ];
  const BAYER_8X8 = BAYER_8X8_RAW.map(v => (v + 0.5) / 64);

  // Crisp pixel-art 10-digit font (each glyph is 12 wide x 20 tall, 2px chunky strokes with rounded corners)
  // Designed directly from the Glen Orrin video's top-right odometer digits!
  const DIGITS = {
    '0': [
      '..########..',
      '.##########.',
      '###......###',
      '###......###',
      '###......###',
      '###......###',
      '###......###',
      '###......###',
      '###......###',
      '###......###',
      '###......###',
      '###......###',
      '###......###',
      '###......###',
      '###......###',
      '###......###',
      '###......###',
      '###......###',
      '.##########.',
      '..########..',
    ],
    '1': [
      '.....###....',
      '....####....',
      '...#####....',
      '..######....',
      '..##.###....',
      '.....###....',
      '.....###....',
      '.....###....',
      '.....###....',
      '.....###....',
      '.....###....',
      '.....###....',
      '.....###....',
      '.....###....',
      '.....###....',
      '.....###....',
      '.....###....',
      '.##########.',
      '############',
      '.##########.',
    ],
    '2': [
      '.##########.',
      '############',
      '###......###',
      '###......###',
      '.........###',
      '.........###',
      '........###.',
      '.......###..',
      '......###...',
      '.....###....',
      '....###.....',
      '...###......',
      '..###.......',
      '.###........',
      '###.........',
      '###.........',
      '###.........',
      '############',
      '############',
      '.##########.',
    ],
    '3': [
      '.##########.',
      '############',
      '###......###',
      '.........###',
      '.........###',
      '.........###',
      '........###.',
      '....######..',
      '....#######.',
      '........###.',
      '.........###',
      '.........###',
      '.........###',
      '.........###',
      '.........###',
      '.........###',
      '###......###',
      '###......###',
      '############',
      '.##########.',
    ],
    '4': [
      '.......###..',
      '......####..',
      '.....#####..',
      '....###.##..',
      '...###..##..',
      '..###...##..',
      '.###....##..',
      '###.....##..',
      '###.....##..',
      '###.....##..',
      '###.....##..',
      '############',
      '############',
      '############',
      '........##..',
      '........##..',
      '........##..',
      '........##..',
      '........##..',
      '........##..',
    ],
    '5': [
      '############',
      '############',
      '###.........',
      '###.........',
      '###.........',
      '###.........',
      '###.........',
      '##########..',
      '###########.',
      '.........###',
      '.........###',
      '.........###',
      '.........###',
      '.........###',
      '.........###',
      '.........###',
      '###......###',
      '###......###',
      '############',
      '.##########.',
    ],
    '6': [
      '..########..',
      '.##########.',
      '###......###',
      '###.........',
      '###.........',
      '###.........',
      '###.........',
      '###########.',
      '############',
      '###......###',
      '###......###',
      '###......###',
      '###......###',
      '###......###',
      '###......###',
      '###......###',
      '###......###',
      '###......###',
      '.##########.',
      '..########..',
    ],
    '7': [
      '.###########',
      '############',
      '##.......###',
      '##......###.',
      '.......###..',
      '.......###..',
      '......###...',
      '......###...',
      '.....###....',
      '.....###....',
      '....###.....',
      '....###.....',
      '....###.....',
      '...###......',
      '...###......',
      '...###......',
      '..###.......',
      '..###.......',
      '..###.......',
      '...#........',
    ],
    '8': [
      '..########..',
      '.##########.',
      '###......###',
      '###......###',
      '###......###',
      '###......###',
      '###......###',
      '.###....###.',
      '..########..',
      '..########..',
      '.###....###.',
      '###......###',
      '###......###',
      '###......###',
      '###......###',
      '###......###',
      '###......###',
      '###......###',
      '.##########.',
      '..########..',
    ],
    '9': [
      '..########..',
      '.##########.',
      '###......###',
      '###......###',
      '###......###',
      '###......###',
      '###......###',
      '###......###',
      '###......###',
      '.###########',
      '..##########',
      '.........###',
      '.........###',
      '.........###',
      '.........###',
      '.........###',
      '###......###',
      '###......###',
      '.##########.',
      '..########..',
    ],
  };

  // Degree symbol 8x8 hollow rounded ring
  const DEGREE_GLYPH = [
    '..####..',
    '.######.',
    '##....##',
    '##....##',
    '##....##',
    '##....##',
    '.######.',
    '..####..',
  ];

  // Scrubber thumb pixel icons (15x15)
  const THUMB_ICONS = {
    sun: [
      '.....#####.....',
      '...#########...',
      '..###########..',
      '.#############.',
      '.#############.',
      '###############',
      '###############',
      '###############',
      '###############',
      '###############',
      '.#############.',
      '.#############.',
      '..###########..',
      '...#########...',
      '.....#####.....',
    ],
    drop: [
      '.......#.......',
      '......###......',
      '.....#####.....',
      '.....#####.....',
      '....#######....',
      '...#########...',
      '..###########..',
      '..###########..',
      '.#############.',
      '.#############.',
      '.#############.',
      '.#############.',
      '..###########..',
      '...#########...',
      '.....#####.....',
    ],
    moon: [
      '....####.......',
      '..######.......',
      '.######........',
      '.#####.........',
      '######.........',
      '#####..........',
      '######.........',
      '######.........',
      '#######........',
      '.########......',
      '.###########...',
      '..#############',
      '...###########.',
      '....#########..',
      '......#####....',
    ],
  };

  return {
    HOURS,
    KEYFRAMES,
    BAYER_8X8,
    DIGITS,
    DEGREE_GLYPH,
    THUMB_ICONS,
    formatHourLabel,
    sampleAtmosphere,
    getHourInfo,
    rgbToHex,
    lerp,
  };
})();
