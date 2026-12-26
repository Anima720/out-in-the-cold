import { SPAN_DISTANCE } from './track14.js';
import { G, THREE, rr, clamp, damp, smooth, pick, reseed, angDiff } from './core.js';
import { input, hit } from './input.js';
import { roadLamp, pulseLamp, detachLamp } from './repair-lamp.js';
import { gorge, groundY } from './physics.js';
import { W, buildGorge, clearGorge, rebuildChunks } from './world.js';
import { T, buildTrain, setInvWalls, DECK, GUN_PIVOT, CAB_DOOR, CAB, cabDoor, cabKnob, deckY } from './train.js';
import { clearHumans, J } from './humans.js';
import { Enemy, Mate, spawnTrainEnemies, mateFollow, TOK, laneMove } from './ai.js';
import { Sled, Hind, fireRocket, clearVehicles, explodeAt } from './vehicles.js';
import { clearFX } from './fx.js';
import { clearNades } from './grenade.js';
import { P, resetPlayer, mount, jumpOff } from './player.js';
import { play, playVO, playBark, musicMode, muffle, A, loop, stopAllLoops } from './audio.js';
import { HUD } from './hud.js';

// ---- dialogue (ids match the voice-over file names)
import { LINES } from './speech-script.js';
import { queueLine, nextLine } from './dialogue-cues.js';
export { LINES };

export const D = { phase: '', t: 0, rt: 0, ck: 0, q: [], cur: null, f: {}, timers: [], slow: null };

export function say(id,delay=0,stillRelevant=null) {
  queueLine(D,id,delay,stillRelevant);
  A.preloadVoice?.(id);
}
function speaker(actor){
  if(actor==='TRUCK')return D.truck?.h;
  if(actor==='GRINCH')return D.grinch?.h;
  if(actor==='克拉辛')return D.p5?.officer;
  return null;
}
export function clearDialogue(){
  D.q.length=0; D.cur=null; HUD.say(null);
  A.stopVoice?.();
}
export function after(sec, fn) { D.timers.push({ at: D.t + sec, fn }); }
export function afterReal(sec, fn) { D.timers.push({ atR: D.rt + sec, fn }); }

function updateDialogue() {
  if (D.cur && (D.rt > D.cur.end || speaker(LINES[D.cur.id]?.[0])?.alive===false)) { D.cur = null; HUD.say(null); }
  if (!D.cur && D.q.length && D.rt >= D.q[0].at) {
    const cue=nextLine(D); if(!cue)return;
    const { id } = cue;
    const L = LINES[id];
    const words = L[1].split(/\s+/).length;
    const vo = playVO(id, !!L[3], speaker(L[0]));
    const dur = vo || Math.max(1.7, 0.7 + words * 0.36);
    D.cur = { id, end: D.rt + dur + (id==='P5_KRAS_02'?.12:.27) };
    HUD.say(L[0], L[2], !!L[3]);
    if (G.onLine) G.onLine(id);
  }
}

let barkT = -9;
G.bark = (id, pos, force) => {
  if (D.phase==='north'||D.phase==='p5'&&D.p5?.ph==='finale')return;
  if (!force && D.rt - barkT < 2.5) return;
  barkT = D.rt; playBark(id, pos);
};

// ---------- checkpoints ----------
function clearAll() {
  if (G.leavePart5) G.leavePart5();
  if (G.leaveCave) G.leaveCave();
  G.groundFn = null; G.lvl = 2;
  clearHumans(); clearVehicles(); clearFX(); clearNades();
  G.enemies.length = 0; G.mates.length = 0; TOK.n = 0;
  G.boxes.length = 0;
  buildTrain();
  T.dshk.yaw.rotation.y = Math.PI; T.dshk.pitch.rotation.x = 0;
  gorge.active = false; gorge.broken = false; gorge.D = 1e9; gorge.span0 = 0; gorge.span1 = 30;
  clearGorge();
  W.fogTarget = W.fogDensity = 0.0115;
  G.s = 0; rebuildChunks();
  clearDialogue(); barkT=-9; D.timers.length = 0; D.f = {}; D.slow = null;
  G.timeScale = 1; HUD.setSlowmo(false); HUD.say(null); HUD.setPrompt(null); HUD.setMarker(null);
  muffle(20000, 0.05);
  G.lastShotT = -9;
  if (D.screech) { D.screech.stop(); D.screech = null; }
}

function makeMates() {
  const t = new Mate('TRUCK', 'head_truck', [0.12, 2.5]);
  const g = new Mate('GRINCH', 'head_grinch', [-0.12, 5]);
  D.truck = t; D.grinch = g;
  return [t, g];
}

