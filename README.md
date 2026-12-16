# The Open Above

[Fly from the summit](https://luminarylabs-publish.github.io/TheOpenAbove/)

Hold W for just over five seconds to run off the snow shelf. Release W as you leave the edge. Hold Space to tuck into a dive, then release and pull up with W. Your speed pays for the climb. There are no objectives, scores or saved routes.

| Input | Ground | Air |
|---|---|---|
| W / S | Run / reverse | Pull up / dive |
| A / D | Turn | Bank |
| Shift | Sprint | Flare |
| Space | Jump | Tuck or collapse canopy |
| J | Jet launch | Thrust |
| C | — | Deploy or cut canopy |
| V / drag | Change camera / look | Change camera / look |
| Escape / R | Pause / reset | Pause / reset |

Touch controls change with the pilot. Pause to mute or reduce motion.

## Runtime

The web game starts in src/parasail/parasail-app.js. traverse.js integrates air-relative motion at 120 Hz. wilderness.js samples the terrain through NexusEngine 0.0.5 prepared heightfields and feeds the same relief into the wind model. landscape.js streams terrain at different resolutions. Twenty regional profiles blend on a repeating geographic gradient. Trees, buildings and boulders are scenery. Contact with terrain or water returns the pilot to standing, including hard impacts. The flight model is tuned for play.

The older mission, scoring, log, racing and balloon modules are retained for historical tests and are inactive in free flight.

## Build and validate

```bash
npm ci --ignore-scripts --no-audit --no-fund
npm run check
npm run build
npx playwright install --with-deps chromium
node tools/browser-sky-racing.mjs
```

The Chromium smoke test covers stopping, launching, diving, jet ascent, deploying, collapsing, recovering and cutting the canopy, camera changes, pause, reset and narrow-screen controls. The summit simulation tests also exercise landing and relaunch.

## Deployment

The existing `.github/workflows/deploy-pages.yml` automatically validates and publishes main. Do not introduce another Pages workflow. The separate Validate Main workflow uses the same browser gate.
