# Flight feel · sandbox production spine

Baseline: e3fed09268763b0fd771da4f2e130fdf128e641f release tree, unchanged public release. Use NexusEngine 0.0.5 branch commit d5ca7f190cd3216e25c0af065a1de5e1dcbbb440. No push, deploy or store update.

## Loop 1 — one complete candidate

1. Measure baseline paths against one pinned ridge start and input trace; also cover still-air or fixed wind at the force-law boundary. Capture takeoff, wingsuit, steering, ridge, stunt, chute, landing, pause/continue, touch and map as protected behavior.
2. Keep the launch and parachute control envelopes, score definitions and world queries. Replace the normal manual wingsuit projection with speed-relative lift, drag and steady gravity; map aim to a smoothly changing flight reference and suit posture. Use the Engine fixed-step solver for body translation and terrain contact normal evaluation; preserve the procedural sweep and established landing policy.
3. Hold an earned dive state by relative descent, speed and duration. On an intentional pullout issue one bounded one-second acceleration impulse along travel, with no hidden multiplier, reset on chute/impact and no forced speed drop. Keep stunt scoring and combo independent; explicitly distinguish changed old arcade speed semantics from unintended regressions.
4. Clean up VFX: replace the previous hard streak/local arm-puff overlap with world-space soft twin traces and a small backpack smoke plume in a fixed pool; use burst strength to shape the cue and existing sound, not persistent screen inlays. Scale to the measured speed; respect reduced motion and pause.
5. Rework the damped chase lens: calm low-speed baseline, steeper late curve, 120° horizontal cap, bounded portrait and calmer helmet; pin resolved values in the master game config.
6. Execute the complete batch first; then run deterministic force/burst/FOV and full regression gates, and play the same ridge rapidly in the browser from real input. Keep evidence of descent, entry/exit velocity, hold, collision, and resumed controls, plus representative frames.
7. Reconsolidate observations into one short next-loop plan. Repair root issues rather than layering compensations. Up to ten full loops; stop when the revised behavior and protected workflows pass, or document the exact blocker.

## Loop 1 evidence and Loop 2 execution plan

Loop 1: build and browser takeoff/dive/pull/pause passed without page errors. The summit browser trace showed insufficient pullout (still descending at 58 m/s) and no surge from a short dive. Higher-speed ridge trace earned exactly one release, shallow zero. Full regression gate found inadequate altitude recovery, bridge approach, and the obsolete score-driven 609 m/s assertion. No release.

Loop 2: correct the lift model at its source: dynamic trim, wind-relative incidence, stronger positive/negative turn authority, lower tuck drag, and speed-bound recovery; inspect the existing trails and use appropriate endpoint transforms rather than more layers. Align snapshot assertions to the new physical design without relaxing maneuver, score, bridge, or landing requirements. Re-run the full gate and an actual keyboard dive from summit, with a longer committed dive and browser shots. Measure wind comparisons and record the next blocking defects.

## Loop 2 evidence and Loop 3 execution plan

Loop 2: browser dive reached 351 km/h with 90 m/s descent; one burst drove it to 384 km/h; after two seconds of pull, it was climbing at 57 m/s with no page errors. Both wing trails are visible; the center plume competes with the existing screen-space wind marks. Original unpowered recovery now passes. Three assertions remain: tuck not steep enough at 2.5 s, some neutral bridge lanes lack clearance, and high-altitude crash fixture ends early now that scoring no longer adds thrust.

Loop 3: flatten neutral trim and strengthen only committed tuck/dive response. Keep pullout, wind and gravity unified; remove score-to-physics plumbing. Remove the competing full-screen marks from the pilot silhouette and tighten the chase camera's steep-dive arc. Add force/lens/burst tests and play the full browser path including shallow no-trigger, pause and chute. Preserve the crash/reset test by letting the physical route reach ground. Validate all 20 bridge lanes, real browser transitions, and the full release gate.

## Loop 3 evidence and Loop 4 execution plan

