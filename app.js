/* Glen Orrin — 240Hz Spring Physics, Radial Ink-Front Blitter, Storm Lightning & Day Tour
 * Vanilla JS adaptation inspired by chatcn.dev/docs/components/pixel-weather
 */

window.addEventListener('DOMContentLoaded', () => {
  const {
    clamp,
    lerp,
    screen,
    K,
    CW,
    CH,
    GLEN_ORRIN_HOURS,
    createDay,
    paletteAt,
    nightAt,
    hourLabel,
    conditionLabel,
  } = window.WeatherData;

  const {
    TICK0,
    PITCH,
    BAR,
    hourToCell,
    pack,
    createScene,
    createPrint,
    drawTemperature,
    drawStrip,
    lightAt,
  } = window.WeatherRenderer;

  const stageEl = document.getElementById('stage');
  const cardEl = document.getElementById('weather-card');
  const canvasEl = document.getElementById('scene-canvas');
  const groundEl = document.getElementById('ground-canvas');
  const stripEl = document.getElementById('strip-zone');
  const sliderEl = document.getElementById('hour-slider');
  const conditionEl = document.getElementById('hud-condition');
  const timeBadgeEl = document.getElementById('hud-time-badge');
  const tourBtn = document.getElementById('tour-btn');
  const motionBtn = document.getElementById('motion-btn');
  const rootStyle = document.documentElement.style;

  const css = c => (c ? `rgb(${c[0]} ${c[1]} ${c[2]})` : '');

  // Damped spring integration step
  function spring(x, v, to, dt, k, c) {
    const speed = v + (-k * (x - to) - c * v) * dt;
    return [x + speed * dt, speed];
  }

  // Build Glen Orrin day forecast (sunrise 6:00, sunset 20:02)
  const day = createDay(GLEN_ORRIN_HOURS, { sunrise: '6:00', sunset: '20:02', unit: 'C' });
  const scene = createScene();
  const print = createPrint(canvasEl);
  const floor = createPrint(groundEl);

  // Align static bottom axis labels exactly to cell positions
  document.querySelectorAll('.hud-axis-label').forEach(el => {
    const h = Number(el.dataset.hour);
    const cellX = h === 0 ? TICK0 : hourToCell(h);
    el.style.left = `${(cellX / CW) * 100}%`;
  });

  // Reduced motion preference
  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reducedMotion = motionQuery.matches;
  motionQuery.addEventListener('change', e => {
    reducedMotion = e.matches;
  });

  // Motion & interaction state (opens at 7 am Morning mist, 7°)
  const motion = {
    h: 7,
    v: 0,
    target: 7,
    mode: 'rest', // 'rest' | 'drag' | 'fling'
    press: 0,
    temp: Math.round(day.temp(7)),
    tempV: 0,
    trail: [],
  };

  let motionPaused = false;
  let pausedSeconds = 0;

  // Guided tour choreography matching the reference video (0s -> 9.2s)
  const TOUR_KEYFRAMES = [
    { t: 0.0, hour: 7.0 },
    { t: 0.45, hour: 7.0 },
    { t: 1.55, hour: 12.0 },
    { t: 2.15, hour: 12.0 },
    { t: 2.75, hour: 15.0 },
    { t: 4.35, hour: 15.0 },
    { t: 5.15, hour: 19.0 },
    { t: 6.1, hour: 19.0 },
    { t: 6.8, hour: 22.0 },
    { t: 7.8, hour: 22.0 },
    { t: 8.65, hour: 7.0 },
    { t: 9.2, hour: 7.0 },
  ];
  const TOUR_DURATION = 9.2;
  let tourActive = false;
  let tourElapsed = 0;
  let tourLightningFired = false;

  function evalTourHour(t) {
    for (let i = 0; i < TOUR_KEYFRAMES.length - 1; i++) {
      const a = TOUR_KEYFRAMES[i];
      const b = TOUR_KEYFRAMES[i + 1];
      if (t >= a.t && t <= b.t) {
        const u = (t - a.t) / (b.t - a.t || 1);
        const smoothU = u * u * (3 - 2 * u);
        return lerp(a.hour, b.hour, smoothU);
      }
    }
    return 7.0;
  }

  function stopTour() {
    if (!tourActive) return;
    tourActive = false;
    tourBtn.textContent = 'Play day tour';
  }

  function travel(to, mode) {
    motion.target = mode === 'fling' ? clamp(Math.round(to), 0, day.last) : to;
    motion.mode = mode;
  }

  // Cell-aligned measurement for full-viewport ground + light-cast shadow canvas
  const box = { cell: 0, left: 0, top: 0, right: 0, bottom: 0 };
  let drawn = '';
  let grounded = '';
  let inked = '';
  let said = '';
  let frontAt = '';
  const front = new Uint8Array(CW * CH);

  function measure() {
    const cell = cardEl.clientWidth / CW;
    box.cell = cell;
    if (!cell) return;
    const stageRect = stageEl.getBoundingClientRect();
    const cardRect = cardEl.getBoundingClientRect();
    const cardLeft = cardRect.left - stageRect.left;
    const cardTop = cardRect.top - stageRect.top;
    const cells = px => Math.max(0, Math.ceil(px / cell)) + 1;

    box.left = cells(cardLeft);
    box.right = cells(stageRect.width - cardLeft - cardRect.width);
    box.top = cells(cardTop);
    box.bottom = cells(stageRect.height - cardTop - cardRect.height);

    const st = groundEl.style;
    st.left = `${cardLeft - box.left * cell}px`;
    st.top = `${cardTop - box.top * cell}px`;
    st.width = `${(box.left + CW + box.right) * cell}px`;
    st.height = `${(box.top + CH + box.bottom) * cell}px`;
  }

  // Timing & lightning state
  const start = performance.now();
  let last = start;
  let owed = 0;
  let calm = start;
  let struck = Number.NEGATIVE_INFINITY;
  let lastManualFlash = 0;

  function startTour() {
    tourActive = true;
    tourElapsed = 0;
    tourLightningFired = false;
    motion.h = 7;
    motion.target = 7;
    motion.v = 0;
    motion.mode = 'rest';
    motion.temp = Math.round(day.temp(7));
    motion.tempV = 0;
    if (motionPaused) {
      motionPaused = false;
      motionBtn.textContent = 'Pause motion';
    }
    tourBtn.textContent = 'Stop tour';
  }

  tourBtn.addEventListener('click', () => {
    if (tourActive) stopTour();
    else startTour();
  });

  motionBtn.addEventListener('click', () => {
    motionPaused = !motionPaused;
    motionBtn.textContent = motionPaused ? 'Resume motion' : 'Pause motion';
    if (motionPaused) {
      stopTour();
      struck = Number.NEGATIVE_INFINITY;
    }
  });

  // Pointer drag & fling anywhere on the card (touch on landscape respects vertical page scroll)
  let touchState = null;
  let holderId = null;
  let downPos = null;
  let movedDistance = 0;

  function hourUnder(e) {
    const r = cardEl.getBoundingClientRect();
    if (!r.width) return motion.h;
    const h = (((e.clientX - r.left) / r.width) * CW - TICK0 - BAR / 2) / PITCH;
    // Soft rubber-band stretch past either end (1/4 resistance)
    return h < 0 ? h * 0.25 : h > day.last ? day.last + (h - day.last) * 0.25 : h;
  }

  function grab(e) {
    touchState = null;
    holderId = e.pointerId;
    motion.trail = [];
    stopTour();
    try {
      cardEl.setPointerCapture(e.pointerId);
    } catch {
      // Synthetic pointers cannot be captured
    }
    travel(hourUnder(e), 'drag');
  }

  function release() {
    touchState = null;
    holderId = null;
    if (motion.mode !== 'drag') return;
    const a = motion.trail[0];
    const b = motion.trail[motion.trail.length - 1];
    const moving = a && b && performance.now() - b[0] < 70 && b[0] - a[0] > 8;
    const speed = moving ? ((b[1] - a[1]) / (b[0] - a[0])) * 1000 : 0;
    const thrown = Math.abs(speed) > 2;
    if (thrown) motion.v = clamp(speed, -70, 70);
    travel(thrown ? motion.h + speed * 0.32 : motion.target, 'fling');
  }

  cardEl.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    if (motion.mode === 'drag') release();
    downPos = { x: e.clientX, y: e.clientY };
    movedDistance = 0;

    if (e.isTrusted) {
      stripEl.dataset.by = 'hand';
      sliderEl.focus({ preventScroll: true });
    }

    const onStrip = stripEl.contains(e.target);
    if (e.pointerType === 'touch' && !onStrip) {
      touchState = { id: e.pointerId, x: e.clientX, y: e.clientY };
    } else {
      grab(e);
    }
  });

  cardEl.addEventListener('pointermove', e => {
    if (downPos) {
      movedDistance = Math.max(movedDistance, Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y));
    }
    if (touchState) {
      if (e.pointerId !== touchState.id) return;
      const dx = Math.abs(e.clientX - touchState.x);
      if (dx > 8 && dx > Math.abs(e.clientY - touchState.y)) grab(e);
      return;
    }
    if (motion.mode !== 'drag' || e.pointerId !== holderId) return;
    const now = performance.now();
    const h = hourUnder(e);
    motion.trail.push([now, h]);
    while (motion.trail.length > 2 && now - motion.trail[0][0] > 90) motion.trail.shift();
    travel(h, 'drag');
  });

  function onPointerEnd(e) {
    // Tapping the sky during heavy storm triggers a lightning strike
    const wasTap = downPos && movedDistance < 6 && !stripEl.contains(e.target);
    if (e.pointerId === (touchState ? touchState.id : holderId)) release();
    downPos = null;

    if (wasTap && !reducedMotion && !motionPaused) {
      const levels = day.levels(clamp(motion.h, 0, 23.999));
      const nowMs = performance.now();
      if (levels.bolt >= 0.5 && levels.rain > 0.5 && nowMs - lastManualFlash > 1500) {
        lastManualFlash = nowMs;
        struck = nowMs;
      }
    }
  }

  cardEl.addEventListener('pointerup', onPointerEnd);
  cardEl.addEventListener('pointercancel', onPointerEnd);
  cardEl.addEventListener('lostpointercapture', onPointerEnd);

  // Native range slider input & keyboard controls
  sliderEl.addEventListener('blur', () => {
    delete stripEl.dataset.by;
  });

  sliderEl.addEventListener('input', () => {
    // Ignore native range drag events while our custom card pointer drag is active
    if (motion.mode === 'drag') return;
    stopTour();
    travel(parseFloat(sliderEl.value), 'fling');
  });

  sliderEl.addEventListener('keydown', e => {
    delete stripEl.dataset.by;
    const stepMap = {
      ArrowRight: 1,
      ArrowUp: 1,
      ArrowLeft: -1,
      ArrowDown: -1,
      PageUp: 3,
      PageDown: -3,
      Home: -24,
      End: 24,
    };
    const delta = stepMap[e.key];
    if (!delta) return;
    e.preventDefault();
    stopTour();
    travel(motion.target + delta, 'fling');
  });

  // Mouse wheel scrubbing across the card
  cardEl.addEventListener(
    'wheel',
    e => {
      e.preventDefault();
      stopTour();
      const delta = Math.sign(e.deltaY || e.deltaX);
      travel(motion.target + delta, 'fling');
    },
    { passive: false }
  );

  // Main render & physics loop
  function tick(now) {
    const dtFrame = Math.min(0.06, Math.max(0, (now - last) / 1000));
    owed += dtFrame;
    last = now;

    if (!motionPaused && !reducedMotion) {
      pausedSeconds += dtFrame;
    }

    if (tourActive) {
      tourElapsed += dtFrame;
      if (tourElapsed >= TOUR_DURATION) {
        tourElapsed = TOUR_DURATION;
        motion.h = 7;
        motion.target = 7;
        motion.v = 0;
        motion.mode = 'rest';
        stopTour();
      } else {
        travel(evalTourHour(tourElapsed), 'drag');
        if (!reducedMotion && !tourLightningFired && tourElapsed >= 3.0) {
          tourLightningFired = true;
          struck = now;
        }
      }
    }

    const held = motion.mode === 'drag' && !tourActive;
    const warm = () => Math.round(day.temp(clamp(motion.h, 0, day.last)));

    if (reducedMotion) {
      owed = 0;
      motion.h = clamp(motion.target, 0, day.last);
      motion.v = 0;
      if (!held) motion.mode = 'rest';
      motion.press = 0;
      motion.temp = warm();
      motion.tempV = 0;
    }

    const DT = 1 / 240;
    for (; owed >= DT; owed -= DT) {
      if (motion.mode === 'drag') {
        [motion.h, motion.v] = spring(motion.h, motion.v, motion.target, DT, 620, 46);
      } else if (motion.mode === 'fling') {
        [motion.h, motion.v] = spring(motion.h, motion.v, motion.target, DT, 27, 8.1);
        if (Math.abs(motion.h - motion.target) < 0.006 && Math.abs(motion.v) < 0.05) {
          motion.h = motion.target;
          motion.v = 0;
          motion.mode = 'rest';
        }
      }
      motion.press += ((held ? 1 : 0) - motion.press) * Math.min(1, DT * 18);
      const to = warm();
      [motion.temp, motion.tempV] = spring(motion.temp, motion.tempV, to, DT, 210, 24);
      if (Math.abs(motion.tempV) < 0.01 && Math.abs(motion.temp - to) < 0.003) motion.temp = to;
    }
    if (motion.press < 0.001) motion.press = 0;

    if (box.cell) {
      const h = clamp(motion.h, 0, 23.999);
      const levels = day.levels(h);

      // Storm lightning triggers automatically when held still in a storm (>= 4.6s cooldown)
      if (
        reducedMotion ||
        motionPaused ||
        tourActive ||
        levels.bolt < 0.8 ||
        levels.rain <= 0.5 ||
        Math.abs(motion.v) > 1.5
      ) {
        calm = now;
      } else if (now - calm > 380 && now - struck > 4600) {
        struck = now;
      }

      const since = now - struck;
      const invert = !reducedMotion && (since < 85 || (since >= 150 && since < 270));
      const flash =
        reducedMotion || since > 1500
          ? 0
          : since < 270
            ? 0.9
            : Math.max(0, 0.9 * Math.exp((270 - since) / 190) - 0.02);

      // Stepped print clock: 12 FPS for world, 24 FPS for rain
      const seconds = reducedMotion ? 0 : pausedSeconds;
      const t = Math.floor(seconds * 12 + 0.001) / 12;
      const rainT = levels.rain > 0.02 ? Math.floor(seconds * 24 + 0.001) / 24 : 0;
      const dpr = Math.min(4, window.devicePixelRatio || 1);
      const scale = box.cell * dpr;
      const shake = Math.min(since, 1100);

      const sign = `${h}|${t}|${rainT}|${flash}|${invert}|${shake}|${motion.temp}|${motion.press}|${scale}`;
      if (sign !== drawn) {
        drawn = sign;
        const P = paletteAt(day, h);
        const { idx } = scene;
        scene.render(day, P, { h, t, rainT, flash, bolt: !reducedMotion && since < 400 });
        drawTemperature(idx, motion.temp);
        drawStrip(idx, day, h, { press: motion.press, since: shake });

        // Radial dithered ink-front expanding outward from the current sun/moon position
        const light = lightAt(day.solar(h));
        const lx = light.x * K;
        const ly = light.y * K;
        const reach = P.wave * 1.4;
        const arrived = (x, y) =>
          reach - Math.hypot(x - lx, (y - ly) * 1.1) / (170 * K) > screen(x >> 1, y >> 1) * 0.4;

        const whole = P.wave <= 0 ? P.a : P.wave >= 1 ? P.b : null;
        const a = P.a.map(v => pack(v));
        const b = P.b.map(v => pack(v));
        const px = print.size(CW, CH);
        const plain = whole === P.a ? a : b;

        const line = `${P.wave}|${lx}|${ly}`;
        if (!whole && line !== frontAt) {
          frontAt = line;
          for (let y = 0; y < CH; y++) {
            for (let x = 0; x < CW; x++) front[y * CW + x] = arrived(x, y) ? 1 : 0;
          }
        }
        for (let i = 0; i < CW * CH; i++) {
          const k = idx[i];
          const set = whole ? plain : front[i] ? b : a;
          px[i] = set[invert ? 3 - k : k];
        }
        print.show(scale);

        // Full-ground backdrop + light-cast stippled card shadow on the exact same pixel grid
        const night = nightAt(day.solar(h));
        const shade = lerp(0.98, 0.8, night) * (1 - levels.storm * 0.3);
        const mark = `${a[4]}|${b[4]}|${P.wave}|${lx}|${ly}|${invert}|${shade}|${scale}|${box.left}|${box.top}|${box.right}|${box.bottom}`;
        if (mark !== grounded) {
          grounded = mark;
          const W = box.left + CW + box.right;
          const H = box.top + CH + box.bottom;
          const gp = floor.size(W, H);
          const mx = box.left + CW / 2 + clamp((62 - light.x) / 50, -1, 1) * 4 * K;
          const my = box.top + CH / 2 + (4 + clamp((light.y - 19) / 43, 0, 1) * 2) * K;
          const ga = [a[invert ? 0 : 4], a[invert ? 1 : 5]];
          const gb = [b[invert ? 0 : 4], b[invert ? 1 : 5]];

          for (let y = 0; y < H; y++) {
            for (let x = 0; x < W; x++) {
              const qx = Math.abs(x + 0.5 - mx) - CW / 2 + 9 * K;
              const qy = Math.abs(y + 0.5 - my) - CH / 2 + 9 * K;
              let dark = 0;
              if (qx < 14 * K && qy < 14 * K) {
                const far =
                  Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) +
                  Math.min(Math.max(qx, qy), 0) -
                  9 * K;
                if (clamp((4.5 * K - far) / (10 * K), 0, 1) * shade > screen(x, y)) dark = 1;
              }
              const set = whole
                ? whole === P.a
                  ? ga
                  : gb
                : arrived(x - box.left, y - box.top)
                  ? gb
                  : ga;
              gp[y * W + x] = set[dark];
            }
          }
          floor.show(scale);
        }

        // Sync HUD text inks, sky halo & outer button contrast
        const tint = `${P.mix}|${invert}`;
        if (tint !== inked) {
          inked = tint;
          for (let k = 0; k < 4; k++) {
            rootStyle.setProperty(`--pixel-ink-${k}`, css(P.mix[invert ? 3 - k : k]));
          }
          const sky = P.tone[0] < 0.5 ? 0 : 1;
          rootStyle.setProperty('--pixel-sky', css(P.mix[invert ? 3 - sky : sky]));
          rootStyle.setProperty('--ctrl-dark', css(P.mix[0]));
          rootStyle.setProperty('--ctrl-light', css(P.mix[3]));
          if (P.wave < 0.02 || P.wave > 0.98) {
            const gRgb = (P.wave > 0.5 ? P.b : P.a)[invert ? 0 : 4];
            rootStyle.setProperty('--pixel-ground', css(gRgb));
          }
          document.body.classList.toggle('is-night-backdrop', invert || night > 0.58);
        }
      }

      // Sync accessible DOM labels & floating thumb badge
      const wholeHour = clamp(Math.round(h), 0, day.last);
      const hoursText = hourLabel(h, 12);
      const skyText = conditionLabel(day, h, 12);
      const tempText = `${Math.round(day.temp(wholeHour))} degrees Celsius`;
      const spoken = `${hoursText}, ${tempText}, ${skyText}`;
      if (spoken !== said) {
        said = spoken;
        timeBadgeEl.textContent = hoursText;
        conditionEl.textContent = skyText;
        sliderEl.value = String(wholeHour);
        sliderEl.setAttribute('aria-valuetext', spoken);
      }

      const wide = CW * box.cell;
      const edge = wide * 0.095;
      timeBadgeEl.style.transform = `translateX(${clamp(hourToCell(h) * box.cell, edge, wide - edge)}px)`;
    }

    requestAnimationFrame(tick);
  }

  // ResizeObserver keeps cell grid & ground canvas locked cleanly to viewport/card changes
  const ro = new ResizeObserver(() => {
    measure();
    drawn = grounded = '';
  });
  ro.observe(cardEl);
  ro.observe(stageEl);

  measure();
  requestAnimationFrame(tick);

  // Programmatic debug helper
  window.__glenOrrin = {
    setHour(h, snap = true) {
      stopTour();
      const clamped = clamp(h, 0, day.last);
      motion.target = clamped;
      if (snap) {
        motion.h = clamped;
        motion.v = 0;
        motion.mode = 'rest';
        motion.temp = Math.round(day.temp(clamped));
        motion.tempV = 0;
      } else {
        motion.mode = 'fling';
      }
    },
    triggerLightning() {
      struck = performance.now();
    },
  };
});
