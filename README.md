# Glen Orrin — Pixel Weather

A zero-dependency vanilla HTML / CSS / Canvas implementation of the interactive 4-ink Bayer-dithered pixel-art weather widget for **Glen Orrin** (inspired by [`chatcn/pixel-weather`](https://chatcn.dev/docs/components/pixel-weather) by Aadi Chowdhury).

**Live Demo:** [https://noctyn.github.io/glen-orrin-weather/](https://noctyn.github.io/glen-orrin-weather/)

## Features

- **4-Ink Ordered 8×8 Bayer Dithering (`276 × 284`)**: Hand-picked Oklab-derived 4-ink sets never cross-fade colors directly — instead, each new palette rolls outward as a radial dithered front from the sun or moon across both the card and the surrounding ground.
- **Integer-Pre-Upscaled Crisp Pixel Blitter**: Scales cells up by an exact integer factor before fitting to device pixels, preventing uneven stripe aliasing across all DPI levels.
- **Living Highland Landscape**:
  - Multi-layer terrain (`FAR` twin peaks with snow cap & rock ribs, `MID` forested spire ridge, `NEAR` foreground shore) with sun/moon directional normal shading
  - Detailed `43 × 28` cottage with shingled roof, multi-pane windows, round gable window, glowing lamps at dusk/storm/night, and wind-bent chimney smoke
  - Drooping-tier pines, wooden jetty, animated rowing boat, Milky Way starfield, drifting billowing clouds, 3-layer storm cloud deck with rain shafts, gliding birds, expanding elliptical rain ripples, and double-flash lightning with thunder shockwaves along the timeline bars
- **Spring Physics & Interactive Timeline**:
  - Drag or fling anywhere on the card with `240 Hz` damped spring physics, or use mouse wheel / keyboard arrow keys (`ArrowLeft`/`Right`, `PageUp`/`PageDown`, `Home`/`End`)
  - Proximity-swelling & ducking 24-hour bar strip with morphing pixel thumb (sun, raindrop, crescent moon, snowflake)
  - Soft-corner `5 × 10` skeleton pixel odometer digits with feathered Bayer roll transitions
  - Built-in **Play day tour** replay and **Pause motion** control (with full `prefers-reduced-motion` support)

## Run Locally

Open `index.html` directly in any modern browser — no build step or dependencies required.

## Credits

Original design and component architecture by [chatcn.dev — Pixel Weather](https://chatcn.dev/docs/components/pixel-weather).
