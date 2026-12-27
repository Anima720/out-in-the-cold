import { prepareBank, GUNS } from './soundbank.js';
export { GUNS };
import { installVoices, voiceBank, speak, fieldCall, followVoices } from './voice-mix.js';
import { prefs } from './preferences.js';
import { installMix, mixMode } from './fieldmix.js';
import { watchTrack, watchBank } from './watch-score.js';
import { createFieldSound,obstruction,propagate,resetPressure } from './battle-audio.js';
import { G, clamp, THREE } from './core.js';

// Synthesized fallback banks are immediately usable while the packaged recordings decode.
export const A = { ctx: null, on: false, b: {}, voices: 0, voBuf: {}, loops: new Set() };

const TAU = Math.PI*2;
let SR = 44100;
const rnd = () => Math.random() * 2 - 1;
const lpA = (fc) => 1 - Math.exp((-TAU * fc) / SR);
const FARN = { ak_far: 'ak', m4_far: 'm4', ak12_far: 'ak12', smg_far: 'smg', saiga_far: 'saiga', svd_far: 'svd', pkm_far: 'pkm', pistol_far: 'pistol' };
const TAILG = { open: 0.2, room: 0.34, tunnel: 0.42 };
const J = (v, k) => v * (1 + (Math.random() * 2 - 1) * k);

let worker, cached;
export function prepareAudio() {
  if (typeof __BANK_SOURCE__ === 'undefined' || typeof Worker !== 'function') return;
  let url;
  try {
    url = URL.createObjectURL(new Blob([__BANK_SOURCE__], {type:'text/javascript'}));
    const task = worker = new Worker(url);
    task.onmessage = ({data}) => {
      if (!A.ctx) cached = data;
      task.terminate(); worker = null;
    };
    task.onerror = () => { task.terminate(); worker = null; };
  } catch { /* Restricted file origins can still construct the bank on first play. */ }
  finally { if (url) URL.revokeObjectURL(url); }
}

function useBank(ctx) {
  worker?.terminate(); worker=null;
  if (!cached) return prepareBank(ctx,ctx.sampleRate);
  const {waves,bank,rate}=cached;
  cached=null;
  const decoded=waves.map(channels=>{
    const buffer=ctx.createBuffer(channels.length,channels[0].length,rate);
    channels.forEach((d,i)=>buffer.copyToChannel(d,i));
    return buffer;
  });
  function hydrate(obj) {
    for(const k of Object.keys(obj)){
      const v=obj[k];
      if (v && typeof v==='object'){
        if (Number.isInteger(v.slot)) obj[k]=decoded[v.slot];
        else hydrate(v);
      }
    }
  }
  hydrate(bank);
  return bank;
}

import { isFoley, prepareFoley, installFoley } from './foley.js';

export function bytes64(b64) {
  if (Uint8Array.fromBase64) return Uint8Array.fromBase64(b64).buffer;
  const bin=atob(b64), a=new Uint8Array(bin.length);
  for(let i=0;i<a.length;i++) a[i]=bin.charCodeAt(i);
  return a.buffer;
}

