// Gloved hands shared by every first-person view (rifles, pistol, launchers, DShK, grenade throw, knife, the finale's arm).
// The hand is an anatomical skinned mesh (WebXR generic hand, 25 joints) posed by forward kinematics and baked into the
// builder: coyote shell, suede palm and pads, black rubber knuckle and finger guards, a strapped gauntlet cuff and a sleeve.
// A pose is a wrist point, the direction the straight fingers would point (fwd) and the back-of-hand normal (up);
// fingers flex toward the palm, and with `grip` primitives each joint closes until its phalanx touches the grip, so
// fingers wrap what they hold instead of passing through it. Right hand: thumb on hand-local -X; the left is the mirror.
import { THREE, clamp } from './core.js';
import { HAND } from './handmesh.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { TX, TILE, stdMat } from './mats.js';

// coyote gloves with suede palms and black rubber guards, multicam sleeves (call after makePBR)
let GM = null;
export function gloveMats() {
  if (GM) return GM;
  const gm = (color, rough, env) => new THREE.MeshStandardMaterial({ color, normalMap: TX.glove.normalMap, normalScale: new THREE.Vector2(1.15, 1.15), roughness: rough, metalness: 0, vertexColors: true, envMapIntensity: env });
  TILE.gloveP = TILE.gloveD = TILE.glove;
  TILE.gloveV = TILE.glove;
  return (GM = { sleeve: stdMat(TX.camoUS, { env: 1.1, vc: true }), glove: gm(0x6c5e4a, 0.92, 1.0), gloveP: gm(0x8a7b66, 1, 0.9), gloveD: gm(0x24231f, 0.58, 1.25),
    gloveV: gm(0xffffff, 0.9, 1.0) }); // the hand mesh: shell / suede / rubber come in as vertex colours
}

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const Y = V(0, 1, 0), X = V(1, 0, 0), _q = new THREE.Quaternion(), _s = V(1, 1, 1);

export const CURL = { // [mcp, pip, dip] per finger (radians of flexion); with `grip` these are upper limits
  open: [[0.12, 0.15, 0.08], [0.1, 0.15, 0.08], [0.12, 0.18, 0.1], [0.16, 0.22, 0.12]],
  relax: [[0.35, 0.45, 0.25], [0.4, 0.5, 0.28], [0.45, 0.55, 0.3], [0.5, 0.6, 0.32]],
  fist: [[1.5, 1.6, 0.75], [1.5, 1.62, 0.75], [1.5, 1.62, 0.75], [1.48, 1.6, 0.72]],
  point: [[0.06, 0.08, 0.05], [1.5, 1.62, 0.75], [1.5, 1.62, 0.75], [1.48, 1.6, 0.72]],
};

