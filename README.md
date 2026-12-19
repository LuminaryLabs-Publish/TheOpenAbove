# The Open Above

[Fly from the summit](https://luminarylabs-publish.github.io/TheOpenAbove/) · [Production spine](docs/PRODUCTION_SPINE.md)

Select Play to sprint off the summit, dive and settle into a glide. When the prompt appears, move the mouse, drag on the open view or use WASD to take over. Press W to dive or hold Space for a tighter tuck. Release the tuck and pull up with S. Your speed pays for the climb. Freestyle scoring starts when control passes to you. The score and speed cap share an earned multiplier from ×1 to ×3. Land to bank the run and save local personal bests. After a crash, results still show how you scored without overwriting your bests.

Hold F with S for an inside loop or W for an outside loop above 46 m/s. Hold Space as well for tucked flips. Q and E roll, A and D curve the path. Release the roll while holding F to hold a knife edge or inverted line. Complete another move within eight seconds to maintain the chain. Speed requires a dive. Repeated tricks give diminishing returns.

Open Practice to choose a region and enter Air start, Paraglider, Bridge approach, Town run, or Sky drop. Fly through the town square and deploy C early for landing, or use the sky drop to practice long high-speed chains. Touch controls include Freestyle and both rolls.

| Input | Ground | Air |
|---|---|---|
| W / S | Run / reverse | Dive / pull up |
| A / D | Turn | Bank |
| Shift | Sprint | Flare |
| Space | Jump | Tuck or collapse canopy |
| C | — | Deploy or cut canopy |
| Mouse | Drag to look | Aim toward your intended line |
| Right drag | Look | Look freely without steering |
| V | Change camera | Change camera |
| Escape / R | Pause / reset | Pause / reset |

Touch controls change between ground and flight. Open How to fly for the controls or Options for sensitivity, inverted pitch, mute, and reduced motion. Use World map to select another launch ledge. Select Suit colors from pause to customize the pilot.

On touch, drag Look to orbit and tap View to switch camera. Play, flight starts, and Resume request mouse lock on desktop. Escape releases the mouse and pauses. If lock is unavailable, drag to steer. Advanced tuning, equipment, weather and platform budgets live in `src/parasail/gameplay-config.json`, not in the player menu. Automatic resolution changes only the WebGL drawing buffer; the interface remains at display resolution.

The active solver is in `src/parasail/traverse.js`. The intent adapter only supplies turn and pitch commands. Flight runs at 120 Hz. The camera, canopy rig and atmospheric renderer read that state without steering the body.

Air buffeting stays on the pilot. Reduce motion suppresses the brief crash shake, speed zoom, camera roll and weather particles.

## Runtime

The web game starts in src/parasail/parasail-app.js. traverse.js integrates air-relative motion at 120 Hz. wilderness.js samples the terrain through NexusEngine 0.0.5 prepared heightfields and feeds the same relief into the wind model. landscape.js streams terrain at different resolutions. Twenty regional profiles blend on a repeating geographic gradient. The habitat module supplies the same placement descriptors to the scenery renderer and swept flight contact checks. Contact uses simplified volumes for foliage, stone, buildings, Signal House, pylons and cable spans. Terrain contact returns the player to their feet. Skim the water at a shallow angle or move through the water after splashing down. The flight model is tuned for play.

The older mission, racing and balloon modules are retained in source for historical tests. They are not release entry points. The Build domain manifest selects the current flight game for both web targets and includes only its source and license files. Android XR and PCVR are not declared release targets: the retired balloon diagnostic was never the full game, and the 0.0.5 Rust lowering path does not convert the browser renderer or UI.

## Build and validate

```bash
npm ci --ignore-scripts --no-audit --no-fund
npm run check
npm run build
npx playwright install --with-deps chromium
node tools/browser-sky-racing.mjs
```

The Chromium smoke test covers the summit menu, automatic launch, guided handoff, diving, unpowered pullout, deploying, collapsing, recovering and cutting the canopy, camera changes, pause, reset and narrow-screen controls. The summit simulation tests also exercise landing, water contact and reset.

For additional browser coverage, run `npx vite preview --port 4173` and then `node tools/browser-flight-upgrade.mjs` from a second terminal. This checks independent free-look, pointer and touch aiming and both air starts in every region.

## Deployment

The existing `.github/workflows/deploy-pages.yml` builds and publishes main. The separate Validate Main workflow handles verification; its showcase command now checks the two current web targets, not the balloon diagnostic.
