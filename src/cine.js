// Epilogue: "three months later · Dubai" code-driven cutscene, credits roll, post-credits scene.
import { G, THREE, clamp, lerp, smooth, rr, mulberry32 } from './core.js';
import { Builder } from './geom.js';
import { M, TX } from './mats.js';
import { W } from './world.js';
import { Human, J, clearHumans } from './humans.js';
import { HUD } from './hud.js';
import { musicMode, playVO, A, loop, stopAllLoops, muffle } from './audio.js';
import { S, ground5, buildStation } from './station.js';
import { input, hit } from './input.js';
import { WP } from './weapon.js';

const C = { t: 0, on: false, shot: -1, objs: [], lines: [], saved: null };
const _v = new THREE.Vector3(), _l = new THREE.Vector3();

function saveLook() {
  const u = W.sky.material.uniforms;
  C.saved = {
    fog: W.fogColor.clone(), fogT: W.fogTarget, top: u.top.value.clone(), bot: u.bot.value.clone(), sunDir: W.sunDir.clone(),
    sunC: W.sun.color.clone(), sunI: W.sun.intensity, hemiS: W.hemi.color.clone(), hemiG: W.hemi.groundColor.clone(), hemiI: W.hemi.intensity,
    exp: G.renderer.toneMappingExposure, env: G.scene.environmentIntensity ?? 1,
  };
}
function setLook(o) {
  const u = W.sky.material.uniforms;
  if (o.fog) { W.fogColor.set(o.fog); G.scene.fog.color.set(o.fog); G.scene.background.set(o.fog); u.bot.value.set(o.bot ?? o.fog); }
  if (o.top) u.top.value.set(o.top);
  if (o.density !== undefined) { W.fogTarget = W.fogDensity = o.density; G.scene.fog.density = o.density; }
  if (o.sunDir) { W.sunDir.copy(o.sunDir).normalize(); u.sunDir.value.copy(W.sunDir); }
  if (o.sun) { W.sun.color.set(o.sun[0]); W.sun.intensity = o.sun[1]; }
  if (o.hemi) { W.hemi.color.set(o.hemi[0]); W.hemi.groundColor.set(o.hemi[1]); W.hemi.intensity = o.hemi[2]; }
  if (o.exp) G.renderer.toneMappingExposure = o.exp;
  if (o.env !== undefined) G.scene.environmentIntensity = o.env;
  const snowy = !!o.snow;
  W.snow.visible = snowy; if (W.mtn) W.mtn.visible = snowy; if (W.drift) W.drift.forEach((d) => (d.visible = snowy));
}
export function restoreLook() {
  if (!C.saved) return;
  const s = C.saved; C.saved = null;
  setLook({ fog: s.fog, bot: s.bot, top: s.top, density: s.fogT, sunDir: s.sunDir, sun: [s.sunC, s.sunI], hemi: [s.hemiS, s.hemiG, s.hemiI], exp: s.exp, env: s.env, snow: true });
  for (const o of C.objs) G.scene.remove(o);
  C.objs.length = 0;
  if (C.heliSnd) { C.heliSnd.stop(); C.heliSnd = null; } C.heli = null; W.sky.visible = true;
  HUD.root.classList.remove('letterbox'); HUD.credits.classList.remove('on');
  C.on = false;
}
G.cineRestore = restoreLook;

// ---------- Dubai ----------
function windowTex() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64;
  const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 64, 64);
  const r = mulberry32(9);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 8; j++) { const v = r(); if (v < 0.72) continue; x.fillStyle = v > 0.94 ? '#d7bc86' : v > 0.84 ? '#a88a5b' : '#6d604c'; x.fillRect(4 + i * 15, 3 + j * 8, 9, 4); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}
