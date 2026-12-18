// Meter-scale reference route. Keep the old summit, other cells and seed IDs intact.
export const scaleRoute = Object.freeze({
  cell: "1:0",
  bridgeHalfWidth: 12,
  approachHalfWidth: 5.25,
  railOffset: 11.75,
  railHeight: 1.15,
  pilotMeshScale: .94,
  pilotGroundOffset: 1.04
});
const smooth = n => {
  const t = Math.max(0, Math.min(1, n));
  return t*t*(3-2*t);
};

// Outside the bridge/runout and active town/road sections, carry two
// asymmetric shoulders into the valley. No new heightfield or collision mesh.
export function ridgeShoulder(dx,dz,phase) {
  const cross = Math.abs(dx), along = Math.abs(dz);
  const wings = smooth((cross-210)/180)*(1-smooth((cross-550)/240));
  const gates = smooth((along-175)/130)*(1-smooth((along-415)/105));
  const shape = .59+.22*Math.cos(dz/105+dx/235+phase)
    +.11*Math.sin(dx/58-dz/75)+.045*Math.sin(dx/24+dz/38);
  return wings*gates*shape*(dx<0?116:173);
}
