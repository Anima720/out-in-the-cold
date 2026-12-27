import { fitVisibility,localLight } from './actor-shade.js';
import { prepareSoldierFace, poseSoldierFace, animateGaze } from './soldier-face.js';
import { speechPose } from './articulation.js';
// Skinned soldier avatars (Microsoft Rocketbox library, MIT; built by tools/make_avatars.py) driven by the procedural
// 19-joint skeleton in humans.js. Nothing here animates on its own: every frame each of the 20 bones is placed from a
// pair of joints (a "driver" segment) and a facing reference, relative to where that segment sat in the model's bind
// pose, and stretched along the segment so the model's proportions follow ours. Ragdolls, hit tests and the instanced
// guns keep working off the joints. One shared geometry and colour/normal/mask atlas per model; each faction recolours
// the camouflage cloth in the shader from the mask (Russians winter white/grey, Delta a warm multi-tone), so both sides
// share the textures. The base character and its layered kit each cost one draw.
import { G, THREE, clamp, smooth, yawOf, angDiff, fwdYaw, rightYaw, UP } from './core.js';
import { indoor } from './indoor.js';
import { dressDetail } from './soldier-trim.js';
import { soldierKit } from './soldier-kit.js';
import { uniformSurface } from './soldier-uniform.js';
import { rescueGear } from './rescue-gear.js';
import { workLayer, workerMaterial, workerExpression } from './worker-face.js';
import { kitMaterial } from './kit.js';
import { plantFeet } from './footing.js';
import { shiftWeight, lowerBody } from './watch-reaction.js';

export const AV = { ready: false, models: {}, mats: {}, live: new Set() };
const NAMES = ['mm01', 'mm03', 'mm04', 'jugg', 'kras', 'price', 'yuri'], RU = ['mm01', 'mm03', 'mm04'];
const B = { P: 0, S: 1, S1: 2, S2: 3, N: 4, H: 5, LC: 6, LU: 7, LF: 8, LH: 9, RC: 10, RU: 11, RF: 12, RH: 13, LT: 14, LK: 15, LA: 16, RT: 17, RK: 18, RA: 19 };
// joint indices (humans.js J)
const J = { Hc: 0, Ne: 1, P: 2, SL: 3, SR: 4, EL: 5, ER: 6, HL: 7, HR: 8, HPL: 9, HPR: 10, KL: 11, KR: 12, AL: 13, AR: 14, W0: 15, W1: 16, TL: 17, TR: 18 };

// faction palettes (linear): camouflage tones dark -> light, and what leather (boots, straps) is multiplied by
const PAL = {
  ru: { c: [[0.16, 0.18, 0.21], [0.46, 0.49, 0.52], [0.78, 0.8, 0.83]], lo: 0.06, hi: 0.42, leather: 0.28, bal: [.059, .071, .082] }, // + balaclava
  us: { c: [[0.075, 0.058, 0.036], [0.19, 0.17, 0.095], [0.4, 0.33, 0.2]], lo: 0.06, hi: 0.42, leather: 1, bal: null },
  jg: { c: null, leather: 1, bal: null, tint: [1.45, 1.5, 1.25] },   // juggernaut: the black SWAT suit lifted toward dark olive
  kr: { c: null, leather: 1, bal: null, tint: [0.98, 0.93, 0.84] },  // Krasin: officer's uniform and peaked cap
};
const BULK = { jugg: 1.22 };  // juggernauts are padded out: torso and limbs scaled across their length
// the named squad members: each his own build, cloth colour and headgear/neckwear so they read apart at a glance
// (original looks for this campaign). pal: camouflage tones as PAL; acc: accessory set (accessory()); squash: fold the
// model's cap brim flat against the forehead (y above, z beyond) so a hat can sit over it
PAL.gr = { c: [[0.05, 0.058, 0.036], [0.135, 0.15, 0.09], [0.3, 0.3, 0.2]], lo: 0.06, hi: 0.42, leather: 1, bal: null };     // greener woodland
PAL.pr = { c: [[0.062, 0.06, 0.044], [0.1, 0.098, 0.07], [0.16, 0.152, 0.11]], lo: 0.06, hi: 0.42, leather: 0.8, bal: null }; // plain field jacket
PAL.yu = { c: [[0.045, 0.05, 0.045], [0.11, 0.12, 0.105], [0.235, 0.245, 0.215]], lo: 0.06, hi: 0.42, leather: 0.7, bal: null }; // grey-green flora
const LOOK = {
  ANYA: { crew: true, operator: true, bulk: .92 },
  KOLYA: { crew: true, operator: false },
  RESCUER: { crew: true, operator: false, rescuer: true, bulk: 1.045 },
  TRUCK: { bulk: 1.08, acc: 'gaiter' },
  GRINCH: { pal: 'gr', acc: 'shemagh' },
  PRICE: { pal: 'pr', acc: 'beanie', squash: [1.688, 0.122] },
  YURI: { pal: 'yu', acc: 'ushanka', squash: [1.688, 0.12] },
};

const b64 = (s) => { const bin = atob(s), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u.buffer; };
function texture(data, srgb) {
  const t = new THREE.Texture(); t.flipY = true; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  const im = new Image(); im.onload = () => { t.image = im; t.needsUpdate = true; }; im.src = 'data:image/jpeg;base64,' + data;
  return t;
}