function buildDubai() {
  const g = new THREE.Group();
  const water = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x16313c, roughness: 0.28, metalness: 0.2, envMapIntensity: 0.8 }));
  water.position.y = -0.5; g.add(water);
  const sand = new THREE.Mesh(new THREE.PlaneGeometry(6000, 3000).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xb48a5c, roughness: 1 }));
  sand.position.set(0, 0.3, -1700); g.add(sand);
  const city = new THREE.MeshStandardMaterial({ color: 0x3a4048, emissive: 0xffffff, emissiveMap: windowTex(), emissiveIntensity: 0.85, roughness: 0.5, metalness: 0.35, envMapIntensity: 0.8 });
  const b = new Builder(), r = mulberry32(42);
  for (let i = 0; i < 170; i++) {
    const x = (r() - 0.5) * 1500, z = -260 - r() * 700, h = 30 + Math.pow(r(), 2.2) * 230, w = 14 + r() * 26, d = 14 + r() * 26;
    if (Math.abs(x - 120) < 60 && z > -500) continue;
    b.add(new THREE.BoxGeometry(w, h, d), 'city', 0xffffff, new THREE.Matrix4().makeTranslation(x, h / 2, z), 1 / 28);
    if (r() < 0.25) b.add(new THREE.BoxGeometry(w * 0.6, h * 0.25, d * 0.6), 'city', 0xffffff, new THREE.Matrix4().makeTranslation(x, h + h * 0.125, z), 1 / 28);
  }
  // the supertall on the skyline
  for (let k = 0; k < 9; k++) { const s = 1 - k * 0.1, h = 70; b.add(new THREE.CylinderGeometry(24 * s - 2, 24 * s, h, 6), 'city', 0xffffff, new THREE.Matrix4().makeTranslation(-330, h / 2 + k * h, -980), 1 / 28); }
  b.add(new THREE.CylinderGeometry(0.5, 3, 140, 6), 'city', 0xffffff, new THREE.Matrix4().makeTranslation(-330, 700, -980), 1 / 28);
  // Hotel Oasis (fictional): tall curved tower with a lit crown and helipad
  const hx = 120, hz = -420;
  for (let k = 0; k < 22; k++) { const y = k * 12, s = 1 - Math.pow(k / 22, 2) * 0.45; b.add(new THREE.BoxGeometry(46 * s, 12, 30 * s), 'city', 0xffffff, new THREE.Matrix4().makeTranslation(hx - k * 0.8, y + 6, hz), 1 / 28); }
  b.build({ city }, g);
  const glow = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0x9fd8ff, emissiveIntensity: 2.0 });
  const crown = new THREE.Mesh(new THREE.TorusGeometry(15, 0.8, 8, 40), glow); crown.rotation.x = Math.PI / 2; crown.position.set(hx - 17, 272, hz); g.add(crown);
  // helipad cantilevered off the top floor's east face: deck + pad + two diagonal struts back into the facade, edge lights
  const topX = hx - 21 * 0.8 + 46 * (1 - Math.pow(21 / 22, 2) * 0.45) / 2, padX = topX + 9.5, padY = 265;
  const pb = new Builder();
  pb.cyl(padX, padY, hz, 11, 11, 1.0, 'steel', 0x8c949a, 0, 0, 0, 40);
  pb.boxC(topX + 1.2, padY - 0.1, hz, 4.8, 0.8, 9, 'steel', 0x7a8086);
  for (const sz of [-4, 4]) { const a = Math.atan2(padX - topX - 2, 16); pb.cyl((topX + padX + 2) / 2, padY - 8.5, hz + sz, 0.35, 0.35, Math.hypot(padX - topX - 2, 16), 'steel', 0x5e646a, 0, 0, -a, 8); }
  pb.build(M, g);
  const padLit = new THREE.MeshStandardMaterial({ color: 0, emissive: 0x9fffc0, emissiveIntensity: 4 });
  const lb2 = new Builder();
  for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2; lb2.boxC(padX + Math.cos(a) * 10.6, padY + 0.55, hz + Math.sin(a) * 10.6, 0.35, 0.12, 0.35, 'lit', 0); }
  for (const [x0, z0, x1, z1] of [[-2.2, -3, -2.2, 3], [2.2, -3, 2.2, 3], [-2.2, 0, 2.2, 0]]) lb2.boxC(padX + (x0 + x1) / 2, padY + 0.52, hz + (z0 + z1) / 2, Math.abs(x1 - x0) + 0.6, 0.05, Math.abs(z1 - z0) + 0.6, 'mark', 0);
  lb2.build({ lit: padLit, mark: new THREE.MeshStandardMaterial({ color: 0xe8e8e0, roughness: 0.6 }) }, g);
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 1.2, 50, 8), glow); spire.position.set(hx - 17, 300, hz); g.add(spire);
  // rooftop where Price and Yuri watch
  const roof = new THREE.Mesh(new THREE.BoxGeometry(40, 80, 30), city); roof.position.set(-40, 40, -170); g.add(roof);
  const rb = new Builder(); rb.boxC(-40, 80.4, -170, 40, 0.8, 30, 'concrete', 0x8a8a84); rb.boxC(-40, 81.2, -156, 40, 0.8, 0.4, 'concrete', 0x8a8a84);
  for (let i = 0; i < 3; i++) rb.boxC(-52 + i * 6, 81.5, -178, 3, 2.2, 3, 'steel', 0x5e6266);
  rb.build(M, g);
  // coastal highway leading to the hotel
  const road = new THREE.Mesh(new THREE.PlaneGeometry(22, 760).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x2a2b2d, roughness: 0.75 }));
  road.position.set(60, 0.35, -40); g.add(road);
  const lb = new Builder();
  for (let z = 330; z > -400; z -= 9) lb.boxC(60, 0.37, z, 0.18, 0.02, 4.5, 'concrete', 0xffffff);
  for (let z = 330; z > -400; z -= 32) for (const sx of [-1, 1]) {
    lb.cyl(60 + sx * 12.5, 5, z, 0.12, 0.16, 10, 'steel', 0x6a6e72);
    lb.boxC(60 + sx * 11, 10, z, 3.2, 0.12, 0.3, 'steel', 0x6a6e72);
    lb.boxC(60 + sx * 9.8, 9.9, z, 0.9, 0.08, 0.35, 'lamp', 0);
  }
  lb.build({ ...M, lamp: new THREE.MeshStandardMaterial({ color: 0, emissive: 0xffc27a, emissiveIntensity: 6 }) }, g);
  // date palms on both verges and in the median planters
  const pp = new Builder(), pr = mulberry32(7);
  for (let z = 322; z > -390; z -= 16) for (const x of [60 - 16.5, 60 + 16.5, 60]) {
    if (x === 60 && (Math.round(z / 16) & 1)) continue;
    const zz = z + (pr() - 0.5) * 4, h = 7 + pr() * 4, lean = (pr() - 0.5) * 0.12;
    pp.cyl(x, h / 2, zz, 0.2, 0.32, h, 'trunk', 0x6a5640, lean, 0, lean, 7);
    if (x === 60) pp.boxC(x, 0.5, zz, 2.4, 0.5, 2.4, 'concrete', 0xb9ad98);
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2 + pr(), L = 3 + pr() * 0.8; pp.boxC(x + Math.cos(a) * L * 0.45 + lean * h, h - 0.25, zz + Math.sin(a) * L * 0.45, L, 0.05, 0.55, 'frond', 0x3f5a2a, 0, -a, -0.38); }
  }
  pp.build({ ...M, trunk: new THREE.MeshStandardMaterial({ color: 0x6a5640, roughness: 0.95 }), frond: new THREE.MeshStandardMaterial({ color: 0x3b5228, roughness: 0.8, side: THREE.DoubleSide }) }, g);
  // the hotel's lit vertical fins and podium
  const fin = new Builder();
  for (let k = 0; k < 22; k++) { const y = k * 12, sc = 1 - Math.pow(k / 22, 2) * 0.45, cx = hx - k * 0.8; for (let i = -3; i <= 3; i++) fin.boxC(cx + i * 46 * sc / 7, y + 6, hz + 15 * sc + 0.3, 0.35, 11.6, 0.5, 'fin', 0); }
  fin.boxC(hx, 4, hz + 26, 70, 8, 22, 'concrete', 0xc8b89a);
  fin.build({ ...M, fin: new THREE.MeshStandardMaterial({ color: 0, emissive: 0xffe2b0, emissiveIntensity: 1.35 }) }, g);
  // traffic: a few cars on both carriageways (moved in updateCine)
  C.traffic = [];
  const tc = mulberry32(3);
  for (let i = 0; i < 12; i++) {
    const cb = new Builder(), cg = new THREE.Group(), out = i % 3 === 0; // every third car drives toward the camera
    cb.boxC(0, 0.6, 0, 1.8, 0.6, 4.4, 'body', 0xffffff, 0, 0, 0, 0.1); cb.boxC(0, 1.1, 0.3, 1.6, 0.5, 2.2, 'body', 0xffffff, 0, 0, 0, 0.12);
    for (const sx of [-1, 1]) { cb.boxC(sx * 0.6, 0.65, -2.21, 0.36, 0.12, 0.04, 'head', 0); cb.boxC(sx * 0.65, 0.68, 2.21, 0.3, 0.12, 0.04, 'tail', 0); }
    cb.build({ body: new THREE.MeshStandardMaterial({ color: [0xd8d8d8, 0x1a1c20, 0x7a1d1d, 0xc9b28a][i % 4], roughness: 0.3, metalness: 0.7 }), head: new THREE.MeshStandardMaterial({ color: 0, emissive: 0xfff2d8, emissiveIntensity: 6 }), tail: new THREE.MeshStandardMaterial({ color: 0, emissive: 0xff2a1a, emissiveIntensity: 4 }) }, cg);
    if (out) cg.rotation.y = Math.PI;
    g.add(cg); C.traffic.push(out ? { g: cg, out, x: 60 + [3.5, 7.5][i % 2], z0: -395 + i * 46 + tc() * 12, v: 24 + tc() * 6 }
      : { g: cg, out, x: 52.5, gap: 22 + (i % 6) * 26 + tc() * 8, drift: 0.6 + tc() * 1.6 });
  }
  G.scene.add(g); C.objs.push(g);
  return g;
}

