import { seated } from './motor-kit.js';
import { makeSky, GULF_SUN } from './cinematic-sky.js';
import { skyline, OASIS } from './gulf-skyline.js';
import { causeway } from './gulf-road.js';
import { trimWagon, paintwork } from './gulf-wagon.js';
import { buildRescueHeli } from './rotorcraft.js';
import { rescueSet,searchPass,signalTimes } from './retrieval.js';
// Epilogue: "three months later · Dubai" code-driven cutscene, credits roll, post-credits scene.
import { G, THREE, clamp, lerp, smooth } from './core.js';
import { Builder } from './geom.js';
import { M, TX } from './mats.js';
import { W } from './world.js';
import { Human, clearHumans, updateHumans } from './humans.js';
import { warmScene } from './preflight.js';
import { renderPost } from './post.js';
import { HUD } from './hud.js';
import { prepareReel, startReel, updateReel, endReel } from './reel.js';
import { play, epilogueTime, seekEpilogue, musicMode, playVO, A, loop, stopAllLoops, muffle } from './audio.js';
import { S, ground5, buildStation, setPower, setUplink, stationInterior } from './station.js';
import { setIndoor, indoorScene, IN } from './indoor.js';
import { input, hit } from './input.js';
import { WP } from './weapon.js';

const C = { t: 0, on: false, shot: -1, objs: [], lines: [], saved: null };
const _v = new THREE.Vector3(), _l = new THREE.Vector3();

function saveLook() {
  const u = W.sky.material.uniforms;
  C.saved = {
    rooms:IN.boxes,windows:IN.wins,cover:IN.u.uSnowCov.value,
    power:S.powered,uplink:S.uplink?.state??'off',sent:S.uplink?.pct??0,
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
  setIndoor(s.rooms,s.windows);IN.u.uSnowCov.value=s.cover;
  if(C.replay&&S.built){setUplink(s.uplink,s.sent);setPower(s.power);}
  setLook({ fog: s.fog, bot: s.bot, top: s.top, density: s.fogT, sunDir: s.sunDir, sun: [s.sunC, s.sunI], hemi: [s.hemiS, s.hemiG, s.hemiI], exp: s.exp, env: s.env, snow: true });
  for (const o of C.objs) G.scene.remove(o);
  C.objs.length = 0;
  if (C.heliSnd) { C.heliSnd.stop(); C.heliSnd = null; } C.heli = null; W.sky.visible = true;
  HUD.root.classList.remove('letterbox'); endReel();
  if(C.replay){
    G.groundFn=null;
    if(S.root)S.root.visible=false;
    if(W.root)W.root.visible=true;
    clearHumans();C.humans=C.car=C.traffic=null;
  }
  C.on = false;
}
G.cineRestore = restoreLook;

// ---------- Dubai ----------
let bay;
function buildDubai(){
  if(!bay){
    const root=new THREE.Group(),sky=makeSky(),road=new THREE.Group();
    const waterfront=skyline(root),traffic=causeway(road),car=buildSUV(),drive=trimWagon(car);
    root.add(sky,road,car);
    bay={root,car,move(t,z){
      sky.userData.time.value=t;waterfront(t);
      road.visible=car.visible=t<34;
      if(road.visible){traffic(t,z);drive(t,z);}
    }};
  }
  G.scene.add(bay.root);C.objs.push(bay.root);C.car=bay.car;
  W.sky.visible=false;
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
  for (const [x, w] of [[-0.58, 0.07], [-0.45, 0.09], [-0.3, 0.07]]) b.boxC(x, 0.5, -0.535, w, 0.11, 0.025, 'chrome', 0xffffff, -0.5, 0, 0, 0.01);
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
    const x = sx * 0.45, z = 0.332;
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
  b.boxC(0,.963,-1.79,2,.194,1.22,'car',0xffffff,0,0,0,.052);
  b.boxC(0,.68,-2.237,1.991,.751,.326,'car',0xffffff,0,0,0,.056);
  b.boxC(0,.681,2.222,1.99,.756,.358,'car',0xffffff,0,0,0,.046);
  b.boxC(0,.689,-1.673,1.441,.66,.977,'dark',0x272628);
  b.boxC(0,.671,1.799,1.441,.66,.876,'dark',0x272628);
  for(const sx of [-1,1]){
    b.boxC(sx*.961,.977,.4,.079,.166,3.303,'car',0xffffff,0,0,0,.022);
    b.boxC(sx*.85,.95,1.972,.272,.218,.584,'car',0xffffff);
  }
  b.boxC(0,.33,0,1.902,.066,2.147,'dark',0x202224);
  b.boxC(0, 1.79, 0.425, 1.9, 0.1, 2.75, 'car', 0xffffff, 0, 0, 0, 0.05);
  for (const sx of [-1, 1]) for (const z of [-0.95, 0.35, 1.75]) b.boxC(sx * 0.95, 1.41, z, 0.08, 0.7, 0.12, 'car', 0xffffff, z < 0 ? 0.42 : 0);
  interiorSUV(b);
  b.build({ ...M, ...IM(), car: paintwork() },g);
  const glass = new THREE.MeshStandardMaterial({ color: 0x182028, roughness: 0.05, metalness: 0.7, transparent: true, opacity: 0.235, depthWrite: false, side:THREE.DoubleSide,forceSinglePass:true });
  const ws = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.75), glass); ws.position.set(0, 1.42, -1.0); ws.rotation.x = 0.4; g.add(ws);
  for (const sx of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 0.68), glass); w.position.set(sx * 0.97, 1.41, 0.4); w.rotation.y = sx * Math.PI / 2; g.add(w); }
  const fill = new THREE.PointLight(0xc6d6eb, 10, 11, 2); fill.position.set(-3.2, 3.2, 0.8); g.add(fill); // sky bounce on the shaded doors and faces
  return g;
}

