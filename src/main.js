import { prepareFieldArm } from './field-geometry.js';
import { initPacing, resetScale, frameTime, fitDisplay } from './pacing.js';
import { stage, staged, submitted, invalidateStage, needsStage, cancelPreparation } from './preflight.js';
import { updateOrder, prepareOrder, cancelWheel } from './command.js';
import { G, THREE, clamp, rr } from './core.js';
import { mixScene } from './fieldmix.js';
import { read, save, CHECKPOINT } from './preferences.js';
import { input, initInput, requestLock, releaseLock, endFrame, clearInput } from './input.js';
import { makeTextures } from './geom.js';
import { gorge } from './physics.js';
import { initWorld, updateWorld, QUALITY, onResize, W, createRenderer } from './world.js';
import { makePBR, M } from "./mats.js";
import { openCamera } from './photo.js';
import { PP, initPost, applyPost, resizePost, renderPost } from './post.js';
import { FX } from './fx.js';
import { updateNades, NADES } from './grenade.js';
import { buildDShK, updateTrain, T } from './train.js';
import { S as station } from './station.js';
import { initHumans, updateHumans } from './humans.js';
import { initFX, updateFX } from './fx.js';
import { prepareAudio, initAudio, resumeAudio, suspendAudio, stopAllLoops, updateListener, loop, A, play, musicMode, watchMusic, parkScore, enterScore, loadVO, loadAllVO, loadMusic, loadSFX } from './audio.js';
import { leaveTitleTheme } from './title-theme.js';
import { updateSignal } from './signals.js';
import { initWeapon, renderViewmodel, WP, WDEF } from './weapon.js';
import { P, updatePlayer } from './player.js';
import { updateAI } from './ai.js';
import { updateVehicles } from './vehicles.js';
import { initHUD, updateHUD, HUD } from './hud.js';
import { startCheckpoint, updateDirector, D, LINES } from './director.js';
import { clear5 } from './part5.js';
import { updatePickups, clearPickups } from './pickups.js';
import { prepareEpilogue, updateCine } from './cine.js';
import './cave.js';
import { detachLamp } from './repair-lamp.js';
import { leaveColdRoad } from './cold-road.js';
import { SURVIVAL, startSurvival, leaveSurvival } from './survival.js';
import './sortie.js';
import { deckRadio } from './watch-radio.js';
import { mineOpening } from './opening.js';
import { startWingIntro } from './wing-intro.js';
import { NORTH, startNorth, leaveNorth } from './north.js';
import { updateCrowd } from './crowd.js';
import { showTitle, settings, bindSettings, applyPrefs, closePanel, updateTitle } from './lobby.js';

const params = Object.fromEntries(new URLSearchParams(location.search));
G.params = params;
let canvas, Q;