// SUV cabin, seen from the back seat in the epilogue: shaped dashboard with an instrument binnacle (two lit dials),
// centre stack with a dim screen, vents and a glovebox seam; a real steering wheel (rim, three spokes, airbag hub) on
// its column; front seats with bolsters, tilted backrests and headrests on posts; centre console with a gear lever,
// cupholders and an armrest; door cards with armrests, pulls, handles and speaker grilles; a rear bench; a light
// headliner with sun visors, a dome lamp and the rear-view mirror; carpet and pedals.
const IM = () => {
  // fine grain on the soft surfaces (the stippled-polymer normal map, much finer than on a gun grip)
  const grain = (rep, k) => { const t = TX.poly.normalMap.clone(); t.repeat.set(rep, rep); t.needsUpdate = true; return { normalMap: t, normalScale: new THREE.Vector2(k, k) }; };
  return {
    leather: new THREE.MeshStandardMaterial({ color: 0x5a4434, roughness: 0.58, metalness: 0.0, envMapIntensity: 0.55, ...grain(5, 0.35) }),
    plastic: new THREE.MeshStandardMaterial({ color: 0x2e3033, roughness: 0.8, metalness: 0.0, envMapIntensity: 0.4, ...grain(7, 0.5) }),
    trim: new THREE.MeshStandardMaterial({ color: 0x55585d, roughness: 0.5, metalness: 0.15, envMapIntensity: 0.6 }),
    liner: new THREE.MeshStandardMaterial({ color: 0x9a948a, roughness: 0.95, metalness: 0.0, envMapIntensity: 0.3, ...grain(3, 0.25) }),
    carpet: new THREE.MeshStandardMaterial({ color: 0x25231f, roughness: 1.0, metalness: 0.0, ...grain(2, 0.8) }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xb8bcc2, roughness: 0.22, metalness: 1.0 }),
    gauge: new THREE.MeshStandardMaterial({ color: 0x050607, emissive: 0xffb070, emissiveIntensity: 0.9, roughness: 0.3 }),
    screen: new THREE.MeshStandardMaterial({ color: 0x050608, emissive: 0x3a6a9a, emissiveIntensity: 0.55, roughness: 0.15 }),
    mirror: new THREE.MeshStandardMaterial({ color: 0x9aa4ae, roughness: 0.05, metalness: 1.0 }),
  };
};
function interiorSUV(b) {
  const P = 'plastic', T = 'trim', Lh = 'leather', Ln = 'liner';
  // floor: carpet, transmission tunnel, pedals
  b.boxC(0, 0.37, 0.35, 1.78, 0.03, 2.9, 'carpet', 0xffffff);
  b.boxC(0, 0.45, -0.3, 0.26, 0.16, 1.5, 'carpet', 0xffffff, 0, 0, 0, 0.05);
  for (const [x, w] of [[-0.58, 0.07], [-0.45, 0.09], [-0.3, 0.07]]) b.boxC(x, 0.5, -0.92, w, 0.11, 0.025, 'chrome', 0xffffff, -0.5, 0, 0, 0.01);
  // dashboard: lower panel, upper pad sloping up to the windscreen base, a brow over the binnacle
  b.boxC(0, 0.82, -1.0, 1.86, 0.36, 0.34, P, 0xffffff, 0, 0, 0, 0.04);
  b.boxC(0, 1.06, -0.98, 1.86, 0.14, 0.52, P, 0xffffff, -0.18, 0, 0, 0.05);
  b.boxC(0, 1.0, -0.73, 1.84, 0.05, 0.06, T, 0xffffff, 0, 0, 0, 0.02);                      // trim strip along the face
  b.boxC(-0.45, 1.17, -0.8, 0.44, 0.09, 0.22, P, 0xffffff, -0.12, 0, 0, 0.04);              // binnacle hood
  for (const dx of [-0.09, 0.09]) { b.cyl(-0.45 + dx, 1.08, -0.83, 0.065, 0.065, 0.01, 'gauge', 0xffffff, Math.PI / 2 - 0.25, 0, 0, 24); b.cyl(-0.45 + dx, 1.08, -0.828, 0.072, 0.072, 0.008, 'chrome', 0xffffff, Math.PI / 2 - 0.25, 0, 0, 24); }
  b.boxC(0.06, 0.95, -0.76, 0.3, 0.17, 0.03, 'screen', 0xffffff, -0.15, 0, 0, 0.01);          // centre screen
  b.boxC(0.06, 0.95, -0.77, 0.34, 0.21, 0.025, T, 0xffffff, -0.15, 0, 0, 0.01);
  for (const x of [-0.8, -0.16, 0.28, 0.8]) for (let k = 0; k < 4; k++) b.boxC(x, 1.0 - 0.012 + k * 0.014 - 0.02, -0.745, 0.14, 0.006, 0.02, T, 0xffffff); // air vents
  b.boxC(0.06, 0.78, -0.78, 0.3, 0.1, 0.03, T, 0xffffff, 0, 0, 0, 0.01);                      // climate panel
  for (let k = 0; k < 3; k++) b.cyl(-0.04 + k * 0.1, 0.78, -0.762, 0.018, 0.018, 0.015, 'chrome', 0xffffff, Math.PI / 2, 0, 0, 12);
  b.boxC(0.52, 0.84, -0.83, 0.5, 0.004, 0.01, T, 0xffffff);                                  // glovebox seam
  b.boxC(0.52, 0.8, -0.828, 0.08, 0.02, 0.01, 'chrome', 0xffffff, 0, 0, 0, 0.004);
  // steering wheel: column, hub, three spokes, rim (tilted toward the driver)
  const wc = new THREE.Vector3(-0.45, 1.2, -0.12), tilt = 1.1;
  b.cyl(-0.45, 1.08, -0.4, 0.04, 0.055, 0.5, P, 0xffffff, tilt, 0, 0, 12);
  const wm = new THREE.Matrix4().makeRotationX(tilt - Math.PI / 2).setPosition(wc);
  b.add(new THREE.TorusGeometry(0.175, 0.016, 10, 40), Lh, 0xffffff, wm);
  b.add(new THREE.CylinderGeometry(0.06, 0.065, 0.05, 20).rotateX(Math.PI / 2), P, 0xffffff, wm);
  for (const a of [0, Math.PI * 0.92, -Math.PI * 0.92 + Math.PI * 2]) {
    const sm = new THREE.Matrix4().makeRotationZ(a - Math.PI / 2).premultiply(wm);
    b.add(new THREE.BoxGeometry(0.03, 0.12, 0.014).translate(0, 0.11, 0), T, 0xffffff, sm);
  }
  // front seats: cushion with bolsters, backrest tilted back, headrest on two posts
  for (const sx of [-1, 1]) {
    const x = sx * 0.45, z = 0.38;
    b.boxC(x, 0.54, z, 0.52, 0.12, 0.55, Lh, 0xffffff, 0.06, 0, 0, 0.05);
    for (const bx of [-1, 1]) b.boxC(x + bx * 0.23, 0.6, z, 0.07, 0.1, 0.5, Lh, 0xffffff, 0.06, 0, 0, 0.03);
    b.boxC(x, 0.44, z, 0.44, 0.1, 0.45, P, 0xffffff);                                         // base / rails
    b.boxC(x, 0.95, z + 0.33, 0.5, 0.68, 0.13, Lh, 0xffffff, -0.18, 0, 0, 0.05);
    for (const bx of [-1, 1]) b.boxC(x + bx * 0.23, 0.92, z + 0.31, 0.07, 0.58, 0.15, Lh, 0xffffff, -0.18, 0, 0, 0.03);
    for (const px of [-0.07, 0.07]) b.cyl(x + px, 1.33, z + 0.43, 0.007, 0.007, 0.1, 'chrome', 0xffffff, -0.18, 0, 0, 6);
    b.boxC(x, 1.43, z + 0.45, 0.26, 0.17, 0.1, Lh, 0xffffff, -0.12, 0, 0, 0.04);
  }
  // centre console between the seats: gear lever, cupholders, armrest lid
  b.boxC(0, 0.56, -0.2, 0.24, 0.3, 0.6, P, 0xffffff, 0, 0, 0, 0.04);
  b.boxC(0, 0.65, 0.35, 0.24, 0.22, 0.55, P, 0xffffff, 0, 0, 0, 0.04);
  b.boxC(0, 0.78, 0.42, 0.25, 0.05, 0.38, Lh, 0xffffff, 0, 0, 0, 0.02);
  b.boxC(0, 0.715, -0.2, 0.15, 0.01, 0.2, T, 0xffffff);
  b.cyl(0, 0.78, -0.24, 0.008, 0.01, 0.13, 'chrome', 0xffffff); b.sphere(0, 0.85, -0.24, 0.028, Lh, 0xffffff, 1, 1.25, 1, 12);
  for (const dz of [0.0, 0.09]) b.cyl(0, 0.705, -0.04 + dz, 0.035, 0.035, 0.02, 'carpet', 0xffffff, 0, 0, 0, 14);
  // door cards: panel, armrest, pull handle, chrome latch, speaker grille, sill
  for (const sx of [-1, 1]) for (const [z0, len] of [[-0.35, 1.25], [1.15, 0.95]]) {
    const x = sx * 0.9;
    b.boxC(x, 0.75, z0, 0.05, 0.7, len, P, 0xffffff, 0, 0, 0, 0.02);
    b.boxC(x - sx * 0.05, 0.82, z0 + 0.05, 0.08, 0.05, len * 0.55, Lh, 0xffffff, 0, 0, 0, 0.02);
    b.boxC(x - sx * 0.03, 0.97, z0 - len * 0.2, 0.03, 0.05, 0.12, 'chrome', 0xffffff, 0, 0, 0, 0.01);
    b.cyl(x - sx * 0.03, 0.55, z0 - len * 0.25, 0.075, 0.075, 0.02, T, 0xffffff, 0, 0, Math.PI / 2, 18);
    b.boxC(x - sx * 0.01, 1.08, z0, 0.06, 0.03, len, T, 0xffffff, 0, 0, 0, 0.01);
  }
  // rear bench: cushion, backrest, two headrests
  b.boxC(0, 0.58, 1.48, 1.62, 0.16, 0.55, Lh, 0xffffff, 0.05, 0, 0, 0.06);
  b.boxC(0, 0.98, 1.78, 1.62, 0.66, 0.14, Lh, 0xffffff, -0.15, 0, 0, 0.05);
  for (const sx of [-1, 1]) b.boxC(sx * 0.48, 1.4, 1.84, 0.26, 0.15, 0.1, Lh, 0xffffff, -0.1, 0, 0, 0.04);
  // headliner, pillars, visors, dome lamp, mirror
  b.boxC(0, 1.73, 0.425, 1.8, 0.02, 2.65, Ln, 0xffffff);
  for (const sx of [-1, 1]) {
    b.boxC(sx * 0.86, 1.38, -0.93, 0.07, 0.75, 0.07, Ln, 0xffffff, 0.42, 0, 0, 0.02);       // A-pillar trim
    b.boxC(sx * 0.9, 1.38, 0.35, 0.06, 0.66, 0.12, Ln, 0xffffff, 0, 0, 0, 0.02);              // B-pillar trim
    b.boxC(sx * 0.45, 1.7, -0.74, 0.5, 0.025, 0.2, Ln, 0xffffff, 0.08, 0, 0, 0.01);          // sun visor
    b.boxC(sx * 0.72, 1.69, 0.12, 0.04, 0.03, 0.16, P, 0xffffff, 0, 0, 0, 0.01);              // grab handle
  }
  b.boxC(0, 1.7, -0.2, 0.22, 0.03, 0.12, T, 0xffffff, 0, 0, 0, 0.01);
  b.boxC(0, 1.69, -0.2, 0.16, 0.01, 0.07, 'gauge', 0xffffff);                                 // dome lamp (dim)
  b.cyl(0, 1.66, -0.8, 0.012, 0.012, 0.08, P, 0xffffff);
  b.boxC(0, 1.61, -0.8, 0.26, 0.07, 0.03, P, 0xffffff, 0.1, 0, 0, 0.02);
  b.boxC(0, 1.61, -0.787, 0.24, 0.055, 0.005, 'mirror', 0xffffff, 0.1, 0, 0, 0.01);
}