// ---------- post-credits: Nikolai's searchlight over the radar station ----------
function buildHeli() {
  const H=buildRescueHeli();
  G.scene.add(H.g,H.cone,H.spot.target);
  C.objs.push(H.g,H.cone,H.spot.target);
  return H;
}

// ---------- line helper (subtitles + optional VO) ----------
import { LINES as LN } from './speech-script.js';
function line(id) {
  const L = LN[id]; const vo = playVO(id, !!L[3], id.startsWith('E_NIKO_')?C.heli:C.humans?.[0]);
  G.onLine?.(id);
  HUD.say(L[0], L[2], !!L[3]);
  C.lineEnd = C.t + (vo || Math.max(2.2, 0.8 + L[1].split(/\s+/).length * 0.38));
}

// ---------- timeline ----------
const NIGHT = 45, BLACK = 57, ROLL = 57.8, ROLL_LEN = 130, CAR0 = 14, CAR1 = 40;
const SHOTS = [
  { t: 0, fn: () => { HUD.hideBig(); HUD.fade(1,0); } },
  { t: 6, fn: () => { setDubai(); HUD.fade(0,2.1); } },
  { t: 10.65, fn: () => HUD.bigCard('迪拜','阿拉伯联合酋长国',4.7) },
  { t: 15.5, fn: () => HUD.hideBig() },
  { t: 28.5, fn: () => line('E_PRICE_01') },
  { t: 35, fn: () => HUD.bigCard('绿洲酒店', '马卡洛夫最后的落脚点', 5) },
  { t: 42.8, fn: () => HUD.fade(1, 1.4) },
  // the same night, far north: Nikolai's searchlight over the radar station (track 0:45-0:56)
  { t: NIGHT, fn: () => { HUD.hideBig(); setNight(); HUD.fade(0, 1.6); } },
  { t: NIGHT + 1.2, fn: () => line('E_NIKO_01') },
  // The same rising three notes heard when the terminal accepted the send.
  ...signalTimes.map((at,i)=>({t:NIGHT+at,fn:()=>{
    if(C.t-NIGHT-at<.18) play('ui',{vol:.195,rev:.032,rate:1+i*.25});
  }})),
  { t: NIGHT + 6.6, fn: () => line('E_NIKO_02') },
  { t:NIGHT+8.69,fn:()=>{if(C.heli)play('clack',{pos:C.heli.g.position,ref:5,vol:.66,rate:.83});} },
  // track 0:57: hard cut to black the moment he has said it, straight into the credits
  { t: BLACK, fn: () => { HUD.fade(1, 0.01, '#000'); HUD.say(null); C.lineEnd = 0; if (C.heliSnd) { C.heliSnd.stop(); C.heliSnd = null; } if (A.windLoop) A.windLoop.setVol(0); clearNight(); } },
  { t: ROLL, fn: () => { HUD.hideBig(); C.rollT0=ROLL; } },
  { t: ROLL + ROLL_LEN + 0.5, fn: () => { HUD.credits.classList.remove('on'); } },
  { t: ROLL + ROLL_LEN + 1.5, fn: () => HUD.bigCard('完', '感谢游玩', 0) },
  { t: 197.5, fn: () => finish() },
];