function pickV(list, key) { let i = (Math.random() * list.length) | 0; if (list.length > 1 && i === A.lastV[key]) i = (i + 1) % list.length; A.lastV[key] = i; return list[i]; }
function voice(buf, rate, v, dest, when) {
  const s = A.ctx.createBufferSource(); s.buffer = buf; s.playbackRate.value = rate;
  const g = gain(v, dest); s.connect(g); A.voices++; s.onended = () => { A.voices--; }; s.start(when); g.src = s; return g;
}
const CLOSE_G = 0.6; // the v7 transients are denser than the old one-shot buffers: keep overall loudness where it was
const REC_G = 0.75; // recorded shots are peak-normalised, energy in a short transient: per-class gains above put them ~2-3 dB under the old synth RMS, peaks < 1.3
// o.self: the player's own gun (centred, with mechanics); otherwise o.pos (or a far-away default) gets distance treatment
export function gunShot(cls, o = {}) {
  if (!A.on || !A.gun) return null;
  const C = GUNS[cls] || GUNS.ak, B = A.gun[cls] || A.gun.ak, ctx = A.ctx;
  const self = !!o.self, slow = o.noSlow ? 1 : Math.max(0.35, G.timeScale ** 0.5), vol = o.vol ?? 1, sp = A.space || 'open';
  const d = self ? 0 : o.pos && A.lpos ? o.pos.distanceTo(A.lpos) : 90;
  if (!Number.isFinite(d) || (!self && A.voices > 70 && d > 25)) return null;
  const t0=ctx.currentTime+(o.delay||0)+(!self&&o.pos?propagate(A,o.pos,d):0);
  const behind=!self&&obstruction(A,o.pos,d);
  const rate = (o.rate || 1) * (1 + (Math.random() * 2 - 1) * 0.03) * slow;
  const pk = ctx.createBiquadFilter(); pk.type = 'peaking'; pk.frequency.value = 700 + Math.random() * 2800; pk.Q.value = 0.8; pk.gain.value = (Math.random() * 2 - 1) * 3;
  let out = pk, lpf = 0;
  if (!self) { lpf = o.lp || clamp(15000 * Math.exp(-d / 38), 650, 15000) * (sp === 'open' ? 1 : 0.8); const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; if(behind)lpf=Math.min(lpf,1320); lp.frequency.value = lpf; lp.Q.value = 0.6; pk.connect(lp); out = lp; }
  if (o.pos) { const p = panner(o.pos, o.ref || 6, o.roll ?? 1); out.connect(p); out = p; }
  if(behind)out=chainLoss(out,.52);
  out.connect(A.sfx);
  if(A.acoustics&&o.rev!==0&&sp!=='tunnel')out.connect(A.acoustics.ridge);
  if (o.rev !== 0) out.connect(gain(self ? 0.07 : (o.rev ?? 0.3) * 0.6, A.revSend));
  const cg = B.g ? B.g * REC_G : CLOSE_G, cr = rate * (B.r || 1);
  if (self) {
    voice(pickV(B.close, cls), cr, vol * cg, pk, t0);
    if (C.mech) voice(pickV(A.mech[C.mech], 'm' + C.mech), rate * J(1, 0.04), vol * 0.22, A.sfx, t0 + 0.006 + Math.random() * 0.008);
  } else {
    const near = clamp(1 - d / 45, 0, 1);
    if (near > 0.05) voice(pickV(B.close, cls), cr, vol * near * near * cg, pk, t0);
    voice(pickV(A.far[C.far], 'f' + C.far), rate, vol * clamp(0.25 + d / 35, 0.25, 1) * (A.farG || 1), pk, t0);
  }
  // reflections of the listener's space (diffuse: not panned)
  const tg = vol * C.tail * TAILG[sp] * (self ? 1 : 0.5 * clamp(1.2 - d / 110, 0.12, 1));
  if (tg > 0.01) {
    let dst = A.sfx;
    if (!self) { const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = Math.min(lpf * 1.4, 9000); lp.connect(A.sfx); dst = lp; }
    const g = voice(pickV(A.tail[sp], 't' + sp), C.tr * slow * J(1, 0.03), tg, dst, t0 + (self ? 0.003 : 0.01 + d / 1200));
    if (self) { // a new shot chokes the previous tail (and frees its voice) so long bursts don't pile up
      const pt = A.selfTail; if (pt) { pt.gain.setTargetAtTime(0, t0, 0.07); try { pt.src.stop(t0 + 0.35); } catch {} }
      A.selfTail = g;
    }
  }
  return pk;
}
// footstep: surface = snow | gravel | metal | wood | concrete. o.pos -> positional (other people), else centred (own)
export function footstep(surf, o = {}) {
  if (!A.on || !A.steps) return;
  const ctx = A.ctx, s = ctx.createBufferSource(), slow = Math.max(0.35, G.timeScale ** 0.5);
  s.buffer = pickV(A.steps[surf] || A.steps.snow, (o.pos ? 'n' : 'p') + surf);
  s.playbackRate.value = (o.rate || 1) * J(1, 0.06) * slow;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = o.lp || 9000; lp.Q.value = 0.5;
  const g = gain((o.vol ?? 0.5) * J(1, 0.15)); s.connect(lp); lp.connect(g);
  if (o.pos) { const p = panner(o.pos, o.ref || 2.5, o.roll ?? 1.3); g.connect(p); p.connect(A.sfx); }
  else if (ctx.createStereoPanner && o.pan) { const pn = ctx.createStereoPanner(); pn.pan.value = o.pan; g.connect(pn); pn.connect(A.sfx); }
  else g.connect(A.sfx);
  if (o.rev) g.connect(gain(o.rev, A.revSend));
  A.voices++; A.nSteps = (A.nSteps || 0) + (o.pos ? 1000 : 1); s.onended = () => { A.voices--; }; s.start(ctx.currentTime + (o.delay || 0));
}

function chainLoss(node,v){ const g=gain(v); node.connect(g); return g; }
function gain(v, dest) { const g = A.ctx.createGain(); g.gain.value = v; if (dest) g.connect(dest); return g; }

// Gain after ducking so blast recovery and voice fades respect both sliders.
export function setMix() {
  if (!A.on) return;
  const t = A.ctx.currentTime;
  A.voLevel.gain.setTargetAtTime(prefs.speech / 100, t, 0.025);
  A.fxLevel.gain.setTargetAtTime(prefs.effects / 100, t, 0.025);
  A.scoreLevel.gain.setTargetAtTime(prefs.music / 100, t, 0.025);
}