Loop 3: all 20 seeded bridge approaches pass with minimum 68.5 m clearance, and all 12 freestyle maneuvers, records, crash reset, and landing pass. Browser at 390 km/h in the burst, climb +64.9 m/s, retained 98.6 m/s, then pause/resume and chute; no browser errors, visually checked wing wakes and reduced clutter. Force, exact burst, and cancellation tests pass. The remaining blocker expects scripted near-vertical rotation at low speed in half a second and a gust snap; the measured responsive descent is continuous, not scripted. Requalify that same scenario against visible intent, stable physics and input response rather than old fixed values.

Loop 4: move design-facing trim/dive/flare/lens values into the master config, reset real incidence on chute transition, and remove unused knobs. Retain a more distinct tucked profile without sacrificing the recovered neutral route. Replace stale choreography assertions with tighter directional response, gradual gust and energy conservation checks without touching scene, scoring, route or collision requirements. Validate the original packaged browser sequence and new ridge run; produce a reproducible sandbox checkpoint and a small evidence packet if green.

## Loop 4 evidence and Loop 5 execution plan

Loop 4: continuous aim, tuck, energy recovery, wind response, lens and all 20 bridge checks passed. Packaged browser reached the summit handoff; the repeatable ridge evidence is being captured separately. Two scripted paths regressed: use the earlier spread-dive profile to restore the validated summit-to-town tree threading, and adjust real input timing on the original ridge to continue proving both left/right exits, cliff proximity, and the straight collision. Engine showcase noticed screenshot writes during its fingerprinted plan; use an immutable copy for the final build proof.

Loop 5: restore Loop 3's spread-dive aim, keep the more efficient tuck and real incidence reset, re-record the cliff approach against unchanged terrain. Do not lower its proximity/clearance thresholds or touch scores. Expand the packaged input test across reduced motion, map, touch and keyboard; keep screenshot writes out of build inputs. Build and validate as a batch, inspect the current shots, and prepare both a playable ZIP and a tested source patch.

## Loop 5 evidence and Loop 6 execution plan

Loop 5: summit-to-town recovered its tree thread, flyby, 3× peak and canopy landing on the original inputs. All bridges still pass. The packaged browser launched from the summit. The cliff search isolated a same-approach three-way proof: 6.5 s dive, turn at 13.5 s, bank for 28 ticks; left and right have different sightlines and need their own counterbank timing. Left: 83.8 m floor clearance and .472 proximity; right: 51.3 m and .763; no turn hits the spur. The immutable locked Engine showcase passed both browser targets after placing npm's cache in the sandbox; native targets were environment-gated.

Loop 6: pin those exact real-input route traces and keep the original safety/proximity/score thresholds. Make the WebGL regression replay faster and explicitly cover mouse lock, keyboard burst, frozen pause/map, touch chute, and reduced-motion pause. Preserve the tested gameplay bytes where test-only changes suffice. Re-run the gate, package the exact build with a source patch and concise evidence, and leave main unchanged.

## Loop 6 final checkpoint: sandbox qualified

- Source base `e3fed092`; exact Physics dependency `d5ca7f190cd3216e25c0af065a1de5e1dcbbb440`. Source, build, and any future notes remain sandbox-only unless separately authorized.
- All 40 suites passed with zero warnings, errors, or blockers. Both Summit cliff exits, 20 bridge lanes, 52 map starts, 12 maneuvers, summit-to-town score and canopy landing passed.
- Final packaged keyboard run: 102.05 m/s entry, one one-second burst sampled at 110.55 m/s, then 100.23 m/s retained at +67.20 m/s climb. Zero browser errors. Browser controls: mouse lock, paused map, restart and chute (restart also exercised in the broader Loop 4 playtest), touch launch/chute, reduced-motion hold. Test lens sweep reaches 120° horizontal at design speed; helmet 108° max; portrait and reduced-motion deliberately calmer.
- Air visuals: two world-space tip ribbons, reserve-pack drifting smoke, near-center streak suppression, and wind accent from existing audio graph. No new HUD meter.
- Locked Engine showcase passed browser targets in a clean immutable source snapshot; Loop 6 assets match that Loop 5 candidate apart from the generated diagnostic timestamp. Android XR and PCVR remain environment-gated. Physical-device performance and subjective audio sign-off are not claimed.
- Delivery: local HTML5 bundle, apply-checkable source patch, review plan and evidence in one ZIP. Nothing pushed or deployed. Next: player feel review of the private candidate before considering release.
