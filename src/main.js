import { G, THREE, clamp, rr } from './core.js';
import { mixScene } from './fieldmix.js';
import { read, save, CHECKPOINT } from './preferences.js';
import { input, initInput, requestLock, endFrame, clearInput } from './input.js';
import { makeTextures } from './geom.js';
import { gorge } from './physics.js';
import { initWorld, updateWorld, QUALITY, onResize, W, createRenderer, bakeEnv } from './world.js';
import { makePBR, M } from "./mats.js";
import { PP, initPost, applyPost, resizePost, renderPost } from './post.js';
import { FX } from './fx.js';
import { updateNades, NADES } from './grenade.js';
import { buildTrain, buildDShK, updateTrain, T } from './train.js';
import { initHumans, updateHumans } from './humans.js';
import { initFX, updateFX } from './fx.js';
import { initAudio, resumeAudio, suspendAudio, stopAllLoops, updateListener, loop, A, play, musicMode, loadVO, loadAllVO, loadMusic, loadSFX } from './audio.js';
import { updateSignal } from './signals.js';
import { initWeapon, renderViewmodel, WP, WDEF } from './weapon.js';
import { P, updatePlayer } from './player.js';
import { updateAI } from './ai.js';
import { updateVehicles } from './vehicles.js';
import { initHUD, updateHUD, HUD } from './hud.js';
import { startCheckpoint, updateDirector, D, LINES } from './director.js';
import './part5.js';
import { updatePickups, clearPickups } from './pickups.js';
import { updateCine } from './cine.js';
import './cave.js';
import { updateCrowd } from './crowd.js';
import { showTitle, settings, bindSettings, applyPrefs, closePanel, updateTitle } from './lobby.js';

const params = Object.fromEntries(new URLSearchParams(location.search));
G.params = params;
let canvas, Q;

async function boot() {
  canvas = document.getElementById('view');
  const qName = params.q || read('q') || 'medium';
  Q = Object.hasOwn(QUALITY, qName) ? QUALITY[qName] : QUALITY.medium;
  applyPrefs();
  const bootMsg = document.getElementById('boot-msg');
  const renderer = createRenderer(canvas, Q);
  await makePBR(renderer, async (name, k) => { bootMsg.textContent = `正在生成材质 ${Math.round(k * 100)}%`; await new Promise((r) => setTimeout(r, 0)); }, { texMax: Q.name === 'low' ? 512 : 1024 });
  bootMsg.textContent = '正在搭建列车……'; await new Promise((r) => setTimeout(r, 0));
  makeTextures();
  initWorld(canvas, Q);
  initInput(canvas);
  initFX(); initHumans(); initWeapon();
  buildTrain(); buildDShK();
  initHUD();
  addEventListener('resize', () => { onResize(); resizePost(G.renderer); });
  G.onLockChange = (locked) => { if (!locked && G.state === 'play' && !G.paused && !input.lockFailed) pause(true); };
  G.onRetry = (k) => { HUD.hideMenu(); begin(k); };
  G.saveCk = (k) => { if (window.__ready && CHECKPOINT.has(k)) save('ck', k); };
  G.showTitle = goHome;
  if (params.god) P.god = true;
  // test hooks
  window.__THREE = THREE; window.__M = M;
  window.__sim = (sec, step = 1 / 60) => { for (let t = 0; t < sec; t += step) { G.real += step; tick(step, false); } };
  window.__begin = (k) => begin(k);
  window.__P = P; window.__input = input; window.__T = T; window.__gorge = gorge; window.__WP = WP; window.__NADES = NADES;
  window.__loadVO = loadVO;
  G.clearDrops = clearPickups;
  startCheckpoint(0);
  G.state = 'title';
  bootMsg.textContent = '正在烘焙环境光……'; await new Promise((r) => setTimeout(r, 0));
  updateWorld(0);
  bakeEnv(renderer);
  WP.scene.environment = G.scene.environment;
  initPost(renderer, Q, () => (G.state === 'play' && !WP.hidden && !WP.scoped && P.alive ? WP : null));
  PP.noAO.push(FX.add.mesh, FX.alpha.mesh, FX.tracerMesh, FX.decalMesh, W.snow, W.sky);
  HUD.show(false);
  showTitle(Q.name, setQuality, begin);
  document.getElementById('boot').classList.add('done');
  requestAnimationFrame(frame);
  window.__ready = true;
  if (params.autostart) begin(CHECKPOINT.has(+params.ck) ? +params.ck : 0);
}

