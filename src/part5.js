import { battlefieldDamage } from './watch-damage.js';
import { nearestSlot,canTake,rackChoice } from './rack-guide.js';
import { loseLift,fallingPose } from './watch-spin.js';
import { pressureUpload } from './watch-breach.js';
import { rescueCard } from './signals.js';
// Part 6 "最后阵地" (radar-station last stand); the finale (checkpoint 7) lives in finale.js.
import { G, THREE, rr, ri, clamp, damp, smooth, lerp, pick, yawOf, angDiff, reseed } from './core.js';
import { input, hit, key } from './input.js';
import { Human, J, clearHumans } from './humans.js';
import { syncBody, rayBody, landingLift } from './mobile-collision.js';
import { moveChar, los, rayProjectile, rayGround } from './physics.js';
import { TOK, requestToken, releaseToken, shootAtPlayer, shootAt, Mate } from './ai.js';
import { Hind, explodeAt, clearVehicles } from './vehicles.js';
import { scanContact, operatorAway } from './contact.js';
import { clearFX } from './fx.js';
import { clearNades, throwNade, lobAt, NADES } from './grenade.js';
import { P, resetPlayer, dismount } from './player.js';
import { play, loop, musicMode, muffle, stopAllLoops, A } from './audio.js';
import { HUD } from './hud.js';
import { D, say, after, afterReal, clearDialogue } from './director.js';
import { S, buildStation, stationColliders, setPower, updateStation, ground5, hideStation, setDoor, setUplink, stationInterior } from './station.js';
import { T, GUN_PIVOT } from './train.js';
import { supportAt } from './physics.js';
import { fireRocket, sledMesh } from './vehicles.js';
import { fwdYaw } from './core.js';
import { Builder } from './geom.js';
import { M } from './mats.js';
const GUN0 = GUN_PIVOT.clone();
import { W } from './world.js';
import { setIndoor, indoorScene, IN } from './indoor.js';
import { sendHelos, updateHelos, clearHelos, helosBusy, prewarmHelo, HE } from './helo.js';
import { INSIDE, IN_BLDG, ENTRY, route, walk, prep, Raider, visibleMate, mateCustom, goMate, placeMate } from './raider.js';
export { prep, Raider, mateCustom, goMate, placeMate };
import { assaultEvents, sendJuggernauts, JUGG_COUNT, updateAssault, clearAssault, prepareAssaultRoad, visitAssaultRoad } from './assault.js';
import { startFinale, startWake, updateFinale, finaleCleanup } from './finale.js';
import { WP, giveIgla, resetWeapons, giveWeapon, WDEF } from './weapon.js';


const _o = new THREE.Vector3(), _t = new THREE.Vector3(), _e = new THREE.Vector3(), _d = new THREE.Vector3();
const Q = { up: 0, rate: 0, stall: false, missiles: [], hold: 0, lockT: 0, lockBeep: 0 };
// ---------- Hind (station variant) ----------
class StationHind extends Hind {
  constructor() {
    super();
    this.pos.set(-140, 60, -260); this.vel.set(30, 0, 30);
    this.group.position.copy(this.pos); syncBody(this,true);
    this.state = 'in5'; this.orbitA = -2.2; this.atkT = 6;
  }
  hurt(...args) { if (this.crashing || !(D.p5 && D.p5.truckHit)) return false; return super.hurt(...args); } // story: it survives until its gun run
  crash() {
    if (this.crashing) return;
    this.crashing = true; loseLift(this,ground5);
    play('explosion', { pos: this.pos, vol: 1.8, ref: 60, roll: 0.5, rev: 0.6, prio: true });
    G.fx.explosion(this.pos.clone(), 2.2, {});
    if (G.p5HindDown) G.p5HindDown();
  }
  update(dt) {
    if (!this.visible) return;
    if (this.crashing) return this.crashUpdate(dt);
    if (this.state === 'side') this.state = 'orbit';
    this.stT += dt;
    switch (this.state) {
      case 'in5':
        this.wp.set(-30, 34, -95); this.faceTarget.set(0, 2, 0);
        if (this.pos.distanceTo(this.wp) < 25) { this.state = 'orbit'; this.stT = 0; }
        break;
      case 'orbit': {
        this.orbitA += dt * 0.11;
        const R = 78;
        this.wp.set(Math.sin(this.orbitA) * R, 30 + Math.sin(this.t * 0.6) * 4, -18 - Math.cos(this.orbitA) * R * 0.75);
        const target = scanContact(this, dt, this.nose(_e), 130, this);
        if (target) this.faceTarget.copy(target.point);
        else this.faceTarget.set(0, 2, -6.5);
        this.atkT -= dt;
        if (this.atkT <= 0 && this.seen) {
          if (Math.random() < 0.5) { this.state = 'rockets'; this.stT = 0; this.rk = 0; }
          else { this.state = 'gun'; this.stT = 0; this.gunN = 16; }
          this.atkT = rr(5, 8);
        }
        break;
      }
      case 'strafe5': { // gun run along the sandbag line (Truck's position)
        const u = this.stT / 5;
        this.wp.set(lerp(-60, 60, u), 22, -40);
        this.faceTarget.set(4, 0, -6.5);
        this.gunT -= dt;
        const sweep = lerp(-9, 11, (u - 0.2) / 0.65); // the rounds walk along the sandbag line toward Truck
        if (this.gunT <= 0 && u > 0.2 && u < 0.85) {
          this.gunT = 0.06;
          const tgt = _t.set(sweep + rr(-1.2, 1.2), rr(0, 1.2), rr(-8, -5.6));
          this.nose(_e);
          G.fx.tracer(_e, tgt, { width: 0.05, speed: 500, len: 5 });
          G.fx.impact(tgt, _d.set(0, 1, 0), 'soft');
          if (Math.random() < 0.3) play('dshk_far', { pos: _e, vol: 1.0, ref: 25, rev: 0.4 });
        }
        if (sweep > 4.7 && !this.hitTruck) { this.hitTruck = true; if (G.p5TruckHit) G.p5TruckHit(); }
        if (u >= 1) { this.state = 'orbit'; this.atkT = 6; }
        break;
      }
    }
    super.update(dt);
  }
  crashUpdate(dt) {
    this.t += dt;
    const rotorDt=fallingPose(this,dt);
    this.group.position.copy(this.pos);
    this.group.rotation.set(this.pitch, this.yaw, this.roll, 'YXZ');
    this.group.updateMatrixWorld(true);
    syncBody(this);
    this.group.userData.rotor.rotation.y += rotorDt * 25;
    this.group.userData.tail.rotation.x += rotorDt * 64;
    this.snd.setPos(this.pos);
    this.smokeT -= dt;
    if (this.smokeT <= 0) {
      this.smokeT = 0.03;
      _e.set(0.5, 1.2, 1.6).applyMatrix4(this.group.matrixWorld);
      G.fx.smoke(_e, { size: 1.3, grow: 5, life: 4, color: 0x121110, alpha: 0.7, vy: 0, wind: 1 });
      G.fx.add.spawn(_e.x, _e.y, _e.z, rr(-1, 1), rr(0, 2), rr(-1, 1), { life: 0.35, size: 1.4, c: [1, 0.5, 0.15], alpha: 1, wind: 1 });
    }
    const lift=landingLift(this,ground5);
    if (lift>=0||this.falling.age>=this.falling.path.seconds) {
      this.pos.y+=lift; this.vel.set(0,0,0);
      this.group.position.copy(this.pos); syncBody(this,true);
      this.group.userData.rotor.visible=false;
      this.dead=true; this.snd.stop();
      G.hind=null;
      Q.wreck={pos:this.pos.clone(),t:0,body:this};
      explodeAt(this.pos.clone(), 3.2, 14, 90);
      Q.wreck.burst=.34;
      play('crash_big', { pos: this.pos, vol: 1.8, ref: 50, roll: 0.5, rev: 0.6 });
    }
  }
}