async function boot() {
  canvas = document.getElementById('view');
  const qName = params.q || read('q') || 'medium';
  Q = Object.hasOwn(QUALITY, qName) ? QUALITY[qName] : QUALITY.medium;
  G.renderQuality=Q.name;
  applyPrefs();
  const bootMsg = document.getElementById('boot-msg');
  initPacing(params, applyRes);
  prepareAudio();
  const renderer = createRenderer(canvas, Q);
  const fill=document.querySelector('.boot-track i');
  async function progress(label,percent){
    bootMsg.textContent=label+'　'+Math.round(percent)+'%';
    fill.style.width=percent+'%';
    await new Promise(resolve=>setTimeout(resolve,0));
  }
  await makePBR(renderer, (name,k)=>progress('正在生成材质',k*26), { texMax: Q.name === 'low' ? 512 : 1024 });
  await progress('正在装配武器与装备',28);
  makeTextures();
  initWorld(canvas, Q);
  initInput(canvas);
  initFX(); initHumans(); initWeapon();
  buildDShK();
  initHUD();
  addEventListener('resize', applyRes);
  canvas.addEventListener('webglcontextrestored',applyRes);
  G.onLockChange = (locked) => { if (!locked && G.state === 'play' && !G.paused) pause(true); };
  G.onRetry = (k, step) => { HUD.hideMenu(); begin(k, step); };
  G.saveCk = (k) => { if (window.__ready && CHECKPOINT.has(k)) save('ck', k); };
  G.showTitle = goHome;
  G.replayFilm = replayFilm;
  if (params.god) P.god = true;
  // test hooks
  window.__THREE = THREE; window.__M = M;
  if (params.profile) window.__profile = { PP, W, setQuality, applyRes };
  window.__sim = (sec, step = 1 / 60) => { if(G.photo)return;for (let t = 0; t < sec; t += step) { G.real += step; tick(step, false); } };
  // The scripted simulation entry has no physical mouse gesture.
  window.__begin = (k,step) => begin(k,step,true);
  window.__P = P; window.__input = input; window.__T = T; window.__gorge = gorge; window.__WP = WP; window.__NADES = NADES;
  window.__loadVO = loadVO;
  G.clearDrops = clearPickups;
  WP.scene.environment = G.scene.environment;
  initPost(renderer, Q, () => (G.state === 'play' && !WP.hidden && !WP.scoped && P.alive ? WP : null));
  PP.noAO.push(FX.add.mesh, FX.alpha.mesh, FX.tracerMesh, FX.decalMesh, W.snow, W.sky);
  HUD.show(false);
  await prepareEpilogue(progress);
  await progress('准备就绪',100);
  G.state = 'title';
  showTitle(Q.name, setQuality, begin);
  document.getElementById('boot').classList.add('done');
  requestAnimationFrame(frame);
  window.__ready = true;
  if(window.requestIdleCallback){
    const pack=()=>{if(G.state==='title'&&prepareFieldArm())requestIdleCallback(pack);};
    requestIdleCallback(pack);
  }
  if (params.autostart) begin(CHECKPOINT.has(+params.ck)||+params.ck===NORTH ? +params.ck : 0);
}

