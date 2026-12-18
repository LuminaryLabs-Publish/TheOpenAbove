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
| 10 | Give players a useful run breakdown and reconcile the final remaining boundaries. | Pending |

Use source and deploy receipts to establish what is implemented or live. Leave test source and workflow files unchanged for this production cycle; existing automated deployment gates remain in force. No new tests are requested. Do not relabel unmeasured performance or future terrain/biome ideas as complete.