// ---------- missiles (Igla + scripted RPG) ----------
const MSL_GEO = new THREE.CylinderGeometry(0.05, 0.05, 0.9, 8).rotateX(Math.PI / 2);
const MSL_MAT = new THREE.MeshStandardMaterial({ color: 0x5a6150, roughness: 0.6, metalness: 0.4 });
function launchMissile(from, dir, o) {
  const m = new THREE.Mesh(MSL_GEO, MSL_MAT); m.position.copy(from); G.scene.add(m);
  const r = { pos: from.clone(), vel: dir.clone().normalize().multiplyScalar(o.speed0 || 25), t: 0, smokeT: 0, mesh: m, ...o };
  Q.missiles.push(r);
  return r;
}
function updateMissiles(dt) {
  for (let i = Q.missiles.length - 1; i >= 0; i--) {
    const r = Q.missiles[i];
    r.t += dt;
    const sp = Math.min(r.speed || 110, r.vel.length() + dt * 140);
    let tgt = null;
    if (r.hind && r.hind.visible && !r.hind.crashing) tgt = r.hind.pos;
    else if (r.point) tgt = r.point;
    if (tgt && r.t > 0.15) {
      _d.subVectors(tgt, r.pos).normalize();
      r.vel.normalize().lerp(_d, Math.min(1, dt * (r.turn || 2.6))).normalize();
    } else r.vel.normalize();
    r.vel.multiplyScalar(sp);
    const step = sp * dt;
    _d.copy(r.vel).normalize();
    const wall=rayProjectile(r.pos,_d,step,.035);
    const ground=rayGround(r.pos,_d,wall ? wall.t : step);
    let hit=ground || wall;
    // The proximity fuse is enabled only after a lock. It follows the
    // aircraft's outline and cannot detonate through a nearer obstacle.
    if (r.hind?.visible && !r.hind.crashing) {
      const fuse=rayBody(r.hind,r.pos,_d,hit ? hit.t : step,null,2.2);
      if (fuse && (!hit || hit.mobile===r.hind)) hit=fuse;
    }
    const hitHind=!!(r.hind && hit?.mobile===r.hind && !r.hind.crashing);
    const boom=!!hit || (r.point && r.pos.distanceTo(r.point)<1.2);
    if (hit) {
      r.pos.addScaledVector(_d,hit.t);
      if (!r.point && hit.ent?.isHelo) hit.ent.hurt(4400,_d,hit.part,0,{heavy:true,point:r.pos});
    }
    if (boom || r.t > 9) {
      if (boom) explodeAt(r.pos.clone(), hitHind ? 2.4 : 1.6, hitHind ? 4 : 7, hitHind ? 0 : (r.dmg ?? 60));
      if (hitHind) r.hind.crash();
      if (r.onBoom) r.onBoom(boom);
      G.scene.remove(r.mesh); Q.missiles.splice(i, 1); continue;
    }
    r.pos.addScaledVector(r.vel, dt);
    r.mesh.position.copy(r.pos); r.mesh.lookAt(_e.copy(r.pos).add(r.vel));
    r.smokeT -= dt;
    if (r.smokeT <= 0) {
      r.smokeT = 0.018;
      G.fx.smoke(r.pos, { size: 0.45, grow: 3.5, life: 2.4, color: 0xd6d6d4, alpha: 0.5, vy: 0.2, wind: 0.4 });
      G.fx.add.spawn(r.pos.x, r.pos.y, r.pos.z, 0, 0, 0, { life: 0.06, size: 0.5, c: [1, 0.7, 0.35], alpha: 1 });
    }
  }
}

// ---------- mates ----------

const POSTS = {
  GRINCH: { pts: [[-1.5, 30], [-0.6, 22], [-0.3, 8], [0, 4], [-0.6, 0.5], [-5.88, -2.55]], yaw: Math.PI / 2 },
  TRUCK: { pts: [[1.2, 30], [1, 22], [11, 12], [11.2, -5.9], [5.1, -6.3]], yaw: 0 },
};

function makeMates5() {
  const t = new Mate('TRUCK', 'head_truck', [0, 0]);
  const g = new Mate('GRINCH', 'head_grinch', [0, 0]);
  for (const m of [t, g]) { prep(m.h); m.custom = mateCustom(m); m.p5 = 'idle'; m.cs = 'crouch'; m.ct = rr(0.5, 2); }
  D.truck = t; D.grinch = g; D.sand = null;
  return [t, g];
}
// Truck's death: the Hind's gun run throws him back against the north wall behind his post; a posed corpse, not a ragdoll
export const TRUCK_WALL = new THREE.Vector3(6.3, 0, -5.13);
export function blood(kind, pos, a, b) { // b's decals when present (guarded)
  if (kind === 'pool') G.fx.bloodPool?.(pos, a); else G.fx.bloodSplat?.(pos, a, b);
}
function killTruck(tr, instant) {
  const h = tr.h;
  tr.custom = () => {}; tr.p5 = 'dead';
  h.invuln = false; h.noWeapon = false; h.sit = null; h.vel.set(0, 0, 0); h.flinch = 1;
  h.slump = { base: TRUCK_WALL.clone(), yaw: 0, side: 1, t: instant ? 9 : 0, dur: 0.38 };
  if (instant) h.pos.set(6.3, 0, -5.4);
  h.alive = false; h.rag = null; h.deadT = 0;
  const decals = () => {
    blood('splat', new THREE.Vector3(6.3, 0.8, -5.0), new THREE.Vector3(0, 0, -1), 0.75);
    blood('splat', new THREE.Vector3(6.32, 0.45, -5.0), new THREE.Vector3(0, 0, -1), 0.6);
    blood('pool', new THREE.Vector3(6.3, 0, -5.45), 0.65);
  };
  if (instant) { decals(); return; }
  const c = h.j[J.Ne].clone();
  for (let i = 0; i < 4; i++) G.fx.impact(c.clone().add(_o.set(rr(-0.15, 0.15), rr(-0.3, 0.1), rr(-0.1, 0.1))), _d.set(rr(-0.4, 0.4), 0.3, 1).normalize(), 'flesh');
  for (let i = 0; i < 14; i++) G.fx.alpha.spawn(c.x, c.y, c.z, rr(-1.5, 1.5), rr(0, 2.5), rr(0.5, 3), { life: rr(0.4, 0.8), size: 0.1, grow: 3, c: [0.42, 0.04, 0.03], alpha: 0.85, grav: 6, drag: 2 });
  play('flesh', { pos: c, vol: 1.0, ref: 4 }); play('thud', { pos: TRUCK_WALL, vol: 0.9, ref: 4 });
  after(0.4, decals);
}

