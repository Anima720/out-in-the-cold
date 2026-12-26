import { G, THREE, rr, clamp, damp, lerp, smooth } from './core.js';
import { fireRocket } from './vehicles.js';
import { Builder, TEX, mat4, rbox } from './geom.js';
import { M, TX, stdMat } from './mats.js';
import { hand, gloveMats } from './hands.js';
import { IN } from './indoor.js';
import { W as WLD } from './world.js';
import { raycast } from './physics.js';
import { play, gunShot, impactSnd, A } from './audio.js';
import { fireGL, GL, throwNade } from './grenade.js';
import { buildAttachments, fitAttachments } from './attach.js';
import { T } from './train.js';

// First-person viewmodel (separate scene rendered over the world) + firing for rifle, pistol, DShK.
export const WP = {};
const UP = new THREE.Vector3(0, 1, 0), _viewQ = new THREE.Quaternion(), _rv1 = new THREE.Vector3(), _rv2 = new THREE.Vector3(), _rv3 = new THREE.Vector3();

function segm(b, A, B, r0, r1, key, color = 0xffffff, seg = 12) {
  const a = new THREE.Vector3(...A), c = new THREE.Vector3(...B), d = c.clone().sub(a), len = d.length();
  const m = new THREE.Matrix4().compose(a.clone().add(c).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()), new THREE.Vector3(1, 1, 1));
  b.add(new THREE.CylinderGeometry(r1, r0, len, seg), key, color, m);
}
const H = Math.PI / 2;
// viewmodel materials: US multicam sleeves + coyote gloves with suede palms and black rubber guards (filled in initWeapon, after the PBR textures exist)
let VM = M;
function vmMats() { return { ...M, ...gloveMats(), shell: new THREE.MeshStandardMaterial({ color: 0xb08a3c, metalness: 1, roughness: 0.35 }) }; } // brass for belts

// hands on a rifle: right hand round the pistol grip (grip centre (0,-0.078,0.13), raked 0.3 rad), left hand under the handguard
// around z=-0.27. The left hand + forearm go into their own builder `lb` (own group) so an underbarrel can move them onto the tube.
const GRIP_F = [0, -Math.sin(0.3), -Math.cos(0.3)];                       // grip front-face normal = straight-finger direction
function rifleHands(b, fy = 0, lb = b, rb = b, hz = -0.25, trig = [0.001, -0.044, 0.0715], rp = [0.0185, -0.055, 0.14], ru = [1, 0.02, 0.55]) {
  // right: palm on the grip's right-rear quarter with the backstrap in the web of the hand, index pad on the trigger,
  // the rest wrapped round the front, thumb over the left
  const R = hand(rb, { side: 'R', tag: 'rifleR', grip: b.prims, palm: rp, fwd: GRIP_F, up: ru, aim: { f: 0, at: trig },
    curl: [[0.55, 0.75, 0.35], [1.6, 1.75, 0.9], [1.6, 1.75, 0.9], [1.6, 1.75, 0.9]], spread: -0.4,
    thumb: { dir: [-0.3, -0.62, -0.72], bend: [0.1, 0.35, 0.3] }, elbow: [0.11, -0.3, 0.5] });
  // left: handguard across the palm, fingers up the far side, thumb along the near side
  const L = hand(lb, { side: 'L', tag: 'rifleL', grip: b.prims, palm: [-0.006, -0.032 - fy, hz], fwd: [0.95, 0.2, -0.22], up: [0.05, -1, 0.06],
    curl: [[1.4, 1.5, 0.8], [1.45, 1.55, 0.8], [1.45, 1.55, 0.8], [1.45, 1.5, 0.8]], spread: -0.3,
    thumb: { dir: [-0.85, -0.35, -0.4], bend: [0.0, 0.15, 0.1] }, elbow: [-0.4, -0.37, 0.22] });
  R.lw = new THREE.Vector3().setFromMatrixPosition(L.m).toArray();          // where the support wrist ended up (reload swings start here)
  return R;
}
let RW_RIFLE = [0.03, -0.036, 0.186]; const RE_RIFLE = [0.11, -0.3, 0.5];    // right wrist on the pistol grip / its elbow
function leftHand(g, lb, z = 0) { const lh = new THREE.Group(), la = new THREE.Group(); lb.build(VM, la, { cast: false }); lh.add(la); lh.userData.anim = la; lh.position.z = z; g.add(lh); return lh; }
const LW_RIFLE = [-0.06, -0.056, -0.245];                                // left wrist on the handguard (rifleHands)

// ---- magazine change: a second left hand, closed round a copy of the magazine, does the swap.
// The copy sits exactly on the seated magazine when the hands trade, so the hand-off is invisible.
// `opts.mag` overrides the carried magazine (pistol: the full body, not just the base plate that shows under the grip).
function reloadRig(m, lw, opts = {}) {
  if (opts.none) return m;
  m.g.updateMatrixWorld(true);
  const src = opts.mag || m.mag, box = new THREE.Box3().setFromObject(src), c = box.getCenter(new THREE.Vector3());
  const outer = new THREE.Group(), inner = new THREE.Group(); outer.add(inner); outer.position.copy(c); inner.position.copy(c).negate();
  const clone = opts.mag || m.mag.clone(); inner.add(clone);
  const f = new THREE.Vector3(0, -0.25, -0.97).normalize(), u = new THREE.Vector3(-1, 0, 0.05);
  u.addScaledVector(f, -u.dot(f)).normalize(); const xv = new THREE.Vector3().crossVectors(f, u);
  const K = new THREE.Vector3(box.min.x - 0.013, THREE.MathUtils.lerp(box.max.y, box.min.y, opts.gy ?? 0.58), box.min.z - 0.004);
  const W = K.clone().addScaledVector(f, -0.095).addScaledVector(xv, -0.0092);
  const b = new Builder();
  const mc = box.getCenter(new THREE.Vector3()), mh = box.getSize(new THREE.Vector3()).multiplyScalar(0.5);
  // close onto the magazine's own parts (a curved AK magazine is not its bounding box), moved to where it sits in the gun,
  // and put the palm on the section of it at the hand's height, not on the middle of its bounding box
  const mp = src.userData.prims ? src.userData.prims.map((q) => q.box ? { box: [[q.box[0][0] + src.position.x, q.box[0][1] + src.position.y, q.box[0][2] + src.position.z], q.box[1], q.box[2]] }
    : q.cyl ? { cyl: [[q.cyl[0][0] + src.position.x, q.cyl[0][1] + src.position.y, q.cyl[0][2] + src.position.z], q.cyl[1], q.cyl[2], q.cyl[3]] } : q) : [{ box: [mc.toArray(), mh.toArray(), [0, 0, 0]] }];
  const PY = THREE.MathUtils.lerp(box.max.y, box.min.y, opts.gy ?? 0.55);
  let PZ = mc.z, bd = 1e9;
  for (const q of mp) if (q.box && q.box[1][2] > 0.01 && q.box[1][1] > 0.01) { const d = Math.abs(q.box[0][1] - PY); if (d < bd) { bd = d; PZ = q.box[0][2]; } }
  const PC = [box.min.x - 0.0015, PY, PZ + 0.004];
  hand(b, { side: 'L', tag: 'magHand', grip: mp, palm: PC, fwd: f.toArray(), up: u.toArray(),
    curl: [[1.6, 1.7, 0.9], [1.6, 1.7, 0.9], [1.6, 1.7, 0.9], [1.6, 1.7, 0.9]], spread: -0.4,
    thumb: { dir: [-0.5, -0.5, -0.7], bend: [0, 0.2, 0.15] }, elbow: [W.x - 0.33, W.y - 0.32, W.z + 0.24] });
  b.build(VM, inner, { cast: false });
  outer.visible = false; m.g.add(outer);
  const lwv = new THREE.Vector3(...lw), la0 = lwv.clone().sub(m.lh ? m.lh.position : new THREE.Vector3());
  m.rl = { outer, c, top: box.max.y, W, clone, lw: lwv, law: la0, le: new THREE.Vector3(...(opts.le || [-0.4, -0.37, 0.22])),
    drop: new THREE.Vector3(...(opts.drop || [-0.05, -0.24, 0.06])), rock: opts.rock || 0, bolt: opts.bolt || 'm4', base: opts.base };
  return m;
}
// Reload pose, solved per weapon: cant the gun (left side to the eye, muzzle up) and move it so the magazine sits in the
// lower middle of the view at arm's length, whatever the gun's length or where its magazine well is. Hand-set offsets put
// the well of longer guns (SVD, Saiga) below the frame, so the swap happened off screen.
const RL_ROT = { rifle: [0.4, 0.22, -0.6], pistol: [0.42, 0.3, -0.34] };
function solveReloadPose(m, pistol) {
  const rot = pistol ? RL_ROT.pistol : RL_ROT.rifle, RL = m.rl;
  RL.rot = rot;
  const R = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rot[0], rot[1], rot[2]));
  const top = RL.c.clone(); top.y = RL.top ?? RL.c.y;                         // the magazine well (top of the magazine)
  const p = top.applyMatrix4(R), depth = pistol ? 0.36 : 0.44, th = Math.tan(THREE.MathUtils.degToRad(25));
  const target = new THREE.Vector3((pistol ? 0.08 : 0.16) * depth * th, (pistol ? -0.12 : -0.1) * depth * th, -depth); // NDC-ish x, y at that depth
  return target.sub(p).sub(new THREE.Vector3(...m.hip));
}
// AK-family side-rail optic mount: plate on the left receiver rail, bridge over the dust cover to the optic base at y=0.074
function doveBracket(g, z) {
  const b = new Builder(), br = new THREE.Group();
  b.boxC(-0.031, 0.03, 0.065, 0.006, 0.07, 0.07, 'gun', 0xffffff, 0, 0, 0, 0.002);
  b.boxC(-0.011, 0.069, (z + 0.095) / 2, 0.046, 0.01, 0.1 - z + 0.03, 'gun', 0xffffff, 0, 0, 0, 0.002);
  b.cyl(-0.037, 0.012, 0.065, 0.007, 0.007, 0.01, 'gunW', 0xffffff, 0, 0, H, 10);
  b.boxC(-0.04, 0.012, 0.085, 0.004, 0.006, 0.03, 'gunW', 0xffffff, 0, 0, 0, 0.001);
  b.build(VM, br, { cast: false }); br.visible = false; g.add(br); return br;
}

// AK magazine side profile swept along its curve (centre line and tilt as the old stacked boxes), extruded 30 mm thick
let AKMAG = null;
function akMagGeo() {
  if (AKMAG) return AKMAG;
  const f = [], r = [];
  for (let k = 0; k <= 20; k++) {
    const t = -0.5 + k * 0.25, a = 0.11 * t, yc = -0.035 - t * 0.034, zc = -0.06 - t * t * 0.0045 - t * 0.008;
    f.push([zc - 0.037 * Math.cos(a), yc + 0.037 * Math.sin(a)]); r.push([zc + 0.037 * Math.cos(a), yc - 0.037 * Math.sin(a)]);
  }
  const sh = new THREE.Shape(); sh.moveTo(...f[0]);
  for (const p of f.slice(1)) sh.lineTo(...p);
  for (const p of r.reverse()) sh.lineTo(...p);
  sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.026, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.0025, bevelSegments: 2, curveSegments: 4 });
  const P = g.attributes.position;
  for (let i = 0; i < P.count; i++) { const a = P.getX(i), bb = P.getY(i), c = P.getZ(i); P.setXYZ(i, 0.013 - c, bb, a); }
  g.deleteAttribute('normal'); g.computeVertexNormals();
  return (AKMAG = g);
}
function buildAK(o = {}) {
  const g = new THREE.Group(), b = new Builder(), lb = new Builder(), SY = 0.07, E = o.ext || 0, BR = o.barrel || 0.0105, MK = o.rail ? 'poly' : 'plum';
  b.boxC(0, 0, 0.03, 0.048, 0.07, 0.3, 'gun', 0, 0, 0, 0, 0.006);
  b.boxC(0, 0.04, 0.05, 0.044, 0.024, 0.25, 'gunW', 0, 0, 0, 0, 0.009);
  for (let i = 0; i < 7; i++) b.boxC(0, 0.0512, -0.03 + i * 0.026, 0.03, 0.0024, 0.005, 'gunW', 0, 0, 0, 0, 0.0009); // pressed stiffening ribs, ~1 mm proud
  b.boxC(0, 0.047, -0.128, 0.036, 0.03, 0.05, 'gun', 0, 0, 0, 0, 0.004);
  for (const s of [-1, 1]) b.boxC(s * 0.008, SY - 0.004, -0.12, 0.009, 0.012, 0.022, 'gun', 0, 0, 0, 0, 0.0015);
  b.cyl(0, 0.036, -0.34, 0.011, 0.011, 0.18, 'gun', 0xffffff, H);
  b.boxC(0, 0.04, -0.3, 0.042, 0.03, 0.17, 'poly', 0, 0, 0, 0, 0.01);
  b.boxC(0, -0.002, -0.29, 0.056, 0.056, 0.21, 'poly', 0, 0, 0, 0, 0.016);
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) b.boxC(s * 0.0285, -0.004, -0.37 + i * 0.03, 0.002, 0.03, 0.012, 'gun', 0, 0, 0, 0, 0.001);
  b.boxC(0, 0.028, -0.43, 0.028, 0.044, 0.04, 'gun', 0, 0, 0, 0, 0.005);
  // between the receiver and the handguard: front trunnion, rear-sight base down onto it, gas-tube lock, handguard retainer,
  // and the barrel running back into the trunnion (this stretch used to be empty under the floating rear sight)
  b.boxC(0, 0.0, -0.155, 0.046, 0.062, 0.075, 'gun', 0, 0, 0, 0, 0.005);
  b.boxC(0, 0.03, -0.168, 0.034, 0.024, 0.074, 'gun', 0, 0, 0, 0, 0.004);
  b.cyl(0, 0.038, -0.212, 0.0118, 0.0118, 0.032, 'gun', 0xffffff, H, 0, 0, 12);
  b.boxC(0.014, 0.043, -0.205, 0.006, 0.01, 0.022, 'gun', 0, 0, 0, 0.35, 0.0015);
  b.boxC(0, -0.004, -0.19, 0.059, 0.059, 0.012, 'gun', 0, 0, 0, 0, 0.004);
  b.cyl(0, 0.004, -0.3, BR * 1.2, BR * 1.2, 0.24, 'gun', 0xffffff, H, 0, 0, 12);
  b.cyl(0, 0.004, -0.5 - E / 2, BR, BR, 0.22 + E, 'gun', 0xffffff, H, 0, 0, 14);
  b.boxC(0, 0.03, -0.556 - E, 0.022, 0.058, 0.03, 'gun', 0, 0, 0, 0, 0.004);
  for (const s of [-1, 1]) b.boxC(s * 0.008, SY - 0.005, -0.556 - E, 0.004, 0.024, 0.016, 'gun', 0, 0, 0, 0, 0.001);
  b.boxC(0, SY - 0.009, -0.556 - E, 0.003, 0.018, 0.003, 'gun', 0, 0, 0, 0, 0);
  b.cyl(0, 0.004, -0.635 - E, o.muzR || 0.016, o.muzR || 0.016, 0.075, 'gun', 0xffffff, H, 0, 0, 14);
  for (let k = 0; k < 3; k++) b.boxC(0.012, 0.004, -0.62 - E - k * 0.018, 0.008, 0.012, 0.007, 'poly', 0, 0, 0, 0, 0);
  b.cyl(0, 0.004, -0.674 - E, 0.0085, 0.0085, 0.004, 'poly', 0xffffff, H, 0, 0, 12);
  b.boxC(0, -0.078, 0.13, 0.032, 0.108, 0.046, 'poly', 0xffffff, -0.3, 0, 0, 0.011);
  b.boxC(0, -0.052, 0.07, 0.007, 0.007, 0.075, 'gun', 0xffffff, 0, 0, 0, 0.002);
  b.boxC(0, -0.038, 0.105, 0.007, 0.03, 0.007, 'gun', 0xffffff, 0, 0, 0, 0.002);
  b.boxC(0, -0.04, 0.077, 0.005, 0.022, 0.006, 'gunW', 0xffffff, -0.25, 0, 0, 0.0015);
  b.boxC(0, -0.02, 0.3, 0.042, 0.09, 0.26, 'poly', 0xffffff, 0, 0, 0, 0.014);
  b.boxC(0, -0.04, 0.44, 0.046, 0.125, 0.024, 'poly', 0xffffff, 0, 0, 0, 0.008);
  b.boxC(0, -0.06, 0.22, 0.03, 0.03, 0.12, 'poly', 0xffffff, 0, 0, 0, 0.008);
  const bb = new Builder();                                                    // bolt carrier + charging knob (moves)
  bb.boxC(0.027, 0.01, 0.06, 0.004, 0.016, 0.12, 'gunW', 0xffffff, 0, 0, 0.05, 0.0015);
  bb.cyl(0.036, 0.024, -0.035, 0.006, 0.006, 0.026, 'gunW', 0xffffff, 0, 0, H, 10);
  b.boxC(-0.026, 0.0, 0.07, 0.005, 0.022, 0.11, 'gun', 0xffffff, 0, 0, 0, 0.0015);
  b.boxC(0.0245, 0.016, 0.04, 0.003, 0.022, 0.06, 'poly', 0xffffff, 0, 0, 0, 0); // ejection port
  if (o.rail) { // AK-12: Picatinny rail on the dust cover, side rails on the handguard, cheek riser, bigger brake
    b.boxC(0, 0.0565, 0.045, 0.022, 0.007, 0.21, 'gun', 0, 0, 0, 0, 0.001);
    for (let i = 0; i < 13; i++) b.boxC(0, 0.061, -0.05 + i * 0.0155, 0.024, 0.004, 0.0075, 'gun', 0, 0, 0, 0, 0.0007);
    for (const sx of [-1, 1]) { b.boxC(sx * 0.0305, -0.004, -0.29, 0.005, 0.016, 0.19, 'gun', 0, 0, 0, 0, 0.001); for (let i = 0; i < 10; i++) b.boxC(sx * 0.033, -0.004, -0.37 + i * 0.017, 0.003, 0.018, 0.008, 'gun', 0, 0, 0, 0, 0.0005); }
    b.boxC(0, 0.035, 0.3, 0.036, 0.022, 0.12, 'poly', 0xffffff, 0, 0, 0, 0.006);
    b.cyl(0, 0.004, -0.645 - E, 0.019, 0.019, 0.05, 'gun', 0xffffff, H, 0, 0, 16);
    for (const sx of [-1, 1]) b.boxC(sx * 0.016, 0.004, -0.65 - E, 0.006, 0.012, 0.02, 'poly', 0, 0, 0, 0, 0);
  }
  const rb = new Builder(), HS = rifleHands(b, 0, lb, rb, -0.27); RW_RIFLE = new THREE.Vector3().setFromMatrixPosition(HS.m).toArray();
  const mag = new THREE.Group(), mb = new Builder();
  if (o.mag === 'box') { mb.boxC(0, -0.09, -0.075, 0.05, 0.13, 0.085, 'plum', 0xffffff, 0.08, 0, 0, 0.006); mb.boxC(0, -0.16, -0.08, 0.054, 0.012, 0.09, 'poly', 0xffffff, 0.08, 0, 0, 0.003); }
  else if (o.mag === 'short') { mb.boxC(0, -0.07, -0.07, 0.032, 0.1, 0.07, 'gun', 0xffffff, 0.12, 0, 0, 0.005); }
  else if (o.mag === 'can') { mb.boxC(0.055, -0.08, -0.03, 0.07, 0.11, 0.13, 'pGreen', 0xffffff, 0, 0, 0, 0.008); for (let i = 0; i < 6; i++) mb.cyl(0.03 - i * 0.012, -0.015, -0.03, 0.005, 0.005, 0.05, 'shell', 0xffffff, H, 0, 0, 6); }
  else {
  mb.add(akMagGeo(), MK, 0xffffff, null); // one smooth curved body (the stacked boxes it replaces stair-stepped)
  for (let i = 0; i < 5; i++) mb.prims.push({ box: [[0, -0.035 - i * 0.034, -0.06 - i * i * 0.0045 - i * 0.008], [0.015, 0.02, 0.037], [0.11 * i, 0, 0]] }); // hand targets as before
  for (let i = 0; i < 4; i++) mb.boxC(0.0155, -0.05 - i * 0.034, -0.06 - i * i * 0.0045 - i * 0.008, 0.002, 0.012, 0.05, MK, 0xffffff, 0.11 * i, 0, 0, 0);
  mb.boxC(0, -0.2, -0.095, 0.034, 0.012, 0.08, 'poly', 0xffffff, 0.5, 0, 0, 0.004);
  }
  if (o.scope) { // PSO-style scope on a side rail
    b.cyl(0, SY + 0.045, -0.06, 0.016, 0.016, 0.24, 'gun', 0xffffff, H, 0, 0, 16);
    b.cyl(0, SY + 0.045, -0.2, 0.024, 0.017, 0.05, 'gun', 0xffffff, H, 0, 0, 16);
    b.cyl(0, SY + 0.045, 0.07, 0.02, 0.016, 0.04, 'gun', 0xffffff, H, 0, 0, 16);
    b.cyl(0, SY + 0.045, 0.092, 0.019, 0.019, 0.002, 'glass', 0, H, 0, 0, 16);
    b.boxC(0, SY + 0.016, -0.06, 0.02, 0.03, 0.08, 'gun', 0xffffff, 0, 0, 0, 0.004);
    b.cyl(0.02, SY + 0.06, -0.08, 0.008, 0.008, 0.02, 'gun', 0xffffff, 0, 0, H, 10);
  }
  if (o.bipod) for (const sx of [-1, 1]) b.cyl(sx * 0.012, -0.03, -0.62 - E, 0.004, 0.004, 0.22, 'gun', 0xffffff, H - 0.15, 0, sx * 0.08, 6);
  if (o.shroud) b.boxC(0, 0.004, -0.5 - E / 2, 0.03, 0.03, 0.2 + E * 0.6, 'poly', 0xffffff, 0, 0, 0, 0.006);
  b.build({ ...VM, glass: new THREE.MeshStandardMaterial({ color: 0x223844, roughness: 0.05, metalness: 0.5 }), shell: M.gun }, g, { cast: false });
  mb.build(VM, mag, { cast: false }); mag.position.set(0, -0.02, 0); mag.userData.prims = mb.prims; g.add(mag);
  const boltG = new THREE.Group(); bb.build(VM, boltG, { cast: false }); g.add(boltG);
  const lh = leftHand(g, lb), rh = leftHand(g, rb), canOpt = !o.scope && o.mag !== 'can';
  const mount = !canOpt ? null : o.rail ? { y: 0.0645, cy: 0.094, z: 0.04 } : { y: 0.074, cy: 0.104, z: 0.03 };
  return reloadRig({ g, mag, lh, rh, boltG, knob: new THREE.Vector3(0.036, 0.024, -0.035), mount, bracket: canOpt && !o.rail ? doveBracket(g, mount.z) : null, ubm: o.ub ? { y: -0.03, z: -0.3 } : null, ak: true,
    magY0: o.mag ? 0 : -0.02, sightY: o.scope ? SY + 0.045 : SY, rearZ: o.scope ? 0.09 : -0.12, muzzle: new THREE.Vector3(0, 0.004, -0.69 - E), eject: new THREE.Vector3(0.03, 0.02, 0.04),
    hip: [0.12, -0.135, -0.3], adsZ: o.scope ? -0.06 : -0.2, sprint: [0.07, -0.19, -0.28] }, HS.lw, { rock: o.mag === 'box' || o.mag === 'can' ? 0.12 : 0.38, bolt: 'ak', gy: o.mag === 'can' ? 0.5 : undefined });
}

