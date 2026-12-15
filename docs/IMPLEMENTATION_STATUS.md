# Implementation Status

## Alpine expeditions · 2026-12-15

The active web flight uses NexusEngine commit `0c393ff8d936af59ee330355c860f218b459503b` for release 0.0.5. The package and runtime both identify themselves as 0.0.5. The near terrain uses the engine heightfield and tile and wind culling uses the engine frustum.

- Press **P** or **Flight log**. Select any three unvisited clouds to earn 1,500 extra points when you visit all three in any order. Click an unvisited choice again to remove it. Navigation stays independent. All 13 clouds continue to award combo points and momentum. The log records nine optional corridor discoveries. **R** clears all flight progress.
- Gold wind streaks show rising air above 1.7 m/s. Moving thermal cores have a descending ring. Holding **W** reduces sink, **A/D** draw the brake lines, **Shift** flares both sides, and **Space** collapses the wing. A deflated canopy loses pressure and steering authority. Reopening takes time.
- Rebuild the forty-cell canopy and seated pilot from the repository root with `blender -b -t 2 -P tools/author-alpine.py -- /tmp/alpine.blend` in Blender 4.3.2. This writes the editable scene and regenerates `src/parasail/alpine.json`. The Three.js adapter updates the fabric, pilot and all 16 lines in one simulation pose.
- Run `npm run build` after installing dependencies. The active fixtures include `tests/alpine.mjs`. The older timing measurements below do not cover this version.

## Previous flight build · 2026-12-13

The active browser game pins NexusEngine development branch `0.0.5` at `ad22fb4986b65656cdd8015c92677c3f66905d8c`. The package still reports 0.0.4. Build diagnostics and smoke tests compare the dependency and lock against the release identity. Older entries below describe prior builds.

- Open the flight log with **P** or **Flight log** to pause. Choose any unvisited cloud to highlight it in amber and point the compass at it. After a visit the compass resumes nearest-cloud guidance. Resume with P or the button. **R** starts a fresh flight.
- Five optional stamps track a three-cloud chain, a 10 m climb, a dive recovery, five seconds of low flight and 5 km travelled. They award no extra speed or points. All 13 original clouds, steering, flare, earned momentum and separate slingshot rewards remain available.
- The lift hint compares rising air in three directions. The vertical speed display warns when a straight-line projection comes within 30 m of terrain over the next three seconds. These are estimates. Actual steering and wind can change the trajectory.
- Physics uses a prepared heightfield on the visible near mesh with the higher of the original analytic floor and mesh height, plus the existing 19 m minimum clearance. Outside the mesh, the analytic surface continues. Distant tiles simplify beyond 5 km and return to full detail inside 4.5 km. Each keeps all 40 edge segments. The render pass uses NexusEngine box visibility, one terrain draw and batched rigging. Three.js is cached separately.

### Reproduce the checks

Run `npm ci --ignore-scripts --no-audit --no-fund`, `npm run build`, `npm run showcase:prove` and `node tools/browser-sky-racing.mjs` with Chromium installed. The browser smoke covers the active game. The native plan still selects the legacy balloon kernel. PCVR and Android XR remain environment-gated.

Run `node tools/profile-flight.mjs` against dist and pass another build directory as the first argument to measure a baseline. Set `FLIGHT_FRAMES` to a local directory to capture screenshots on a separate run. The benchmark forces a one-pixel GPU readback and controls simulation time. It measures a specific flight on software WebGL. It does not establish real-time GPU or headset performance.

The first trial regressed from 124 to 158.5 ms median despite fewer draws. Adding stitched distance detail and reducing index uploads brought the final medians to 67.25 and 70.85 ms. Baseline runs varied from 100.7 to 392 ms. Use submission counts for the reproducible comparison. Median draws fell from 24 to 19 and triangles from 115,694 to 55,812. The 481 m replay retained the same position, 535 points and one slingshot. End clearance fell by 2.63 m because the drawn triangle was higher than the analytic surface.

[Validation data](../.agent/evidence/2026-12-13-ridge-flight/validation.json) · [Flight view](../.agent/evidence/2026-12-13-ridge-flight/flight.jpg)

## Earlier release integration

The `release-integration/nexusengine-0.0.4-showcase-20260802` branch consumes
NexusEngine candidate commit `16aee598c06efcb7b511e4827ee3f7e23ce3549b`.

Implemented and locally proven:

```txt
exact Git-SHA NexusEngine dependency
Three.js 0.165.0 package dependency and lockfile
no CDN, import-map, local symlink, or private Engine source dependency
canonical Runtime, Spatial, World, Foundation, Feature, Weather, and Startup APIs
game-owned browser Startup presentation adapter
game-owned disk world surface extracted from frozen ProtoKit history
shared deterministic balloon-flight native kernel
target-specific Web and native Build entries
MCP inspect, plan, exact approval, apply, receipt, no-op, and restart loop
on-demand GameHost build diagnostics
manual-only Pages deployment workflow
desktop and mobile Chromium gameplay proof with a clean console
```

Still externally gated:

```txt
Engine candidate push to its remote default branch
clean install from that remote exact SHA
Android XR package job on Linux
PCVR package job on Windows
consumer pin propagation after the final Engine SHA stops moving
hardware execution on Android XR and Windows OpenXR devices
```

The native package claim is intentionally limited to the portable flight kernel
and OpenXR host. The full Three.js Web presentation is not claimed to execute
natively in `0.0.4`.

## 2026-11-06 Implementation Cycle Reconciliation

At that point main was locked to the NexusEngine commit 8a60167fc945109408851c586a9355b1147438d5, matching the dependency already resolved by the 2026-10-23 CI run. The earlier 16aee598 candidate referenced above is historical.

GitHub Pages deployment requires manual workflow dispatch. Every main push still triggers the independent Validate Main workflow (clean install, tests, showcase proof, production build) without publication.

A deterministic Meadow Lift mission authority and unit fixtures now establish the source/progress/phase/restart/timeout contract. World-space objective contacts, presentation, and Journey integration are NOT implemented by this step. Do not claim completion of TOA-006.

The parchment map now redraws on open/resize/explicit revision changes rather than owning a recurring RAF while paused. Journey's Three.js background RAF remains present. Browser performance claims are withheld until measured.

Browser flight behavior, mobile inputs, native XR, and the 10-minute expedition are still unverified and require build-pinned gameplay evidence.

## Meadow Lift world integration

Meadow Lift now instantiates in-world thermal and wind-gate markers and a destination landing ring, reports progress through an unobtrusive HUD, and wires proximity events into the deterministic reducer. The timer is 600 seconds and R reloads the flight. Source contract and headless world-contact tests cover success, timeout and restart. Real browser usability and sustained performance have not yet been verified.

## 2026-12-13 Engine candidate

The earlier build pinned NexusEngine `2f262169adb5c061041c829d9134a2802a7c33d9` from the 0.0.5 development branch. The package version remains 0.0.4. The previous immutable pin was `8a60167fc945109408851c586a9355b1147438d5`.

Local verification used the packed Engine tree. The 20 game checks and Vite production build passed. The showcase verified repeated application, restored receipts and execution after MCP disconnection for the legacy flight kernel. The active Three.js parasail scene loaded twice in Chromium with software WebGL, started flight and moved under steering input without page errors. Hardware performance and complete Engine Physics and Render adoption remain open.