export function startCheckpoint(k) {
  G.resetCombat?.();
  if (G.saveCk) G.saveCk(k);
  if ([30,31,40,41].includes(k)) return G.startColdRoad(k);
  if (k >= 10 && G.startCave) return G.startCave(k);
  if (k >= 4 && G.startPart5) return G.startPart5(k);
  reseed(1000 + k);
  clearAll(); HUD.clearScene();
  D.ck = k; D.t = 0; D.rt = 0;
  G.state = 'play'; G.paused = false;
  const [t, g] = makeMates();
  if (k === 0) {
    G.v = 1.2; G.vTarget = 5.2; G.vRate = 0.25;
    resetPlayer(new THREE.Vector3(3.3, 0, 47), 0);
    t.place(2.5, 37.5); g.place(4.1, 40);
    for (const m of [t, g]) { m.mode = 'run'; m.speed = 0; }
    spawnTrainEnemies(999);
    setInvWalls(false);
    D.phase = 'board';
    HUD.fade(1, 0); setTimeout(() => HUD.fade(0, 2.5), 50);
    after(1.0, () => HUD.locCard(['铁马', '西伯利亚 · 钻石矿运矿支线 · 06:12', '“睡魔” 军士长 · 三角洲部队 · Metal 0-1', '“弃于寒冬” · 第三部分']));
    musicMode('intro');
    say('SAND_01', 0.8); say('GRIN_01', 3.6);
    after(1.4, () => { HUD.objective('追上列车'); HUD.setMarker(new THREE.Vector3(0.8, DECK + 0.6, 31.5), ''); });
    if (!G.keepStats) G.stats = { shots: 0, hits: 0, kills: 0, deaths: G.stats.deaths || 0, t0: G.real };
    G.keepStats = false;
  } else if (k === 1) {
    G.v = 10; G.vTarget = 13; G.vRate = 0.8;
    resetPlayer(new THREE.Vector3(0, DECK, 27.5), 0);
    t.place(0.12, 29.5); g.place(0, 31);
    for (const m of [t, g]) m.mode = 'follow';
    spawnTrainEnemies(999);
    enterCars(true);
  } else {
    G.v = 22; G.vTarget = 22;
    resetPlayer(new THREE.Vector3(0, DECK, -44), 0);
    t.place(0.9, -40.2);
    t.mode = 'hold';
    g.place(CAB.stand.x, CAB.stand.z, CAB.floor); g.h.yaw = 0; cabScript(g, 'ctl'); T.cab.leverK = 1; T.cab.doorT = 1; cabDoor(true);
    setInvWalls(true);
    T.dshk.yaw.rotation.y = 0;
    P.canMount = true; mount();
    if (k === 2) enterTurret(true);
    else { enterTurret(true, true); enterBridge(); }
  }
  HUD.show(true);
}

// ---------- phases ----------
function enterCars(fromCk) {
  D.phase = 'cars'; D.ck = Math.max(D.ck, 1); G.saveCk?.(D.ck); D.phaseT = 0;
  setInvWalls(true);
  G.vTarget = 13; G.vRate = 0.8;
  HUD.objective('向车头推进'); HUD.setMarker(new THREE.Vector3(0, DECK + 1.2, -46.6), '');
  say('SAND_02', fromCk ? 0.6 : 1.0);
  musicMode('fight');
  for (const m of G.mates) { if (!m.arc && m.h.pos.y > 1.0) m.mode = 'follow'; }
  for (const e of G.enemies) if (e.kind === 'gunner' && e.h.alive) { e.wake(); e.t = 1.2; } // the DShK opens up as soon as we are aboard
}

// teammates still on the ground sprint alongside and jump onto the rear car
const SLOTS = [[2.0, 29.0, 2.0], [2.0, 30.6, 4.5]];
function mateBoard() {
  [D.truck, D.grinch].forEach((m, i) => {
    if (!m || m.arc || m.h.hidden) return;
    if ((m.mode === 'follow' || m.mode === 'hold') && m.h.pos.y < 1.0) m.mode = 'run'; // safety: never fight from under the train
    if (m.mode !== 'run') return;
    const [x, z, start] = SLOTS[i];
    if (D.phase === 'board' && D.t < start) { m.speed = 0; return; }
    m.speed = D.phase === 'board' ? 3.4 : 6; m.target.set(x, 0, z);
    if (Math.hypot(m.h.pos.x - x, m.h.pos.z - z) < 0.8) {
      m.mode = 'jump'; m.jumpTo([0.4, -0.2][i], DECK, z - 2.5, 0.5, 0.7);
      m.onArcDone = () => { m.mode = 'follow'; if (m === D.truck && D.phase === 'board') say('TRUCK_01', 0.3); };
    }
  });
}

function enterClear() {
  D.phase = 'clear'; D.f.clearT = D.t;
  say('SAND_03', 0.8);
  D.truck.offs = [0.9, 1.5];
}