// PKM general-purpose machine gun: stamped receiver with a feed cover hinged at its front (rear sight just ahead of the
// hinge), belt fed from a 100-round box hung under the right side, non-reciprocating charging handle on the right, fluted
// quick-change barrel with a gas cylinder underneath, carry handle folded to the left, folded bipod under the gas block,
// slotted flash hider, skeleton stock. Grip and trigger sit where the AK's do so the shared right hand fits; the left
// hand holds the folded bipod legs and gas tube. Reload: the feed cover is opened, the box changed, the belt laid on the
// tray and the cover slapped shut (and, empty, the handle pulled).
function buildPKM() {
  const g = new THREE.Group(), b = new Builder(), lb = new Builder(), SY = 0.066, CV = [0, 0.036, -0.02], CL = 0.15;
  // receiver, top plates, front trunnion with the rear sight, feed port on the right
  b.boxC(0, -0.004, 0.03, 0.05, 0.066, 0.31, 'gun', 0, 0, 0, 0, 0.004);
  b.boxC(0, 0.0315, 0.085, 0.05, 0.005, 0.2, 'gunW', 0, 0, 0, 0, 0.0015);
  b.boxC(0, 0.035, -0.07, 0.036, 0.024, 0.09, 'gun', 0, 0, 0, 0, 0.004);
  b.boxC(0, SY - 0.017, -0.085, 0.03, 0.01, 0.02, 'gun', 0, 0, 0, 0, 0.002);
  for (const s of [-1, 1]) b.boxC(s * 0.009, SY - 0.007, -0.085, 0.004, 0.014, 0.014, 'gun', 0, 0, 0, 0, 0.001);
  b.boxC(0, SY - 0.009, -0.085, 0.01, 0.006, 0.004, 'gun', 0, 0, 0, 0, 0);
  b.boxC(0, 0.037, 0.02, 0.048, 0.004, 0.07, 'gunW', 0, 0, 0, 0, 0.001);                                   // feed tray
  for (const s of [-1, 1]) b.boxC(s * 0.012, 0.04, 0.02, 0.004, 0.004, 0.066, 'gun', 0, 0, 0, 0, 0.0005);
  b.boxC(0.0253, 0.02, 0.02, 0.002, 0.016, 0.05, 'poly', 0xffffff, 0, 0, 0, 0);                            // feed port
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) b.cyl(s * 0.0253, -0.026, -0.08 + i * 0.075, 0.0025, 0.0025, 0.002, 'gunW', 0xffffff, 0, 0, H, 8); // rivets
  b.boxC(0.0255, -0.012, -0.03, 0.002, 0.006, 0.12, 'poly', 0xffffff, 0, 0, 0, 0);                         // charging slot
  b.boxC(-0.0255, 0.012, 0.11, 0.003, 0.02, 0.05, 'poly', 0xffffff, 0, 0, 0, 0);                           // ejection port (left)
  b.boxC(0.012, -0.041, -0.04, 0.036, 0.008, 0.07, 'gun', 0, 0, 0, 0, 0.002);                              // box bracket
  // grip, trigger guard and trigger exactly where the AK has them
  b.boxC(0, -0.078, 0.13, 0.032, 0.108, 0.046, 'poly', 0xffffff, -0.3, 0, 0, 0.011);
  b.boxC(0, -0.052, 0.07, 0.007, 0.007, 0.075, 'gun', 0xffffff, 0, 0, 0, 0.002);
  b.boxC(0, -0.038, 0.105, 0.007, 0.03, 0.007, 'gun', 0xffffff, 0, 0, 0, 0.002);
  b.boxC(0, -0.04, 0.077, 0.005, 0.022, 0.006, 'gunW', 0xffffff, -0.25, 0, 0, 0.0015);
  // skeleton stock: comb, lower strut, butt with a rubber pad
  b.boxC(0, 0.004, 0.27, 0.034, 0.036, 0.17, 'poly', 0xffffff, 0, 0, 0, 0.008);
  b.boxC(0, -0.098, 0.3, 0.03, 0.022, 0.24, 'poly', 0xffffff, -0.06, 0, 0, 0.007);
  b.boxC(0, -0.052, 0.17, 0.03, 0.06, 0.03, 'poly', 0xffffff, 0, 0, 0, 0.007);
  b.boxC(0, -0.045, 0.42, 0.04, 0.14, 0.04, 'poly', 0xffffff, 0, 0, 0, 0.01);
  b.boxC(0, -0.045, 0.443, 0.042, 0.142, 0.008, 'poly', 0xffffff, 0, 0, 0, 0.004);
  // barrel (fluted), barrel nut, gas block and cylinder, carry handle folded left, front sight, slotted flash hider
  b.cyl(0, 0.004, -0.42, 0.0115, 0.0115, 0.5, 'gun', 0xffffff, H, 0, 0, 14);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; b.boxC(Math.cos(a) * 0.0112, 0.004 + Math.sin(a) * 0.0112, -0.44, 0.0035, 0.0035, 0.36, 'poly', 0xffffff, 0, 0, a, 0); }
  b.cyl(0, 0.004, -0.15, 0.017, 0.017, 0.04, 'gun', 0xffffff, H, 0, 0, 14);
  b.boxC(0, -0.009, -0.52, 0.028, 0.046, 0.04, 'gun', 0, 0, 0, 0, 0.004);
  b.cyl(0, -0.022, -0.345, 0.0085, 0.0085, 0.34, 'gun', 0xffffff, H, 0, 0, 12);
  b.cyl(0, 0.004, -0.23, 0.0155, 0.0155, 0.03, 'gun', 0xffffff, H, 0, 0, 14);
  for (const z of [-0.205, -0.255]) b.boxC(-0.02, 0.0, z, 0.01, 0.009, 0.01, 'gun', 0, 0, 0, 0, 0.002);
  b.boxC(-0.034, -0.004, -0.23, 0.014, 0.018, 0.085, 'poly', 0xffffff, 0, 0, 0, 0.006);
  b.boxC(0, 0.028, -0.645, 0.016, 0.05, 0.028, 'gun', 0, 0, 0, 0, 0.003);
  for (const s of [-1, 1]) b.boxC(s * 0.009, SY - 0.005, -0.645, 0.004, 0.02, 0.014, 'gun', 0, 0, 0, 0, 0.001);
  b.boxC(0, SY - 0.009, -0.645, 0.003, 0.018, 0.003, 'gun', 0, 0, 0, 0, 0);
  b.cyl(0, 0.004, -0.705, 0.0135, 0.0135, 0.08, 'gun', 0xffffff, H, 0, 0, 14);
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + 0.3; b.boxC(Math.cos(a) * 0.0128, 0.004 + Math.sin(a) * 0.0128, -0.715, 0.003, 0.003, 0.05, 'poly', 0xffffff, 0, 0, a, 0); }
  // bipod folded under the gas block: these and the gas tube are what the left hand holds
  b.boxC(0, -0.034, -0.52, 0.03, 0.012, 0.02, 'gun', 0, 0, 0, 0, 0.002);
  for (const s of [-1, 1]) { b.cyl(s * 0.0085, -0.035, -0.39, 0.0045, 0.0045, 0.26, 'gun', 0xffffff, H, 0, 0, 8); b.boxC(s * 0.0085, -0.037, -0.258, 0.012, 0.006, 0.02, 'gun', 0, 0, 0, 0, 0.002); }
  // feed cover: hinged at CV, rear latch; ribbed top, feed pawl arm underneath
  const cover = new THREE.Group(), cb = new Builder(); cover.position.set(...CV);
  cb.boxC(0, 0.007, CL / 2, 0.05, 0.012, CL, 'gun', 0, 0, 0, 0, 0.003);
  for (const s of [-1, 0, 1]) cb.boxC(s * 0.013, 0.0145, CL / 2 + 0.005, 0.004, 0.003, CL - 0.03, 'gun', 0, 0, 0, 0, 0.001);
  cb.boxC(0, 0.004, CL - 0.004, 0.03, 0.012, 0.01, 'gunW', 0, 0, 0, 0, 0.002);
  cb.cyl(0, 0.002, 0.002, 0.005, 0.005, 0.05, 'gunW', 0xffffff, 0, 0, H, 10);
  cb.boxC(0, -0.002, 0.06, 0.03, 0.005, 0.05, 'gunW', 0, 0, 0, 0, 0.001);
  cb.build(VM, cover, { cast: false }); g.add(cover);
  // charging handle (moves back along its slot)
  const chG = new THREE.Group(), chb = new Builder();
  chb.boxC(0.03, -0.012, -0.075, 0.01, 0.01, 0.02, 'gun', 0, 0, 0, 0, 0.002); chb.cyl(0.04, -0.012, -0.075, 0.0055, 0.0055, 0.016, 'gunW', 0xffffff, 0, 0, H, 10);
  chb.build(VM, chG, { cast: false }); g.add(chG);
  // belt: rounds in links from the box mouth up the right side, through the feed port and across the tray
  const belt = new THREE.Group(), bel = [], path = [[0.03, -0.042], [0.038, -0.026], [0.04, -0.01], [0.037, 0.006], [0.032, 0.021], [0.024, 0.034], [0.011, 0.043], [-0.003, 0.044]].reverse();
  path.forEach(([px, py], i) => {
    const r = new THREE.Group(), rbb = new Builder();
    rbb.cyl(0, 0, 0.004, 0.0062, 0.0062, 0.054, 'shell', 0xffffff, H, 0, 0, 10);
    rbb.cyl(0, 0, -0.033, 0.0062, 0.0035, 0.024, 'gunW', 0xffffff, H, 0, 0, 10);
    rbb.boxC(0, 0, 0.012, 0.016, 0.0145, 0.008, 'gun', 0, 0, 0, 0, 0.001);
    rbb.build(VM, r, { cast: false }); r.position.set(px, py, 0.02); belt.add(r); bel.push(r);
  });
  g.add(belt);
  const rb = new Builder(), HS = rifleHands(b, 0.008, lb, rb, -0.33);
  // 100-round box under the right side of the receiver
  const mag = new THREE.Group(), mb = new Builder();
  mb.boxC(0.014, -0.112, -0.04, 0.056, 0.13, 0.12, 'pGreen', 0xffffff, 0, 0, 0, 0.006);
  for (const yy of [-0.08, -0.13]) mb.boxC(0.014, yy, -0.04, 0.058, 0.006, 0.122, 'pGreen', 0xffffff, 0, 0, 0, 0.002);
  mb.boxC(0.014, -0.045, -0.04, 0.06, 0.008, 0.124, 'pGreen', 0xffffff, 0, 0, 0, 0.003);
  mb.boxC(-0.016, -0.09, -0.04, 0.005, 0.012, 0.06, 'gun', 0, 0, 0, 0, 0.002);
  b.build(VM, g, { cast: false });
  mb.build(VM, mag, { cast: false }); mag.userData.prims = mb.prims; g.add(mag);
  const lh = leftHand(g, lb), rh = leftHand(g, rb);
  // the hand that works the feed cover: palm down on the cover's rear, fingers forward, forearm from the left
  const coverHand = new THREE.Group(), chh = new Builder();
  hand(chh, { side: 'L', tag: 'pkmCover', palm: [-0.004, CV[1] + 0.031, CV[2] + CL - 0.028], fwd: [0.35, -0.12, -0.93], up: [0.05, 1, -0.1], curl: 'relax', spread: 0.1, grip: false,
    elbow: [-0.42, -0.13, 0.15] });
  chh.build(VM, coverHand, { cast: false }); coverHand.visible = false; g.add(coverHand);
  const m = reloadRig({ g, mag, lh, rh, sightY: SY, rearZ: -0.085, muzzle: new THREE.Vector3(0, 0.004, -0.75), eject: new THREE.Vector3(-0.03, 0.012, 0.11), ejectL: true, mount: null,
    hip: [0.12, -0.13, -0.3], adsZ: -0.2, sprint: [0.07, -0.19, -0.28], magY0: 0 }, HS.lw, { bolt: 'belt', gy: 0.45 });
  m.pk = { cover, coverHand, chG, belt, bel, CV, CL, knob: new THREE.Vector3(0.04, -0.012, -0.075), rw: new THREE.Vector3().setFromMatrixPosition(HS.m) };
  return m;
}