function setDubai() {
  setIndoor([]);IN.u.uSnowCov.value=0;
  clearHumans();
  if (S.root) S.root.visible = false;
  setLook({fog:0xdf9464,density:.00158,sunDir:GULF_SUN,
    sun:[0xffb468,3.18],hemi:[0xf8cfb3,0x835944,1.18],exp:1.02,env:.67,snow:false});
  buildDubai();
  const pr = new Human('us', { head: 'head_price', name: 'PRICE' }); pr.noWeapon = true;
  const yu = new Human('us', { head: 'head_yuri', name: 'YURI' }); yu.aimTarget = 0; yu.noWeapon = true;
  pr.sit=seated(true);yu.sit=seated(false);yu.sit.lean=.026;
  C.humans = [pr, yu];
  if (A.windLoop) A.windLoop.setVol(0.05);
}
function setNight() {
  for (const o of C.objs) G.scene.remove(o); C.objs.length = 0; clearHumans(); C.car = null; C.humans = null; C.traffic = null;
  if (!S.built) buildStation();
  stationInterior();setUplink('done',100);setPower(true);
  S.root.visible = true;
  setLook({fog:0x344f67,top:0x060f1a,bot:0x3b5368,density:.0108,
    sunDir:new THREE.Vector3(.686,.392,-.708),sun:[0xc3e0ff,1.26],
    hemi:[0xb8d7fa,0x6283a3,.917],exp:1.05,env:.28,snow:true});
  const {root}=rescueSet();
  G.scene.add(root);C.objs.push(root);
  W.sky.visible=false;C.heli=buildHeli();
  if(A.on)C.heliSnd = loop('heli', { pos: C.heli.g.position, vol: .76, ref: 30, rev: .137 });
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
  HUD.hideBig(); HUD.say(null);endReel();C.on=false;
  if(C.replay){G.showTitle();return;}
  if (G.onEpilogueDone) G.onEpilogueDone();
}