// ---------- Grinch takes the engine: walks the centre lane, round the gun ring, opens the cab door, drives ----------
function stepTo(h, x, z, sp, dt) { // straight walk on the deck / cab floor (y follows the floor, steps up into the cab)
  const dx = x - h.pos.x, dz = z - h.pos.z, d = Math.hypot(dx, dz);
  if (d < 0.04) { h.vel.set(0, 0, 0); return true; }
  const v = Math.min(sp, d * 4 + 0.4), k = Math.min(1, (v * dt) / d);
  h.pos.x += dx * k; h.pos.z += dz * k; h.vel.set((dx / d) * v, 0, (dz / d) * v);
  h.yaw += clamp(angDiff(h.yaw, Math.atan2(-dx, -dz)), -9 * dt, 9 * dt);
  const ty = deckY(h.pos.x, h.pos.z, h.pos.y + 0.05); h.pos.y += (ty - h.pos.y) * Math.min(1, dt * 14);
  return false;
}
const CAB_IN = [[0.95, -51.35], [0.82, -52.8], [0.32, -53.9], [0.32, -55.22], [0.78, -55.2]];
const CAB_OUT = [[0.32, -55.22], [0.32, -53.9], [0.82, -52.8], [0.88, -51.3], [1.3, -50.4]];
function cabScript(g, from = 'lane') {
  const h = g.h, C = { st: from, t: 0, i: 0, push: false, brake: false };
  g.cab = C; g.mode = 'cab'; g.noCrowd = from !== 'lane';
  g.custom = (dt) => {
    if (!h.alive) return;
    C.t += dt; h.crouchT = 0;
    switch (C.st) {
      case 'lane': h.aimTarget = 0.2; h.noWeapon = false; if (laneMove(h, 1.3, -44.3, 5.2, dt)) { C.st = 'ring'; g.noCrowd = true; } break;
      case 'ring': h.aimTarget = 0.2; if (stepTo(h, 1.3, -50.7, 4.6, dt)) { C.st = 'door'; C.t = 0; } break;
      case 'door': // reach for the handle and swing the door in
        stepTo(h, 0.98, -51.3, 2.2, dt); h.yaw += clamp(angDiff(h.yaw, 0), -6 * dt, 6 * dt); h.aimTarget = 0;
        if (C.t > 0.3 && !T.cab.doorOpen) { cabDoor(true); play('bolt', { pos: CAB_DOOR, vol: 0.6, ref: 4 }); play('clang', { pos: CAB_DOOR, vol: 0.3, ref: 3, rate: 1.3 }); }
        if (C.t > 0.8) { C.st = 'in'; C.i = 1; }
        break;
      case 'in': h.aimTarget = 0;
        if (stepTo(h, CAB_IN[C.i][0], CAB_IN[C.i][1], 2.4, dt) && ++C.i >= CAB_IN.length) { C.st = 'ctl'; C.t = 0; if (g.onCab) { const f = g.onCab; g.onCab = null; f(); } }
        break;
      case 'ctl': // at the controls: left hand on the big lever, right hand on the brake valve, eyes on the line
        h.vel.set(0, 0, 0); h.noWeapon = true; h.aimTarget = 0;
        h.yaw += clamp(angDiff(h.yaw, 0), -5 * dt, 5 * dt);
        h.pos.x += (CAB.stand.x - h.pos.x) * Math.min(1, dt * 4); h.pos.z += (CAB.stand.z - h.pos.z) * Math.min(1, dt * 4);
        h.grips = h.grips || { R: new THREE.Vector3(), L: new THREE.Vector3() };
        cabKnob('lever', h.grips.L); cabKnob('brake', h.grips.R);
        h.aim.set(Math.sin(C.t * 0.37) * 0.3, -0.1, -1).normalize();
        if (C.push) T.cab.leverK = Math.min(1, T.cab.leverK + dt / 1.1);
        if (C.brake) { T.cab.leverK = Math.max(0, T.cab.leverK - dt * 2.5); T.cab.brakeK = Math.min(1, T.cab.brakeK + dt / 0.45); }
        break;
      case 'out': // bail out of the cab back onto the gun car
        h.grips = null; h.noWeapon = false; h.aimTarget = 0.1;
        if (stepTo(h, CAB_OUT[C.i][0], CAB_OUT[C.i][1], 3.8, dt) && ++C.i >= CAB_OUT.length) { C.st = 'wait'; g.noCrowd = false; }
        break;
      case 'wait': h.vel.set(0, 0, 0); h.yaw += clamp(angDiff(h.yaw, -Math.PI / 2), -6 * dt, 6 * dt); h.aimTarget = 0.2; h.aim.set(1, -0.2, -0.3).normalize(); break;
    }
  };
}

function enterTurret(fromCk, quiet) {
  D.phase = 'turret'; D.ck = Math.max(D.ck, 2); G.saveCk?.(D.ck); D.turretT = 0;
  P.canDismount = true;
  HUD.objective('击退追兵，打下雌鹿直升机'); HUD.setMarker(null);
  musicMode('turret');
  D.truck.mode = 'hold'; D.truck.target.set(0.95, 0, -40.0);
  if (!quiet) {
    say('TRUCK_03', 1.0);
    after(2.0, () => { new Hind(); });
    say('KRAS_01', 7);
    say('SAND_05', 11);
  } else new Hind();
  D.sledT = fromCk ? 4 : 6; D.sledSide = 1; D.wave = 0;
}

