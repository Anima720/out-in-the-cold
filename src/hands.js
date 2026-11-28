// Procedural gloved hands shared by every first-person view (rifles, pistol, grenade throw, knife, the finale's reaching arm).
// One rig: a tapered palm with thenar/hypothenar pads, three-segment fingers on capsules (joints stay round under any curl),
// an opposable thumb, a hard knuckle guard, a strapped gauntlet cuff and a tapered sleeve with a hem.
// A pose is a wrist point, the direction the straight fingers would point (fwd) and the back-of-hand normal (up);
// fingers then curl toward the palm. Right hand: thumb on hand-local -X; the left hand is the exact mirror.
import { THREE } from './core.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { TX, TILE, stdMat } from './mats.js';

// coyote gloves with suede palms and black rubber guards, multicam sleeves (call after makePBR)
let GM = null;
export function gloveMats() {
  if (GM) return GM;
  const gm = (color, rough, env) => new THREE.MeshStandardMaterial({ color, normalMap: TX.glove.normalMap, normalScale: new THREE.Vector2(0.8, 0.8), roughness: rough, metalness: 0, vertexColors: true, envMapIntensity: env });
  TILE.gloveP = TILE.gloveD = TILE.glove;
  return (GM = { sleeve: stdMat(TX.camoUS, { env: 1.1, vc: true }), glove: gm(0x6c5e4a, 0.92, 1.0), gloveP: gm(0x8a7b66, 1, 0.9), gloveD: gm(0x24231f, 0.58, 1.25) });
}

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const Y = V(0, 1, 0), X = V(1, 0, 0), _q = new THREE.Quaternion(), _s = V(1, 1, 1);

// index, middle, ring, little: knuckle x / z (hand-local), natural spread, phalanx lengths, base radius (gloved)
const FING = [
  [-0.0275, -0.091, 0.075, [0.041, 0.025, 0.021], 0.0098],
  [-0.0092, -0.095, 0.0, [0.045, 0.028, 0.022], 0.0101],
  [0.0092, -0.092, -0.065, [0.042, 0.026, 0.021], 0.0096],
  [0.0262, -0.084, -0.15, [0.034, 0.021, 0.018], 0.0087],
];
export const CURL = { // [mcp, pip, dip] per finger
  open: [[0.12, 0.15, 0.08], [0.1, 0.15, 0.08], [0.12, 0.18, 0.1], [0.16, 0.22, 0.12]],
  relax: [[0.35, 0.45, 0.25], [0.4, 0.5, 0.28], [0.45, 0.55, 0.3], [0.5, 0.6, 0.32]],
  fist: [[1.5, 1.6, 0.75], [1.5, 1.62, 0.75], [1.5, 1.62, 0.75], [1.48, 1.6, 0.72]],
  point: [[0.06, 0.08, 0.05], [1.5, 1.62, 0.75], [1.5, 1.62, 0.75], [1.48, 1.6, 0.72]],
};

let PALM = null;
function palmGeo() {
  if (PALM) return PALM;
  const g = new RoundedBoxGeometry(0.084, 0.028, 0.094, 3, 0.012);
  g.translate(0, 0, -0.047);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), t = Math.min(1, Math.max(0, (z + 0.094) / 0.094)); // 0 knuckles .. 1 wrist
    const ex = x / 0.042;
    p.setX(i, x * (1 - 0.2 * t * t));
    p.setY(i, y * (1 - 0.12 * t) + (y > 0 ? 0.0035 * (1 - ex * ex) : -0.002 * (1 - ex * ex) * (1 - t)));
  }
  g.computeVertexNormals();
  return (PALM = g);
}

// Pieces are produced in hand-local space; `emit` maps them into the target space and adds them to the builder.
function makeEmitter(b, m, mirror) {
  const tm = new THREE.Matrix4(), A = V(), B = V(), d = V();
  return {
    seg(a, c, r, key, color = 0xffffff) { // capsule between two hand-local points
      A.copy(a); B.copy(c); if (mirror) { A.x = -A.x; B.x = -B.x; }
      A.applyMatrix4(m); B.applyMatrix4(m);
      d.subVectors(B, A); const len = d.length();
      tm.compose(A.clone().add(B).multiplyScalar(0.5), _q.setFromUnitVectors(Y, d.multiplyScalar(1 / Math.max(1e-6, len))), _s);
      b.add(new THREE.CapsuleGeometry(r, Math.max(0.0005, len), 3, 9), key, color, tm);
    },
    piece(geo, local, key, color = 0xffffff) { // arbitrary geometry with a hand-local matrix (symmetric pieces only mirror their position)
      const l = local.clone(); if (mirror) { const e = l.elements; e[12] = -e[12]; }
      b.add(geo, key, color, tm.multiplyMatrices(m, l));
    },
  };
}

// Orthonormal hand frame: columns (fwd x up, up, -fwd), origin at the wrist.
export function handFrame(wrist, fwd, up, out = new THREE.Matrix4()) {
  const f = V(...fwd).normalize(), u = V(...up), x = V();
  u.addScaledVector(f, -u.dot(f)).normalize(); x.crossVectors(f, u);
  return out.makeBasis(x, u, f.clone().negate()).setPosition(V(...wrist));
}

const mat = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(sx, sy, sz));

/**
 * Gloved hand. o = { side:'R'|'L', wrist, fwd, up, curl:[[mcp,pip,dip]x4] | CURL key, spread:+-rad (fan the fingers),
 *   thumb:{ dir:[x,y,z] hand-local start direction, to:[x,y,z] bend target, bend:[cmc,mcp,ip] }, elbow:[x,y,z] (adds the sleeve),
 *   cuff:true, keys:{g,p,d} }
 * Returns the hand matrix and hand-local fingertip helpers in target space (tips[i], thumbTip).
 */
