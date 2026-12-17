# Plateau towns | local candidate on 8706fd4a

Open Settings → Plateau bridges. The default line clears the portals and reaches the far town. Dive earlier to pass between trestles. The old regional plazas and summit remain in the central corridor.

## Factory review

The installed NexusEngine Factory producer runs at build preparation time. The local recipes reuse the game's baked Blender settlement assets and emit data for the existing terrain and Three.js owners. There is no new runtime package. Run `node tools/plateau-factory.mjs --check` to reproduce both outputs. Remove the flag to regenerate after asset edits.

- Skyline (16ba94fb28fe74b1) checks the face indices, palette, finite vertices and measured extents of chalet, inn, barn, tower, chapel and mill. Six near mesh types share cached geometry. Distant buildings use tinted box silhouettes. Building collision uses conservative boxes, including roof space.
- Trestle (1d9f2ff77f72fa8d) checks positive extents and bay boundaries on 56 timber pieces. Ten 96 m bays share one instanced box batch with the roads. The deck, rails, portal caps, braces and piers supply contact volumes. Narrow plank seams are cosmetic.
- Terrain samples a bounded cache of 1,024 pairs. Only 32 detailed layouts are retained. Signed cell coordinates generate two towns per 2,304 by 3,456 m outer cell. Positions, rooflines and heights vary while bridges follow the north–south axis. No authored outer limit. Floating point precision still limits extreme coordinates.

## Verification

- Production build passed 36 suites with zero warnings, errors or blockers. Tests include 40 legacy starts, 20 new hands-off crossings, 4,938 building footprints with corner and coarse terrain checks, bridge contact and clearance, 1,100 signed cell addresses and identical regeneration after eviction.
- Offline HTML opened in Chromium with software WebGL on Performance, Balanced and High. Device pixel ratio was 1.
- `node tools/benchmark-plateaus.mjs` measured 12,000 scene updates per 60.9 km pass. These CPU measurements exclude GPU rendering, other scenery and simulation. Hardware frame rates remain unverified.
- This is a local candidate. No deployment or native XR certification.

## Revision 2

Mouse capture now follows the initiating pointer regardless of window width. Check Settings → Lock mouse during flight. Open the downloaded HTML in a desktop browser with pointer lock allowed. Escape releases capture and pauses. Embedded previews can restrict capture.

Buildings must fit within the 273 m town radius, including every footprint corner. The terrain now reserves an additional coarse-cell margin and preserves 64 m or finer sampling around visible towns. Roads follow the shrinking chords of the usable shelf. The flight approach excludes tall trees within 104 m either side of the centreline.

For the narrow desktop regression test, set FLIGHT_WIDTH=650 and FLIGHT_BRIDGE=1 before running node tools/browser-mouse-lock.mjs with a file URL.