// M4A1 (SOPMOD-era Delta carbine): flat-top upper with a flip-up rear aperture, A-frame front sight base,
// RIS quad rail, straight 30-round STANAG magazine, collapsible stock. Same grip/handguard spots as the AK
// so the shared hands fit; sight line SY, rear aperture at z=RZ, front post tip exactly on the sight line.
function buildM4() {
  const g = new THREE.Group(), b = new Builder(), lb = new Builder(), SY = 0.072, RZ = 0.095, FZ = -0.365;
  // upper receiver + Picatinny rail
  b.boxC(0, 0.007, 0.0, 0.04, 0.034, 0.25, 'gun', 0, 0, 0, 0, 0.004);
  b.boxC(0, 0.0265, 0.0, 0.024, 0.006, 0.245, 'gun', 0, 0, 0, 0, 0.001);
  for (let i = 0; i < 15; i++) b.boxC(0, 0.0305, -0.112 + i * 0.0155, 0.026, 0.004, 0.0075, 'gun', 0, 0, 0, 0, 0.0008);
  b.boxC(0, 0.019, 0.132, 0.016, 0.008, 0.024, 'gun', 0, 0, 0, 0, 0.002);                       // charging handle
  b.boxC(0, 0.019, 0.142, 0.05, 0.008, 0.01, 'gun', 0, 0, 0, 0, 0.002);
  b.boxC(0.021, 0.008, 0.085, 0.012, 0.022, 0.034, 'gun', 0, 0, 0, 0, 0.004);                    // forward assist
  b.cyl(0.029, 0.008, 0.09, 0.008, 0.008, 0.012, 'gunW', 0xffffff, 0, 0, H, 10);
  b.boxC(0.0205, 0.005, 0.0, 0.002, 0.016, 0.06, 'poly', 0xffffff, 0, 0, 0, 0);                    // ejection port cover
  b.boxC(0.023, 0.016, 0.05, 0.008, 0.012, 0.014, 'gun', 0, 0, 0, 0, 0.002);                     // brass deflector
  // lower receiver, magwell, trigger guard, controls
  b.boxC(0, -0.03, 0.015, 0.042, 0.042, 0.21, 'gun', 0, 0, 0, 0, 0.005);
  b.boxC(0, -0.062, -0.058, 0.048, 0.05, 0.074, 'gun', 0, 0, 0, 0, 0.005);
  for (const s of [-1, 1]) b.boxC(s * 0.0245, -0.072, -0.058, 0.002, 0.012, 0.07, 'gun', 0, 0, 0, 0, 0.001);
  b.boxC(0, -0.072, 0.055, 0.01, 0.006, 0.09, 'gun', 0, 0, 0, 0, 0.002);
  b.boxC(0, -0.061, 0.012, 0.008, 0.026, 0.006, 'gun', 0, 0, 0, 0, 0.001);
  b.boxC(0, -0.06, 0.05, 0.005, 0.022, 0.005, 'gunW', 0xffffff, -0.25, 0, 0, 0.0015);              // trigger
  b.boxC(-0.0225, -0.028, 0.075, 0.004, 0.008, 0.024, 'gunW', 0xffffff, 0, 0, 0, 0.0015);          // selector
  b.boxC(-0.0225, -0.04, -0.035, 0.004, 0.022, 0.008, 'gunW', 0xffffff, 0, 0, 0, 0.0015);          // bolt catch
  b.cyl(0.0235, -0.04, -0.012, 0.0055, 0.0055, 0.005, 'gunW', 0xffffff, 0, 0, H, 10);              // mag release
  b.boxC(0, -0.078, 0.13, 0.03, 0.108, 0.044, 'poly', 0xffffff, -0.3, 0, 0, 0.011);                 // pistol grip
  // buffer tube + collapsible stock
  b.cyl(0, 0.0, 0.255, 0.0155, 0.0155, 0.27, 'gun', 0xffffff, H, 0, 0, 14);
  b.cyl(0, 0.0, 0.132, 0.02, 0.02, 0.014, 'gunW', 0xffffff, H, 0, 0, 10);
  b.boxC(0, -0.004, 0.345, 0.042, 0.05, 0.15, 'poly', 0xffffff, 0, 0, 0, 0.012);
  b.boxC(0, -0.044, 0.385, 0.038, 0.05, 0.1, 'poly', 0xffffff, 0.3, 0, 0, 0.01);
  b.boxC(0, -0.022, 0.43, 0.046, 0.115, 0.022, 'poly', 0xffffff, 0, 0, 0, 0.008);
  b.boxC(0, -0.026, 0.29, 0.012, 0.01, 0.05, 'poly', 0xffffff, 0, 0, 0, 0.003);
  // RIS quad rail, delta ring, handguard cap
  const HZ = -0.235, HL = 0.2;
  b.cyl(0, 0, -0.131, 0.029, 0.029, 0.014, 'gun', 0xffffff, H, 0, 0, 18);
  b.boxC(0, 0, HZ, 0.046, 0.046, HL, 'gun', 0, 0, 0, 0, 0.008);
  for (const [rx, ry] of [[0, 0.0265], [0, -0.0265], [0.0265, 0], [-0.0265, 0]]) {
    b.boxC(rx, ry, HZ, rx ? 0.007 : 0.022, ry ? 0.007 : 0.022, HL - 0.004, 'gun', 0, 0, 0, 0, 0.001);
    for (let i = 0; i < 12; i++) b.boxC(rx * 1.13, ry * 1.13, HZ - 0.085 + i * 0.0155, rx ? 0.004 : 0.024, ry ? 0.004 : 0.024, 0.0075, 'gun', 0, 0, 0, 0, 0.0006);
  }
  b.cyl(0, 0, -0.339, 0.026, 0.026, 0.01, 'gun', 0xffffff, H, 0, 0, 16);
  // barrel, A-frame front sight base, A2 birdcage
  b.cyl(0, 0, -0.43, 0.0095, 0.0095, 0.2, 'gun', 0xffffff, H, 0, 0, 14);
  b.cyl(0, 0, FZ, 0.017, 0.017, 0.03, 'gun', 0xffffff, H, 0, 0, 14);
  b.boxC(0, 0.024, FZ, 0.02, 0.036, 0.022, 'gun', 0, 0, 0, 0, 0.003);
  b.boxC(0, 0.047, FZ, 0.013, 0.02, 0.016, 'gun', 0, 0, 0, 0, 0.002);
  b.boxC(0, SY - 0.017, FZ, 0.024, 0.006, 0.014, 'gun', 0, 0, 0, 0, 0.001);
  for (const s of [-1, 1]) b.boxC(s * 0.0095, SY - 0.006, FZ, 0.004, 0.026, 0.012, 'gun', 0, 0, 0, 0, 0.001);
  b.boxC(0, SY - 0.009, FZ, 0.003, 0.018, 0.003, 'gun', 0, 0, 0, 0, 0);                            // post: tip on the sight line
  b.boxC(0, -0.024, FZ - 0.006, 0.008, 0.02, 0.018, 'gun', 0, 0, 0, 0, 0.002);                     // bayonet lug
  b.cyl(0, 0, -0.545, 0.0115, 0.0115, 0.05, 'gun', 0xffffff, H, 0, 0, 14);
  for (const a of [0.75, 1.57, 2.4]) b.boxC(Math.cos(a) * 0.0105, Math.sin(a) * 0.0105, -0.55, 0.004, 0.004, 0.03, 'poly', 0xffffff, 0, 0, 0, 0);
  b.cyl(0, 0, -0.5705, 0.0062, 0.0062, 0.002, 'poly', 0xffffff, H, 0, 0, 12);
  // flip-up rear sight (own group, pivot on the rail so it folds flat under an optic): clamp, tower, aperture ring, wings
  const rb = new Builder(), ry = 0.031;
  rb.boxC(0, 0.036 - ry, 0, 0.03, 0.01, 0.034, 'gun', 0, 0, 0, 0, 0.002);
  rb.boxC(0, 0.051 - ry, 0, 0.018, 0.022, 0.01, 'gun', 0, 0, 0, 0, 0.002);
  rb.add(new THREE.TorusGeometry(0.0068, 0.0018, 8, 22), 'gun', 0xffffff, mat4(0, SY - ry, 0));
  for (const s of [-1, 1]) rb.boxC(s * 0.0115, SY - 0.012 - ry, 0, 0.003, 0.024, 0.01, 'gun', 0, 0, 0, 0, 0.001);
  const rs = new THREE.Group(); rb.build(VM, rs, { cast: false }); rs.position.set(0, ry, RZ); g.add(rs);
  const rhb = new Builder(), HS = rifleHands(b, -0.002, lb, rhb, -0.25, [0.001, -0.064, 0.0445], [0.0185, -0.073, 0.14], [1, 0.02, 0.35]); // the AR trigger sits further ahead of the grip
  b.build(VM, g, { cast: false });
  const lh = leftHand(g, lb), rh = leftHand(g, rhb);
  // straight 30-round STANAG magazine
  const mag = new THREE.Group(), mb = new Builder();
  mb.boxC(0, -0.15, -0.06, 0.026, 0.18, 0.066, 'gunW', 0xffffff, 0, 0, 0, 0.004);
  for (const s of [-1, 1]) mb.boxC(s * 0.0135, -0.16, -0.06, 0.002, 0.14, 0.028, 'gunW', 0xffffff, 0, 0, 0, 0.001);
  mb.boxC(0, -0.243, -0.061, 0.031, 0.012, 0.074, 'poly', 0xffffff, 0, 0, 0, 0.004);
  mb.build(VM, mag, { cast: false }); mag.userData.prims = mb.prims; g.add(mag);
  return reloadRig({ g, mag, lh, rh, rs, mount: { y: 0.0325, cy: 0.084, z: -0.012 }, ubm: { y: -0.03, z: -0.245 }, magY0: 0, sightY: SY, rearZ: RZ, muzzle: new THREE.Vector3(0, 0, -0.575), eject: new THREE.Vector3(0.026, 0.006, 0.0),
    hip: [0.12, -0.135, -0.3], adsZ: -0.2, sprint: [0.07, -0.19, -0.28] }, HS.lw, { bolt: 'm4' });
}

// АКС-74У: AK receiver, short plum handguard, front sight block, cylindrical booster, skeleton folding stock.
// Rear flip sight sits on the dust cover (z=RZ); the left hand moves back onto the short handguard.
function buildSMG() {
  const g = new THREE.Group(), b = new Builder(), lb = new Builder(), SY = 0.07, RZ = 0.072, FZ = -0.322;
  b.boxC(0, 0, 0.03, 0.048, 0.07, 0.3, 'gun', 0, 0, 0, 0, 0.006);
  b.boxC(0, 0.04, 0.05, 0.044, 0.024, 0.25, 'gunW', 0, 0, 0, 0, 0.009);
  for (let i = 0; i < 6; i++) b.boxC(0, 0.0512, -0.03 + i * 0.026, 0.03, 0.0024, 0.005, 'gunW', 0, 0, 0, 0, 0.0009); // pressed ribs, ~1 mm proud
  b.boxC(0, 0.054, RZ, 0.03, 0.012, 0.03, 'gun', 0, 0, 0, 0, 0.002);                          // rear sight base
  for (const s of [-1, 1]) b.boxC(s * 0.009, SY - 0.004, RZ, 0.006, 0.016, 0.012, 'gun', 0, 0, 0, 0, 0.001);
  b.boxC(0, SY - 0.008, RZ, 0.012, 0.008, 0.008, 'gun', 0, 0, 0, 0, 0.001);
  b.boxC(0, 0.047, -0.128, 0.036, 0.03, 0.05, 'gun', 0, 0, 0, 0, 0.004);
  b.boxC(0, 0.038, -0.205, 0.036, 0.026, 0.12, 'plum', 0, 0, 0, 0, 0.008);                   // upper handguard
  b.boxC(0, -0.004, -0.2, 0.054, 0.054, 0.15, 'plum', 0, 0, 0, 0, 0.014);                    // lower handguard
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) b.boxC(s * 0.0275, -0.004, -0.255 + i * 0.03, 0.002, 0.028, 0.01, 'gun', 0, 0, 0, 0, 0.001);
  b.boxC(0, 0.012, FZ, 0.03, 0.05, 0.04, 'gun', 0, 0, 0, 0, 0.004);                           // front sight / gas block
  b.boxC(0, 0.046, FZ, 0.026, 0.026, 0.02, 'gun', 0, 0, 0, 0, 0.003);
  for (const s of [-1, 1]) b.boxC(s * 0.009, SY - 0.006, FZ, 0.004, 0.022, 0.014, 'gun', 0, 0, 0, 0, 0.001);
  b.boxC(0, SY - 0.009, FZ, 0.003, 0.018, 0.003, 'gun', 0, 0, 0, 0, 0);
  b.cyl(0, 0.004, -0.3, 0.011, 0.011, 0.08, 'gun', 0xffffff, H, 0, 0, 14);
  b.cyl(0, 0.004, -0.385, 0.019, 0.019, 0.075, 'gun', 0xffffff, H, 0, 0, 18);                // booster
  b.cyl(0, 0.004, -0.429, 0.0125, 0.019, 0.014, 'gun', 0xffffff, H, 0, 0, 18);
  b.cyl(0, 0.004, -0.437, 0.008, 0.008, 0.003, 'poly', 0xffffff, H, 0, 0, 12);
  b.boxC(0, -0.078, 0.13, 0.032, 0.108, 0.046, 'plum', 0xffffff, -0.3, 0, 0, 0.011);          // grip
  b.boxC(0, -0.052, 0.07, 0.007, 0.007, 0.075, 'gun', 0xffffff, 0, 0, 0, 0.002);
  b.boxC(0, -0.038, 0.105, 0.007, 0.03, 0.007, 'gun', 0xffffff, 0, 0, 0, 0.002);
  b.boxC(0, -0.04, 0.077, 0.005, 0.022, 0.006, 'gunW', 0xffffff, -0.25, 0, 0, 0.0015);
  const bb = new Builder();
  bb.boxC(0.027, 0.01, 0.06, 0.004, 0.016, 0.12, 'gunW', 0xffffff, 0, 0, 0.05, 0.0015);
  bb.cyl(0.036, 0.024, 0.0, 0.006, 0.006, 0.026, 'gunW', 0xffffff, 0, 0, H, 10);
  b.boxC(-0.026, 0.0, 0.07, 0.005, 0.022, 0.11, 'gun', 0xffffff, 0, 0, 0, 0.0015);
  b.boxC(0.0245, 0.016, 0.04, 0.003, 0.022, 0.06, 'poly', 0xffffff, 0, 0, 0, 0);
  // skeleton stock folded out: two struts and a butt plate
  for (const [y0, y1] of [[0.012, -0.004], [-0.03, -0.075]]) segm(b, [0, y0, 0.18], [0, y1, 0.43], 0.0055, 0.0055, 'gun', 0xffffff, 8);
  b.boxC(0, -0.04, 0.435, 0.03, 0.1, 0.012, 'gun', 0xffffff, 0, 0, 0, 0.004);
  b.boxC(0, -0.004, 0.18, 0.03, 0.04, 0.02, 'gun', 0xffffff, 0, 0, 0, 0.004);
  const rhb = new Builder(), HS = rifleHands(b, 0, lb, rhb, -0.205);
  b.build(VM, g, { cast: false });
  const lh = leftHand(g, lb), rh = leftHand(g, rhb);
  const mag = new THREE.Group(), mb = new Builder();
  for (let i = 0; i < 5; i++) mb.boxC(0, -0.035 - i * 0.034, -0.06 - i * i * 0.0045 - i * 0.008, 0.03, 0.04, 0.074, 'plum', 0xffffff, 0.11 * i, 0, 0, 0.004);
  mb.boxC(0, -0.2, -0.095, 0.034, 0.012, 0.08, 'poly', 0xffffff, 0.5, 0, 0, 0.004);
  mb.build(VM, mag, { cast: false }); mag.position.set(0, -0.02, 0); mag.userData.prims = mb.prims; g.add(mag);
  const boltG = new THREE.Group(); bb.build(VM, boltG, { cast: false }); g.add(boltG);
  const mount = { y: 0.074, cy: 0.104, z: 0.0 };
  return reloadRig({ g, mag, lh, rh, boltG, knob: new THREE.Vector3(0.036, 0.024, 0.0), mount, bracket: doveBracket(g, mount.z), ak: true, magY0: -0.02, sightY: SY, rearZ: RZ, muzzle: new THREE.Vector3(0, 0.004, -0.445), eject: new THREE.Vector3(0.03, 0.02, 0.04),
    hip: [0.12, -0.13, -0.29], adsZ: -0.2, sprint: [0.07, -0.19, -0.27] }, HS.lw, { rock: 0.38, bolt: 'ak' });
}

