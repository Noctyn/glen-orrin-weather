# Glen Orrin — Pixel Weather

An interactive 4-color Bayer-dithered pixel-art weather widget depicting a 24-hour Scottish Highland landscape at **Glen Orrin**. Built with zero external dependencies using vanilla HTML, CSS, and HTML5 Canvas.

**Live Demo:** [https://noctyn.github.io/glen-orrin-weather/](https://noctyn.github.io/glen-orrin-weather/)

## Features

- **4-Color Ordered Bayer Dithering (`216 × 216`)**: Real-time 8×8 Bayer threshold dithering with smooth RGB palette transitions across dawn mist, morning teal, noon cerulean, overcast slate, storm rain, amber sunset, twilight dusk, and starry night.
- **Living Landscape**:
  - Sculpted Highland crag with sun/moon-aware shading
  - Shoreline cabin that shifts from sunlit whitewashed walls by day to warm glowing windows with drifting chimney smoke by night
  - Animated loch water reflections, rippling sun/moonlight pillar, wooden jetty, bobbing rowboat, and swaying foreground marsh reeds & cattails
  - Weather effects including morning mist, drifting cumulus/storm clouds, gliding birds, diagonal rain streaks, expanding elliptical water ripples, and palette-inverting lightning flashes
- **Interactive 24-Hour Timeline & Odometer Digits**:
  - Drag, scroll, or use keyboard arrow keys on the 24-hour bar chart to scrub smoothly across all hours
  - Pixel-art odometer temperature numerals with vertical Bayer-dithered roll transitions
  - Built-in **Play day tour** replay and **Pause motion** control (respecting `prefers-reduced-motion`)
  - Click the sky during heavy rain (`3 pm` / `4 pm`) to trigger a lightning strike

## Run Locally

Open `index.html` directly in any modern browser — no build step or dependencies required.

## Files

- `index.html` — Markup, HUD overlays, and accessible range scrubber
- `styles.css` — Card layout, palette CSS variables, and focus/control styling
- `data.js` — 24-hour weather schedule, 4-color palettes, Bayer matrix, and pixel glyphs
- `renderer.js` — Procedural landscape, water reflection, weather, and Bayer dithering engine
- `app.js` — Scrubber easing, odometer physics, lightning controller, and guided day tour