function toPost(m, instant) {
  const p = POSTS[m.name];
  m.yaw0 = p.yaw;
  const next = m.name === 'GRINCH' ? 'console' : 'defend';
  if (instant) { const [x, z] = p.pts[p.pts.length - 1]; placeMate(m, x, z, m.name === 'TRUCK' ? 0 : 0.15); m.h.yaw = p.yaw; m.p5 = next; m.h.firstPose = true; }
  else goMate(m, p.pts, next);
}

// ---------- level control ----------
export function clear5() {
  if(G.stationBattle){
    G.stationBattle.battlefield.dispose();
    G.stationBattle=null;
  }
  HUD.clearScene();
  // Some reservations belong to a previous route grid, or to an open
  // approach point rather than the shared campaign cover table.
  if(G.survival)for(const e of G.enemies)e.freeSpot?.();
  clearHumans(); clearVehicles(); clearFX(); clearNades();
  for (const r of Q.missiles) G.scene.remove(r.mesh);
  Q.missiles.length = 0; Q.wreck?.body?.remove(); Q.wreck = null;
  clearAssault(); clearHelos(); finaleCleanup(); hideHint5();
  setDoor(1.62); setUplink(S.powered ? 'up' : 'off', 0);
  for (const c of CLAY) G.scene.remove(c.mesh); CLAY.length = 0;
  if (P.mounted) { P.mounted = false; WP.hidden = false; if (T.dshk) T.dshk.gloves.visible = false; }
  G.enemies.length = 0; G.mates.length = 0; TOK.n = 0;
  G.boxes.length = 0; G.rockets && (G.rockets.length = 0);
  clearDialogue(); D.timers.length = 0; D.f = {}; D.slow = null;
  G.timeScale = 1; HUD.setSlowmo(false); HUD.say(null); HUD.setPrompt(null); HUD.setMarker(null); HUD.setUpload(null); HUD.setHold(null); HUD.setLock(null); HUD.hideBig();
  muffle(20000, 0.05);
  if (A.genLoop) { A.genLoop.stop(); A.genLoop = null; }
}

function enterLevel5() {
  G.lvl = 5; G.groundFn = ground5;
  G.v = 0; G.vTarget = 0; G.s = 0;
  for (const c of T.cars) c.group.visible = false;
  if (T.wheels) T.wheels.visible = false;
  buildStation();
  prewarmHelo();
  G.mg5 = !G.survival && !!T.dshk;
  if (T.dshk) {
    const gun=T.dshk;
    gun.unglue();
    GUN_PIVOT.copy(G.mg5 ? S.mgPivot : GUN0);
    gun.yaw.position.copy(GUN_PIVOT);
    gun.yaw.rotation.y = gun.pitch.rotation.x = 0;
    gun.yaw.visible = G.mg5;
  }
  stationColliders();
  W.fogTarget = W.fogDensity = 0.0125;
  if (A.trainLoop) A.trainLoop.setVol(0);
  stationInterior(); indoorScene();
}
// The independent defense uses the powered station with an open roof.
// It never enters a campaign checkpoint or creates the scripted cast.
export function prepareSurvivalStation() {
  clear5(); enterLevel5();
  setPower(true); setDoor(1.62); setUplink('off'); S.dish.off=0;
  const lastRpg=Q.lastRpg;
  Q.lastRpg=-99; Q.lockT=Q.hold=0;
  resetPlayer(new THREE.Vector3(-.38,.15,-3.38),-.06);
  WP.clay=2;
  A.genLoop=loop('genset',{pos:S.genPos.clone().setY(1),vol:.21,ref:4});
  return ()=>{ Q.lastRpg=lastRpg; };
}
export function updateSurvivalMines(dt) {
  updateClaymores(dt);
  if (G.sortie || !hit('Digit4') || WP.throwT>=0 || !P.alive) return;
  if (CLAY.length>=6) HUD.toast('阵地上已有 6 枚阔剑');
  else if (!WP.clay) HUD.toast('阔剑已用完 · 按 B 购买战地补给');
  else placeClaymore();
}
G.p5HeloDown = () => {
  const p=D.p5;
  if(p?.ph==='defend'&&p.heloIn&&!p.hindIn&&!p.fin) say('P5_GRIN_HIP',.32);
};
G.leavePart5 = () => {
  if (G.lvl !== 5) return;
  setIndoor([]); IN.u.uSnowCov.value = 0;
  hideStation(); clear5();
  if (T.wheels) T.wheels.visible = true;
  if (T.dshk) { T.dshk.unglue(); GUN_PIVOT.copy(GUN0); T.dshk.yaw.position.copy(GUN0); T.dshk.yaw.visible = true; }
  G.mg5 = false; WP.clay = 0;
  for (const c of CLAY) G.scene.remove(c.mesh); CLAY.length = 0;
  setPower(false);
  G.survival?.detach();
};

