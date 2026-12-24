/* Glen Orrin — 276x284 4-Ink Ordered Bayer Landscape, Radial Ink-Front & Pixel HUD Engine
 * Vanilla JS adaptation inspired by chatcn.dev/docs/components/pixel-weather
 */

window.WeatherRenderer = (() => {
  const {
    clamp,
    lerp,
    smooth,
    screen,
    random,
    hash,
    noise,
    fbm,
    ridge,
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
    fairAt,
    nightAt,
    lampAt,
    sunAt,
    moonAt,
    lightAt,
  } = window.WeatherData;

  const WATER = SHORE * K;
  const unit = cell => (cell + 0.5) / K - 0.5;

  // Timeline strip & odometer layout in cells
  const TICK0 = 10 * K;
  const PITCH = 5 * K;
  const BAR = 3 * K;
  const TICK_BASE = 132 * K + 1;
  const THUMB_Y = 124 * K;
  const NUM_X = 79 * K;
  const NUM_Y = 8 * K;
  const NUM_STEP = 20 * K;
  const NUM_ROLL = 37 * K;
  const DROP = K;
  const FEATHER = 5 * K;
  const REACH = 11 * K;
  const hourToCell = h => TICK0 + BAR / 2 + h * PITCH;

  const pack = ([r, g, b], alpha = 255) => ((alpha << 24) | (b << 16) | (g << 8) | r) >>> 0;

  // Static terrain profiles (Far twin peaks, Mid forested ridge, Near foreground bank)
  const FAR = ridge([
    -10, 60, 8, 59, 20, 58, 28, 52.5, 35, 44, 41, 37.5, 47, 31, 54, 37, 61, 46, 70, 53, 82, 59,
    94, 59, 106, 52, 119, 45, 130, 50, 150, 57,
  ]);
  const PEAKS = [47, 119];
  const MID = ridge([
    -10, 58, 6, 60.5, 20, 63.5, 36, 65, 52, 67.5, 70, 67.5, 88, 65, 104, 61, 120, 56, 150, 50,
  ]);
  const NEAR = ridge([40, 90, 72, 72.5, 82, 70.6, 96, 69, 112, 66, 124, 62, 150, 53]);
  const HOUSE_X = 89;
  const HOUSE_Y = SHORE - 15;

  const M = {
    SKY: 0,
    FAR: 1,
    MID: 2,
    NEAR: 3,
    TREE: 4,
    WALL: 6,
    SIDE: 7,
    ROOF: 8,
    GLASS: 9,
    WOOD: 10,
    WATER: 12,
  };

  const spires = (x, pitch, lo, hi, seed) => {
    let best = 0;
    const n0 = Math.floor(x / pitch);
    for (let n = n0 - 1; n <= n0 + 1; n++) {
      const c = (n + 0.5 + (hash(n, seed) - 0.5) * 0.7) * pitch;
      const ht = lerp(lo, hi, hash(n, seed + 7) ** 1.6);
      best = Math.max(best, ht * (1 - Math.abs(x - c) / (pitch * 0.85)));
    }
    return best;
  };

  // Pine placements: x, foot, height, width
  const PINES = [
    113, 68, 17, 4, 119, 67, 21, 5, 126, 67, 18, 4.4, 132, 66, 24, 5.6, 137, 67, 19, 5, 84, 70, 12,
    3, 80, 71, 8, 2.4, 109, 69, 11, 2.8, 122, 69, 12, 3, 129, 70, 11, 3, 116, 70, 9, 2.6, 77.5, 71,
    5, 1.7, 135, 71, 10, 3,
  ];
  const SMALL_PINES = [
    1, 69, 7, 2, 5, 70, 5, 1.6, 8, 70, 3.5, 1.2, 23.5, 70, 4, 1.3, 26, 70, 6, 1.8, 30, 70, 9, 2.4,
    35, 70, 7, 2, 39, 70, 4, 1.4, 41.5, 70, 3, 1, 58, 70, 4, 1.2, 60.5, 70, 3, 1,
  ];

  // Hand-crafted 43x28 Highland cottage (glazing bars, round gable window, shingled roof, door handle)
  function cottage(i, j) {
    const a = (i + 0.5) / 2;
    const b = (j + 0.5) / 2;
    if (i >= 29 && i < 33 && j >= 19 && j < 26) return [M.WOOD, i === 32 && j === 22 ? 2.4 : 0.5];
    if (Math.hypot(i - 9.5, j - 12) < 1.6) return [M.GLASS, 0.4];
    for (const wx of [7, 22, 35]) {
      if (i >= wx && i < wx + 5 && j >= 18 && j < 23) {
        return i === wx + 2 || j === 20 ? [M.SIDE, 1.6] : [M.GLASS, 0.4];
      }
    }
    if (b >= 13) return a > 0.4 && a < 20.8 ? [M.ROOF, 0.1] : null;
    if (b >= 8) {
      if (a > 1 && a < 9) return [M.WALL, j % 3 === 1 ? 2.5 : 2.85];
      if (a >= 9 && a < 20) return [M.SIDE, j === 16 ? 1.3 : j % 3 === 1 ? 1.85 : 2.25];
      return null;
    }
    const gable = (b - 1.6) * 0.8 - Math.abs(a - 5);
    if (gable > 0) return gable < 1 ? [M.ROOF, 0.12] : [M.WALL, 2.75];
    if (b >= 2 && a >= 5 + (b - 1.6) * 0.8 && a < 18.2 + (b - 2) * 0.55) {
      if (b > 7.4) return [M.ROOF, 0.1];
      if (b < 2.6) return [M.ROOF, 1.3];
      if (j % 3 === 0) return [M.ROOF, 0.3];
      if ((i + (Math.floor(j / 3) % 2) * 3) % 6 === 0) return [M.ROOF, 0.35];
      return [M.ROOF, 0.82 + (hash(i >> 1, j) - 0.5) * 0.4];
    }
    if (b < 1 && a > 14.5 && a < 18) return [M.ROOF, 0.35];
    if (b < 4 && a > 15 && a < 17.5) {
      return [M.SIDE, (a < 16.2 ? 2 : 1.2) - (j % 3 === 2 ? 0.35 : 0)];
    }
    return null;
  }

  function buildLand() {
    const mat = new Uint8Array(CW * SH);
    const base = new Float32Array(CW * SH);
    const turn = new Float32Array(CW * SH);
    const put = (x, y, m, b, n = 0) => {
      if (x < 0 || y < 0 || x >= CW || y >= SH) return;
      const i = y * CW + x;
      mat[i] = m;
      base[i] = b;
      turn[i] = n;
    };

    for (let x = 0; x < CW; x++) {
      const ux = unit(x);
      const far = FAR(ux) + (noise(ux / 3.2, 7) - 0.5) * 3 + (noise(ux / 1.1, 19) - 0.5) * 1.3;
      const mid = MID(ux) - spires(ux, 1.7, 0.6, 3.4, 91);
      const near = NEAR(ux) + (noise(ux / 4, 33) - 0.5) * 1.4 - spires(ux, 1.3, 0.1, 1.3, 41);
      const slope = (MID(ux + 3) - MID(ux - 3)) / 6;

      for (let y = 0; y < SH; y++) {
        const uy = unit(y);
        if (y >= WATER) {
          put(x, y, M.WATER, 1);
          continue;
        }
        if (uy >= far) {
          const d = uy - far;
          const p = Math.abs(ux - PEAKS[1]) < Math.abs(ux - PEAKS[0]) ? PEAKS[1] : PEAKS[0];
          const zig =
            (noise(uy / 4.5, p) - 0.5) * 13 +
            (noise(ux / 7, uy / 9 + p) - 0.5) * 16 +
            (noise(uy / 1.4, p + 3) - 0.5) * 2.6;
          const side = clamp((ux - p + zig - d * 0.15) / 1.8, -1, 1);
          const gully = (fbm(ux / 5 + uy / 7, uy / 11) - 0.5) * 0.8;
          const lean = ux < p ? 0.55 : -0.55;
          const rib = (noise((ux + uy * lean) / 1.25, uy / 6 + p) - 0.5) * 0.75;
          const cap =
            7.5 +
            (noise(ux / 2.1, 51) - 0.5) * 9 +
            (noise((ux + uy * lean) / 0.9, 12) - 0.5) * 5 +
            side * 1.5;
          const snow = p === 47 && d < cap;
          put(
            x,
            y,
            M.FAR,
            snow ? 2.45 + rib * 0.35 : 1.5 + d * 0.014 + gully * 0.4 + rib * 0.45,
            side * (snow ? 1.15 : 0.75) + gully * 0.9 + rib * 0.6
          );
        }
        if (uy >= mid) {
          const d = uy - mid;
          const tex =
            (noise(ux / 1.1, uy * 1.1) - 0.5) * 0.7 +
            (noise(ux * 1.7, uy * 1.4) - 0.5) * 0.4 +
            (d < 1.6 ? -0.25 : 0);
          const face = slope * 1.6 + (fbm(ux / 5, uy / 3) - 0.5) * 1.7;
          put(x, y, M.MID, 1.1 + clamp(d * 0.03, 0, 0.35) + tex * 0.7, clamp(face, -1, 1));
        }
        if (uy >= near) {
          const d = uy - near;
          const tex =
            (noise(ux / 1.6, uy / 0.9) - 0.5) * 0.9 + (noise(ux * 1.6, uy * 1.6) - 0.5) * 0.4;
          const face = 0.25 + (fbm(ux / 6, uy / 3 + 9) - 0.5) * 1.7;
          put(x, y, M.NEAR, 1.15 - d * 0.035 + tex * 0.6, clamp(face, -1, 1));
        }
        if (y >= WATER - 1 && mat[y * CW + x] !== M.SKY) {
          put(x, y, mat[y * CW + x], 0.15);
        }
      }
    }

    const pine = (ux, foot, uh, uw, dark) => {
      const px = Math.round(ux * K);
      const by = Math.round(foot * K);
      const h = Math.round(uh * K);
      const w = uw * K;
      const r = random(px * 131 + h * 17);
      const T = h > 26 ? 6 : 4;
      for (let j = 0; j < h; j++) {
        const t = j / (h - 1);
        const tier = (j % T) / T;
        const reach = Math.max(0, (t * 0.8 + tier * 0.27 - 0.03) * w);
        const l = Math.round(reach * (0.82 + r() * 0.28));
        const q = Math.round(reach * (0.82 + r() * 0.28));
        for (let k = -l; k <= q; k++) {
          const e = k < 0 ? k / Math.max(1, l) : k / Math.max(1, q);
          const droop = (tier * T - Math.abs(e) * 1.6 + T) % T;
          const b = 0.2 - dark + (droop < 1.2 ? 0.34 : 0) + (r() - 0.5) * 0.34;
          put(px + k, by - h + j, M.TREE, b, e);
        }
      }
      for (let j = 0; j < 3; j++) {
        for (let k = 0; k < 2; k++) put(px + k, by + j - 1, M.TREE, 0);
      }
    };

    const plant = (list, dark) => {
      for (let i = 0; i < list.length; i += 4) {
        pine(list[i], list[i + 1], list[i + 2], list[i + 3], dark);
      }
    };
    plant(PINES, 0);
    plant(SMALL_PINES, 0.1);

    for (let j = 0; j < 28; j++) {
      for (let i = 0; i < 43; i++) {
        const c = cottage(i, j);
        if (c) put(HOUSE_X * K + i, HOUSE_Y * K + j, c[0], c[1]);
      }
    }

    // Wooden jetty
    for (let x = 74 * K; x < 90 * K; x++) {
      put(x, WATER, M.WOOD, x % 4 === 0 ? 0.5 : 1.6);
      put(x, WATER + 1, M.WOOD, 0.3);
    }
    for (const u of [74.5, 78, 81.5, 85, 88.5]) {
      for (let j = 2; j < 6; j++) put(Math.round(u * K), WATER + j, M.WOOD, 0);
    }

    return { mat, base, turn };
  }

  // Solid foreground marsh bank, reeds & bulrushes
  function buildBank() {
    const b = new Uint8Array(CW * SH);
    const top = u =>
      105.2 -
      smooth(40, -8, u) * 9 -
      smooth(100, 150, u) * 4 +
      (noise(u / 5, 3) - 0.5) * 2.4 +
      (noise(u / 1.2, 5) - 0.5) * 0.9;
    const set = (x, y) => {
      if (x >= 0 && x < CW && y >= 0 && y < SH) b[y * CW + x] = 1;
    };
    for (let x = 0; x < CW; x++) {
      for (let y = Math.max(0, Math.round(top(unit(x)) * K)); y < SH; y++) b[y * CW + x] = 1;
    }
    const r = random(8);
    const reed = (u, uh, lean, thick = 0) => {
      const y0 = Math.round(top(u) * K);
      const h = Math.round(uh * K);
      for (let j = -1; j < h; j++) {
        const xx = Math.round((u + lean * (Math.max(0, j) / h) ** 2) * K);
        set(xx, y0 - j);
        if (j < h * thick) set(xx + 1, y0 - j);
      }
      return [Math.round((u + lean) * K), y0 - h];
    };
    for (let n = 0; n < 64; n++) reed(r() * 46, 2.5 + r() * 7.5, (r() - 0.5) * 6, 0.45);
    for (let n = 0; n < 26; n++) reed(44 + r() * 54, 0.8 + r() * 2, (r() - 0.5) * 2);
    for (let n = 0; n < 42; n++) reed(97 + r() * 41, 1.5 + r() * 5.5, (r() - 0.5) * 5, 0.4);
    const rushes = [9, 18, 2, 14, 23, 3, 20, 16, -2, 27, 12, 2, 5, 14, -1.5, 128, 13, -2, 133, 10, 2];
    for (let i = 0; i < rushes.length; i += 3) {
      const [tx, ty] = reed(rushes[i], rushes[i + 1], rushes[i + 2], 0.6);
      for (let j = 0; j < 10; j++) {
        for (let k = -1; k < 2; k++) {
          if (k === 0 || (j > 0 && j < 9)) set(tx + k, ty + j);
        }
      }
      for (let j = 1; j < 4; j++) set(tx, ty - j);
    }
    return b;
  }

  // Fair-weather billowing cumulus clouds
  const CLOUDS = [
    [6, 45, 5.5, 1.15, 3],
    [62, 42, 1.6, 0.8, 5],
    [100, 51, 3.2, 0.9, 9],
    [130, 49, 5, 1, 12],
    [-34, 43, 4.6, 1, 21],
    [-74, 47, 4, 0.9, 27],
  ].map(([x, y, drift, s, seed]) => {
    const r = random(seed);
    const n = 7;
    const puffs = [];
    const top = 0.3 + r() * 0.4;
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      const hump = Math.max(0, 1 - Math.abs(u - top) * 2.1);
      puffs.push([
        (u - 0.5) * 36 * s + (r() - 0.5) * 3,
        -(hump * 5.5 + r() * 1.5) * s,
        (2.4 + hump * 3.6 + r() * 2) * s,
      ]);
    }
    for (let i = 0; i < 12; i++) {
      const p = puffs[Math.floor(r() * n)];
      const an = -Math.PI * (0.1 + r() * 0.8);
      puffs.push([
        p[0] + Math.cos(an) * p[2] * 0.8,
        p[1] + Math.sin(an) * p[2] * 0.8,
        p[2] * (0.28 + r() * 0.2),
      ]);
    }
    return { x, y, drift, s, seed, puffs };
  });

  const BIRDS = [70, 34, 63, 31, 59, 36, 52, 33, 47, 38];
  const WINGS_UP = [-4, -3, -3, -2, -2, -1, -1, -1, 0, 0, 1, -1, 2, -1, 3, -2, 4, -3, 0, 1];
  const WINGS_DOWN = [-4, 2, -3, 1, -2, 0, -1, 0, 0, 0, 1, 0, 2, 0, 3, 1, 4, 2, 0, 1];

  // Multi-branch tapering lightning bolt over the mountain peak
  const BOLT = (() => {
    const out = [];
    const line = (p, w0, w1) => {
      const n = p.length / 2 - 1;
      for (let k = 0; k < n; k++) {
        const x0 = p[k * 2] * K;
        const y0 = p[k * 2 + 1] * K;
        const x1 = p[k * 2 + 2] * K;
        const y1 = p[k * 2 + 3] * K;
        const steps = Math.ceil(Math.max(Math.abs(y1 - y0), Math.abs(x1 - x0)));
        for (let j = 0; j <= steps; j++) {
          const f = j / steps;
          const w = Math.round(lerp(w0, w1, (k + f) / n));
          out.push(Math.round(lerp(x0, x1, f)), Math.round(lerp(y0, y1, f)), Math.max(1, w));
        }
      }
    };
    line([67, 12, 60, 21, 58, 25, 65, 25.5, 58, 34, 54, 39, 61, 39.5, 54, 50, 49, 57], 7, 1);
    line([57, 40, 66, 51, 64, 51.5, 68, 57], 3, 1);
    line([60, 22, 50, 30, 51, 31, 43, 37], 2, 1);
    return out;
  })();

  const BOAT = [
    'LL......................RR',
    'LLh....ss......ss.....hhRR',
    '.hhhhhhhhhhhhhhhhhhhhhhhh.',
    '..mmmmmmmmmmmmmmmmmmmmmm..',
    '...hhhhhhhhhhhhhhhhhhhh...',
    '....kkkkkkkkkkkkkkkkkk....',
  ];
  const SMOKE = 12;

  let shared = null;

  function createScene() {
    shared = shared || { land: buildLand(), bank: buildBank() };
    const { land, bank } = shared;
    const { mat, base, turn } = land;
    const tone = new Float32Array(CW * SH);
    const still = new Float32Array(CW * SH);
    const moved = new Float32Array(CW * SH);
    const kept = { day: null, h: 0, flash: 0, t: 0 };
    const idx = new Uint8Array(CW * CH);

    const r = random(77);
    const stars = Array.from({ length: 190 }, () => ({
      x: Math.floor(r() * CW),
      y: Math.floor(r() * 52 * K),
      m: r(),
      ph: r(),
    }));
    const drops = Array.from({ length: 400 }, (_, i) => ({
      x: ((i * 0.61803) % 1) * (CW + 40 * K),
      y: r() * SH,
      v: (74 + r() * 24) * K,
      near: r() > 0.55,
    }));
    const rings = Array.from({ length: 32 }, (_, i) => ({
      x: 4 + ((i * 0.61803) % 1) * (UNITS - 8),
      y: SHORE + 3 + ((i + r()) / 32) * 31,
      ph: r(),
      per: 0.6 + r() * 0.3,
    }));
    const flakes = Array.from({ length: 420 }, (_, i) => ({
      x: ((i * 0.61803) % 1) * CW,
      y: r() * SH,
      v: (7 + r() * 9) * K,
      sway: r() * 6.28,
      size: r(),
    }));

    function render(day, P, state) {
      const { h, t, rainT, flash, bolt } = state;
      const H = day.solar(h);
      const [top, horizon, curve, gain, lift, haze, glow, halo, cloud, mistTone, glitter] = P.tone;
      const { storm: sto, rain, snow, wind, fog } = day.levels(h);
      const snap = b => ({ x: Math.round(b.x * K) / K, y: Math.round(b.y * K) / K, up: b.up });
      const sun = snap(sunAt(H));
      const moon = snap(moonAt(H));
      const night = nightAt(H);
      const mist = Math.max(fog, 0.15 * (H > 8.4 ? smooth(8.4, 24, H) : 1 - smooth(4.6, 6.4, H)));
      const murk = fog * smooth(8.4, 9.6, H) * (1 - smooth(18.4, 20, H));
      const lamp = lampAt(H, Math.max(rain, snow, murk));
      const fair = fairAt(H) * (1 - smooth(0.55, 1, sto)) * (1 - murk);
      const daylight = 1 - night;
      const lit = daylight * (1 - sto * 0.85) * (1 - murk * 0.7);
      const lx = clamp((sun.x - 66) / 40, -1, 1);
      const mlx = clamp((moon.x - 66) / 40, -1, 1);
      const sunR = 8.2 + (1 - clamp((58 - sun.y) / 34, 0, 1)) * 2.4;
      const moonR = 7.45;
      const skyOn = (1 - sto) * (1 - murk * 0.8);
      const low = 1 - night * 0.62;
      const dim = Math.max(night, smooth(18.3, 19, H));
      const settled = day.settled(h);
      const white = settled * (1 - night * 0.45);

      const same = kept.day === day && kept.h === h && kept.flash === flash;
      if (same && kept.t === t) {
        tone.set(moved);
      } else {
        if (same) {
          tone.set(still);
        } else {
          for (let y = 0; y < WATER; y++) {
            const uy = unit(y);
            const v = clamp((uy - 21) / 45, 0, 1);
            const sky = lerp(top, horizon, v ** (curve * 0.82));
            for (let x = 0; x < CW; x++) {
              const ux = unit(x);
              const i = y * CW + x;
              const m = mat[i];
              const b = base[i];
              const n = turn[i];
              let o = sky;

              if (m <= M.FAR && sun.up && skyOn > 0) {
                const d = Math.hypot(ux - sun.x, uy - sun.y);
                if (d < sunR) o = lerp(o, 3.2, smooth(0, 0.6, skyOn));
                else {
                  const ring = Math.exp(-(d - sunR) / halo) * glow * skyOn * clamp(2.22 - o, 0, 1);
                  o += ring * smooth(4, 26, uy + (ux < 48 ? 0 : 14));
                }
              }

              if (m === M.SKY) {
                if (night > 0.02) {
                  const band = Math.exp(-(((ux * 0.62 + uy * 1.1 - 78) / 13) ** 2));
                  o += band * (fbm(ux / 7, uy / 5) - 0.28) * 1.15 * night * (1 - v * 0.6);
                  if (moon.up) {
                    const dx = ux - moon.x;
                    const dy = uy - moon.y;
                    const d = Math.hypot(dx, dy);
                    if (d < moonR) {
                      const sea =
                        Math.hypot(dx + 2.2, dy + 1.8) < 2.3 ||
                        Math.hypot(dx + 0.2, dy + 3) < 1.5 ||
                        Math.hypot(dx - 2.6, dy - 1.6) < 1.7 ||
                        Math.hypot(dx - 1.6, dy + 3.6) < 1 ||
                        Math.hypot(dx + 1.6, dy - 3.6) < 0.9 ||
                        Math.hypot(dx - 4.6, dy + 1.4) < 0.7;
                      const face = sea ? 2.05 + (fbm(dx + 20, dy + 20) - 0.5) * 0.7 : 3.2;
                      o = lerp(o, face, smooth(0.15, 0.7, night));
                    } else {
                      o += Math.exp(-(d - moonR) / 8) * 0.95 * night;
                    }
                  }
                }
              } else if (m === M.FAR) {
                const behind = Math.min(o, 2.4);
                o = (b + n * lx * 0.62 * lit + n * mlx * 0.35 * night) * gain + lift;
                if (b > 2.2) o = lerp(o, 1.5 * gain, sto * 0.8 * (1 - settled));
                else o = Math.min(o, behind - 0.42 - sto * 0.25);
                if (white > 0) o += white * (0.75 + n * 0.45);
                o = lerp(o, lerp(sky, horizon, 0.4), haze * (0.45 + 0.55 * smooth(34, 68, uy)));
              } else if (m === M.MID) {
                o = (b + n * lx * 0.5 * lit) * gain * low + lift * 0.7;
                o = lerp(o, horizon * 0.8, haze * 0.34);
                if (white > 0) o += white * (0.55 + n * 0.5);
              } else if (m === M.NEAR) {
                o = (b + n * lx * 0.45 * lit + lit * 0.12) * gain * low + lift * 0.35;
                if (white > 0) o += white * (1.25 + n * 0.35);
              } else if (m === M.TREE) {
                o = b + n * lx * 0.55 * lit + (lit - 0.6) * 0.12;
                if (white > 0) o += white * (b > 0.4 ? 1.9 : b > 0.27 ? 0.5 : 0);
              } else if (m === M.WALL) {
                o = lerp(b - Math.max(0, lx) * 0.6 * lit - sto * 0.35, 1, dim);
              } else if (m === M.SIDE) {
                o = lerp(b + Math.max(0, lx) * 0.5 * lit - sto * 0.35, 0.8, dim);
              } else if (m === M.GLASS) {
                o = lerp(0.3, 3.2, lamp);
              } else {
                o = b * lerp(1, 0.6, night);
                if (white > 0 && m === M.ROOF && b > 0.25) {
                  o = lerp(o, b < 0.36 ? 2.25 : 2.75, white);
                }
              }

              if (murk > 0) {
                const deep = m === M.SKY ? 0.62 : m === M.FAR ? 0.86 : m === M.MID ? 0.66 : 0.3;
                const drifts = 0.72 + 0.5 * fbm((ux + h * 5) / 16, uy / 5);
                o = lerp(o, mistTone, clamp(murk * deep * drifts * smooth(18, 46, uy), 0, 0.92));
              }
              if (flash > 0) o += flash * (m === M.SKY ? 0.9 : 0.35 + Math.max(0, -n) * 0.9);
              tone[i] = o;
            }
          }

          // Fair weather cumulus clouds
          if (fair > 0.01) {
            for (const c of CLOUDS) {
              const ox = c.x + (h - 13) * c.drift;
              const x0 = Math.max(0, Math.floor((ox - 25 * c.s) * K));
              const x1 = Math.min(CW - 1, Math.ceil((ox + 25 * c.s) * K));
              const y0 = Math.max(0, Math.floor((c.y - 18 * c.s) * K));
              const topLit = lerp(cloud, cloud - 0.9, sto);
              for (let y = y0; y <= Math.min(WATER - 1, Math.round(c.y * K)); y++) {
                const ly = unit(y) - c.y;
                for (let x = x0; x <= x1; x++) {
                  const i = y * CW + x;
                  if (mat[i] !== M.SKY) continue;
                  const px = unit(x) - ox;
                  let best = 0;
                  let shade = 0;
                  for (const p of c.puffs) {
                    const dx = (px - p[0]) / p[2];
                    const dy = (ly - p[1]) / p[2];
                    const q = 1 - dx * dx - dy * dy;
                    if (q > best) {
                      best = q;
                      shade = -dy * 0.62 + dx * lx * 0.55;
                    }
                  }
                  if (best <= 0) continue;
                  if (fair * (0.35 + Math.min(1, best * 2.2)) < screen(x + 5, y + 3)) continue;
                  const under = smooth(-5 * c.s, 0.5, ly) * lerp(0.95, 0.35, sto);
                  const wisp = (fbm(px / 2.6 + c.seed, ly / 1.5) - 0.5) * 0.7;
                  tone[i] = clamp(topLit + shade * 0.75 + wisp - under, 0, 3.1) + flash * 0.6;
                }
              }
            }
          }

          // 3-layer storm cloud bank + distant rain shafts
          if (sto > 0.01) {
            for (let k = 0; k < 3; k++) {
              const bot0 = lerp(-18 - k * 4, k === 0 ? 45 : k === 1 ? 32 : 18, sto);
              const dark = k === 0 ? 1 : k === 1 ? 0.62 : 0.22;
              const w = k === 0 ? 7.2 : k === 1 ? 10.5 : 14;
              const drift = h * (3 + k * 3);
              for (let x = 0; x < CW; x++) {
                const ux = unit(x);
                const q = (ux + drift) / w + k * 1.7;
                const belly =
                  Math.sqrt(Math.abs(Math.sin(q + Math.sin(q * 0.37) * 1.2))) * (3 + k * 1.2);
                const rag =
                  (noise((ux + drift) / 20, 2 + k) - 0.5) * 12 +
                  (noise((ux + drift) / 1.8, 8 + k) - 0.5) * 1.6;
                const bottom = bot0 + belly + rag;
                for (let y = 0; y < Math.min(WATER, bottom * K); y++) {
                  const i = y * CW + x;
                  if (mat[i] !== M.SKY) continue;
                  const uy = unit(y);
                  const roll = fbm((ux + drift) / 10, uy / 4 + k * 5);
                  let o = dark + (roll - 0.45) * 0.75 + smooth(9, 0, bottom - uy) * 0.62;
                  o += flash * (0.5 + roll * 0.9);
                  tone[i] = lerp(tone[i], o, smooth(0, 0.3, sto));
                }
              }
            }
            if (rain > 0.02) {
              for (let y = 42 * K; y < WATER; y++) {
                for (let x = 0; x < CW; x++) {
                  const i = y * CW + x;
                  if (mat[i] !== M.SKY) continue;
                  const q = Math.sin((unit(x) + unit(y) * 0.5 + h * 9) / 8.5);
                  if (q > 0.1) {
                    tone[i] += Math.min(1.95 - tone[i], (q - 0.1) * 0.6) * rain;
                  }
                }
              }
            }
          }
          still.set(tone);
        }

        // Twinkling stars (clear of HUD text & moon halo)
        const starry = night * clamp(1 - sto * 1.3, 0, 1) * (1 - fog * 0.6);
        if (starry > 0.02) {
          for (const s of stars) {
            const ux = unit(s.x);
            const uy = unit(s.y);
            if (uy < 25 && ux < 46) continue;
            const i = s.y * CW + s.x;
            if (mat[i] !== M.SKY || s.m > starry * 1.15 - 0.1) continue;
            if (Math.hypot(ux - moon.x, uy - moon.y) < moonR + 3) continue;
            const twinkle = (s.ph + t / 2.4) % 1;
            tone[i] = s.m < 0.22 ? 3.2 : twinkle < 0.16 ? 1.4 : s.m < 0.6 ? 2.9 : 2.1;
            if (s.m >= 0.1) continue;
            const arm = s.m < 0.04 ? 2 : 1;
            for (let a = 1; a <= arm; a++) {
              for (let q = 0; q < 4; q++) {
                const x = s.x + (q === 0 ? a : q === 1 ? -a : 0);
                const y = s.y + (q === 2 ? a : q === 3 ? -a : 0);
                const j = y * CW + x;
                if (x < 0 || x >= CW || y < 0 || mat[j] !== M.SKY) continue;
                tone[j] = Math.max(tone[j], a < arm ? 3 : 2);
              }
            }
          }
        }

        // Gliding birds at dawn & sunset
        const early = smooth(5.8, 6.8, H) * (1 - smooth(8.4, 9.6, H));
        const late = smooth(17.4, 18.4, H) * (1 - smooth(20, 20.6, H));
        if (lit * (1 - snow) * (early + late) > 0.4) {
          for (let n = 0; n < BIRDS.length / 2; n++) {
            const px = Math.floor((((BIRDS[n * 2] + t * 16.25) % 156) - 9) * K);
            const py = Math.round((BIRDS[n * 2 + 1] + Math.sin(t * 2.618 + n) * 1.2) * K);
            const wings = Math.floor(t * 6 + n * 1.7) % 4 < 2 ? WINGS_UP : WINGS_DOWN;
            for (let q = 0; q < wings.length; q += 2) {
              const x = px + wings[q];
              const y = py + wings[q + 1];
              if (x >= 0 && x < CW && y >= 0 && y < WATER && mat[y * CW + x] === M.SKY) {
                tone[y * CW + x] = 0;
              }
            }
          }
        }

        // Chimney smoke
        const smoke = clamp(lamp * (1 - rain * 0.6) + mist * 0.5, 0, 1);
        if (smoke > 0.05) {
          for (let n = 0; n < SMOKE; n++) {
            const a = (n / SMOKE + t / 2.4) % 1;
            const px =
              (HOUSE_X + 16.2 + Math.sin(a * 5 + n) * (0.6 + a * 1.5) + a * (7 + wind * 14)) * K;
            const py = (HOUSE_Y - 0.6 - a * 17 * (1 - wind * 0.55)) * K;
            const rad = (0.5 + a * 2.5) * K;
            const x0 = Math.max(0, Math.floor(px - rad));
            const x1 = Math.min(CW - 1, px + rad);
            for (let y = Math.max(0, Math.floor(py - rad)); y <= Math.min(WATER - 1, py + rad); y++) {
              for (let x = x0; x <= x1; x++) {
                if ((x - px) ** 2 + (y - py) ** 2 > rad * rad) continue;
                const i = y * CW + x;
                if (mat[i] < M.WALL) tone[i] += (1 - a) * 0.6 * smoke;
              }
            }
          }
        }

        // Morning/night mist bands along the far shore
        if (mist > 0.02) {
          for (let y = 52 * K; y < WATER; y++) {
            const uy = unit(y);
            for (let x = 0; x < CW; x++) {
              const i = y * CW + x;
              if (mat[i] > M.TREE) continue;
              const ux = unit(x);
              const shore = Math.exp(-(((uy - 67) / 3.2) ** 2)) * 0.85;
              const above = Math.exp(-(((uy - 60 - Math.sin(ux / 17) * 1.5) / 2) ** 2)) * 0.5;
              const n = 0.55 + 0.6 * fbm((ux + h * 5) / 12, uy / 2.5);
              const lie = (shore + above * smooth(90, 40, ux)) * n * mist;
              tone[i] = lerp(tone[i], mistTone, clamp(lie, 0, 0.9));
            }
          }
        }

        // Lake reflection, water glints & shimmering light path
        const bySun = sun.up && daylight > 0.3;
        const lightX = bySun ? sun.x : moon.x;
        const lightK = bySun ? daylight * skyOn * glitter : moon.up ? night * 0.95 * (1 - sto) : 0;
        for (let y = WATER; y < SH; y++) {
          const n = y - WATER;
          const d = n / K;
          const u = n / (SH - WATER);
          const amp = (0.4 + d * 0.085) * (1 + wind * 0.9);
          const row = n + (Math.floor(t * 2.5 + 1e-6) % 24);
          const wob =
            Math.sin(d * 1.15 + t * 5.235) * 0.6 +
            Math.sin(d * 0.47 - t * 2.618 + 1) * 0.9 +
            Math.sin(n * 1.9 + t * 5.235) * 0.45;
          const sy = clamp(WATER - 1 - Math.round(n * 1.55), 0, WATER - 1);
          for (let x = 0; x < CW; x++) {
            const i = y * CW + x;
            if (mat[i] !== M.WATER) {
              tone[i] = base[i] * lerp(1, 0.6, night);
              continue;
            }
            const ux = unit(x);
            const chop =
              Math.sin(ux * 0.33 + d * 0.9 + t * 2.618) * 0.5 +
              Math.sin(ux * 0.17 - d * 0.6 - t * 5.235) * 0.5;
            const sx = clamp(Math.round(x + (wob + chop * 0.9) * amp * K), 0, CW - 1);
            let o = tone[sy * CW + sx];
            o = lerp(o, lerp(horizon, top, u), 0.16 + u * 0.14) - 0.22 - u * 0.2;
            const glint =
              noise(ux / (5 + u * 4) + row * 3.7, n * (0.8 - u * 0.35)) +
              Math.sin(d * 2.1 + ux * 0.05 + t * 2.618) * 0.12;
            if (glint > 0.76 - wind * 0.1) o += 0.42 * (1 - rain * 0.7);
            else if (glint < 0.2) o -= 0.27 * (1 - rain * 0.7);
            if (lightK > 0.02) {
              const dx = Math.abs(ux - lightX + wob * 1.2) / (2.2 + d * 0.4);
              if (dx < 1.5) {
                const band = Math.sin(
                  n * (1.9 - u * 0.5) - t * 5.235 + Math.sin(ux * 0.8 + d) * 1.2
                );
                const kk = (1.35 - dx) * lightK;
                if ((band * 0.5 + 0.5) * kk > 0.36) o = Math.max(o, 2.1 + kk * 1.1);
              }
            }
            tone[i] = o + flash * 0.5;
          }
        }

        moved.set(tone);
        kept.day = day;
        kept.h = h;
        kept.flash = flash;
        kept.t = t;
      }

      // Expanding rain rings & splash bounces
      if (rain > 0.02) {
        const count = Math.round(rings.length * rain);
        for (let rIdx = 0; rIdx < count; rIdx++) {
          const p = rings[rIdx];
          const cycle = Math.floor(rainT / p.per + p.ph);
          const a = (rainT / p.per + p.ph) % 1;
          const cx = (p.x + cycle * 37) % UNITS;
          const near = (p.y - SHORE) / 34;
          const rx = (0.8 + a * (2.2 + near * 6)) * K;
          const ry = rx * (0.26 + near * 0.1);
          const steps = Math.ceil(rx * 5);
          for (let q = 0; q < steps; q++) {
            const an = (q / steps) * Math.PI * 2;
            const x = Math.round(cx * K + Math.cos(an) * rx);
            const y = Math.round(p.y * K + Math.sin(an) * ry);
            if (x < 0 || x >= CW || y < WATER + 2 || y >= SH) continue;
            const i = y * CW + x;
            if (mat[i] === M.WATER) tone[i] = Math.max(tone[i], 3.2 - a * 1.5);
          }
          if (a < 0.2) {
            const x = Math.round(clamp(cx * K, 1, CW - 2));
            const y = Math.round(p.y * K) - (a < 0.1 ? 4 : 2);
            if (y >= WATER && y + 1 < SH) {
              tone[y * CW + x] = 3;
              tone[(y + 1) * CW + x] = 3;
              tone[(y + 1) * CW + x + (a < 0.1 ? 1 : -1)] = 2.6;
            }
          }
        }
      }

      // Rowing boat + animated reflection
      const by = WATER + 8 * K + (Math.max(rain, wind) > 0.4 && Math.sin(t * 5.235) > 0 ? 1 : 0);
      const bx = 51 * K;
      const wood = lerp(2.9, 1.5, Math.max(night, sto * 0.6));
      const parts = {
        h: wood,
        m: wood * 0.55,
        s: wood * 0.75,
        k: 0.2,
        L: lerp(2.6, 1.3, night),
        R: lerp(2.6, 1.3, night),
      };
      for (let j = 0; j < BOAT.length; j++) {
        const line = BOAT[j];
        for (let k = 0; k < line.length; k++) {
          const part = parts[line[k]];
          if (part !== undefined) tone[(by + j) * CW + bx + k] = part;
        }
      }
      for (let j = 0; j < 3; j++) {
        for (let k = 4 + j; k < 22 - j; k++) {
          const sway = Math.round(Math.sin(t * 5.235 + k * 0.5 + j) * 1.2);
          const i = (by + 6 + j) * CW + bx + k + sway;
          if (j < 2 || k % 3) tone[i] = Math.min(tone[i], 0.5 + j * 0.3);
        }
      }

      // Quantize continuous tone to 4 ink indices with tightened ramp (keeps flat skies clean)
      for (let y = 0; y < SH; y++) {
        for (let x = 0; x < CW; x++) {
          const i = y * CW + x;
          if (bank[i]) {
            const open = settled > 0 && y > 0 && !bank[i - CW];
            idx[i] = open && settled * 0.9 > screen(x, y) ? (night > 0.5 ? 2 : 3) : 0;
            continue;
          }
          const v = clamp(tone[i], 0, 3);
          const f = Math.floor(v);
          const fr = clamp((v - f - 0.06) / 0.88, 0, 1);
          idx[i] = Math.min(3, f + (fr > screen(x, y) ? 1 : 0));
        }
      }

      // Falling rain streaks & snow flakes (kept clear of HUD text zones)
      const clearZone = x => (x > 74 * K ? 41 : 25) * K;
      if (rain > 0.02) {
        const count = Math.round(drops.length * rain);
        for (let dIdx = 0; dIdx < count; dIdx++) {
          const p = drops[dIdx];
          const y = Math.floor((p.y + rainT * p.v) % SH);
          const len = p.near ? 11 : 6;
          for (let j = 0; j < len; j++) {
            const yy = y - j;
            const xx = Math.round(p.x - 14 * K - yy * 0.34);
            if (yy < clearZone(xx) || yy >= SH - 1 || xx < 0 || xx >= CW) continue;
            const i = yy * CW + xx;
            if (!bank[i]) idx[i] = Math.min(3, idx[i] + (p.near ? 2 : 1));
          }
        }
      }
      if (snow > 0.02) {
        const count = Math.round(flakes.length * snow);
        for (let fIdx = 0; fIdx < count; fIdx++) {
          const p = flakes[fIdx];
          const y = Math.floor((p.y + t * p.v) % SH);
          const x = Math.round((p.x + Math.sin(t * 1.3 + p.sway) * 5 + CW) % CW);
          if (y < clearZone(x)) continue;
          const size = p.size > 0.86 ? 3 : p.size > 0.5 ? 2 : 1;
          for (let j = 0; j < size; j++) {
            for (let k = 0; k < size; k++) {
              if (size === 3 && j !== 1 && k !== 1) continue;
              if (y + j < SH - 1 && x + k < CW) {
                idx[(y + j) * CW + x + k] = size === 1 ? 2 : 3;
              }
            }
          }
        }
      }

      // Tapering branching lightning bolt
      if (bolt) {
        for (let q = 0; q < BOLT.length; q += 3) {
          const bx0 = BOLT[q];
          const by0 = BOLT[q + 1];
          const bw = BOLT[q + 2];
          for (let k = 0; k < bw; k++) {
            if (bx0 + k >= 0 && bx0 + k < CW && by0 >= 0 && by0 < SH) {
              idx[by0 * CW + bx0 + k] = 3;
            }
          }
        }
      }

      // Solid dark timeline strip background
      idx.fill(0, SH * CW);
    }

    return { idx, render };
  }

  // Rolling odometer pixel temperature with feathered Bayer clip mask & hard shadow
  function drawTemperature(idx, value) {
    const v = Math.abs(value);
    const ones = v % 10;
    const tens = Math.floor(v / 10) + clamp(ones - 9, 0, 1);
    const hundreds = Math.floor(v / 100) + clamp((v % 100) - 99, 0, 1);
    const below = Math.round(value) < 0;

    const paint = set => {
      const roll = (x0, pos, blank) => {
        const off = Math.round(pos * NUM_ROLL);
        for (let pass = 0; pass < 2; pass++) {
          const shift = pass ? 0 : DROP;
          for (let y = 1 - FEATHER; y < DIGIT_H + FEATHER; y++) {
            const row = y + off - shift;
            const n = Math.floor(row / NUM_ROLL);
            const gy = row - n * NUM_ROLL;
            if (gy >= DIGIT_H || n < 0 || (blank && n === 0)) continue;
            const digit = DIGITS[n % 10];
            const edge =
              y < 0 ? (FEATHER + y) / FEATHER : y >= DIGIT_H ? (DIGIT_H + FEATHER - y) / FEATHER : 1;
            for (let x = 0; x < DIGIT_W; x++) {
              if (!digit[gy * DIGIT_W + x]) continue;
              const cx = x0 + x + shift;
              const cy = NUM_Y + y;
              if (cx < 0 || cx >= CW || cy < 0 || cy >= CH) continue;
              if (edge === 1 || screen(cx, cy) <= edge * 0.8) set(cy * CW + cx, pass * 3);
            }
          }
        }
      };

      if (hundreds > 0) roll(NUM_X - NUM_STEP, hundreds, true);
      roll(NUM_X, tens, true);
      roll(NUM_X + NUM_STEP, ones, false);

      const stamp = (x0, y0, w, h, mask) => {
        for (let pass = 0; pass < 2; pass++) {
          for (let i = 0; i < w * h; i++) {
            if (mask && !mask[i]) continue;
            const shift = pass ? 0 : DROP;
            const sx = x0 + (i % w) + shift;
            const sy = y0 + Math.floor(i / w) + shift;
            if (sx >= 0 && sx < CW && sy >= 0 && sy < CH) set(sy * CW + sx, pass * 3);
          }
        }
      };
      stamp(NUM_X + DIGIT_W * 2 + 7 * K, NUM_Y, DEGREE_W, DEGREE_W, DEGREE);
      if (below) {
        const lead = v >= 99.5 ? -1 : v >= 9.5 ? 0 : 1;
        stamp(NUM_X + NUM_STEP * lead - 15 * K, NUM_Y + 14 * K, 11 * K, 4 * K);
      }
    };

    if (hundreds > 0 || below) {
      paint((i, ink) => {
        if (ink === 0) return;
        for (let y = -4; y <= 4; y++) {
          for (let x = -4; x <= 4; x++) {
            if (x * x + y * y < 18 && idx[i + y * CW + x] === 3) idx[i + y * CW + x] = 1;
          }
        }
      });
    }
    paint((i, ink) => {
      idx[i] = ink;
    });
  }

  // Interactive 24-hour bar strip with proximity swell, ducking, thunder rumble & morphing thumb
  function drawStrip(idx, day, h, { press, since }) {
    const put = (x, y, k) => {
      if (x >= 0 && x < CW && y >= SH - 4 * K && y < CH) idx[y * CW + x] = k;
    };
    const thumb = hourToCell(h);
    for (let i = 0; i < day.bars; i++) {
      const c = TICK0 + PITCH * i;
      const dist = (c + BAR / 2 - thumb) / PITCH;
      const far = Math.abs(dist);
      const swell = Math.exp(-dist * dist * 0.42) * 2.2;
      const rumble =
        since < 1100
          ? Math.sin(since / 46 - far * 1.5) * 2.6 * Math.exp(-since / 260) * Math.exp(-far * 0.13)
          : 0;
      const duck = clamp((far - 0.95) / 0.6, 0, 1);
      const tall = Math.round(Math.max(2, 2.6 + day.rise(i) + swell + rumble) * duck * K);
      const now = day.levels(i);
      const falls = Math.max(now.rain, now.snow) > 0.3;
      for (let j = 0; j < tall; j++) {
        for (let k = 0; k < BAR; k++) {
          if (!falls || ((j + k) & 1) === 0 || j === tall - 1) {
            put(c + k, TICK_BASE - j, i < h ? 2 : 1);
          }
        }
      }
    }

    // Morphing thumb icon (sun circle <-> raindrop <-> crescent moon <-> snowflake)
    const { rain, snow } = day.levels(h);
    const night = nightAt(day.solar(h));
    const R = (4.6 + press * 0.9 - rain * 0.1) * K;
    const cx = Math.round(thumb - 0.5);
    const half = (dy, r) => {
      const circle = Math.abs(dy) > r ? -1 : Math.sqrt(r * r - dy * dy);
      if (dy >= 0) return circle;
      const tip = r * 1.56;
      const drop = dy < -tip ? -1 : r * (1 - (-dy / tip) ** 1.45);
      return lerp(circle, drop, Math.max(rain, Math.min(0.9, rain * 2.2)));
    };
    const flake = (x, y) => {
      const d = Math.hypot(x, y);
      if (d > R * 1.12) return false;
      for (let a = 0; a < 3; a++) {
        const an = (a * Math.PI) / 3 + Math.PI / 2;
        const along = Math.abs(x * Math.cos(an) + y * Math.sin(an));
        const side = Math.abs(y * Math.cos(an) - x * Math.sin(an));
        if (
          side < 0.45 * K ||
          (along > R * 0.5 && Math.abs(along - R * 0.5 - side) < 0.42 * K && side < R * 0.36)
        ) {
          return true;
        }
      }
      return false;
    };

    for (let y = -11 * K; y <= 8 * K; y++) {
      for (let x = -9 * K; x <= 9 * K; x++) {
        if (Math.abs(x) > half(y, R + 1.4 * K)) continue;
        let k = Math.abs(x) <= half(y, R) ? 3 : 0;
        if (snow > 0.15) k = flake(x, y) ? 3 : 0;
        else if (k && night > 0.5 && rain < 0.15 && Math.hypot(x - 2.6 * K, y + 1.8 * K) < R * 0.82) {
          k = 0;
        }
        put(cx + x, THUMB_Y + y, k);
      }
    }
  }

  // Integer-pre-upscaled crisp cell blitter (eliminates uneven pixel stripe aliasing at any DPI)
  function createPrint(out) {
    const cells = document.createElement('canvas');
    const between = document.createElement('canvas');
    const ctx = cells.getContext('2d');
    const outCtx = out.getContext('2d');
    const midCtx = between.getContext('2d');
    let image = null;
    let px = new Uint32Array(0);

    return {
      size(w, h) {
        if (!image || image.width !== w || image.height !== h) {
          cells.width = w;
          cells.height = h;
          image = new ImageData(w, h);
          px = new Uint32Array(image.data.buffer);
        }
        return px;
      },
      show(scale) {
        if (!image || !ctx || !outCtx || !midCtx) return;
        ctx.putImageData(image, 0, 0);
        const w = Math.max(1, Math.round(image.width * scale));
        const h = Math.max(1, Math.round(image.height * scale));
        if (out.width !== w || out.height !== h) {
          out.width = w;
          out.height = h;
        }
        const whole = Math.max(1, Math.ceil(scale - 0.01));
        let from = cells;
        if (Math.abs(scale - whole) > 0.01 && scale > 1) {
          const mw = image.width * whole;
          const mh = image.height * whole;
          if (between.width !== mw || between.height !== mh) {
            between.width = mw;
            between.height = mh;
          }
          midCtx.imageSmoothingEnabled = false;
          midCtx.clearRect(0, 0, mw, mh);
          midCtx.drawImage(cells, 0, 0, mw, mh);
          from = between;
        }
        outCtx.imageSmoothingEnabled = from === between || scale < 1;
        outCtx.clearRect(0, 0, w, h);
        outCtx.drawImage(from, 0, 0, w, h);
      },
    };
  }

  return {
    TICK0,
    PITCH,
    BAR,
    REACH,
    hourToCell,
    pack,
    createScene,
    createPrint,
    drawTemperature,
    drawStrip,
    lightAt,
  };
})();