// ---------- drivers ----------
const _y = new THREE.Vector3(), _z = new THREE.Vector3(), _x = new THREE.Vector3();
function frame(A, Bv, ref, m) { // Y along A->B, -Z toward ref (as humans.js segMatrix), origin A
  _y.subVectors(Bv, A); if (_y.lengthSq() < 1e-10) _y.set(0, 1, 0); _y.normalize();
  _z.copy(ref).addScaledVector(_y, -ref.dot(_y));
  if (_z.lengthSq() < 1e-6) { _z.set(0, 0, 1).addScaledVector(_y, -_y.z); if (_z.lengthSq() < 1e-6) _z.set(1, 0, 0); }
  _z.normalize().negate(); _x.crossVectors(_y, _z);
  return m.makeBasis(_x, _y, _z).setPosition(A);
}
const V = () => new THREE.Vector3();
const R = { up: V(), cf: V(), hf: V(), s1: V(), s2: V(), aL: V(), aR: V(), fL: V(), fR: V(), kL: V(), kR: V(), fuL: V(), fuR: V(), hd: V(), hL: V(), hR: V(), tA: V(), tB: V() };
const _t = V(), _u = V();
// facing references from the joints; the same function runs on the bind pose and on every live pose
function refs(j, hf) {
  R.up.subVectors(j[J.Ne], j[J.P]).normalize();
  R.cf.crossVectors(R.up, _t.subVectors(j[J.SR], j[J.SL])).normalize();                  // chest forward
  R.hf.crossVectors(R.up, _t.subVectors(j[J.HPR], j[J.HPL])).normalize();                // hips forward
  if (R.hf.lengthSq() < 0.5) R.hf.copy(R.cf);
  R.s1.copy(R.hf).lerp(R.cf, 0.33).normalize(); R.s2.copy(R.hf).lerp(R.cf, 0.66).normalize();
  R.hd.copy(hf || R.cf);
  // arms: the front of the upper arm faces where the forearm bends to; the forearm's front faces back up the upper arm
  for (const [S, E, H, ua, fa] of [[J.SL, J.EL, J.HL, R.aL, R.fL], [J.SR, J.ER, J.HR, R.aR, R.fR]]) {
    const e = _t.subVectors(j[E], j[S]).normalize(), f = _u.subVectors(j[H], j[E]).normalize();
    ua.copy(f).addScaledVector(e, -f.dot(e)); const w1 = clamp(ua.length() * 3, 0, 1); ua.normalize().multiplyScalar(w1).addScaledVector(R.cf, 1 - w1).normalize();
    fa.copy(e).negate().addScaledVector(f, e.dot(f)); const w2 = clamp(fa.length() * 3, 0, 1); fa.normalize().multiplyScalar(w2).addScaledVector(R.cf, 1 - w2).normalize();
  }
  // legs: thigh and shin face where the knee points; the foot's top faces up the shin
  for (const [Hp, K, A, kd, fu] of [[J.HPL, J.KL, J.AL, R.kL, R.fuL], [J.HPR, J.KR, J.AR, R.kR, R.fuR]]) {
    const d = _t.subVectors(j[A], j[Hp]), l2 = Math.max(d.lengthSq(), 1e-6);
    kd.subVectors(j[K], j[Hp]); kd.addScaledVector(d, -kd.dot(d) / l2);                      // knee off the hip-ankle line
    const w = clamp(kd.length() / 0.04, 0, 1); kd.normalize().multiplyScalar(w).addScaledVector(R.hf, 1 - w).normalize();
    fu.subVectors(j[K], j[A]).normalize();
  }
}
// per bone: [A, B, reference, stretch along A->B]; hands run from the wrist along the forearm, unstretched
const HAND = 0.1, TAU = Math.PI * 2;
const DRV = [
  [J.P, J.Ne, 'hf', 1], [J.P, J.Ne, 's1', 1], [J.P, J.Ne, 's2', 1], [J.P, J.Ne, 'cf', 1], [J.P, J.Ne, 'cf', 1], [J.Ne, J.Hc, 'hd', 1],
  [J.Ne, J.SL, 'cf', 1], [J.SL, J.EL, 'aL', 1], [J.EL, J.HL, 'fL', 1], ['hL', J.HL, 'fL', 0],
  [J.Ne, J.SR, 'cf', 1], [J.SR, J.ER, 'aR', 1], [J.ER, J.HR, 'fR', 1], ['hR', J.HR, 'fR', 0],
  [J.HPL, J.KL, 'kL', 1], [J.KL, J.AL, 'kL', 1], [J.AL, J.TL, 'fuL', 1],
  [J.HPR, J.KR, 'kR', 1], [J.KR, J.AR, 'kR', 1], [J.AR, J.TR, 'fuR', 1],
];
const _F = new THREE.Matrix4(), _S = new THREE.Matrix4();
function segOf(d, j, out) { // the driver segment's ends: the hand segment runs from the wrist on along the forearm
  if (d[0] === 'hL' || d[0] === 'hR') { const H = d[0] === 'hL' ? J.HL : J.HR, E = d[0] === 'hL' ? J.EL : J.ER; out[0].copy(j[H]); out[1].subVectors(j[H], j[E]).normalize().multiplyScalar(HAND).add(j[H]); }
  else { out[0].copy(j[d[0]]); out[1].copy(j[d[1]]); }
}
const _seg = [V(), V()];

function buildModel(name, src) {
  const d = JSON.parse(src.mesh), g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(b64(d.pos)), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(b64(d.nrm)), 3, true));
  g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(b64(d.uv)), 2, true));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(b64(d.si)), 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(b64(d.sw)), 4, true));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(b64(d.idx)), 1));
  const bind = d.bind.map((e) => new THREE.Matrix4().fromArray(e)), inv = bind.map((m) => m.clone().invert());
  const P = (i) => new THREE.Vector3().setFromMatrixPosition(bind[i]);
  // the model's bind pose expressed as our joints (pelvis joint sits 5 cm above the hip line, as humans.js builds it)
  const j = Array.from({ length: 19 }, () => new THREE.Vector3());
  j[J.HPL].copy(P(B.LT)); j[J.HPR].copy(P(B.RT)); j[J.P].addVectors(j[J.HPL], j[J.HPR]).multiplyScalar(0.5).add(new THREE.Vector3(0, 0.05, 0));
  j[J.Ne].copy(P(B.N)); j[J.Hc].copy(P(B.H)).add(new THREE.Vector3(0, 0.09, 0.02));
  j[J.SL].copy(P(B.LU)); j[J.EL].copy(P(B.LF)); j[J.HL].copy(P(B.LH)); j[J.SR].copy(P(B.RU)); j[J.ER].copy(P(B.RF)); j[J.HR].copy(P(B.RH));
  j[J.KL].copy(P(B.LK)); j[J.AL].copy(P(B.LA)); j[J.KR].copy(P(B.RK)); j[J.AR].copy(P(B.RA));
  j[J.TL].copy(j[J.AL]).add(new THREE.Vector3(0.034, -0.1, 0.134)); j[J.TR].copy(j[J.AR]).add(new THREE.Vector3(-0.034, -0.1, 0.134));
  refs(j, new THREE.Vector3(0, 0, 1));
  const Q = [], L = [];
  DRV.forEach((dv, i) => { segOf(dv, j, _seg); const F = frame(_seg[0], _seg[1], R[dv[2]], new THREE.Matrix4()); Q.push(F.invert().multiply(bind[i])); L.push(_seg[0].distanceTo(_seg[1])); });
  const tex = { map: texture(src.c, true), normalMap: texture(src.n), mask: texture(src.m) };
  fitVisibility(name,g);
  const model = { name, g, inv, Q, L, tex, bind, jb: j.map((v) => v.clone()) };
  if (MO.ready) motionModel(model);
  return model;
}