G.startPart5 = (k, cont) => {
  if (G.survival) G.leavePart5();
  if (cont) { G.resetCombat?.(); G.saveCk?.(k); }
  reseed(5000 + k);
  if (G.leaveCave) G.leaveCave();
  G.levelUpdate = G.updatePart5;
  if (G.lvl !== 5) enterLevel5();
  clear5();
  stationColliders();
  // Story and exercise share deformation and breakable objects, never
  // mission state, spending, checkpoint progress or the exercise clock.
  const battle=G.stationBattle={
    phase:'station',
    prepare:prepareAssaultRoad,
    visitVehicles(visit) {
      visitAssaultRoad(visit);
      // The transport, ropes and attack helicopter are deliberately hidden
      // from the player's view. A visible-only scene walk misses all three.
      HE.tpl?.traverse(visit);
    }
  };
  battle.battlefield=battlefieldDamage(battle);
  D.ck = k; D.t = 0; D.rt = 0; D.phase = 'p5';
  G.state = 'play'; G.paused = false;
  const P5 = (D.p5 = { ph: '', up: 0, wave: 0, spawnT: 0, kills: 0 });
  WP.clay = 0;
  const [t, g] = makeMates5();
  resetWeapons();
  Q.lockT = 0; Q.hold = 0;
  if (T.dshk) { T.dshk.yaw.rotation.y = 0; T.dshk.pitch.rotation.x = 0; }
  WP.heat = 0; WP.overheated = false;
  if (!G.stats || !cont && k === 4) G.stats = { shots: 0, hits: 0, kills: 0, deaths: G.stats ? G.stats.deaths || 0 : 0, t0: G.real };
  if (k === 4) {
    setPower(false); S.dish.off = 0;
    resetPlayer(new THREE.Vector3(-3, ground5(-3, 44), 44), 0);
    P.crouched = true; P.pitch = -0.25;
    placeMate(t, -6.0, 43.3); placeMate(g, -1.8, 45.8);
    for (const m of [t, g]) m.h.yaw = 0;
    P5.ph = 'approach';
    HUD.fade(1, 0); setTimeout(() => HUD.fade(0, 3), 50);
    after(1.2, HUD.prepareLoc(['最后阵地', '西伯利亚 · 废弃预警雷达站 · 07:40', '“睡魔” 军士长 · 三角洲部队 · Metal 0-1', '“弃于寒冬” · 第六部分']));
    musicMode('p5calm');
    say('P5_GRIN_01', cont ? 1.5 : 2.5); say('P5_TRUCK_00', 0.5); say('P5_SAND_02', 0.5);
    after(5.5, () => { for (const m of [t, g]) toPost(m); });
    after(3.0, () => { HUD.objective('前往雷达站'); HUD.setMarker(new THREE.Vector3(0, 1.4, 5.3), ''); });
  } else if (k === 7) { // finale: wounded on the ops-room floor (finale.js)
    setPower(true); S.dish.off = 0;
    for (const m of [t, g]) toPost(m, true);
    killTruck(t, true);
    P5.ph = 'finale'; P5.up = 99; P5.hindDown = true; P5.truckDead = true; P5.heloIn = true;
    D.ck = 7; G.saveCk?.(7);
    A.genLoop = loop('genset',{pos:S.genPos.clone().setY(1),vol:.21,ref:4});
    startWake(P5, g);
  } else {
    setPower(true); S.dish.off = 0;
    for (const m of [t, g]) toPost(m, true);
    // each checkpoint opens looking at what comes next: ck5 at the north window over the yard and ridge, ck6 toward the door and the armory
    if (k === 5) resetPlayer(new THREE.Vector3(-0.5, 0.15, -3.3), -0.12);
    else { const p0 = new THREE.Vector3(-2.5, 0.15, -2.5); resetPlayer(p0, yawOf(new THREE.Vector3(0, 0, 4.85).sub(p0))); }
    WP.clay = 3; P.canMount = true;
    P5.ph = 'defend';
    HUD.fade(1, 0); setTimeout(() => HUD.fade(0, 1.2), 50);
    if (k === 5) {
      P5.up = 55; P5.wave = 4; P5.rate = 0.55; P5.dishDone = true; P5.dishHit = true; P5.krasDone = true; P5.l25 = P5.l50 = true;
      HUD.objective('守住雷达站，直到情报上传完毕');
      musicMode('p5defend');
      spawnWave(5);
    } else { // k === 6: Truck is gone; get the Igla
      P5.up = 92; P5.wave = 9; P5.rate = 0.35; P5.dishDone = true; P5.dishHit = true; P5.krasDone = true; P5.l25 = P5.l50 = true; P5.juggSpawned = P5.juggDone = true; P5.heloIn = true; P5.hindIn = P5.truckHit = P5.t5 = P5.truckDead = true;
      killTruck(t, true);
      new StationHind(); G.hind.pos.set(-60, 35, -80); G.hind.group.position.copy(G.hind.pos); syncBody(G.hind,true);
      enterIgla(true);
    }
    A.genLoop = loop('genset',{pos:S.genPos.clone().setY(1),vol:.21,ref:4});
  }
  if (k !== 7) HUD.show(true);
};

// on-screen hint card (own DOM node inside #ui; hud.js belongs to the lead)
let hintEl = null;
function hint5(html, dur = 10) {
  if (typeof document === 'undefined') return;
  if (!hintEl) {
    const st = document.createElement('style');
    st.textContent = '#p5hint{left:50%;top:23%;transform:translate(-50%,-8px);max-width:min(560px,80vw);padding:8px 16px 9px;background:rgba(10,12,14,.62);border-left:3px solid #ffc54a;color:#ebe7dc;font-size:13px;line-height:1.65;letter-spacing:.05em;opacity:0;transition:opacity .4s,transform .4s;text-shadow:0 1px 2px #000}#p5hint.on{opacity:1;transform:translate(-50%,0)}#p5hint b{color:#ffc54a;margin-right:.6em;letter-spacing:.2em}#p5hint kbd{font:inherit;padding:0 5px;border:1px solid rgba(255,255,255,.4);border-radius:3px}';
    document.head.appendChild(st);
    hintEl = document.createElement('div'); hintEl.id = 'p5hint'; (document.getElementById('ui') || document.body).appendChild(hintEl);
  }
  hintEl.innerHTML = html; hintEl.classList.add('on');
  const me = (hintEl._n = (hintEl._n || 0) + 1);
  after(dur, () => { if (hintEl && hintEl._n === me) hintEl.classList.remove('on'); });
}
const hideHint5 = () => { if (hintEl) hintEl.classList.remove('on'); };

function startDefend() {
  const P5 = D.p5;
  after(6.5, () => { if (D.p5 && D.p5.ph === 'defend') hint5('<b>补给</b>楼内南墙武器架：PKM、SVD、霰弹枪、RPG，旁边是弹药箱（按 <kbd>F</kbd> 拿取）。<br>楼顶北侧有一挺 DShK 重机枪，走东侧外楼梯上去。', 11); }); // after the claymore tip
  P5.ph = 'defend'; P5.up = 0; P5.rate = 0.5;
  WP.clay = 3; P.canMount = true;
  HUD.objective('守住雷达站，直到情报上传完毕');
  HUD.setMarker(null);
  musicMode('p5defend');
  spawnWave(1);
}

