# The Open Above

[Fly from the summit](https://luminarylabs-publish.github.io/TheOpenAbove/)

Select Play to sprint off the summit, dive and settle into a glide. When the prompt appears, use WASD or hold a touch control to take over. Press W to dive or hold Space for a tighter tuck. Release the tuck and pull up with S. Your speed pays for the climb. There are no objectives, scores or saved routes.

| Input | Ground | Air |
|---|---|---|
| W / S | Run / reverse | Dive / pull up |
| A / D | Turn | Bank |
| Shift | Sprint | Flare |
| Space | Jump | Tuck or collapse canopy |
| C | — | Deploy or cut canopy |
| V / drag | Change camera / look | Change camera / look |
| Escape / R | Pause / reset | Pause / reset |

Touch controls change with the pilot. Open Help for the controls or Settings for sound, graphics, motion, pilot, canopy, trim and weather. Both are available on the summit and from the pause menu (Escape or Pause). Choose Air start for immediate wingsuit flight or Paraglider for the slower thermal route above any of the twenty regions. R always returns to the original summit.

The camera kicks for 180 milliseconds at takeoff or impact and then settles. Reduce motion disables the kick, speed zoom, camera roll and weather particles.

## Runtime

The web game starts in src/parasail/parasail-app.js. traverse.js integrates air-relative motion at 120 Hz. wilderness.js samples the terrain through NexusEngine 0.0.5 prepared heightfields and feeds the same relief into the wind model. landscape.js streams terrain at different resolutions. Twenty regional profiles blend on a repeating geographic gradient. The habitat module supplies the same placement descriptors to the scenery renderer and swept flight contact checks. Contact uses simplified volumes for foliage, stone, buildings, Signal House, pylons and cable spans. Terrain contact returns the player to their feet. Skim the water at a shallow angle or use J to launch after splashing down. The flight model is tuned for play.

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

## Deployment

The existing `.github/workflows/deploy-pages.yml` automatically validates and publishes main. Do not introduce another Pages workflow. The separate Validate Main workflow uses the same browser gate.