// ---- the hand mesh: an anatomical skinned right hand (25 WebXR joints), posed by forward kinematics and baked
const FINGERS = ['index-finger', 'middle-finger', 'ring-finger', 'pinky-finger'];
const SEG = ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'];
const TH = ['thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip'];
const FAN = [0.07, 0.0, -0.06, -0.13];            // how far each finger fans per unit of `spread`
const GLOVE = 0.0016, RF = 0.0094;
let KG0 = null, FG0 = null;
const KG = () => KG0 || (KG0 = new RoundedBoxGeometry(0.066, 0.008, 0.024, 2, 0.0034));
const FG = () => FG0 || (FG0 = new RoundedBoxGeometry(0.015, 0.0045, 0.02, 2, 0.0019));
export const HSTATS = []; if (typeof window !== 'undefined') window.__hstats = HSTATS;
const PALM_C = new THREE.Vector3(-0.002, -0.0303, -0.062);  // middle of the palm's surface, hand-local (glove included)                  // glove thickness added to the skin; finger radius for contact tests
let HM = null;
function handMesh() {
  if (HM) return HM;
  const n = HAND.names.length, bind = [], rel = {}, idx = (nm) => HAND.names.indexOf(nm);
  for (let i = 0; i < n; i++) bind.push(new THREE.Matrix4().fromArray(HAND.bind, i * 16));
  const inv = bind.map((m) => m.clone().invert());
  const chain = (names) => names.map(idx);
  const fingers = FINGERS.map((f) => chain(SEG.map((s) => `${f}-${s}`))), thumb = chain(TH);
  for (const c of [...fingers, thumb]) for (let k = 1; k < c.length; k++) rel[c[k]] = inv[c[k - 1]].clone().multiply(bind[c[k]]);
  // glove panels from the rest pose, as vertex colours so the seams stay smooth: suede palm and finger pads, black rubber
  // knuckle and finger guards on the back, coyote shell elsewhere
  const P = HAND.pos, N = HAND.nrm, I = HAND.idx, vn = P.length / 3, col = new Float32Array(vn * 3);
  const shell = new THREE.Color(0x5d5141), suede = new THREE.Color(0x857661), rubber = new THREE.Color(0x232220), cc = new THREE.Color();
  const ss = (a, b2, x) => { const t = clamp((x - a) / (b2 - a), 0, 1); return t * t * (3 - 2 * t); };
  const band = (z, a, b2, e) => ss(a - e, a + e, -z) * (1 - ss(b2 - e, b2 + e, -z));
  for (let v = 0; v < vn; v++) {
    const x = P[v * 3], z = P[v * 3 + 2], ny = N[v * 3 + 1];
    const wp = ss(-0.12, -0.5, ny) * ss(-0.075, -0.055, x);
    const wg = ss(0.3, 0.62, ny) * ss(-0.042, -0.03, x) * Math.max(band(z, 0.066, 0.097, 0.004), band(z, 0.11, 0.128, 0.003));
    cc.copy(shell).lerp(suede, wp).lerp(rubber, wg);
    col[v * 3] = cc.r; col[v * 3 + 1] = cc.g; col[v * 3 + 2] = cc.b;
  }
  // each vertex's dominant joint, and per joint the vertices it carries (for contact tests while a joint closes)
  const dom = new Uint8Array(P.length / 3), byJ = Array.from({ length: n }, () => []);
  for (let v = 0; v < dom.length; v++) { let bj = 0, bw = -1; for (let c = 0; c < 4; c++) if (HAND.wgt[v * 4 + c] > bw) { bw = HAND.wgt[v * 4 + c]; bj = HAND.jnt[v * 4 + c]; } dom[v] = bj; byJ[bj].push(v); }
  const palmJ = new Set([idx('wrist'), ...fingers.map((c) => c[0]), thumb[0]]), palm = [];
  for (let v = 0; v < P.length / 3; v += 2) { let bj = 0, bw = -1; for (let c = 0; c < 4; c++) if (HAND.wgt[v * 4 + c] > bw) { bw = HAND.wgt[v * 4 + c]; bj = HAND.jnt[v * 4 + c]; } if (palmJ.has(bj)) palm.push(v); }
  return (HM = { bind, inv, rel, fingers, thumb, wrist: idx('wrist'), col, palm, dom, byJ });
}
const _m1 = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _qq = new THREE.Quaternion(), _e = new THREE.Euler(), _p0 = new THREE.Vector3(), _p1 = new THREE.Vector3();
function jointR(flex, fan = 0) { return _m2.makeRotationFromEuler(_e.set(-flex, fan, 0, 'YXZ')); }