// DShK section: snowmobiles arrive in waves on BOTH sides (some come up from ahead), staggered so they don't stack
const WAVES = [[2, 1], [1, 2], [2, 2], [2, 2], [3, 2], [2, 3]];
function sledWave() {
  const w = WAVES[Math.min(D.wave, WAVES.length - 1)], first = D.wave % 2 ? 1 : -1;
  let k = 0;
  for (const side of [first, -first]) {
    const n = w[side === first ? 0 : 1], offs = [rr(-8, -5), rr(1, 4), rr(8, 11)];
    for (let i = 0; i < n; i++, k++) {
      const ahead = D.wave > 0 && i === 1;
      after(k * 0.9, () => {
        if (D.phase !== 'turret') return;
        new Sled(side, ahead ? rr(-175, -160) : rr(95, 125), { offs: offs[i], lane: i === 2 ? 11.5 : i ? 9.5 : 7.8, noGunner: i === 2 && Math.random() < 0.5 });
      });
    }
  }
  if (D.wave > 0 && !D.cur && D.q.length === 0) say(D.wave >= 3 ? 'TRUCK_07' : first < 0 ? 'GRIN_06' : 'TRUCK_08', 1.5);
  D.wave++;
}

function enterBridge() {
  D.phase = 'bridge'; D.ck = 3; G.saveCk?.(D.ck); D.bridgeT = 0;
  const h = G.hind;
  if (h) { h.state = 'retreat'; h.stT = 0; h.hp = Math.min(h.hp, h.maxHp * 0.4); }
  gorge.D = G.s + 70 + 640; gorge.active = true; gorge.broken = false; gorge.span0 = 0; gorge.span1 = 30; // the near span gets blown
  buildGorge();
  const lamp=roadLamp(W.root);
  lamp.visible=false;
  D.lamp=lamp;
  W.fogTarget = 0.0042;
  HUD.objective('坚持住');
  musicMode('bridge');
}

function edgeDist(z) { return z - (G.s - gorge.D); } // >0 while the gorge edge is still ahead of z

const _sp = new THREE.Vector3();
const spanZ = (u) => G.s - gorge.D - (gorge.span0 + (gorge.span1 - gorge.span0) * u); // train-frame z along the blown span
function bridgeHit() {
  if (gorge.broken) { return; }
  gorge.broken = true; D.f.hitT = D.t;
  const ms = W.midSpan; ms.userData.falling = true; ms.userData.vy = 1.5; ms.userData.av = 0.3; ms.userData.az = 0.07;
  [[0, 0.15, 4.2, 0], [1.6, 0.45, 3.2, 0.14], [-1.8, 0.75, 2.8, 0.3], [0.5, 0.05, 2.4, 0.45], [2.5, 0.3, 3.0, 0.7]].forEach(([x, u, sz, dl]) =>
    after(dl, () => { const p = new THREE.Vector3(x, 1.5, spanZ(u)); explodeAt(p, sz, 1, 0, { noPlayerDmg: true, wind: 0.6 }); G.fx.flash(p, 0xffa050, 60, 40, 0.15); }));
  P.addShake(0.6);
  after(0.35, () => play('tear', { pos: new THREE.Vector3(0, 0, spanZ(0.4)), vol: 1.4, ref: 30, roll: 0.5, rev: 0.6 }));
  D.f.brakeAt = D.rt + 0.9;
  HUD.objective(D.f.side ? '抓稳了' : '到右侧车边，准备跳车');
  musicMode('bridge');
  say('GRIN_07', 0.7); say('TRUCK_09', 1.2);
  const g = D.grinch;
  if (g && g.cab) { after(0.5, () => { if (g.cab) g.cab.brake = true; }); after(1.6, () => { if (g.cab && g.cab.st === 'ctl') { g.cab.st = 'out'; g.cab.i = 0; } }); }
}

function mateJump(m, delay) {
  if (m.custom && m.cab && m.cab.st === 'ctl') { m.cab.st = 'out'; m.cab.i = 0; } // still at the controls: get out first
  after(delay, () => {
    if (m.custom) { m.custom = null; m.cab = null; m.h.grips = null; m.h.noWeapon = false; m.noCrowd = false; }
    // land on solid ground: in the train frame the lip moves back at G.v during the 0.9 s arc
    const z = Math.max(m.h.pos.z + rr(-0.5, 1.5), G.s - gorge.D - gorge.span0 + G.v * 0.95 + 3.5);
    m.mode = 'jump'; m.noCrowd = true;
    m.jumpTo(rr(5.5, 7.5) * (m === D.grinch ? 1 : 1.1), 0, z, 0.9, 1.5);
    m.onArcDone = () => { m.mode = 'ground'; m.target.copy(m.h.pos); m.h.crouchT = 1; m.noCrowd = false; };
  });
}

function doJump() {
  D.f.jumped = true; D.f.jumpOpen = false;
  if (D.screech) { D.screech.stop(); D.screech = null; }
  if (P.pos.z < CAB.z1 + 0.1 && P.pos.y > 1.6) { P.pos.x = 1.75; P.pos.y = Math.max(P.pos.y, 2.4); } // out through the cab side window
  jumpOff(); setInvWalls(false);
  HUD.show(false);HUD.root.classList.add('letterbox');
  // keep the landing on this side of the lip: the jumper carries the train's speed relative to the ground
  const e = edgeDist(P.pos.z), fwd = clamp((e - 3.0) / 0.8, 0, G.v + 2); // aim to come to rest ~2.5 m short of the lip
  P.vel.z = G.v - fwd;
  P.autoLook = { target: new THREE.Vector3(0, -4, G.s - gorge.D - 6), rate: 1.4 }; D.f.lookEdge = true;
  HUD.setPrompt(null); HUD.objective(null);
  D.slow = { t: 0.25, hold: 1.9, out: 1.3, k: 0.3 };
  HUD.setSlowmo(true);
  musicMode('silence'); muffle(900, 0.1);
}

