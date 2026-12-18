# The Open Above: gameplay tuning
Edit `src/parasail/gameplay-config.json` and rebuild. Keep player preference controls separate from production settings; the in-game menu exposes sensitivity, invert pitch, mute, and reduce motion.

- **Start:** keep `summit` for release. Set `launch.mode` to `bridge`, `town`, `sky`, `air`, or `paraglider` with a zero-based `launch.region` for focused practice builds.
- **Flight feel:** compare the same summit takeoff, dive and pullout before touching a second value. `flight` holds steering sensitivity/gain, speed ceiling, added dive gravity and flare drag. `launch` holds the run cue and assisted flight timings.
- **Scoring:** edit combo grace, decay, and multiplier cap together only when changing the scoring contract. The same cap also limits aerodynamic speed bonuses. Keep published score baselines in mind before changing these.
- **Presentation:** equipment indices select a pilot, wing and trim; null preserves the original default rig. Weather accepts auto, clear, or storm. Display/audio defaults and capped atlas sampling are also in this file.

No gameplay balance values were changed by the UI refactor. The atlas uses the same world heightfield as flight with a cheap preview and more samples at closer scales.

- **Pause:** `pause.enterMs` controls the damped side view and `pause.exitMs` controls the return to the live chase view. Rendering uses a separate camera while paused; flight, props and time do not update. Reduced motion skips the move.