const aliveEnemies = () => { let n = 0; for (const e of G.enemies) if (e.h.alive) n++; return n; };
export const CAP5 = 16; // never more than this many enemies alive (assault.js holds vehicles back at the same cap)
G.p5EnemyLimit = () => CAP5;
// target head-count: busy from the first minute, rising with the upload; lighter while the Hind is the main threat
function pressureTarget(P5) {
  if (P5.ph === 'hind' || P5.ph === 'igla') return P5.hindDown ? 0 : 8;
  if (helosBusy()) return 7; // leave room for the men on the ropes
  if (P5.ph === 'dish') return 11;
  return P5.up < 25 ? 10 : P5.up < 50 ? 11 : P5.up < 70 ? 12 : 13;
}
const REFILL = [() => ({ x: rr(-40, 40), z: rr(-112, -96) }), () => ({ x: rr(-78, -64), z: rr(-62, -48) }), () => ({ x: rr(64, 78), z: rr(-56, -40) })];
function pressure(dt, P5) {
  if ((P5.refT = (P5.refT ?? 6) - dt) > 0) return; // first refill a few seconds into the defence
  const n = aliveEnemies(), tgt = pressureTarget(P5);
  if (n >= tgt || n >= CAP5) { P5.refT = 0.8; return; }
  const p = REFILL[(P5.refN = (P5.refN || 0) + 1) % 3]();
  const rpg = P5.refN % 6 === 0;
  new Raider(p.x, p.z, { maxTier: rpg ? 1 : 2, rpg });
  P5.refT = n < tgt - 4 ? 0.6 : 1.4; // far below target: refill fast
}
// wave n -> list of raiders; spawn points on the northern ridge and flanks
const SPAWN_N = () => ({ x: rr(-40, 40), z: rr(-112, -96) });
const SPAWN_NW = () => ({ x: rr(-78, -64), z: rr(-62, -48) });
const SPAWN_NE = () => ({ x: rr(64, 78), z: rr(-56, -40) });
function spawnWave(n) {
  const P5 = D.p5;
  const plan = {
    1: [[SPAWN_N, 8, 1]],
    2: [[SPAWN_N, 5, 2], [SPAWN_NW, 4, 2]],
    3: [[SPAWN_N, 4, 2], [SPAWN_NE, 4, 2]],
    4: [[SPAWN_N, 5, 2], [SPAWN_NE, 2, 2]],
    5: [[SPAWN_N, 4, 2], [SPAWN_NW, 3, 2]],
    6: [[SPAWN_NE, 3, 2], [SPAWN_N, 3, 2]],
    7: [[SPAWN_N, 3, 2], [SPAWN_NW, 1, 2]],
  }[n] || [[SPAWN_N, 3, 2]];
  let k = 0;
  for (const [fn, cnt, tier] of plan) for (let i = 0; i < cnt; i++) {
    const p = fn();
    const rpg = i === 0 && fn === plan[0][0] && n >= 2;
    after(k * 0.5, () => { if (G.lvl === 5 && aliveEnemies() < CAP5) new Raider(p.x, p.z, { maxTier: rpg ? 1 : tier, rpg }); });
    k++;
  }
  P5.lastWaveT = D.t;
}


// scripted RPG hit on the dish (fired by an RPG raider, or forced at 55%)
G.p5Rpg = (r) => {
  const P5 = D.p5;
  if (G.lvl === 5 && P5 && P5.up >= 55 && !P5.dishHit) { fireAtDish(r.h.j[J.W1].clone()); return true; }
  // otherwise: rocket at the player when visible (global cooldown)
  if (!r.seen || !P.alive || operatorAway() || G.t - (Q.lastRpg ?? -99) < 9) return false;
  const d = r.h.pos.distanceTo(P.pos);
  if (d < 15 || d > 85 || !los(r.h.j[J.Hc], P.chest) || !los(r.h.j[J.W1], P.chest)) return false;
  Q.lastRpg = G.t;
  const from = r.h.j[J.W1].clone().setY(r.h.j[J.W1].y + 0.1);
  const tgt = _t.copy(P.chest).add(_o.set(rr(-2.5, 2.5), rr(-0.8, 1.5), rr(-2.5, 2.5)));
  fireRocket(from, _d.subVectors(tgt, from).normalize(), { speed: 48 });
  if (G.bark) G.bark('RU_01', r.h.pos, true);
  return true;
};
function fireAtDish(from) {
  const P5 = D.p5; P5.dishHit = true;
  const tgt = new THREE.Vector3(-3.5, 5.6, -0.5);
  play('rocket', { pos: from, vol: 1.2, ref: 25, roll: 0.6, rev: 0.4 });
  launchMissile(from, _d.subVectors(tgt, from).normalize(), { point: tgt, speed: 70, speed0: 40, turn: 6, dmg: 20,
    onBoom: () => {
      S.dish.off = 0.95; P5.stall = true; P5.ph = 'dish';
      for (let i = 0; i < 24; i++) G.fx.add.spawn(tgt.x, tgt.y, tgt.z, rr(-6, 6), rr(1, 7), rr(-6, 6), { life: rr(0.3, 0.8), size: 0.06, c: [1, 0.75, 0.35], grav: 12, drag: 0.5 });
      say('P5_GRIN_05', 0.4); say('P5_TRUCK_07', 0.4);
      after(1.5, () => { HUD.objective('上楼顶校正卫星天线'); HUD.setMarker(S.panelPos.clone().setY(S.panelPos.y + 1.2), ''); });
      if (G.bark) G.bark('RU_07', from, true);
    } });
}

function enterIgla(fromCk) {
  const P5 = D.p5;
  P5.ph = 'igla';
  after(fromCk ? 0.5 : 1.0, () => { HUD.objective('去军械库拿针式导弹'); HUD.setMarker(S.iglaPos.clone().setY(1.6), ''); });
  if (fromCk) { musicMode('p5final'); HUD.objective('去军械库拿针式导弹'); HUD.setMarker(S.iglaPos.clone().setY(1.6), ''); D.ck = 6; }
}

// three Juggernauts walk in (assault.js); the beat ends when all of them are down
G.p5JuggDown = () => {
  const P5 = D.p5; if (!P5 || P5.juggDone) return;
  P5.juggKills = (P5.juggKills || 0) + 1;
  if (P5.juggKills < JUGG_COUNT) { say('P5_GRIN_07A', 0.4); HUD.toast(`重装兵倒下了——还剩 ${JUGG_COUNT - P5.juggKills} 个`); HUD.objective(`击倒重装兵（还剩 ${JUGG_COUNT - P5.juggKills} 个）`); return; }
  P5.juggDone = true; say('P5_GRIN_07', 0.6);
  after(3, () => { if (P5.ph === 'defend') musicMode('p5defend'); });
};
G.p5JuggNear = () => { const P5 = D.p5; if (P5 && !P5.juggDone) { say('P5_TRUCK_02', 0.2); say('P5_SAND_05', 0.2); } };