function setQuality(name) {
  const q = QUALITY[name]; if (!q) return;
  if (Q !== q) invalidateStage();
  Q = q; G.renderQuality=Q.name; save('q', name);
  resetScale();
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

// The deck sequence has its own camera and never runs the battle clock.
function stopSortie(){
  const film=G.wingFilm;
  if(!film)return;
  cancelPreparation();
  G.deckVO?.dispose();G.deckVO=null;
  G.wingFilm=null;
  film.stop();
  document.getElementById('deck-caption')?.remove();
  clearInput();
}
function launchSortie(){
  watchMusic('prep',1);
  G.state='play';G.paused=false;D.ck=SURVIVAL;
  A.stopVoice?.();A.trainLoop?.setVol(0);A.windLoop?.setVol(0);
  HUD.clearScene();HUD.show(false);HUD.fade(0,0);
  const ui=document.createElement('div');ui.id='deck-caption';
  ui.innerHTML='<section><small>长夜守望　/　联合演习</small><b>北太平洋　·　舰载机编队</b><i></i></section><span><kbd>空格</kbd> 跳过</span>';
  HUD.root.append(ui);
  G.wingFilm=startWingIntro({renderer:G.renderer,defer:true});
  G.deckVO=deckRadio();
}
function tickSortie(dt,render){
  const film=G.wingFilm;
  if(!G.paused&&!document.hidden&&!input.waiting){
    if(input.pressed.has('Space')||film.update(dt,render)){
      stopSortie();startSurvival();
    }else{
      G.deckVO?.update(film.time);
      const el=document.querySelector('#deck-caption section');
      if(el)el.style.opacity=String(clamp((film.time-.2)*2,0,1)*clamp((6-film.time)*1.5,0,1));
    }
  }
  endFrame();
}
function stopOpening(wake=false){
  const film=G.opening;
  if(!film)return;
  G.opening=null;
  film.stop();
  clearInput();
  if(!wake)return;
  G.stats.t0=G.real;
  D.cv.waking=true;
  HUD.fadeEl.style.transition='none';
  HUD.fadeEl.style.opacity='1';
  HUD.show(true);
  musicMode('p1dark');
}
function tickOpening(dt,render){
  const film=G.opening;
  if(!G.paused&&!document.hidden&&!input.waiting){
    if(input.pressed.has('Space'))film.skip();
    else if(input.pressed.has('Enter'))film.cut();
    if(film.advance(dt)){
      stopOpening(true);
      return;
    }
  }
  if(render){
    // Keep the gameplay buffers resident under the blackout without
    // polling the player's controls or running the AI, even at dt=0.
    if(film.black)renderPost(0,0,0);
    else film.draw();
  }
  endFrame();
}
function leaveExtras(){
  G.photo?.close(false);
  stopOpening();
  detachLamp();D.lamp=null;HUD.root.classList.remove('letterbox');
  stopSortie();
  leaveSurvival();
  leaveColdRoad();
  leaveNorth();
}

function goHome() {
  invalidateStage(); leaveExtras();
  G.state = 'title'; G.paused = false; input.enabled = false; clearInput();
  releaseLock();input.keyLook=false;input.lockFailed=false;
  if (G.cineRestore) G.cineRestore();
  stopAllLoops(); A.trainLoop = A.windLoop = null; parkScore(); suspendAudio();
  HUD.clearScene(); HUD.show(false); HUD.fade(0, 0);
  showTitle(Q.name, setQuality, begin);
}

function cameraAvailable(){
  return G.state==='play'&&P.alive&&!G.photo&&!G.opening&&!G.wingFilm&&!G.sortie&&
    !G.stillFrame&&!needsStage()&&!G.survival?.shopping&&!G.survival?.battery?.filming&&
    !['victory','dead'].includes(G.survival?.phase)&&!input.lockFailed;
}
function photoMode(){
  if(!cameraAvailable()||(G.paused&&!HUD.menu.classList.contains('pause')))return;
  if(!G.paused)pause(true);
  HUD.hideMenu();
  const place=G.survival?'长夜守望':G.north?'留灯人':CHECKPOINT.get(D.ck)||'行动现场';
  openCamera(place,()=>pause(true),applyRes);
}

let pausedAt=-Infinity;
function pause(on,keysOnly=false) {
  clearInput();
  if (on) {
    cancelWheel();
    G.paused = true; G.wingFilm?.pause(true); G.sortie?.pause(true); suspendAudio();
    pausedAt=performance.now();releaseLock();
    const denied=input.lockFailed;
    const message=denied?'浏览器未锁定鼠标。请允许本页控制鼠标，然后点击重试。':'继续时锁定鼠标　·　Esc 暂停并释放';
    const camera=cameraAvailable()?'<button class="btn" data-a="photo">战地摄影　P</button>':'';
    const keyboard=denied?'<button class="btn" data-a="keylook">仅用方向键转向</button>':'';
    HUD.showMenu('pause', `<div class="m-card pause-card"><div class="m-eyebrow">${D.ck===NORTH?'留灯人 · 十四号道岔':D.ck===SURVIVAL?'长夜守望 · 雷达站':CHECKPOINT.get(D.ck)}</div><div class="m-h">${denied?'鼠标未锁定':'行动暂停'}</div>
      <div class="lock-message" role="status">${message}</div>
      <div class="m-actions"><button class="btn primary" data-a="resume">${denied?'重新锁定鼠标':'继续游戏'}</button>${keyboard}${camera}<button class="btn" data-a="restart">${D.ck===SURVIVAL?'重新挑战':'重试检查点'}</button><button class="btn" data-a="home">返回标题</button></div>
      ${settings(Q.name)}</div>`, {
      '[data-a=resume]': () => pause(false,input.keyLook),
      '[data-a=photo]': photoMode,
      ...(denied?{'[data-a=keylook]':()=>pause(false,true)}:{}),
      '[data-a=restart]': () => begin(D.ck), '[data-a=home]': goHome,
    });
    bindSettings(setQuality);
    HUD.menu.querySelector('[data-a=resume]').focus({ preventScroll: true });
  } else {
    HUD.hideMenu();G.paused=false;
    input.keyLook=keysOnly;input.lockFailed=false;
    if(!keysOnly)requestLock(canvas);
    resumeAudio();G.wingFilm?.pause(false);G.sortie?.pause(false);
  }
}

function startAmbience() {
  A.trainLoop = loop('track', { vol: 0 });
  A.windLoop = loop('wind', { vol: 0 });
}

function beginSound(){
  const release=leaveTitleTheme();
  if (!A.ctx) { if (initAudio()) { startAmbience(); loadAllVO(window.__VO).then((n) => { window.__voLoaded = n; }); loadMusic(window.__MUSIC).then((n) => { window.__musicLoaded = n; }); loadSFX(window.__SFX).then((n) => { window.__sfxLoaded = n; }); } }
  if (A.on && !A.loops.has(A.trainLoop)) startAmbience();
  enterScore(release);
  resumeAudio();
}
function replayFilm(which){
  invalidateStage();leaveExtras();clearInput();G.cineRestore?.();
  G.leaveCave?.();G.leavePart5?.();clear5();
  for(const c of T.cars)c.group.visible=false;
  if(T.wheels)T.wheels.visible=false;
  if(T.dshk)T.dshk.yaw.visible=false;
  input.enabled=false;G.paused=false;HUD.hideMenu();
  beginSound();if(A.trainLoop)A.trainLoop.setVol(0);
  G.playEpilogue(which);
}

function begin(k,step,keysOnly=false) {
  if (!CHECKPOINT.has(k)&&k!==NORTH&&k!==SURVIVAL) return;
  invalidateStage();
  leaveExtras();
  clearInput();
  if (G.cineRestore) G.cineRestore();
  input.enabled=true;input.keyLook=keysOnly;input.lockFailed=false;
  HUD.hideMenu();
  if(keysOnly)releaseLock();else requestLock(canvas);
  beginSound();
  if(k===SURVIVAL){
    invalidateStage();
    if(step==='sortie')launchSortie();else startSurvival();
  }else if(k===NORTH)startNorth(step);
  else if(k===10 && step==='opening'){
    G.opening=mineOpening(G.renderer);
    startCheckpoint(k);
    A.windLoop?.setVol(0);A.trainLoop?.setVol(0);
    // Let the real HUD (including the minimap canvas) paint behind the
    // loading cover. Otherwise the browser rasterizes it on handoff.
    HUD.fade(0,0);
  }else startCheckpoint(k);
  if (A.on) play('ui', { vol: 0.5, rev: 0 });
}

addEventListener('keydown', (e) => {
  if(e.code==='KeyP'&&!e.repeat&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&cameraAvailable()){
    e.preventDefault();photoMode();return;
  }
  if (e.code !== 'Escape' || e.repeat) return;
  if (G.state === 'title') closePanel();
  else if (G.state === 'play') {
    if(!G.paused) pause(true);
    else if(performance.now()-pausedAt>190&&!input.lockFailed) pause(false,input.keyLook);
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && G.state === 'play' && !G.paused) pause(true);
  if (G.state === 'cine'||G.state==='end'&&G.survival?.phase==='victory') {
    if(document.hidden)suspendAudio();
    else resumeAudio();
  }
});

let clackAcc = 0;
function ambience(dt) {
  if (!A.on) return;
  mixScene(A,dt,P);
  if (G.lvl !== 2) { A.trainLoop.setVol(0); A.windLoop.setVol(G.lvl === 1 || A.space==='tunnel' ? 0.04 : A.space === 'room' ? .13 : .30+.15*(G.storm||0)); A.windLoop.setRate(G.lvl === 1 ? 0.6 : 0.95+.13*(G.storm||0)); return; }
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

function tick(rdt, render, primeGame=false) {
  if(G.opening&&!primeGame)return tickOpening(rdt,render);
  if(G.wingFilm)return tickSortie(rdt,render);
  if (G.state === 'play' && !G.paused) {
    if (input.waiting) rdt = 0;
    const dt = rdt * G.timeScale;
    G.dt = dt; G.t += dt; G.frame++;
    updateDirector(dt, rdt);
    G.s += G.v * dt;
    updateWorld(dt);
    if (G.lvl === 2) updateTrain(dt);
    const finished=G.survival?.phase==='victory'||G.state!=='play';
    prepareOrder(P,finished);
    if(G.sortie)G.sortie.update?.(dt);
    else if(!finished)updatePlayer(dt);
    if(!G.north&&!finished){
      updateOrder(P,render);
      updateAI(dt);
      updateVehicles(dt);
      updateNades(dt);
      updateCrowd(dt);
    }
    // Resolve exterior cameras before actor visibility is checked against
    // the eye. The first-person MG eye otherwise culls its own gunner.
    if(G.coldRoad){
      G.coldRoad.poseGunner();
      G.coldRoad.placeCamera(dt);
    }
    T.dshk?.movement?.animate(G.t);
    updateHumans(dt);
    if(G.lvl===5)station.castBodies?.(G.survival||G.stationBattle);
    if(!finished&&!G.north&&!G.coldRoad?.riding)updatePickups();
    updateSignal(dt,P,WP,WDEF,!G.north && !G.survival && !G.coldRoad && !(G.lvl===5 && D.p5?.ph==='finale'));
    updateFX(dt);
    if(!G.opening)ambience(dt);
  } else if (G.state === 'cine') {
    if(document.hidden){endFrame();return;}
    updateCine(rdt);
    if(!G.stillFrame){updateWorld(rdt); updateHumans(rdt); updateFX(rdt);}
  } else if (G.state === 'title') {
    updateTitle(rdt); endFrame(); return;
  }
  updateHUD(rdt);
  T.dshk?.movement?.visibility(G.camera);
  updateListener(G.camera);
  // The report has a static camera and no actors. Keep one clean frame
  // under the DOM and redraw it only when the drawing buffer changes.
  const report=G.survival&&(G.state==='end'||G.state==='fail')?G.survival:null;
  if (render && !report?.presented && !G.stillFrame && !needsStage()) {
    if (PP.composer) renderPost(rdt, G.state === 'play' ? clamp(1 - P.health / 60, 0, 1) : 0, G.state === 'play' ? clamp((1 - G.timeScale) * 1.3, 0, 1) : 0, WP.scoped ? WP : null);
    else {
      const r = G.renderer;
      r.clear(); r.render(G.scene, G.camera);
      if (!WP.hidden && G.state === 'play' && P.alive) renderViewmodel(r);
    }
    if(G.sortie)G.sortie.render?.(G.renderer);
    else {
      G.survival?.wing?.renderPass?.(G.renderer);
      G.survival?.battery?.render(G.renderer);
    }
    if(report)report.presented=true;
  }
  endFrame();
}
function applyRes() {
  if(G.survival)G.survival.presented=false;
  const r=G.renderer;
  resizePost(fitDisplay(r,Q));
  onResize();
}

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const raw = Math.max(0, (now - last) / 1000);
  let rdt = Math.min(0.05, raw); last = now;
  try {
    if(G.photo){
      G.photo.frame();
      window.__frames=(window.__frames||0)+1;
      return;
    }
    // Allow a single Space press to bypass the deck, even during its
    // first compilation. Never forward that input to the ground player.
    if (needsStage() && G.opening && !G.paused && !document.hidden && input.pressed.has('Space')){
      G.opening.skip();clearInput();
    }
    if (needsStage() && G.wingFilm && !G.paused && !document.hidden &&
        !input.waiting && input.pressed.has('Space')) {
      tickSortie(0,false);
    }
    if (needsStage() && !G.wingFilm) {
      W.root.visible = !G.groundFn;
      W.sun.castShadow = Q.shadows && G.lvl !== 1; // the sun is off underground
    }
    const loading = stage(WP);
    if (loading === 1) return;
    if (loading < 0) { clearInput(); rdt = 0; }
    else frameTime(raw);
    if (window.__freeze) rdt = 0;
    G.real += rdt;
    // Prime the playable camera once, behind the same gate as the opening.
    tick(rdt, true, loading===-1);
    if (needsStage()) return;
    if (loading === -1 || loading === -3) { submitted(loading===-3); return; }
    if (loading === -2) { staged(); last = performance.now(); }
    window.__frames = (window.__frames || 0) + 1;
  }
  catch (e) { console.error(e); window.__errors = window.__errors || []; window.__errors.push(String(e && e.stack || e)); }
}

window.__errors = [];
addEventListener('error', (e) => window.__errors.push(String(e.message)));
boot().catch((e) => {
  console.error(e); window.__fatal = String(e && e.stack || e);
  const b = document.getElementById('boot-msg'); if (b) b.textContent = '启动失败：' + e.message;
});