function buildSUV() {
  const g = new THREE.Group(), b = new Builder();
  // body as a shell around the cabin (bonnet, tailgate, door skins, underbody), so the interior is not buried in a block
  b.boxC(0, 0.68, -1.79, 2.0, 0.76, 1.22, 'car', 0xffffff, 0, 0, 0, 0.12);                  // bonnet / engine bay
  b.boxC(0, 0.68, 2.15, 2.0, 0.76, 0.5, 'car', 0xffffff, 0, 0, 0, 0.12);                    // tailgate
  for (const sx of [-1, 1]) b.boxC(sx * 0.96, 0.68, 0.36, 0.08, 0.76, 3.1, 'car', 0xffffff, 0, 0, 0, 0.03); // door skins
  b.boxC(0, 0.31, 0.36, 1.92, 0.04, 3.1, 'dark', 0x202224);                                 // underbody
  b.boxC(0, 0.33, 0.35, 1.8, 0.06, 2.9, 'dark', 0x202224);                                  // cabin floor
  b.boxC(0, 1.79, 0.425, 1.9, 0.1, 2.75, 'car', 0xffffff, 0, 0, 0, 0.05);
  for (const sx of [-1, 1]) for (const z of [-0.95, 0.35, 1.75]) b.boxC(sx * 0.95, 1.41, z, 0.08, 0.7, 0.12, 'car', 0xffffff, z < 0 ? 0.42 : 0);
  b.boxC(0, 1.41, 1.85, 1.9, 0.7, 0.06, 'car', 0xffffff);
  for (const [x, z] of [[-0.95, -1.55], [0.95, -1.55], [-0.95, 1.55], [0.95, 1.55]]) b.cyl(x, 0.42, z, 0.42, 0.42, 0.32, 'dark', 0x151515, 0, 0, Math.PI / 2, 16);
  for (const sx of [-1, 1]) { b.boxC(sx * 0.7, 0.95, -2.41, 0.42, 0.14, 0.04, 'head', 0); b.boxC(sx * 0.75, 0.95, 2.41, 0.32, 0.14, 0.04, 'tail', 0); }
  interiorSUV(b);
  b.build({ ...M, ...IM(), car: new THREE.MeshStandardMaterial({ color: 0x46515a, roughness: 0.48, metalness: 0.22, envMapIntensity: 0.8 }), head: new THREE.MeshStandardMaterial({ color: 0, emissive: 0xfff2d8, emissiveIntensity: 7 }), tail: new THREE.MeshStandardMaterial({ color: 0, emissive: 0xff2a1a, emissiveIntensity: 5 }) }, g);
  const glass = new THREE.MeshStandardMaterial({ color: 0x182028, roughness: 0.05, metalness: 0.7, transparent: true, opacity: 0.32, depthWrite: false });
  const ws = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.75), glass); ws.position.set(0, 1.42, -1.0); ws.rotation.x = 0.4; g.add(ws);
  for (const sx of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 0.68), glass); w.position.set(sx * 0.97, 1.41, 0.4); w.rotation.y = sx * Math.PI / 2; g.add(w); }
  const fill = new THREE.PointLight(0xc6d6eb, 10, 11, 2); fill.position.set(-3.2, 3.2, 0.8); g.add(fill); // sky bounce on the shaded doors and faces
  G.scene.add(g); C.objs.push(g);
  return g;
}