// signed distance from point p to the grip primitives (hand-local, already un-mirrored)
function gripDist(p, prims) {
  let d = 1e9;
  for (const g of prims) {
    if (g.cap) { // segment a-b, radius r
      const t = clamp(_p0.subVectors(p, g.a).dot(g.ab) / g.l2, 0, 1);
      d = Math.min(d, _p1.copy(g.a).addScaledVector(g.ab, t).distanceTo(p) - g.r);
    } else if (g.cyl) { // capped cylinder along local Y
      const q = _p0.copy(p).applyMatrix4(g.inv), dr = Math.hypot(q.x, q.z) - g.r, dy = Math.abs(q.y) - g.hh;
      d = Math.min(d, Math.hypot(Math.max(dr, 0), Math.max(dy, 0)) + Math.min(Math.max(dr, dy), 0));
    } else { // oriented box with rounded edges
      const q = _p0.copy(p).applyMatrix4(g.inv), hx = Math.abs(q.x) - g.h.x, hy = Math.abs(q.y) - g.h.y, hz = Math.abs(q.z) - g.h.z;
      d = Math.min(d, Math.hypot(Math.max(hx, 0), Math.max(hy, 0), Math.max(hz, 0)) + Math.min(Math.max(hx, hy, hz), 0) - (g.rr || 0));
    }
  }
  return d;
}
// Close joint k of chain c from 0 toward `max` until the skin it carries (this phalanx and everything beyond it, distal
// joints straight for now) touches the grip. Real mesh vertices are tested, so knuckles and pads do not sink in either.
const _t = [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()], _sv = new THREE.Vector3();
function closeJoint(P, c, k, max, prims, fan) {
  // scan from fully closed toward open and keep the tightest angle whose skin is clear of the grip: a finger that would
  // pass through a trigger guard when straight still wraps the grip behind it
  const steps = Math.max(1, Math.ceil(max / 0.03));
  let bestA = 0, bestPen = -1e9;
  for (let s = steps; s >= 0; s--) {
    const a = (max * s) / steps;
    _t[k].copy(P[c[k - 1]]).multiply(HM.rel[c[k]]).multiply(jointR(a, k === 1 ? fan : 0));
    for (let j = k + 1; j < c.length; j++) _t[j].copy(_t[j - 1]).multiply(HM.rel[c[j]]);
    let worst = 1;
    for (let j = k; j < c.length && worst > -0.02; j++) {
      const S = _m1.copy(_t[j]).multiply(HM.inv[c[j]]), list = HM.byJ[c[j]];
      for (let i = 0; i < list.length; i += 2) {
        const v = list[i];
        _sv.set(HAND.pos[v * 3] + HAND.nrm[v * 3] * GLOVE, HAND.pos[v * 3 + 1] + HAND.nrm[v * 3 + 1] * GLOVE, HAND.pos[v * 3 + 2] + HAND.nrm[v * 3 + 2] * GLOVE).applyMatrix4(S);
        const d = gripDist(_sv, prims); if (d < worst) worst = d;
      }
    }
    if (worst >= 0.0003) return a;                 // clear: the tightest closure that does not sink in
    if (worst > bestPen) { bestPen = worst; bestA = a; }
  }
  return bestA;
}

// Orthonormal hand frame: columns (fwd x up, up, -fwd), origin at the wrist.
export function handFrame(wrist, fwd, up, out = new THREE.Matrix4()) {
  const f = V(...fwd).normalize(), u = V(...up), x = V();
  u.addScaledVector(f, -u.dot(f)).normalize(); x.crossVectors(f, u);
  return out.makeBasis(x, u, f.clone().negate()).setPosition(V(...wrist));
}

/**
 * Gloved hand. o = { side:'R'|'L', wrist, fwd, up, curl:[[mcp,pip,dip]x4] | CURL key, spread:+-rad (fan the fingers),
 *   thumb:{ dir:[x,y,z] hand-local start direction, to:[x,y,z] bend target, bend:[cmc,mcp,ip] }, elbow:[x,y,z] (adds the sleeve),
 *   cuff:true, keys:{g,p,d} }
 * Returns the hand matrix and hand-local fingertip helpers in target space (tips[i], thumbTip).
 */