export function hand(b, o) {
  const m = handFrame(o.wrist, o.fwd, o.up), mirror = o.side === 'L', k = o.keys || { g: 'glove', p: 'gloveP', d: 'gloveD' };
  const E = makeEmitter(b, m, mirror);
  const curl = typeof o.curl === 'string' ? CURL[o.curl] : o.curl || CURL.relax;
  const tips = [];
  // palm, pads, knuckle guard
  E.piece(palmGeo(), new THREE.Matrix4(), k.g);
  E.piece(new THREE.SphereGeometry(1, 12, 8), mat(-0.023, -0.009, -0.034, 0, 0.35, 0, 0.017, 0.012, 0.032), k.p);
  E.piece(new THREE.SphereGeometry(1, 12, 8), mat(0.026, -0.008, -0.04, 0, -0.1, 0, 0.012, 0.0095, 0.03), k.p);
  E.piece(new RoundedBoxGeometry(0.074, 0.009, 0.024, 2, 0.004), mat(0, 0.0145, -0.083, 0.08), k.d);
  E.piece(new RoundedBoxGeometry(0.046, 0.005, 0.03, 2, 0.0024), mat(-0.004, 0.0158, -0.048, 0.02), k.d);
  // fingers
  const sp = o.spread || 0, P = V(), Q = V(), dir = V(), ax = V();
  for (let i = 0; i < 4; i++) {
    const [kx, kz, s0, L, r] = FING[i], c = curl[i], yaw = s0 * (1 + sp);
    P.set(kx, -0.001, kz);
    dir.set(0, 0, -1).applyAxisAngle(Y, yaw); ax.copy(X).applyAxisAngle(Y, yaw);
    let rr = r;
    for (let j = 0; j < 3; j++) {
      dir.applyAxisAngle(ax, -c[j]);
      Q.copy(P).addScaledVector(dir, L[j]);
      E.seg(P, Q, rr, k.g);
      if (j === 0) E.seg(P.clone().addScaledVector(dir, 0.006).add(V(0, rr * 0.55, 0).applyAxisAngle(ax, -c[0])), P.clone().addScaledVector(dir, L[0] * 0.62).add(V(0, rr * 0.55, 0).applyAxisAngle(ax, -c[0])), rr * 0.62, k.d); // padded finger guard
      P.copy(Q); rr *= 0.93;
    }
    const t = P.clone(); if (mirror) t.x = -t.x; tips.push(t.applyMatrix4(m));
  }
  // thumb: metacarpal from the heel of the palm, then two phalanges bending toward `to`
  const th = o.thumb || {};
  const tdir = V(...(th.dir || [-0.62, -0.38, -0.68])).normalize(), tto = V(...(th.to || [0.6, -0.6, -0.5])).normalize(), tb = th.bend || [0.15, 0.25, 0.25];
  const tax = V().crossVectors(tdir, tto).normalize();
  P.set(-0.021, -0.006, -0.016); dir.copy(tdir);
  const TL = [0.036, 0.031, 0.026], TR = [0.0128, 0.0112, 0.0104];
  for (let j = 0; j < 3; j++) { dir.applyAxisAngle(tax, tb[j]); Q.copy(P).addScaledVector(dir, TL[j]); E.seg(P, Q, TR[j], j ? k.g : k.p); P.copy(Q); }
  const thumbTip = P.clone(); if (mirror) thumbTip.x = -thumbTip.x; thumbTip.applyMatrix4(m);
  // gauntlet cuff with a strap, then the sleeve. With an elbow given, both follow the forearm (wrist -> elbow), not the hand,
  // so a cocked wrist bends at the joint instead of kinking the cuff; their cross-section stays flat like a real wrist.
  if (o.cuff !== false) {
    const hx = V().setFromMatrixColumn(m, 0), dirE = o.elbow ? V(...o.elbow).sub(V(...o.wrist)).normalize() : V().setFromMatrixColumn(m, 2);
    const W0 = V(...o.wrist), xc = hx.addScaledVector(dirE, -hx.dot(dirE)).normalize(), zc = V().crossVectors(xc, dirE);
    const basis = new THREE.Matrix4().makeBasis(xc, dirE, zc);
    const put = (geo, t, sx, sz, key) => { const mm = basis.clone().scale(V(sx, 1, sz)); mm.setPosition(W0.clone().addScaledVector(dirE, t)); b.add(geo, key, 0xffffff, mm); };
    put(new THREE.CylinderGeometry(0.036, 0.0325, 0.055, 16), 0.022, 1.12, 0.8, k.g);
    put(new THREE.CylinderGeometry(0.0378, 0.037, 0.017, 16), 0.03, 1.12, 0.82, k.d);
    if (o.elbow) {
      const L = V(...o.elbow).distanceTo(W0), r0 = o.r0 ?? 0.041, r1 = o.r1 ?? 0.05;
      put(new THREE.CylinderGeometry(r1, r0, L - 0.045, 16, 1, true), 0.045 + (L - 0.045) / 2, 1.1, 0.9, 'sleeve');
      put(new THREE.CylinderGeometry(r0 + 0.0035, r0 + 0.002, 0.024, 16), 0.054, 1.1, 0.9, 'sleeve'); // hem
      for (const t of [0.28, 0.5]) put(new THREE.TorusGeometry(r0 + (r1 - r0) * t, 0.0032, 6, 18).rotateX(Math.PI / 2), 0.045 + (L - 0.045) * t, 1.1, 0.9, 'sleeve');
    }
  }
  return { m, tips, thumbTip };
}