function material(model, fac, watch) {
  const key = model.name + fac + (watch ? ':watch' : ''); if (AV.mats[key]) return AV.mats[key];
  const p = PAL[fac] || PAL.ru, t = model.tex;
  const m = new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughnessMap: t.mask, roughness: 1, metalness: 0, envMapIntensity: 0.8 });
  const C = p.c || PAL.us.c, tint = p.tint || [1, 1, 1];
  const U = { uC0: { value: new THREE.Vector3(...C[0]) }, uC1: { value: new THREE.Vector3(...C[1]) }, uC2: { value: new THREE.Vector3(...C[2]) }, uLoHi: { value: new THREE.Vector2(p.lo ?? 0.06, p.hi ?? 0.42) }, uLeather: { value: p.leather },
    uBal: { value: new THREE.Vector4(...(p.bal || [0, 0, 0]), p.bal ? 1 : 0) }, uTint: { value: new THREE.Vector4(...tint, p.c ? 1 : 0) } };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uC0, uC1, uC2; uniform vec2 uLoHi; uniform float uLeather; uniform vec4 uBal, uTint;')
      .replace('#include <map_fragment>', `#include <map_fragment>
#ifdef USE_ROUGHNESSMAP
{ vec3 mk = texture2D(roughnessMap, vRoughnessMapUv).rgb; float cm = mk.r;
  float L = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)), t = clamp((L - uLoHi.x) / (uLoHi.y - uLoHi.x), 0.0, 1.0);
  vec2 eye = vec2(abs(vMapUv.x-.75), 1. - vMapUv.y) * 2048.;
  float opening = smoothstep(245.,269.,eye.y) * (1.-smoothstep(310.,326.,eye.y))
    * (1.-smoothstep(107.,134.,eye.x));
  if (vMapUv.x>.6 && vMapUv.x<.661 && vMapUv.y>.502 && vMapUv.y<.565) opening=1.;
  diffuseColor.rgb = mix(diffuseColor.rgb, uBal.rgb * clamp(.55 + L * 2.2, .55, 1.5),
    smoothstep(.35, .7, mk.b) * uBal.a * (1.-opening));
  vec3 camo = t < 0.5 ? mix(uC0, uC1, t * 2.0) : mix(uC1, uC2, t * 2.0 - 1.0);
  float isC = smoothstep(0.6, 0.85, cm), isL = smoothstep(0.25, 0.4, cm) * (1.0 - isC);
  diffuseColor.rgb = mix(diffuseColor.rgb, camo, isC * uTint.a) * mix(1.0, uLeather, isL) * mix(uTint.rgb, vec3(1.0), smoothstep(0.35, 0.7, mk.b)); }
#endif`);
    uniformSurface(sh,model.name,fac,watch);
    localLight(sh);
  };
  m.customProgramCacheKey = () => watch ? 'avatar-watch' : 'avatar1';
  indoor(m);
  return (AV.mats[key] = m);
}

export function initAvatars() {
  const src = typeof window !== 'undefined' && window.__AV;
  if (!src) return false;
  initMotion();
  for (const n of NAMES) if (src[n]) AV.models[n] = buildModel(n, src[n]);
  AV.ready = Object.keys(AV.models).length > 0;
  return AV.ready;
}

// ---------- squad accessories ----------
function squashBrim(model, [y0, z0]) { // fold a cap's brim back onto the forehead (only the vertices riding the head)
  const p = model.g.attributes.position, si = model.g.attributes.skinIndex, sw = model.g.attributes.skinWeight;
  for (let i = 0; i < p.count; i++) {
    let w = 0; for (let k = 0; k < 4; k++) if (si.getComponent(i, k) === B.H) w += sw.getComponent(i, k);
    if (w > 0.5 && p.getY(i) > y0 && p.getZ(i) > z0) p.setZ(i, z0 - (p.getZ(i) - z0) * 0.15);
  }
  p.needsUpdate = true; model.squashed = true;
}

// variant: index into the models (or a name); fac: 'ru' | 'us'
export function makeAvatar(variant, fac, name) {
  if (!AV.ready) return null;
  // The defenders arrive in pairs. Keep each slot's face and optics across
  // deployments, without changing the campaign's named squad or its crew.
  const slot = G.survival && fac === 'us' && /^雪隼\d+号$/.test(name) ? Number(name.slice(2,-1)) : 0;
  const watch = !!slot || (!name && (fac === 'ru' || fac === 'jg'));
  if (slot && AV.models[RU[slot % RU.length]]) variant = slot;
  const model = AV.models[typeof variant === 'string' ? variant : RU[variant % RU.length]];
  if (!model) return null;
  const lk = LOOK[name] || {};
  if (lk.squash && !model.squashed) squashBrim(model, lk.squash);
  const bones = model.inv.map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; b.matrixWorldAutoUpdate = false; return b; });
  const sk = new THREE.Skeleton(bones, model.inv);
  const mesh = lk.crew
    ? new THREE.SkinnedMesh(workLayer(model, lk.operator), AV.mats[name] ||= workerMaterial(model, lk.operator, lk.rescuer))
    : new THREE.SkinnedMesh(model.g, material(model, lk.pal || fac, watch));
  mesh.bind(sk, new THREE.Matrix4());
  mesh.castShadow = true; mesh.receiveShadow = true;
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 1.3);
  const limited = !lk.crew && !name && fac !== 'kr';
  let detail;
  if (fac !== 'kr') {
    const g = lk.crew ? rescueGear(model, lk.operator, lk.rescuer) : soldierKit(model, lk.pal || fac, watch ? 'watch' : lk.acc);
    const am = new THREE.SkinnedMesh(g, kitMaterial(limited, watch));
    am.bind(sk, new THREE.Matrix4()); am.castShadow = !limited; am.receiveShadow = true;
    am.boundingSphere = mesh.boundingSphere; am.frustumCulled = true;
    mesh.add(am);
    if (limited) detail = am;
  }
  G.scene.add(mesh);
  const av = { mesh, bones, model, bulk: lk.bulk || BULK[model.name] || 1, posed: false, set: (j, hf) => pose(av, j, hf), dispose: () => { G.scene.remove(mesh); sk.dispose(); AV.live.delete(av); } };
  av.crew = lk.crew; av.operator = lk.operator; av.detail = detail;
  av.rescuer = lk.rescuer;
  prepareSoldierFace(av);
  if(!lk.crew&&fac!=='kr'){
    dressDetail(av,lk.pal||fac,watch?'watch':lk.acc);
    if(G.quality==='high')mesh.children[0].geometry=av.clothing.near;
  }
  AV.live.add(av);
  return av;
}