// ---------- post-credits: Nikolai's searchlight over the radar station ----------
function buildHeli() {
  const g = new THREE.Group(), b = new Builder(), K = 0x1b1e20;
  b.boxC(0, 0, 0, 2.4, 2.3, 7.5, 'dark', K, 0, 0, 0, 0.6);                 // cabin
  b.boxC(0, -0.3, -4.3, 1.9, 1.4, 1.8, 'dark', K, 0.25, 0, 0, 0.5);         // nose
  b.boxC(0, 1.45, -0.6, 1.4, 0.7, 3.2, 'dark', K, 0, 0, 0, 0.2);            // engine housing
  b.cyl(0, 0.55, 7.6, 0.55, 0.25, 8.5, 'dark', K, Math.PI / 2, 0, 0, 10);  // tail boom
  b.boxC(0, 1.4, 11.6, 0.2, 2.2, 1.3, 'dark', K, -0.3, 0, 0, 0.05);         // fin
  b.cyl(0, 2.0, -0.6, 0.18, 0.18, 0.7, 'dark', K);                          // mast
  for (const sx of [-1, 1]) b.boxC(sx * 1.6, -0.6, 0.5, 0.9, 0.5, 2.4, 'dark', K, 0, 0, 0, 0.2); // fuel tanks
  for (const sx of [-1, 1]) b.boxC(sx * 1.0, -1.45, -1.4, 0.1, 0.6, 0.1, 'dark', K);
  b.build(M, g);
  const blade = new THREE.MeshStandardMaterial({ color: 0x111314, roughness: 0.7, transparent: true, opacity: 0.55, depthWrite: false });
  const rotor = new THREE.Group(); rotor.position.set(0, 2.4, -0.6); g.add(rotor);
  for (let k = 0; k < 5; k++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.05, 10.5).translate(0, 0, 5.25), blade); m.rotation.y = k * Math.PI * 0.4; rotor.add(m); }
  const tail = new THREE.Group(); tail.position.set(0.25, 1.4, 11.9); g.add(tail);
  for (let k = 0; k < 3; k++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.7, 0.18), blade); m.rotation.x = k * Math.PI / 3; tail.add(m); }
  const lamp = (c, x, y, z, r = 0.11) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(6) })); m.position.set(x, y, z); g.add(m); return m; };
  lamp(0xff2010, -1.25, 0.2, -2.5); lamp(0x20ff40, 1.25, 0.2, -2.5);       // steady port/starboard
  const beacon = lamp(0xff1a0a, 0, 1.95, 2.2, 0.16), tailW = lamp(0xffffff, 0, 1.2, 12.3, 0.09);
  const bl = new THREE.PointLight(0xff2010, 0, 14, 1.6); bl.position.set(0, 2.3, 2.2); g.add(bl);
  // searchlight under the nose: a real spotlight plus a soft additive cone so the beam reads through the snow
  const spot = new THREE.SpotLight(0xe8f0ff, 900, 0, 0.13, 0.45, 1.2); spot.position.set(0, -1.1, -4.6); g.add(spot); G.scene.add(spot.target);
  const cg = new THREE.ConeGeometry(Math.tan(0.13), 1, 28, 1, true).translate(0, -0.5, 0).rotateX(-Math.PI / 2);
  const cone = new THREE.Mesh(cg, new THREE.ShaderMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `varying vec3 vN; varying vec3 vV; varying float vZ;
      void main(){vec4 p=modelViewMatrix*vec4(position,1.0);vN=normalize(normalMatrix*normal);vV=-p.xyz;vZ=position.z;gl_Position=projectionMatrix*p;}`,
    fragmentShader: `varying vec3 vN; varying vec3 vV; varying float vZ;
      void main(){float edge=pow(abs(dot(normalize(vN),normalize(vV))),.75);
        float fade=smoothstep(.015,.13,vZ)*(1.0-smoothstep(.55,1.0,vZ));
        gl_FragColor=vec4(.58,.7,.86,.085*edge*fade);}` }));
  G.scene.add(cone);
  G.scene.add(g); C.objs.push(g, cone, spot.target);
  return { g, rotor, tail, beacon, tailW, bl, spot, cone };
}

