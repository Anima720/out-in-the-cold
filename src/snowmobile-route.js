// Trackside layout is periodic. Solve for the short local bend directly
// from chainage, without per-frame path searches or changes to the fire logic.
import { G, clamp, damp, lerp, smooth } from './core.js';

const lanes = [7.22, 10.2, 12.76];
const hutBypass = [4.36, 10.85, 12.68];
const distance = (x, centre, spacing) => Math.abs(x - centre - spacing * Math.round((x - centre) / spacing));

function cross(v, d) {
  // The winter road has no trackside huts. Reserve the outer ice for
  // passing vehicles; the player can change lanes below |x| = 5.
  if(G.coldRoad?.riding)return v.side*clamp(v.freeX,8.15,12.75);
  const slot = v.slot;
  let x = lerp(v.freeX, lanes[slot] + (v.freeX - v.lane) * .12, v.packing);
  if (v.side < 0) {
    // Left side. Telegraph poles at x=-9 every 45 metres.
    const far = distance(d, 0, 45);
    const side = slot ? 1 : -1;
    const gap = side * (x - 9) - 1.44;
    const limit = 9 + side * (1.44 + .5 * (gap + Math.hypot(gap, .67)));
    x = lerp(x, limit, .35 + .65 * smooth((22.5 - far) / 17));
  } else {
    // Right side. A service hut every fourth 80 m section, except where
    // replaced by a halt. Pass between its platform and the waiting room.
    const station = distance(d, 358, 720);
    const hut = 130 + Math.round((d - 130) / 320) * 320;
    if (distance(hut - 12, 358, 720) > 1) {
      const approach = d - hut;
      // When a kilometre board precedes the porch, steer around both
      // using a short intermediate straight and a second, shallow bend.
      if (!slot && approach < 0 && distance(hut - 20, 30, 240) < 1) {
        x = lerp(x, 6.34, smooth((43 + approach) / 22));
        x = lerp(x, hutBypass[slot], smooth((19 + approach) / 14));
      } else x = lerp(x, hutBypass[slot], smooth((37 - Math.abs(approach)) / 32));
    }
    x = lerp(x, 6.79, smooth((60 - station) / 42));
  }
  return v.side * x;
}

export function enterLane(v) {
  v.slot = v.lane < 8.5 ? 0 : v.lane < 10.5 ? 1 : 2;
  v.freeX = Math.min(v.lane + 1.6, Math.abs(v.pos.x));
  v.freeVX = 0; v.packing = 0; v.packRate = 0;
  for (const o of G.sleds) {
    if (o.dead || o.side !== v.side || o.slot == null) continue;
    if (Math.abs(o.pos.z - v.pos.z) < 8) v.pos.z = o.pos.z + Math.sign(v.pos.z) * 8;
    v.packing = Math.max(v.packing, smooth((30 - Math.abs(o.pos.z - v.pos.z)) / 21));
  }
  v.pos.x = cross(v, G.s - v.pos.z);
}

export function followLane(v, dt) {
  if (!dt) return;
  const d = G.s - v.pos.z, halt = v.side > 0 && distance(d, 358, 720) < 77;
  let pack = 0;
  for (const o of G.sleds) {
    if (o === v || o.dead || o.side !== v.side || o.slot == null) continue;
    const gap = v.pos.z - o.pos.z;
    if (Math.abs(gap) > 30) continue;
    // A same-lane pass or a merge at the halt needs longitudinal room.
    // Limit relative closing speed smoothly as the gap approaches 5 m.
    if (halt || o.slot === v.slot) {
      if (gap > 0) v.vel.z = Math.max(v.vel.z, o.vel.z - 1.22 * (gap - 5));
    }
    if (o.slot !== v.slot) pack = Math.max(pack, smooth((30 - Math.abs(gap)) / 21));
  }
  const f = pack > v.packing ? 12 : 4.5;
  v.packRate += dt * (f * f * (pack - v.packing) - 2 * f * v.packRate);
  v.packing = clamp(v.packing + dt * v.packRate, 0, 1);
  v.vel.z = Math.min(v.vel.z, 9);
  const target = v.lane + 2.4 * Math.sin(v.t * .45 + v.phase);
  v.freeVX = damp(v.freeVX, (target - v.freeX) * 1.2, 2, dt);
  v.freeX = clamp(v.freeX + v.freeVX * dt, 5.37, 13.88);
  v.pos.z += v.vel.z * dt;
  const x = cross(v, G.s - v.pos.z);
  v.vel.x = (x - v.pos.x) / dt;
  v.pos.x = x;
}
