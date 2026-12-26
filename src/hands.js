// Gloved hands shared by every first-person view (rifles, pistol, launchers, DShK, grenade throw, knife, the finale's arm).
// The hand is an anatomical skinned mesh (WebXR generic hand, 25 joints) posed by forward kinematics and baked into the
// builder: coyote shell, suede palm and pads, black rubber knuckle and finger guards, a strapped gauntlet cuff and a sleeve.
// A pose is a wrist point, the direction the straight fingers would point (fwd) and the back-of-hand normal (up);
// fingers flex toward the palm, and with `grip` primitives each joint closes until its phalanx touches the grip, so
// fingers wrap what they hold instead of passing through it. Right hand: thumb on hand-local -X; the left is the mirror.
import { THREE, clamp } from './core.js';
import { gauntletMaterial, addGlove } from './gauntlet.js';
import { HAND } from './handmesh.js';
import { sleeveMaterials, forearm } from './sleeves.js';

// coyote gloves with suede palms and black rubber guards, multicam sleeves (call after makePBR)
let GM = null;
export function gloveMats() {
  if (GM) return GM;
  return (GM = { ...sleeveMaterials(), gloveV: gauntletMaterial() });
}

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const Y = V(0, 1, 0), X = V(1, 0, 0), _q = new THREE.Quaternion(), _s = V(1, 1, 1);

export const CURL = { // [mcp, pip, dip] per finger (radians of flexion); with `grip` these are upper limits
  open: [[0.12, 0.15, 0.08], [0.1, 0.15, 0.08], [0.12, 0.18, 0.1], [0.16, 0.22, 0.12]],
  relax: [[0.35, 0.45, 0.25], [0.4, 0.5, 0.28], [0.45, 0.55, 0.3], [0.5, 0.6, 0.32]],
  fist: [[1.25,1.47,.58],[1.27,1.46,.59],[1.3,1.45,.61],[1.32,1.44,.62]],
  point: [[.06,.08,.05],[1.27,1.46,.59],[1.3,1.45,.61],[1.32,1.44,.62]],
};