// ---------- credits ----------
const CREDITS = `
<h2>弃于寒冬</h2>
<p style="letter-spacing:.5em">OUT IN THE COLD</p>
<p><em>一部《使命召唤：现代战争 3》非官方同人战役</em></p>
<h3>主演</h3>
<p>睡魔 <em>Metal 0-1</em></p><p>特拉克 <em>Metal 0-2</em></p><p>格林奇 <em>Metal 0-3</em></p>
<p>约翰·普莱斯 上尉</p><p>尤里</p><p>俄军高级将领</p><p>尼科莱</p>
<h3>出品 · 剧本 · 关卡构思</h3><p>Anima720</p>
<h3>程序 · 模型 · 特效 · 音效</h3><p>Claude <em>Anthropic</em></p>
<h3>战役配乐</h3><p>《Beneath the White Sky》 <em>Gemini 生成</em></p>
<h3>片尾曲</h3><p>Hans Zimmer &amp; Lorne Balfe — Opening Credits <em>《使命召唤：现代战争 2》原声</em></p>
<h3>技术参考</h3><p>three.js</p><p>wquguru / fable52-fps-repro <em>MIT</em></p>
<h3>特别感谢</h3><p>Infinity Ward · Sledgehammer Games · Raven Software</p><p>以及所有在 2011 年冬天打通「Down the Rabbit Hole」的玩家</p>
<p class="fin">本作为粉丝自制、非商业、非官方作品。<br>《使命召唤》及相关角色版权归 Activision 所有。</p>
<p class="fin" style="font-size:18px;color:var(--bone)">Metal 0-1，完毕。</p>`;