function buildPistol() {
  const g = new THREE.Group(), b = new Builder(), lb = new Builder(), SY = 0.046;
  const sb = new Builder();                                                    // the slide (recoils, locks back on empty)
  sb.boxC(0, 0.02, -0.035, 0.03, 0.034, 0.19, 'gun', 0xffffff, 0, 0, 0, 0.005);
  for (let i = 0; i < 7; i++) for (const s of [-1, 1]) sb.boxC(s * 0.0152, 0.02, 0.03 + i * 0.006, 0.002, 0.026, 0.0025, 'gunW', 0xffffff, 0, 0, 0, 0);
  b.cyl(0, 0.012, -0.06, 0.007, 0.007, 0.1, 'gunW', 0xffffff, H, 0, 0, 12);       // barrel, shows when the slide is back
  b.boxC(0, -0.006, -0.045, 0.028, 0.022, 0.15, 'poly', 0xffffff, 0, 0, 0, 0.006);
  b.boxC(0, -0.072, 0.035, 0.032, 0.115, 0.052, 'poly', 0xffffff, -0.25, 0, 0, 0.011);
  for (let i = 0; i < 6; i++) b.boxC(0, -0.05 - i * 0.015, 0.06 + i * 0.004, 0.034, 0.004, 0.008, 'gun', 0xffffff, -0.25, 0, 0, 0.001);
  b.boxC(0, -0.03, -0.035, 0.006, 0.006, 0.06, 'poly', 0xffffff, 0, 0, 0, 0.002);
  b.boxC(0, -0.022, -0.005, 0.005, 0.02, 0.006, 'gunW', 0xffffff, -0.2, 0, 0, 0.001);
  sb.boxC(0, SY - 0.004, 0.052, 0.022, 0.009, 0.01, 'gun', 0xffffff, 0, 0, 0, 0.001);
  sb.boxC(0, SY - 0.004, -0.118, 0.004, 0.01, 0.008, 'gun', 0xffffff, 0, 0, 0, 0.001);
  sb.cyl(0, 0.017, -0.131, 0.0065, 0.0065, 0.006, 'poly', 0xffffff, H, 0, 0, 12);
  sb.boxC(0.0155, 0.026, -0.02, 0.002, 0.012, 0.04, 'poly', 0xffffff, 0, 0, 0, 0); // ejection port
  b.boxC(-0.016, 0.003, 0.0, 0.004, 0.01, 0.03, 'gunW', 0xffffff, 0, 0, 0, 0.001); // slide stop
  // two-hand grip: right hand round the grip (centre (0,-0.072,0.035), raked 0.25 rad), index on the trigger, thumb high on the left;
  // the support hand cups it from the left: palm on the left panel, fingers wrapped over the right hand's fingers, thumb forward along the frame.
  const PF = [0, -Math.sin(0.25), -Math.cos(0.25)];
  const solid = [...b.prims, ...sb.prims];
  const PR = hand(b, { side: 'R', tag: 'pistolR', grip: solid, palm: [0.0185, -0.052, 0.036], fwd: PF, up: [1, 0.02, 0.12],
    curl: [[0.5, 0.8, 0.45], [1.6, 1.75, 0.9], [1.6, 1.75, 0.9], [1.6, 1.75, 0.9]], spread: -0.4,
    thumb: { dir: [-0.2, -0.5, -0.84], bend: [0.0, 0.12, 0.08] }, elbow: [0.14, -0.33, 0.48] });
  // the support hand wraps the shooting hand: a stand-in for its fingers and palm
  const rw = new THREE.Vector3().setFromMatrixPosition(PR.m), kn = PR.tips[1].clone().lerp(rw, 0.45);
  const proxy = [{ cap: [PR.tips[0].toArray(), PR.tips[3].toArray(), 0.011] }, { cap: [rw.toArray(), kn.toArray(), 0.02] }];
  const PL = hand(lb, { side: 'L', tag: 'pistolL', grip: [...solid, ...proxy], palm: [-0.02, -0.07, 0.04], fwd: PF, up: [-1, 0, 0.1],
    curl: [[1.5, 1.6, 0.8], [1.5, 1.6, 0.8], [1.5, 1.6, 0.8], [1.5, 1.6, 0.8]], spread: -0.5,
    thumb: { dir: [-0.15, -0.3, -0.94], bend: [0.0, 0.06, 0.06] }, elbow: [-0.2, -0.34, 0.48] });
  b.build(VM, g, { cast: false });
  const slide = new THREE.Group(); sb.build(VM, slide, { cast: false }); g.add(slide);
  const lh = leftHand(g, lb);
  const mag = new THREE.Group(), mb = new Builder();
  mb.boxC(0, -0.13, 0.055, 0.028, 0.02, 0.05, 'poly', 0xffffff, -0.25, 0, 0, 0.004);
  mb.build(VM, mag, { cast: false }); g.add(mag);
  // the full magazine the left hand carries in (body follows the grip's rake; witness holes; base plate)
  const pm = new THREE.Group(), pb = new Builder();
  pb.boxC(0, -0.076, 0.041, 0.021, 0.106, 0.033, 'gun', 0xffffff, -0.25, 0, 0, 0.003);
  for (let i = 0; i < 4; i++) pb.cyl(0.0107, -0.05 - i * 0.017, 0.035 + i * 0.0043, 0.0022, 0.0022, 0.002, 'poly', 0xffffff, 0, 0, H, 8);
  pb.boxC(0, -0.13, 0.055, 0.028, 0.02, 0.05, 'poly', 0xffffff, -0.25, 0, 0, 0.004);
  pb.build(VM, pm, { cast: false }); pm.userData.prims = pb.prims;
  return reloadRig({ g, mag, lh, slide, sightY: SY, rearZ: 0.052, muzzle: new THREE.Vector3(0, 0.017, -0.14), eject: new THREE.Vector3(0.02, 0.03, -0.02),
    hip: [0.065, -0.085, -0.47], adsZ: -0.34, sprint: [0.06, -0.2, -0.36] }, new THREE.Vector3().setFromMatrixPosition(PL.m).toArray(), { mag: pm, bolt: 'pistol', gy: 0.8, le: [-0.2, -0.34, 0.48], drop: [-0.08, -0.22, 0.03] });
}

// 9K38 Igla MANPADS on the right shoulder; the iron-sight frame sits at x=0 so ADS centres it
function buildIgla(rpg = false) {
  const g = new THREE.Group(), b = new Builder(), TX0 = 0.13;
  if (rpg) {
    b.cyl(TX0, 0, -0.25, 0.034, 0.034, 0.95, 'gun', 0xffffff, H, 0, 0, 16);
    for (const z of [-0.12, 0.12]) b.cyl(TX0, 0, z, 0.045, 0.045, 0.2, 'wood', 0x7a5232, H, 0, 0, 16);
    b.cyl(TX0, 0, 0.3, 0.034, 0.06, 0.12, 'gun', 0xffffff, H, 0, 0, 16);
    b.cyl(TX0, 0, -0.78, 0.03, 0.03, 0.16, 'pGreen', 0xffffff, H, 0, 0, 12);
    b.cyl(TX0, 0, -0.95, 0.045, 0.012, 0.22, 'pGreen', 0xffffff, H, 0, 0, 14);
    b.cyl(TX0, 0, -1.08, 0.012, 0.004, 0.06, 'gun', 0xffffff, H, 0, 0, 8);
  } else {
  b.cyl(TX0, 0, -0.32, 0.047, 0.047, 1.5, 'paint', 0x4b5a3a, H, 0, 0, 16);
  if (!rpg) { b.cyl(TX0, 0, 0.44, 0.06, 0.05, 0.06, 'gun', 0xffffff, H, 0, 0, 16);
  b.cyl(TX0, 0, -1.06, 0.052, 0.052, 0.05, 'gun', 0xffffff, H, 0, 0, 16); }
  b.cyl(TX0, 0, -1.12, 0.03, 0.046, 0.08, 'glass', 0, H, 0, 0, 16);
  for (const z of [-0.7, -0.15, 0.25]) b.cyl(TX0, 0, z, 0.05, 0.05, 0.02, 'gun', 0xffffff, H, 0, 0, 16);
  }
  b.boxC(TX0, -0.075, 0.06, 0.035, 0.11, 0.07, 'poly', 0xffffff, -0.2, 0, 0, 0.01);       // gripstock
  b.boxC(TX0, -0.05, -0.02, 0.03, 0.05, 0.12, 'gun', 0xffffff, 0, 0, 0, 0.008);
  b.cyl(TX0, -0.085, -0.2, 0.028, 0.028, 0.16, 'gun', 0xffffff, 0, 0, 0, 12);             // battery unit
  b.boxC(TX0 - 0.05, -0.01, -0.1, 0.04, 0.03, 0.1, 'poly', 0xffffff, 0, 0, 0, 0.006);
  // folding sight frame on the left of the tube (centre at x=0)
  const SY = 0.04;
  for (const [x, y, w, h] of [[0, SY + 0.028, 0.058, 0.0026], [0, SY - 0.028, 0.058, 0.0026], [-0.028, SY, 0.0026, 0.058], [0.028, SY, 0.0026, 0.058]]) b.boxC(x, y, -0.02, w, h, 0.003, 'gun', 0xffffff, 0, 0, 0, 0);
  b.boxC(0.06, SY - 0.03, -0.02, 0.09, 0.008, 0.008, 'gun', 0xffffff, 0, 0, 0, 0);
  b.boxC(0, SY + 0.006, -0.32, 0.004, 0.014, 0.004, 'gun', 0xffffff, 0, 0, 0, 0);
  b.boxC(0.06, SY - 0.03, -0.32, 0.09, 0.008, 0.008, 'gun', 0xffffff, 0, 0, 0, 0);
  // hands: right round the gripstock (raked 0.2 rad), left under the tube
  hand(b, { side: 'R', tag: 'iglaR', palm: [TX0 + 0.0195, -0.08, 0.075], fwd: [0, -Math.sin(0.2), -Math.cos(0.2)], up: [1, 0.02, 0.55],
    curl: [[0.5, 0.8, 0.45], [1.6, 1.75, 0.9], [1.6, 1.75, 0.9], [1.6, 1.75, 0.9]], spread: -0.4,
    thumb: { dir: [-0.3, -0.62, -0.72], bend: [0.1, 0.35, 0.3] }, elbow: [0.26, -0.36, 0.5] });
  hand(b, { side: 'L', tag: 'iglaL', palm: [TX0 - 0.006, -0.05, -0.4], fwd: [0.95, 0.2, -0.22], up: [0.05, -1, 0.06],
    curl: [[1.4, 1.5, 0.8], [1.45, 1.55, 0.8], [1.45, 1.55, 0.8], [1.45, 1.5, 0.8]], spread: -0.3,
    thumb: { dir: [-0.85, -0.35, -0.4], bend: [0.0, 0.15, 0.1] }, elbow: [-0.24, -0.38, 0.1] });
  b.build({ ...VM, glass: new THREE.MeshStandardMaterial({ color: 0x1a2a33, roughness: 0.05, metalness: 0.6 }) }, g, { cast: false });
  const mag = new THREE.Group(); g.add(mag);
  return { g, mag, sightY: SY, rearZ: -0.02, muzzle: new THREE.Vector3(TX0, 0, -1.15), eject: new THREE.Vector3(0, 0, 0),
    hip: [0.03, -0.075, -0.2], adsZ: -0.13, sprint: [0.08, -0.2, -0.15] };
}

// RPG-7: steel tube on the right shoulder, wooden heat guard, flared blast cone, trigger grip and front grip under the
// tube, iron sights on brackets at the left (sight line x=0). The PG-7V round shows as the warhead ahead of the muzzle;
// the reload rig carries a whole round (warhead, sustainer, booster) that the left hand slides in nose-last.
const RPG_TX = 0.06, RPG_MZ = -0.53;
function pg7(b, full) { // warhead (+ the tail that goes down the tube when `full`), base of the warhead taper at z = RPG_MZ
  const X = RPG_TX, ol = 0x4e5a36;
  b.cyl(X, 0, RPG_MZ - 0.03, 0.021, 0.0415, 0.06, 'paint', ol, H, 0, 0, 18);       // rear taper into the muzzle
  b.cyl(X, 0, RPG_MZ - 0.14, 0.0425, 0.0425, 0.16, 'paint', ol, H, 0, 0, 20);      // warhead body
  b.cyl(X, 0, RPG_MZ - 0.28, 0.0425, 0.014, 0.12, 'paint', ol, H, 0, 0, 20);       // ogive
  b.cyl(X, 0, RPG_MZ - 0.36, 0.0135, 0.007, 0.04, 'steel', 0xb8b8b0, H, 0, 0, 12); // piezo fuze
  b.cyl(X, 0, RPG_MZ - 0.218, 0.0428, 0.0428, 0.006, 'paint', 0x2f3622, H, 0, 0, 20); // seam band
  if (full) {
    b.cyl(X, 0, RPG_MZ + 0.12, 0.02, 0.02, 0.24, 'gun', 0xffffff, H, 0, 0, 14);      // sustainer motor with folded fins
    for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2; b.boxC(X + Math.cos(a) * 0.016, Math.sin(a) * 0.016, RPG_MZ + 0.2, 0.003, 0.003, 0.08, 'gun', 0xffffff, 0, 0, a); }
    b.cyl(X, 0, RPG_MZ + 0.32, 0.0195, 0.0195, 0.16, 'cloth', 0x8f7d5a, H, 0, 0, 14); // paper booster charge
  }
}
function buildRPG() {
  const g = new THREE.Group(), b = new Builder(), lb = new Builder(), X = RPG_TX, SY = 0.068;
  b.cyl(X, 0, -0.2, 0.0205, 0.0205, 0.66, 'gun', 0xffffff, H, 0, 0, 18);                        // tube z -0.53 .. 0.13
  b.cyl(X, 0, RPG_MZ + 0.008, 0.0245, 0.0245, 0.016, 'gun', 0xffffff, H, 0, 0, 18);             // muzzle ring
  b.cyl(X, 0, 0.21, 0.0215, 0.0215, 0.16, 'gun', 0xffffff, H, 0, 0, 18);
  b.cyl(X, 0, 0.36, 0.023, 0.05, 0.14, 'gun', 0xffffff, H, 0, 0, 20);                            // blast cone
  b.cyl(X, 0, 0.432, 0.051, 0.051, 0.006, 'gunW', 0xffffff, H, 0, 0, 20);
  b.cyl(X, 0, -0.01, 0.033, 0.033, 0.26, 'wood', 0x7a5232, H, 0, 0, 20);                        // heat guard
  for (const z of [-0.13, -0.06, 0.04, 0.11]) b.cyl(X, 0, z, 0.0334, 0.0334, 0.004, 'dark', 0x2a1e14, H, 0, 0, 20);
  for (const z of [-0.145, 0.125]) b.cyl(X, 0, z, 0.035, 0.035, 0.012, 'gun', 0xffffff, H, 0, 0, 20); // retaining bands
  // trigger group and grips (front grip ahead of the heat guard)
  b.boxC(X, -0.034, 0.02, 0.022, 0.03, 0.08, 'gun', 0, 0, 0, 0, 0.004);
  b.boxC(X, -0.082, 0.035, 0.03, 0.1, 0.044, 'plum', 0xffffff, -0.25, 0, 0, 0.01);               // trigger grip
  b.boxC(X, -0.055, -0.005, 0.006, 0.006, 0.06, 'gun', 0xffffff, 0, 0, 0, 0.002);                // trigger guard
  b.boxC(X, -0.044, 0.01, 0.005, 0.02, 0.006, 'gunW', 0xffffff, -0.2, 0, 0, 0.0015);             // trigger
  b.boxC(X, -0.03, -0.2, 0.02, 0.022, 0.04, 'gun', 0, 0, 0, 0, 0.004);
  b.boxC(X, -0.08, -0.195, 0.03, 0.09, 0.04, 'plum', 0xffffff, -0.12, 0, 0, 0.01);               // front grip
  // iron sights on the left: folding front post on a bracket, tangent rear leaf with a notch (eye relief ~0.28 m)
  const RZs = -0.06, FZs = -0.46;
  for (const zz of [FZs, RZs]) b.boxC((X - 0.02) / 2, 0.016, zz, X - 0.012, 0.007, 0.012, 'gun', 0, 0, 0, 0, 0.002);
  b.boxC(0, (0.014 + SY - 0.016) / 2, FZs, 0.0045, SY - 0.03, 0.007, 'gun', 0, 0, 0, 0, 0.0015);
  b.boxC(0, SY - 0.008, FZs, 0.0028, 0.016, 0.004, 'gun', 0, 0, 0, 0, 0);                         // post tip on the sight line
  b.boxC(0, (0.014 + SY - 0.009) / 2, RZs, 0.0045, SY - 0.023, 0.004, 'gun', 0, 0, 0, 0, 0.001);  // rear leaf stem
  b.boxC(0, SY - 0.0095, RZs, 0.018, 0.003, 0.004, 'gun', 0, 0, 0, 0, 0.0008);                    // notch bar
  for (const s of [-1, 1]) b.boxC(s * 0.0055, SY - 0.004, RZs, 0.007, 0.008, 0.004, 'gun', 0, 0, 0, 0, 0.001); // notch
  // hands: right on the trigger grip, left round the front grip
  const PF = [0, -Math.sin(0.25), -Math.cos(0.25)];
  hand(b, { side: 'R', tag: 'rpgR', palm: [X + 0.0175, -0.068, 0.042], fwd: PF, up: [1, 0.02, 0.12],
    curl: [[0.5, 0.8, 0.45], [1.6, 1.75, 0.9], [1.6, 1.75, 0.9], [1.6, 1.75, 0.9]], spread: -0.4,
    thumb: { dir: [-0.2, -0.5, -0.84], bend: [0.0, 0.12, 0.08] }, elbow: [X + 0.16, -0.36, 0.5] });
  const LF = [0, -Math.sin(0.12), -Math.cos(0.12)];
  const RL0 = hand(lb, { side: 'L', tag: 'rpgL', grip: b.prims, palm: [X - 0.0175, -0.075, -0.19], fwd: LF, up: [-1, 0.02, 0.1],
    curl: [[1.6, 1.75, 0.9], [1.6, 1.75, 0.9], [1.6, 1.75, 0.9], [1.6, 1.75, 0.9]], spread: -0.4,
    thumb: { dir: [-0.2, -0.5, -0.84], bend: [0.0, 0.2, 0.15] }, elbow: [X - 0.26, -0.4, 0.22] });
  b.build(VM, g, { cast: false });
  const lh = leftHand(g, lb);
  const mag = new THREE.Group(), mb = new Builder(); pg7(mb, false); mb.build(VM, mag, { cast: false }); g.add(mag);
  // reload rig: a whole round with the left hand cradling the warhead from below
  const outer = new THREE.Group(), rb = new Builder(), hb = new Builder(); pg7(rb, true);
  const WZ = RPG_MZ - 0.12;
  hand(hb, { side: 'L', tag: 'rocket', grip: rb.prims, palm: [X - 0.012, -0.0445, WZ + 0.02], fwd: [0.85, 0.35, -0.38], up: [0.25, -0.95, 0.05],
    curl: [[1.6, 1.7, 0.9], [1.6, 1.7, 0.9], [1.6, 1.7, 0.9], [1.6, 1.7, 0.9]], spread: -0.3,
    thumb: { dir: [-0.3, -0.55, -0.78], bend: [0.0, 0.25, 0.2] }, elbow: [X - 0.44, -0.3, WZ + 0.26] });
  const rocket = new THREE.Group(), rh = new THREE.Group(); rb.build(VM, rocket, { cast: false }); hb.build(VM, rh, { cast: false });
  outer.add(rocket, rh); outer.visible = false; g.add(outer);
  return { g, mag, lh, rk: { outer, rocket, le: new THREE.Vector3(X - 0.26, -0.4, 0.22), lw: new THREE.Vector3().setFromMatrixPosition(RL0.m), mz: new THREE.Vector3(X, 0, RPG_MZ) },
    sightY: SY, rearZ: -0.06, muzzle: new THREE.Vector3(X, 0, RPG_MZ - 0.38), eject: new THREE.Vector3(0, 0, 0),
    hip: [0.115, -0.105, -0.3], adsZ: -0.22, sprint: [0.07, -0.2, -0.2] };
}

