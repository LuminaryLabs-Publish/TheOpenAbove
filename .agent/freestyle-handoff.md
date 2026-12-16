# The Open Above • Freestyle flight

Web candidate for LuminaryLabs-Publish/TheOpenAbove main, based on c28203d4049797540575ceeab97c5dfee53a161d. Game code, tests and README before handoff metadata form Git tree c3be96500bbab38647b63c433a0816a77c4e8d26. Engine dependency remains 02ed3cbebb6bb628fa1bb62fc629f40e71af419e.

## Play

Use Settings → Town run for the festival route in Alpine. Steer between the paired trees, pass through the square, deploy early with C and flare with Shift. Settings → Sky drop provides room to practice loops and long dives. Hold F and S or W for a loop, add Space for a flip, and roll with Q/E. Release Q/E while holding F for an attitude hold. Always use the flight controls for tricks. Looking around alone does not count. Records use open-above.freestyle.v1 on the current origin.

## Ownership

- M01–M03 use traverse.js at 120 Hz for velocity and contacts, freestyle/attitude.js for pilot rotation and freestyle/run.js for recognition, rewards and chain expiry. The cap rises with earned multiplier. The pilot still needs gravity or air movement to gain energy.
- M04 uses scoreboard.js and the existing pause, retry and menu paths. Safe landing also offers walking and relaunch.
- M05–M08 use forest.js, habitat.js and districts.js for placements and physical dimensions. Grove meshes, town batches, spectator poses and the pooled Web Audio mix consume world state. Distant cover uses sparse proxies and terrain shading. Crowd sound uses synthesized voices and applause.
- M09 joins these systems in parasail-app.js and freestyle.js. The 20 district names and original starting modes remain. There are no engine, workflow or YAML changes.

## M10 • Reproduction and local evidence

Use Node 24 and the locked dependencies. Run npm run build and inspect the four tier totals, then npm run showcase:prove. Run node tools/browser-sky-racing.mjs with Chromium available. For a preview server at port 4173 use node tools/browser-flight-upgrade.mjs and node tools/browser-freestyle.mjs. Both accept an absolute offline file URL instead.

1. All 34 suites passed, with zero warnings, errors or blockers in the tier report. tests/freestyle.mjs exercised all 12 moves, interrupted input, repeatable replay, score reconciliation, decay, crash, personal records and a maximum measured 609 m/s rolling descent. The control-only summit replay scored 30,035 with a dive, loop, five tree threads, a town pass, ×3 and safe landing. Its peak speed was 132.81 m/s. The maximum speed test uses a separate high-altitude start.
2. Verified ten tree recipes, six town styles, crowd gain, swept impacts at town trees, buildings, structures and sampled cables. Inspected the WebGL approach. The festival overflowed its original 40 roof slots. Capacity now derives from the number of lots, with per-region finite transforms and instance bounds assertions.
3. Production WebGL smoke passed launch, dive, recovery, canopy, camera, menu, mobile layout and restart. Offline Chromium passed mouse and touch steering, orbit, both starts in all 20 regions, town threading, town flyby, results, record reload, consecutive loops and pause. Engine Web proof passed repeated application, restart and MCP disconnection. Native targets were outside this Web pass.

Offline HTML SHA-256 is 66498cab5c4d40a6a6757298c1ce96d7338b6643bfc3af9f99121eafb467c5d5. Browser storage for local files can vary by browser.

## Limits

These checks cover sampled paths. They cannot guarantee every contact angle, terrain seed, sound mix or client device. Hardware GPU, physical touch device, headset and listening tests remain unverified. Verify the main deployment separately against index.html and all four emitted JavaScript assets. The live test must exercise the town and sky drop as well as the original summit route.

## Frame timings

Chromium SwiftShader, 480 × 300 Alpine air start, fresh page per preset, 20 warmup frames followed by 20 samples with synchronous readPixels. Times in milliseconds. Lower is better.

| Preset | Baseline median | Candidate median | Baseline p95 | Candidate p95 |
| --- | ---: | ---: | ---: | ---: |
| Performance | 119.9 | 107.9 | 138.9 | 204.4 |
| Balanced | 156.3 | 138.9 | 386.5 | 225.0 |
| High | 153.2 | 143.2 | 179.2 | 205.5 |

On this slow software renderer adaptive scale fell to 0.50 versus 0.62 previously. All medians improved at that lower internal resolution. Performance and High had slower tail frames. This short run cannot establish performance parity on hardware. Prioritize profiling cell transitions on target GPUs.