// ---------- line helper (subtitles + optional VO) ----------
const LN = {
  E_PRICE_01: ['PRICE', "This one's for Metal.", '这一枪，替 Metal 打。'],
  E_NIKO_01: ['NIKOLAI', 'Price, I am over the station. Three bodies…', '普莱斯，我到雷达站上空了。三具遗体……', true],
  E_NIKO_02: ['NIKOLAI', '…No. Wait. I have a signal. Faint.', '……不，等等。发现微弱信号。', true],
};
function line(id) {
  const L = LN[id]; const vo = playVO(id, !!L[3]);
  HUD.say(L[0], L[2], !!L[3]);
  C.lineEnd = C.t + (vo || Math.max(2.2, 0.8 + L[1].split(/\s+/).length * 0.38));
}

// ---------- timeline ----------
const NIGHT = 45, BLACK = 57, ROLL = 57.8, ROLL_LEN = 130, CAR0 = 14, CAR1 = 40;
const SHOTS = [
  { t: 0, fn: () => { HUD.bigCard('三个月后', '', 3.6); } },
  { t: 4.0, fn: () => { setDubai(); HUD.fade(0, 2.5); } },
  { t: 6.5, fn: () => HUD.bigCard('迪拜', '阿拉伯联合酋长国', 5) },
  { t: 15.5, fn: () => HUD.hideBig() },
  { t: 28.5, fn: () => line('E_PRICE_01') },
  { t: 35, fn: () => HUD.bigCard('绿洲酒店', '马卡洛夫最后的落脚点', 5) },
  { t: 42.8, fn: () => HUD.fade(1, 1.4) },
  // the same night, far north: Nikolai's searchlight over the radar station (track 0:45-0:56)
  { t: NIGHT, fn: () => { HUD.hideBig(); setNight(); HUD.fade(0, 1.6); } },
  { t: NIGHT + 1.2, fn: () => line('E_NIKO_01') },
  { t: NIGHT + 6.6, fn: () => line('E_NIKO_02') },
  // track 0:57: hard cut to black the moment he has said it, straight into the credits
  { t: BLACK, fn: () => { HUD.fade(1, 0.01, '#000'); HUD.say(null); C.lineEnd = 0; if (C.heliSnd) { C.heliSnd.stop(); C.heliSnd = null; } if (A.windLoop) A.windLoop.setVol(0); clearNight(); } },
  { t: ROLL, fn: () => { HUD.hideBig(); HUD.credits.classList.add('on'); C.rollT0 = C.t; } },
  { t: ROLL + ROLL_LEN + 0.5, fn: () => { HUD.credits.classList.remove('on'); } },
  { t: ROLL + ROLL_LEN + 1.5, fn: () => HUD.bigCard('完', '感谢游玩', 0) },
  { t: 197.5, fn: () => finish() },
];

function setDubai() {
  clearHumans();
  if (S.root) S.root.visible = false;
  setLook({ fog: 0xc58a5a, top: 0x3c3f63, bot: 0xd9905a, density: 0.0011, sunDir: new THREE.Vector3(0.15, 0.08, -1), sun: [0xffb06a, 2.1], hemi: [0xffd2a8, 0x5a4a40, 1.0], exp: 0.98, env: 0.7, snow: false });
  buildDubai();
  // Price and Yuri on the rooftop
  C.car = buildSUV();
  const pr = new Human('us', { head: 'head_price', name: 'PRICE' }); pr.noWeapon = true; pr.grips = { R: new THREE.Vector3(), L: new THREE.Vector3() };
  const yu = new Human('us', { head: 'head_yuri', name: 'YURI' }); yu.aimTarget = 0; yu.noWeapon = true;
  pr.sit = { seat: new THREE.Vector3() }; yu.sit = { seat: new THREE.Vector3() };
  C.humans = [pr, yu];
  if (A.windLoop) A.windLoop.setVol(0.05);
}
function setNight() {
  for (const o of C.objs) G.scene.remove(o); C.objs.length = 0; clearHumans(); C.car = null; C.humans = null; C.traffic = null;
  if (!S.built) buildStation();
  S.root.visible = true;
  setLook({ fog: 0x070a0f, top: 0x020305, bot: 0x070a0f, density: 0.03, sunDir: new THREE.Vector3(-0.3, 0.6, 0.4), sun: [0x7d8fb8, 0.08], hemi: [0x3a4658, 0x07090c, 0.22], exp: 1.0, env: 0.12, snow: true });
  W.sky.visible = false; C.heli = buildHeli();
  C.heliSnd = loop('heli', { pos: C.heli.g.position, vol: 0.9, ref: 30, rev: 0.3 });
  if (A.windLoop) A.windLoop.setVol(0.45);
}
function clearNight() {
  for (const o of C.objs) G.scene.remove(o); C.objs.length = 0; C.heli = null; W.sky.visible = true;
  if (S.root) S.root.visible = false;
}
function finish() {
  G.state = 'end';
  stopAllLoops();
  if (document.pointerLockElement) document.exitPointerLock();
  HUD.hideBig(); HUD.say(null);
  if (G.onEpilogueDone) G.onEpilogueDone();
}

export function playEpilogue() {
  saveLook();
  C.t = 0; C.on = true; C.shot = 0; C.lineEnd = 0; C.rollT0 = null; C.car = null; C.humans = null; C.heli = null; C.heliSnd = null;
  G.state = 'cine';
  HUD.show(false); HUD.root.classList.add('letterbox');
  HUD.objective(null); HUD.setPrompt(null); HUD.setUpload(null); HUD.say(null);
  HUD.credits.querySelector('.roll').innerHTML = CREDITS;
  WP.hidden = true;
  muffle(20000, 0.5);
  musicMode('credits'); C.m0 = A.ctx ? A.ctx.currentTime + 0.03 : null; C.skipped = false;
}
G.playEpilogue = playEpilogue;
if (typeof window !== 'undefined') window.__cine = C; // tests: window.__cineFree = true makes __sim drive the timeline

