// Shared by the train pursuit (moving ground) and radar station patrols.
import { G, V3, clamp, damp, angDiff, mulberry32, smooth } from './core.js';
import { makeMachine, drive } from './snowmobile-shell.js';
import { tracks, lay, snowHeight } from './snowmobile-tracks.js';

const rig = new WeakMap(), p = V3();
export function sledMesh() {
  const parts = makeMachine();
  rig.set(parts.group, { ...parts, trail: tracks(parts.group), yaw: null, steer: 0, metres: 0, dust: 0, tick: 0 });
  return parts.group;
}

const scorched = new WeakMap();
export function wreckSled(group, violent) {
  group.traverse(o => {
    if (!o.isMesh || o.name === 'snow-tracks') return;
    if (o.name === 'projectors-instruments') { o.visible = false; return; }
    if (!violent) return;
    const m = o.material;
    if (!scorched.has(m)) {
      const burnt = m.clone();
      burnt.color.multiplyScalar(.21); burnt.roughness = 1;
      scorched.set(m, burnt);
    }
    o.material = scorched.get(m);
  });
}

export function sledSeat(group, h) {
  const r = rig.get(group), b = h.sit, m = group.matrixWorld;
  if (!b.footL) {
    b.footL = V3(); b.footR = V3(); b.forward = V3(); b.up = V3();
    b.kneeOut = .49;
    if (b.driver) b.sling = true;
  }
  b.forward.set(0, 0, -1).transformDirection(m);
  b.up.set(0, 1, 0).transformDirection(m);
  const z = b.driver ? -.096 : .49, y = b.driver ? .509 : .538;
  b.footL.set(-.365, y, z).applyMatrix4(m); b.footR.set(.365, y, z).applyMatrix4(m);
  if (b.driver) {
    b.lean = .292 + Math.abs(r.steer) * .17;
    b.barL.set(-.311, .019, .057).applyMatrix4(r.bars.matrixWorld);
    b.barR.set(.311, .019, .057).applyMatrix4(r.bars.matrixWorld);
  }
}

// Each ski rides its own patch of ground. The rear skid frame shares the
// track contact plane, so suspension travel never lifts the tread off the snow.
export function rideSled(v, dt, speed) {
  const r = rig.get(v.group);
  if (r.yaw != null && !dt && !v.arrived) return;
  const sy = Math.sin(v.yaw), cy = Math.cos(v.yaw);
  const x = v.pos.x, z = v.pos.z;
  const fx = x - sy * 1.21, fz = z - cy * 1.21;
  const left = snowHeight(fx - cy * .468, fz + sy * .468);
  const right = snowHeight(fx + cy * .468, fz - sy * .468);
  const nose = (left + right) * .5;
  const front = snowHeight(x - sy * .17, z - cy * .17);
  const rear = snowHeight(x + sy * 1.154, z + cy * 1.154);
  const base = (front + rear) * .5;
  const pt = clamp(Math.atan2(nose - base, 1.702), -.28, .28);
  const rl = clamp(Math.atan2(right - left, .936), -.32, .32);
  const moving = speed > .2, snap = r.yaw == null || !dt;
  const rate = snap ? 0 : clamp(angDiff(r.yaw, v.yaw) / dt, -1.7, 1.7);
  r.yaw = v.yaw;
  r.metres += dt * speed;
  r.steer = snap ? 0 : damp(r.steer, clamp(rate * .39, -.33, .33), 9, dt);
  const f = r.metres + (v.phase || v.bob || 0);
  const k = moving ? Math.min(1, speed / 14) : 0;
  const lift = k * (.019 * Math.sin(f * .91) + .008 * Math.cos(f * 2.27));
  v.pos.y = base + .492 * Math.sin(pt) + lift;
  v.pitch = snap ? pt : clamp(damp(v.pitch, pt + .026 * k * Math.cos(f * .91), 14, dt), pt - .041, pt + .041);
  v.roll = snap ? rl : clamp(damp(v.roll, rl * .83 + clamp(rate * .17, -.118, .118), 11, dt), rl - .13, rl + .13);
  const rise = v.pos.y + Math.sin(v.pitch) * 1.21, tilt = .468 * Math.sin(v.roll) * Math.cos(v.pitch);
  const up = Math.cos(v.pitch) * Math.cos(v.roll);
  r.left.position.y = clamp((left - rise + tilt) / up, -.094, .083);
  r.right.position.y = clamp((right - rise - tilt) / up, -.094, .083);
  const tx = Math.sin(v.yaw + r.steer) * .53, tz = Math.cos(v.yaw + r.steer) * .53;
  const bank = Math.atan2(snowHeight(fx-tx,fz-tz) - snowHeight(fx+tx,fz+tz), 1.06);
  r.left.rotation.set(clamp(bank-v.pitch, -.15, .15), r.steer, rl - v.roll, 'YXZ');
  r.right.rotation.copy(r.left.rotation);
  r.bars.rotation.y = r.steer;
  r.track.position.y = clamp(base - v.pos.y + Math.sin(v.pitch) * .492, -.085, .085);
  r.track.rotation.x = clamp(Math.atan2(front - rear, 1.324) - v.pitch, -.088, .088);
  const bx = x + sy * .492, bz = z + cy * .492;
  r.track.rotation.z = Math.atan2(snowHeight(bx+cy*.24,bz-sy*.24) - snowHeight(bx-cy*.24,bz+sy*.24), .48) - v.roll;
  drive(r, r.metres);
}