G.p5TruckHit = () => {
  const P5 = D.p5, tr = D.truck;
  if (!tr || !P5 || P5.truckHit) return;
  P5.truckHit = P5.truckDead = true;
  clearDialogue();
  killTruck(tr, false);
  musicMode('p5loss');
  say('P5_GRIN_10', 0.5); say('P5_SAND_07', 0.8); say('P5_GRIN_11', 0.5);
  after(7, () => { if (P5.ph === 'hind') { enterIgla(false); D.ck = 6; G.saveCk?.(6); } });
  after(14, () => { if (P5.ph === 'igla' && !P5.hindDown) musicMode('p5final'); });
};

G.p5HindDown = () => {
  const P5 = D.p5;
  P5.hindDown = true;
  say('P5_GRIN_08', 1.2);
  musicMode('p5final');
  HUD.setLock(null);
  after(2, () => { P5.rate = 1.1; HUD.objective('守住雷达站，等待上传完成'); HUD.setMarker(null); });
};

G.onLaunch = (from, dir) => {
  const P5 = D.p5;
  const locked = Q.lockT >= 1.6 && G.hind && G.hind.visible && !G.hind.crashing;
  launchMissile(from, dir, { hind: locked ? G.hind : null, speed: 120, speed0: 30, turn: 2.8, dmg: 80 });
  Q.lockT = 0;
  if (P5 && !locked && !P5.dumbTip) { P5.dumbTip = true; after(1.5, () => HUD.setPrompt('先按住右键瞄准直升机，等方框变红再发射')); after(5, () => HUD.setPrompt(null)); }
};

// ---------- claymores ----------
const CLAY = [];
let clayProto = null;
function clayMesh() {
  if (!clayProto) {
    const g = new THREE.Group(), b = new Builder();
    b.boxC(0, 0.16, 0, 0.23, 0.13, 0.05, 'paint', 0x4b5a3a, 0, 0, 0, 0.012);
    b.boxC(0, 0.235, 0.005, 0.05, 0.02, 0.03, 'gun', 0xffffff);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.cyl(sx * 0.08, 0.05, sz * 0.02, 0.006, 0.006, 0.12, 'gun', 0xffffff, sz * 0.4, 0, sx * 0.3, 5);
    b.build(M, g, { cast: true });
    const lm = new THREE.MeshBasicMaterial({ color: 0xff2a1a, transparent: true, opacity: 0.45, depthWrite: false });
    for (const a of [-0.32, 0.32]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.006, 2.6), lm); l.position.set(Math.sin(a) * 1.3, 0.2, -Math.cos(a) * 1.3); l.rotation.y = -a; g.add(l); }
    clayProto = g;
  }
  return clayProto.clone();
}
function placeClaymore() {
  if (!(WP.clay > 0) || P.mounted || !P.grounded) return;
  const f = fwdYaw(P.yaw);
  const x = P.pos.x + f.x * 0.8, z = P.pos.z + f.z * 0.8;
  const y = supportAt(x, z, 0.05, P.pos.y + 0.4, 0.8).y;
  if (Math.abs(y - P.pos.y) > 0.5) { HUD.toast('这里放不了阔剑'); return; }
  const mesh = clayMesh(); mesh.position.set(x, y, z); mesh.rotation.y = P.yaw; G.scene.add(mesh);
  CLAY.push({ pos: new THREE.Vector3(x, y, z), dir: f.clone(), mesh, arm: 1.2, trig: -1 });
  WP.clay--; play('pin', { vol: 0.5, rev: 0 }); HUD.toast(`阔剑地雷已布设 · 剩余 ${WP.clay}`);
}
function updateClaymores(dt) {
  for (let i = CLAY.length - 1; i >= 0; i--) {
    const c = CLAY[i];
    if ((c.arm -= dt) > 0) continue;
    if (c.trig < 0) {
      for (const e of G.enemies) {
        if (!e.h.alive) continue;
        _e.subVectors(e.h.pos, c.pos); _e.y = 0;
        const d = _e.length();
        if (d < 3.4 && d > 0.05 && _e.dot(c.dir) / d > 0.25 && Math.abs(e.h.pos.y - c.pos.y) < 1.5) { c.trig = 0.22; play('lock', { pos: c.pos, vol: 0.8, ref: 4, rate: 1.6 }); break; }
      }
    } else if ((c.trig -= dt) <= 0) {
      G.scene.remove(c.mesh); CLAY.splice(i, 1);
      explodeAt(_d.copy(c.pos).addScaledVector(c.dir, 0.6).setY(c.pos.y + 0.5), 1.3, 7.5, 70);
    }
  }
}