// a left hand holding a small round from below-left (the RPG's carry grip scaled to the round): item built by `make(b)`
// around (cx, cy, cz) with radius `rad`; returned groups sit in `parent`'s space at the round's seated pose
function carryRig(parent, make, cx, cy, cz, rad) {
  const outer = new THREE.Group(), item = new THREE.Group(), hg = new THREE.Group(), ib = new Builder(), hb = new Builder();
  make(ib); ib.build(VM, item, { cast: false });
  const w = [cx - 0.08, cy - rad - 0.06, cz + 0.08];
  hand(hb, { side: 'L', tag: 'carry', grip: ib.prims, palm: [cx - rad * 0.3, cy - rad - 0.002, cz + 0.012], fwd: [0.85, 0.35, -0.38], up: [0.25, -0.95, 0.05],
    curl: [[1.6, 1.7, 0.9], [1.6, 1.7, 0.9], [1.6, 1.7, 0.9], [1.6, 1.7, 0.9]], spread: -0.4,
    thumb: { dir: [-0.3, -0.55, -0.78], bend: [0.0, 0.25, 0.2] }, elbow: [w[0] - 0.36, w[1] - 0.24, w[2] + 0.2] });
  hb.build(VM, hg, { cast: false });
  outer.add(item, hg); outer.visible = false; parent.add(outer);
  return { outer, item, hand: hg };
}
// rounds for the underbarrels: 40x46 (M203), VOG-25 (GP-25), 12-gauge shells (Masterkey)
function ubRigs(U) {
  { const u = U.gl, zc = u.Z + u.L / 2 - 0.05, Y = u.Y;
    const round = (b) => { b.cyl(0, Y, zc + 0.03, 0.0195, 0.0195, 0.04, 'steel', 0xa89060, H, 0, 0, 18); b.cyl(0, Y, zc - 0.018, 0.0195, 0.0195, 0.056, 'paint', 0x6b6a3a, H, 0, 0, 18);
      b.add(new THREE.SphereGeometry(0.0195, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), 'paint', 0x6b6a3a, mat4(0, Y, zc - 0.046, -H, 0, 0)); };
    u.rig = carryRig(u.g, round, 0, Y, zc, 0.02);
    const cr = new THREE.Group(), cb = new Builder(); round(cb); cb.build(VM, cr, { cast: false }); cr.visible = false; u.barrel.add(cr); u.chambered = cr; }
  { const u = U.gp, zc = u.Z - u.L / 2 + 0.06, Y = u.Y;
    const vog = (b) => { b.cyl(0, Y, zc + 0.012, 0.0198, 0.0198, 0.07, 'paint', 0x2d3226, H, 0, 0, 18); b.cyl(0, Y, zc - 0.032, 0.0198, 0.011, 0.024, 'paint', 0x2d3226, H, 0, 0, 18);
      b.cyl(0, Y, zc - 0.049, 0.011, 0.006, 0.012, 'steel', 0xb0b0a8, H, 0, 0, 12); for (let i = 0; i < 3; i++) b.cyl(0, Y, zc + 0.03 + i * 0.01, 0.0202, 0.0202, 0.003, 'steel', 0xb89a5a, H, 0, 0, 18); };
    u.rig = carryRig(u.g, vog, 0, Y, zc, 0.02); }
  { const u = U.shotgun, zc = 0.045, Y = -0.042;
    const shell = (b) => { b.cyl(0, Y, zc - 0.006, 0.0104, 0.0104, 0.056, 'paint', 0x8a2a20, H, 0, 0, 14); b.cyl(0, Y, zc + 0.028, 0.0108, 0.0108, 0.014, 'steel', 0xb89a5a, H, 0, 0, 14); };
    u.rig = carryRig(u.g, shell, 0, Y, zc, 0.0105); }
}

// left arm that winds up and lobs the grenade (pivot at the shoulder, arm points along -z)
function buildThrowArm() {
  const pivot = new THREE.Group(), b = new Builder();
  // left hand palm-up under the grenade, fingers and thumb closed round it; sleeve back to the elbow, upper arm to the shoulder pivot
  hand(b, { side: 'L', tag: 'nade', palm: [0.04, 0.018, -0.548], fwd: [0.02, 0.12, -1], up: [0, -1, 0.1], grip: [{ cap: [[0.04, 0.05, -0.55], [0.04, 0.05, -0.55], 0.031] }],
    curl: [[1.5, 1.6, 0.8], [1.5, 1.6, 0.8], [1.5, 1.6, 0.8], [1.5, 1.6, 0.8]], spread: 0.2,
    thumb: { dir: [-0.7, -0.6, -0.4], bend: [0.1, 0.3, 0.25] }, elbow: [0.012, -0.01, -0.24] });
  upperArm(b, [0.012, -0.01, -0.24], [0, 0, 0.02]);
  b.build(VM, pivot, { cast: false });
  const nade = new THREE.Group(), nb = new Builder();
  nb.sphere(0, 0, 0, 0.031, 'pOlive', 0xffffff, 1, 1.15, 1, 14);
  nb.cyl(0, 0.042, 0, 0.009, 0.009, 0.022, 'gunW', 0xffffff, 0, 0, 0, 10);
  nb.boxC(0.012, 0.03, 0, 0.006, 0.05, 0.012, 'gunW', 0xffffff, 0, 0, 0.25, 0.002);
  nb.build(M, nade, { cast: false });
  nade.position.set(0.04, 0.05, -0.55); pivot.add(nade);
  pivot.position.set(-0.2, -0.3, 0.12);
  return { pivot, nade };
}
// sleeve-only upper arm between two points (elbow ball + tapered tube)
function upperArm(b, A, B) {
  const a = new THREE.Vector3(...A), c = new THREE.Vector3(...B), d = c.clone().sub(a), L = d.length();
  const q = new THREE.Quaternion().setFromUnitVectors(UP, d.normalize());
  b.add(new THREE.CylinderGeometry(0.056, 0.05, L, 16, 1, true), 'sleeve', 0xffffff, new THREE.Matrix4().compose(a.clone().addScaledVector(d, L / 2), q, new THREE.Vector3(1.1, 1, 0.9)));
  b.add(new THREE.SphereGeometry(0.051, 14, 10), 'sleeve', 0xffffff, new THREE.Matrix4().compose(a, q, new THREE.Vector3(1.1, 1, 0.9)));
}

// right arm with a combat knife for melee slashes: hammer grip, blade out of the thumb side, angled 45 deg up-forward
function buildKnifeArm() {
  const pivot = new THREE.Group(), b = new Builder();
  const k = new THREE.Vector3(0, Math.SQRT1_2, -Math.SQRT1_2), Hc = new THREE.Vector3(-0.045, 0.01, -0.53), at = (t) => Hc.clone().addScaledVector(k, t);
  hand(b, { side: 'R', tag: 'knife', palm: [-0.032, 0.0, -0.508], fwd: [0, -Math.SQRT1_2, -Math.SQRT1_2], up: [1, 0, 0], curl: 'fist', spread: -0.6,
    grip: [{ box: [Hc.toArray(), [0.011, 0.014, 0.055], [Math.PI / 4, 0, 0]] }], elbow: [-0.015, 0.0, -0.215] }); // fist round the handle, thumb over the fingers
  upperArm(b, [-0.015, 0.0, -0.215], [0, 0, 0.02]);
  const along = (t, w, h, len, key, col = 0xffffff) => b.add(rbox(w, h, len, Math.min(0.004, Math.min(w, h) * 0.3)), key, col,
    new THREE.Matrix4().compose(at(t), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), k), new THREE.Vector3(1, 1, 1)));
  along(0, 0.022, 0.028, 0.11, 'poly');                    // handle
  along(0.062, 0.05, 0.014, 0.012, 'gun');                 // guard
  along(0.145, 0.006, 0.03, 0.16, 'gunW');                 // blade
  along(0.232, 0.005, 0.016, 0.02, 'gunW');                // tip
  b.build(VM, pivot, { cast: false });
  pivot.position.set(0.24, -0.3, 0.1);
  return { pivot };
}

// piecewise smooth keyframes [[t, v], ...]
function keys(k, t) {
  if (t <= k[0][0]) return k[0][1];
  for (let i = 1; i < k.length; i++) if (t <= k[i][0]) { const [t0, a] = k[i - 1], [t1, b] = k[i]; return a + (b - a) * smooth((t - t0) / (t1 - t0)); }
  return k[k.length - 1][1];
}

const _sh = new THREE.Vector3(), _hd = new THREE.Vector3(), _aq = new THREE.Quaternion(), _aq2 = new THREE.Quaternion(), _ae = new THREE.Euler(), _av1 = new THREE.Vector3(), _av2 = new THREE.Vector3(), _ZA = new THREE.Vector3(0, 0, 1), _XA = new THREE.Vector3(1, 0, 0);
// Swing an arm (group whose geometry has its wrist at `wr` and elbow at `el`, group-local) about the elbow so the wrist
// lands on `to`; the elbow slides along the arm by the length difference. A translated arm drags its whole sleeve toward
// the camera; a swung one keeps the shoulder end where it was (off screen).
function armTo(g, el, wr, to) {
  const a = _av1.subVectors(wr, el), b = _av2.subVectors(to, el);
  _aq.setFromUnitVectors(a.normalize(), b.normalize());
  g.quaternion.copy(_aq);
  g.position.copy(to).sub(_av1.copy(wr).applyQuaternion(_aq));
}
function keysV(k, t) { return [0, 1, 2].map(i => keys(k.map(([tt, v]) => [tt, v[i]]), t)); }
// orient an arm group (origin at shoulder, hand along -z at distance len) so its hand lands on `hand`
function aimArm(pivot, sh, hand, roll, len) {
  _sh.fromArray(sh); _hd.fromArray(hand).sub(_sh);
  const d = _hd.length();
  pivot.rotation.order = 'YXZ';
  pivot.position.copy(_sh);
  pivot.rotation.set(Math.atan2(_hd.y, Math.hypot(_hd.x, _hd.z)), Math.atan2(-_hd.x, -_hd.z), roll);
  pivot.scale.set(1, 1, clamp(d / len, 0.6, 1.4));
}

// snd = gun sound class (audio.js GUNS), far = name enemies pass to play() for that weapon at a distance
const DEF = {
  m4: { name: 'M4A1', mag: 30, reserve: 270, rate: 0.08, auto: true, dmg: 31, force: 6, snd: 'm4', far: 'm4_far', tracer: 3, spreadHip: 0.026, spreadAds: 0.0022, kick: 0.0088, reload: [1.95, 2.4] },
  ak: { name: 'AK-74M', mag: 30, reserve: 270, rate: 0.1, auto: true, dmg: 34, force: 6, snd: 'ak', far: 'ak_far', tracer: 3, spreadHip: 0.028, spreadAds: 0.0025, kick: 0.0105, reload: [2.0, 2.45] },
  ak12: { name: 'AK-12', mag: 30, reserve: 270, rate: 0.086, auto: true, dmg: 33, force: 6, snd: 'ak12', far: 'ak12_far', tracer: 3, spreadHip: 0.025, spreadAds: 0.002, kick: 0.0094, reload: [1.9, 2.35] },
  smg: { name: 'АКС-74У', mag: 30, reserve: 240, rate: 0.068, auto: true, dmg: 26, force: 5, snd: 'smg', far: 'smg_far', tracer: 3, spreadHip: 0.02, spreadAds: 0.0045, kick: 0.0082, reload: [1.75, 2.15], move: 1.06 },
  pistol: { name: 'M1911', mag: 8, reserve: 56, rate: 0.14, auto: false, dmg: 36, force: 4, snd: 'pistol', far: 'pistol_far', spreadHip: 0.02, spreadAds: 0.004, kick: 0.016, reload: [1.5, 1.8] },
  pkm: { name: 'PKM', mag: 100, reserve: 200, rate: 0.085, auto: true, dmg: 40, force: 7, snd: 'pkm', far: 'pkm_far', tracer: 2, spreadHip: 0.045, spreadAds: 0.006, kick: 0.012, reload: [4.6, 5.0], move: 0.86 },
  svd: { name: 'СВД', mag: 10, reserve: 40, rate: 0.32, auto: false, dmg: 160, force: 10, snd: 'svd', far: 'svd_far', spreadHip: 0.05, spreadAds: 0.0004, kick: 0.034, reload: [2.6, 3.0], adsFov: 22 },
  saiga: { name: 'Сайга-12', mag: 8, reserve: 40, rate: 0.26, auto: false, pellets: 9, dmg: 22, force: 9, snd: 'saiga', far: 'saiga_far', spreadHip: 0.065, spreadAds: 0.05, kick: 0.032, reload: [2.6, 3.0] },
  rpg: { name: 'РПГ-7', mag: 1, reserve: 3, rate: 1.0, auto: false, launcher: true, kind: 'rpg', dmg: 0, force: 0, snd: 'rocket', spreadHip: 0, spreadAds: 0, kick: 0.035, reload: [2.8, 2.8] },
  igla: { name: '9K38 «Игла»', mag: 1, reserve: 1, rate: 1.2, auto: false, launcher: true, dmg: 0, force: 0, snd: 'rocket', spreadHip: 0, spreadAds: 0, kick: 0.03, reload: [3.0, 3.0] },
};
// underbarrels: toggled with X on a primary that carries one; ammo lives in WP.ub
const UBDEF = {
  gl: { name: 'M203 榴弹', mag: 1, reserve: 3, rate: 0.6, auto: false, gl: true, dmg: 0, force: 0, snd: 'gl', spreadHip: 0, spreadAds: 0, kick: 0.03, reload: [2.1, 2.1], ub: true },
  gp: { name: 'ГП-25 榴弹', mag: 1, reserve: 3, rate: 0.6, auto: false, gl: true, dmg: 0, force: 0, snd: 'gl', spreadHip: 0, spreadAds: 0, kick: 0.03, reload: [2.2, 2.2], ub: true },
  shotgun: { name: 'M26 霰弹', mag: 4, reserve: 8, rate: 0.75, auto: false, pellets: 8, dmg: 21, force: 8, snd: 'ubsg', spreadHip: 0.06, spreadAds: 0.045, kick: 0.03, reload: [2.2, 2.6], ub: true },
};
// default attachments (starting M4 has a red dot; rack weapons are plain) and plausible random sets for drops
const ATT0 = { m4: { optic: 'reddot', under: null }, ak12: { optic: 'reddot', under: null }, svd: { optic: 'pso', under: null } };
const NOATT = { optic: 'iron', under: null };
const ROLL = {
  m4: [[['reddot', 4], ['holo', 3], ['x2', 3], ['iron', 1]], [[null, 5], ['gl', 3], ['shotgun', 2]]],
  ak: [[['iron', 5], ['reddot', 2], ['holo', 1], ['x2', 2]], [[null, 6], ['gl', 4]]],
  ak12: [[['reddot', 3], ['holo', 3], ['x2', 3], ['iron', 1]], [[null, 5], ['gl', 3], ['shotgun', 2]]],
  smg: [[['iron', 5], ['reddot', 3], ['holo', 2]], [[null, 1]]],
  saiga: [[['iron', 6], ['reddot', 2], ['holo', 2]], [[null, 1]]],
};
function wpick(list) { let t = 0; for (const [, w] of list) t += w; let r = Math.random() * t; for (const [v, w] of list) if ((r -= w) <= 0) return v; return list[0][0]; }
export function rollAtt(key) {
  const R = ROLL[key]; if (!R) return { ...(ATT0[key] || NOATT) };
  return { optic: wpick(R[0]), under: wpick(R[1]) };
}
G.rollAtt = rollAtt;

export function initWeapon() {
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.01, 10);
  scene.add(cam);
  WP.scene = scene; WP.cam = cam;
  WP.hemi = new THREE.HemisphereLight(0xdde6ef, 0x5d636a, 0.55); scene.add(WP.hemi);
  WP.sun = new THREE.DirectionalLight(0xfff1e2, 1.6); scene.add(WP.sun); scene.add(WP.sun.target);
  WP.fill = new THREE.PointLight(0xbcd2ff, 0.25, 1.6, 2); WP.fill.position.set(-0.37, 0.34, 0.15); cam.add(WP.fill);
  WP.flashLight = new THREE.PointLight(0xffb060, 0, 2.5, 2); scene.add(WP.flashLight);
  const root = new THREE.Group(); cam.add(root);
  WP.root = root;
  VM = vmMats();
  WP.models = { m4: buildM4(), ak: buildAK({ ub: true }), ak12: buildAK({ rail: true, ub: true }), smg: buildSMG(), pistol: buildPistol(), igla: buildIgla(), rpg: buildRPG(), pkm: buildPKM(), svd: buildAK({ ext: 0.24, barrel: 0.009, mag: 'short', scope: true }), saiga: buildAK({ ext: -0.06, barrel: 0.016, muzR: 0.022, mag: 'box' }) };
  for (const m of Object.values(WP.models)) { m.g.visible = false; root.add(m.g); }
  WP.attm = buildAttachments(VM); root.add(WP.attm.scope); ubRigs(WP.attm.ub);
  WP.throwArm = buildThrowArm(); WP.throwArm.pivot.visible = false; cam.add(WP.throwArm.pivot);
  WP.knife = buildKnifeArm(); WP.knife.pivot.visible = false; cam.add(WP.knife.pivot);
  // muzzle flash
  const fmat = new THREE.MeshBasicMaterial({ map: TEX.flash, color: new THREE.Color(6, 3.6, 1.6), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const fm = new THREE.Group();
  const p1 = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.2), fmat); fm.add(p1);
  for (let k = 0; k < 2; k++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.11), fmat); p.rotation.set(0, H, k * H); p.position.z = -0.08; fm.add(p); }
  fm.visible = false; WP.flash = fm;
  // shells
  WP.shells = [];
  const sg = new THREE.CylinderGeometry(0.0045, 0.0045, 0.035, 8); sg.rotateZ(H);
  const sm = new THREE.MeshStandardMaterial({ color: 0xb08a3c, metalness: 1, roughness: 0.32 });
  for (let i = 0; i < 12; i++) { const m = new THREE.Mesh(sg, sm); m.visible = false; scene.add(m); WP.shells.push({ m, v: new THREE.Vector3(), t: 9 }); }
  WP.shellI = 0;
  Object.assign(WP, {
    cur: 'm4', st: {}, cool: 0, reloadT: -1, reloadDur: 2.3, flashT: 0, kick: 0,
    swayX: 0, swayY: 0, sprintT: 0, adsT: 0, shotN: 0, bloom: 0, hidden: false,
    heat: 0, overheated: false, dCool: 0, sw: null, throwT: -1, nades: 3, meleeT: -1, togT: -1, ubOn: false, tb: null,
  });
  resetWeapons();
  equip(WP.prim, true);
  // ammo/reserve follow the active mode: the underbarrel's rounds while it is selected
  const ubA = () => WP.ubOn && WP.ub && WP.cur === WP.prim;
  Object.defineProperty(WP, 'ammo', { get: () => (ubA() ? WP.ub.ammo : WP.st[WP.cur].ammo), set: (v) => { if (ubA()) WP.ub.ammo = v; else WP.st[WP.cur].ammo = v; } });
  Object.defineProperty(WP, 'reserve', { get: () => (ubA() ? WP.ub.reserve : WP.st[WP.cur].reserve), set: (v) => { if (ubA()) WP.ub.reserve = v; else WP.st[WP.cur].reserve = v; } });
}