export function initAudio() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  try { A.ctx = new AC({ latencyHint: 'interactive' }); } catch { return false; }
  const ctx = A.ctx; SR = ctx.sampleRate;
  A.comp = ctx.createDynamicsCompressor();
  A.comp.threshold.value = -14; A.comp.ratio.value = 5; A.comp.attack.value = 0.002; A.comp.release.value = 0.18;
  A.master = gain(0.78); A.master.connect(A.comp); A.comp.connect(ctx.destination);
  A.lp = ctx.createBiquadFilter(); A.lp.type = 'lowpass'; A.lp.frequency.value = 20000; A.lp.Q.value = 0.5;
  A.lp.connect(A.master);
  A.fxLevel = gain(prefs.effects / 100, A.lp);
  A.scoreLevel = gain(prefs.music / 100, A.lp);
  // Leave the low end of engines and gunshots in place under speech.
  // The dialogue mixer rides a broad presence cut on the effects bus.
  A.voiceGap=ctx.createBiquadFilter(); A.voiceGap.type='peaking';
  A.voiceGap.frequency.value=2080; A.voiceGap.Q.value=.76; A.voiceGap.gain.value=0;
  A.voiceGap.connect(A.fxLevel);
  A.sfx = gain(1, A.voiceGap);
  A.scoreGate = gain(1, A.scoreLevel);
  A.music = gain(0.42, A.scoreGate);
  installVoices(A);
  // reverb
  A.rev = ctx.createConvolver();
  const ir = ctx.createBuffer(2, Math.floor(SR * 2.2), SR);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; const a = lpA(2500); for (let i = 0; i < d.length; i++) { const t = i / SR; lp += a * (rnd() - lp); d[i] = lp * Math.exp(-t / 0.55) * (t < 0.01 ? t / 0.01 : 1); } }
  A.rev.buffer = ir;
  A.revOut = gain(0.28, A.fxLevel); A.rev.connect(A.revOut);
  A.revSend = gain(1, A.rev);
  createFieldSound(A);
  installMix(A);
  A.prepared = !!cached;
  Object.assign(A,useBank(ctx));
  prepareFoley(A);
  initMusic();
  A.on = true;
  return true;
}

// A rapid menu return can request resume before suspend resolves.
// Always settle on the most recent play/pause intent.
let gameplayAudible=false;
export function resumeAudio(){
  gameplayAudible=true;
  const c=A.ctx;
  if(c&&c.state!=='running')c.resume().then(()=>{
    if(c===A.ctx&&!gameplayAudible)suspendAudio();
  }).catch(()=>{});
}
export function suspendAudio(){
  gameplayAudible=false;
  const c=A.ctx;
  if(c&&c.state==='running')c.suspend().then(()=>{
    if(c===A.ctx&&gameplayAudible)resumeAudio();
  }).catch(()=>{});
}

function panner(pos, ref = 5, roll = 1) {
  const p = A.ctx.createPanner();
  p.panningModel = 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = ref; p.rolloffFactor = roll; p.maxDistance = 2000;
  setP(p, pos);
  return p;
}
function setP(p, v) { if (p.positionX) { p.positionX.value = v.x; p.positionY.value = v.y; p.positionZ.value = v.z; } else p.setPosition(v.x, v.y, v.z); }

export function play(name, o = {}) {
  if (!A.on) return null;
  if (FARN[name]) return gunShot(FARN[name], o);
  let buf = A.b[name]; if (!buf) return null;
  if (Array.isArray(buf)) buf = buf[(Math.random() * buf.length) | 0];
  if (A.voices > 64 && !o.prio) return null;
  const ctx = A.ctx, src = ctx.createBufferSource();
  src.buffer = buf;
  src.playbackRate.value = (o.rate || 1) * (1 + (o.vary ?? 0.04) * (Math.random() * 2 - 1)) * (o.noSlow ? 1 : Math.max(0.35, G.timeScale ** 0.5));
  const farReport=o.pos&&A.lpos&&['explosion','crash_big','tear'].includes(name);
  const d=farReport?A.lpos.distanceTo(o.pos):0;
  if(!Number.isFinite(d))return null;
  const delay=o.delay??(farReport?propagate(A,o.pos,d):0);
  let node = src;
  if(farReport&&obstruction(A,o.pos,d)){
    const oc=ctx.createBiquadFilter();oc.type='lowpass';oc.Q.value=.48;
    oc.frequency.value=1140;node.connect(oc);node=chainLoss(oc,.71);
  }
  if (o.lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; node.connect(f); node = f; }
  if (o.pos && A.lpos) { // air absorption: far crashes and blasts arrive as a dull boom, not a full-range copy at lower volume
    const dd = A.lpos.distanceTo(o.pos);
    if (dd > 25) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 0.5; f.frequency.value = Math.max(700, 18000 * Math.exp(-(dd - 25) / 70)); node.connect(f); node = f; }
  }
  const g = gain(o.vol ?? 1); node.connect(g); node = g;
  if (o.pos) { const p = panner(o.pos, o.ref || 5, o.roll ?? 1); node.connect(p); node = p; }
  node.connect(o.bus || A.sfx);
  if(farReport&&A.acoustics&&o.rev!==0&&A.space!=='tunnel')node.connect(A.acoustics.ridge);
  if (o.rev !== 0) { const s = gain(o.rev ?? 0.3, A.revSend); node.connect(s); }
  A.voices++;
  src.onended = () => { A.voices--; };
  src.start(ctx.currentTime + delay);
  return src;
}

