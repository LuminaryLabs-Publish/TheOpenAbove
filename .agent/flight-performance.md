# Flight rendering, mouse capture and launch stride

Baseline 0bf3643c1ff0e7e50d0a068ec203735f021ea3e6. The engine pin, preset resolutions, adaptive thresholds, view distance, shadow settings, terrain density and cloud sampling counts are unchanged.

## Rendering

Terrain samples at exact 8 m grid coordinates use a bounded, coordinate-tagged cache. Transition edges share sorted samples. Forest cells retire in small batches. A bounded prediction queue warms up to two incoming forest chunks per frame without adding or removing visible geometry. Streamers still simulate their full paths while invisible additive strips and fully faded cloud lobes skip raster work. Particle and ribbon buffer uploads cover only active elements. The HUD reuses a number formatter.

## Reproduce the paired comparison

Serve the baseline and candidate production builds separately. Pass their preview URLs in that order to node tools/benchmark-flight.mjs with Chromium available. The benchmark drives both pages at 100 ms per frame, alternates the first page each frame and forces a GPU readback. It disables adaptive resolution and checks the drawing buffer, elapsed time and PNG hashes. Use FLIGHT_SAMPLES=120 for a fresh pair of pages per preset, ten warmup frames and 120 measured frames per build. Set FLIGHT_PRESET to .75, 1 or 1.6 to run a single preset. This is a sandbox Chromium SwiftShader stress test, not a device frame-rate estimate.

| Preset | Buffer | Median ms before → after | p95 ms before → after |
| --- | --- | --- | --- |
| Performance | 360 × 225 | 143.9 → 137.8 | 230.1 → 186.0 |
| Balanced | 480 × 300 | 223.6 → 208.6 | 599.0 → 547.6 |
| High | 600 × 375 | 267.4 → 264.3 | 347.4 → 329.0 |

All nine Alpine image comparisons matched. End-frame draw calls fell from 144 to 143 and triangles from 58,088 to 54,132. Browser heap readings varied from 21.7 to 44.7 MB across both builds. Separate unpaired timings fluctuated markedly with host load, so only interleaved results appear here. None of these samples proves parity across all routes or GPUs.

## Controls and movement

Desktop Play, Resume and flight starts request pointer lock during a user gesture. Escape or browser release pauses the simulation and releases input. Settings can disable capture. Touch and narrow layouts retain on-screen controls. If the browser declines a lock, clicking the flight view retries it.

The stride uses bounded cadence, alternating knee flexion, torso lean and shoulder counter-motion. Boot placement uses the posed shin meshes. The run changes animation phase only and preserves launch timing and flight forces.

## Local validation

The tier report passed 35 suites with no warning, error or blocker. The Web build and engine proof passed. The stride suite checked cadence at four update rates, 182 grounded samples with sole contact and 74 with both feet clear. Eight frames of the launch were reviewed. Browser checks passed desktop pointer lock, Escape, resume, browser unlock, relative steering, right-drag look, capture opt-out, mobile controls, all 40 regional starts, canopy recovery, town threading, score persistence and consecutive loops. Reproduce with tools/browser-sky-racing.mjs and the mouse-lock, freestyle and flight-upgrade browser scripts against a preview.

High was sensitive to run order and host load. Reversing the URLs gave 395.3 → 393.1 ms at the median and 752.0 → 657.6 ms at p95. All three High images matched again. This is insufficient evidence of a consistent High frame-time improvement. The submitted geometry reduction is repeatable across all presets. Check hardware GPU frame pacing before drawing conclusions about device performance.

The validated pre-handoff source tree is 71e56d777ce768ba4a99efea84b7283cd6f1ec1a. The production entry is index-DDaoMpWS.js with parasail-app-CWLh0rmk.js. Check the deployed HTML and all four emitted scripts against the local output, then test desktop capture, Escape, launch, steering, canopy, town and sky drop.