export function resetWeapons() {
  // every level starts with the Delta loadout: M4A1 (red dot) + M1911; enemy guns (AK, PKM, ...) are picked up from the dead
  WP.st = { m4: { ammo: DEF.m4.mag, reserve: DEF.m4.reserve }, pistol: { ammo: DEF.pistol.mag, reserve: DEF.pistol.reserve } };
  for (const k of Object.keys(DEF)) if (!WP.st[k]) WP.st[k] = { ammo: 0, reserve: 0 };
  WP.att = { m4: { ...ATT0.m4 } }; WP.ub = null; WP.ubOn = false; WP.togT = -1; WP.tb = null;
  WP.cool = WP.dCool = WP.adsT = WP.bloom = WP.kick = WP.sprintT = WP.flashT = WP.swayX = WP.swayY = 0;
  WP.hasIgla = false; WP.prim = 'm4'; WP.launch = null;
  WP.nades = 3; WP.reloadT = -1; WP.sw = null; WP.throwT = -1; WP.meleeT = -1; WP.heat = 0; WP.overheated = false;
  if (WP.models) equip(WP.prim, true);
}
// the active weapon definition (the underbarrel's while it is selected)
export function curDef() { return WP.ubOn && WP.ub && WP.cur === WP.prim ? WP.ub.def : DEF[WP.cur]; }
export function attOf(id) { return WP.att[id] || ATT0[id] || NOATT; }
// ADS field of view of the current weapon (optic magnification)
export function adsFov() { const m = WP.m; return m && m.adsFov && WP.cur === WP.prim ? m.adsFov : DEF[WP.cur].adsFov || 54; }

function equip(id, instant) {
  for (const [k, m] of Object.entries(WP.models)) m.g.visible = k === id;
  WP.cur = id; WP.m = WP.models[id];
  if (WP.attm && WP.m.mount !== undefined) fitAttachments(WP.attm, WP.m, attOf(id));
  WP.m.g.add(WP.flash); WP.flash.position.copy(WP.m.muzzle);
  if (!instant) play('magin', { vol: 0.35, rev: 0 });
}
export function giveIgla() { WP.hasIgla = true; WP.launch = 'igla'; WP.st.igla = { ammo: 1, reserve: 2 }; switchTo('igla'); }
export const WDEF = DEF;
G.weaponDef = (key) => DEF[key];
// pick up / swap a weapon: long guns replace the primary slot (with their attachments), launchers the third slot
export function giveWeapon(id, ammo, reserve, att) {
  const D = DEF[id]; if (!D) return;
  WP.st[id] = { ammo: ammo ?? D.mag, reserve: reserve ?? D.reserve };
  if (D.launcher) { WP.launch = id; if (id === 'igla') WP.hasIgla = true; }
  else if (id !== 'pistol') {
    WP.prim = id; WP.att[id] = { ...(att || ATT0[id] || NOATT) };
    const m = WP.models[id], u = WP.att[id].under && m.ubm ? WP.att[id].under : null;
    WP.att[id].under = u;
    WP.ub = u ? { kind: u, def: UBDEF[u === 'gl' && m.ak ? 'gp' : u], ammo: UBDEF[u].mag, reserve: UBDEF[u].reserve } : null;
    WP.ubOn = false;
    if (WP.cur === id) equip(id, true); // same model, new attachments
  }
  WP.sw = null; switchTo(id);
}
export function switchTo(id) {
  if (!id) return;
  if (DEF[id].launcher && WP.launch !== id) return;
  if (!DEF[id].launcher && id !== 'pistol' && id !== WP.prim) return;
  if (id === WP.cur && !WP.sw) return;
  if (WP.sw && WP.sw.to === id) return;
  WP.reloadT = -1; WP.ubOn = false; WP.togT = -1;
  WP.sw = { t: 0, to: id, swapped: false };
  play('rustle', { vol: 0.25, rev: 0 });
}
// X: switch between the rifle and its underbarrel
export function toggleUB() {
  if (!WP.ub || WP.cur !== WP.prim || WP.sw || WP.throwT >= 0 || WP.meleeT >= 0 || WP.togT >= 0) return false;
  WP.reloadT = -1; WP.togT = 0; WP.togDone = false;
  play('rustle', { vol: 0.3, rev: 0, rate: 1.5 }); play('dry', { vol: 0.35, rev: 0, rate: 0.7, delay: 0.12 });
  return true;
}
export function busy() { return !!WP.sw || WP.throwT >= 0 || WP.reloadT >= 0 || WP.meleeT >= 0 || WP.togT >= 0; }

const _o = new THREE.Vector3(), _d = new THREE.Vector3(), _r = new THREE.Vector3(), _u = new THREE.Vector3(), _mz = new THREE.Vector3();

function hitResult(hit, dir, dmg, force, heavy = false) {
  if (!hit) return 0;
  const e = hit.ent;
  if (e && e.hurt) {
    G.stats.hits++;
    if (!heavy && e.armor && !e.faction) dmg *= e.armor;                 // vehicles: rifle rounds do a fraction; the DShK does full damage
    if (e.isHelo && !heavy) { e.hurt(dmg, dir, hit.part, hit.joint, { force, point: hit.point }); G.fx.impact(hit.point, hit.normal, 'metal'); return 0; } // armour: sparks + hint, no hit marker
    const killed = e.hurt(dmg, dir, hit.part, hit.joint, { force, point: hit.point, heavy });
    G.fx.impact(hit.point, hit.normal, e.faction ? 'flesh' : 'metal');
    if (e.faction === 'us') return 0;
    if (e.faction || e.isSled || e.isHind || (e.isHelo && heavy)) play(killed ? 'kill' : 'hit', { vol: 0.45, rev: 0, noSlow: true });
    return killed ? 2 : 1;
  }
  G.fx.impact(hit.point, hit.normal, hit.mat);
  if (hit.box && (hit.mat === 'metal' || hit.mat === 'wood' || hit.mat === 'concrete' || hit.mat === 'rock' || hit.mat === 'ore')) G.fx.decal(hit.point, hit.normal, hit.mat === 'metal' ? 0.07 : 0.09, hit.mat);
  if (Math.random() < 0.5) impactSnd(hit.mat, hit.point, 0.5, 3);
  return 0;
}

export function muzzleWorld(out) {
  const cam = G.camera, a = WP.adsT, ub = WP.ubOn && WP.cur === WP.prim;
  _r.set(1, 0, 0).applyQuaternion(cam.quaternion);
  _u.set(0, 1, 0).applyQuaternion(cam.quaternion);
  cam.getWorldDirection(_d);
  return out.copy(cam.position).addScaledVector(_d, WP.cur === 'pistol' ? 0.45 : WP.cur === 'igla' ? 1.2 : ub ? 0.6 : 0.75).addScaledVector(_r, lerp(0.12, 0, a)).addScaledVector(_u, lerp(-0.12, -0.06, a) - (ub ? 0.07 : 0));
}

export function fireWeapon(player) {
  const W = WP, D = curDef();
  if (D.launcher || D.gl) {
    W.ammo--; W.cool = D.rate; W.kick = D.gl ? 1.2 : 1.6;
    const cam = G.camera; cam.getWorldDirection(_d);
    muzzleWorld(_mz);
    if (D.gl) { // 40 mm grenade: slow round on a ballistic arc, explodes on impact once armed
      _d.addScaledVector(_u, 0.035).normalize();
      fireGL(_mz.clone(), _d.clone().multiplyScalar(44).add(_o.set(player.vel.x, 0, player.vel.z + (player.carryZ || 0))));
      player.recoil(D.kick, (Math.random() - 0.5) * 0.01); player.addShake(0.12);
      W.flashT = 0.03; gunShot('gl', { self: true, vol: 0.9 });
      G.fx.alpha.spawn(_mz.x, _mz.y, _mz.z, 0, 0.3, 0, { life: 1.0, size: 0.12, grow: 4, c: [0.85, 0.85, 0.85], alpha: 0.35, wind: 0.6 });
      if (G.onPlayerShot) G.onPlayerShot(cam.position, _d);
      return;
    }
    if (D.kind === 'rpg') fireRocket(_mz.clone(), _d.clone().add(_r.set(rr(-0.012, 0.012), rr(-0.008, 0.012), rr(-0.012, 0.012))).normalize(), { speed: 62, owner: 'player' });
    else if (G.onLaunch) G.onLaunch(_mz.clone(), _d.clone());
    player.recoil(D.kick, 0); player.addShake(0.25);
    G.fx.alpha.spawn(_mz.x, _mz.y, _mz.z, 0, 0.5, 0, { life: 1.6, size: 0.5, grow: 5, c: [0.85, 0.85, 0.85], alpha: 0.5, wind: 0.6 });
    const back = _o.copy(cam.position).addScaledVector(_d, -1.2);
    for (let i = 0; i < 6; i++) G.fx.alpha.spawn(back.x, back.y, back.z, -_d.x * 6 + (Math.random() - 0.5) * 2, 0.5, -_d.z * 6 + (Math.random() - 0.5) * 2, { life: 1.4, size: 0.6, grow: 4, c: [0.8, 0.8, 0.8], alpha: 0.45, wind: 0.6 });
    play('rocket', { vol: 1.2, rev: 0.3, prio: true });
    return;
  }
  W.ammo--; W.cool = D.rate; W.shotN++; G.stats.shots++; if (!D.ub) W.cyc = 0;
  const cam = G.camera;
  cam.getWorldDirection(_d);
  const spread = lerp(D.spreadHip, D.spreadAds, W.adsT) + W.bloom * lerp(0.03, 0.006, W.adsT) + (player.moving ? lerp(0.02, 0.006, W.adsT) : 0);
  _r.set(1, 0, 0).applyQuaternion(cam.quaternion); _u.set(0, 1, 0).applyQuaternion(cam.quaternion);
  const base = _o.copy(_d);
  let hit = null, best = 0;
  for (let k = 0; k < (D.pellets || 1); k++) {
    _d.copy(base);
    const a = Math.random() * 6.28, m = Math.sqrt(Math.random()) * spread;
    _d.addScaledVector(_r, Math.cos(a) * m).addScaledVector(_u, Math.sin(a) * m).normalize();
    const h = raycast(cam.position, _d, D.pellets ? 120 : 500, null, { factionSkip: 'us', noCorpse: true });
    const res = hitResult(h, _d, D.dmg, D.force);
    best = Math.max(best, res); if (!hit) hit = h;
  }
  if (best && G.hud) G.hud.hitmarker(best === 2);
  muzzleWorld(_mz);
  const end = hit ? hit.point : _o.copy(cam.position).addScaledVector(_d, 300);
  if (D.tracer && W.shotN % D.tracer === 0) G.fx.tracer(_mz, end, { start: 2.5, width: 0.022 });
  G.fx.alpha.spawn(_mz.x, _mz.y, _mz.z, 0, 0.4, 0, { life: 0.6, size: 0.05, grow: 6, c: [0.8, 0.8, 0.8], alpha: 0.18, wind: 0.8 });
  G.fx.flash(_mz, 0xffb060, 9, 7, 0.05);
  W.flashT = 0.045; W.kick = Math.min(1.6, W.kick + (W.cur === 'pistol' ? 1.3 : 1)); W.bloom = Math.min(1, W.bloom + 0.18);
  player.recoil(D.kick + Math.random() * 0.004 * (1 - W.adsT * 0.5), (Math.random() - 0.5) * 0.007);
  gunShot(D.snd, { self: true, vol: D.ub ? 0.8 : W.cur === 'pistol' ? 0.78 : 0.86 });
  if (D.ub) play('pump', { vol: 0.4, rev: 0, delay: 0.32 }); else ejectShell();
  if (G.onPlayerShot) G.onPlayerShot(cam.position, _d);
}
export const fireRifle = fireWeapon;

export function fireDShK(player) {
  const W = WP, Dk = T.dshk;
  W.dCool = 0.095; G.stats.shots++; W.shotN++;
  W.heat = Math.min(1, W.heat + 0.032);
  if (W.heat >= 1) { W.overheated = true; play('dry', { vol: 0.7 }); }
  const cam = G.camera;
  cam.getWorldDirection(_d);
  const spread = 0.006 + W.bloom * 0.006;
  _r.set(1, 0, 0).applyQuaternion(cam.quaternion); _u.set(0, 1, 0).applyQuaternion(cam.quaternion);
  const a = Math.random() * 6.28, m = Math.sqrt(Math.random()) * spread;
  _d.addScaledVector(_r, Math.cos(a) * m).addScaledVector(_u, Math.sin(a) * m).normalize();
  const hit = raycast(cam.position, _d, 900, null, { factionSkip: 'us', noCorpse: true });
  const res = hitResult(hit, _d, 110, 16, true);
  if (res && G.hud) G.hud.hitmarker(res === 2);
  Dk.pitch.localToWorld(_mz.copy(Dk.muzzleLocal));
  const end = hit ? hit.point : _o.copy(cam.position).addScaledVector(_d, 600);
  if (W.shotN % 2 === 0) G.fx.tracer(_mz, end, { start: 1, width: 0.045, speed: 520, len: 5 });
  G.fx.muzzle(_mz, _d, 2.2, W.shotN % 2 ? 0 : 0.4); // a 10-round-a-second gun: thin smoke every other shot, or the wind folds it back over the sights
  G.fx.flash(_mz, 0xffa050, 14, 9, 0.05);
  W.bloom = Math.min(1, W.bloom + 0.12);
  player.recoil(0.006 + Math.random() * 0.004, (Math.random() - 0.5) * 0.008);
  player.addShake(0.05);
  play('dshk', { vol: A.b?.dshk_rec ? 0.55 : 1, rev: 0.45, prio: true }); play('dshk_rec', { vol: 0.95, rate: 0.78, vary: 0.03, rev: 0.45, prio: true }); // recorded 7.62x54R pitched down under the synthetic 12.7 mm boom
}

export function startReload() {
  const D = curDef();
  if (busy() || WP.ammo >= D.mag || WP.reserve <= 0) return;
  WP.reloadT = 0; WP.reloadEmpty = WP.ammo === 0; WP.reloadDur = D.reload[WP.reloadEmpty ? 1 : 0];
  WP.rsnd = 0;
}

export function startMelee() {
  if (WP.meleeT >= 0 || WP.throwT >= 0 || WP.sw) return false;
  WP.reloadT = -1; WP.meleeT = 0; WP.meleeHit = false;
  play('rustle', { vol: 0.5, rev: 0, rate: 1.4 });
  return true;
}

export function startThrow() {
  if (WP.nades <= 0 || WP.throwT >= 0 || WP.sw || WP.meleeT >= 0) return false;
  WP.reloadT = -1; WP.throwT = 0; WP.thrown = false; WP.tb = null; WP.tbK = 1; WP.togT = -1;
  play('pin', { vol: 0.6, rev: 0 });
  return true;
}
// G near a live enemy grenade: snatch it (it keeps burning) and lob it back on a quicker version of the throw
export function startThrowBack(n) {
  if (WP.throwT >= 0 || WP.sw || WP.meleeT >= 0) return false;
  WP.reloadT = -1; WP.throwT = 0; WP.thrown = false; WP.tb = n; WP.tbK = 1.75; WP.togT = -1;
  n.held = true; n.owner = 'player'; n.warned = true; n.g.visible = false;
  play('rustle', { vol: 0.6, rev: 0, rate: 1.6 }); play('clink', { vol: 0.35, rev: 0, rate: 0.8 });
  return true;
}

function ejectShell() {
  const s = WP.shells[WP.shellI]; WP.shellI = (WP.shellI + 1) % WP.shells.length;
  s.t = 0; s.m.visible = true;
  WP.m.g.updateMatrixWorld(true);
  WP.m.g.localToWorld(s.m.position.copy(WP.m.eject));
  s.v.set(rr(0.9, 1.6) * (WP.m.ejectL ? -1 : 1), rr(0.7, 1.3), rr(0.1, 0.5));
  s.m.rotation.set(rr(0, 3), rr(0, 3), 0);
}