function pose(av, j, hf, out) { // joint-driven pose (ragdolls, the downed, posed corpses, special poses)
  refs(j, hf);
  const m = av.model;
  for (let i = 0; i < DRV.length; i++) {
    const dv = DRV[i]; segOf(dv, j, _seg);
    frame(_seg[0], _seg[1], R[dv[2]], _F);
    const w = av.bulk !== 1 && !out && i !== B.H && i !== B.LH && i !== B.RH && i !== B.N ? av.bulk : 1;
    if (dv[3]) { const k = clamp(_seg[0].distanceTo(_seg[1]) / m.L[i], 0.6, 1.6); _F.multiply(_S.makeScale(w, k, w)); }
    else if (w !== 1) _F.multiply(_S.makeScale(w, 1, w));
    (out ? out[i] : av.bones[i].matrixWorld).multiplyMatrices(_F, m.Q[i]);
  }
  if (!out) av.mesh.position.copy(j[J.P]);
}

// ---------- motion capture ----------
// Rocketbox mocap clips (tools/avatar_anims.js -> assets/motion/anims.json): idle breathing, walks, jogs, runs, a sprint,
// a crouch and a seated idle. Per bone a rotation relative to its parent, as a delta from the rest pose, so it goes on
// any of the avatars' own bind poses. Each live soldier blends the clips by speed (gait phase kept, playback rate set so
// feet do not slide), legs turned toward where he is going (walking backwards plays the gait in reverse), the spine
// twisting and bending to where he aims, head looking along his aim; the arms are then solved onto the gun grips the
// procedural rig placed (the gun riding on the mocap shoulder), and the joints are read back off the skeleton so hit
// tests, the instanced gun and a ragdoll that takes over all start from what is on screen.
const MO = { ready: false, clips: {}, parent: null, fps: 30 };
const LOCO = ['walkSlow', 'walk', 'walkFast', 'jog', 'run', 'sprint'];
function initMotion() {
  const d = typeof window !== 'undefined' && window.__AVANIM;
  if (!d || MO.ready) return;
  MO.parent = d.parent; MO.fps = d.fps;
  for (const [k, c] of Object.entries(d.clips)) {
    const q16 = new Int16Array(b64(c.q)), p16 = new Int16Array(b64(c.p));
    const q = new Float32Array(q16.length), pp = new Float32Array(p16.length);
    for (let i = 0; i < q16.length; i++) q[i] = q16[i] / 32767;
    for (let i = 0; i < p16.length; i++) pp[i] = p16[i] / 1000;
    MO.clips[k] = { n: c.n, dur: c.dur, speed: c.speed, q, p: pp };
  }
  MO.loco = LOCO.filter((k) => MO.clips[k]).sort((a, b) => MO.clips[a].speed - MO.clips[b].speed);
  MO.ready = true;
}
function motionModel(m) {
  const par = (m.par = MO.parent), n = par.length;
  m.bq = []; m.bp = [];
  const _m = new THREE.Matrix4(), _s = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    if (par[i] < 0) _m.copy(m.bind[i]); else _m.copy(m.bind[par[i]]).invert().multiply(m.bind[i]);
    const q = new THREE.Quaternion(), p = new THREE.Vector3(); _m.decompose(p, q, _s); q.normalize();
    m.bq.push(q); m.bp.push(p);
  }
  // joints that are not bone origins, in their bone's frame
  const loc = (bi, v) => v.clone().applyMatrix4(m.bind[bi].clone().invert());
  m.off = { P: loc(B.P, m.jb[J.P]), Hc: loc(B.H, m.jb[J.Hc]), TL: loc(B.LA, m.jb[J.TL]), TR: loc(B.RA, m.jb[J.TR]) };
  m.off.eye = loc(B.H, V().set(-.031, 1.684, .112));
  m.off.palmL = loc(B.LH, V().set(.604, .985, .101));
  m.off.palmR = loc(B.RH, V().set(-.604, .985, .101));
  m.palmL = m.off.palmL.clone().applyMatrix4(m.Q[B.LH]);
  m.palmR = m.off.palmR.clone().applyMatrix4(m.Q[B.RH]);
  const d = (a, b) => m.jb[a].distanceTo(m.jb[b]);
  m.len = { uaL: d(J.SL, J.EL), faL: d(J.EL, J.HL), uaR: d(J.SR, J.ER), faR: d(J.ER, J.HR), thL: d(J.HPL, J.KL), shL: d(J.KL, J.AL), thR: d(J.HPR, J.KR), shR: d(J.KR, J.AR) };
}
const NB = 20, _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _qy = new THREE.Quaternion(), _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3();
function mstate(av, h) {
  const V3 = () => new THREE.Vector3(), Q4 = () => new THREE.Quaternion(), M4 = () => new THREE.Matrix4();
  return { w: 0, ph: Math.random(), ti: Math.random() * 10, legYaw: h.yaw, acc: new Float32Array(NB * 4), root: V3(),
    P: Array.from({ length: NB }, V3), Q: Array.from({ length: NB }, Q4), DM: Array.from({ length: NB }, M4), first: true,
    lean: 0, crouchMv: 0, seat: 0, arms: 0, hitSeq: h.hitSeq || 0, hA: V3(), hV: V3(), push: V3(), pushV: V3(), knee: 0, kneeV: 0 };
}
// add w x clip at time t (seconds, looping) into the accumulator, aligning each quaternion with what is there
function addClip(st, name, t, w) {
  const c = MO.clips[name]; if (!c || w < 1e-4) return;
  let f = (t * MO.fps) % c.n; if (f < 0) f += c.n;
  const i0 = Math.floor(f), i1 = (i0 + 1) % c.n, a = f - i0, A = st.acc, q = c.q;
  for (let b = 0; b < NB; b++) {
    const o0 = (i0 * NB + b) * 4, o1 = (i1 * NB + b) * 4;
    let x = q[o0], y = q[o0 + 1], z = q[o0 + 2], ww = q[o0 + 3];
    let x1 = q[o1], y1 = q[o1 + 1], z1 = q[o1 + 2], w1 = q[o1 + 3];
    if (x * x1 + y * y1 + z * z1 + ww * w1 < 0) { x1 = -x1; y1 = -y1; z1 = -z1; w1 = -w1; }
    x += (x1 - x) * a; y += (y1 - y) * a; z += (z1 - z) * a; ww += (w1 - ww) * a;
    const k = b * 4, s = A[k] * x + A[k + 1] * y + A[k + 2] * z + A[k + 3] * ww < 0 ? -w : w;
    A[k] += x * s; A[k + 1] += y * s; A[k + 2] += z * s; A[k + 3] += ww * s;
  }
  const p0 = i0 * 3, p1 = i1 * 3, p = c.p;
  st.root.x += (p[p0] + (p[p1] - p[p0]) * a) * w; st.root.y += (p[p0 + 1] + (p[p1 + 1] - p[p0 + 1]) * a) * w; st.root.z += (p[p0 + 2] + (p[p1 + 2] - p[p0 + 2]) * a) * w;
}
function ik2(S, T, l1, l2, pole, outE, outH) {
  const d = _v.subVectors(T, S); let dist = d.length();
  const maxD = l1 + l2 - 0.002;
  if (dist > maxD) { d.multiplyScalar(maxD / dist); dist = maxD; }
  if (dist < 0.04) { d.set(0, -0.04, 0); dist = 0.04; }
  outH.copy(S).add(d);
  const n = d.multiplyScalar(1 / dist), a = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist), hh = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  _v2.copy(pole).addScaledVector(n, -pole.dot(n)); if (_v2.lengthSq() < 1e-6) _v2.set(0, -1, 0); _v2.normalize();
  outE.copy(S).addScaledVector(n, a).addScaledVector(_v2, hh);
}
const _jE = new THREE.Vector3(), _jH = new THREE.Vector3(), _jT = new THREE.Vector3(), _pole = new THREE.Vector3(), _cf = new THREE.Vector3(), _cr = new THREE.Vector3(), _dR = new THREE.Vector3(), _sc = new THREE.Vector3(), _M = new THREE.Matrix4(), _Fb = new THREE.Matrix4();
const _contact = V(), _eye = V(), _right = V(), _axis = V(), _palm = V();
// set bone i from a segment frame (as the joint-driven pose does) - arms and legs after IK
function segBone(st, m, i, A, Bv, ref) { frame(A, Bv, ref, _Fb).multiply(m.Q[i]).decompose(st.P[i], st.Q[i], _sc); }