export function updateCine(rdt) {
  if (!C.on) return;
  const synced = !window.__cineFree && !C.skipped && C.m0 != null && A.ctx && A.ctx.state === 'running' && A.cues && A.cues.END_CREDITS;
  C.t = synced ? Math.max(C.t, A.ctx.currentTime - C.m0) : C.t + rdt;
  if (hit('Space') && C.t > ROLL + 2 && C.t < ROLL + ROLL_LEN) { // skip the roll -> the end card
    C.skipped = true; C.t = ROLL + ROLL_LEN + 0.4; C.shot = SHOTS.findIndex((s) => s.t >= C.t);
  }
  while (C.shot < SHOTS.length && C.t >= SHOTS[C.shot].t) SHOTS[C.shot++].fn();
  if (C.lineEnd && C.t > C.lineEnd) { HUD.say(null); C.lineEnd = 0; }
  const cam = G.camera, t = C.t;
  cam.fov = 50; cam.updateProjectionMatrix();
  const carZ = lerp(240, -150, clamp((t - CAR0) / (CAR1 - CAR0), 0, 1));
  if (C.car) {
    C.car.position.set(56.5, 0.35, carZ); C.car.rotation.y = 0;
    const [pr, yu] = C.humans;
    pr.sit.seat.set(56.05, 1.18, carZ + 0.45); pr.pos.set(56.05, 0.45, carZ + 0.45); pr.yaw = 0;
    yu.sit.seat.set(56.95, 1.18, carZ + 0.45); yu.pos.set(56.95, 0.45, carZ + 0.45); yu.yaw = 0.1;
    pr.grips.R.set(56.2, 1.61, carZ - 0.155); pr.grips.L.set(55.9, 1.61, carZ - 0.155);
    yu.aim.set(0.3, 0, -1);
  }
  if (window.__lockCam) { if (C.humans) for (const h of C.humans) h.vel.set(0, 0, 0); return; }
  if (t < 16) { // wide over the water toward the skyline
    const u = smooth((t - 4) / 12);
    cam.position.set(lerp(-90, -10, u), lerp(22, 34, u), lerp(320, 170, u));
    cam.lookAt(_l.set(110, lerp(120, 150, u), -420));
  } else if (t < 26) { // tracking shot alongside the SUV on the coastal highway
    const u = (t - 16) / 10;
    cam.position.set(56.5 - lerp(7, 4.5, u), lerp(1.6, 2.4, u), carZ + lerp(5, -1, u));
    cam.lookAt(_l.set(56.5, 1.25, carZ - 0.4));
  } else if (t < 34) { // from the back seat: the hotel through the windscreen
    cam.position.set(56.5, 1.6, carZ + 0.95);
    cam.lookAt(_l.set(100, 20, -420));
    cam.fov = 58; cam.updateProjectionMatrix();
  } else if (t < NIGHT) { // push toward the hotel crown
    const u = smooth((t - 34) / 10);
    cam.position.set(lerp(30, 70, u), lerp(130, 215, u), lerp(-120, -290, u));
    cam.lookAt(_l.set(110, 250, -420));
  } else if (t >= NIGHT && C.heli) { // blizzard night: Nikolai's searchlight sweeps the roof and the dish
    const H = C.heli, u = t - NIGHT;
    H.g.position.set(lerp(30, 18, smooth(u / 15)) + Math.sin(u * 0.7) * 0.6, 26 + Math.sin(u * 1.1) * 0.5, lerp(-34, -24, smooth(u / 15)));
    H.g.rotation.set(0.08, 2.3 - u * 0.012, Math.sin(u * 0.9) * 0.03);
    H.rotor.rotation.y += rdt * 24; H.tail.rotation.x += rdt * 60;
    const on = (u % 1.1) < 0.12; H.beacon.visible = on; H.bl.intensity = on ? 40 : 0; H.tailW.visible = (u % 1.6) < 0.1;
    if (C.heliSnd) C.heliSnd.setPos(H.g.position);
    // sweep: across the roof from the stairs, over the dish, then it stops on a spot beside the dish
    const k = smooth(clamp((u - 1) / 9, 0, 1));
    _v.set(lerp(9, -2.2, k) + Math.sin(u * 1.7) * lerp(1.6, 0.2, k), 4.4, lerp(-4, 1.6, k) + Math.cos(u * 1.3) * lerp(2.2, 0.3, k));
    if (u > 4.5 && u < 7.5) _v.lerp(_l.set(-3.5, 5.6, -0.5), Math.sin((u - 4.5) / 3 * Math.PI)); // lingers on the dish
    H.g.updateMatrixWorld(true);
    H.spot.target.position.copy(_v); H.spot.target.updateMatrixWorld();
    H.spot.getWorldPosition(H.cone.position); H.cone.lookAt(_v); H.cone.scale.setScalar(H.cone.position.distanceTo(_v) * 1.05);
    if (u < 8.5) { // wide from the snowfield south-west of the station
      cam.position.set(lerp(-36, -32, u / 8.5), 11, lerp(40, 36, u / 8.5));
      cam.lookAt(_l.set(lerp(4, 2, u / 8.5), 9, -6)); cam.fov = 46;
    } else { // closer, slow push toward the roof and the dish under the beam
      const w = (u - 8.5) / 6.5;
      cam.position.set(lerp(-13, -11, w), lerp(9.5, 9, w), lerp(12, 10, w));
      cam.lookAt(_l.set(-2.6, 5.0, 0.2)); cam.fov = 42;
    }
    cam.updateProjectionMatrix();
  }
  if (C.rollT0 !== null && HUD.credits.classList.contains('on')) {
    const roll = HUD.credits.querySelector('.roll');
    const total = roll.offsetHeight + innerHeight;
    const k = clamp((C.t - C.rollT0) / ROLL_LEN, 0, 1);
    roll.style.transform = `translateY(${-k * total}px)`;
  }
  if (C.humans) for (const h of C.humans) h.vel.set(0, 0, 0);
  if (C.traffic && C.car) for (const c of C.traffic) {
    const z = c.out ? c.z0 + c.v * Math.max(0, t - 4) : carZ - c.gap - c.drift * Math.max(0, t - CAR0);
    c.g.visible = z > -405 && z < 345; c.g.position.set(c.x, 0.35, z);
  }
}