export function updateViewmodel(dt, p) {
  const W = WP, cam = WP.cam; let mdl = W.m;
  cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix();
  W.sun.position.copy(WLD.sunDir).applyQuaternion(_viewQ.copy(G.camera.quaternion).invert());
  // A slightly broader overhead key on the viewmodel keeps the rail from blooming into the sight.
  W.sun.position.y += .42;
  W.sun.position.normalize().multiplyScalar(5);
  { // the gun lives in its own scene: borrow the world's light level (mine, blizzard, interiors) so it never glows in a dark room
    const ind = IN.cam || 0, sk = clamp(WLD.sun.intensity / 1.9, 0, 1.2), hk = clamp(WLD.hemi.intensity / 0.6, 0.35, 1.3);
    // no sun to borrow (mine, the cage shaft): a dim warm key stands in for the work lamps so the gun still reads as metal, not a cut-out
    const dark = 1 - Math.min(1, sk / 0.35);
    W.hemi.intensity = 0.55 * Math.max(hk, 0.5) * lerp(1, 0.42, ind);
    W.sun.intensity = Math.max(1.18 * sk * (1 - ind * 0.78), 0.87 * dark);
    W.sun.color.setRGB(1, lerp(0.88, 0.62, dark), lerp(0.76, 0.38, dark)); // linear: 0xfff1e2 -> lamp amber
    W.scene.environmentIntensity = (G.scene.environmentIntensity ?? 1) * lerp(1, 0.4, ind); W.fill.intensity = 0.48 + (1 - Math.min(1, sk)) * 0.19 + ind * 0.12;
  }
  // Cant the complete gun/optic around the eye's view axis, not the weapon's grip origin.
  W.root.rotation.z = W.inspect ? 0 : -(p.leanOff || 0) * 0.3 * (1 - W.adsT);   // hip: gun cants with the lean; ADS: rigid with the eye so sight/reticle stay on the crosshair
  W.cool = Math.max(0, W.cool - dt); W.dCool = Math.max(0, W.dCool - dt);
  W.bloom = damp(W.bloom, 0, 5, dt);
  W.heat = Math.max(0, W.heat - dt * (W.overheated ? 0.32 : 0.22));
  if (W.overheated && W.heat < 0.35) W.overheated = false;
  const ads = W.adsT, spr = W.sprintT;
  W.kick = damp(W.kick, 0, 14, dt);
  W.swayX = damp(W.swayX, clamp(-p.lookDX * 0.0009, -0.04, 0.04), 8, dt);
  W.swayY = damp(W.swayY, clamp(p.lookDY * 0.0009, -0.04, 0.04), 8, dt);
  const bobA = p.bobAmt * (1 - ads * 0.85);
  const bx = Math.sin(p.bobPhase * Math.PI * 2) * 0.012 * bobA, by = -Math.abs(Math.cos(p.bobPhase * Math.PI * 2)) * 0.012 * bobA;
  const breathe = Math.sin(G.real * 1.6) * 0.0015 * (1 - ads * 0.7);
  const hip = mdl.hip, sp = mdl.sprint;
  W.ubK = damp(W.ubK || 0, W.ubOn && W.cur === W.prim ? 1 : 0, 10, dt);
  const ubh = mdl.ub && W.cur === W.prim ? 1 - ads : 0;                    // hip carry raised a little so the launcher shows
  let x = lerp(hip[0], 0, ads) - ubh * (0.012 + W.ubK * 0.018), y = lerp(hip[1], -mdl.sightY, ads) + ubh * (0.028 + W.ubK * 0.035), z = lerp(hip[2], mdl.adsZ - mdl.rearZ, ads);
  x = lerp(x, sp[0], spr); y = lerp(y, sp[1], spr); z = lerp(z, sp[2], spr);
  let rx = spr * -0.3, ry = spr * 0.62, rz = spr * 0.32 + W.ubK * 0.3 * (1 - ads * 0.8);
  if (p.kneeT>0) {
    const lower=Math.sin(Math.PI*p.kneeT/.55)*(1-ads);
    rz-=lower*.26; x-=.021*lower; y-=.013*lower;
  }
  // weapon switch: lower, swap, raise
  if (W.sw) {
    W.sw.t += dt;
    const t = W.sw.t, low = t < 0.24 ? smooth(t / 0.24) : 1 - smooth((t - 0.24) / 0.3);
    if (!W.sw.swapped && t >= 0.24) { W.sw.swapped = true; equip(W.sw.to); mdl = W.m; }
    y -= low * 0.32; rx -= low * 0.6; rz += low * 0.3;
    if (t >= 0.54) W.sw = null;
  }
  // grenade throw: weapon drops away, left arm winds up overhand and lobs (throw-back: the same motion, 1.75x faster,
  // starting from the hand coming up off the floor with the enemy grenade)
  const TA = W.throwArm;
  TA.pivot.visible = false;
  if (W.throwT >= 0) {
    W.throwT += dt;
    const t = W.throwT * (W.tbK || 1);
    const low = keys([[0, 0], [0.12, 1], [0.55, 1], [0.85, 0]], t);
    y -= low * 0.3; rx -= low * 0.55; x += low * 0.08; rz -= low * 0.25;
    TA.pivot.visible = t < 0.66;
    // hand path: rise into view, wind up high-left, whip forward, follow through down
    aimArm(TA.pivot, keysV([[0, [-0.2, -0.32, 0.1]], [0.3, [-0.23, -0.25, 0.14]], [0.45, [-0.16, -0.3, 0.06]]], t),
      keysV([[0, [-0.18, -0.62, -0.3]], [0.12, [-0.15, -0.2, -0.42]], [0.2, [-0.17, -0.17, -0.41]], [0.32, [-0.26, -0.02, -0.33]],
        [0.4, [-0.05, 0.03, -0.56]], [0.52, [0.05, -0.3, -0.45]], [0.66, [0.0, -0.66, -0.3]]], t),
      keys([[0, 0.2], [0.2, 0.35], [0.32, 0.6], [0.42, -0.15], [0.6, -0.3]], t), 0.5);
    TA.nade.visible = !W.thrown && (W.tbK === 1 || t > 0.06);
    if (!W.thrown && t >= 0.37) {
      W.thrown = true;
      if (W.tb) { const n = W.tb; W.tb = null; if (n.held && G.onThrowBack) G.onThrowBack(n); }
      else { W.nades--; if (G.onThrow) G.onThrow(); }
      play('rustle', { vol: 0.6, rev: 0, rate: 1.3 }); p.recoil(-0.012, 0); p.fovKick = 2;
    }
    if (t >= 0.85) { W.throwT = -1; W.tb = null; }
  }
  // underbarrel toggle: cant the rifle, thumb the selector
  if (W.togT >= 0) {
    W.togT += dt; const k = Math.sin(Math.min(1, W.togT / 0.34) * Math.PI);
    rz -= k * 0.22; y -= k * 0.035; rx += k * 0.08;
    if (!W.togDone && W.togT > 0.17) { W.togDone = true; W.ubOn = !W.ubOn; if (G.hud) G.hud._bk = null; }
    if (W.togT >= 0.34) W.togT = -1;
  }
  // melee: knife slash across the screen
  const KA = W.knife;
  KA.pivot.visible = false;
  if (W.meleeT >= 0) {
    W.meleeT += dt;
    const t = W.meleeT;
    const low = keys([[0, 0], [0.08, 1], [0.38, 1], [0.6, 0]], t);
    y -= low * 0.3; rx -= low * 0.5; x -= low * 0.05;
    KA.pivot.visible = t < 0.42;
    aimArm(KA.pivot, [0.24, -0.3, 0.1],
      keysV([[0, [0.3, -0.58, -0.25]], [0.07, [0.29, -0.0, -0.38]], [0.13, [0.02, -0.07, -0.56]], [0.22, [-0.28, -0.22, -0.4]], [0.4, [-0.2, -0.62, -0.25]]], t),
      keys([[0, -0.9], [0.07, -1.25], [0.2, -1.45], [0.4, -1.6]], t), 0.48);
    if (!W.meleeHit && t >= 0.13) { W.meleeHit = true; if (G.onMelee) G.onMelee(); }
    if (t >= 0.62) W.meleeT = -1;
  }
  // reload animation
  let magY = 0, magVis = true;
  const RL = mdl.rl, LA = mdl.lh && mdl.lh.userData.anim;
  if (RL) RL.outer.visible = false;
  if (mdl.pk) { const K = mdl.pk; K.cover.rotation.x = 0; K.coverHand.visible = false; K.chG.position.z = 0; K.belt.visible = true; K.belt.position.set(0, 0, 0); }
  if (LA) { LA.position.set(0, 0, 0); LA.quaternion.identity(); LA.visible = true; }
  const RA0 = mdl.rh && mdl.rh.userData.anim; if (RA0) { RA0.position.set(0, 0, 0); RA0.quaternion.identity(); }
  W.boltZ = null; W.slideLock = null;
  if (mdl.ub && mdl.ub.rig) { mdl.ub.rig.outer.visible = false; if (mdl.ub.barrel) mdl.ub.barrel.position.z = 0; if (mdl.ub.chambered) mdl.ub.chambered.visible = false; }
  if (W.reloadT >= 0) {
    W.reloadT += dt;
    const t = W.reloadT, D = W.reloadDur, k = D / 2.3, u = Math.min(1, t / D), E = W.reloadEmpty;
    if (W.ubOn && W.cur === W.prim && mdl.ub && mdl.ub.rig) {
      // Underbarrels. M203: the support hand thumbs the latch and slides the barrel forward, drops away; the other hand
      // brings a 40 mm round up behind the open breech and pushes it home; the support hand comes back and closes the
      // barrel. GP-25: the round goes in at the muzzle, nose last. Masterkey: shells are thumbed one by one into the
      // loading port under the receiver.
      const U = mdl.ub, K = U.kind, rig = U.rig, Pu = U.g.position;
      if (U.dpFor !== mdl) {
        const anc = K === 'gl' ? new THREE.Vector3(0, Pu.y + U.Y, Pu.z + U.Z + U.L / 2 - 0.03) : K === 'gp' ? new THREE.Vector3(0, Pu.y + U.Y, Pu.z + U.Z - U.L / 2) : new THREE.Vector3(0, Pu.y - 0.05, Pu.z + 0.07);
        // swing the rifle across the view (muzzle left, left side and belly toward the eye) so the long gun lies along
        // the screen instead of pointing its stock at the camera
        U.rot = [0.12, 0.72, -0.42];
        const R = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...U.rot)), th = Math.tan(THREE.MathUtils.degToRad(25)), dep = 0.52;
        U.dp = new THREE.Vector3(0.0 * th * dep, -0.12 * th * dep, -dep).sub(anc.applyMatrix4(R)).sub(new THREE.Vector3(...mdl.hip)); U.dpFor = mdl;
      }
      const r = keys([[0, 0], [0.12, 1], [0.84, 1], [0.97, 0]], u);
      rx += r * U.rot[0]; ry += r * U.rot[1]; rz += r * U.rot[2]; x += r * U.dp.x; y += r * U.dp.y; z += r * U.dp.z;
      let away = 0, bz = 0, d = null, itemOn = false, outerOn = false;
      if (K === 'gl') {
        bz = keys([[0.12, 0], [0.22, -0.1], [0.74, -0.1], [0.82, 0]], u);
        away = keys([[0.24, 0], [0.34, 1], [0.6, 1], [0.7, 0]], u);
        d = keysV([[0.3, [-0.06, -0.26, 0.08]], [0.44, [0, -0.035, -0.03]], [0.48, [0, 0, -0.03]], [0.57, [0, 0, -0.1]], [0.66, [-0.06, -0.26, 0.0]]], u);
        outerOn = u > 0.3 && u < 0.66; itemOn = u < 0.57;
        U.chambered.visible = u >= 0.57 && u < 0.82;
        if (W.rsnd === 0 && u > 0.16) { W.rsnd = 1; play('magout', { vol: 0.6, rate: 0.8, rev: 0.1 }); }
        if (W.rsnd === 1 && u > 0.56) { W.rsnd = 2; play('magin', { vol: 0.55, rate: 0.75, rev: 0.1 }); }
        if (W.rsnd === 2 && u > 0.8) { W.rsnd = 3; play('bolt', { vol: 0.7, rate: 0.85, rev: 0.1 }); rx -= 0.04; }
      } else if (K === 'gp') {
        away = keys([[0.1, 0], [0.22, 1], [0.66, 1], [0.78, 0]], u);
        d = keysV([[0.22, [-0.08, -0.26, -0.18]], [0.42, [0, -0.02, -0.14]], [0.46, [0, 0, -0.13]], [0.62, [0, 0, 0]], [0.7, [-0.08, -0.26, -0.06]]], u);
        outerOn = u > 0.22 && u < 0.7; itemOn = u < 0.62;
        if (W.rsnd === 0 && u > 0.47) { W.rsnd = 1; play('metal', { vol: 0.18, rate: 1.7, rev: 0.1 }); }
        if (W.rsnd === 1 && u > 0.61) { W.rsnd = 2; play('magin', { vol: 0.6, rate: 0.8, rev: 0.1 }); rx -= 0.03; }
      } else {
        if (W.rsnd === 0) W.ubNeed = clamp(curDef().mag - W.ammo, 1, 4);
        const n = W.ubNeed || 1, t0 = 0.2, t1 = 0.76, c = (u - t0) / ((t1 - t0) / n), i = Math.floor(c), f = c - i;
        away = keys([[0.08, 0], [0.18, 1], [0.78, 1], [0.9, 0]], u);
        if (u > t0 && u < t1) {
          d = keysV([[0, [-0.05, -0.2, 0.05]], [0.45, [0, -0.03, 0.03]], [0.6, [0, 0, 0.03]], [0.8, [0, 0, -0.02]], [1, [-0.04, -0.17, 0.04]]], f);
          outerOn = true; itemOn = f < 0.8;
          if (W.rsnd <= i && f > 0.76) { W.rsnd = i + 1; play('magin', { vol: 0.45, rate: 1.35, rev: 0.1 }); }
        }
      }
      if (U.barrel) U.barrel.position.z = bz;
      if (LA) { armTo(LA, RL ? RL.le : _rv3.set(-0.4, -0.37, 0.22), RL ? RL.law : _rv1.fromArray(LW_RIFLE), _rv2.copy(RL ? RL.law : _rv1).add(_rv3.set(0, 0, bz)).addScaledVector(RL ? RL.drop : _rv3.set(-0.05, -0.24, 0.06), away)); LA.visible = away < 0.97; }
      rig.outer.visible = outerOn; rig.item.visible = itemOn;
      if (outerOn && d) rig.outer.position.set(d[0], d[1], d[2]);
    } else if (RL && mdl.pk) {
      // PKM belt change. The gun comes up rolled so the top and the right side face the eye; a left hand comes in, lifts
      // the feed cover by its rear latch and lets go; the other takes the empty box off, comes back with a full one, hangs
      // it and lays the belt's first rounds across the tray; the first hand slaps the cover shut. Empty: the right hand
      // leaves the grip, pulls the charging handle and goes back. The support hand returns to the bipod legs.
      const K = mdl.pk, jolt = (tj, kk) => Math.max(0, 1 - Math.abs(u - tj) / 0.03) * kk;
      if (!K.dp) {
        // rolled well over (top of the receiver toward the eye), muzzle only a little up and left, the feed tray held
        // low and a little left of centre so both hands work in the lower half of the frame and come in from below
        K.rot = [0.14, 0.34, 0.5];
        const R = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...K.rot));
        K.dp = new THREE.Vector3(0.05, -0.1, -0.52).sub(new THREE.Vector3(0.007, -0.03, -0.01).applyMatrix4(R)).sub(new THREE.Vector3(...mdl.hip));
      }
      const TE = E ? 0.92 : 0.86, r = keys([[0, 0], [0.1, 1], [TE, 1], [Math.min(0.99, TE + 0.08), 0]], u);
      rx += r * K.rot[0]; ry += r * K.rot[1]; rz += r * K.rot[2]; x += r * K.dp.x; y += r * K.dp.y; z += r * K.dp.z;
      // feed cover
      const ca = keys([[0.13, 0], [0.24, 1], [0.69, 1], [0.775, 0]], u) * 1.3;
      K.cover.rotation.x = -ca; rx -= jolt(0.78, 0.05) + jolt(0.25, 0.015);
      // the hand on the cover: carried with the latch as it swings, approaching and leaving from the upper left
      const CHv = (u > 0.04 && u < 0.34) || (u > 0.6 && u < 0.86);
      K.coverHand.visible = CHv;
      if (CHv) {
        const off = u < 0.5 ? keysV([[0.04, [-0.1, -0.22, 0.12]], [0.12, [0, 0, 0]], [0.255, [0, 0, 0]], [0.34, [-0.1, -0.2, 0.12]]], u)
          : keysV([[0.6, [-0.1, -0.2, 0.12]], [0.68, [0, 0, 0]], [0.8, [0, 0, 0]], [0.86, [-0.1, -0.22, 0.12]]], u);   // in and out from below
        const L0 = _rv1.set(K.CV[0], K.CV[1] + 0.012, K.CV[2] + K.CL - 0.004);
        _aq.setFromAxisAngle(_XA, -ca); const La = _rv2.set(0, 0.012, K.CL - 0.004).applyQuaternion(_aq).add(_rv3.fromArray(K.CV));
        _aq.setFromAxisAngle(_XA, -ca * 0.45);
        K.coverHand.quaternion.copy(_aq);
        K.coverHand.position.copy(La).add(_rv3.set(off[0], off[1], off[2])).sub(L0.applyQuaternion(_aq));
      }
      // support hand off the bipod legs and back
      if (LA) {
        const away = smooth(clamp(u / 0.1, 0, 1)) * (1 - smooth(clamp((u - (TE - 0.04)) / 0.09, 0, 1)));
        armTo(LA, RL.le, RL.law, _rv2.copy(RL.law).addScaledVector(RL.drop, away));
        LA.visible = away < 0.97;
      }
      // the box hand: off the old box, back with a full one, then lays the belt on the tray
      const D0 = [-0.06, -0.3, 0.12], T1 = 0.3, T6 = 0.555;
      const d = keysV([[0.24, D0], [T1, [0, 0, 0]], [0.33, [0, -0.006, 0]], [0.43, [-0.08, -0.42, 0.14]], [0.47, [-0.08, -0.42, 0.14]], [0.53, [0.004, -0.05, 0.004]], [T6, [0, 0, 0]],
        [0.575, [0, 0, 0]], [0.61, [-0.012, 0.115, 0.05]], [0.635, [-0.016, 0.118, 0.05]], [0.7, [-0.08, -0.3, 0.12]]], u);
      const q = keysV([[T1, [0, 0, 0]], [0.36, [-0.2, 0, 0.1]], [0.5, [0.15, 0, -0.05]], [T6, [0, 0, 0]], [0.575, [0, 0, 0]], [0.61, [0.1, -0.2, -0.55]], [0.635, [0.1, -0.2, -0.55]], [0.7, [0, 0, 0]]], u);
      const showOuter = u > 0.24 && u < 0.7;
      RL.outer.visible = showOuter;
      if (showOuter) {
        RL.clone.visible = u >= T1 && u < T6;
        _ae.set(q[0], q[1], q[2]); RL.outer.quaternion.setFromEuler(_ae);
        RL.outer.position.set(RL.c.x + d[0], RL.c.y + d[1], RL.c.z + d[2]);
      }
      magVis = !(u > T1 + 0.005 && u < T6);
      rx -= jolt(T6, 0.04); y += jolt(T6, 0.005);
      // the belt goes with the old box, and is drawn up onto the tray by the box hand
      K.belt.visible = !(u > 0.335 && u < 0.585);
      const bl = 1 - smooth(clamp((u - 0.585) / 0.05, 0, 1));
      K.belt.position.set(0.014 * bl, -0.04 * bl, 0.0);
      // empty: the right hand pulls the charging handle
      if (E) {
        const t0 = 0.8, t1 = 0.84, t2 = 0.87, t3 = 0.875, t4 = 0.91;
        const RA = mdl.rh && mdl.rh.userData.anim;
        const pull = keys([[t1, 0], [t2, 0.11], [t3, 0.11], [t3 + 0.01, 0]], u);
        K.chG.position.z = pull; rx -= jolt(t3 + 0.01, 0.035);
        if (RA) {
          const reach = keys([[t0, 0], [t1, 1], [t3, 1], [t4, 0]], u), at = _rv2.set(K.knob.x + 0.028, K.knob.y - 0.028, K.knob.z + 0.07 + keys([[t1, 0], [t2, 0.11], [t3, 0.11], [t4, 0.03]], u));
          _rv1.copy(K.rw).lerp(at, reach);
          armTo(RA, _rv3.fromArray(RE_RIFLE), K.rw, _rv1);
        }
      }
      const fs = (n) => (A.b?.[`${n}_ak`] ? `${n}_ak` : n);
      if (W.rsnd === 0 && u > 0.14) { W.rsnd = 1; play('metal', { vol: 0.3, rate: 1.3, rev: 0.1 }); }
      if (W.rsnd === 1 && u > 0.36) { W.rsnd = 2; play(fs('magout'), { vol: 0.7, rate: 0.85, rev: 0.1 }); }
      if (W.rsnd === 2 && u > T6 - 0.01) { W.rsnd = 3; play(fs('magin'), { vol: 0.85, rate: 0.85, rev: 0.1 }); }
      if (W.rsnd === 3 && u > 0.59) { W.rsnd = 4; play('rustle', { vol: 0.45, rev: 0.05 }); }
      if (W.rsnd === 4 && u > 0.772) { W.rsnd = 5; play('bolt', { vol: 0.7, rate: 0.9, rev: 0.1 }); }
      if (W.rsnd === 5 && E && u > 0.865) { W.rsnd = 6; play(A.b?.rack_ak ? 'rack_ak' : 'bolt', { vol: 0.75, rev: 0.1 }); }
    } else if (RL) {
      // Magazine change. The support hand swings down out of frame (about its elbow); a second left hand comes up from
      // below, takes the magazine, strips it, stows it off screen, brings a fresh one (AK-type mags rock in front-first)
      // and seats it with a jolt. Empty: M4 - the same hand slaps the bolt catch; AK family - it goes over the top and
      // racks the carrier; pistol - the old magazine drops free, the slide release sends the slide home. Then that hand
      // drops away and the support hand swings back up onto the gun.
      const PI = RL.bolt === 'pistol', AKB = RL.bolt === 'ak';
      const T1 = PI ? 0.0 : 0.15, T2 = PI ? 0.08 : 0.21, T3 = 0.33, T4 = 0.45, T5 = E ? 0.56 : 0.62, T6 = E ? 0.63 : 0.7;
      const TB = E ? T6 + (PI ? 0.09 : AKB ? 0.22 : 0.14) : T6 + 0.06, TO = Math.min(0.96, TB + 0.1);
      const r = keys([[0, 0], [0.1, 1], [TB, 1], [Math.min(0.995, TO + 0.05), 0]], u);
      if (!RL.dp) RL.dp = solveReloadPose(mdl, PI);
      rz += r * RL.rot[2]; rx += r * RL.rot[0]; ry += r * RL.rot[1]; x += r * RL.dp.x; y += r * RL.dp.y; z += r * RL.dp.z;
      const jolt = (tj, k) => Math.max(0, 1 - Math.abs(u - tj) / 0.03) * k;
      rx -= jolt(T6, 0.05); y += jolt(T6, 0.006);
      // support hand
      if (LA) {
        const away = smooth(clamp(u / 0.11, 0, 1)) * (1 - smooth(clamp((u - TB) / (TO - TB + 0.03), 0, 1)));
        armTo(LA, RL.le, RL.law, _rv2.copy(RL.law).addScaledVector(RL.drop, away));
        LA.visible = away < 0.97;
      }
      // the working hand (with the magazine copy while it carries one)
      const D0 = PI ? [-0.07, -0.24, 0.05] : [-0.05, -0.26, 0.1];
      let d, q, ang = 0;
      if (PI) {
        d = keysV([[0, D0], [T4, D0], [T5, [0, -0.085, 0.02]], [T6, [0, 0, 0]], [TB, [0, 0, 0]], [TO, D0]], u);
        q = keysV([[T4, [-0.4, 0.3, 0.5]], [T5, [0, 0, 0]]], u);
      } else {
        d = keysV([[0.03, D0], [T1, [0, 0, 0]], [T2, [0, -0.008, 0]], [T3, [0, -0.17, 0.012]], [T4, [-0.1, -0.45, 0.14]], [T5, [-0.008, -0.1, 0.006]], [T6, [0, 0, 0]]], u);
        q = keysV([[T2, [0, 0, 0]], [T3, [-0.1, 0, 0.06]], [T4, [-0.5, 0.4, 0.6]], [T5, [-RL.rock, 0, 0]], [T6 - 0.02, [-RL.rock * 0.3, 0, 0]], [T6, [0, 0, 0]]], u);
        if (u > T6) {
          const cy = RL.c.y, cz = RL.c.z;
          if (E && AKB) d = keysV([[TB, [0, 0, 0]], [TO, D0]], u); // the left hand holds the gun at the magazine while the right racks
          else if (E && !PI) { // M4: palm up onto the bolt catch
            d = keysV([[T6, [0, 0, 0]], [T6 + 0.06, [0.002, 0.044, 0.03]], [T6 + 0.08, [0.002, 0.036, 0.03]], [TB, [0.0, 0.03, 0.025]], [TO, D0]], u);
            q = keysV([[T6, [0, 0, 0]], [T6 + 0.06, [0.25, 0, 0]], [TB, [0.2, 0, 0]], [TO, [0, 0, 0]]], u);
          } else d = keysV([[TB, [0, 0, 0]], [TO, D0]], u);
        }
      }
      const showOuter = PI ? u < TO : u > 0.03 && u < TO;
      RL.outer.visible = showOuter;
      if (showOuter) {
        RL.clone.visible = PI ? u < T6 : u >= T1 && u < T6;
        _ae.set(q[0], q[1], q[2]); _aq2.setFromEuler(_ae);
        const P0 = _rv1.set(RL.c.x + d[0], RL.c.y + d[1], RL.c.z + d[2]);
        if (ang) { // swing about the receiver's long axis (left side -> over the top)
          _aq.setFromAxisAngle(_ZA, ang);
          const piv = _rv2.set(0, 0.004, P0.z);
          P0.sub(piv).applyQuaternion(_aq).add(piv);
          _aq2.premultiply(_aq);
        }
        RL.outer.position.copy(P0); RL.outer.quaternion.copy(_aq2);
      }
      // the gun's own magazine: hidden while the hand carries one; the pistol's empty one drops free first
      if (PI) { if (u > T2 && u < T6) { const f = (u - T2) * D; magY = -4.9 * f * f; magVis = u < T3; } }
      else magVis = !(u > T1 + 0.005 && u < T6);
      // bolt / slide. AK family, empty: roll the gun right side up, the right hand leaves the grip, hooks the knob,
      // racks the carrier, lets it fly home and goes back to the grip.
      if (AKB && E && mdl.boltG) {
        const t0 = T6 + 0.02, t1 = T6 + 0.08, t2 = T6 + 0.13, t3 = T6 + 0.135, t4 = T6 + 0.2;
        const rk = keys([[T6, 0], [t1, 1], [t3, 1], [TB, 0]], u); rz += rk * 1.25; ry -= rk * 0.45; rx -= rk * 0.15; x -= rk * 0.05; z -= rk * 0.1;
        W.boltZ = keys([[t1, 0], [t2, 0.085], [t3 - 0.001, 0.085], [t3 + 0.012, 0]], u); rx -= jolt(t3 + 0.012, 0.04);
        const RA = mdl.rh && mdl.rh.userData.anim;
        if (RA) {
          const k = mdl.knob, at = _rv2.set(k.x + 0.034, k.y - 0.03, k.z + 0.065);
          const reach = keys([[t0, 0], [t1, 1], [t3, 1], [t4, 0]], u), pull = keys([[t1, 0], [t2, 0.085], [t3, 0.085], [t4, 0.03]], u);
          at.z += pull;
          _rv1.fromArray(RW_RIFLE).lerp(at, reach);
          armTo(RA, _rv3.fromArray(RE_RIFLE), _rv2.fromArray(RW_RIFLE), _rv1);
        }
      }
      if (PI && E) { W.slideLock = u < T6 + 0.05; rx -= jolt(T6 + 0.06, 0.05); }
      const fam = PI ? 'pistol' : RL.bolt === 'm4' ? 'ar' : 'ak', fs = (n) => (A.b?.[`${n}_${fam}`] ? `${n}_${fam}` : n); // recorded foley when loaded
      if (W.rsnd === 0 && u > T2) { W.rsnd = 1; play(fs('magout'), { vol: 0.75, rev: 0.1 }); }
      if (W.rsnd === 1 && u > T6 - 0.012) { W.rsnd = 2; play(fs('magin'), { vol: 0.85, rev: 0.1 }); }
      const tBolt = PI ? T6 + 0.05 : AKB ? T6 + 0.19 : T6 + 0.07;
      if (W.rsnd === 2 && E && u > tBolt) { W.rsnd = 3; play(fam === 'ak' && A.b?.rack_ak ? 'rack_ak' : fs('bolt'), { vol: 0.75, rev: 0.1 }); if (!AKB && !PI) rx -= 0.05; }
    } else if (mdl.rk) {
      // RPG-7: the launcher comes off the shoulder, muzzle up and to the left; the support hand lets go of the front grip,
      // the left hand brings up a fresh PG-7V, lines it up, slides it in tail-first until the index pin clicks home,
      // lets go, and goes back to the grip.
      const K = mdl.rk;
      if (!K.dp) {
        const R = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.5, 0.5, 0.18));
        K.dp = new THREE.Vector3(-0.02, 0.0, -0.5).sub(K.mz.clone().applyMatrix4(R)).sub(new THREE.Vector3(...mdl.hip));
      }
      const r = keys([[0, 0], [0.15, 1], [0.82, 1], [0.97, 0]], u);
      rx += r * 0.5; ry += r * 0.5; rz += r * 0.18; x += r * K.dp.x; y += r * K.dp.y; z += r * K.dp.z;
      rx -= Math.max(0, 1 - Math.abs(u - 0.7) / 0.03) * 0.05;
      if (LA) {
        const away = smooth(clamp(u / 0.12, 0, 1)) * (1 - smooth(clamp((u - 0.78) / 0.14, 0, 1)));
        armTo(LA, K.le, K.lw, _rv2.copy(K.lw).add(_rv3.set(-0.06, -0.26, 0.06).multiplyScalar(away)));
        LA.visible = away < 0.97;
      }
      const d = keysV([[0.1, [-0.16, -0.36, -0.6]], [0.36, [-0.025, 0.035, -0.37]], [0.44, [0, 0, -0.33]], [0.6, [0, 0, -0.08]], [0.68, [0, 0, -0.012]], [0.7, [0, 0, 0]], [0.74, [0, 0, 0]], [0.84, [-0.12, -0.3, 0.06]]], u);
      const q = keysV([[0.1, [0.5, 0.3, 0.6]], [0.36, [0.04, 0.03, 0]], [0.44, [0, 0, 0]]], u);
      K.outer.visible = u > 0.1 && u < 0.84; K.rocket.visible = u < 0.7;
      K.outer.position.set(d[0], d[1], d[2]); K.outer.rotation.set(q[0], q[1], q[2]);
      magVis = u >= 0.7;
      if (W.rsnd === 0 && u > 0.12) { W.rsnd = 1; play('rustle', { vol: 0.4, rev: 0.05 }); }
      if (W.rsnd === 1 && u > 0.45) { W.rsnd = 2; play('metal', { vol: 0.22, rate: 1.6, rev: 0.1 }); }
      if (W.rsnd === 2 && u > 0.69) { W.rsnd = 3; play('magin', { vol: 0.8, rate: 0.8, rev: 0.1 }); }
    } else if (W.cur === 'igla') { // disposable launch tube: the empty one goes down out of frame, a fresh one comes up
      const dip = keys([[0, 0], [0.32, 1], [0.66, 1], [0.95, 0]], u);
      y -= dip * 0.42; rx -= dip * 0.55; rz += dip * 0.3; x += dip * 0.05;
      if (W.rsnd === 0 && u > 0.3) { W.rsnd = 1; play('rustle', { vol: 0.5, rev: 0.05 }); }
      if (W.rsnd === 1 && u > 0.8) { W.rsnd = 2; play('magin', { vol: 0.6, rate: 0.7, rev: 0.1 }); }
    } else { // launchers / belt boxes without a rig: tilt and dip
      const tilt = Math.sin(u * Math.PI);
      rz += tilt * 0.55; rx += tilt * 0.18; y -= tilt * 0.04; x -= tilt * 0.02;
      if (t > 0.35 * k && t < 1.0 * k) { magY = -Math.min(1, (t - 0.35 * k) / (0.3 * k)) * 0.35; if (t > 0.7 * k) magVis = false; }
      else if (t >= 1.0 * k && t < 1.4 * k) magY = -(1 - (t - 1.0 * k) / (0.4 * k)) * 0.2;
      if (W.rsnd === 0 && t > 0.35 * k) { W.rsnd = 1; play('magout', { vol: 0.6, rev: 0.1 }); }
      if (W.rsnd === 1 && t > 1.35 * k) { W.rsnd = 2; play('magin', { vol: 0.7, rev: 0.1 }); }
      if (W.rsnd === 2 && W.reloadEmpty && t > 1.75 * k) { W.rsnd = 3; play('bolt', { vol: 0.6, rev: 0.1 }); rx -= 0.1; }
    }
    if (t >= D) {
      const need = curDef().mag - W.ammo, take = Math.min(need, W.reserve);
      W.ammo += take; W.reserve -= take; W.reloadT = -1;
    }
  }
  if (mdl.rk && W.reloadT < 0) magVis = W.ammo > 0;                          // the RPG shows its round only when loaded
  if (mdl.pk) for (let i = 0; i < mdl.pk.bel.length; i++) mdl.pk.bel[i].visible = W.reloadT >= 0 || i < W.ammo; // the belt runs out on the tray
  mdl.mag.position.y = (mdl.magY0 || 0) + magY; mdl.mag.visible = magVis;
  // the action cycles with each shot: AK carrier and knob run back, the pistol slide recoils and locks back on the last round
  W.cyc = (W.cyc ?? 9) + dt;
  const cyc = W.cyc < 0.065 ? Math.sin(clamp(W.cyc / 0.065, 0, 1) * Math.PI) : 0;
  if (mdl.boltG) mdl.boltG.position.z = W.boltZ != null ? W.boltZ : cyc * 0.075;
  if (mdl.slide) {
    const lock = W.slideLock != null ? W.slideLock : W.cur === 'pistol' && W.ammo === 0 && W.cyc > 0.03;
    mdl.slide.position.z = lock ? 0.026 : cyc * 0.028;
  }
  x += (p.leanOff || 0) * 0.02 * (1 - ads);
  // 2x scope at full ADS: hide the gun, show the eyepiece view (it sways with the gun)
  const sv = mdl.optic === 'x2' && W.cur === W.prim && W.adsT > 0.86 && !busy() && !W.hidden;
  mdl.g.visible = !sv; W.attm.scope.visible = sv;
  if (sv) W.attm.scope.position.set(W.swayX * 0.5 + bx * 0.3, W.swayY * 0.5 + by * 0.3 + breathe, W.kick * 0.01);
  if (W.inspect) { const q = W.inspect; x = q[3]; y = q[4]; z = q[5]; rx = q[0]; ry = q[1]; rz = q[2]; } // test hook: fixed pose
  { const ub = W.ubOn && W.cur === W.prim && mdl.ub; if (W._fub !== ub) { W._fub = ub; W.flash.position.copy(ub ? mdl.ubMuzzle : mdl.muzzle); } }
  const kz = W.cur === 'pistol' ? 0.045 : 0.035, kr = W.cur === 'pistol' ? 0.09 : 0.045;
  mdl.g.position.set(x + W.swayX + bx, y + W.swayY + by + breathe, z + W.kick * kz);
  mdl.g.rotation.set(rx + W.kick * kr + W.swayY * 0.6, ry + W.swayX * 0.8, rz + W.swayX * 0.5);
  W.root.visible = !W.hidden;
  W.flashT -= dt;
  W.flash.visible = W.flashT > 0 && !W.hidden;
  if (W.flash.visible) { W.flash.rotation.z = Math.random() * 6.28; W.flash.scale.setScalar(rr(0.8, 1.3) * (W.cur === 'pistol' ? 0.6 : 1)); }
  W.flashLight.position.set(x, y + 0.05, z - 0.6); W.flashLight.intensity = W.flash.visible ? 3 : 0;
  for (const s of W.shells) {
    if (s.t > 0.8) { s.m.visible = false; continue; }
    s.t += dt; s.v.y -= 9 * dt;
    s.m.position.addScaledVector(s.v, dt);
    s.m.rotation.x += dt * 14; s.m.rotation.y += dt * 9;
  }
}

export function renderViewmodel(renderer) {
  renderer.clearDepth();
  const sc = IN.u.uSnowCov.value; IN.u.uSnowCov.value = 0;
  renderer.render(WP.scene, WP.cam);
  IN.u.uSnowCov.value = sc;
}

// test hooks (headless checks in tools/test_weapons.py)
if (typeof window !== 'undefined') window.__wpn = { giveWeapon, curDef, adsFov, toggleUB, rollAtt, get GL() { return GL; }, DEF, UBDEF, throwNade };