// a bullet (or fragment) striking a surface: material -> recorded-style impact buffer. Hard surfaces now and then whine off.
const IMPACT = { metal: ['metal', 1], snow: ['imp_snow', 0.8], gravel: ['imp_snow', 0.8], ice: ['imp_ice', 1.6], concrete: ['imp_hard', 1.1], rock: ['imp_hard', 1.1], ore: ['imp_hard', 1.1], wood: ['imp_wood', 1] }; // [buffer, level trim]
export function impactSnd(mat, pos, vol = 0.5, ref = 3) {
  const [n, g] = IMPACT[mat] || ['soft', 1];
  play(Math.random() < (n === 'metal' ? 0.25 : n === 'imp_hard' ? 0.12 : 0) ? 'ricochet' : n, { pos, vol: vol * g, ref });
}

export function loop(name, o = {}) {
  if (!A.on) return { setPos() {}, setVol() {}, setRate() {}, swap() {}, stop() {} };
  const ctx = A.ctx;
  const g = gain(0); let node = g;
  let filter=null, covered=null;
  if (['wind','heli','track','sled','train','blaze'].includes(name)) {
    filter=ctx.createBiquadFilter(); filter.type='lowpass';filter.Q.value=.6;
    filter.frequency.value=19500; node.connect(filter); node=filter;
  }
  let p = null;
  if (o.pos) { p = panner(o.pos, o.ref || 8, o.roll ?? 1); node.connect(p); node = p; }
  node.connect(o.bus || A.sfx);
  if (o.rev) node.connect(gain(o.rev, A.revSend));
  let rate = o.rate || 1;
  // each buffer plays through its own fader so a recorded layer can replace the synthetic one mid-loop (swap)
  const voice = (buf, fadeIn) => {
    const src = ctx.createBufferSource(), f = gain(fadeIn ? 0 : 1, g);
    src.buffer = buf; src.loop = true; src.playbackRate.value = rate;
    const L = buf._loop; // [start, end] s of a seamless window (recorded loops carry wrap-around padding)
    if (L) { src.loopStart = L[0]; src.loopEnd = L[1]; }
    src.connect(f);
    src.start(ctx.currentTime, L ? L[0] + Math.random() * (L[1] - L[0]) * 0.9 : Math.random() * buf.duration * 0.9);
    if (fadeIn) f.gain.setTargetAtTime(1, ctx.currentTime, fadeIn);
    return { src, f };
  };
  let cur = voice(A.b[name], 0);
  g.gain.setTargetAtTime(o.vol ?? 1, ctx.currentTime, 0.1);
  const h = {
    name,
    cover(on) {
      if(!filter||covered===on)return;
      covered=on;
      filter.frequency.setTargetAtTime(on?(name==='heli'?1550:910):19500,ctx.currentTime,.22);
    },
    setPos(v) { if (p) setP(p, v); },
    setVol(v) { g.gain.setTargetAtTime(Math.max(0, v), ctx.currentTime, 0.06); },
    setRate(r) { rate = Math.max(0.05, r); cur.src.playbackRate.setTargetAtTime(rate, ctx.currentTime, 0.05); },
    swap(buf, t = 0.5) { const old = cur; cur = voice(buf, t); old.f.gain.setTargetAtTime(0, ctx.currentTime, t); try { old.src.stop(ctx.currentTime + t * 6); } catch {} },
    stop() { try { g.gain.setTargetAtTime(0, ctx.currentTime, 0.08); cur.src.stop(ctx.currentTime + 0.5); } catch {} A.loops.delete(h); },
  };
  A.loops.add(h);
  return h;
}
export function stopAllLoops() { resetPressure(A); A.stopVoice?.(); for (const h of [...A.loops]) h.stop(); }

export function updateListener(cam) {
  if (!A.on) return;
  const L = A.ctx.listener, p = cam.position; A.lpos = p;
  const f = cam.getWorldDirection(_fw), t = A.ctx.currentTime;
  if (L.positionX) {
    L.positionX.setValueAtTime(p.x, t); L.positionY.setValueAtTime(p.y, t); L.positionZ.setValueAtTime(p.z, t);
    L.forwardX.setValueAtTime(f.x, t); L.forwardY.setValueAtTime(f.y, t); L.forwardZ.setValueAtTime(f.z, t);
    L.upX.setValueAtTime(0, t); L.upY.setValueAtTime(1, t); L.upZ.setValueAtTime(0, t);
  } else { L.setPosition(p.x, p.y, p.z); L.setOrientation(f.x, f.y, f.z, 0, 1, 0); }
  followVoices(A);
}
const _fw = new THREE.Vector3();

// muffle (slow-mo / near explosion)
export function muffle(freq, tc = 0.15) { if (A.on) A.lp.frequency.setTargetAtTime(freq, A.ctx.currentTime, tc); }