// Pose representative cameras behind the opaque boot cover. No timeline,
// sound, checkpoint or simulated input is started by these draws.
export async function prepareEpilogue(progress) {
  const cam=G.camera, pos=cam.position.clone(), rot=cam.quaternion.clone(), fov=cam.fov;
  const visible=W.root.visible;
  saveLook();
  C.replay=true;
  W.root.visible=false;
  async function paint(times, start, label) {
    function pose(t){
      poseShot(t);
      if(C.humans)updateHumans(0);
    }
    pose(times[0]);
    await progress(label+' · 光照',start);
    await warmScene(async ()=>{
      for(const [i,t] of times.entries()){
        await progress(label+' · 镜头 '+(i+1)+' / '+times.length,start+14+i*3);
        if(i)pose(t);
        renderPost(0,0,0);
      }
    });
  }
  try {
    await progress('正在准备过场画面',32);
    await prepareReel();
    await progress('正在装配雷达站',35);
    // Entering the final checkpoint permanently patches shared materials for
    // indoor light and snow. Compile those same variants in both films.
    buildStation();
    indoorScene();
    await progress('正在装配城市远景与车辆',38);
    setDubai();
    await paint([10,18,23,27,29,36],40,'城市过场');
    await progress('正在装配雪原与直升机',70);
    setNight();
    await paint([45.4,49,51,53.5,56],72,'雪原过场');
  } finally {
    restoreLook();
    C.replay=false;
    W.root.visible=visible;
    cam.position.copy(pos);cam.quaternion.copy(rot);cam.fov=fov;
    cam.updateProjectionMatrix();cam.updateMatrixWorld();
    G.renderer.clear();
  }
}

export function playEpilogue(replay='') {
  A.stopVoice?.();
  for(const id of ['E_PRICE_01','E_NIKO_01','E_NIKO_02'])A.preloadVoice?.(id);
  saveLook();C.replay=!!replay;
  if(document.pointerLockElement)document.exitPointerLock();
  if(replay){
    G.lvl=9;G.groundFn=ground5;G.v=G.s=0;
    if(W.root)W.root.visible=false;
  }
  C.t = 0; C.on = true; C.shot = 0; C.lineEnd = 0; C.rollT0 = null; C.car = null; C.humans = null; C.heli = null; C.heliSnd = null;
  G.state = 'cine';
  HUD.show(false); HUD.root.classList.add('letterbox');
  HUD.objective(null); HUD.setPrompt(null); HUD.setUpload(null); HUD.say(null);
  startReel();
  WP.hidden = true;
  muffle(20000, 0.5);
  musicMode('credits');
  C.stallAt=null;
  if(replay==='flight')jumpTo(39.94);
  else if(replay==='credits')jumpTo(ROLL);
}
function jumpTo(target){
  A.stopVoice?.();
  C.t=target;C.stallAt=null;C.lineEnd=0;
  HUD.hideBig();HUD.say(null);HUD.fade(1,0);
  C.shot=SHOTS.findIndex(s=>s.t>=target);
  if(target>=ROLL){
    if(C.heliSnd){C.heliSnd.stop();C.heliSnd=null;}
    if(A.windLoop)A.windLoop.setVol(0);
    clearNight();clearHumans();C.car=C.humans=C.traffic=null;
  }
  seekEpilogue(target);
}
G.playEpilogue = playEpilogue;
if (typeof window !== 'undefined') window.__cine = C; // tests: window.__cineFree = true makes __sim drive the timeline

// The audio device keeps running when a GPU or browser stalls. Keep the
// visible playhead within one frame and seek the score just once, on recovery.
// The limit also keeps the three short signal notes inside their 180 ms window.
const MAX_GAP=.16;
function advanceFilm(rdt){
  const score=window.__cineFree ? null : epilogueTime();
  if(score==null){C.t+=rdt;return;}
  if(C.stallAt==null && score-C.t<=MAX_GAP){
    C.t=Math.max(C.t,score);
    return;
  }
  C.t+=rdt;
  if(C.stallAt!=null && score-C.stallAt<=MAX_GAP){
    seekEpilogue(C.t);
    C.stallAt=null;
  }else C.stallAt=score;
}

export function updateCine(rdt) {
  if (!C.on) return;
  advanceFilm(rdt);
  if(C.replay&&hit('Escape')){G.showTitle();return;}
  if(hit('Space')&&C.t>.4){
    if(C.t<39.9)jumpTo(39.94);
    else if(C.t<ROLL)jumpTo(ROLL);
    else if(C.t<ROLL+ROLL_LEN)jumpTo(ROLL+ROLL_LEN+.4);
    else{finish();return;}
  }
  while (C.shot < SHOTS.length && C.t >= SHOTS[C.shot].t) SHOTS[C.shot++].fn();
  if(!C.on||G.state!=='cine')return;
  updateReel(C.t,ROLL,ROLL_LEN,C.replay);
  // The black leader, standalone flight intro and tail have no visible
  // world. Don't link another lighting variant behind the blackout.
  if(!C.car&&!C.heli)G.stillFrame=true;
  if (C.lineEnd && C.t > C.lineEnd) { HUD.say(null); C.lineEnd = 0; }
  poseShot(C.t);
}

