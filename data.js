/* Glen Orrin — Oklab Ink Sets, 24h Day Curves, 8x8 Bayer Screen & Soft-Corner Pixel Numerals
 * Vanilla JS adaptation inspired by chatcn.dev/docs/components/pixel-weather
 */

window.WeatherData = (() => {
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, v) => {
    const t = clamp((v - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };

  // 8x8 ordered Bayer screen normalized to (0, 1)
  const BAYER = (() => {
    const quarter = (x, y) => (y ? (x ? 1 : 3) : x ? 2 : 0);
    return Float32Array.from({ length: 64 }, (_, i) => {
      const x = i & 7;
      const y = i >> 3;
      let v = 0;
      for (let bit = 0; bit < 3; bit++) {
        v = v * 4 + quarter((x >> bit) & 1, (y >> bit) & 1);
      }
      return (v + 0.5) / 64;
    });
  })();
  const screen = (x, y) => BAYER[((y & 7) << 3) | (x & 7)];

  // Deterministic PRNG & value/fBm noise
  function random(seed) {
    let a = seed;
    return () => {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const hash = (x, y) => {
    let h = (x * 374761393 + y * 668265263) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };

  const noise = (x, y) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const u = smooth(0, 1, x - xi);
    const v = smooth(0, 1, y - yi);
    return lerp(
      lerp(hash(xi, yi), hash(xi + 1, yi), u),
      lerp(hash(xi, yi + 1), hash(xi + 1, yi + 1), u),
      v
    );
  };

  const fbm = (x, y) =>
    noise(x, y) * 0.55 + noise(x * 2.1, y * 2.1) * 0.3 + noise(x * 4.3, y * 4.3) * 0.15;

  const ridge = p => x => {
    let i = 0;
    while (i < p.length - 4 && x > p[i + 2]) i += 2;
    const x0 = p[i];
    const x1 = p[i + 2];
    const k = smooth(x0, x1, x) * 0.35 + clamp((x - x0) / (x1 - x0), 0, 1) * 0.65;
    return lerp(p[i + 1], p[i + 3], k);
  };

  const keyed = p => x => {
    for (let i = 0; i < p.length - 2; i += 2) {
      if (x <= p[i + 2]) {
        return lerp(p[i + 1], p[i + 3], smooth(p[i], p[i + 2], x));
      }
    }
    return p[p.length - 1];
  };

  // Oklab color conversion for perceptually clean ink & shadow mixing
  const toLinear = c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const toGamma = c => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);

  function hexToLab(hex) {
    const r = toLinear(parseInt(hex.slice(0, 2), 16) / 255);
    const g = toLinear(parseInt(hex.slice(2, 4), 16) / 255);
    const b = toLinear(parseInt(hex.slice(4, 6), 16) / 255);
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [
      0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
      1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
    ];
  }

  function labToRgb([L, a, b]) {
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
    return [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
    ].map(c => Math.round(255 * clamp(toGamma(clamp(c, 0, 1)), 0, 1)));
  }

  const mixLab = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

  // Hand-picked 4-ink sets + ground + derived card shadow color + tone curves
  function inks(hexes, ...tone) {
    const lab = hexes.split(' ').map(hexToLab);
    const ground = lab[4];
    const isLight = ground[0] > 0.5;
    const shadow = mixLab(ground, lab[isLight ? 1 : 0], isLight ? 0.26 : 0.6);
    return { lab, rgb: [...lab, shadow].map(labToRgb), tone };
  }

  const NIGHT = '0a1526 17375a 5b8fa8 f7e6b4 14293f';
  const CLEAR_DAY = [
    [0, inks(NIGHT, 0.04, 1.95, 1.75, 0.62, 0, 0.06, 0, 10, 1.1, 1.4, 1)],
    [4.2, inks('0c1a30 1b4268 6a9db3 f8e4b9 1b3850', 0.2, 2, 1.6, 0.6, 0.03, 0.1, 0.2, 12, 1.3, 1.7, 1)],
    [5.6, inks('14233c 2f5d7e e79a86 ffe2bb 6f8796', 0.75, 2.15, 1.6, 0.46, 0.05, 0.2, 0.8, 14, 1.7, 2.1, 0.8)],
    [7, inks('26304a c5545a f9a47c ffeac4 f5cba9', 1, 2.3, 1.5, 0.68, 0.1, 0.2, 0.9, 10, 2.5, 2.6, 1.1)],
    [8.2, inks('1c4049 4f9585 f5c389 fff1cb f3dcb0', 1, 2.45, 1.45, 0.78, 0.1, 0.24, 0.9, 11, 2.7, 2.7, 1)],
    [9.6, inks('133e49 168a94 86cfc2 fff2ce f0e4ba', 1, 2.5, 1.5, 0.95, 0.1, 0.22, 0.8, 10, 3, 2.7, 1)],
    [12, inks('10394c 1576a8 78c4cb fff6da ebe2c0', 1, 2.4, 1.6, 1, 0.05, 0.15, 0.75, 9, 3.1, 2.6, 0.9)],
    [15.2, inks('15414c 1c7f93 8accbd fff3cf ede3bb', 1, 2.45, 1.55, 0.95, 0.08, 0.2, 0.8, 10, 3, 2.6, 1)],
    [17.7, inks('1a3138 2c7a74 ecb559 fff1c0 efcf93', 1, 2.4, 1.3, 0.75, 0.05, 0.15, 0.9, 12, 2.5, 2.4, 1.1)],
    [19, inks('2b1a20 a9372b f3923a ffe196 f1b871', 1, 2.3, 1.3, 0.56, 0, 0.12, 1, 12, 2.3, 2.4, 1.2)],
    [20.3, inks('141c2e 30506f e07a66 ffd9a2 c98873', 0.7, 2.35, 1.7, 0.42, 0, 0.08, 0.6, 14, 1.6, 2, 0.9)],
    [21.5, inks('0b1628 193b60 5f94ad f9e6b2 172e47', 0.08, 2, 1.75, 0.62, 0, 0.06, 0, 10, 1.2, 1.5, 1)],
    [24, inks(NIGHT, 0.04, 1.95, 1.75, 0.62, 0, 0.06, 0, 10, 1.1, 1.4, 1)],
  ];

  const OVERCAST = inks('17394a 2b7293 86b9bb fbf0d4 d9d5b9', 1, 2.3, 1.5, 0.92, 0.05, 0.2, 0.7, 10, 2.8, 2.5, 0.8);
  const WET = inks('13222b 35575f 82a39b eae7c8 93a79c', 0.8, 1.92, 1, 0.66, 0.05, 0.3, 0.3, 10, 1.9, 2, 0.3);
  const DRYING = inks('14272c 36625e 9bae86 f3eabd aeb78f', 0.85, 2.3, 1, 0.72, 0.05, 0.25, 0.5, 12, 2, 2, 0.5);
  const SNOWY = inks('1a2c40 4b6d8c a9c4d3 fbf8ee cddae2', 0.8, 2.1, 1.1, 0.8, 0.12, 0.3, 0.3, 10, 2.2, 2.4, 0.3);
  const FOGGY = inks('22313a 5a757f b3c1bd f4f0df c8cfc8', 0.9, 2.2, 1.1, 0.7, 0.12, 0.4, 0.3, 12, 2.2, 2.4, 0.3);

  // Glen Orrin 24-hour demo forecast matching the reference video frame-for-frame
  const GLEN_ORRIN_HOURS = [
    { temp: 7,  condition: 'clear' },
    { temp: 6.8, condition: 'clear' },
    { temp: 6.5, condition: 'clear' },
    { temp: 6.3, condition: 'clear' },
    { temp: 6,  condition: 'clear' },
    { temp: 6,  condition: 'fog', intensity: 0.7 },
    { temp: 6.4, condition: 'fog', intensity: 0.85, label: 'Morning mist' },
    { temp: 7,  condition: 'fog', intensity: 0.85, label: 'Morning mist' },
    { temp: 9,  condition: 'clear' },
    { temp: 12, condition: 'clear' },
    { temp: 14, condition: 'clear' },
    { temp: 16, condition: 'clear' },
    { temp: 17, condition: 'clear' },
    { temp: 17.5, condition: 'cloudy', intensity: 0.6, label: 'Clouding over' },
    { temp: 16, condition: 'cloudy', intensity: 0.95, label: 'Clouding over' },
    { temp: 14, condition: 'storm', intensity: 1.0, label: 'Heavy rain' },
    { temp: 13, condition: 'rain', intensity: 0.85, label: 'Heavy rain' },
    { temp: 13, condition: 'partly-cloudy', intensity: 0.85, label: 'Clearing' },
    { temp: 12, condition: 'clear' },
    { temp: 11, condition: 'clear' },
    { temp: 10, condition: 'clear' },
    { temp: 9,  condition: 'clear' },
    { temp: 8,  condition: 'clear' },
    { temp: 7.5, condition: 'clear' },
  ];

  const LEVEL_KEYS = ['storm', 'rain', 'bolt', 'snow', 'fog', 'wind'];

  function levelsOf(hour) {
    const v = { storm: 0, rain: 0, bolt: 0, snow: 0, fog: 0, wind: 0 };
    const c = hour.condition || 'clear';
    const i = clamp(hour.intensity !== undefined ? hour.intensity : c === 'rain' || c === 'snow' ? 0.75 : 1, 0, 1);
    if (c === 'partly-cloudy') v.storm = 0.18 * i;
    else if (c === 'cloudy') v.storm = 0.82 * i;
    else if (c === 'rain') {
      v.storm = lerp(0.75, 1, i);
      v.rain = i;
    } else if (c === 'storm') {
      v.storm = 1;
      v.rain = i;
      v.bolt = 1;
    } else if (c === 'snow') {
      v.storm = lerp(0.6, 0.9, i);
      v.snow = i;
    } else if (c === 'fog') {
      v.fog = i;
    } else if (c === 'wind') {
      v.storm = 0.12 * i;
      v.wind = i;
    }
    return v;
  }

  function parseTime(v, fallback) {
    if (typeof v === 'number') return Number.isFinite(v) ? v : fallback;
    const m = v ? /(\d{1,2}):(\d{2})/.exec(v) : null;
    return m ? Number(m[1]) + Number(m[2]) / 60 : fallback;
  }

  const SUNRISE = 6;
  const SUNSET = 20 + 2 / 60;

  function createStops(levels, levelsAt, solar, clock) {
    let stops = CLEAR_DAY.map(([h, set]) => ({ ...set, h: clock(h) }));
    stops = stops.filter(s => {
      const H = solar(s.h);
      const edge = Math.abs(H - 5.6) < 0.05 || Math.abs(H - 20.3) < 0.05;
      return !edge || levelsAt(s.h).storm < 0.55;
    });
    const cover = (from, to, add) => {
      stops = stops.filter(s => s.h < from || s.h > to || s.h === 0 || s.h === 24);
      stops.push(...add.filter(s => s.h > 0.1 && s.h < 23.9));
    };
    const byDay = h => solar(h) > 6.6 && solar(h) < 19.6;
    const falls = levels.map((l, h) => byDay(h) && Math.max(l.rain, l.snow) > 0.1);
    const each = (on, done) => {
      for (let s = 0; s < on.length; s++) {
        if (!on[s]) continue;
        let e = s;
        while (on[e + 1] || on[e + 2]) e++;
        done(s, e);
        s = e;
      }
    };
    const hold = set => (s, e) =>
      cover(
        s - 0.7,
        e + 0.7,
        (s === e ? [s] : [s, e]).map(h => ({ ...set, h }))
      );

    each(
      levels.map((l, h) => byDay(h) && l.storm > 0.6 && !falls[h - 1] && !falls[h] && !falls[h + 1]),
      hold(OVERCAST)
    );
    each(
      levels.map((l, h) => byDay(h) && solar(h) > 8.6 && l.fog > 0.5),
      hold(FOGGY)
    );
    each(falls, (s, e) => {
      const from = s - 1.4;
      const to = e > s ? e + 0.5 : e + 1.2;
      const kind = h => ((levels[h] && levels[h].snow) || 0) > ((levels[h] && levels[h].rain) || 0) ? SNOWY : WET;
      const add = [];
      if (byDay(from)) add.push({ ...OVERCAST, h: from });
      const end = Math.max(s, e - 1);
      for (let h = s; h <= end; h++) {
        if (h === s || h === end || kind(h) !== kind(h - 1)) add.push({ ...kind(h), h });
      }
      if (byDay(to)) add.push({ ...(kind(end) === SNOWY ? OVERCAST : DRYING), h: to });
      cover(from - 0.3, to + 0.3, add);
    });
    return stops
      .sort((a, b) => a.h - b.h)
      .filter((s, i, all) => !i || s.h - all[i - 1].h > 0.05);
  }

  function createDay(hourly, options = {}) {
    const known = h => h && Number.isFinite(h.temp);
    const firstValid = hourly.find(known);
    let before = firstValid ? firstValid.temp : 0;
    const hours = hourly.slice(0, 25).map(h => {
      if (known(h)) before = h.temp;
      return { ...h, temp: before };
    });
    if (!hours.length) hours.push({ temp: 0 });
    const last = hours.length - 1;
    const sunrise = clamp(parseTime(options.sunrise, SUNRISE), 0.5, 21);
    const setVal = parseTime(options.sunset, SUNSET);
    const sunset = clamp(setVal < sunrise ? setVal + 24 : setVal, sunrise + 2, 23.5);

    const levels = hours.map(levelsOf);
    const span = h => {
      const a = clamp(Math.floor(h), 0, Math.max(0, last - 1));
      return { a, b: Math.min(last, a + 1), f: clamp(h - a, 0, 1) };
    };
    const temp = h => {
      const { a, b, f } = span(h);
      return lerp(hours[a].temp, hours[b].temp, f);
    };
    const levelsAt = h => {
      const { a, b, f } = span(h);
      const out = {};
      const k = smooth(0.25, 1, f);
      for (const n of LEVEL_KEYS) out[n] = lerp(levels[a][n], levels[b][n], k);
      return out;
    };

    const marks = [
      [0, 0],
      [sunrise, SUNRISE],
      [sunset, SUNSET],
      [24, 24],
    ];
    const warp = (from, to) => v => {
      let i = 0;
      while (i < 2 && v > marks[i + 1][from]) i++;
      const p = marks[i];
      const q = marks[i + 1];
      return p[to] + ((v - p[from]) / (q[from] - p[from])) * (q[to] - p[to]);
    };
    const solar = warp(0, 1);

    const temps = hours.map(h => h.temp);
    const low = Math.min(...temps);
    const range = Math.max(options.unit === 'F' ? 25.2 : 14, Math.max(...temps) - low);

    return {
      hours,
      last,
      bars: Math.min(24, hours.length),
      sunrise,
      sunset,
      temp,
      levels: levelsAt,
      settled: h => {
        let sum = 0;
        levels.forEach((l, i) => {
          if (l.snow && i <= h) sum += l.snow * (i === 0 ? 1.5 : Math.min(1, h - i));
        });
        return clamp(sum / 1.5, 0, 1);
      },
      solar,
      rise: h => ((temp(h) - low) / range) * 12.04,
      stops: createStops(levels, levelsAt, solar, warp(1, 0)),
    };
  }

  function paletteAt(day, h) {
    const { stops } = day;
    let i = 0;
    while (i < stops.length - 2 && h > stops[i + 1].h) i++;
    const a = stops[i];
    const b = stops[i + 1];
    const k = (h - a.h) / (b.h - a.h);
    const t = smooth(0, 1, k);
    return {
      a: a.rgb,
      b: b.rgb,
      wave: smooth(0.16, 0.84, k),
      mix: a.lab.map((l, n) => labToRgb(mixLab(l, b.lab[n], t))),
      tone: a.tone.map((v, n) => lerp(v, b.tone[n], t)),
    };
  }

  // Sun, moon, and daylight functions on solar hour H
  const fairAt = keyed([
    0, 0, 6, 0.2, 8, 0.4, 10, 0.85, 12, 1, 14, 1, 17, 0.9, 19.5, 0.75, 21, 0.12, 24, 0,
  ]);
  const nightAt = H => 1 - smooth(4.6, 6.4, H) * (1 - smooth(19.4, 21, H));
  const lampAt = (H, gloom) =>
    clamp(1 - smooth(5.8, 6.6, H) + smooth(0.05, 0.9, gloom) + smooth(18.4, 19.2, H), 0, 1);

  const sunAt = H => {
    const t = (H - 6) / 14;
    return {
      x: lerp(8, 90, t) + 10 * Math.sin(Math.PI * clamp(t, 0, 1)),
      y: 62 - 43 * Math.sin(Math.PI * clamp(t, -0.2, 1.2)),
      up: t > -0.1 && t < 1.1,
    };
  };

  const moonAt = H => {
    const t = ((H < 12 ? H + 24 : H) - 18.6) / 11.4;
    return {
      x: lerp(14, 88, t),
      y: 64 - 40 * Math.sin(Math.PI * clamp(t, -0.2, 1.2)),
      up: t > -0.05 && t < 1.05,
    };
  };

  const lightAt = H => (H > 5 && H < 20.6 ? sunAt(H) : moonAt(H));

  // Print grid constants (138 x 142 units at K = 2 -> 276 x 284 cells)
  const K = 2;
  const UNITS = 138;
  const SHORE = 71;
  const CW = UNITS * K; // 276
  const SH = 108 * K;   // 216
  const CH = 142 * K;   // 284

  // 5x10 skeleton pixel numerals expanded to 32x62 cells with softened outer corners
  const O = '#...#';
  const dots = (rows, from = 0) =>
    rows.flatMap((r, y) =>
      [...r].flatMap((c, x) => (c === '#' ? [[x, y + from]] : []))
    );
  const slant = (x0, y0, x1, y1) =>
    Array.from({ length: y1 - y0 + 1 }, (_, i) => [
      Math.round(lerp(x0, x1, i / (y1 - y0)) * 100) / 100,
      y0 + i,
    ]);

  const GLYPHS = [
    dots(['.###.', O, O, O, '#.#.#', '#.#.#', O, O, O, '.###.']),
    dots(['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..', '#####']),
    [...dots(['.###.', O, O, '....#']), ...slant(3.67, 4, 1, 8), ...dots(['#####'], 9)],
    dots(['.###.', O, '....#', '....#', '..##.', '....#', '....#', '....#', O, '.###.']),
    [...slant(2.67, 0, 1, 5), [0.33, 6], [0.67, 6], ...dots(['...#.', '...#.', '#####', '...#.', '...#.'], 5)],
    dots(['#####', '#....', '#....', '#....', '####.', '....#', '....#', '....#', O, '.###.']),
    dots(['.###.', O, '#....', '#....', '####.', O, O, O, O, '.###.']),
    [...dots(['#####', O, '....#']), ...slant(3.67, 3, 1.67, 9)],
    dots(['.###.', O, O, O, '.###.', O, O, O, O, '.###.']),
    dots(['.###.', O, O, O, O, '.####', '....#', '....#', O, '.###.']),
  ];

  const DIGIT_W = 16 * K;
  const DIGIT_H = 31 * K;
  const DIGITS = GLYPHS.map(glyph => {
    const E = 4 * K;
    const b = new Uint8Array(DIGIT_W * DIGIT_H);
    for (const [mx, my] of glyph) {
      const x0 = Math.round(mx * 3 * K);
      const y0 = Math.round(my * 3 * K);
      for (let y = y0; y < Math.min(DIGIT_H, y0 + E); y++) {
        for (let x = x0; x < Math.min(DIGIT_W, x0 + E); x++) {
          b[y * DIGIT_W + x] = 1;
        }
      }
    }
    const on = (x, y) => x >= 0 && y >= 0 && x < DIGIT_W && y < DIGIT_H && b[y * DIGIT_W + x] === 1;
    const cut = [];
    for (let y = 0; y < DIGIT_H; y++) {
      for (let x = 0; x < DIGIT_W; x++) {
        for (const dx of [1, -1]) {
          for (const dy of [1, -1]) {
            let ok = on(x, y);
            for (let n = 0; n < 5 && ok; n++) {
              ok =
                on(x + dx * n, y) &&
                on(x, y + dy * n) &&
                !on(x + dx * n, y - dy) &&
                !on(x - dx, y + dy * n);
            }
            if (ok) {
              cut.push(y * DIGIT_W + x, y * DIGIT_W + x + dx, (y + dy) * DIGIT_W + x);
            }
          }
        }
      }
    }
    for (const i of cut) b[i] = 0;
    return b;
  });

  const DEGREE_W = 11 * K;
  const DEGREE = Uint8Array.from({ length: DEGREE_W * DEGREE_W }, (_, i) => {
    const c = (DEGREE_W - 1) / 2;
    const d = Math.hypot((i % DEGREE_W) - c, Math.floor(i / DEGREE_W) - c);
    return d < DEGREE_W / 2 && d > DEGREE_W / 2 - 6 ? 1 : 0;
  });

  // Labels
  function hourLabel(h, clock = 12) {
    const n = ((Math.round(h) % 24) + 24) % 24;
    if (clock === 24) return `${String(n).padStart(2, '0')}:00`;
    if (n === 0) return 'Midnight';
    if (n === 12) return 'Noon';
    return n < 12 ? `${n} am` : `${n - 12} pm`;
  }

  function timeLabel(v, clock = 12) {
    const m = Math.round(v * 60);
    const h = Math.floor(m / 60) % 24;
    const mm = String(m % 60).padStart(2, '0');
    if (clock === 24) return `${String(h).padStart(2, '0')}:${mm}`;
    return `${h % 12 || 12}:${mm} ${h < 12 ? 'am' : 'pm'}`;
  }

  function conditionLabel(day, hour, clock = 12) {
    const h = clamp(Math.round(hour), 0, day.last);
    const entry = day.hours[h];
    const condition = entry.condition || 'clear';
    const intensity = entry.intensity !== undefined ? entry.intensity : 0.75;
    if (entry.label) return entry.label;
    if (condition === 'storm') return 'Thunderstorm';
    if (condition === 'rain') return intensity < 0.45 ? 'Light rain' : intensity > 0.85 ? 'Heavy rain' : 'Rain';
    if (condition === 'snow') return intensity < 0.45 ? 'Light snow' : intensity > 0.85 ? 'Heavy snow' : 'Snow';
    if (condition === 'fog') return h > 3 && h < 10 ? 'Morning mist' : intensity < 0.5 ? 'Mist' : 'Fog';
    if (condition === 'cloudy') return 'Cloudy';
    if (condition === 'wind') return 'Windy';
    if (h <= day.sunset && h > day.sunset - 1.6) return `Sunset ${timeLabel(day.sunset, clock)}`;
    if (condition === 'partly-cloudy') return 'Partly cloudy';
    if (nightAt(day.solar(h)) > 0.55) return 'Clear night';
    return h < day.sunrise || h > day.sunset ? 'Clear' : 'Sunny';
  }

  function fromWeatherCode(code) {
    const is = (condition, intensity = 1) => ({ condition, intensity });
    if (code >= 95) return is('storm', code === 95 ? 0.8 : 1);
    if (code >= 85) return is('snow', code === 85 ? 0.5 : 1);
    if (code >= 80) return is('rain', code === 80 ? 0.5 : code === 81 ? 0.75 : 1);
    if (code >= 71) return is('snow', code === 73 ? 0.7 : code === 75 ? 1 : 0.4);
    if (code >= 61) return is('rain', code === 65 || code === 67 ? 1 : code === 63 ? 0.7 : 0.4);
    if (code >= 51) return is('rain', code === 55 || code === 57 ? 0.4 : code === 53 ? 0.3 : 0.2);
    if (code >= 45) return is('fog');
    if (code === 3) return is('cloudy');
    if (code === 2) return is('partly-cloudy');
    return is('clear');
  }

  return {
    clamp,
    lerp,
    smooth,
    screen,
    random,
    hash,
    noise,
    fbm,
    ridge,
    keyed,
    K,
    UNITS,
    SHORE,
    CW,
    SH,
    CH,
    DIGIT_W,
    DIGIT_H,
    DIGITS,
    DEGREE_W,
    DEGREE,
    GLEN_ORRIN_HOURS,
    createDay,
    paletteAt,
    fairAt,
    nightAt,
    lampAt,
    sunAt,
    moonAt,
    lightAt,
    hourLabel,
    conditionLabel,
    fromWeatherCode,
  };
})();