function setQuality(name) {
  const q = QUALITY[name]; if (!q) return;
  Q = q; save('q', name);
  DYN.s = 1; DYN.cool = 0;
  applyPost(q); applyRes();
  W.snow.geometry.setDrawRange(0, q.snow);
  const shadow = W.sun.shadow;
  if (shadow.mapSize.x !== q.shadowSize) {
    shadow.map?.dispose(); shadow.map = null;
    shadow.mapSize.set(q.shadowSize, q.shadowSize);
  }
  G.setMineShadows?.(q.name);
  if (G.renderer.shadowMap.enabled !== q.shadows) {
    G.renderer.shadowMap.enabled = q.shadows; W.sun.castShadow = q.shadows;
    G.scene.traverse((o) => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { m.needsUpdate = true; }); });
  }
}

function goHome() {
  G.state = 'title'; G.paused = false; input.enabled = false; clearInput();
  if (document.pointerLockElement) document.exitPointerLock();
  if (G.cineRestore) G.cineRestore();
  stopAllLoops(); A.trainLoop = A.windLoop = null; musicMode('off'); suspendAudio();
  HUD.clearScene(); HUD.show(false); HUD.fade(0, 0);
  showTitle(Q.name, setQuality, begin);
}

function pause(on) {
  clearInput();
  if (on) {
    G.paused = true; suspendAudio();
    if (document.pointerLockElement) document.exitPointerLock();
    HUD.showMenu('pause', `<div class="m-card pause-card"><div class="m-eyebrow">${CHECKPOINT.get(D.ck)}</div><div class="m-h">行动暂停</div>
      <div class="m-actions"><button class="btn primary" data-a="resume">继续游戏</button><button class="btn" data-a="restart">重试检查点</button><button class="btn" data-a="home">返回标题</button></div>
      ${settings(Q.name)}</div>`, {
      '[data-a=resume]': () => pause(false),
      '[data-a=restart]': () => begin(D.ck), '[data-a=home]': goHome,
    });
    bindSettings(setQuality);
    HUD.menu.querySelector('[data-a=resume]').focus({ preventScroll: true });
  } else {
    HUD.hideMenu(); G.paused = false; resumeAudio(); requestLock(canvas);
  }
}

function startAmbience() {
  A.trainLoop = loop('track', { vol: 0 });
  A.windLoop = loop('wind', { vol: 0 });
}

function begin(k) {
  if (!CHECKPOINT.has(k)) return;
  clearInput();
  if (G.cineRestore) G.cineRestore();
  if (!A.ctx) { if (initAudio()) { startAmbience(); loadAllVO(window.__VO).then((n) => { window.__voLoaded = n; }); loadMusic(window.__MUSIC).then((n) => { window.__musicLoaded = n; }); loadSFX(window.__SFX).then((n) => { window.__sfxLoaded = n; }); } }
  if (A.on && !A.loops.has(A.trainLoop)) startAmbience();
  resumeAudio();
  requestLock(canvas);
  input.enabled = true;
  HUD.hideMenu();
  startCheckpoint(k);
  if (A.on) play('ui', { vol: 0.5, rev: 0 });
}

addEventListener('keydown', (e) => {
  if (e.code !== 'Escape' || e.repeat) return;
  if (G.state === 'title') closePanel();
  else if (G.state === 'play' && (input.lockFailed || !input.locked || G.paused)) pause(!G.paused);
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && G.state === 'play' && !G.paused) pause(true);
});
document.addEventListener('click', () => {
  if (G.state === 'play' && !G.paused && !input.locked && !input.lockFailed) requestLock(canvas);
});

let clackAcc = 0;
function ambience(dt) {
  if (!A.on) return;
  mixScene(A,dt,P);
  if (G.lvl !== 2) { A.trainLoop.setVol(0); A.windLoop.setVol(G.lvl === 1 ? 0.04 : A.space === 'room' ? .13 : .30); A.windLoop.setRate(G.lvl === 1 ? 0.6 : 0.95); return; }
  const v = G.v;
  const dRear = Math.max(0, P.pos.z - 32, -70 - P.pos.z);
  const near = clamp(1 - dRear / 160, 0, 1);
  A.trainLoop.setVol(clamp(v * .22,0,1) * (.19 + v * .025) * (.16 + .84 * near)); A.trainLoop.setRate(0.7 + v * 0.018);
  A.windLoop.setVol(P.jumped ? 0.35 : 0.12 + v * 0.022); A.windLoop.setRate(0.9 + v * 0.01);
  clackAcc += v * dt;
  if (clackAcc > 12.5) {
    clackAcc = 0;
    if (near > 0.2) play('clack', { pos: new THREE.Vector3(0, 0.6, clamp(P.pos.z + rr(-6, 6), -68, 30)), vol: (0.13 + v * 0.009) * near, ref: 4, rev: 0.1 });
  }
}