// ---------- voice over ----------
export function playVO(id,radio=false,source=null) {
  return speak(A,id,radio,source);
}
export function playBark(id,pos) {fieldCall(A,id,pos);}
export async function loadAllVO(files) {
  return voiceBank(A,files,window.__VOICE_SECONDS);
}
export async function loadVO(id, arrayBuffer) {
  if (!A.on) return;
  try { A.voBuf[id] = await A.ctx.decodeAudioData(arrayBuffer); } catch (e) { console.warn('VO decode failed', id); }
}

// ---------- procedural music ----------
const M = { mode: 'off', step: 0, next: 0, layers: {}, target: {}, bpm: 145 };
const CH = [ // chord per bar: root freq + triad (semitones)
  [73.42, [0, 3, 7]], [73.42, [0, 3, 7]], [58.27, [0, 4, 7]], [65.41, [0, 4, 7]],
  [73.42, [0, 3, 7]], [73.42, [0, 3, 7]], [87.31, [0, 4, 7]], [65.41, [0, 4, 7]],
];
const OST = [0, 0, 12, 0, 0, 12, 0, 7, 0, 0, 12, 0, 3, 5, 7, 12];
const st = (f, s) => f * Math.pow(2, s / 12);
const MODES = {
  off: { pad: 0, ost: 0, drum: 0, brass: 0, choir: 0 },
  intro: { pad: 0.8, ost: 0.25, drum: 0.35, brass: 0, choir: 0 },
  fight: { pad: 0.55, ost: 0.85, drum: 0.85, brass: 0.25, choir: 0 },
  turret: { pad: 0.55, ost: 1, drum: 1, brass: 0.85, choir: 0.2 },
  bridge: { pad: 0.7, ost: 1, drum: 1, brass: 1, choir: 0.9 },
  silence: { pad: 0, ost: 0, drum: 0, brass: 0, choir: 0 },
  end: { pad: 0.65, ost: 0, drum: 0, brass: 0, choir: 0.55 },
};

function initMusic() {
  const ctx = A.ctx;
  for (const k of ['pad', 'ost', 'drum', 'brass', 'choir']) M.layers[k] = gain(0, A.music);
  // pad: detuned saws -> lowpass
  const padLP = ctx.createBiquadFilter(); padLP.type = 'lowpass'; padLP.frequency.value = 520; padLP.connect(M.layers.pad);
  M.padOsc = [];
  for (let v = 0; v < 4; v++) for (const det of [-7, 0, 7]) {
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.detune.value = det; o.frequency.value = 73.42;
    const g = gain(0.05); o.connect(g); g.connect(padLP); o.start(); M.padOsc.push({ o, v });
  }
  // choir: saws through formants
  const f1 = ctx.createBiquadFilter(); f1.type = 'bandpass'; f1.frequency.value = 720; f1.Q.value = 5;
  const f2 = ctx.createBiquadFilter(); f2.type = 'bandpass'; f2.frequency.value = 1150; f2.Q.value = 6;
  const cg = gain(1); f1.connect(cg); f2.connect(cg); cg.connect(M.layers.choir);
  M.choirOsc = [];
  for (let v = 0; v < 3; v++) for (const det of [-9, 4]) {
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.detune.value = det;
    const g = gain(0.09); o.connect(g); g.connect(f1); g.connect(f2); o.start(); M.choirOsc.push({ o, v });
  }
  M.noise = A.b.lp_noise;
  M.timer=setInterval(schedule,25);
}

// ---------- recorded music cues (sliced from the delivered track); falls back to procedural music
A.cues = {};
let watch;
// each mode lists cues in order of preference; the first one that is loaded plays (Part 5 cues fall back to the train score until delivered)
const CUEMAP = { intro: ['M_CHASE'], fight: ['M_TRAIN'], turret: ['M_TURRET'], bridge: ['M_BRIDGE'], end: ['M_END'], title: ['M_INTRO'],
  p5calm: ['M5_AWAKE', 'M_INTRO'], p5defend: ['M5_DEFEND', 'M_TRAIN'], p5jugg: ['M5_JUGG', 'M_TURRET'], p5loss: ['M5_LOSS'], p5final: ['M5_FINAL', 'M_BRIDGE'], p6end: ['M6_END', 'M_END'], credits: ['END_CREDITS'], p1dark: ['M5_AWAKE', 'M_INTRO'], p1fight: ['M1_BUILD', 'M5_DEFEND'], p2ride: ['M5_AWAKE', 'M_INTRO'], p2fight: ['M5_JUGG', 'M_TURRET'] };
const ONCE = new Set(['M_END', 'M5_LOSS', 'M6_END', 'END_CREDITS']);
let cue = null;
const tails = new Set();

