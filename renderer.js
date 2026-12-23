/* Glen Orrin — 216x216 4-Color Ordered Bayer Dithered Scene & Pixel HUD Renderer */

window.WeatherRenderer = (() => {
  const { BAYER_8X8, DIGITS, DEGREE_GLYPH, THUMB_ICONS, HOURS, lerp } = window.WeatherData;

  const W = 216;
  const H = 216;
  const Y_HORIZON = 108;

  // Deterministic pseudo-random helper
  function hash(n) {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
    return s - Math.floor(s);
  }

  // Smooth 1D value noise
  function noise1D(x) {
    const i = Math.floor(x);
    const f = x - i;
    const u = f * f * (3 - 2 * f);
    return lerp(hash(i), hash(i + 1), u);
  }

  // Smooth 2D value noise for organic cloud & mist textures
  function noise2D(x, y) {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    const u = xf * xf * (3 - 2 * xf);
    const v = yf * yf * (3 - 2 * yf);
    const a = hash(xi + yi * 57);
    const b = hash(xi + 1 + yi * 57);
    const c = hash(xi + (yi + 1) * 57);
    const d = hash(xi + 1 + (yi + 1) * 57);
    return lerp(lerp(a, b, u), lerp(c, d, u), v);
  }

  // Precomputed Highland Mountain silhouette (Glen Orrin crag)
  const MTN_CTRL = [
    [22, 108],
    [34, 103],
    [45, 93],
    [53, 81],
    [60, 70],
    [65, 62],
    [69, 64],
    [74, 56],
    [78, 52],
    [82, 56],
    [86, 59],
    [91, 67],
    [99, 76],
    [108, 86],
    [118, 95],
    [129, 103],
    [140, 108],
  ];

  const mtnTop = new Float32Array(W);
  const farHillTop = new Float32Array(W);
  const bankTop = new Float32Array(W);

  function precomputeTerrain() {
    for (let x = 0; x < W; x++) {
      // Main mountain contour
      let my = Y_HORIZON + 2;
      if (x >= MTN_CTRL[0][0] && x <= MTN_CTRL[MTN_CTRL.length - 1][0]) {
        for (let i = 0; i < MTN_CTRL.length - 1; i++) {
          const [x0, y0] = MTN_CTRL[i];
          const [x1, y1] = MTN_CTRL[i + 1];
          if (x >= x0 && x <= x1) {
            const t = (x - x0) / (x1 - x0);
            my = lerp(y0, y1, t);
            // Rugged crag detail
            my += (noise1D(x * 0.45) - 0.5) * 2.6;
            break;
          }
        }
      }
      mtnTop[x] = my;

      // Distant soft foothills on left & right behind the forest
      let fy = Y_HORIZON;
      if (x < 68) {
        fy = 97 + Math.sin(x * 0.065) * 3.5 + (noise1D(x * 0.25) - 0.5) * 2.2;
      } else if (x > 118) {
        fy = 96 + Math.cos((x - 140) * 0.055) * 3.2 + (noise1D(x * 0.22 + 30) - 0.5) * 2.0;
      } else {
        fy = 104 + Math.sin(x * 0.09) * 1.5;
      }
      farHillTop[x] = fy;

      // Foreground marsh bank silhouette sweeping down gently toward center
      const nx = x / (W - 1);
      const curve =
        139 +
        16 * Math.sin(nx * Math.PI * 0.92) +
        (nx > 0.5 ? -5 * ((nx - 0.5) * 2) : 0) +
        (noise1D(x * 0.14 + 12) - 0.5) * 2.6;
      bankTop[x] = Math.round(curve);
    }
  }
  precomputeTerrain();

  // Precomputed pine trees (right forest + left shoreline spruces)
  const RIGHT_PINES = [
    { x: 168, h: 17, w: 6, layer: 1 },
    { x: 173, h: 24, w: 7, layer: 0 },
    { x: 178, h: 20, w: 6, layer: 1 },
    { x: 183, h: 31, w: 8, layer: 0 },
    { x: 189, h: 26, w: 7, layer: 1 },
    { x: 194, h: 35, w: 9, layer: 0 },
    { x: 199, h: 28, w: 7, layer: 1 },
    { x: 204, h: 41, w: 10, layer: 0 },
    { x: 210, h: 36, w: 9, layer: 0 },
    { x: 215, h: 29, w: 8, layer: 0 },
  ];

  const LEFT_TREES = [
    { x: 4, h: 11, w: 3 },
    { x: 9, h: 8, w: 2.5 },
    { x: 15, h: 9, w: 3 },
    { x: 22, h: 7, w: 2.5 },
    { x: 32, h: 8, w: 2.5 },
    { x: 42, h: 10, w: 3 },
    { x: 47, h: 13, w: 3.5 },
    { x: 52, h: 9, w: 3 },
    { x: 58, h: 12, w: 3.5 },
    { x: 64, h: 8, w: 2.5 },
    { x: 70, h: 6, w: 2 },
    { x: 127, h: 10, w: 3 },
    { x: 132, h: 14, w: 4 },
  ];

  // Precomputed stars for night & dusk
  const STARS = [];
  for (let i = 0; i < 95; i++) {
    const sx = Math.floor(hash(i * 3.1 + 1) * (W - 6)) + 3;
    const sy = Math.floor(hash(i * 5.7 + 2) * (Y_HORIZON - 16)) + 4;
    const isCross = i < 9 && sy < 72 && !(sx > 140 && sy < 44);
    STARS.push({
      x: sx,
      y: sy,
      phase: hash(i * 7.3) * Math.PI * 2,
      speed: 1.2 + hash(i * 11.1) * 2.4,
      bright: hash(i * 13.7),
      isCross,
    });
  }

  // Precomputed foreground marsh grass blades & cattails
  const REEDS = [];
  for (let i = 0; i < 115; i++) {
    let rx;
    let tall;
    if (i < 55) {
      // Dense left cluster
      rx = hash(i * 2.3 + 5) * 74;
      tall = 8 + hash(i * 4.1 + 9) * 24 * (1 - rx / 92);
    } else if (i < 85) {
      // Sparse low tufts across middle
      rx = 72 + hash(i * 3.7 + 17) * 95;
      tall = 4 + hash(i * 6.3 + 21) * 9;
    } else {
      // Right cluster
      rx = 166 + hash(i * 5.1 + 31) * 49;
      tall = 7 + hash(i * 8.9 + 41) * 18 * ((rx - 155) / 62);
    }
    REEDS.push({
      x: Math.round(rx),
      h: Math.round(tall),
      lean: (hash(i * 9.7) - 0.5) * 6.5,
      phase: hash(i * 12.3) * Math.PI * 2,
      cattail: false,
    });
  }

  // 7 iconic tall cattails on the left foreground
  const CATTAILS = [
    { x: 6, h: 31, lean: -1.5, phase: 0.4 },
    { x: 14, h: 28, lean: -0.6, phase: 1.2 },
    { x: 22, h: 33, lean: 0.5, phase: 2.1 },
    { x: 31, h: 25, lean: 1.2, phase: 3.0 },
    { x: 40, h: 22, lean: 1.8, phase: 0.9 },
    { x: 48, h: 19, lean: 2.2, phase: 1.8 },
    { x: 58, h: 16, lean: 1.5, phase: 2.7 },
  ];

  // Precomputed rain drops and splash rings
  const RAIN_DROPS = [];
  for (let i = 0; i < 64; i++) {
    RAIN_DROPS.push({
      x: hash(i * 4.7 + 1) * (W + 40),
      y: hash(i * 8.3 + 2) * 160,
      speed: 78 + hash(i * 3.9 + 3) * 52,
      len: 5 + Math.floor(hash(i * 6.1 + 4) * 7),
    });
  }

  const SPLASHES = [];
  for (let i = 0; i < 22; i++) {
    const sy = 112 + hash(i * 5.3 + 11) * 38;
    const depth = (sy - 110) / 42;
    SPLASHES.push({
      x: 10 + hash(i * 7.1 + 13) * (W - 20),
      y: Math.round(sy),
      maxRx: 3.5 + depth * 12.5,
      period: 0.95 + hash(i * 9.3 + 17) * 0.85,
      offset: hash(i * 11.7 + 19) * 2.0,
    });
  }

  // Cloud clusters (base coordinates; expanded when cloudCover increases)
  const CLOUDS = [
    { x: 18, y: 63, rx: 26, ry: 10, speed: 1.2 },
    { x: 98, y: 62, rx: 24, ry: 8, speed: 0.95 },
    { x: 148, y: 74, rx: 32, ry: 9, speed: 1.35 },
    { x: 192, y: 66, rx: 28, ry: 10, speed: 1.1 },
    { x: 58, y: 46, rx: 30, ry: 9, speed: 0.85, stormOnly: true },
    { x: 134, y: 42, rx: 36, ry: 11, speed: 0.95, stormOnly: true },
    { x: 22, y: 34, rx: 32, ry: 10, speed: 1.05, stormOnly: true },
  ];

  // Piece-wise celestial trajectories calibrated directly to the video keyframes
  const SUN_PATH = [
    [5.5, 16, 108],
    [7.0, 35, 81],
    [8.0, 47, 65],
    [10.0, 70, 43],
    [12.0, 86, 40],
    [14.0, 105, 45],
    [17.0, 124, 59],
    [19.0, 132, 81],
    [20.0, 140, 93],
    [21.0, 147, 112],
  ];

  const MOON_PATH = [
    [0.0, 68, 46],
    [3.0, 86, 48],
    [5.5, 104, 60],
    [6.5, 116, 112],
    [19.0, 40, 106],
    [20.0, 48, 72],
    [22.0, 58, 52],
    [23.0, 64, 48],
  ];

  function evalPath(path, hour) {
    if (hour <= path[0][0]) return { x: path[0][1], y: path[0][2] };
    for (let i = 0; i < path.length - 1; i++) {
      if (hour >= path[i][0] && hour <= path[i + 1][0]) {
        const t = (hour - path[i][0]) / (path[i + 1][0] - path[i][0]);
        return {
          x: lerp(path[i][1], path[i + 1][1], t),
          y: lerp(path[i][2], path[i + 1][2], t),
        };
      }
    }
    const last = path[path.length - 1];
    return { x: last[1], y: last[2] };
  }

  // Timeline bar X positions (24 bars spanning x = 16 .. 199)
  const BAR_START_X = 16;
  const BAR_STRIDE = 7.9;
  const BAR_WIDTH = 4;
  const BAR_BASE_Y = 194;
  const THUMB_CENTER_Y = 181;

  function getBarCenterX(hourFloat) {
    return BAR_START_X + hourFloat * BAR_STRIDE + BAR_WIDTH * 0.5;
  }

  class SceneRenderer {
    constructor(sceneCanvas, shadowCanvas) {
      this.canvas = sceneCanvas;
      this.canvas.width = W;
      this.canvas.height = H;
      this.ctx = sceneCanvas.getContext('2d', { alpha: false });
      this.imgData = this.ctx.createImageData(W, H);
      this.pixels = this.imgData.data;

      // Continuous tone buffer [0..3] before ordered Bayer quantization
      this.tone = new Float32Array(W * H);
      // Discrete quantized index buffer [0..3] (allows post-dither crisp pixel art & reflections)
      this.idxBuf = new Uint8Array(W * H);

      // Shadow canvas behind card (242x242 virtual pixels for stippled halftone drop shadow)
      this.shadowCanvas = shadowCanvas;
      this.shadowW = 242;
      this.shadowH = 242;
      this.shadowCanvas.width = this.shadowW;
      this.shadowCanvas.height = this.shadowH;
      this.shadowCtx = shadowCanvas.getContext('2d');
      this.shadowImg = this.shadowCtx.createImageData(this.shadowW, this.shadowH);
      this.lastShadowKey = '';
    }

    // Draw soft Bayer-dithered stippled drop shadow strictly along right & bottom outer edges
    renderDropShadow(darkRgb) {
      const key = `${darkRgb[0]},${darkRgb[1]},${darkRgb[2]}`;
      if (key === this.lastShadowKey) return;
      this.lastShadowKey = key;

      const sw = this.shadowW;
      const sh = this.shadowH;
      const data = this.shadowImg.data;
      data.fill(0);

      // Card sits at top-left (0, 0) of shadow canvas, size 216x216, corner radius ~15 virtual px
      // Shadow is shifted down-right by (+6, +6), soft fade outward over 12px
      const cardCx = 108;
      const cardCy = 108;
      const shadCx = 108 + 6;
      const shadCy = 108 + 6;
      const half = 108;
      const radius = 15;
      const spread = 12;

      for (let y = 0; y < sh; y++) {
        for (let x = 0; x < sw; x++) {
          // Never draw shadow outside the top or left side of the card
          if (x < 8 || y < 8) continue;

          // Distance from card itself — skip pixels well inside card
          const cdx = Math.abs(x - cardCx) - (half - radius);
          const cdy = Math.abs(y - cardCy) - (half - radius);
          const cardSdf =
            Math.hypot(Math.max(cdx, 0), Math.max(cdy, 0)) + Math.min(Math.max(cdx, cdy), 0) - radius;
          if (cardSdf < -2) continue;

          const sdx = Math.abs(x - shadCx) - (half - radius);
          const sdy = Math.abs(y - shadCy) - (half - radius);
          const shadSdf =
            Math.hypot(Math.max(sdx, 0), Math.max(sdy, 0)) + Math.min(Math.max(sdx, sdy), 0) - radius;

          if (shadSdf < spread) {
            const strength = Math.max(0, Math.min(1, 1 - (shadSdf + 2) / (spread + 2)));
            const alpha = strength * strength * 0.42;
            const threshold = BAYER_8X8[(y & 7) * 8 + (x & 7)];
            if (alpha > threshold) {
              const i = (y * sw + x) * 4;
              data[i] = darkRgb[0];
              data[i + 1] = darkRgb[1];
              data[i + 2] = darkRgb[2];
              data[i + 3] = 82;
            }
          }
        }
      }
      this.shadowCtx.putImageData(this.shadowImg, 0, 0);
    }

    setTone(x, y, val) {
      if (x >= 0 && x < W && y >= 0 && y < H) {
        this.tone[y * W + x] = val;
      }
    }

    setIdx(x, y, idx) {
      if (x >= 0 && x < W && y >= 0 && y < H) {
        this.idxBuf[y * W + x] = idx;
      }
    }

    // Draw a crisp serrated pixel pine tree into the tone buffer
    drawPineTree(cx, baseY, height, halfW, toneVal, highlightTone, sunOnLeft) {
      const topY = baseY - height;
      for (let dy = 0; dy <= height; dy++) {
        const y = topY + dy;
        if (y < 0 || y >= Y_HORIZON) continue;
        const frac = dy / height;
        // Stepped jagged spruce boughs
        const tier = (dy % 4) / 4;
        const w = Math.max(0.5, frac * halfW * (0.68 + tier * 0.58));
        const x0 = Math.round(cx - w);
        const x1 = Math.round(cx + w);
        for (let x = x0; x <= x1; x++) {
          if (x < 0 || x >= W) continue;
          let t = toneVal;
          // Subtle sunlit rim on outer branch tips
          if (highlightTone !== null) {
            if ((sunOnLeft && x === x0) || (!sunOnLeft && x === x1)) {
              t = highlightTone;
            }
          }
          this.tone[y * W + x] = t;
        }
      }
    }

    // Draw the Highland cabin at shoreline (x = 136..166, base y = 107)
    drawCabin(atm, time) {
      const lit = atm.cabinLit;
      const wallTone = lit > 0.55 ? lerp(1.0, 0.25, (lit - 0.55) / 0.45) : lerp(3.0, 1.8, lit / 0.55);
      const gableWallTone = lit > 0.55 ? Math.max(0.15, wallTone + 0.3) : Math.min(3.0, wallTone + 0.15);
      const roofTone = 0.0;
      const roofEdgeTone = lit > 0.5 ? 1.0 : 2.0;
      const winTone = lit > 0.35 ? 3.0 : 0.0;
      const doorTone = lit > 0.7 ? 1.5 : 0.0;

      // Stone foundation right at shoreline (y = 106..107)
      for (let x = 136; x <= 165; x++) {
        this.setTone(x, 107, 0.0);
        this.setTone(x, 106, lit > 0.5 ? 0.0 : 1.0);
      }

      // Main front wall (x = 148..164, y = 97..106)
      for (let y = 97; y <= 106; y++) {
        for (let x = 148; x <= 164; x++) {
          // Subtle eave shadow on top row
          const t = y === 97 ? Math.max(0, wallTone - 1.0) : wallTone;
          this.setTone(x, y, t);
        }
      }

      // Left gable wall (x = 136..147, y = 97..106) + triangular gable (y = 90..96)
      for (let y = 97; y <= 106; y++) {
        for (let x = 136; x <= 147; x++) {
          this.setTone(x, y, gableWallTone);
        }
      }
      for (let y = 91; y <= 96; y++) {
        const span = Math.round(((y - 90) / 7) * 6);
        for (let x = 142 - span; x <= 142 + span; x++) {
          this.setTone(x, y, gableWallTone);
        }
      }

      // Pitched roof (ridge at y=90, eaves at y=97)
      for (let y = 90; y <= 97; y++) {
        const dy = y - 90;
        const leftEdge = 142 - dy;
        const rightEdge = 161 + Math.floor(dy * 0.85);
        // Right roof slope (main dark roof)
        const slopeStart = 142 + dy;
        for (let x = slopeStart; x <= rightEdge; x++) {
          const isRidge = y === 90;
          this.setTone(x, y, isRidge ? roofEdgeTone : roofTone);
        }
        // Left gable roof overhang trim (2px thick)
        this.setTone(leftEdge - 1, y, roofTone);
        this.setTone(leftEdge, y, roofTone);
        if (y === 90) this.setTone(142, 90, roofEdgeTone);
      }

      // Chimney (x = 156..159, y = 86..91)
      for (let y = 86; y <= 91; y++) {
        for (let x = 156; x <= 159; x++) {
          this.setTone(x, y, x === 156 && lit < 0.5 ? 1.0 : 0.0);
        }
      }
      this.setTone(155, 86, 0.0);
      this.setTone(160, 86, 0.0);

      // Gentle animated chimney smoke (visible at morning mist, sunset, and night)
      const smokeStrength = Math.max(atm.mist * 0.7, atm.night * 0.9, atm.sunset * 0.6);
      if (smokeStrength > 0.15) {
        for (let i = 0; i < 14; i++) {
          const age = ((time * 0.45 + i * 0.17) % 1.0);
          const sx = Math.round(157.5 + age * 7.5 + Math.sin(age * 6.0 + time * 1.4) * 1.8);
          const sy = Math.round(85 - age * 14);
          const r = 1 + age * 1.4;
          for (let oy = -1; oy <= 1; oy++) {
            for (let ox = -1; ox <= 1; ox++) {
              if (ox * ox + oy * oy <= r * r) {
                const px = sx + ox;
                const py = sy + oy;
                if (px >= 0 && px < W && py >= 0 && py < Y_HORIZON) {
                  const fade = (1 - age) * smokeStrength;
                  this.tone[py * W + px] = Math.min(2.6, this.tone[py * W + px] + fade * 1.35);
                }
              }
            }
          }
        }
      }

      // Windows & Door
      // Attic gable window (2x2)
      for (let y = 94; y <= 95; y++) {
        for (let x = 141; x <= 142; x++) this.setTone(x, y, winTone);
      }
      // Gable lower window (3x3)
      for (let y = 100; y <= 102; y++) {
        for (let x = 140; x <= 142; x++) this.setTone(x, y, winTone);
      }
      // Front doorway (3x6)
      for (let y = 101; y <= 106; y++) {
        for (let x = 150; x <= 152; x++) this.setTone(x, y, doorTone);
      }
      // Front window 1 (3x3)
      for (let y = 100; y <= 102; y++) {
        for (let x = 155; x <= 157; x++) this.setTone(x, y, winTone);
      }
      // Front window 2 (3x3)
      for (let y = 100; y <= 102; y++) {
        for (let x = 160; x <= 162; x++) this.setTone(x, y, winTone);
      }

      // Subtle vertical corner edge between gable and front wall
      for (let y = 98; y <= 106; y++) {
        this.setTone(147, y, lit > 0.5 ? 0.0 : 1.5);
      }
    }

    // Draw wooden jetty extending left from the cabin into the loch
    drawJetty() {
      for (let x = 113; x <= 136; x++) {
        this.setIdx(x, Y_HORIZON, 0);
        if (x % 2 === 0) this.setIdx(x, Y_HORIZON - 1, 1);
      }
      for (let x = 115; x <= 135; x += 4) {
        this.setIdx(x, Y_HORIZON + 1, 0);
        this.setIdx(x, Y_HORIZON + 2, 0);
        this.setIdx(x, Y_HORIZON + 3, 0);
      }
    }

    // Draw small wooden rowboat gently bobbing on the loch
    drawRowboat(time, atm) {
      const bx = 91;
      const by = Math.round(121 + Math.sin(time * 1.6) * 0.65);
      const rimIdx = atm.night > 0.6 ? 2 : 3;

      // Top gunwale highlight
      for (let x = bx - 8; x <= bx + 8; x++) {
        this.setIdx(x, by, rimIdx);
      }
      // Hull body
      for (let x = bx - 7; x <= bx + 7; x++) {
        this.setIdx(x, by + 1, atm.night > 0.5 ? 1 : 2);
      }
      // Hull shadow keel
      for (let x = bx - 6; x <= bx + 6; x++) {
        this.setIdx(x, by + 2, 0);
      }
      // Water ripple shadow directly below
      for (let x = bx - 5; x <= bx + 5; x++) {
        if ((x + Math.floor(time * 3)) % 2 === 0) {
          this.setIdx(x, by + 3, 0);
        }
      }
    }

    // Draw jagged lightning bolt splitting down over the mountain
    drawLightningBolt(seed) {
      let x = 96 + (hash(seed) - 0.5) * 14;
      let y = 26;
      const targetY = 92;
      let step = 0;
      while (y < targetY) {
        const segLen = 5 + Math.floor(hash(seed + step * 3.7) * 8);
        const dir = step % 2 === 0 ? -1 : 1;
        const slope = dir * (0.45 + hash(seed + step * 5.1) * 0.75);
        for (let k = 0; k < segLen && y < targetY; k++) {
          const ix = Math.round(x);
          const iy = Math.round(y);
          // Thick primary bolt (2-3px wide) in index 3 (renders as dark ink against inverted bright sky!)
          const thick = y < 58 ? 2 : 1;
          for (let ox = 0; ox < thick; ox++) {
            this.setIdx(ix + ox, iy, 3);
          }
          // Small side branch mid-way
          if (step === 2 && k === 3) {
            let bx = ix;
            let by = iy;
            for (let b = 0; b < 14; b++) {
              bx += 0.7;
              by += 1.0;
              this.setIdx(Math.round(bx), Math.round(by), 3);
            }
          }
          x += slope;
          y += 1;
        }
        step++;
      }
    }

    // Draw pixel glyph scaled 2x with +2,+2 drop shadow and vertical Bayer-dither clip fade
    // Matches the bold hero temperature numerals in the Glen Orrin video (~40px tall on 216px grid)
    drawClippedGlyph(glyph, x0, y0, clipTop, clipBot, scale = 2) {
      const gh = glyph.length;
      const gw = glyph[0].length;
      const fadeZone = 6;
      const shadowOff = scale;

      // Pass 1: dark (+scale, +scale) drop shadow
      for (let gy = 0; gy < gh; gy++) {
        const row = glyph[gy];
        for (let gx = 0; gx < gw; gx++) {
          if (row[gx] !== '#') continue;
          for (let syOff = 0; syOff < scale; syOff++) {
            const sy = Math.round(y0 + gy * scale + syOff) + shadowOff;
            if (sy < clipTop || sy > clipBot) continue;
            const edgeDist = Math.min(sy - clipTop, clipBot - sy);
            const fade = edgeDist < fadeZone ? (edgeDist + 0.5) / fadeZone : 1.0;
            for (let sxOff = 0; sxOff < scale; sxOff++) {
              const sx = Math.round(x0 + gx * scale + sxOff) + shadowOff;
              if (sx < 0 || sx >= W) continue;
              if (fade >= 1.0 || fade > BAYER_8X8[(sy & 7) * 8 + (sx & 7)]) {
                this.setIdx(sx, sy, 0);
              }
            }
          }
        }
      }

      // Pass 2: bright foreground pixels
      for (let gy = 0; gy < gh; gy++) {
        const row = glyph[gy];
        for (let gx = 0; gx < gw; gx++) {
          if (row[gx] !== '#') continue;
          for (let syOff = 0; syOff < scale; syOff++) {
            const sy = Math.round(y0 + gy * scale + syOff);
            if (sy < clipTop || sy > clipBot) continue;
            const edgeDist = Math.min(sy - clipTop, clipBot - sy);
            const fade = edgeDist < fadeZone ? (edgeDist + 0.5) / fadeZone : 1.0;
            for (let sxOff = 0; sxOff < scale; sxOff++) {
              const sx = Math.round(x0 + gx * scale + sxOff);
              if (sx < 0 || sx >= W) continue;
              if (fade >= 1.0 || fade > BAYER_8X8[(sy & 7) * 8 + (sx & 7)]) {
                this.setIdx(sx, sy, 3);
              }
            }
          }
        }
      }
    }

    // Draw top-right rolling pixel odometer temperature (e.g. "7°", "17°", "14°")
    drawTemperatureOdometer(displayTemp) {
      const clamped = Math.max(0, Math.min(99, displayTemp));
      const scale = 2;
      const slotH = 48;
      const baseY = 12;
      const clipTop = baseY - 4;
      const clipBot = baseY + 44;

      const degX = 186;
      const onesX = 156;
      const tensX = 126;

      // Degree symbol (16x16 at 2x scale, aligned at top-right)
      this.drawClippedGlyph(DEGREE_GLYPH, degX, baseY, clipTop, clipBot, scale);

      // Ones digit smooth continuous roll
      const onesFloat = clamped % 10;
      const onesLow = Math.floor(onesFloat);
      const onesHigh = (onesLow + 1) % 10;
      const onesFrac = onesFloat - onesLow;

      this.drawClippedGlyph(
        DIGITS[String(onesLow)],
        onesX,
        baseY - onesFrac * slotH,
        clipTop,
        clipBot,
        scale
      );
      if (onesFrac > 0.005) {
        this.drawClippedGlyph(
          DIGITS[String(onesHigh)],
          onesX,
          baseY + (1 - onesFrac) * slotH,
          clipTop,
          clipBot,
          scale
        );
      }

      // Tens digit rolls smoothly in/out when crossing 9 <-> 10 (or 19 <-> 20)
      const tensInt = Math.floor(clamped / 10);
      const tensProgress = onesFloat > 9.0 ? onesFloat - 9.0 : 0.0;

      if (tensInt > 0) {
        this.drawClippedGlyph(
          DIGITS[String(tensInt)],
          tensX,
          baseY - tensProgress * slotH,
          clipTop,
          clipBot,
          scale
        );
      }
      if (tensProgress > 0.005) {
        const nextTens = tensInt + 1;
        if (nextTens > 0 && nextTens <= 9) {
          this.drawClippedGlyph(
            DIGITS[String(nextTens)],
            tensX,
            baseY + (1 - tensProgress) * slotH,
            clipTop,
            clipBot,
            scale
          );
        }
      }
    }

    // Draw bottom 24-hour pixel bar chart + floating pixel weather thumb icon
    drawTimeline(hourFloat) {
      const selectedIdx = Math.max(0, Math.min(23, Math.round(hourFloat)));

      for (let i = 0; i < 24; i++) {
        const x0 = Math.round(BAR_START_X + i * BAR_STRIDE);
        const h = HOURS[i].barH;
        const isPast = i < selectedIdx;
        const isSelected = i === selectedIdx;

        if (isSelected) {
          // Subtle 1px baseline tick beneath the floating thumb
          for (let x = x0; x < x0 + BAR_WIDTH; x++) {
            this.setIdx(x, BAR_BASE_Y, 1);
          }
          continue;
        }

        const colorIdx = isPast ? 2 : 1;
        const isRainBar = HOURS[i].rainy;

        for (let y = BAR_BASE_Y - h + 1; y <= BAR_BASE_Y; y++) {
          for (let x = x0; x < x0 + BAR_WIDTH; x++) {
            if (isRainBar && ((x + y) & 1) === 1) continue;
            this.setIdx(x, y, colorIdx);
          }
        }
      }

      // Floating pixel thumb icon centered smoothly at continuous hourFloat
      const info = HOURS[selectedIdx];
      const icon = THUMB_ICONS[info.icon] || THUMB_ICONS.sun;
      const cx = Math.round(getBarCenterX(hourFloat));
      const xStart = cx - 7;
      const yStart = THUMB_CENTER_Y - 7;

      for (let gy = 0; gy < icon.length; gy++) {
        const row = icon[gy];
        for (let gx = 0; gx < row.length; gx++) {
          if (row[gx] === '#') {
            this.setIdx(xStart + gx, yStart + gy, 3);
          }
        }
      }
    }

    render(state) {
      const { hour, time, atm, displayTemp, lightningActive, lightningSeed } = state;

      // Active 4-color palette (inverted during lightning flash — exact match to frame 00:03.000!)
      const activePal = lightningActive
        ? [atm.palRgb[3], atm.palRgb[2], atm.palRgb[1], atm.palRgb[0]]
        : atm.palRgb;

      this.renderDropShadow(activePal[0]);

      const sun = evalPath(SUN_PATH, hour);
      const moon = evalPath(MOON_PATH, hour);
      const sunVisible = hour >= 5.6 && hour <= 20.6 && atm.rain < 0.7;
      const moonVisible = hour <= 6.2 || hour >= 19.3;

      // Determine primary light source for reflection pillar & mountain shading
      const useMoonLight = atm.night > 0.52;
      const lightX = useMoonLight ? moon.x : sun.x;
      const lightStrength = useMoonLight
        ? Math.min(1, atm.night * 1.15) * (1 - atm.cloud * 0.5)
        : Math.max(0, (1 - atm.night * 0.8) * (1 - atm.cloud * 0.82) * (1 - atm.rain));

      const sunOnLeft = lightX < 78;

      // -----------------------------------------------------------
      // PASS 1: Continuous tone buffer for Sky, Celestial Glow, Clouds, Mountain, Forest, Cabin
      // -----------------------------------------------------------
      // Clean solid upper sky band (exact integer 1.0 in day/sunset, 0.0 at night/storm)
      const skyTopTone = lerp(1.0, 0.0, Math.max(atm.night, atm.rain * 0.85));
      const skyHorizonTone = lerp(2.18, 1.25, atm.night * 0.85 + atm.rain * 0.35);

      for (let y = 0; y < Y_HORIZON; y++) {
        // Hold clean solid sky at the very top (y < 20), then smoothly Bayer-dither downward
        const vRaw = Math.max(0, (y - 18) / (Y_HORIZON - 18));
        const baseSky = lerp(skyTopTone, skyHorizonTone, Math.pow(vRaw, 1.45));
        const v = y / Y_HORIZON;
        const rowOff = y * W;

        for (let x = 0; x < W; x++) {
          let t = baseSky;

          // Sun halo glow
          if (sunVisible) {
            const dx = x - sun.x;
            const dy = y - sun.y;
            const d = Math.hypot(dx, dy);
            const haloR = 34 + atm.sunset * 14 + atm.mist * 12;
            if (d < haloR) {
              const g = Math.pow(1 - d / haloR, 1.75) * (1.25 - atm.cloud * 0.45);
              t += g;
            }
          }

          // Moon halo glow
          if (moonVisible && atm.night > 0.2) {
            const dx = x - moon.x;
            const dy = y - moon.y;
            const d = Math.hypot(dx, dy);
            const haloR = 28;
            if (d < haloR) {
              const g = Math.pow(1 - d / haloR, 1.9) * 0.85 * atm.night;
              t += g;
            }
          }

          // Sunset/dusk warm horizon glow near right-center
          if (atm.sunset > 0.05) {
            const horBoost = Math.pow(v, 2.2) * atm.sunset * 0.65;
            t += horBoost;
          }

          this.tone[rowOff + x] = Math.max(0, Math.min(3, t));
        }
      }

      // Draw Sun disc (crisp bright circle)
      if (sunVisible && atm.cloud < 0.86) {
        const sunR = 13.5 + atm.sunset * 1.5 + atm.mist * 1.5;
        const x0 = Math.max(0, Math.floor(sun.x - sunR - 1));
        const x1 = Math.min(W - 1, Math.ceil(sun.x + sunR + 1));
        const y0 = Math.max(0, Math.floor(sun.y - sunR - 1));
        const y1 = Math.min(Y_HORIZON - 1, Math.ceil(sun.y + sunR + 1));
        for (let y = y0; y <= y1; y++) {
          for (let x = x0; x <= x1; x++) {
            const d = Math.hypot(x - sun.x, y - sun.y);
            if (d <= sunR) {
              // Clouds partially veil the sun during clearing/clouding over
              const veil = atm.cloud > 0.6 ? (atm.cloud - 0.6) * 2.5 : 0;
              this.tone[y * W + x] = Math.max(this.tone[y * W + x], 3.0 - veil * 0.7);
            }
          }
        }
      }

      // Draw Moon disc with crisp dark craters (visible at dusk & night)
      if (moonVisible && atm.night > 0.25) {
        const moonR = 10.5;
        const x0 = Math.max(0, Math.floor(moon.x - moonR - 1));
        const x1 = Math.min(W - 1, Math.ceil(moon.x + moonR + 1));
        const y0 = Math.max(0, Math.floor(moon.y - moonR - 1));
        const y1 = Math.min(Y_HORIZON - 1, Math.ceil(moon.y + moonR + 1));
        // Iconic crater positions relative to moon center (matching 00:07.000)
        const craters = [
          { dx: -2.8, dy: -2.2, r: 3.1 },
          { dx: 3.4, dy: 1.4, r: 2.3 },
          { dx: -1.4, dy: 4.5, r: 1.8 },
          { dx: 1.5, dy: -5.0, r: 1.4 },
        ];
        for (let y = y0; y <= y1; y++) {
          for (let x = x0; x <= x1; x++) {
            const dx = x - moon.x;
            const dy = y - moon.y;
            if (dx * dx + dy * dy <= moonR * moonR) {
              let inCrater = false;
              for (const c of craters) {
                if ((dx - c.dx) * (dx - c.dx) + (dy - c.dy) * (dy - c.dy) <= c.r * c.r) {
                  inCrater = true;
                  break;
                }
              }
              this.tone[y * W + x] = inCrater ? 1.55 : 3.0;
            }
          }
        }
      }

      // Draw Drifting Clouds (billowing cumulus in fair weather -> brooding storm deck in rain)
      if (atm.cloud > 0.12) {
        const cloudAmt = atm.cloud;
        const isStorm = atm.rain > 0.35 || atm.cloud > 0.78;
        for (let cIdx = 0; cIdx < CLOUDS.length; cIdx++) {
          const cl = CLOUDS[cIdx];
          if (cl.stormOnly && cloudAmt < 0.52) continue;

          const cx = ((cl.x + time * cl.speed) % (W + 80)) - 40;
          const scale = cl.stormOnly
            ? lerp(0.5, 1.55, (cloudAmt - 0.5) / 0.5)
            : lerp(0.65, 1.45, cloudAmt);
          const rx = cl.rx * scale;
          const ry = cl.ry * scale;
          const yMin = Math.max(0, Math.floor(cl.y - ry * 1.4));
          const yMax = Math.min(Y_HORIZON - 10, Math.ceil(cl.y + ry));
          const xMin = Math.max(0, Math.floor(cx - rx * 1.3));
          const xMax = Math.min(W - 1, Math.ceil(cx + rx * 1.3));

          for (let y = yMin; y <= yMax; y++) {
            const ny = (y - cl.y) / ry;
            for (let x = xMin; x <= xMax; x++) {
              const nx = (x - cx) / rx;
              // Multi-lobe puffy cumulus shape
              const puff =
                noise2D(x * 0.085 + cIdx * 7.1, y * 0.11 + cIdx * 3.3) * 0.55 +
                Math.sin(nx * 3.1 + cIdx) * 0.14;
              const dist = nx * nx + ny * ny * 1.35 - puff;
              if (dist < 0.62) {
                const density = Math.min(1, (0.62 - dist) * 2.4) * Math.min(1, cloudAmt * 1.35);
                let cloudTone;
                if (isStorm) {
                  // Moody storm clouds: dark top/belly, silver edges
                  cloudTone = ny < 0.1 ? lerp(0.6, 1.35, (ny + 1) * 0.5) : lerp(1.5, 2.25, ny);
                } else {
                  // Sunlit fluffy clouds: bright cream top, softly shaded underside
                  cloudTone = ny < 0.25 ? 3.0 - Math.max(0, ny) * 0.6 : lerp(2.6, 1.85, ny);
                  if (atm.sunset > 0.3) cloudTone = Math.min(3.0, cloudTone + 0.15);
                  if (atm.night > 0.4) cloudTone = lerp(cloudTone, 1.25, atm.night);
                }
                const cur = this.tone[y * W + x];
                this.tone[y * W + x] = lerp(cur, cloudTone, density);
              }
            }
          }
        }
      }

      // Draw Distant Foothills behind shoreline
      for (let x = 0; x < W; x++) {
        const top = Math.round(farHillTop[x]);
        for (let y = top; y < Y_HORIZON; y++) {
          const depth = (y - top) / Math.max(1, Y_HORIZON - top);
          const hillTone = lerp(0.95, 1.35, depth) - atm.night * 0.28 + atm.mist * 0.4;
          this.tone[y * W + x] = Math.max(0.15, Math.min(2.3, hillTone));
        }
      }

      // Draw Iconic Glen Orrin Mountain Crag
      for (let x = 22; x <= 140; x++) {
        const top = Math.round(mtnTop[x]);
        if (top >= Y_HORIZON) continue;
        for (let y = top; y < Y_HORIZON; y++) {
          const alt = (Y_HORIZON - y) / (Y_HORIZON - 52); // 1 at summit, 0 at base
          // Central spine ridge shifts slightly left-to-right down the slope
          const spineX = 78 + (y - 52) * 0.12 + Math.sin(y * 0.22) * 2.8;
          const onLeftFace = x < spineX;
          const litFace = sunOnLeft ? onLeftFace : !onLeftFace;

          const cragTex = noise2D(x * 0.18, y * 0.16);
          let mTone;
          if (atm.night > 0.55) {
            // Majestic dark night mountain with subtle moonlit left rim
            mTone = litFace ? 0.95 + alt * 0.45 + cragTex * 0.3 : 0.42 + cragTex * 0.25;
            if (y - top <= 2 && litFace) mTone += 0.55;
          } else if (atm.rain > 0.45 || atm.cloud > 0.8) {
            // Hazy storm mountain
            mTone = litFace ? 1.35 + cragTex * 0.35 : 0.85 + cragTex * 0.3;
          } else {
            // Sunlit Scottish mountain with rocky facets and bright snow/sunlit peak highlights
            const baseLit = 1.85 + alt * 0.55 + (cragTex - 0.4) * 0.7;
            const baseShade = 1.05 + alt * 0.22 + (cragTex - 0.5) * 0.55;
            mTone = litFace ? baseLit : baseShade;
            // Bright snow/ridge streaks near the upper crag when sunny
            if (alt > 0.48 && litFace && (y - top < 5 || cragTex > 0.62)) {
              mTone = Math.min(3.0, mTone + 0.65);
            }
          }

          // Atmospheric mist softens the mountain base near the water
          const baseMist = Math.pow(1 - alt, 2.2) * (0.35 + atm.mist * 0.95);
          mTone = lerp(mTone, 2.15 - atm.night * 0.9, Math.min(0.85, baseMist));

          this.tone[y * W + x] = Math.max(0.1, Math.min(3.0, mTone));
        }
      }

      // Morning mist drifting bands over the lower mountain & shoreline
      if (atm.mist > 0.22) {
        for (let y = 76; y < Y_HORIZON; y++) {
          const band = Math.exp(-Math.pow((y - 95) / 10, 2));
          for (let x = 0; x < W; x++) {
            const n = noise2D(x * 0.045 - time * 0.08, y * 0.14);
            if (n > 0.44) {
              const boost = (n - 0.44) * 2.2 * band * atm.mist;
              this.tone[y * W + x] = Math.min(2.85, this.tone[y * W + x] + boost);
            }
          }
        }
      }

      // Draw Left Shoreline Spruces (delicate distant conifers matching reference)
      for (const tr of LEFT_TREES) {
        const treeTone = atm.night > 0.5 ? 0.25 : 0.72;
        this.drawPineTree(tr.x, Y_HORIZON, tr.h, tr.w, treeTone, null, sunOnLeft);
      }

      // Draw Right Highland Pine Forest (background layer first, then foreground silhouettes)
      for (const tr of RIGHT_PINES) {
        if (tr.layer === 1) {
          this.drawPineTree(tr.x, Y_HORIZON, tr.h, tr.w, 0.85, null, sunOnLeft);
        }
      }
      for (const tr of RIGHT_PINES) {
        if (tr.layer === 0) {
          this.drawPineTree(
            tr.x,
            Y_HORIZON,
            tr.h,
            tr.w,
            0.0,
            atm.sunset > 0.4 ? 1.5 : null,
            sunOnLeft
          );
        }
      }

      // Draw the Highland Cabin
      this.drawCabin(atm, time);

      // -----------------------------------------------------------
      // PASS 2: Lake Water Reflection (y = Y_HORIZON .. 158)
      // Mirrors the upper scene tone buffer with animated horizontal wave ripples
      // -----------------------------------------------------------
      for (let y = Y_HORIZON; y < 158; y++) {
        const dy = y - Y_HORIZON;
        const depth = dy / 50; // 0 at shore, 1 at foreground bank
        const srcY = Math.max(0, Math.min(Y_HORIZON - 1, Math.round(Y_HORIZON - 1 - dy * 1.12)));

        // Gentle horizontal ripple distortion increasing with distance from far shore
        const waveAmp = 0.65 + depth * 2.2 + atm.rain * 1.4;
        const rowShift = Math.round(
          Math.sin(dy * 0.55 - time * 2.6) * waveAmp +
            Math.cos(dy * 0.27 + time * 1.3) * (waveAmp * 0.45)
        );

        const rowOff = y * W;
        const srcOff = srcY * W;

        for (let x = 0; x < W; x++) {
          const sx = Math.max(0, Math.min(W - 1, x + rowShift));
          let t = this.tone[srcOff + sx];

          // Water slightly absorbs light & adds subtle dark horizontal scan-ripples
          t = t * (0.86 - atm.night * 0.14) + 0.08;
          const rippleWave = Math.sin(x * 0.22 + dy * 0.8 - time * 2.8);
          if (rippleWave > 0.72 && (y & 1) === 0) {
            t += 0.22;
          } else if (rippleWave < -0.76) {
            t -= 0.25;
          }

          // Shimmering Sun / Moon Reflection Pillar directly beneath lightX!
          if (lightStrength > 0.08) {
            const halfWidth = 4.2 + depth * (useMoonLight ? 16.5 : 19.0);
            const distFromCenter = Math.abs(x - lightX);
            if (distFromCenter < halfWidth) {
              const norm = 1 - distFromCenter / halfWidth;
              // Horizontal sparkling ribbons breaking into flickering bars
              const band1 = Math.sin(dy * 0.88 - time * 3.2 + Math.sin(x * 0.14) * 1.4);
              const band2 = Math.cos(dy * 1.45 + time * 2.1 + x * 0.09);
              const sparkle = (band1 * 0.6 + band2 * 0.4 + 1) * 0.5;
              const threshold = 0.22 + (1 - norm) * 0.62;
              if (sparkle > threshold) {
                const boost = (sparkle - threshold) * 3.8 * lightStrength;
                t = Math.max(t, Math.min(3.0, 1.55 + boost));
              }
            }
          }

          // Cabin lit window reflections twinkling directly under the cabin at night/sunset
          if (atm.cabinLit > 0.45 && x >= 139 && x <= 163 && dy < 16) {
            const winX =
              (x >= 140 && x <= 142) || (x >= 155 && x <= 157) || (x >= 160 && x <= 162);
            if (winX && Math.sin(dy * 1.3 - time * 3.5 + x) > -0.1) {
              t = Math.max(t, 2.3 + atm.cabinLit * 0.7);
            }
          }

          this.tone[rowOff + x] = Math.max(0, Math.min(3, t));
        }
      }

      // -----------------------------------------------------------
      // PASS 3: Quantize Continuous Tone Buffer -> 4-Color Palette Index via 8x8 Bayer Matrix
      // -----------------------------------------------------------
      for (let y = 0; y < 158; y++) {
        const rowOff = y * W;
        const bRow = (y & 7) * 8;
        for (let x = 0; x < W; x++) {
          const v = this.tone[rowOff + x];
          const lo = Math.floor(v);
          const frac = v - lo;
          const thr = BAYER_8X8[bRow + (x & 7)];
          this.idxBuf[rowOff + x] = frac > thr ? Math.min(3, lo + 1) : Math.min(3, lo);
        }
      }

      // -----------------------------------------------------------
      // PASS 4: Crisp Pixel-Art Overlays (Stars, Birds, Jetty, Rowboat, Rain, Ripples, Lightning)
      // -----------------------------------------------------------

      // Twinkling Stars (visible at twilight & night, behind mountain & heavy clouds)
      if (atm.night > 0.22 && atm.rain < 0.3) {
        const starAlpha = Math.min(1, (atm.night - 0.2) * 1.35) * (1 - atm.cloud * 0.7);
        for (const st of STARS) {
          if (st.y >= mtnTop[st.x] - 1) continue;
          // Don't draw stars inside the moon disc
          if (moonVisible && Math.hypot(st.x - moon.x, st.y - moon.y) < 12) continue;

          const twinkle = 0.5 + 0.5 * Math.sin(time * st.speed + st.phase);
          if (twinkle * starAlpha < 0.28) continue;

          if (st.isCross && twinkle * starAlpha > 0.58) {
            this.setIdx(st.x, st.y, 3);
            this.setIdx(st.x - 1, st.y, 2);
            this.setIdx(st.x + 1, st.y, 2);
            this.setIdx(st.x, st.y - 1, 2);
            this.setIdx(st.x, st.y + 1, 2);
          } else {
            this.setIdx(st.x, st.y, twinkle > 0.65 && st.bright > 0.45 ? 3 : 2);
          }
        }
      }

      // Gliding Silhouette Birds near mountain peak (morning mist & sunset)
      if (atm.birds > 0.25) {
        const birdCount = atm.birds > 0.7 ? 4 : 2;
        const baseX = atm.sunset > 0.4 ? 174 : 74;
        const baseY = atm.sunset > 0.4 ? 64 : 52;
        for (let b = 0; b < birdCount; b++) {
          const bx = Math.round(baseX + b * 11 - ((time * 3.8 + b * 7) % 28) + 14);
          const by = Math.round(baseY + Math.sin(b * 2.1 + time * 1.2) * 3.5 + (b % 2) * 3);
          const flap = Math.sin(time * 5.2 + b * 1.9) > 0 ? -1 : 1;
          this.setIdx(bx, by, 0);
          this.setIdx(bx - 1, by + flap, 0);
          this.setIdx(bx - 2, by + (flap < 0 ? 0 : 1), 0);
          this.setIdx(bx + 1, by + flap, 0);
          this.setIdx(bx + 2, by + (flap < 0 ? 0 : 1), 0);
        }
      }

      // Crisp Wooden Jetty & Bobbing Rowboat
      this.drawJetty();
      this.drawRowboat(time, atm);

      // Rain Streaks & Expanding Elliptical Lake Splash Ripples
      if (atm.rain > 0.05) {
        const activeDrops = Math.round(RAIN_DROPS.length * atm.rain);
        for (let i = 0; i < activeDrops; i++) {
          const d = RAIN_DROPS[i];
          const progress = (d.y + time * d.speed) % 162;
          const rx = ((d.x - progress * 0.32) % (W + 24) + (W + 24)) % (W + 24) - 12;
          const ry = progress - 6;
          for (let k = 0; k < d.len; k++) {
            const px = Math.round(rx - k * 0.32);
            const py = Math.round(ry + k);
            if (py >= 0 && py < 156 && px >= 0 && px < W) {
              this.setIdx(px, py, k < 2 ? 2 : 3);
            }
          }
        }

        // Expanding elliptical rain ripples + bounce droplets on the lake
        const activeSplashes = Math.round(SPLASHES.length * atm.rain);
        for (let i = 0; i < activeSplashes; i++) {
          const sp = SPLASHES[i];
          const age = ((time + sp.offset) % sp.period) / sp.period;
          const rx = 2.0 + age * sp.maxRx;
          const ry = Math.max(1.2, rx * 0.30);
          const ringColor = age < 0.6 ? 3 : 2;
          const steps = Math.max(24, Math.round(rx * 8));
          for (let s = 0; s < steps; s++) {
            const a = (s / steps) * Math.PI * 2;
            const px = Math.round(sp.x + Math.cos(a) * rx);
            const py = Math.round(sp.y + Math.sin(a) * ry);
            if (py >= Y_HORIZON + 1 && py < bankTop[Math.max(0, Math.min(W - 1, px))]) {
              if (age < 0.75 || (s & 1) === 0) {
                this.setIdx(px, py, ringColor);
              }
            }
          }
          // Tiny vertical splash bounce on fresh impact
          if (age < 0.22) {
            const bounceH = Math.round(Math.sin((age / 0.22) * Math.PI) * 4);
            for (let b = 0; b <= bounceH; b++) {
              this.setIdx(Math.round(sp.x), sp.y - b, 3);
            }
          }
        }
      }

      // Dramatic Jagged Lightning Bolt during flash
      if (lightningActive) {
        this.drawLightningBolt(lightningSeed);
      }

      // -----------------------------------------------------------
      // PASS 5: Foreground Dark Marsh Bank, Swaying Reeds, Cattails & Bottom Dock Panel
      // -----------------------------------------------------------
      for (let x = 0; x < W; x++) {
        const top = bankTop[x];
        for (let y = top; y < H; y++) {
          this.idxBuf[y * W + x] = 0;
        }
      }

      const windSpeed = 1.6 + atm.rain * 3.0;
      const windAmp = 1.1 + atm.rain * 2.2;

      // Swaying grass blades
      for (const r of REEDS) {
        const baseY = bankTop[Math.max(0, Math.min(W - 1, r.x))] + 2;
        const sway = Math.sin(time * windSpeed + r.phase) * windAmp;
        for (let s = 0; s <= r.h; s++) {
          const f = s / Math.max(1, r.h);
          const px = Math.round(r.x + (r.lean + sway) * f * f);
          const py = baseY - s;
          if (px >= 0 && px < W && py >= 0 && py < H) {
            this.idxBuf[py * W + px] = 0;
            if (f < 0.35 && px + 1 < W) this.idxBuf[py * W + px + 1] = 0;
          }
        }
      }

      // Iconic tall cattails on the left
      for (const ct of CATTAILS) {
        const baseY = bankTop[Math.max(0, Math.min(W - 1, ct.x))] + 2;
        const sway = Math.sin(time * windSpeed * 0.85 + ct.phase) * windAmp * 0.9;
        for (let s = 0; s <= ct.h; s++) {
          const f = s / ct.h;
          const px = Math.round(ct.x + (ct.lean + sway) * f * f);
          const py = baseY - s;
          if (px >= 0 && px < W && py >= 0 && py < H) {
            this.idxBuf[py * W + px] = 0;
            // Thick cylindrical cattail seed head near top (62%..86% of stalk)
            if (f >= 0.62 && f <= 0.86) {
              if (px - 1 >= 0) this.idxBuf[py * W + px - 1] = 0;
              if (px + 1 < W) this.idxBuf[py * W + px + 1] = 0;
            }
          }
        }
      }

      // -----------------------------------------------------------
      // PASS 6: Pixel HUD — Top-Right Odometer Digits & Bottom 24-Bar Timeline + Thumb
      // -----------------------------------------------------------
      this.drawTemperatureOdometer(displayTemp);
      this.drawTimeline(hour);

      // -----------------------------------------------------------
      // PASS 7: Flush 4-Color Indexed Framebuffer -> RGBA ImageData
      // -----------------------------------------------------------
      const out = this.pixels;
      for (let i = 0; i < W * H; i++) {
        const c = activePal[this.idxBuf[i]];
        const o = i * 4;
        out[o] = c[0];
        out[o + 1] = c[1];
        out[o + 2] = c[2];
        out[o + 3] = 255;
      }
      this.ctx.putImageData(this.imgData, 0, 0);
    }
  }

  return {
    W,
    H,
    BAR_START_X,
    BAR_STRIDE,
    BAR_WIDTH,
    getBarCenterX,
    SceneRenderer,
  };
})();
