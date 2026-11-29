// Skinned soldier avatars (Microsoft Rocketbox library, MIT; built by tools/make_avatars.py) driven by the procedural
// 19-joint skeleton in humans.js. Nothing here animates on its own: every frame each of the 20 bones is placed from a
// pair of joints (a "driver" segment) and a facing reference, relative to where that segment sat in the model's bind
// pose, and stretched along the segment so the model's proportions follow ours. Ragdolls, hit tests and the instanced
// guns keep working off the joints. One shared geometry and colour/normal/mask atlas per model; each faction recolours
// the camouflage cloth in the shader from the mask (Russians winter white/grey, Delta a warm multi-tone), so both sides
// share the textures. One draw call per soldier.
import { G, THREE, clamp } from './core.js';
import { indoor } from './indoor.js';

export const AV = { ready: false, models: {}, mats: {}, live: new Set() };
const NAMES = ['mm01', 'mm03', 'mm04', 'jugg', 'kras', 'price', 'yuri'], RU = ['mm01', 'mm03', 'mm04'];
const B = { P: 0, S: 1, S1: 2, S2: 3, N: 4, H: 5, LC: 6, LU: 7, LF: 8, LH: 9, RC: 10, RU: 11, RF: 12, RH: 13, LT: 14, LK: 15, LA: 16, RT: 17, RK: 18, RA: 19 };
// joint indices (humans.js J)
const J = { Hc: 0, Ne: 1, P: 2, SL: 3, SR: 4, EL: 5, ER: 6, HL: 7, HR: 8, HPL: 9, HPR: 10, KL: 11, KR: 12, AL: 13, AR: 14, TL: 17, TR: 18 };

// faction palettes (linear): camouflage tones dark -> light, and what leather (boots, straps) is multiplied by
const PAL = {
  ru: { c: [[0.16, 0.18, 0.21], [0.46, 0.49, 0.52], [0.78, 0.8, 0.83]], lo: 0.06, hi: 0.42, leather: 0.28, bal: [0.045, 0.046, 0.042] }, // + balaclava
  us: { c: [[0.075, 0.058, 0.036], [0.19, 0.17, 0.095], [0.4, 0.33, 0.2]], lo: 0.06, hi: 0.42, leather: 1, bal: null },
  jg: { c: null, leather: 1, bal: null, tint: [1.45, 1.5, 1.25] },   // juggernaut: the black SWAT suit lifted toward dark olive
  kr: { c: null, leather: 1, bal: null, tint: [0.98, 0.93, 0.84] },  // Krasin: officer's uniform and peaked cap
};
const BULK = { jugg: 1.22 };  // juggernauts are padded out: torso and limbs scaled across their length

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
const HAND = 0.1;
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
  return { name, g, inv, Q, L, tex };
}

function material(model, fac) {
  const key = model.name + fac; if (AV.mats[key]) return AV.mats[key];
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
  diffuseColor.rgb = mix(diffuseColor.rgb, uBal.rgb * clamp(0.55 + L * 2.2, 0.55, 1.5), smoothstep(0.35, 0.7, mk.b) * uBal.a); // knit balaclava
  vec3 camo = t < 0.5 ? mix(uC0, uC1, t * 2.0) : mix(uC1, uC2, t * 2.0 - 1.0);
  float isC = smoothstep(0.6, 0.85, cm), isL = smoothstep(0.25, 0.4, cm) * (1.0 - isC);
  diffuseColor.rgb = mix(diffuseColor.rgb, camo, isC * uTint.a) * mix(1.0, uLeather, isL) * mix(uTint.rgb, vec3(1.0), smoothstep(0.35, 0.7, mk.b)); }
#endif`);
  };
  m.customProgramCacheKey = () => 'avatar1';
  indoor(m);
  return (AV.mats[key] = m);
}

export function initAvatars() {
  const src = typeof window !== 'undefined' && window.__AV;
  if (!src) return false;
  for (const n of NAMES) if (src[n]) AV.models[n] = buildModel(n, src[n]);
  AV.ready = Object.keys(AV.models).length > 0;
  return AV.ready;
}

// variant: index into the models (or a name); fac: 'ru' | 'us'
export function makeAvatar(variant, fac) {
  if (!AV.ready) return null;
  const model = AV.models[typeof variant === 'string' ? variant : RU[variant % RU.length]];
  if (!model) return null;
  const bones = model.inv.map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; b.matrixWorldAutoUpdate = false; return b; });
  const sk = new THREE.Skeleton(bones, model.inv);
  const mesh = new THREE.SkinnedMesh(model.g, material(model, fac));
  mesh.bind(sk, new THREE.Matrix4());
  mesh.castShadow = true; mesh.receiveShadow = true;
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 1.3);
  G.scene.add(mesh);
  const av = { mesh, bones, model, bulk: BULK[model.name] || 1, set: (j, hf) => pose(av, j, hf), dispose: () => { G.scene.remove(mesh); sk.dispose(); AV.live.delete(av); } };
  AV.live.add(av);
  return av;
}

function pose(av, j, hf) {
  refs(j, hf);
  const m = av.model;
  for (let i = 0; i < DRV.length; i++) {
    const dv = DRV[i]; segOf(dv, j, _seg);
    frame(_seg[0], _seg[1], R[dv[2]], _F);
    const w = av.bulk !== 1 && i !== B.H && i !== B.LH && i !== B.RH && i !== B.N ? av.bulk : 1;
    if (dv[3]) { const k = clamp(_seg[0].distanceTo(_seg[1]) / m.L[i], 0.6, 1.6); _F.multiply(_S.makeScale(w, k, w)); }
    else if (w !== 1) _F.multiply(_S.makeScale(w, 1, w));
    av.bones[i].matrixWorld.multiplyMatrices(_F, m.Q[i]);
  }
  av.mesh.position.copy(j[J.P]);
}