// The title uses a separate, lightweight context. Do not let a suspended
// gameplay cue or an old crossfade bleed into the next chapter.
export function parkScore(){
  musicMode('off');
  if(!A.on)return;
  for(const c of tails)stopCue(c);
  const t=A.ctx.currentTime;
  for(const node of Object.values(M.layers)){
    node.gain.cancelScheduledValues(t);node.gain.setValueAtTime(0,t);
  }
}
export function enterScore(delay){
  if(!A.on||!delay)return;
  const p=A.scoreGate.gain,t=A.ctx.currentTime;
  p.cancelScheduledValues(t);p.setValueAtTime(0,t);
  p.setValueAtTime(0,t+delay);p.linearRampToValueAtTime(1,t+delay+.24);
}
// Recorded gunshots (CC0, The Free Firearm Sound Library, Still North Media / Ben Jaszczak): single shots cut from
// the 'Prepared SFX' takes (tools/slice_sfx.py). They replace the synthetic close/far layers per weapon class once decoded;
// the procedural mechanism clicks and the room/valley tails stay on top. Leading silence (encoder priming) is trimmed.
const REC = { // class -> [close prefix, gain, rate]
  m4: ['m4_c', 1.3, 1.0], ak: ['ak_c', 1.5, 1.0], ak12: ['ak_c', 1.4, 1.05], smg: ['smg_c', 1.6, 1.0], pistol: ['pistol_c', 1.3, 1.0],
  saiga: ['shot_c', 1.9, 1.0], ubsg: ['shot_c', 1.6, 1.06], svd: ['heavy_c', 1.9, 1.0], pkm: ['heavy_c', 1.7, 1.07],
};
const RECF = { rifle: ['rifle_f', 'rifle_f2'], smg: ['smg_f'], shotgun: ['shot_f'], heavy: ['heavy_f'], pistol: ['pistol_f'] };
function trimLead(buf) {
  const d = buf.getChannelData(0); let i = 0; while (i < d.length && Math.abs(d[i]) < 0.02) i++;
  i = Math.max(0, i - 48); if (i < 16) return buf;
  const out = A.ctx.createBuffer(buf.numberOfChannels, buf.length - i, buf.sampleRate);
  for (let c = 0; c < buf.numberOfChannels; c++) out.getChannelData(c).set(buf.getChannelData(c).subarray(i));
  return out;
}
export async function loadSFX(map) {
  if (!A.on || !map || !A.gun) return 0;
  const got = {}, raw = {};
  await Promise.all(Object.entries(map).map(async ([id, b64]) => {
    try { const b = await A.ctx.decodeAudioData(bytes64(b64)); if (isFoley(id)||/^(wind|railbed|rotorcraft|knockcode|windowpane|stall|flypast|overhead)/.test(id)) raw[id] = b; else got[id] = trimLead(b); }
    catch (e) { console.warn('sfx decode failed', id); }
  }));
  const pre = (p) => Object.keys(got).filter((k) => k.startsWith(p) && /^\d+$/.test(k.slice(p.length))).sort().map((k) => got[k]);
  for (const [cls, [p, g, r]] of Object.entries(REC)) { const L = pre(p); if (L.length && A.gun[cls]) { A.gun[cls].close = L; A.gun[cls].g = g; A.gun[cls].r = r; } }
  for (const [k, ps] of Object.entries(RECF)) { const L = ps.flatMap(pre); if (L.length) A.far[k] = L; }
  A.farG = 1.45;
  const hv = pre('heavy_c'); if (hv.length) A.b.dshk_rec = hv;
  // reload foley per family (AR-15 / AK-47 / 1911 masters): magout_*, magin_*, bolt_*, rack_ak
  for (const f of ['ar', 'ak', 'pistol']) for (const s of ['magout', 'magin', 'bolt']) { const L = pre(`${s}_${f}`); if (L.length) A.b[`${s}_${f}`] = L; }
  { const L = pre('rack_ak'); if (L.length) A.b.rack_ak = L; }
  // recorded crashes / explosions (CC0 OpenGameArt layers, tools/make_impacts.py): crash_h* heavy (helicopter, train car
  // or bridge span onto the ice), crash_m* medium (snowmobile rollover, a car tipping off the lip), expl* explosions,
  // tear* the bridge span shearing off its piers
  { const L = pre('crash_h'); if (L.length) A.b.crash_big = L; }
  { const L = pre('crash_m'); if (L.length) A.b.crash = L; }
  { const L = pre('expl'); if (L.length) A.b.explosion = L; }
  { const L = pre('tear'); if (L.length) A.b.tear = L; }
  // recorded footsteps (CC0 Kenney / OpenGameArt recordings + layers, tools/make_steps.py): st_<surface><n>; the synthesized
  // banks built in buildGunBank stay in place for any surface whose files did not decode
  for (const s of Object.keys(A.steps)) { const L = pre('st_' + s); if (L.length) A.steps[s] = L; }
  if (raw.wind_rec0) { // real wind, 24 s seamless window inside 0.3 s wrap-around padding; cross-faded in under the running loop
    const w = raw.wind_rec0; w._loop = [0.15, 24.15]; A.b.wind = w;
    if (A.windLoop && A.windLoop.swap) A.windLoop.swap(w, 0.8);
  }
  installFoley(A,raw);
  // Train tracks, freight hoist, road engines and rotor wash are independent.
  for (const [name,buf] of [['track',raw.railbed0],['heli',raw.rotorcraft0]]) {
    if (!buf || buf.duration < 4.65) continue;
    buf._loop=[.15,4.65]; A.b[name]=buf;
    for (const h of A.loops) if(h.name===name) h.swap(buf,.44);
  }
  for(const name of ['stall','flypast','overhead'])if(raw[name+'0'])A.b[name]=raw[name+'0'];
  if(raw.windowpane0) A.b.glass=raw.windowpane0;
  if(raw.knockcode0) A.b.knocks=raw.knockcode0;
  A.recorded = Object.keys(got).length + Object.keys(raw).length;
  return A.recorded;
}
export async function loadMusic(map) {
  if (!A.on || !map) return 0;
  let n = 0;
  if(Object.keys(map).some(id=>id.startsWith('WATCH_')))
    watch=watchBank(A.ctx,A.cues,map,bytes64);
  await Promise.all(Object.entries(map).map(async ([id, b64]) => {
    if(id.startsWith('WATCH_'))return;
    try {
      const buf=await A.ctx.decodeAudioData(bytes64(b64));
      if(id.startsWith('SWELL_'))(A.stings??={})[id.substring(6)]=buf;
      else {A.cues[id]=buf;n++;}
    } catch (e) { console.warn('music decode failed', id); }
  }));
  A.musicReady=true;
  if(n&&M.timer!=null){
    // The recorded score has taken over. Stop the silent fallback synth
    // after its release tail instead of scheduling more notes every 25 ms.
    clearInterval(M.timer);M.timer=null;
    for(const {o} of [...M.padOsc,...M.choirOsc])o.stop(A.ctx.currentTime+1.5);
  }
  if (n && M.mode && M.mode !== 'off') { const m = M.mode; M.mode = ''; musicMode(m); }
  return n;
}
const CUE_LEAD=.03;
export function epilogueTime(){
  if(A.ctx?.state!=='running'||A.creditsStart==null||!A.musicReady||!A.cues?.END_CREDITS)return null;
  return A.ctx.currentTime-A.creditsStart-CUE_LEAD;
}
export function seekEpilogue(offset){
  if(!A.on||!A.ctx)return;
  A.creditsStart=A.ctx.currentTime-offset;
  if(!A.musicReady||!A.cues?.END_CREDITS)return;
  if(offset>=A.cues.END_CREDITS.duration){musicMode('off');return;}
  playCue('END_CREDITS',true,offset);
}
function stopCue(c){
  tails.delete(c); clearTimeout(c.timer);
  c.stop();
}
function retireCue(fast){
  if(!cue)return;
  const c=cue,t=A.ctx.currentTime;
  cue=null;
  c.unschedule?.();
  c.g.gain.cancelScheduledValues(t);
  c.g.gain.setTargetAtTime(0,t,fast?.05:.6);
  tails.add(c); c.timer=setTimeout(()=>stopCue(c),fast?400:4000);
}
function playCue(id, fast, offset) {
  // An explicit seek to zero must also restart a cue that ran ahead.
  if (offset===undefined && cue && cue.id === id && !cue.ended) return;
  offset ??= 0;
  const ctx = A.ctx, t = ctx.currentTime;
  retireCue(fast);
  A.scoreName=id;
  const buf = id && A.cues[id]; if (!buf) return;
  const g = gain(0, A.musicCue); g.gain.setTargetAtTime(1, t, ONCE.has(id) ? 0.2 : 0.5);
  const once = ONCE.has(id), srcs = [];
  let next = t + CUE_LEAD;
  const sched = () => {
    while (next < ctx.currentTime + 1.2) {
      const s = ctx.createBufferSource(); s.buffer = buf; s.connect(g); s.start(next,offset); srcs.push(s);
      if (srcs.length > 4) srcs.shift();
      next = once ? Infinity : next + buf.duration - 0.03;
    }
  };
  sched();
  const iv = once ? 0 : setInterval(sched, 250);
  cue = { id, g, stop() { clearInterval(iv); for (const s of srcs) { try { s.stop(); } catch {} } g.disconnect(); } };
  if(once) {
    const active=cue;
    srcs[0].onended=()=>{active.ended=true;g.disconnect();};
  }
}