// ---------- per-frame ----------
G.updatePart5 = (dt, rdt) => {
  const P5 = D.p5; if (!P5) return;
  updateStation(dt);
  G.stationBattle?.battlefield.update(dt);
  const approach=P5.up>=13&&P5.up<21.5?20:P5.up>=44&&P5.up<51.5?50:0;
  if(approach&&P5.ph==='defend'){
    const trail=P5.up-approach;
    S.column?.update(1+trail/6,.85*smooth((trail+6)*.58)*(1-smooth(trail*.68)),approach===20?-1:1);
  }else S.column?.update(0,0);
  updateMissiles(dt);
  updateClaymores(dt);
  updateAssault(dt, P5);
  updateHelos(dt);
  if(P5.heloIn)P5.heloActive=helosBusy();
  if(Q.wreck?.t>5.6){Q.wreck.body.remove();Q.wreck=null;}
  if (Q.wreck) {
    Q.wreck.t += dt;
    G.fx.embers?.feed(_o.copy(Q.wreck.pos).setY(Q.wreck.pos.y+1.36),1.88);
    if(Q.wreck.t>=Q.wreck.burst&&Q.wreck.burst<1.36){
      Q.wreck.burst+=.41;
      G.fx.explosion(Q.wreck.pos.clone().add(_o.set(rr(-3,3),rr(0,2),rr(-3,3))),1.16,{snow:false});
    }
    if (Math.random() < 0.5) G.fx.smoke(Q.wreck.pos, { size: 2, grow: 5, life: 5, color: 0x1a1918, alpha: 0.55, vy: 2.5, wind: 1 });
    if (Math.random() < 0.6) G.fx.add.spawn(Q.wreck.pos.x + rr(-1.5, 1.5), Q.wreck.pos.y + rr(0, 1), Q.wreck.pos.z + rr(-1.5, 1.5), 0, rr(1, 3), 0, { life: 0.4, size: 1.2, c: [1, 0.5, 0.15], alpha: 1 });
  }
  if (P5.ph === 'finale') return updateFinale(dt, rdt, P5);
  let prompt = null, holdK = null;
  const near = (p, r) => p && Math.hypot(P.pos.x - p.x, P.pos.z - p.z) < r && Math.abs(P.pos.y - p.y) < 1.6;
  const holdF = (sec) => {
    if (key('KeyF')) Q.hold += dt; else Q.hold = 0;
    holdK = Q.hold / sec;
    if (Q.hold >= sec) { Q.hold = 0; return true; }
    return false;
  };
  // ---- phases
  if (P5.ph === 'approach') {
    if (IN_BLDG(P.pos.x, P.pos.z) || Math.hypot(P.pos.x, P.pos.z - 5) < 4 || D.t > 40) {
      P5.ph = 'gen';
      say('P5_TRUCK_06', 0.3);
      after(1.0, () => { HUD.objective('启动发电机'); HUD.setMarker(S.genPos.clone().setY(1.5), ''); });
    }
  } else if (P5.ph === 'gen') {
    if (near(S.genPos, 1.9)) {
      prompt = '按住 <kbd>F</kbd> 启动发电机';
      if (holdF(1.4)) {
        P5.ph = 'power';
        const motor=S.genPos.clone().setY(1);
        play('ignition',{pos:motor,vol:.62,ref:4,rev:.16,rate:1.07,prio:true});
        after(.8,()=>{play('breaker',{pos:S.panelPos,vol:.56,ref:5});setPower(true);});
        after(2.34,()=>{A.genLoop=loop('genset',{pos:motor,vol:.21,ref:4});});
        HUD.objective(null); HUD.setMarker(null);
        say('P5_TRUCK_01', 2.5); say('P5_SAND_03', 0.2); say('P5_GRIN_02', 0.3);
        after(3.0, () => spawnWave(1));
        after(9.0, startDefend);
      }
    } else Q.hold = 0;
  } else if (P5.ph === 'defend' || P5.ph === 'dish' || P5.ph === 'hind' || P5.ph === 'igla') {
    pressureUpload(P5,dt);
    // upload progress
    if (!P5.stall) {
      const cap = P5.hindDown ? 99 : P5.juggDone || P5.ph !== 'defend' ? 95 : 70;
      P5.up = Math.min(cap, P5.up + P5.rate * dt);
    }
    HUD.setUpload(P5.up, P5.stall);
    setUplink('up', P5.up);
    // milestone lines + waves
    if (!P5.krasDone && P5.up > 10) { P5.krasDone = true; say('P5_KRAS_01', 0.5); }
    if (!P5.l25 && P5.up >= 25) { P5.l25 = true; say('P5_GRIN_03'); }
    if (!P5.l50 && P5.up >= 50) { P5.l50 = true; say('P5_GRIN_04'); }
    if (P5.wave === 1 && P5.up >= 16) { P5.wave = 2; spawnWave(2); }
    assaultEvents(P5); // scripted vehicle arrivals live in assault.js
    if (P5.wave === 2 && P5.up >= 36) { P5.wave = 3; spawnWave(3); }
    // the dish gets hit at 55% (an RPG raider does it; force it if none is in position)
    if (!P5.dishHit && P5.up >= 55) {
      P5.stall = true;
      P5.dishWait = (P5.dishWait || 0) + dt;
      if (P5.dishWait > 2.5) fireAtDish(new THREE.Vector3(rr(-12, 12), ground5(0, -60) + 2, -60));
    }
    if (P5.ph === 'dish') {
      if (P5.wave < 4) { P5.wave = 4; spawnWave(4); }
      if (near(S.panelPos, 1.5)) {
        prompt = '按住 <kbd>F</kbd> 校正天线';
        if (holdF(2.0)) {
          P5.ph = 'defend'; P5.stall = false; P5.dishDone = true; P5.rate = 0.55; S.dish.off = 0;
          play('panel',{pos:S.panelPos,vol:.78,ref:4});
          say('P5_SAND_09', 0.1); say('P5_GRIN_06', 0.4);
          HUD.objective('守住雷达站，直到情报上传完毕'); HUD.setMarker(null);
          D.ck = 5; if (G.saveCk) G.saveCk(5); HUD.locCard(['检查点', '天线已校正']);
          P5.up = Math.max(P5.up, 56);
        }
      } else Q.hold = 0;
    }
    // ~58%, once the dish is back: two Mi-8s fast-rope a squad each outside the north fence (helo.js)
    if (P5.dishDone && !P5.heloIn && P5.up >= 58) {
      P5.heloIn = true; P5.heloT = D.t;
      sendHelos();
      say('P5_TRUCK_08', 3.0); say('P5_SAND_10', 0.4);
      after(3.5, () => HUD.toast('两架运输直升机从北面飞来——用楼顶 DShK 或 RPG 打它们'));
    }
    // juggernaut at 70%
    if (P5.dishDone && !P5.juggSpawned && P5.up >= 69.5 && (!helosBusy() || D.t - (P5.heloT ?? -1e9) > 50)) {
      P5.juggSpawned = true; P5.rate = 0.35; P5.juggKills = 0;
      sendJuggernauts(); // three, on foot from the north; Truck calls them when the first reaches the gate (G.p5JuggNear)
      if (G.bark) after(1.0, () => G.bark('RU_08', new THREE.Vector3(0, 1, -40), true));
      musicMode('p5jugg');
      HUD.objective('击倒三名重装兵');
      after(8, () => { if (!P5.juggDone && !P5.juggKills) HUD.objective('击倒三名重装兵（打头部，或用手雷、RPG）'); });
    }
    if (P5.juggDone && !P5.hindIn && P5.up >= 80) {
      P5.hindIn = true; P5.ph = 'hind';
      HUD.objective('守住雷达站');
      new StationHind();
      say('P5_TRUCK_03', 4.0);
      after(14, () => { if (G.hind && !G.hind.crashing) { G.hind.state = 'strafe5'; G.hind.stT = 0; } });
      spawnWave(6);
    }
    if (P5.ph === 'igla') {
      if (WP.throwT < 0 && !WP.hasIgla && near(S.iglaPos, 1.8)) {
        prompt = '按 <kbd>F</kbd> 拿起针式导弹';
        if (hit('KeyF')) {
          giveIgla(); play('stock',{vol:.63,rev:.13});
          HUD.objective('击落雌鹿直升机'); HUD.setMarker(null);
          P5.iglaTip = D.t;
          musicMode('p5final');
        }
      }
      if (WP.hasIgla && WP.st.igla.ammo + WP.st.igla.reserve <= 0 && near(S.iglaPos, 1.8)) {
        prompt = '按 <kbd>F</kbd> 补充导弹'; if (hit('KeyF')) { WP.st.igla.reserve = 2; play('ammo',{vol:.72,rate:1.22,rev:.13}); }
      }
      if (P5.iglaTip && D.t - P5.iglaTip < 7) prompt = prompt || '按住 <kbd>右键</kbd> 对准直升机锁定，方框变红后按 <kbd>左键</kbd> 发射';
    }
    // keep the pressure up: refill toward a target head-count whenever it drops (vehicles and waves come on top; cap 16)
    pressure(dt, P5);
    // Igla lock-on
    iglaLock(dt);
    if (WP.throwT < 0 && hit('Digit4')) placeClaymore();
    if (!prompt && near(S.ammoPos, 1.1)) { prompt = '按 <kbd>F</kbd> 补充弹药与手雷'; if (hit('KeyF')) { for (const k of Object.keys(WP.st)) if (WDEF[k] && (k === WP.prim || k === 'pistol' || k === WP.launch)) WP.st[k].reserve = Math.max(WP.st[k].reserve, WDEF[k].reserve); WP.nades = Math.max(WP.nades, 4); WP.clay = Math.max(WP.clay || 0, 3); play('ammo',{vol:.72,rate:1.22,rev:.13}); HUD.toast('弹药、手雷、阔剑已补满'); } }
    if (!P.mounted && WP.throwT < 0 && P.pos.distanceTo(GUN_PIVOT) < 2.4) prompt = prompt || '按 <kbd>F</kbd> 使用 DShK 重机枪';
    if (!P5.clayTip && WP.clay > 0 && P5.ph === 'defend') { P5.clayTip = D.t; }
    if (P5.clayTip && D.t - P5.clayTip < 6) prompt = prompt || '按 <kbd>4</kbd> 在脚下布设阔剑地雷（敌人靠近自动引爆）';
    if (near(S.iglaPos, 1.8) && P5.ph !== 'igla' && (WP.clay || 0) < 3) { prompt = prompt || '按 <kbd>F</kbd> 拿取阔剑地雷'; if (hit('KeyF')) { WP.clay = 3; play('clasp',{vol:.52,rev:.1}); } }
    // the upload climbs to 99% and stalls -> finale (RPG at the player)
    if (P5.hindDown && !P5.l90 && P5.up >= 95 && P5.up < 98) { P5.l90 = true; say('P5_GRIN_12'); }
    if (P5.hindDown && P5.up >= 99 && !P5.fin) {
      P5.fin = true;
      if (P.mounted) dismount();
      HUD.setHold(null); HUD.setPrompt(null); HUD.setLock(null); Q.hold = 0;
      startFinale(P5, { IN_BLDG, clearBattle });
      return;
    }
  }
  // The rack works as soon as the player enters the building. Story actions
  // and the Igla keep priority, even before the generator comes online.
  if(!P.mounted&&WP.throwT<0&&!holdK&&!prompt?.includes('>F<')&&!P5.fin){
    const rb=nearestSlot(S.rack,P.pos);
    if(rb&&canTake(rb.id,WP)){
      prompt=rackChoice(WDEF[rb.id].name,false);
      if(hit('KeyF')){
        giveWeapon(rb.id);play('stock',{vol:.69,rev:.12});HUD.toast('已拿取 '+WDEF[rb.id].name);
      }
    }
  }
  // death of the player handled by director's onPlayerDeath (fail screen)
  HUD.setHold(holdK);
  G.otherPrompt = !!prompt;
  HUD.setPrompt(prompt || G.pickPrompt || null);
};