G.onJumpLand = () => {
  P.autoLook = { target: new THREE.Vector3(-1, -1.5, G.s - gorge.D - 6), rate: 2.0 };
  P.lockLook = true;
  D.f.landed = true; D.landT = D.t; D.landRT = D.rt;
  // Stop in the snow. The camera follows the crew without advancing the player.
  P.prone=true;P.getUp=true;
  P.vel.z=Math.max(P.vel.z,-Math.sqrt(Math.max(0,edgeDist(P.pos.z)-1.4)*36));
  const x=P.pos.x+7.8, z=Math.max(G.s-gorge.D+2.1,P.pos.z-2.1);
  D.lamp.position.set(x,groundY(x,z)-.08,z-G.s);
  D.lamp.rotation.y=-1.41;
  D.lamp.visible=true;
};

G.onCarFall = (c) => {
  if (c.type === 'loco') { G.vTarget = 7.5; G.vRate = 3.2; } // the rest of the train grinds over the lip car by car
  if (c.type === 'loco') { play('horn', { pos: new THREE.Vector3(0, 4, c.z0), vol: 0.9, ref: 30, noSlow: true }); play('crash', { pos: new THREE.Vector3(0, 1, c.z0), vol: 1.2, ref: 20, noSlow: true }); }
  else play('crash', { pos: new THREE.Vector3(0, 1, c.z0), vol: 0.7, ref: 14 });
  if (!D.f.jumped && P.pos.z >= c.z0 - 0.6 && P.pos.z <= c.z1 + 0.6) D.f.doomT = D.t + 0.4; // still aboard this car: it goes over with you
};
G.onCarLand = (c) => {
  const p = new THREE.Vector3(0, gorge.iceY + 1, c.group.position.z);
  G.fx.splash(p, c.type === 'loco' ? 1.6 : 1.1);
  if (c.type === 'loco') G.fx.explosion(p.clone().setY(p.y + 2), 2.2, { wind: 1 });
  play('crash_big', { pos: p, vol: 1.6, ref: 40, roll: 0.5, rev: 0.6 });
  play('icecrack', { pos: p, vol: 1.4, ref: 40, roll: 0.5, rev: 0.5 });
  P.addShake(0.35);
  D.lastCarLand = D.t;
};
G.onSpanLanded = () => {
  const p = new THREE.Vector3(0, gorge.iceY + 2, spanZ(0.5));
  G.fx.splash(p, 2.0); play('crash_big', { pos: p, vol: 1.7, ref: 50, roll: 0.5, rev: 0.6, rate: 0.85 }); play('icecrack', { pos: p, vol: 1.5, ref: 50, roll: 0.5 });
};
G.onBridgeHit = () => bridgeHit();
G.onMount = () => { if (D.phase === 'gunready' || D.phase === 'clear') { HUD.setPrompt(null); enterTurret(false); } };
G.onHindHurt = () => {};
G.onPlayerShot = () => { G.lastShotT = G.t; };
G.onPlayerDeath = () => {
  afterReal(2.2,()=>G.north?
    fail('救援中断',G.north.zone==='pump'?'等蒸汽消散再穿行，贴墙绕开排气口。':'沿着亮灯的路标前进。'):
    fail('你阵亡了。', '提示：躲到掩体后面，等画面边缘的红色褪去再出来。'));
  musicMode('silence');
};
G.onNearBlast = (d) => { muffle(500, 0.05); play('ring', { vol: 0.35 * (1 - d / 6), noSlow: true, rev: 0 }); afterReal(1.6, () => { if (!D.slow) muffle(20000, 0.6); }); };