// hit reactions: each new hit (h.hitSeq, set in Human.hurt) kicks a damped spring. A torso hit snaps the chest away
// along the bullet and shoves the body a few centimetres; an arm hit wrenches that shoulder back; a leg hit buckles the
// knees (the crouch-walk leg IK keeps the feet planted); the head snaps with the chest. Strength from the damage.
const _hd = new THREE.Vector3(), _ha = new THREE.Vector3();
function hitReact(st, h, dt, sit) {
  if ((h.hitSeq || 0) !== st.hitSeq) {
    st.hitSeq = h.hitSeq || 0;
    const hi = h.hitInfo, k = clamp((hi?.dmg || 30) / 34, 0.6, 1.6) * (sit ? 0.5 : 1);
    _hd.copy(hi?.dir || _ha.set(Math.random() - 0.5, 0, Math.random() - 0.5)); _hd.y = 0;
    if (_hd.lengthSq() < 1e-6) _hd.set(0, 0, 1); _hd.normalize();
    const part = hi?.part || 'torso';
    if (part === 'leg') { st.kneeV += 5.5 * k; st.hV.addScaledVector(_ha.crossVectors(UP, _hd), 3.5 * k); }
    else if (part === 'arm') { const left = hi.joint === J.SL || hi.joint === J.EL || hi.joint === J.HL; st.hV.addScaledVector(UP, (left ? 1 : -1) * 7.5 * k); st.hV.addScaledVector(_ha.crossVectors(UP, _hd), 2 * k); }
    else { st.hV.addScaledVector(_ha.crossVectors(UP, _hd), (part === 'head' ? 7 : 9) * k); st.pushV.addScaledVector(_hd, 1.1 * k); st.kneeV += 0.8 * k; }
  }
  // springs: angle (omega 13, zeta 0.42) -> a quick snap that overshoots once; shove (omega 8, zeta 0.85); knees (omega 9)
  const sub = Math.min(dt, 0.05);
  st.hV.addScaledVector(st.hA, -169 * sub).multiplyScalar(Math.max(0, 1 - 2 * 0.42 * 13 * sub)); st.hA.addScaledVector(st.hV, sub);
  st.pushV.addScaledVector(st.push, -64 * sub).multiplyScalar(Math.max(0, 1 - 2 * 0.85 * 8 * sub)); st.push.addScaledVector(st.pushV, sub);
  st.kneeV += -81 * st.knee * sub; st.kneeV *= Math.max(0, 1 - 2 * 0.6 * 9 * sub); st.knee += st.kneeV * sub;
  if (st.hA.lengthSq() > 0.49) st.hA.setLength(0.7);
}
// A vehicle supplies world-space ankle and palm contacts. Keep the hips
// aligned with the seat as a passenger twists to engage a target.
function footrests(st, m, seat) {
  const { forward, up } = seat;
  _right.crossVectors(forward, up);
  for (let side = 0; side < 2; ++side) {
    const T = side ? B.RT : B.LT, K = T + 1, A = T + 2;
    const hip = st.P[T], target = side ? seat.footR : seat.footL;
    _pole.copy(forward).addScaledVector(_right, (side ? 1 : -1) * (seat.kneeOut ?? .13));
    _pole.addScaledVector(up, .32);
    ik2(hip, target, side ? m.len.thR : m.len.thL, side ? m.len.shR : m.len.shL, _pole, _jE, _jH);
    _axis.subVectors(_jH, hip).normalize();
    _pole.addScaledVector(_axis, -_axis.dot(_pole)).normalize();
    segBone(st, m, T, hip, _jE, _pole);
    segBone(st, m, K, _jE, _jH, _pole);
    // The boot sole is flat in bind space. Keep its original toe-out angle.
    _M.makeBasis(_right, up, forward).scale(_sc.set(-1, 1, 1)).multiply(m.bind[A]);
    st.P[A].copy(_jH); st.Q[A].setFromRotationMatrix(_M);
  }
}