function poseShot(t){
  const cam = G.camera;
  cam.fov = 50; cam.updateProjectionMatrix();
  const carZ = lerp(240, -150, clamp((t - CAR0) / (CAR1 - CAR0), 0, 1));
  if (C.car) {
    bay.move(t,carZ);
    C.car.position.set(56.5, 0.35, carZ); C.car.rotation.y = 0;
    const [pr, yu] = C.humans;
    for(const human of C.humans){
      const x=human===pr?56.05:56.95;
      const seat=human.sit;
      seat.seat.set(x,1.086,carZ+.218);
      human.pos.set(x,.413,carZ+.218);human.yaw=0;
      seat.footL.set(x-.141,.866,carZ-.275);
      seat.footR.set(x+.114,.855,carZ-.327);
    }
    pr.sit.barR.set(56.217,1.591,carZ-.14);pr.sit.barL.set(55.883,1.591,carZ-.14);
    pr.aim.set(.084+.235*Math.sin(t*.69),-.11,-1).normalize();
    yu.aim.set(0.3, 0, -1);
  }
  if (window.__lockCam) { if (C.humans) for (const h of C.humans) h.vel.set(0, 0, 0); return; }
  if (t < 16) {
    const u=smooth((t-9.3)/8);
    cam.position.set(lerp(-101,-48,u),lerp(11,24,u),lerp(342,232,u));
    cam.lookAt(_l.set(23,lerp(105,94,u),-419));cam.fov=43;
  } else if (t < 21) {
    const u=(t-16)*.2;
    cam.position.set(lerp(53.49,51.548,u),lerp(1.11,1.642,u),carZ+lerp(7.88,3.86,u));
    cam.lookAt(_l.set(56.45,1.34,carZ-.62));cam.fov=36;
  } else if (t < 26) {
    const u=(t-21)*.2;
    cam.position.set(lerp(53.21,52.22,u),lerp(1.18,1.69,u),carZ-lerp(5.41,2.31,u));
    cam.lookAt(_l.set(56.33,1.291,carZ-.26));cam.fov=38;
  } else if (t >= 28.17 && t < 31.61) {
    const u=(t-28.17)/3.44;
    cam.position.set(56.613-.065*u,1.767+.017*u,carZ-.531);
    cam.lookAt(_l.set(56.09,1.733,carZ+.079));cam.fov=41;
  } else if (t < 34) {
    const u=smooth((t-26)*.125);
    cam.position.set(56.555-.026*u,1.616+.016*u+.003*Math.sin(t*4),carZ+lerp(1.116,.458,u));
    cam.lookAt(_l.set(56.47+.22*u,1.486+.394*u,carZ-1.33));cam.fov=64-u*5;
  } else if (t < NIGHT) {
    const u=smooth((t-33.3)/7.8);
    cam.position.set(lerp(41,120,u),lerp(161,250,u),lerp(-166,-312,u));
    cam.lookAt(_l.set(OASIS.x-5,lerp(199,230,u),OASIS.z));cam.fov=42;
  } else if (t>=NIGHT && C.heli) {
    searchPass(C.heli,t-NIGHT,cam,W);
    _l.copy(C.heli.g.position);
    C.heliSnd?.setPos(C.heli.g.position);
  }
  cam.focus=Math.max(.5,cam.position.distanceTo(_l));
  if (C.humans) for (const h of C.humans) h.vel.set(0, 0, 0);
  cam.updateProjectionMatrix();
}