export function watchMusic(phase,wave=1){
  if(!A.on)return;
  const song=watchTrack(phase,wave);
  if(cue?.id===song.id&&cue.wave===wave)return;
  retireCue(true);
  // A delayed loadMusic() may finish mid-wave. Neither campaign score
  // (recordings or fallback) should start over the defense score.
  M.mode='off'; A.creditsStart=null;
  for(const node of Object.values(M.layers))node.gain.setTargetAtTime(0,A.ctx.currentTime,.05);
  mixMode(A,'watch');
  watch??=watchBank(A.ctx,A.cues,{},bytes64);
  cue=watch.start(song,wave,A.musicCue);
  A.scoreName=cue.id;
}

export function musicMode(mode) {
  if (!A.on) return;
  if(cue?.wave!=null){retireCue(true);watch?.clear();A.scoreName=null;}
  mixMode(A,mode);
  if(mode==='credits') A.creditsStart ??= A.ctx.currentTime;
  else A.creditsStart=null;
  if (A.musicReady && Object.keys(A.cues).length) {
    M.mode = mode;
    for (const k of Object.keys(M.layers)) M.layers[k].gain.setTargetAtTime(0, A.ctx.currentTime, 0.2);
    const id = (CUEMAP[mode] || []).find((k) => A.cues[k]) || null;
    if (id && cue && cue.id === id && !ONCE.has(id)) return; // already playing
    if(id==='END_CREDITS')seekEpilogue(Math.max(0,A.ctx.currentTime-A.creditsStart));
    else playCue(id, mode === 'silence');
    return;
  }
  M.mode = mode;
  const tgt = MODES[mode] || MODES.off;
  const t = A.ctx.currentTime;
  for (const k of Object.keys(M.layers)) M.layers[k].gain.setTargetAtTime(tgt[k], t, mode === 'silence' ? 0.05 : 1.2);
  if (M.next < t) M.next = t + 0.05;
}