// a line from the long history of war on every failure screen (all public-domain sources; Chinese renderings our own)
const QUOTES = [
  ['兵者，国之大事，死生之地，存亡之道，不可不察也。', '孙武，《孙子兵法》'],
  ['知彼知己，百战不殆。', '孙武，《孙子兵法》'],
  ['难知如阴，动如雷震。', '孙武，《孙子兵法》'],
  ['醉卧沙场君莫笑，古来征战几人回？', '王翰，《凉州词》'],
  ['可怜无定河边骨，犹是春闺梦里人。', '陈陶，《陇西行》'],
  ['战争就是残酷，你没法让它变得体面。', '威廉·T·谢尔曼，1864 年'],
  ['幸好战争如此可怕，否则我们会爱上它。', '罗伯特·E·李，1862 年'],
  ['没有哪个作战计划，能在与敌军主力首次接触后依然有效。', '赫尔穆特·冯·毛奇'],
  ['只有死者才见过战争的终结。', '乔治·桑塔亚那，1922 年'],
  ['战争中，真相是第一个牺牲品。', '埃斯库罗斯（传）'],
  ['为国捐躯，甜美而光荣。', '贺拉斯，《颂歌》'],
  ['敌人正在犯错时，千万别去打断他。', '拿破仑·波拿巴（传）'],
];
function fail(msg, tip = '') {
  if (G.state !== 'play') return;
  G.state = 'fail';
  HUD.setPrompt(null); HUD.say(null);
  if (document.pointerLockElement) document.exitPointerLock();
  const q = QUOTES[(D.qi = ((D.qi ?? Math.floor(Math.random() * QUOTES.length)) + 1) % QUOTES.length)];
  HUD.showMenu('fail', `<div class="m-card m-fail"><div class="m-eyebrow">任务失败</div><div class="m-h">${msg}</div><blockquote class="m-quote">${q[0]}<cite>—— ${q[1]}</cite></blockquote><p class="m-note">${tip}</p><div class="m-actions"><button class="btn primary" data-a="retry">从检查点重试</button><button class="btn" data-a="home">返回标题</button></div></div>`, {
    '[data-a=home]': () => G.showTitle(),
    '[data-a=retry]': () => { if (G.onRetry) G.onRetry(D.ck); },
  });
}
D.fail = fail;

function recoveryShot(){
  const t=D.rt-D.landRT;
  const edge=G.s-gorge.D;
  const lamp=D.lamp.position;
  if(t>1.05)P.slide=false;
  if(t>1.62){P.prone=false;P.crouched=t<6.68;}
  if(t>1.12){
    for(const m of [D.truck,D.grinch]){
      if(!m||m.mode!=='ground')continue;
      const near=m===D.truck;
      m.target.set(P.pos.x+(near?1.38:4.05),0,Math.max(edge+1.25,P.pos.z-(near?1.07:2.92)));
      m.speed=5.6;
      const dx=P.pos.x-m.h.pos.x,dz=P.pos.z-m.h.pos.z;
      const settled=Math.hypot(m.target.x-m.h.pos.x,m.target.z-m.h.pos.z)<.4;
      m.h.crouchT=settled&&near&&t<6.6?1:0;
      if(settled){
        const toward=near&&t<6.4?Math.atan2(-dx,-dz):-1.46;
        m.h.yaw+=angDiff(m.h.yaw,toward)*(1-Math.exp(-9*G.dt));
        m.h.aim.set(-Math.sin(m.h.yaw),near&&t<6.4?-.08:.03,-Math.cos(m.h.yaw));
      }
    }
  }
  if(t>=4.2&&!D.f.wake){
    D.f.wake=true;
    say('TRUCK_06');muffle(20000,.6);
  }
  const look=P.autoLook;
  if(look){
    const p=look.target;
    const toMate=smooth(clamp((t-3.33)/1.56,0,1));
    const toLamp=smooth(clamp((t-6.1)/1.19,0,1));
    p.set(-1,-1.56,edge-6);
    const mate=D.truck?.h.pos;
    if(mate){
      p.x+=(mate.x-p.x)*toMate;p.y+=(mate.y+1.12-p.y)*toMate;
      p.z+=(mate.z-p.z)*toMate;
    }
    p.x+=(lamp.x-p.x)*toLamp;p.y+=(lamp.y+1.87-p.y)*toLamp;
    p.z+=(lamp.z+G.s-p.z)*toLamp;
    look.rate=2.7+toMate;
  }
  pulseLamp(t-7.2);
  if(t>=8.98&&!D.f.ending){
    D.f.ending=true;
    HUD.fade(1,.64,'#090f14');HUD.objective(null);HUD.setMarker(null);
    afterReal(.8,()=>{
      detachLamp();D.lamp=null;HUD.root.classList.remove('letterbox');
      G.startColdRoad(30,true);
    });
  }
}