function iglaLock(dt) {
  const h = G.hind;
  if (WP.cur !== 'igla' || !h || !h.visible || h.crashing || WP.adsT < 0.6) { Q.lockT = Math.max(0, Q.lockT - dt * 3); HUD.setLock(null); return; }
  G.camera.getWorldDirection(_d);
  _e.subVectors(h.pos, G.camera.position);
  const dist = _e.length(); _e.normalize();
  const ang = Math.acos(clamp(_d.dot(_e), -1, 1));
  if (ang < 0.14 && dist < 420) {
    Q.lockT += dt;
    Q.lockBeep -= dt;
    const locked = Q.lockT >= 1.6;
    if (Q.lockBeep <= 0) { Q.lockBeep = locked ? 0.09 : 0.28; play('lock', { vol: locked ? 0.5 : 0.35, rev: 0, rate: locked ? 1.4 : 1 }); }
    HUD.setLock(locked ? 'locked' : 'seek', h.pos);
  } else { Q.lockT = Math.max(0, Q.lockT - dt * 2); HUD.setLock(Q.lockT > 0 ? 'seek' : null, h.pos); }
}

// clear the battlefield when the screen goes black after the RPG (nothing may hurt the player any more)
function clearBattle() {
  for (const e of G.enemies) e.h.remove();
  G.enemies.length = 0; TOK.n = 0;
  clearAssault(); clearHelos(); clearNades();
  for (const r of Q.missiles) G.scene.remove(r.mesh); Q.missiles.length = 0;
  for (const c of CLAY) G.scene.remove(c.mesh); CLAY.length = 0;
  if (G.hind && !G.hind.crashing) G.hind.remove();
  G.rockets && (G.rockets.length = 0);
  D.timers.length = 0;
}
G.p5FinalCard = () => finalCard();
function finalCard() {
  G.state = 'end';
  stopAllLoops(); A.genLoop = null;
  if (document.pointerLockElement) document.exitPointerLock();
  const st = G.stats, time = Math.round(G.real - st.t0);
  const acc = st.shots ? Math.round((st.hits / st.shots) * 100) : 0;
  HUD.say(null); HUD.hideBig();
  HUD.show(false);
  HUD.showMenu('end', `<div class="m-card wide"><div class="m-eyebrow">弃于寒冬 · 全剧终</div><div class="m-h">Metal 0-1，完毕。</div>
    <div class="m-stats"><div><span>用时</span><b>${Math.floor(time / 60)}:${String(time % 60).padStart(2, '0')}</b></div><div><span>击毙</span><b>${st.kills}</b></div><div><span>命中率</span><b>${acc}%</b></div><div><span>阵亡</span><b>${st.deaths}</b></div></div>
    ${rescueCard()}
    <p class="m-note">故事接《使命召唤：现代战争 3》的「尘归尘」。</p>
    <div class="m-actions"><button class="btn primary" data-a="again">重新开始战役</button><button class="btn" data-a="north">留灯人 · 进入支线</button><button class="btn" data-a="menu">返回标题</button></div></div>`, {
    '[data-a=north]': () => G.onRetry(8),
    '[data-a=again]': () => G.onRetry && G.onRetry(10),
    '[data-a=menu]': () => G.showTitle(),
  });
}

export function p5Debug() { return { Q, P5: D.p5 }; }
if (typeof window !== 'undefined') window.__p5 = () => ({ Q, P5: D.p5, S });