// ---- the hand mesh: an anatomical skinned right hand (25 WebXR joints), posed by forward kinematics and baked
const FINGERS = ['index-finger', 'middle-finger', 'ring-finger', 'pinky-finger'];
const SEG = ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'];
const TH = ['thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip'];
const FIST_THUMB = { dir:[-.87,-1,-.06], bend:[.4,1.19,1.13] }; // thumb folded across the middle phalanges of a fist
const FAN = [0.07, 0.0, -0.06, -0.13];            // how far each finger fans per unit of `spread`
// The scanned hand is a slim bare hand; a soldier's gloved hand is broader and thicker with blunt fingertips. So the rest
// mesh is widened and thickened (palm and finger spacing), each finger is inflated round its bones (more toward the tips,
// as a glove's padding is), and the rubber guards are moulded into the skin as raised panels that move with the knuckles.
const SCALE = new THREE.Vector3(1.1, 1.13, 0.965), PIVOT = new THREE.Vector3(0.004, -0.01, 0);
const PAD = { wrist: 0.0034, metacarpal: 0.0032, 'phalanx-proximal': 0.0033, 'phalanx-intermediate': 0.0039, 'phalanx-distal': 0.0043, tip: 0.0043 };
const GUARD = 0.0017, PADG = 0.0013, SQUEEZE = 0.0035;                 // knuckle guard / finger pad relief
const LOG = typeof location !== 'undefined' && /handlog/.test(location.search) ? (window.__handLog = []) : null; // ?handlog: record every hand() call (lab replay)
export const HSTATS = []; if (typeof window !== 'undefined') window.__hstats = HSTATS;
const PALM_C = new THREE.Vector3();                  // middle of the palm's surface, hand-local (glove included); set by handMesh()
let HM = null;
function handMesh() {
  if (HM) return HM;
  const n = HAND.names.length, idx = (nm) => HAND.names.indexOf(nm);
  const P0 = HAND.pos, N0 = HAND.nrm, vn = P0.length / 3, Wt = HAND.wgt, Jt = HAND.jnt;
  const sc = (v) => v.sub(PIVOT).multiply(SCALE).add(PIVOT);
  const bind0 = [], bind = [];
  for (let i = 0; i < n; i++) { const m = new THREE.Matrix4().fromArray(HAND.bind, i * 16); bind0.push(m); bind.push(m.clone().setPosition(sc(V().setFromMatrixPosition(m)))); }
  const inv = bind.map((m) => m.clone().invert()), rel = {};
  const chain = (names) => names.map(idx);
  const fingers = FINGERS.map((f) => chain(SEG.map((s) => `${f}-${s}`))), thumb = chain(TH);
  for (const c of [...fingers, thumb]) for (let k = 1; k < c.length; k++) rel[c[k]] = inv[c[k - 1]].clone().multiply(bind[c[k]]);
  const padOf = (nm) => { for (const k in PAD) if (nm.endsWith(k)) return PAD[k]; return PAD.metacarpal; };
  const jPad = HAND.names.map((nm) => (nm.startsWith('thumb') ? padOf(nm) * 0.95 : padOf(nm)));
  // glove panels, worked out on the bare rest hand in each finger's own frame: suede palm and finger pads, a black rubber
  // knuckle guard across the MCP row and a rubber pad on the back of each proximal phalanx, coyote shell elsewhere
  const shell = new THREE.Color(0xf6f5f2), suede = new THREE.Color(0xe0dfdc), rubber = new THREE.Color(0xb6b2ad), cc = new THREE.Color();
  const ss = (a, b2, x) => { const t = clamp((x - a) / (b2 - a), 0, 1); return t * t * (3 - 2 * t); };
  const fr = fingers.map((c) => { const B = bind0[c[1]]; return { o: V().setFromMatrixPosition(B), x: V().setFromMatrixColumn(B, 0), y: V().setFromMatrixColumn(B, 1), z: V().setFromMatrixColumn(B, 2), L: V().setFromMatrixPosition(bind0[c[2]]).distanceTo(V().setFromMatrixPosition(B)), j: c[1] }; });
  const col = new Float32Array(vn * 3), pos = new Float32Array(vn * 3), nrm = new Float32Array(vn * 3), p = V(), nn = V(), d = V(), iS = V(1 / SCALE.x, 1 / SCALE.y, 1 / SCALE.z);
  for (let v = 0; v < vn; v++) {
    p.set(P0[v * 3], P0[v * 3 + 1], P0[v * 3 + 2]); nn.set(N0[v * 3], N0[v * 3 + 1], N0[v * 3 + 2]);
    let bj = 0, bw = -1; for (let c = 0; c < 4; c++) if (Wt[v * 4 + c] > bw) { bw = Wt[v * 4 + c]; bj = Jt[v * 4 + c]; }
    let guard = 0, pad = 0;
    if (!HAND.names[bj].startsWith('thumb')) for (let i = 0; i < 4; i++) {
      const F = fr[i]; d.subVectors(p, F.o); const s = -d.dot(F.z), lx = d.dot(F.x), dors = ss(0.3, 0.62, nn.dot(F.y));
      const side = ss(0.0125, 0.0095, Math.abs(lx)) * (i === 0 ? ss(-0.016, -0.01, lx) : 1) * (i === 3 ? ss(0.016, 0.01, lx) : 1);
      guard = Math.max(guard, dors * ss(-0.022, -0.016, s) * ss(0.011, 0.005, s) * side);
      if (bj === F.j) pad = Math.max(pad, dors * ss(0.26, 0.34, s / F.L) * ss(0.82, 0.74, s / F.L) * ss(0.0095, 0.007, Math.abs(lx)));
    }
    const palm = ss(-0.12, -0.5, nn.y) * ss(-0.075, -0.055, p.x);
    cc.copy(shell).lerp(suede, palm).lerp(rubber, Math.max(guard, pad));
    col.set([cc.r, cc.g, cc.b], v * 3);
    let e = 0; for (let c = 0; c < 4; c++) e += Wt[v * 4 + c] * jPad[Jt[v * 4 + c]];
    e *= 0.5 + 0.5 * ss(-0.45, 0.35, nn.y);           // the palm side of a glove is thin leather; the padding is on the back
    e += guard * GUARD + pad * PADG;
    nn.multiply(iS).normalize();
    sc(p).addScaledVector(nn, e);
    const tw = 1 - 0.16 * ss(-0.014, 0.012, P0[v * 3 + 2]);  // the forearm end tucks into the gauntlet cuff
    p.x = 0.001 + (p.x - 0.001) * tw; p.y = -0.001 + (p.y + 0.001) * tw;
    pos.set([p.x, p.y, p.z], v * 3); nrm.set([nn.x, nn.y, nn.z], v * 3);
  }
  // the palm point hands are placed by: the skin over the middle of the palm
  { let best = 1e9, bv = 0; const want = V(-0.002, -0.0303 + 0.0016, -0.062);
    for (let v = 0; v < vn; v++) { const dd = want.distanceTo(V(P0[v * 3], P0[v * 3 + 1], P0[v * 3 + 2])); if (N0[v * 3 + 1] < -0.6 && dd < best) { best = dd; bv = v; } }
    PALM_C.set(pos[bv * 3], pos[bv * 3 + 1], pos[bv * 3 + 2]); }
  // each vertex's dominant joint, and per joint the vertices it carries (for contact tests while a joint closes)
  const dom = new Uint8Array(vn), byJ = Array.from({ length: n }, () => []);
  for (let v = 0; v < vn; v++) { let bj = 0, bw = -1; for (let c = 0; c < 4; c++) if (Wt[v * 4 + c] > bw) { bw = Wt[v * 4 + c]; bj = Jt[v * 4 + c]; } dom[v] = bj; byJ[bj].push(v); }
  const palmJ = new Set([idx('wrist'), ...fingers.map((c) => c[0]), thumb[0]]), palm = [];
  for (let v = 0; v < vn; v += 2) if (palmJ.has(dom[v])) palm.push(v);
  return (HM = { bind, inv, rel, fingers, thumb, wrist: idx('wrist'), col, pos, nrm, palm, dom, byJ });
}
const _m1 = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _qq = new THREE.Quaternion(), _e = new THREE.Euler(), _p0 = new THREE.Vector3(), _p1 = new THREE.Vector3();
function jointR(flex, fan = 0) { return _m2.makeRotationFromEuler(_e.set(-flex, fan, 0, 'YXZ')); }