const flakes = [.84, .92, 1], snow = [.91, .945, 1];
export function sledSpray(v, dt, speed, wind = 0) {
  if (!dt) return;
  const r = rig.get(v.group);
  lay(r.trail, v, r.metres, wind);
  if (v.dead || speed < .85 || !G.fx?.alpha) return;
  const rand = r.random || (r.random = mulberry32((v.pos.x * 31337) | 0));
  const k = Math.min(speed / 18, 1.42), m = v.group.matrixWorld;
  const sx = Math.sin(v.yaw), sz = Math.cos(v.yaw);
  // Emit by distance with a rate ceiling for high closing speeds. The powder
  // settles in the ground's frame and the tread throws heavier clumps in arcs.
  const far = G.camera ? smooth((v.pos.distanceTo(G.camera.position) - 23) / 50) : 0;
  r.dust += dt * Math.min(99, speed * 5.55) * (1 - .55 * far);
  for (; r.dust >= 1; --r.dust) {
    const i = r.tick++ % 8, side = i & 1 ? 1 : -1;
    const ski = i < 2, clump = i === 3 || i === 6;
    const width = ski ? .49 : rand() * .246;
    p.set(side * width, .085, (ski ? -.9 : 1.174) + rand() * speed * dt).applyMatrix4(m);
    const back = (ski ? -.09 * speed : clump ? 4.6 : 1.3) * rand();
    const out = side * (ski ? 1.3 : .82 + rand() * 1.15) * k;
    const up = (ski ? .48 + rand() : clump ? 2.1 + rand() * 1.9 : .85 + rand() * 1.48) * k;
    const size = ski ? .106 : clump ? .023 + rand() * .067 : .25 + rand() * .17;
    G.fx.alpha.spawn(p.x, p.y, p.z, sz * out + sx * back, up, sx * -out + sz * back, {
      life: ski ? .27 : clump ? .53 : .65 + rand() * .41, wind, size,
      size1: ski ? .38 : clump ? size * 1.25 : (1.05 + rand() * .74) * (1 + .35 * far),
      grav: clump ? 10 : ski ? 3 : .55, drag: clump ? 1.04 : .87,
      alpha: ski ? .38 : clump ? .87 : .4, c: clump ? flakes : snow,
      rv: rand() * 2.25 - 1.125, stretch: clump ? .033 : 0
    });
  }
}