function schedule() {
  if (!A.on || A.ctx.state !== 'running') return;
  const ctx = A.ctx, sp = 60 / M.bpm / 4;
  if (M.next < ctx.currentTime - 0.2) M.next = ctx.currentTime + 0.02;
  const tgt = MODES[M.mode] || MODES.off;
  while (M.next < ctx.currentTime + 0.15) {
    const s = M.step % 16, bar = Math.floor(M.step / 16) % CH.length, t = M.next;
    const [root, tri] = CH[bar];
    if (s === 0) {
      M.padOsc.forEach(({ o, v }) => o.frequency.setTargetAtTime(st(root * 2, v < 3 ? tri[v] : 12), t, 0.08));
      M.choirOsc.forEach(({ o, v }) => o.frequency.setTargetAtTime(st(root * 4, tri[v]), t, 0.2));
    }
    if (tgt.ost > 0.01) note(t, st(root * 2, OST[s]), 0.13);
    if (tgt.drum > 0.01) {
      const hard = tgt.drum > 0.6;
      if ([0, 6, 8, 11].includes(s) || (hard && [3, 14].includes(s)) || (M.mode === 'bridge' && [12, 13, 15].includes(s))) taiko(t, s === 0 ? 1 : 0.7, M.mode === 'bridge' && s > 11 ? 70 : 52);
      if (hard && (s === 4 || s === 12)) snare(t);
      if (hard && s % 2 === 0) hat(t);
    }
    if (tgt.brass > 0.01 && (s === 0 || (s === 10 && bar % 2 === 1))) brass(t, root, tri);
    M.next += sp; M.step++;
  }
}
function note(t, f, dur) {
  const ctx = A.ctx, o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 3; lp.frequency.setValueAtTime(2200, t); lp.frequency.exponentialRampToValueAtTime(260, t + dur);
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(lp); lp.connect(g); g.connect(M.layers.ost); o.start(t); o.stop(t + dur + 0.02);
}
function taiko(t, v, f0) {
  const ctx = A.ctx, o = ctx.createOscillator(); o.type = 'sine';
  o.frequency.setValueAtTime(f0 * 2.4, t); o.frequency.exponentialRampToValueAtTime(f0, t + 0.12);
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.9 * v, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
  o.connect(g); g.connect(M.layers.drum); o.start(t); o.stop(t + 0.6);
  const n = ctx.createBufferSource(); n.buffer = M.noise; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
  const ng = ctx.createGain(); ng.gain.setValueAtTime(0.25 * v, t); ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
  n.connect(lp); lp.connect(ng); ng.connect(M.layers.drum); n.start(t, Math.random() * 0.5); n.stop(t + 0.15);
}
function snare(t) {
  const ctx = A.ctx, n = ctx.createBufferSource(); n.buffer = M.noise;
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1900; bp.Q.value = 0.8;
  const g = ctx.createGain(); g.gain.setValueAtTime(0.35, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
  n.connect(bp); bp.connect(g); g.connect(M.layers.drum); n.start(t, Math.random() * 0.5); n.stop(t + 0.2);
}
function hat(t) {
  const ctx = A.ctx, n = ctx.createBufferSource(); n.buffer = M.noise;
  const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 7000;
  const g = ctx.createGain(); g.gain.setValueAtTime(0.06, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
  n.connect(hp); hp.connect(g); g.connect(M.layers.drum); n.start(t, Math.random() * 0.5); n.stop(t + 0.05);
}
function brass(t, root, tri) {
  const ctx = A.ctx, lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 1.5;
  lp.frequency.setValueAtTime(350, t); lp.frequency.linearRampToValueAtTime(2400, t + 0.06); lp.frequency.exponentialRampToValueAtTime(500, t + 0.7);
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.8);
  lp.connect(g); g.connect(M.layers.brass);
  for (const s of [0, tri[1], tri[2], 12]) for (const det of [-8, 8]) {
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = st(root * 4, s); o.detune.value = det;
    o.connect(lp); o.start(t); o.stop(t + 0.85);
  }
}

if (typeof window !== 'undefined') { window.__A = A; window.__play = play; window.__impactSnd = impactSnd; window.__footstep = footstep; } // test hooks