// signed distance from point p to the grip primitives (hand-local, already un-mirrored)
function gripDist(p, prims, far = 0.06) {
  let d = far;                                       // nothing here cares how far away a part is beyond a few cm
  for (const g of prims) {
    if (p.distanceTo(g.c) - g.e >= d) continue;      // its bounding sphere is already further than the nearest part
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
// Close a finger (or the thumb's last two joints) onto the grip: all its joints flex together toward their limits, the way
// a hand closes; when a phalanx touches the grip, it and every joint before it stop, and the joints beyond it keep
// closing, so the finger wraps whatever it holds (a straight tip never decides where the knuckle stops). A phalanx that
// starts inside a part (a finger behind a trigger guard) is ignored until it comes clear. Real skin vertices are tested.
const _t = [], _sv = new THREE.Vector3(), _gp = new THREE.Vector3(), _near = [];
function closeChain(P, c, lims, prims, fan, steps = 28) {
  const nJ = c.length - 2, ang = [0, 0, 0, 0], prev = [0, 0, 0, 0], lock = [true, false, false, false], inside = [false, false, false, false];
  const put = () => { for (let k = 1; k <= nJ; k++) P[c[k]] = (P[c[k]] || new THREE.Matrix4()).copy(P[c[k - 1]]).multiply(HM.rel[c[k]]).multiply(jointR(ang[k], k === 1 ? fan : 0));
    P[c[nJ + 1]] = (P[c[nJ + 1]] || new THREE.Matrix4()).copy(P[c[nJ]]).multiply(HM.rel[c[nJ + 1]]); };
  const seg = (k) => { // deepest skin point of phalanx k (the last one carries the tip) against the parts near it
    _p0.setFromMatrixPosition(P[c[k]]); _p1.setFromMatrixPosition(P[c[k + 1]]);
    const r = _p0.distanceTo(_p1) * 0.5 + 0.018; _sv.addVectors(_p0, _p1).multiplyScalar(0.5);
    _near.length = 0; for (const g of prims) { _t[0] = g; if (gripDist(_sv, _t) < r) _near.push(g); }
    if (!_near.length) return 1;
    let worst = 1;
    for (let j = k; j <= (k === nJ ? k + 1 : k); j++) {
      const S = _m1.copy(P[c[j]]).multiply(HM.inv[c[j]]), list = HM.byJ[c[j]];
      for (let i = 0; i < list.length; i++) { const v = list[i]; const d = gripDist(_sv.set(HM.pos[v * 3], HM.pos[v * 3 + 1], HM.pos[v * 3 + 2]).applyMatrix4(S), _near); if (d < worst) worst = d; }
    }
    return worst;
  };
  const CLR = -0.0009; _t.length = 1;                 // pads press ~1 mm into what they hold
  put(); for (let k = 1; k <= nJ; k++) inside[k] = seg(k) < CLR;
  for (let s = 1; s <= steps; s++) {
    let moving = false;
    for (let k = 1; k <= nJ; k++) { prev[k] = ang[k]; if (!lock[k]) { ang[k] = (lims[k - 1] * s) / steps; moving = true; } }
    if (!moving) break;
    put();
    for (let k = 1; k <= nJ; k++) {
      const w = seg(k);
      if (inside[k]) { if (w >= CLR) inside[k] = false; continue; }
      if (w < CLR) { for (let i = 1; i <= k; i++) if (!lock[i]) { ang[i] = prev[i]; lock[i] = true; } put(); }
    }
  }
  return ang;
}

// Trigger finger: choose MCP flexion and splay and PIP flexion (DIP following the PIP) that put the pad of the distal
// phalanx on `tgt` (hand-local), taking the nearest pose whose skin stays out of the gun.
const AIMTOL = 0.004; // a gloved finger is a snug fit in a trigger guard; its padding may press into the guard a little
function aimFinger(P, c, fan0, tgt, prims) {
  const L3 = V().setFromMatrixPosition(HM.rel[c[4]]).length(), pad = V(), M = [null, new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()], cand = [];
  const fk = (a1, a2, fa) => { M[1].copy(P[c[0]]).multiply(HM.rel[c[1]]).multiply(jointR(a1, fa)); M[2].copy(M[1]).multiply(HM.rel[c[2]]).multiply(jointR(a2));
    M[3].copy(M[2]).multiply(HM.rel[c[3]]).multiply(jointR(Math.min(0.95, a2 * 0.62))); return pad.set(0, -0.0085, -L3 * 0.45).applyMatrix4(M[3]); };
  const sample = (a1, a2, fa) => cand.push([fk(a1, a2, fa).distanceTo(tgt) + Math.abs(fa - fan0) * .004, a1, a2, fa]);
  // A coarse pass covers even a high pistol trigger. Refine near its closest
  // pose to get sub-millimetre corrections without a dense search everywhere.
  for (let fa = -.4; fa <= .401; fa += .1) for (let a1 = -.15; a1 <= 1.251; a1 += .1) {
    for (let a2 = 0; a2 <= 1.701; a2 += .1) sample(a1, a2, fan0 + fa);
  }
  const seed = cand.reduce((a, b) => a[0] < b[0] ? a : b);
  for (let d = -3; d <= 3; d++) for (let f = -4; f <= 4; f++) for (let t = -4; t <= 4; t++) {
    sample(clamp(seed[1] + f * .02, -.16, 1.26), clamp(seed[2] + t * .02, 0, 1.7), seed[3] + d * .02);
  }
  cand.sort((x, y) => x[0] - y[0]);
  let best = cand[0], bw = -1e9; P.aim0 = +(cand[0][0] * 1000).toFixed(1);
  for (const cd of cand.slice(0, 60)) {
    fk(cd[1], cd[2], cd[3]); let worst = 1;
    for (let k = 1; k <= 3 && worst > -AIMTOL; k++) { const S = _m1.copy(M[k]).multiply(HM.inv[c[k]]); for (const v of HM.byJ[c[k]]) { const d = gripDist(_sv.set(HM.pos[v * 3], HM.pos[v * 3 + 1], HM.pos[v * 3 + 2]).applyMatrix4(S), prims); if (d < worst) worst = d; } }
    if (worst > -AIMTOL) { best = cd; break; }
    if (worst > bw) { bw = worst; best = cd; }
  }
  fk(best[1], best[2], best[3]);
  for (let k = 1; k <= 3; k++) P[c[k]] = M[k].clone();
  P[c[4]] = M[3].clone().multiply(HM.rel[c[4]]);
  P.aimD = +(best[0] * 1000).toFixed(1);
  return [best[1], best[2], Math.min(0.95, best[2] * 0.62)].map((x) => +x.toFixed(2));
}

// Orthonormal hand frame: columns (fwd x up, up, -fwd), origin at the wrist.
export function handFrame(wrist, fwd, up, out = new THREE.Matrix4()) {
  const f = V(...fwd).normalize(), u = V(...up), x = V();
  u.addScaledVector(f, -u.dot(f)).normalize(); x.crossVectors(f, u);
  return out.makeBasis(x, u, f.clone().negate()).setPosition(V(...wrist));
}

// A firing thumb opposes the fingers around the rear of the grip. Closing
// all three bones about the same hinge can put it on the trigger side instead.
// Fit the arc in grip-local space and preserve every bind-pose bone length.
function opposeThumb(H, P, grip, pistol) {
  const toHand = grip.inv.clone().invert(), chain = H.thumb;
  const p = V().setFromMatrixPosition(H.bind[chain[0]]);
  const front = V(0, 0, -1), { x, z } = grip.h;
  const lift = pistol ? .043 : .024;
  const target = [
    [-.009, lift, z + .019, .12, .62, .85],
    [-x - .018, lift + .002, .015, -.58, .61, .54],
    [-x - .011, lift - .002, -.012, -.93, .33, .1],
  ];
  for (let i = 0; i < 3; i++) {
    const [a, b, c, nx, ny, nz] = target[i];
    const f = V(a, b, c).applyMatrix4(toHand).sub(p).normalize();
    const up = V(nx, ny, nz).transformDirection(toHand).projectOnPlane(f).normalize();
    const d = V().setFromMatrixPosition(H.rel[chain[i + 1]]);
    const bone = P[chain[i]].makeBasis(V().crossVectors(f, up), up, f.negate());
    _qq.setFromUnitVectors(d.clone().normalize(), front);
    bone.multiply(_m1.makeRotationFromQuaternion(_qq)).setPosition(p);
    p.copy(d.applyMatrix4(bone));
  }
  P[chain[3]].copy(P[chain[2]]).multiply(H.rel[chain[3]]);
}

// Follow the outer wall of the fore-end with the support thumb. Redirect the
// bind chain a joint at a time so its pad stays opposite the four fingers.
function wrapThumb(H,P,m,mirror,targets) {
  const back=m.clone().invert();
  if(mirror)back.premultiply(_m1.makeScale(-1,1,1));
  const chain=H.thumb,anchor=V().setFromMatrixPosition(H.bind[chain[0]]);
  const orientation=new THREE.Quaternion();
  for(let i=0;i<3;i++){
    const j=chain[i],d=V().setFromMatrixPosition(H.rel[chain[i+1]]);
    const dir=V(...targets[i]).applyMatrix4(back).sub(anchor).normalize();
    const q=new THREE.Quaternion().setFromRotationMatrix(H.bind[j]).premultiply(orientation);
    const swing=new THREE.Quaternion().setFromUnitVectors(d.clone().applyQuaternion(q).normalize(),dir);
    orientation.premultiply(swing);
    const bone=P[j].makeRotationFromQuaternion(q.premultiply(swing)).setPosition(anchor);
    anchor.copy(d.applyMatrix4(bone));
  }
  P[chain[3]].copy(P[chain[2]]).multiply(H.rel[chain[3]]);
}

// A moving grip has three samples. Only their positions and normals differ.
// Interpolate joint-local rotations, never fingertip coordinates, for the
// intermediate sample. All support grips end at one identical open pose so
// the same visible mesh can change contact surface mid-reach without a cut.
const WORK_GRIPS=new Set(['magHand','pkmCover','rocket','carry']);
const LIVE_GRIPS=new Set([...WORK_GRIPS,'rifleL','rifleR','pistolL','pistolR','rpgL','rpgR','iglaL','iglaR','nade','loopPull']);
function bakeRelease(b,key,o,m,H,P,mirror,prims){
  if(!LIVE_GRIPS.has(o.tag))return;
  const release=o.tag==='nade', trigger=!mirror, first=b.parts.get(key), shell=first.slice(-2);
  b.limb={tag:o.tag,frame:m,elbow:V(...o.elbow),target:WORK_GRIPS.has(o.tag)};
  // Fingers close progressively toward the little finger. Keep a cupped
  // palm while reaching, rather than spreading all four digits together.
  const cup=[[.44,.61,.29],[.53,.74,.35],[.67,.83,.39],[.78,.93,.43]];
  const end=P.slice();
  for(let f=0;f<(trigger?1:4);f++){
    const c=H.fingers[f],flex=trigger?[.045,.155,.085]:release?CURL.open[f]:cup[f];
    const fan=trigger?.116:FAN[f]*(release?.78:-.33);
    for(let i=1;i<=4;i++){
      end[c[i]]=end[c[i-1]].clone().multiply(H.rel[c[i]]);
      if(i<4)end[c[i]].multiply(jointR(flex[i-1],i===1?fan:0));
    }
  }
  if(!trigger){
    const c=H.thumb, B=H.bind[c[0]];
    const axis=V(0,0,-1).transformDirection(B);
    const to=release?V(-.93,-.32,-.48):V(-.84,-.51,-.29);
    const q=new THREE.Quaternion().setFromUnitVectors(axis,to.normalize());
    end[c[0]]=new THREE.Matrix4().makeRotationFromQuaternion(q)
      .multiply(B.clone().setPosition(0,0,0)).setPosition(V().setFromMatrixPosition(B));
    for(let i=1;i<=3;i++)end[c[i]]=end[c[i-1]].clone().multiply(H.rel[c[i]])
      .multiply(jointR(i===3?0:release?.13:i===1?.49:.35));
  }
  const mid=P.slice(), rot=new THREE.Quaternion(),dst=rot.clone();
  for(const chain of [...H.fingers,H.thumb]){
    for(let k=0;k<chain.length;k++){
      const j=chain[k], prev=chain[k-1];
      if(P[j]===end[j])continue;
      const src=k?P[prev].clone().invert().multiply(P[j]):P[j].clone();
      const goal=k?end[prev].clone().invert().multiply(end[j]):end[j];
      // Uncurl the outside fingers first on the narrow pistol magazine.
      // With a uniform blend the padded middle and ring fingers cross.
      const mix=o.compact?(chain===H.thumb?.55:[.39,.45,.56,.63][H.fingers.indexOf(chain)]):.5;
      rot.setFromRotationMatrix(src).slerp(dst.setFromRotationMatrix(goal),mix);
      const l=new THREE.Matrix4().makeRotationFromQuaternion(rot).setPosition(V().setFromMatrixPosition(src));
      mid[j]=k?mid[prev].clone().multiply(l):l;
    }
  }
  for(const pose of [mid,end]){
    const target={parts:new Map()};
    addGlove(target,true,m,mirror,key,H,pose.map((mat,i)=>mat.clone().multiply(H.inv[i])),trigger?prims:null,gripDist);
    const shapes=target.parts.get(key);
    for(let i=0;i<2;i++)for(const a of ['position','normal']){
      (shell[i].morphAttributes[a]??=[]).push(shapes[i].attributes[a]);
    }
  }
}

/**
 * Gloved hand. o = { side:'R'|'L', wrist | palm (where the middle of the palm touches), fwd, up, curl:[[mcp,pip,dip]x4] | CURL key,
 *   spread:+-rad (fan the fingers), thumb:{ dir:[x,y,z] hand-local metacarpal direction, bend:[cmc,mcp,ip], solve }, aim:{ f, at }
 *   (put finger f's pad on a point, e.g. the trigger), grip: prims to close onto (default: everything built so far) | false,
 *   pushOut, elbow:[x,y,z] (adds the sleeve), cuff:true, keys:{g,v}, tag }
 * Returns the hand matrix and hand-local fingertip helpers in target space (tips[i], thumbTip).
 */
export function hand(b, o) {
  if (LOG) LOG.push({ o: { ...o, grip: undefined, keys: undefined }, prims: o.grip === false ? null : o.grip || b.prims });
  const mirror = o.side === 'L', k = o.keys || {};
  const curl = typeof o.curl === 'string' ? CURL[o.curl] : o.curl || CURL.relax;
  const H = handMesh(), n = H.bind.length;
  const src = o.grip === false ? null : o.grip || b.prims;
  // grip primitives into hand-local (un-mirrored) space, keeping only those near this hand
  const prep = (mm, W0) => {
    const toL = mm.clone().invert(); if (mirror) toL.premultiply(_m1.makeScale(-1, 1, 1));
    const out = [];
    for (const g of src) {
      if (g.cap) { const a = V(...g.cap[0]), c = V(...g.cap[1]); if (Math.min(a.distanceTo(W0), c.distanceTo(W0)) > 0.4) continue;
        a.applyMatrix4(toL); c.applyMatrix4(toL); const ab = c.clone().sub(a);
        out.push({ cap: true, a, ab, l2: Math.max(1e-9, ab.lengthSq()), r: g.cap[2], c: a.clone().addScaledVector(ab, 0.5), e: ab.length() / 2 + g.cap[2] }); continue; }
      const [c0, , e] = g.box ? [g.box[0], 0, g.box[2]] : [g.cyl[0], 0, g.cyl[3]], ext = g.box ? Math.hypot(...g.box[1]) : Math.hypot(g.cyl[1], g.cyl[2]);
      if (V(...c0).distanceTo(W0) - ext > 0.24) continue;
      const Wm = new THREE.Matrix4().compose(V(...c0), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(e || [0, 0, 0]))), V(1, 1, 1));
      const L = toL.clone().multiply(Wm); if (mirror) L.multiply(_m1.makeScale(-1, 1, 1));
      const cL = V().setFromMatrixPosition(L);
      out.push(g.box ? { inv: L.clone().invert(), h: V(...g.box[1]), rr: g.rr || 0, c: cL, e: ext } : { cyl: true, inv: L.clone().invert(), r: g.cyl[1], hh: g.cyl[2], c: cL, e: ext });
    }
    return out.length ? out : null;
  };
  const pose = (prims) => {
    const P = new Array(n); P.ang = [];
    P[H.wrist] = H.bind[H.wrist].clone();
    const sp = o.spread || 0;
    const handle = o.clasp && prims ? [prims[0]] : prims;
    H.fingers.forEach((c, i) => {
      P[c[0]] = H.bind[c[0]].clone();
      const lim = curl[i], fan = FAN[i] * sp;
      if (o.aim && o.aim.f === i && aimL) P.ang[i] = aimFinger(P, c, fan, aimL, prims || []);
      else if (prims) P.ang[i] = closeChain(P, c, lim, handle, fan).slice(1, 4).map((x) => +x.toFixed(2));
      else { for (let kk = 1; kk <= 3; kk++) P[c[kk]] = P[c[kk - 1]].clone().multiply(H.rel[c[kk]]).multiply(jointR(lim[kk - 1], kk === 1 ? fan : 0)); P[c[4]] = P[c[3]].clone().multiply(H.rel[c[4]]); }
    });
    // thumb: point the metacarpal along `dir` (hand-local), then flex; the last two joints close onto the grip. If even
    // an open thumb would sink into the grip, swing the metacarpal a little until it rides on the surface instead.
    const th = o.thumb || (o.curl === 'fist' || o.curl === 'point' ? FIST_THUMB : {}), c = H.thumb, bend = th.bend || [0.1, 0.25, 0.25];
    const B0 = H.bind[c[0]], bd = V(0, 0, -1).transformDirection(B0), want0 = th.dir ? V(...th.dir).normalize() : bd;
    const thumbAt = (want) => {
      _qq.setFromUnitVectors(bd, want);
      P[c[0]] = new THREE.Matrix4().makeRotationFromQuaternion(_qq).multiply(B0.clone().setPosition(0, 0, 0)).setPosition(_p0.setFromMatrixPosition(B0));
      P[c[0]].multiply(jointR(bend[0]));
      if (prims && th.solve !== false) closeChain(P, c, [bend[1] + 0.3, bend[2] + 0.3], prims, 0, 18);
      else { for (let kk = 1; kk <= 2; kk++) P[c[kk]] = P[c[kk - 1]].clone().multiply(H.rel[c[kk]]).multiply(jointR(bend[kk])); P[c[3]] = P[c[2]].clone().multiply(H.rel[c[3]]); }
      if (!prims) return 0;
      let worst = 0;
      for (const j of c) { const S = _m1.copy(P[j]).multiply(H.inv[j]); for (const v of H.byJ[j]) { const d = gripDist(_sv.set(H.pos[v * 3], H.pos[v * 3 + 1], H.pos[v * 3 + 2]).applyMatrix4(S), prims); if (d < worst) worst = d; } }
      return -worst;
    };
    // Use the contact guide during palm fitting as well as for the final wrist position.
    if(th.path){
      for(const j of c)P[j]=H.bind[j].clone();
      wrapThumb(H,P,m,mirror,th.path);
      return P;
    }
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
      out.addScaledVector(_p0.set(H.pos[vi * 3], H.pos[vi * 3 + 1], H.pos[vi * 3 + 2]).applyMatrix4(_m1.copy(P[j]).multiply(H.inv[j])), w); }
    return out;
  };
  // place (by the wrist, or by where the middle of the palm should touch), pose, and push the palm out of anything it
  // sinks into (a few passes; the fingers re-close each time)
  let wrist;
  if (o.palm) { const f0 = handFrame([0, 0, 0], o.fwd, o.up); wrist = V(...o.palm).sub(PALM_C.clone().applyMatrix4(f0)); }
  else wrist = V(...o.wrist);
  o = { ...o, wrist: o.wrist || wrist.toArray() };
  let aimL = null;
  const aimAt = (mm) => { if (!o.aim) return; aimL = V(...o.aim.at).applyMatrix4(_m2.copy(mm).invert()); if (mirror) aimL.x = -aimL.x; };
  let m = handFrame(wrist.toArray(), o.fwd, o.up), prims = src && src.length ? prep(m, wrist) : null; aimAt(m); let P = pose(prims);
  if (prims && o.pushOut !== false) {
    const q = V(), gq = V(), e = 0.0015;
    for (let it = 0; it < 6; it++) {
      let worst = 0, wv = -1;
      for (const vi of H.palm) { skinV(P, vi, q); const dd = gripDist(q, prims); if (dd < worst) { worst = dd; wv = vi; } }
      if (worst > -SQUEEZE - 0.0015) break;               // a few mm of palm pressed into the grip reads as soft tissue, and is hidden inside it
      skinV(P, wv, q);
      gq.set(gripDist(_gp.set(q.x + e, q.y, q.z), prims) - gripDist(_gp.set(q.x - e, q.y, q.z), prims),   // (not _p1: gripDist uses it)
        gripDist(_gp.set(q.x, q.y + e, q.z), prims) - gripDist(_gp.set(q.x, q.y - e, q.z), prims),
        gripDist(_gp.set(q.x, q.y, q.z + e), prims) - gripDist(_gp.set(q.x, q.y, q.z - e), prims)).normalize();
      if (mirror) gq.x = -gq.x;
      wrist.add(gq.transformDirection(m).multiplyScalar(-worst - SQUEEZE));
      m = handFrame(wrist.toArray(), o.fwd, o.up); prims = prep(m, wrist); aimAt(m); P = pose(prims);
      if (!prims) break;
    }
  }
  if (!o.thumb?.path && ['rifleR', 'pistolR', 'iglaR', 'rpgR'].includes(o.tag) && prims) {
    const grip = prims.find(g => g.h && g.h.y > .047 && g.h.y < .062 && g.h.z > .019 && g.h.z < .036 && g.h.x < .022);
    if (grip) {
      const prev = H.thumb.map(j => P[j].clone());
      opposeThumb(H, P, grip, o.tag === 'pistolR');
      // Low stocks can close off this route. In that case keep the original pose.
      const blocked = H.thumb.some(j => H.byJ[j].some(i => gripDist(skinV(P, i, _sv), prims) < -.006));
      if (blocked) H.thumb.forEach((j, i) => { P[j] = prev[i]; });
    }
  }
  // bookkeeping for tests: how deep the worst vertex still sits inside what this hand holds
  if (prims) {
    let worst = 0, wj = -1; const q = V(), per = {};
    for (let vi = 0; vi < HAND.pos.length / 3; vi += 2) { skinV(P, vi, q); const dd = gripDist(q, prims); if (dd < worst) { worst = dd; wj = H.dom[vi]; } const nm = HAND.names[H.dom[vi]]; if (dd < -0.002) per[nm] = Math.max(per[nm] || 0, +(-dd * 1000).toFixed(1)); }
    HSTATS.push({ tag: o.tag || o.side, pen: +(-worst * 1000).toFixed(1), at: wj >= 0 ? HAND.names[wj] : '', per, ang: P.ang, aimD: P.aimD, aim0: P.aim0, push: +wrist.distanceTo(V(...o.wrist)).toFixed(4) });
  }
  // Bake the skin once. Surface trim shares the shell material and draw.
  const S = P.map((Mj, j) => Mj.clone().multiply(H.inv[j]));
  addGlove(b, null, m, mirror, k.v || 'gloveV', H, S, prims, gripDist);
  bakeRelease(b,k.v||'gloveV',o,m,H,P,mirror,prims);
  if (LOG) {
    // Optional millimetre coordinates for the first-person pose review.
    const point = j => {
      const p=V().setFromMatrixPosition(P[j]);if(mirror)p.x=-p.x;
      return p.applyMatrix4(m).multiplyScalar(1000).round().toArray();
    };
    const entry=LOG[LOG.length-1];
    entry.joints=[H.thumb,...H.fingers].map(chain=>chain.map(point));
    entry.wrist=wrist.toArray();
    entry.dorsal=V().setFromMatrixColumn(m,1).toArray();
    entry.ang=P.ang;entry.stats=prims?HSTATS.at(-1):null;
    if(o.elbow){
      const toArm=V(...o.elbow).sub(wrist).normalize();
      entry.flex=Math.round(THREE.MathUtils.radToDeg(Math.asin(toArm.dot(V().setFromMatrixColumn(m,1)))));
      entry.deviation=Math.round(THREE.MathUtils.radToDeg(Math.asin(toArm.dot(V().setFromMatrixColumn(m,0)))));
    }
  }
  const tips = H.fingers.map((c) => { const t = V().setFromMatrixPosition(P[c[4]]); if (mirror) t.x = -t.x; return t.applyMatrix4(m); });
  const thumbTip = V().setFromMatrixPosition(P[H.thumb[3]]); if (mirror) thumbTip.x = -thumbTip.x; thumbTip.applyMatrix4(m);
  if (o.cuff !== false && !WORK_GRIPS.has(o.tag)) forearm(b, o, wrist, m, k.g || 'glove');
  let contact;
  if(o.contact){
    contact=[];
    for(const c of H.fingers.slice(1)){
      let a=null;
      for(const j of c.slice(1)){
        const q=V().setFromMatrixPosition(P[j]);
        if(mirror)q.x=-q.x;
        const next=q.applyMatrix4(m).toArray();
        if(a)contact.push({cap:[a,next,c===H.fingers[3]?.0085:.0095]});
        a=next;
      }
    }
  }
  return { m, tips, thumbTip, contact };
}