export function hand(b, o) {
  const mirror = o.side === 'L', k = o.keys || { g: 'glove', p: 'gloveP', d: 'gloveD' };
  const curl = typeof o.curl === 'string' ? CURL[o.curl] : o.curl || CURL.relax;
  const H = handMesh(), n = H.bind.length;
  const src = o.grip === false ? null : o.grip || b.prims;
  // grip primitives into hand-local (un-mirrored) space, keeping only those near this hand
  const prep = (mm, W0) => {
    const toL = mm.clone().invert(); if (mirror) toL.premultiply(_m1.makeScale(-1, 1, 1));
    const out = [];
    for (const g of src) {
      if (g.cap) { const a = V(...g.cap[0]), c = V(...g.cap[1]); if (Math.min(a.distanceTo(W0), c.distanceTo(W0)) > 0.4) continue;
        a.applyMatrix4(toL); c.applyMatrix4(toL); const ab = c.clone().sub(a); out.push({ cap: true, a, ab, l2: Math.max(1e-9, ab.lengthSq()), r: g.cap[2] }); continue; }
      const [c0, , e] = g.box ? [g.box[0], 0, g.box[2]] : [g.cyl[0], 0, g.cyl[3]], ext = g.box ? Math.hypot(...g.box[1]) : Math.hypot(g.cyl[1], g.cyl[2]);
      if (V(...c0).distanceTo(W0) - ext > 0.24) continue;
      const Wm = new THREE.Matrix4().compose(V(...c0), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(e || [0, 0, 0]))), V(1, 1, 1));
      const L = toL.clone().multiply(Wm); if (mirror) L.multiply(_m1.makeScale(-1, 1, 1));
      out.push(g.box ? { inv: L.clone().invert(), h: V(...g.box[1]), rr: g.rr || 0 } : { cyl: true, inv: L.clone().invert(), r: g.cyl[1], hh: g.cyl[2] });
    }
    return out.length ? out : null;
  };
  const pose = (prims) => {
    const P = new Array(n);
    P[H.wrist] = H.bind[H.wrist].clone();
    const sp = o.spread || 0;
    H.fingers.forEach((c, i) => {
      P[c[0]] = H.bind[c[0]].clone();
      const lim = curl[i], fan = FAN[i] * sp;
      for (let kk = 1; kk <= 3; kk++) {
        const a = prims ? closeJoint(P, c, kk, lim[kk - 1], prims, fan) : lim[kk - 1];
        P[c[kk]] = P[c[kk - 1]].clone().multiply(H.rel[c[kk]]).multiply(jointR(a, kk === 1 ? fan : 0));
      }
      P[c[4]] = P[c[3]].clone().multiply(H.rel[c[4]]);
    });
    // thumb: point the metacarpal along `dir` (hand-local), then flex; the last two joints close onto the grip. If even
    // an open thumb would sink into the grip, swing the metacarpal a little until it rides on the surface instead.
    const th = o.thumb || {}, c = H.thumb, bend = th.bend || [0.1, 0.25, 0.25];
    const B0 = H.bind[c[0]], bd = V(0, 0, -1).transformDirection(B0), want0 = th.dir ? V(...th.dir).normalize() : bd;
    const thumbAt = (want) => {
      _qq.setFromUnitVectors(bd, want);
      P[c[0]] = new THREE.Matrix4().makeRotationFromQuaternion(_qq).multiply(B0.clone().setPosition(0, 0, 0)).setPosition(_p0.setFromMatrixPosition(B0));
      P[c[0]].multiply(jointR(bend[0]));
      for (let kk = 1; kk <= 2; kk++) {
        const a = prims && th.solve !== false ? closeJoint(P, c, kk, bend[kk] + 0.5, prims, 0) : bend[kk];
        P[c[kk]] = P[c[kk - 1]].clone().multiply(H.rel[c[kk]]).multiply(jointR(a));
      }
      P[c[3]] = P[c[2]].clone().multiply(H.rel[c[3]]);
      if (!prims) return 0;
      let worst = 0;
      for (const j of c) { const S = _m1.copy(P[j]).multiply(H.inv[j]); for (const v of H.byJ[j]) { const d = gripDist(_sv.set(HAND.pos[v * 3], HAND.pos[v * 3 + 1], HAND.pos[v * 3 + 2]).applyMatrix4(S), prims); if (d < worst) worst = d; } }
      return -worst;
    };
    let pen = thumbAt(want0);
    if (pen > 0.0008) {
      let best = { pen, w: want0.clone() };
      const ax = [V(0, 1, 0), V(0, -1, 0), V(1, 0, 0), V(-1, 0, 0), V(0, 0, 1), V(0, 0, -1)];
      for (const ang of [0.15, 0.3, 0.45, 0.6]) {
        for (const a of ax) {
          const w = want0.clone().applyAxisAngle(V().crossVectors(want0, a).normalize(), ang);
          const pp = thumbAt(w); if (pp < best.pen - 1e-5) best = { pen: pp, w };
        }
        if (best.pen < 0.0008) break;
      }
      thumbAt(best.w);
    }
    return P;
  };
  const skinV = (P, vi, out) => { // posed position of rest vertex vi (hand-local, un-mirrored)
    out.set(0, 0, 0);
    for (let c = 0; c < 4; c++) { const w = HAND.wgt[vi * 4 + c]; if (w <= 0) continue; const j = HAND.jnt[vi * 4 + c];
      out.addScaledVector(_p0.set(HAND.pos[vi * 3], HAND.pos[vi * 3 + 1], HAND.pos[vi * 3 + 2]).applyMatrix4(_m1.copy(P[j]).multiply(H.inv[j])), w); }
    return out;
  };
  // place (by the wrist, or by where the middle of the palm should touch), pose, and push the palm out of anything it
  // sinks into (a few passes; the fingers re-close each time)
  let wrist;
  if (o.palm) { const f0 = handFrame([0, 0, 0], o.fwd, o.up); wrist = V(...o.palm).sub(PALM_C.clone().applyMatrix4(f0)); }
  else wrist = V(...o.wrist);
  o = { ...o, wrist: o.wrist || wrist.toArray() };
  let m = handFrame(wrist.toArray(), o.fwd, o.up), prims = src && src.length ? prep(m, wrist) : null, P = pose(prims);
  if (prims && o.pushOut !== false) {
    const q = V(), gq = V(), e = 0.0015;
    for (let it = 0; it < 6; it++) {
      let worst = 0, wv = -1;
      for (const vi of H.palm) { skinV(P, vi, q); const dd = gripDist(q, prims); if (dd < worst) { worst = dd; wv = vi; } }
      if (worst > -0.0008) break;
      skinV(P, wv, q);
      gq.set(gripDist(_p1.set(q.x + e, q.y, q.z), prims) - gripDist(_p1.set(q.x - e, q.y, q.z), prims),
        gripDist(_p1.set(q.x, q.y + e, q.z), prims) - gripDist(_p1.set(q.x, q.y - e, q.z), prims),
        gripDist(_p1.set(q.x, q.y, q.z + e), prims) - gripDist(_p1.set(q.x, q.y, q.z - e), prims)).normalize();
      if (mirror) gq.x = -gq.x;
      wrist.add(gq.transformDirection(m).multiplyScalar(-worst + 0.0012));
      m = handFrame(wrist.toArray(), o.fwd, o.up); prims = prep(m, wrist); P = pose(prims);
      if (!prims) break;
    }
  }
  // bookkeeping for tests: how deep the worst vertex still sits inside what this hand holds
  if (prims) {
    let worst = 0, wj = -1; const q = V(), per = {};
    for (let vi = 0; vi < HAND.pos.length / 3; vi += 2) { skinV(P, vi, q); const dd = gripDist(q, prims); if (dd < worst) { worst = dd; wj = H.dom[vi]; } const nm = HAND.names[H.dom[vi]]; if (dd < -0.002) per[nm] = Math.max(per[nm] || 0, +(-dd * 1000).toFixed(1)); }
    HSTATS.push({ tag: o.tag || o.side, pen: +(-worst * 1000).toFixed(1), at: wj >= 0 ? HAND.names[wj] : '', per, push: +wrist.distanceTo(V(...o.wrist)).toFixed(4) });
  }
  // skin on the CPU and bake: three geometries by glove region
  const S = P.map((Mj, j) => Mj.clone().multiply(H.inv[j]));
  const pos = HAND.pos, nrm = HAND.nrm, J = HAND.jnt, Wt = HAND.wgt, I = HAND.idx, vn = pos.length / 3;
  const outP = new Float32Array(vn * 3), outN = new Float32Array(vn * 3), v = V(), nn = V(), acc = V(), accN = V(), t3 = new THREE.Matrix3();
  for (let i = 0; i < vn; i++) {
    nn.set(nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2]);
    v.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]).addScaledVector(nn, GLOVE);
    acc.set(0, 0, 0); accN.set(0, 0, 0);
    for (let c = 0; c < 4; c++) {
      const w = Wt[i * 4 + c]; if (w <= 0) continue;
      const Sj = S[J[i * 4 + c]];
      acc.addScaledVector(_p0.copy(v).applyMatrix4(Sj), w);
      accN.addScaledVector(_p1.copy(nn).applyMatrix3(t3.setFromMatrix4(Sj)), w);
    }
    accN.normalize();
    if (mirror) { acc.x = -acc.x; accN.x = -accN.x; }
    outP.set([acc.x, acc.y, acc.z], i * 3); outN.set([accN.x, accN.y, accN.z], i * 3);
  }
  const list = new Uint16Array(I.length);
  for (let t = 0; t < I.length / 3; t++) { const a = I[t * 3], bb = I[t * 3 + 1], c = I[t * 3 + 2]; list[t * 3] = a; list[t * 3 + 1] = mirror ? c : bb; list[t * 3 + 2] = mirror ? bb : c; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(outP, 3)); g.setAttribute('normal', new THREE.BufferAttribute(outN, 3));
  g.setAttribute('color', new THREE.BufferAttribute(H.col, 3)); g.setIndex(new THREE.BufferAttribute(list, 1));
  b.add(g, k.v || 'gloveV', 'keep', m);
  // hard parts that ride on the bones: a moulded knuckle guard over the MCP row and a pad on each proximal phalanx
  { const S = _m1.makeScale(-1, 1, 1), put = (geo, Lp) => { const L = mirror ? S.clone().multiply(Lp).multiply(S) : Lp; b.add(geo, k.d, 0xffffff, m.clone().multiply(L)); };
    put(KG(), new THREE.Matrix4().compose(V(0.0065, 0.0118, -0.0835), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.08, -0.24, 0)), V(1, 1, 1)));
    H.fingers.forEach((c, i) => {
      const L1 = _p0.setFromMatrixPosition(H.rel[c[2]]).length(), w = [0.0155, 0.016, 0.015, 0.0125][i];
      put(FG(), P[c[1]].clone().multiply(new THREE.Matrix4().compose(V(0, 0.0098, -L1 * 0.52), _qq.identity(), V(w / 0.015, 1, (L1 * 0.5) / 0.02))));
    }); }
  const tips = H.fingers.map((c) => { const t = V().setFromMatrixPosition(P[c[4]]); if (mirror) t.x = -t.x; return t.applyMatrix4(m); });
  const thumbTip = V().setFromMatrixPosition(P[H.thumb[3]]); if (mirror) thumbTip.x = -thumbTip.x; thumbTip.applyMatrix4(m);
  // gauntlet cuff with a strap, then the sleeve. With an elbow given, both follow the forearm (wrist -> elbow), not the hand,
  // so a cocked wrist bends at the joint instead of kinking the cuff; their cross-section stays flat like a real wrist.
  if (o.cuff !== false) {
    const elb = o.elbow ? V(...o.elbow).add(wrist).sub(V(...o.wrist)) : null;        // the sleeve follows any push-out
    const hx = V().setFromMatrixColumn(m, 0), dirE = elb ? elb.clone().sub(wrist).normalize() : V().setFromMatrixColumn(m, 2);
    const W0 = wrist.clone(), xc = hx.addScaledVector(dirE, -hx.dot(dirE)).normalize(), zc = V().crossVectors(xc, dirE);
    const basis = new THREE.Matrix4().makeBasis(xc, dirE, zc);
    const put = (geo, t, sx, sz, key) => { const mm = basis.clone().scale(V(sx, 1, sz)); mm.setPosition(W0.clone().addScaledVector(dirE, t)); b.add(geo, key, 0xffffff, mm); };
    put(new THREE.CylinderGeometry(0.036, 0.0325, 0.055, 16), 0.022, 1.12, 0.8, k.g);
    put(new THREE.CylinderGeometry(0.0378, 0.037, 0.017, 16), 0.03, 1.12, 0.82, k.d);
    if (o.elbow) {
      const L = elb.distanceTo(W0), r0 = o.r0 ?? 0.041, r1 = o.r1 ?? 0.05;
      put(new THREE.CylinderGeometry(r1, r0, L - 0.045, 16, 1, true), 0.045 + (L - 0.045) / 2, 1.1, 0.9, 'sleeve');
      put(new THREE.CylinderGeometry(r0 + 0.0035, r0 + 0.002, 0.024, 16), 0.054, 1.1, 0.9, 'sleeve'); // hem
      for (const t of [0.28, 0.5]) put(new THREE.TorusGeometry(r0 + (r1 - r0) * t, 0.0032, 6, 18).rotateX(Math.PI / 2), 0.045 + (L - 0.045) * t, 1.1, 0.9, 'sleeve');
    }
  }
  return { m, tips, thumbTip };
}
