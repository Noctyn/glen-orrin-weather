/* Glen Orrin — Interactive Scrubber, Odometer Dynamics, Lightning & Tour Controller */

window.addEventListener('DOMContentLoaded', () => {
  const { sampleAtmosphere, getHourInfo, formatHourLabel, lerp } = window.WeatherData;
  const { W, getBarCenterX, SceneRenderer } = window.WeatherRenderer;

  const sceneCanvas = document.getElementById('scene-canvas');
  const shadowCanvas = document.getElementById('shadow-canvas');
  const conditionEl = document.getElementById('hud-condition');
  const timeBadgeEl = document.getElementById('hud-time-badge');
  const sliderEl = document.getElementById('hour-slider');
  const tourBtn = document.getElementById('tour-btn');
  const motionBtn = document.getElementById('motion-btn');
  const rootStyle = document.documentElement.style;

  const renderer = new SceneRenderer(sceneCanvas, shadowCanvas);

  // Align static axis labels precisely to the pixel bar positions
  document.querySelectorAll('.hud-axis-label').forEach(label => {
    const h = parseFloat(label.dataset.hour);
    const pct = (getBarCenterX(h) / W) * 100;
    label.style.left = `${pct}%`;
  });

  // Reduced motion preference
  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reducedMotion = motionQuery.matches;
  motionQuery.addEventListener('change', e => {
    reducedMotion = e.matches;
  });

  // Interactive state
  let targetHour = 7.0;
  let displayHour = 7.0;
  let displayTemp = getHourInfo(7).temp;
  let animTime = 0;
  let motionPaused = false;
  let isPointerDragging = false;

  // Lightning state (WCAG 2.3.1 compliant: single brief pulse, >= 4.5s cooldown)
  let lightningTimer = 0;
  let lightningCooldown = 1.6;
  let lightningSeed = 1;

  // Guided tour choreography matching the reference video (0s -> 9.4s)
  const TOUR_KEYFRAMES = [
    { t: 0.0,  hour: 7.0 },
    { t: 0.45, hour: 7.0 },
    { t: 1.55, hour: 12.0 },
    { t: 2.15, hour: 12.0 },
    { t: 2.75, hour: 15.0 },
    { t: 4.35, hour: 15.0 },
    { t: 5.15, hour: 19.0 },
    { t: 6.10, hour: 19.0 },
    { t: 6.80, hour: 22.0 },
    { t: 7.80, hour: 22.0 },
    { t: 8.65, hour: 7.0 },
    { t: 9.20, hour: 7.0 },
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
        const span = b.t - a.t || 1;
        const u = (t - a.t) / span;
        const smooth = u * u * (3 - 2 * u);
        return lerp(a.hour, b.hour, smooth);
      }
    }
    return 7.0;
  }

  function stopTour() {
    if (!tourActive) return;
    tourActive = false;
    tourBtn.textContent = 'Play day tour';
  }

  function startTour() {
    tourActive = true;
    tourElapsed = 0;
    tourLightningFired = false;
    targetHour = 7.0;
    displayHour = 7.0;
    displayTemp = getHourInfo(7).temp;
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
      lightningTimer = 0;
    }
  });

  // Native slider interaction (pointer, touch, keyboard)
  function syncSliderAria(hourFloat) {
    const info = getHourInfo(hourFloat);
    const label = formatHourLabel(hourFloat);
    sliderEl.setAttribute(
      'aria-valuetext',
      `${label}, ${info.condition}, ${info.temp} degrees`
    );
  }

  sliderEl.addEventListener('pointerdown', () => {
    isPointerDragging = true;
    stopTour();
  });

  window.addEventListener('pointerup', () => {
    if (!isPointerDragging) return;
    isPointerDragging = false;
    // Gently snap to nearest whole hour when user lets go
    targetHour = Math.round(targetHour);
    sliderEl.value = String(targetHour);
    syncSliderAria(targetHour);
  });

  sliderEl.addEventListener('input', () => {
    stopTour();
    targetHour = parseFloat(sliderEl.value);
    syncSliderAria(targetHour);
  });

  sliderEl.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault();
      stopTour();
      targetHour = Math.max(0, Math.round(targetHour) - 1);
      sliderEl.value = String(targetHour);
      syncSliderAria(targetHour);
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault();
      stopTour();
      targetHour = Math.min(23, Math.round(targetHour) + 1);
      sliderEl.value = String(targetHour);
      syncSliderAria(targetHour);
    }
  });

  // Allow clicking the sky during Heavy Rain to trigger a single lightning strike (respecting reduced motion & cooldown)
  let lastManualFlash = 0;
  sceneCanvas.addEventListener('click', () => {
    const atmNow = sampleAtmosphere(displayHour);
    const nowMs = performance.now();
    if (!reducedMotion && !motionPaused && atmNow.rain > 0.7 && nowMs - lastManualFlash > 1500) {
      lastManualFlash = nowMs;
      lightningTimer = 0.16;
      lightningSeed = (lightningSeed * 37 + 17) % 997;
    }
  });

  // Allow mouse wheel scrubbing over the card for effortless exploration
  document.querySelector('.weather-card').addEventListener(
    'wheel',
    e => {
      e.preventDefault();
      stopTour();
      const delta = Math.sign(e.deltaY || e.deltaX);
      targetHour = Math.max(0, Math.min(23, Math.round(targetHour) + delta));
      sliderEl.value = String(targetHour);
      syncSliderAria(targetHour);
    },
    { passive: false }
  );

  // Sync CSS theme variables and crisp DOM HUD text
  let lastConditionText = '';
  let lastTimeLabel = '';

  function updateHud(hourFloat, atm, lightningActive) {
    const info = getHourInfo(hourFloat);
    const label = formatHourLabel(hourFloat);

    if (info.condition !== lastConditionText) {
      conditionEl.textContent = info.condition;
      lastConditionText = info.condition;
    }
    if (label !== lastTimeLabel) {
      timeBadgeEl.textContent = label;
      lastTimeLabel = label;
    }

    // Center floating hour label above the pixel thumb icon
    const badgePct = (getBarCenterX(hourFloat) / W) * 100;
    timeBadgeEl.style.left = `${badgePct}%`;

    // Palette-synced CSS variables (invert cleanly during lightning flash!)
    const pal = lightningActive
      ? [atm.palHex[3], atm.palHex[2], atm.palHex[1], atm.palHex[0]]
      : atm.palHex;

    rootStyle.setProperty('--outer-bg', lightningActive ? '#0e222e' : atm.outerHex);
    rootStyle.setProperty('--card-dark', atm.palHex[0]);
    rootStyle.setProperty('--card-mid-dark', pal[1]);
    rootStyle.setProperty('--card-mid-light', pal[2]);
    rootStyle.setProperty('--card-light', atm.palHex[3]);
    rootStyle.setProperty('--hud-primary', pal[3]);
    rootStyle.setProperty('--hud-secondary', pal[3]);
    rootStyle.setProperty('--hud-axis', pal[2]);

    // Ensure outer buttons remain high-contrast on dark night or lightning backdrop
    const isDarkOuter = lightningActive || atm.night > 0.65;
    document.body.classList.toggle('is-night-backdrop', isDarkOuter);
  }

  // Main animation loop
  let prevTimestamp = performance.now();

  function tick(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - prevTimestamp) / 1000));
    prevTimestamp = now;

    if (!motionPaused) {
      animTime += reducedMotion ? dt * 0.25 : dt;
    }

    if (tourActive) {
      tourElapsed += dt;
      if (tourElapsed >= TOUR_DURATION) {
        tourElapsed = TOUR_DURATION;
        targetHour = 7.0;
        displayHour = 7.0;
        stopTour();
      } else {
        targetHour = evalTourHour(tourElapsed);
        // Trigger the signature lightning strike at 3 pm (t ≈ 3.0s) unless reduced motion
        if (!reducedMotion && !tourLightningFired && tourElapsed >= 3.0) {
          tourLightningFired = true;
          lightningTimer = 0.14;
          lightningSeed = Math.floor(now) % 997;
        }
      }
      sliderEl.value = String(targetHour.toFixed(2));
      syncSliderAria(targetHour);
    }

    // Smooth hour interpolation (snappier while directly dragging)
    const hourEase = isPointerDragging || tourActive ? 18 : 11;
    if (reducedMotion) {
      displayHour = targetHour;
    } else {
      displayHour += (targetHour - displayHour) * (1 - Math.exp(-hourEase * dt));
      if (Math.abs(targetHour - displayHour) < 0.002) displayHour = targetHour;
    }

    // Smooth odometer digit rolling toward current hour's temperature
    const targetTemp = getHourInfo(displayHour).temp;
    if (reducedMotion) {
      displayTemp = targetTemp;
    } else {
      const diff = targetTemp - displayTemp;
      if (Math.abs(diff) < 0.008) {
        displayTemp = targetTemp;
      } else {
        // Controlled rolling speed so intermediate digits visibly spin like an odometer
        const maxStep = Math.max(5.5, Math.abs(diff) * 7.5) * dt;
        displayTemp += Math.sign(diff) * Math.min(Math.abs(diff), maxStep);
      }
    }

    const atm = sampleAtmosphere(displayHour);

    // Ambient lightning during heavy rain (strictly <= 1 brief flash every 4.5-7s)
    if (!motionPaused && !reducedMotion && atm.rain > 0.72 && !tourActive) {
      if (lightningTimer > 0) {
        lightningTimer = Math.max(0, lightningTimer - dt);
      } else {
        lightningCooldown -= dt;
        if (lightningCooldown <= 0) {
          lightningTimer = 0.14;
          lightningSeed = (lightningSeed * 37 + 13) % 997;
          lightningCooldown = 4.6 + Math.random() * 2.8;
        }
      }
    } else if (lightningTimer > 0) {
      lightningTimer = Math.max(0, lightningTimer - dt);
    }

    const lightningActive = lightningTimer > 0 && !reducedMotion;

    updateHud(displayHour, atm, lightningActive);
    renderer.render({
      hour: displayHour,
      time: animTime,
      atm,
      displayTemp,
      lightningActive,
      lightningSeed,
    });

    requestAnimationFrame(tick);
  }

  // Expose helper for programmatic inspection/testing
  window.__glenOrrin = {
    setHour(h, snap = true) {
      stopTour();
      targetHour = Math.max(0, Math.min(23, h));
      if (snap) {
        displayHour = targetHour;
        displayTemp = getHourInfo(targetHour).temp;
      }
      sliderEl.value = String(targetHour);
      syncSliderAria(targetHour);
    },
    triggerLightning() {
      lightningTimer = 0.25;
      lightningSeed = 42;
    },
  };

  syncSliderAria(targetHour);
  requestAnimationFrame(tick);
});