// ---------- per-frame ----------
export function updateDirector(dt, rdt) {
  D.t += dt; D.rt += rdt;
  for (let i = D.timers.length - 1; i >= 0; i--) {
    const tm = D.timers[i];
    if (!tm) break; // A preceding transition may have cleared the old level timers.
    if ((tm.at !== undefined && D.t >= tm.at) || (tm.atR !== undefined && D.rt >= tm.atR)) { D.timers.splice(i, 1); tm.fn(); }
  }
  updateDialogue();
  // train speed
  G.v = G.v < G.vTarget ? Math.min(G.vTarget, G.v + G.vRate * dt) : Math.max(G.vTarget, G.v - G.vRate * dt);
  // slow motion (real time driven)
  if (D.slow) {
    const s = D.slow; s.t += rdt;
    if (s.t < 0.25) G.timeScale = 1 - (1 - s.k) * (s.t / 0.25);
    else if (s.t < s.hold) G.timeScale = s.k;
    else if (s.t < s.hold + s.out) G.timeScale = s.k + (1 - s.k) * smooth((s.t - s.hold) / s.out);
    else { G.timeScale = 1; D.slow = null; HUD.setSlowmo(false); muffle(20000, 1.5); }
  }
  if (G.state !== 'play') return;
  if (G.lvl !== 2) { if (G.levelUpdate) G.levelUpdate(dt, rdt); return; }
  const ph = D.phase;
  let prompt = null;
  if (ph === 'board') {
    mateBoard();
    const nearRear = P.pos.z > 18 && P.pos.z < 33.2 && Math.abs(P.pos.x) < 2.6 && P.pos.y < DECK - 0.3;
    if (nearRear) prompt = '按 <kbd>空格</kbd> 攀上列车';
    if (P.onTrain && P.grounded) enterCars(false);
    if (P.pos.z > 80) fail('你没赶上列车。', '提示：按住 Shift 冲刺，贴近车厢后按空格攀上去。');
  } else if (ph === 'cars' || ph === 'clear' || ph === 'gunready') {
    mateBoard();
    const P0 = P.pos.z;
    if (!D.f.waveA && P0 < 14) { D.f.waveA = 1; new Sled(-1, 95, { offs: -2 }); new Sled(-1, 118, { offs: 6 }); say('GRIN_02', 2.2); }
    if (!D.f.waveB && P0 < -9) { D.f.waveB = 1; new Sled(1, 100, { offs: 1 }); new Sled(1, 124, { offs: -6, noGunner: true }); say('TRUCK_02', 2.2); }
    const alive = G.enemies.filter((e) => e.h.alive).length;
    if (ph === 'cars' && alive === 0) enterClear();
    if (ph === 'clear') {
      const g = D.grinch;
      if (!D.f.cabGo && D.t - D.f.clearT > 1.6 && g && !g.arc && g.h.pos.y > 1.0) {
        D.f.cabGo = 1; cabScript(g);
        g.onCab = () => { say('GRIN_03', 0.5); say('GRIN_05', 0.9); D.f.leverAt = D.rt + 5.4; };
      }
      if (D.f.leverAt && g.cab && D.rt > D.f.leverAt - 1.2) g.cab.push = true;
      if (D.f.leverAt && D.rt > D.f.leverAt) {
        D.f.leverAt = 0; G.vTarget = 22; G.vRate = 1.3;
        play('horn', { pos: new THREE.Vector3(0, 4.7, -66), vol: 1.2, ref: 30 });
        say('TRUCK_05', 1.2);
        after(2.0, () => { D.phase = 'gunready'; P.canMount = true; HUD.objective('使用 DShK 机枪'); HUD.setMarker(GUN_PIVOT.clone().setY(GUN_PIVOT.y + 0.4), ''); });
      }
    }
    if (ph === 'gunready' && !P.mounted && P.pos.distanceTo(GUN_PIVOT) < 2.6) prompt = '按 <kbd>F</kbd> 使用 DShK 机枪';
  } else if (ph === 'turret') {
    D.turretT += dt;
    D.sledT -= dt;
    const live = G.sleds.filter((s) => !s.dead).length;
    if ((D.sledT <= 0 && live < 5) || (live === 0 && D.sledT < 8)) { D.sledT = rr(13, 16); sledWave(); }
    if (!P.mounted && P.canMount && P.pos.distanceTo(GUN_PIVOT) < 2.6) prompt = '按 <kbd>F</kbd> 使用 DShK 机枪';
    const h = G.hind;
    if (h && ((h.hp / h.maxHp < 0.45 && D.turretT > 32) || D.turretT > 75)) enterBridge();
  } else if (ph === 'bridge') {
    D.bridgeT += dt;
    const dLoco = edgeDist(-70);
    // keep a couple of sleds harassing until the bridge is in sight
    if (dLoco > 470) {
      D.sledT -= dt;
      if (D.sledT <= 0 && G.sleds.filter((x) => !x.dead).length < 2) { D.sledT = rr(6, 9); D.sledSide *= -1; new Sled(D.sledSide, rr(95, 120), { offs: rr(-9, 7) }); }
    } else if (!D.f.sledsAway) { D.f.sledsAway = 1; for (const x of G.sleds) x.offs = 90; }
    if(!D.f.point14 && dLoco<SPAN_DISTANCE+126) {
      D.f.point14=true;
      play('knocks',{vol:.43,rev:.05});
      HUD.toast('十四号道岔　/　正线放行');
    }
    if (!D.f.g4 && dLoco < 430) { D.f.g4 = 1; say('GRIN_04'); }
    const h = G.hind;
    // the Hind breaks off, swings out over the gorge and lines up side-on to the near span
    if (!D.f.lineup && dLoco < 300) { D.f.lineup = 1; if (h) { h.state = 'lineup'; h.stT = 0; } }
    if (!D.f.t4 && dLoco < 215) { D.f.t4 = 1; say('TRUCK_04'); HUD.objective('到右侧车边，准备跳车'); HUD.setMarker(new THREE.Vector3(1.75, DECK + 1.1, -44.5), ''); D.truck.target.set(1.3, 0, -41.6); }
    if (D.f.t4 && !D.f.side && P.pos.x > 1.45 && !P.mounted) { D.f.side = 1; HUD.setMarker(null); }
    if (!D.f.salvo && dLoco < 138) { // ripple of rockets into the near span; the camera is drawn to it for a moment
      D.f.salvo = 1; D.f.lookT = D.t + 2.4;
      if (!P.autoLook) { P.autoLook = { target: new THREE.Vector3(0, 3, spanZ(0.3)), rate: 1.3 }; D.f.lookSalvo = true; }
      for (let i = 0; i < 6; i++) after(i * 0.17, () => {
        const from = G.hind ? G.hind.pod(i, new THREE.Vector3()) : new THREE.Vector3(-40, 22, spanZ(0.9));
        const u = 0.12 + (i % 3) * 0.28, x = (i % 2 ? 1 : -1) * 1.2;
        const tgt = () => new THREE.Vector3(x, 1.8, spanZ(u));
        fireRocket(from, tgt().sub(from).normalize(), { speed: 95, home: tgt, hitR: 5 });
      });
      after(2.2, () => { if (G.hind && G.hind.state === 'lineup') { G.hind.state = 'retreat'; G.hind.stT = 0; } });
    }
    if (D.f.lookSalvo && P.autoLook) { P.autoLook.target.set(0, 3, spanZ(0.3)); if (D.t > D.f.lookT) { P.autoLook = null; D.f.lookSalvo = false; } }
    if (!gorge.broken && dLoco < 95) bridgeHit(); // fallback if the rockets were too far away
    if (D.f.hitT && D.t - D.f.hitT < 7 && Math.random() < 0.55) { // the blown span keeps burning: a tall smoke column readable from the train
      const u = Math.random();
      _sp.set(rr(-2.5, 2.5), rr(-3, 2), spanZ(0.15 + u * 0.5));
      G.fx.smoke(_sp, { size: rr(2.5, 4.5), grow: 6, life: rr(4, 6), color: u < 0.5 ? 0x24211e : 0x38332e, alpha: 0.45, vy: rr(4, 7), wind: 1 });
      if (Math.random() < 0.3) G.fx.add.spawn(_sp.x, _sp.y + 1, _sp.z, rr(-2, 2), rr(3, 8), rr(-2, 2), { life: rr(0.3, 0.7), size: rr(1.2, 2.2), c: [1, 0.55, 0.2], alpha: 1, wind: 1 });
    }
    if (D.f.brakeAt && D.rt > D.f.brakeAt) { D.f.brakeAt = 0; D.f.braking = true; G.vTarget = 13; G.vRate = 1.5; D.screech = loop('screech', { vol: 0.5, rev: 0.3 }); play('horn', { pos: new THREE.Vector3(0, 4.7, -66), vol: 0.8, ref: 30 }); }
    if (D.f.braking && !D.f.jumped) {
      for (let i = 0; i < 3; i++) {
        const w = T.wheelInfo[(Math.random() * T.wheelInfo.length) | 0];
        if (!w || T.cars[w.car].falling) continue;
        const x = Math.random() < 0.5 ? -0.8 : 0.8;
        G.fx.add.spawn(x, 0.45, w.pos.z + 0.4, x * rr(1, 4), rr(0.5, 3), rr(4, 12), { life: rr(0.15, 0.4), size: 0.06, c: [1, 0.75, 0.35], grav: 9, drag: 1 });
      }
    }
    // the engine reaches the lip: slow motion, JUMP (the player is still aboard and sees it tip over)
    if (!D.f.jumpOpen && !D.f.jumped && gorge.broken && dLoco < 6) {
      D.f.jumpOpen = true; clearDialogue(); say('SAND_06'); HUD.objective('跳车！'); HUD.setMarker(null);
      D.slow = { t: 0, hold: 3.4, out: 1.1, k: 0.3 }; HUD.setSlowmo(true); play('slowmo', { vol: 1, noSlow: true, rev: 0.2 });
      if (D.f.lookSalvo) { P.autoLook = null; D.f.lookSalvo = false; }
      mateJump(D.truck, 0.25); mateJump(D.grinch, 0.55);
    }
    if (D.f.lookEdge && P.autoLook && !D.f.landed) P.autoLook.target.set(0, -4, G.s - gorge.D - 6);
    if(D.f.landed)recoveryShot();
    if (D.f.jumpOpen && !D.f.jumped) {
      prompt = '<span class="urgent">按 <kbd>空格</kbd> 跳车！</span>';
      if (hit('Space') && !D.f.doomT) doJump();
    }
    if (D.f.doomT && !D.f.jumped && D.t > D.f.doomT) { D.f.jumpOpen = false; D.f.doomT = 0; fail('你随列车坠入了冰河。', '提示：车头冲出断桥的一瞬间按空格跳车。'); }
  }
  // fell off the train
  if (P.alive && !P.jumped && P.wasOnTrain && !P.onTrain && P.grounded && ph !== 'board') fail('你从列车上摔了下去。');
  G.otherPrompt = !!prompt;
  HUD.setPrompt(prompt || G.pickPrompt || null);
}

// debugging helpers
if (typeof window !== 'undefined') {
  window.__killAll = () => { for (const e of G.enemies) if (e.h.alive) e.h.die(new THREE.Vector3(0, 0.3, -1), J.P, 5); };
  window.__D = D;
}