const legBasis=new THREE.Quaternion();
function solve(av, h, dt, st) {
  const m = av.model, j = h.j, P = st.P, Qw = st.Q, A = st.acc;
  // ---- what he is doing
  const sit = !!h.sit, sp = sit ? 0 : h.spd || 0, c = sit ? 0 : h.crouch || 0;
  const mw = smooth((sp - 0.12) / 0.45);
  const chestYaw = yawOf(h.bodyFwd);
  const seat = h.sit?.footL && h.sit, bars = seat?.driver;
  let legT = h.yaw, back = false;
  if (mw > 0.01 && h.mvS) { const mv = yawOf(h.mvS), rel = angDiff(h.yaw, mv); if (Math.abs(rel) > 1.95) { back = true; legT = mv + Math.PI; } else legT = h.yaw + clamp(rel, -1.45, 1.45); }
  if (st.first) { st.legYaw = legT; st.first = false; }
  st.legYaw += angDiff(st.legYaw, legT) * (1 - Math.exp(-(mw > 0.3 ? 7 : 3.5) * dt));
  if (seat) st.legYaw = yawOf(seat.forward);
  // ---- clip weights and times
  A.fill(0); st.root.set(0, 0, 0);
  st.ti += dt;
  if (sit) addClip(st, 'sit', st.ti, 1);
  else {
    const L = MO.loco; let ia = 0, ib = 0, wb = 0;
    if (sp <= MO.clips[L[0]].speed) ia = ib = 0;
    else if (sp >= MO.clips[L[L.length - 1]].speed) ia = ib = L.length - 1;
    else { for (let i = 0; i < L.length - 1; i++) if (sp < MO.clips[L[i + 1]].speed) { ia = i; ib = i + 1; break; } wb = (sp - MO.clips[L[ia]].speed) / (MO.clips[L[ib]].speed - MO.clips[L[ia]].speed); }
    const ca = MO.clips[L[ia]], cb = MO.clips[L[ib]], sN = ca.speed + (cb.speed - ca.speed) * wb;
    const rate = (1 / ca.dur + (1 / cb.dur - 1 / ca.dur) * wb) * clamp(sp / sN, 0.45, 1.7);
    st.ph = (st.ph + dt * rate * (back ? -1 : 1) * (mw > 0.01 ? 1 : 0) + 1) % 1;
    addClip(st, L[ia], st.ph * ca.dur, mw * (1 - wb)); addClip(st, L[ib], st.ph * cb.dur, mw * wb);
    addClip(st, 'idle', st.ti, (1 - mw) * (1 - c));
    addClip(st, 'crouch', st.ti * 0.8, (1 - mw) * c);
  }
  // ---- forward kinematics: model faces +Z; turned to the legs' yaw, standing on h.pos
  const th = st.legYaw + Math.PI;
  _qy.setFromAxisAngle(UP, th);
  if (seat) _qy.premultiply(_q.setFromUnitVectors(UP, seat.up));
  st.crouchMv += ((sit ? 0 : c * mw) - st.crouchMv) * (1 - Math.exp(-8 * dt));
  const recoil=h.reaction, lean=h.peekLean||0, duck=h.duck||0;
  if(recoil)st.hitSeq=h.hitSeq;
  else hitReact(st, h, dt, sit);
  const drop = 0.34 * st.crouchMv + 0.3 * Math.max(0, st.knee) + lowerBody(h)+.062*(h.brake||0);
  // torso offsets (world-space, applied at each spine bone): twist toward the chest's yaw, lean with aim / crouch / hits
  const cab = seat?.cabPose;
  const twist = cab ? cab.twist : clamp(angDiff(st.legYaw, chestYaw), -1.0, 1.0);
  const aimP = Math.asin(clamp(h.aim.y, -1, 1));
  // The mechanic is out of breath and favours one side until he regains his
  // footing. During the ladder climb the scripted hand contacts take priority.
  const tired = av.crew && !av.operator && !av.rescuer ? (h.grips ? .24 : 1) : 0;
  const labour = tired * (.185 + .038 * Math.sin(st.ti * 3.7) + mw * .054 * Math.sin(TAU * st.ph));
  const leanT = (h.aimT || 0) * (0.1 - aimP * 0.45) + 0.28 * st.crouchMv - (h.flinch || 0) * 0.15 - (h.recoil || 0) * 0.06 + (h.cramp||0)*.214 + labour + (seat?.lean || 0);
  st.lean += (leanT+(h.hauling?.23:0)+.19*(h.brake||0) - st.lean) * (1 - Math.exp(-10 * dt));
  const cy = st.legYaw + twist; rightYaw(cy, _cr); fwdYaw(cy, _cf);
  for (let i = 0; i < NB; i++) {
    const p = MO.parent[i];
    _q.set(A[i * 4], A[i * 4 + 1], A[i * 4 + 2], A[i * 4 + 3]); if (_q.lengthSq() < 1e-8) _q.identity(); else _q.normalize();
    if (p < 0) {
      Qw[i].copy(_qy).multiply(m.bq[i]).multiply(_q);
      P[i].copy(m.bp[i]).add(st.root).applyQuaternion(_qy).add(h.pos).add(st.push); P[i].y -= drop;
    } else {
      // This rig parents both hips to its first spine joint. Take the
      // pre-bend rotation for them so the rifle lean cannot sweep the feet.
      const parentBasis=(lean||duck||recoil||h.limp)&&(i===B.LT||i===B.RT)?legBasis:Qw[p];
      P[i].copy(m.bp[i]).applyQuaternion(parentBasis).add(P[p]);
      Qw[i].copy(parentBasis).multiply(m.bq[i]).multiply(_q);
      if (i === B.S || i === B.S1 || i === B.S2) {
        const k = i === B.S ? 0.3 : 0.35;
        Qw[i].premultiply(_q2.setFromAxisAngle(UP, twist * k)).premultiply(_q2.setFromAxisAngle(_cr, -st.lean * k));
        if (lean || duck || recoil || h.limp) {
          if(i===B.S)legBasis.copy(Qw[i]);
          // Distribute the bend from the hips up. The neck counters some
          // of the roll so the aiming eye stays level with the rifle.
          Qw[i].premultiply(_q2.setFromAxisAngle(_cf,(.556*lean+(recoil?.roll||0)+.11*(h.limp||0))*k));
          Qw[i].premultiply(_q2.setFromAxisAngle(_cr,((recoil?.pitch||0)-.14*duck)*k));
          if(recoil)Qw[i].premultiply(_q2.setFromAxisAngle(UP,recoil.turn*k));
        }
        if (cab) Qw[i].premultiply(_q2.setFromAxisAngle(_cf, cab.roll * k));
        if (tired) Qw[i].premultiply(_q2.setFromAxisAngle(_cf, tired * k * (.052 + .032 * Math.cos(st.ti * 3.7))));
        if (h.flinch) Qw[i].premultiply(_q2.setFromAxisAngle(_cf, (h.flinchSide || 1) * h.flinch * 0.1 * k));
        const ha = st.hA.length(); if (ha > 1e-4) Qw[i].premultiply(_q2.setFromAxisAngle(_v.copy(st.hA).divideScalar(ha), ha * (i === B.S ? 0.22 : i === B.S1 ? 0.33 : 0.45)));
      } else if (i === B.N || i === B.H) { // look along the aim: what the spine has not turned, the neck and head do
        const hf = h.headFwd, k = i === B.N ? 0.4 : 0.6;
        const hy = clamp(angDiff(cy, yawOf(hf)), -1.1, 1.1), hp = clamp(Math.asin(clamp(hf.y, -1, 1)) + st.lean * 0.8 - .14 * tired, -0.8, 0.7);
        Qw[i].premultiply(_q2.setFromAxisAngle(UP, hy * k)).premultiply(_q2.setFromAxisAngle(_cr, hp * k));
        if(lean)Qw[i].premultiply(_q2.setFromAxisAngle(_cf,-.28*lean*k));
        if(recoil||duck)Qw[i].premultiply(_q2.setFromAxisAngle(_cr,((recoil?.neck||0)+.08*duck)*k));
      }
    }
  }
  if(h.watchRunner&&!sit&&!h.grips){
    // Keep the jaw inside the fleece when scanning or bracing against
    // the stock. Only the head and clavicles shift; the spine and hips
    // keep the mocap proportions and the sight pass follows the new eye.
    const guard=.014+.008*(1-h.aimT)+.011*(h.hauling?1:0);
    _axis.subVectors(P[B.N],P[B.S2]).normalize();
    P[B.N].addScaledVector(_axis,-guard*.36);
    P[B.H].addScaledVector(_axis,-guard);
    P[B.RU].addScaledVector(_axis,.012);
    P[B.LU].addScaledVector(_axis,.014);
  }
  if (!sit && (lean || recoil)) {
    // Apply the translation only above the knees. Leg IK then refits
    // both legs onto the original foot targets, even for a deep lean.
    rightYaw(h.yaw,_right); fwdYaw(h.yaw,_axis);
    for(let i=0;i<NB;i++)if(i<=B.LT || i===B.RT)shiftWeight(h,P[i],_right,_axis);
  }
  // seated: the pelvis joint goes onto the seat
  if (sit) { _v3.copy(m.off.P).applyQuaternion(Qw[B.P]).add(P[B.P]); _v3.subVectors(h.sit.seat, _v3); for (let i = 0; i < NB; i++) P[i].add(_v3); }
  else plantFeet(st, m, h, dt, drop, _cf, ik2);
  if (seat) footrests(st, m, seat);
  if (cab) {
    // Let the clavicle follow the high hand instead of stretching the forearm.
    // A brief shrug after a graze protects the neck while both palms stay planted.
    P[B.N].addScaledVector(seat.up, -.021 * cab.duck);
    P[B.H].addScaledVector(seat.up, -.039 * cab.duck);
    for (let i = 0; i < 2; i++) {
      const shoulder = P[i ? B.RU : B.LU], length = i ? m.len.uaR + m.len.faR : m.len.uaL + m.len.faL;
      shoulder.addScaledVector(seat.up, cab.duck * (cab.handed === (i ? 1 : -1) ? .036 : .017));
      _v2.subVectors(i ? seat.barR : seat.barL, shoulder);
      const distance = _v2.length(), reach = clamp(distance - length - .014, 0, .049);
      if (reach) shoulder.addScaledVector(_v2, reach / distance);
    }
  }
  // ---- arms onto the grips (the gun rides on the mocap shoulder: grips and gun moved by the shoulder's offset)
  const holds = !!(st.cabStep || h.grips || (h.sit && h.sit.driver) || !h.noWeapon || h.handL || h.sidearm);
  st.arms += ((holds ? 1 : 0) - st.arms) * (1 - Math.exp(-10 * dt));
  if (bars) st.arms = 1;
  if (st.arms > 0.02) {
    const fixed = !!(h.grips || (h.sit && h.sit.driver));
    const armed = !fixed && !h.sit && !h.noWeapon && !h.handL;
    const brace = armed && !h.shield ? st.arms * h.aimT * smooth((.91 - Math.abs(h.aim.y)) / .39) : 0;
    if (brace > .001) {
      // Wrap the lead shoulder around the weapon and bring the cheek down to
      // the stock. The head still follows the original aim and hit reaction.
      const rest = brace * (h.sidearm ? .3 : 1);
      P[B.RU].addScaledVector(UP, .032 * rest).addScaledVector(_cf, -.032 * rest);
      P[B.LU].addScaledVector(_cf, .066 * brace).addScaledVector(_cr, .019 * brace);
      P[B.N].addScaledVector(_cr, .021 * rest).addScaledVector(UP, -.021 * rest);
      P[B.H].addScaledVector(_cr, .046 * rest).addScaledVector(UP, -.044 * rest).addScaledVector(_cf, .019 * rest);
      Qw[B.H].premultiply(_q.setFromAxisAngle(_cf, .134 * rest));
    }
    _dR.set(0, 0, 0); if (!fixed) _dR.subVectors(P[B.RU], j[J.SR]);
    if (armed && h.shield) {
      // Refit both grips to the mocap shoulders. The gun must stay outside
      // the plate, so the normal two-handed sight alignment cannot apply.
      h.shield.pose(P[B.LU],P[B.RU],h.heldL,h.heldR);
      _dR.setScalar(0);_right.copy(h.shield.right);
    } else if (armed) {
      // Project the dominant eye onto the sight plane without altering the
      // muzzle direction, recoil travel or stock-to-trigger distance.
      _axis.subVectors(j[J.W1], j[J.W0]).normalize();
      _right.crossVectors(_axis, h.weaponUp).normalize();
      _eye.copy(m.off.eye).applyQuaternion(Qw[B.H]).add(P[B.H]).sub(j[J.W0]).sub(_dR);
      const sight = h.sidearm ? .089 : h.carryFit?.sightY ?? .067;
      _dR.addScaledVector(h.weaponUp, clamp(_eye.dot(h.weaponUp) - sight, -.099, .153) * brace);
      const offset = h.sidearm ? 0 : h.gunKind === 'rpg' ? .06 : .009;
      _dR.addScaledVector(_right, clamp(_eye.dot(_right) + offset, -.117, .106) * brace);
      if (!h.sidearm) {
        // Long handguards and transitions to low ready can put the fore-end
        // beyond the lead palm. Slide back on the bore axis as needed.
        const v = _contact.copy(h.heldL).add(_dR).sub(P[B.LU]);
        const reach = m.len.uaL + m.len.faL + .037;
        const excess = v.lengthSq() - reach * reach;
        if (excess > 0) _dR.addScaledVector(_axis, -Math.min(.105, excess / Math.max(.35, 2 * v.dot(_axis))));
      }
    }
    j[J.W0].add(_dR); j[J.W1].add(_dR);
    if (bars && seat.sling) {
      const across = _right.subVectors(P[B.RU], P[B.LU]).normalize();
      const up = _axis.subVectors(P[B.N], seat.seat).normalize();
      const forward = _palm.crossVectors(up, across).normalize();
      j[J.W0].copy(P[B.LU]).addScaledVector(up, .064).addScaledVector(forward, .165);
      j[J.W1].copy(j[J.W0]).addScaledVector(across, .535).addScaledVector(up, -.66);
      h.weaponUp.copy(up);
    }
    for (const sd of [0, 1]) {
      const S = sd ? B.RU : B.LU, Ei = sd ? B.RF : B.LF, Hi = sd ? B.RH : B.LH, l1 = sd ? m.len.uaR : m.len.uaL, l2 = sd ? m.len.faR : m.len.faL;
      const gripping = armed && (sd || h.sidearm !== 1 || !!h.shield);
      _jT.copy(gripping ? (sd ? h.heldR : h.heldL) : j[sd ? J.HR : J.HL]);
      if (bars) _jT.copy(sd ? seat.barR : seat.barL);
      if (!(sd === 0 && h.handL)) _jT.add(_dR);
      if (bars || gripping) {
        // The game supplies a point inside the glove. Solve to the wrist, then
        // refine once using the hand's actual rotation and bind-space centre.
        if (!bars) _jT.addScaledVector(_right, sd ? .012 : -.008);
        _contact.copy(_jT);
        _jT.addScaledVector(_v2.subVectors(_contact, P[S]).normalize(), -.053);
      }
      if (av.operator && !sd && h.grips) {
        // The raised hand touches the headset even while the head is turning.
        const radio = smooth((h.grips.L.y - h.pos.y - 1.17) / .367);
        _v2.set(.163, 1.593, .072).applyMatrix4(m.inv[B.H]).applyQuaternion(Qw[B.H]).add(P[B.H]);
        _jT.lerp(_v2, radio);
      }
      // blend from the clip's own hand position while picking the gun up / putting it away
      if (st.arms < 0.98) _jT.lerpVectors(P[Hi], _jT, st.arms);
      if (sd) _pole.set(0, -0.8, 0).addScaledVector(_cr, 0.75).addScaledVector(_cf, -0.2);
      else _pole.set(0, -1, 0).addScaledVector(_cr, -0.4).addScaledVector(_cf, -0.1);
      const passes = bars ? 3 : gripping && st.arms > .98 ? 2 : 0;
      for (let pass = passes; pass >= 0; pass--) {
        ik2(P[S], _jT, l1, l2, _pole, _jE, _jH);
        const e = _v3.subVectors(_jE, P[S]).normalize(), f = _v.subVectors(_jH, _jE).normalize();
        const fa = R.tB.copy(e).negate().addScaledVector(f, e.dot(f));
        const w2 = clamp(fa.length() * 3, 0, 1);
        fa.normalize().multiplyScalar(w2).addScaledVector(_cf, 1 - w2).normalize();
        _v2.copy(f).multiplyScalar(HAND).add(_jH);
        if (pass) {
          // Evaluate only the palm frame on predictor iterations. Full bone
          // decomposition happens once, after the wrist has converged.
          frame(_jH, _v2, fa, _Fb);
          _palm.copy(sd ? m.palmR : m.palmL).applyMatrix4(_Fb).sub(_jH);
          _jT.subVectors(_contact, _palm);
        } else {
          const ua = R.tA.copy(f).addScaledVector(e, -f.dot(e));
          const w1 = clamp(ua.length() * 3, 0, 1);
          ua.normalize().multiplyScalar(w1).addScaledVector(_cf, 1 - w1).normalize();
          segBone(st, m, S, P[S], _jE, ua);
          segBone(st, m, Ei, _jE, _jH, fa);
          segBone(st, m, Hi, _jH, _v2, fa);
        }
      }
    }
  }
}

