# The Open Above — Ride the Wind

Launch in a **wingsuit** above Glass River or choose **Paraglider** for the higher thermal route. Both starts share the same pilot, wind sampler, cloud chain and flight log. Skim the hillside, ignite the twin jets, then open the canopy over the valley.

Playable site: https://luminarylabs-publish.github.io/TheOpenAbove/

## Active runtime

- `src/main.js` dynamically imports `src/parasail/parasail-app.js` with an explicit startup-error fallback.
- `src/parasail/parasail-flight-sim.js` defines wind sampling, ridge uplift, terrain, sink rate, brake-line steering, and flight corridor contracts.
- `src/parasail/wingsuit.js` integrates air-relative velocity, bank, pitch, drag, gravity, thrust and clean-pass rewards on the shared 120 Hz simulation grid.
- `src/parasail/parasail-app.js` owns the canopy and harnessed pilot, suspension lines, mountain mesh, distant silhouettes, angled wind streaks, camera and controls.

The earlier balloon experiment and sky racer remain in the repository for preservation; neither is on the current first-frame path. NexusEngine stays pinned for the legacy domain and portable build proof.

## Controls

| Input | Wingsuit | Canopy |
| --- | --- | --- |
| A / D or ← / → | Bank left or right | Pull a brake line |
| W / S or ↑ / ↓ | Trade speed for height or dive | Adjust pitch |
| Space | Tuck into freefall | Fold the canopy |
| Shift | Flare to slow down | Pull both brakes |
| J | Fire the jetpack | Cut the canopy before firing |
| C | Deploy the canopy in 1.65 seconds | Cut back to the suit |

Press P for the map, journal, controls and settings. R clears the run and restarts with the selected launch. Touch buttons support steering and thrust together. Reduce motion disables camera roll, dynamic field of view and wake trails.

## First low pass

Hold the initial line to descend toward the village. Fly 5–35 m above the surface at a horizontal speed of at least 35 m/s (126 km/h). Each clean metre earns points and extra fuel. A total of 160 m charges a 1.5-second overdrive burst on the next jet ignition. Hold J and pull up with W to climb. A full tank lasts four seconds. Release J after depletion and recharge to at least 20% to restart.

The HUD shows total ground speed and clearance above the terrain, water or protected objects. The guard allows 4 m in the suit and increases to 19 m as the canopy fills. Assisted motion earns no proximity points. The suit has a 190 m/s airspeed limit. These are gameplay rules, not a physical flight rating.

## Visual approach

- Approximately 17.8 km by 27 km primary procedural landscape.
- Mountain-scale variation, valleys, steep ridges and rocky higher elevations.
- Three additional far-horizon silhouette layers.
- 47 km camera far plane and substantially reduced atmospheric fog.
- 300 animated, wind-aligned instances with upward-sloping strokes near ridge lift.
- Fabric-colored ram-air canopy, visible pilot and rigging.

This is a procedural Web 3D prototype; physical realism, consistent high-end performance and exact hardware behavior still require further testing.

## Build and validate

```bash
npm ci --ignore-scripts --no-audit --no-fund
npm run check
npm run build
npx playwright install --with-deps chromium
node tools/browser-sky-racing.mjs
```

The Chromium smoke test flies the production preview through a low pass, overdrive, freefall, deployment and cutaway, then exercises canopy recovery, cloud scoring, navigation, touch steering and reset.

## Deployment

The existing `.github/workflows/deploy-pages.yml` automatically validates and publishes main. Do not introduce another Pages workflow. The separate Validate Main workflow uses the same browser gate.

## Cloud combos and retained speed

Cloud pockets, rather than a fixed gate course, are the primary gameplay interaction.
Enter a distinct cloud with the canopy open or after a controlled dive to register a
**cloud skim**, **lift rider**, or **dive recovery**. Each distinct pocket extends the
combo, increases score, and adds to the persistent velocity bank.

The velocity bank does not decay with elapsed time, when crossing another cloud, or
when steering. The reserve raises the airspeed target. Actual velocity responds to gravity, wind, drag, steering and braking.
Holding Space to collapse the canopy primarily changes vertical descent and does
not erase the velocity bank. Starting a new run explicitly resets the bank.

The active service boundary is `src/domains/parasailing/cloud-combo/`:
renderer-neutral zone descriptors, event attribution, and a monotonic momentum Kit.
`src/visual/cloud-combo/` owns the visible Three.js cloud clusters. The old
path rings remain in preserved source but are not part of the active gameplay loop.

## TOA-014 — Dive-to-lift slingshot (reworked)

This is a deliberate maneuver, not an automatic bonus from releasing Space. Hold
**Space** long enough to collapse the canopy and build actual downward speed and
fall distance; release Space and hold **W** to pull back into **rising wind**.
A successful recovery now converts measured dive energy and local updraft into a
variable retained forward-speed bonus and a brief, visible upward climb. There is
no reward in still/downward wind, for a shallow dive, or without W pull-back.
Repeated frames of one recovery cannot award multiple bonuses. The original
fixed +8 m/s reward was superseded after player feedback; cloud combo scoring
and all equipment-upgrade proposals are unchanged.