function tick(rdt, render) {
  if (G.state === 'play' && !G.paused) {
    const dt = rdt * G.timeScale;
    G.dt = dt; G.t += dt; G.frame++;
    updateDirector(dt, rdt);
    G.s += G.v * dt;
    updateWorld(dt);
    if (G.lvl === 2) updateTrain(dt);
    updatePlayer(dt);
    updateAI(dt);
    updateVehicles(dt);
    updateNades(dt);
    updateCrowd(dt);
    updateHumans(dt);
    updatePickups();
    updateSignal(dt,P,WP,WDEF,!G.watch && !(G.lvl===5 && D.p5?.ph==='finale'));
    updateFX(dt);
    ambience(dt);
  } else if (G.state === 'cine') {
    updateCine(rdt);
    updateWorld(rdt); updateHumans(rdt); updateFX(rdt);
  } else if (G.state === 'title') {
    updateTitle(rdt); endFrame(); return;
  }
  updateHUD(rdt);
  updateListener(G.camera);
  if (render) {
    if (PP.composer) renderPost(rdt, G.state === 'play' ? clamp(1 - P.health / 60, 0, 1) : 0, G.state === 'play' ? clamp((1 - G.timeScale) * 1.3, 0, 1) : 0);
    else {
      const r = G.renderer;
      r.clear(); r.render(G.scene, G.camera);
      if (!WP.hidden && G.state === 'play' && P.alive) renderViewmodel(r);
    }
    warmShaders();
  }
  endFrame();
}
// Shader warm-up: once a level is in, compile every material in the scene graph (set pieces that are still hidden, vehicle
// and helicopter paint, blast sprites) behind the fade-in, so the first rocket or rotor does not hitch on Windows/ANGLE.
let warmLvl = -1;
function warmShaders() {
  if (G.state !== 'play' || G.lvl === warmLvl) return;
  warmLvl = G.lvl;
  const r = G.renderer, prev = r.getRenderTarget();
  try {
    // with post-processing the scene is drawn into a float target (linear output, no tone mapping): the program variant
    // depends on that, so compile against the same kind of target or the warm-up builds programs nobody uses
    if (PP.composer && PP.scene && PP.scene.rt) r.setRenderTarget(PP.scene.rt);
    if (r.compileAsync && r.extensions.has('KHR_parallel_shader_compile')) r.compileAsync(G.scene, G.camera).catch(() => {}); else r.compile(G.scene, G.camera);
  } catch (e) { /* best effort */ }
  r.setRenderTarget(prev);
}

// Dynamic resolution: when play sits under ~42 fps for a few seconds, draw fewer pixels (down to 65 %), and climb back
// once there is headroom. Off under automation (fixed-size captures) and while paused / hidden.
const DYN = { acc: 0, n: 0, t: 0, s: 1, cool: 0 }; window.__dyn = DYN;
function dynRes(raw) {
  if (navigator.webdriver || window.__freeze || G.state !== 'play' || G.paused || document.hidden || raw > 1) { DYN.acc = DYN.n = DYN.t = 0; return; }
  raw = Math.min(raw, 0.1); // one hitch (a shader, a GC) should not count as a slow second
  DYN.acc += raw; DYN.n++; DYN.t += raw; DYN.cool -= raw;
  if (DYN.t < 2.5) return;
  const avg = DYN.acc / DYN.n; DYN.acc = DYN.n = DYN.t = 0;
  let s = DYN.s;
  if (avg > 1 / 42) { s = Math.max(0.65, s - (avg > 1 / 30 ? 0.15 : 0.1)); DYN.cool = 12; }
  else if (avg < 1 / 56 && s < 1 && DYN.cool <= 0) s = Math.min(1, s + 0.05);
  if (Math.abs(s - DYN.s) > 1e-3) { DYN.s = s; applyRes(); }
}
function applyRes() {
  const r = G.renderer;
  r.setPixelRatio(Math.min(devicePixelRatio || 1, Q.dpr) * DYN.s);
  r.setSize(innerWidth, innerHeight, false);
  onResize(); resizePost(r);
}

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const raw = Math.max(0, (now - last) / 1000);
  let rdt = Math.min(0.05, raw); last = now;
  dynRes(raw);
  if (window.__freeze) rdt = 0;
  G.real += rdt;
  try { tick(rdt, true); window.__frames = (window.__frames || 0) + 1; }
  catch (e) { console.error(e); window.__errors = window.__errors || []; window.__errors.push(String(e && e.stack || e)); }
}

window.__errors = [];
addEventListener('error', (e) => window.__errors.push(String(e.message)));
boot().catch((e) => {
  console.error(e); window.__fatal = String(e && e.stack || e);
  const b = document.getElementById('boot-msg'); if (b) b.textContent = '启动失败：' + e.message;
});