// Called after Human.animate(): poses the skeleton from the clips (blending in from / out to the joint-driven pose
// over a quarter second) and writes the joints back. Returns false when the joint-driven pose should be used.
export function poseFace(av,h){
  const speech=speechPose(h);
  if(av.crew)workerExpression(av.mesh,av.operator,speech,av.rescuer);
  else {
    poseSoldierFace(av,h,speech);
    animateGaze(av,h);
  }
}
export function avMotion(av, h, dt) {
  if (!MO.ready || !av.model.par) return false;
  const st = av.st || (av.st = mstate(av, h));
  const ok = h.alive && !h.downed && !h.rag && !h.slump && !h.hidden && !(h.meleeT >= 0) && !h.noMocap;
  st.w = clamp(st.w + (ok ? dt : -dt) / 0.25, 0, 1);
  if (st.w <= 0) { st.first = true; return false; }
  if (ok) solve(av, h, dt, st);
  if (ok && st.cabStep) st.cabStep.blend(st, h, dt);
  const m = av.model, j = h.j;
  if (st.w < 1) { // blend with the joint-driven pose of this frame's joints
    pose(av, j, h.headFwd, st.DM);
    for (let i = 0; i < NB; i++) { st.DM[i].decompose(_v, _q, _sc); P_[i].copy(_v).lerp(st.P[i], st.w); Q_[i].copy(_q).slerp(st.Q[i], st.w); }
  } else for (let i = 0; i < NB; i++) { P_[i].copy(st.P[i]); Q_[i].copy(st.Q[i]); }
  const bk = av.bulk;
  for (let i = 0; i < NB; i++) {
    const w = bk !== 1 && i !== B.H && i !== B.LH && i !== B.RH && i !== B.N ? bk : 1;
    av.bones[i].matrixWorld.compose(P_[i], Q_[i], _sc.set(1, w, w));
  }
  av.mesh.position.copy(P_[B.P]);
  av.posed = true;
  if (ok) { // joints read back off the skeleton
    const bp = (bi, out) => out.copy(P_[bi]), bo = (bi, off, out) => out.copy(off).applyQuaternion(Q_[bi]).add(P_[bi]);
    bp(B.N, j[J.Ne]); bo(B.H, m.off.Hc, j[J.Hc]); bo(B.P, m.off.P, j[J.P]);
    bp(B.LU, j[J.SL]); bp(B.LF, j[J.EL]); bp(B.LH, j[J.HL]); bp(B.RU, j[J.SR]); bp(B.RF, j[J.ER]); bp(B.RH, j[J.HR]);
    bp(B.LT, j[J.HPL]); bp(B.LK, j[J.KL]); bp(B.LA, j[J.AL]); bp(B.RT, j[J.HPR]); bp(B.RK, j[J.KR]); bp(B.RA, j[J.AR]);
    bo(B.LA, m.off.TL, j[J.TL]); bo(B.RA, m.off.TR, j[J.TR]);
  }
  return true;
}
const P_ = Array.from({ length: NB }, () => new THREE.Vector3()), Q_ = Array.from({ length: NB }, () => new THREE.Quaternion());
