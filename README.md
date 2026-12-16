# The Open Above

[Fly from the summit](https://luminarylabs-publish.github.io/TheOpenAbove/)

Select Play to sprint off the summit, dive and settle into a glide. When the prompt appears, move the mouse, drag on the open view or use WASD to take over. Press W to dive or hold Space for a tighter tuck. Release the tuck and pull up with S. Your speed pays for the climb. Freestyle scoring starts when control passes to you. The score and speed cap share an earned multiplier from ×1 to ×3. The game saves personal bests locally at the end of a flight.

Hold F with S for an inside loop or W for an outside loop above 46 m/s. Hold Space as well for tucked flips. Q and E roll, A and D curve the path. Release the roll while holding F to hold a knife edge or inverted line. Complete another move within eight seconds to maintain the chain. Speed requires a dive. Repeated tricks give diminishing returns.

Settings → Region → Town run starts on a tree-lined approach. Fly through the square and deploy C early for landing. Sky drop gives a long descent to practice high-speed chains. Touch controls include Freestyle and both rolls. Crowd volume is independent of master mute.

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

Touch controls change with the pilot. Open Help for the controls or Settings for sound, graphics, motion, pilot, canopy, trim and weather. Both are available on the summit and from the pause menu (Escape or Pause). Choose Air start for immediate wingsuit flight or Paraglider for the slower thermal route above any of the twenty regions. R returns to the summit during flight. On impact R retries immediately and Escape returns home.

On touch, drag Look to orbit and tap View to switch camera. In Settings, Classic restores drag-to-look. Sensitivity and invert pitch apply to aim. Play, flight starts and Resume request mouse lock on desktop. Escape releases the mouse and pauses. If the browser declines lock, click the flight view to retry. Settings can disable lock. High and Balanced use terrain and cloud occlusion for sunlight, with a smaller light buffer on Balanced. Performance keeps regional materials and the long horizon while omitting the shadow map and shafts.

Adaptive resolution adjusts only the WebGL drawing buffer during sustained slow frames. Turn it off in Settings for a fixed resolution cap. The interface remains at display resolution.

The active solver is in `src/parasail/traverse.js`. The intent adapter only supplies turn and pitch commands. Flight runs at 120 Hz. The camera, canopy rig and atmospheric renderer read that state without steering the body.

Air buffeting stays on the pilot. Reduce motion suppresses the brief crash shake, speed zoom, camera roll and weather particles.

## Runtime

The web game starts in src/parasail/parasail-app.js. traverse.js integrates air-relative motion at 120 Hz. wilderness.js samples the terrain through NexusEngine 0.0.5 prepared heightfields and feeds the same relief into the wind model. landscape.js streams terrain at different resolutions. Twenty regional profiles blend on a repeating geographic gradient. The habitat module supplies the same placement descriptors to the scenery renderer and swept flight contact checks. Contact uses simplified volumes for foliage, stone, buildings, Signal House, pylons and cable spans. Terrain contact returns the player to their feet. Skim the water at a shallow angle or move through the water after splashing down. The flight model is tuned for play.

The older mission, scoring, log, racing and balloon modules are retained for historical tests and are inactive in free flight.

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

The existing `.github/workflows/deploy-pages.yml` automatically validates and publishes main. Do not introduce another Pages workflow. The separate Validate Main workflow uses the same browser gate.
