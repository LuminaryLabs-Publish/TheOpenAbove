# The Open Above: production spine

**Current product:** launch, read the air and terrain, fly a line, land, and choose another ledge without leaving the world. The shipping entry is the GitHub Pages root. Do not treat the legacy balloon or mail experiments, exploratory game pitches, or old audit plans as current gameplay.

## Baseline reviewed: 8054469

- Play starts at the summit. The live runtime has 120 Hz flight, a deliberate pullout burst, a speed curve capped at 120° horizontal in the desktop chase view, wingtip wake, backpack smoke, and steering that distinguishes bank from pullout.
- The HUD tracks freestyle chains and local personal bests. Suit colors, the suspended side camera, chute-shaped controls, and the simplified pause/atlas interface are wired.
- Terrain streams around the player from deterministic coordinates rather than loading a finite map. Twenty region profiles and repeatable launch ledges are in source. Higher-resolution terrain, six tree LODs, and adaptive shadows shipped in 8054469.
- A working implementation is not a hardware benchmark. The prior Pages build and browser check passed; real desktop/mobile GPU performance remains unmeasured. This pass does not qualify a new NexusEngine release or upload a new store ZIP.

## Gaps and priorities

| Pass | Player-facing outcome or production decision | State |
|---|---|---|
| 1 | Reconcile shipped features, undo stale documentation promises, and establish one current navigation point. | Implemented |
| 2 | Put the shipped practice launch modes in reach without adding tuning knobs to Options. | Implemented |
| 3 | Make Retry repeat the exact kind of flight the player picked. | Implemented |
| 4 | Keep atlas zoom centered on the point under the pointer and make navigation preserve context. | Implemented |
| 5 | Improve atlas relief readability at distance and at zoom-in without unbounded work. | Implemented |
| 6 | Return focus to the actual atlas opener and keep keyboard navigation in the active panel. | Implemented |
| 7 | Persist the existing four player preferences without restoring removed toggles. | Implemented |
| 8 | Improve wing-tip trails and backpack smoke readability without a second effect system. | Implemented |
| 9 | Stop stable distant lighting and terrain from paying the same shadow cost as a fast low pass. | Implemented (GPU timing not measured) |
| 10 | Show the point sources after flight and bank records only on landings. Keep existing records. | Implemented |

Use source and deploy receipts to establish what is implemented or live. Leave test source and workflow files unchanged for this production cycle; existing automated deployment gates remain in force. No new tests are requested. Do not relabel unmeasured performance or future terrain/biome ideas as complete.


## Still open after pass 10

- Capture real GPU frame times across Alpine, Evergreen and Fjord flybys, including shadows and far tree transitions. The bounded shadow cadence is implemented. Time-free callers retain the stable projection until geometry or light changes; an FPS gain is not claimed.
- Broader authored route and biome variety and further photoreal art remain ongoing creative work. The 20 regions are not 20 distinct hand-built environments.
- No Nimble Fox package or listing was refreshed. The current delivery path is the existing Pages root. The game still uses its exact existing engine pin; no separate engine release was qualified.

## Candidate: meter-scale ridge-to-town reference route
- Baseline: main at b0b1d93682403f9c281da58fdc06d9cbbfd4b7c8. Candidate only; do not infer Pages or Nimble Fox delivery.
- Local scenery scope: existing plateau cell 1:0. Same world seed, layout cell centers and 20 region profiles. Shared terrain adds unequal ridge shoulders, with no shoulder contribution at the bridge or in the outer access corridors. Retain shared seam sampling. Scale town lots to the reference, leave an open central approach, seat footprints on sampled foundations, and set the entry-level bridge deck and rail dimensions in their shared descriptors. Keep deep support spans and the current approach topology. Grove masks and growth stages still supply the same descriptors to rendering and collision.
- Flight scope: one meter-scale pilot template, reshaped padding and membrane, adjusted chase framing, and faster manual acceleration on land and in committed descents. The descent gain comes from less drag while already aimed downward; leave gravity, speed caps, assisted launch, scoring, FOV limits and the pullout impulse unchanged.
- This pass does not enlarge the entire world, rebuild the pilot skeleton, redesign bridge traversal, or add a global forest LOD transition. Next: review this route in-game before extending across regions. User requested code double-check only: no browser playthrough, formal test suite or workflow edits.

### Alpine visual passes 02–03 (sandbox)
- P02: Cut the reference bridge threshold to the actual deck height on each approach without adding terrain to the flight gap. Replace floating town street strips with ground-sampled ribbons, connect side streets to the access tracks, and mark the bridge entrances. Existing bridge gameplay collision policy is unchanged.
- P03: Shape taller mature crowns and smaller regrowth in the reference valley. Retain real tallest representative trees in mid/far sampling, extend the local medium detail range, vary crown shapes by recipe, and hold the outer forest range and scatter cap. The same descriptors continue to serve rendering and collision.
- Source-only review plus fixed-camera frames from the game renderer. No full playthrough, release, workflow changes, or performance qualification.

### Alpine visual pass 04 (sandbox)
Added distance-readable rock-toned road texture and pale verge breakup, and separate darker channel water with shallow bands and river riffles. Both use the existing route ribbon meshes, with fixed world-anchored procedural detail and no extra draws. No simulation, collider, UI, or deployment changes.

## NexusEngine 0.0.5 release cleanup (sandbox)
- Start from main `a9fdd8c3` and preserve the installed 0.0.5 pin `d5ca7f190cd3216e25c0af065a1de5e1dcbbb440`. The current entry is `src/main.js`; retain the full wingsuit/canopy game, all 20 region recipes, controls, and saves.
- The Build domain includes only active flight sources and licenses, and both release targets select `src/main.js`. Retire the balloon Android XR and PCVR entries and their proof assertions. Keep old source and tests available for history, outside release scope. No adapter, runtime, workflow, or deployment changes.
- The existing Build domain proved both web plans, first apply, idempotent reapply and restart receipt recovery. The Pages-format Vite build also succeeded; the active flight bundle SHA-256 is unchanged from live. No browser playthrough or headset verification. Do not treat this as an Android APK conversion: native remains unqualified until the existing builder supports the real game.
