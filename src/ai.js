import { G, THREE, rr, clamp, damp, yawOf, angDiff, fwdYaw, pick } from './core.js';
import { peekFromCover,shaken } from './fireteam.js';
import { screened } from './field-screen.js';
import { changingMag,pace } from './field-drill.js';
import { directSections } from './field-command.js';
import { assignRescue,rescueStep } from './field-rescue.js';
import { markFacility } from './field-sabotage.js';
import { stumbleStep } from './watch-stumble.js';
import { Human, J } from './humans.js';
import { los, supportAt, groundY } from './physics.js';
import { play } from './audio.js';
import { T, CARS, GUN_PIVOT, DECK, carAt, COVER, deckY } from './train.js';
import { available, blockedAgain, chooseCover, friendlyInLine, scanContact } from './contact.js';

import { TOK, requestToken, releaseToken, shootAtPlayer, shootAt, updateCombat, setLoadout, rollLoadout, enemyFire, enemyFireAt, aimTime, burstOf, tryDown, downedUpdate, enemyMelee, mateMelee, nearbyGrenade, prepareLob, prepareScreen, releaseLob, suppress, callout, glint, AI } from './combat.js';
export { TOK, requestToken, releaseToken, shootAtPlayer, shootAt };

const _o = new THREE.Vector3(), _d = new THREE.Vector3(), _t = new THREE.Vector3(), _e = new THREE.Vector3();

// ---------- train enemies ----------
export const SPAWNS = [
  // [x, z, kind]  cover is the obstacle at +z of the position (toward the player)
  [-0.95, 8.4, 'c'], [0.95, 12.6, 'c'],
  [0.75, -0.6, 'c'], [-0.75, -5.8, 'c'],
  [-0.95, -14.8, 'c'], [0.95, -18.6, 'c'], [-0.95, -22.2, 'c'],
  [0.78, -28.6, 'c'], [-0.78, -32.4, 'c'], [0.72, -35.8, 'c'],
  [-0.95, -42.0, 'c'], [0, 0, 'gunner'], [0.6, -49.6, 'rusher'],
];

export class Enemy {
  constructor(x, z, kind) {
    this.h = new Human('ru');
    this.h.hp = kind === 'gunner' ? 70 : 100;
    this.h.watchRunner=this.h.deckWalker=kind!=='gunner';
    this.kind = kind; this.home = new THREE.Vector3(x, 0, z);
    this.state = 'idle'; this.t = rr(0.5, 2); this.active = false; this.hasTok = false; this.burst = 0;
    this.h.yaw = Math.PI; // face +z (toward the rear)
    fwdYaw(this.h.yaw, this.h.aim); // keep the lowered weapon aligned before the first visual contact
    const sup = supportAt(x, z, 0.2, 3, 3);
    this.h.pos.set(x, sup.y, z);
    if (kind !== 'gunner') setLoadout(this, kind === 'rusher' ? pick(['saiga', 'smg']) : rollLoadout(2));
    this.canDown = kind !== 'gunner'; this.hitDir = new THREE.Vector3(); this.stagT = 0;
    this.h.onLethal = (dmg, dir, part, op) => tryDown(this, dir, part, op);
    this.h.onDeath = (part) => {
      releaseToken(this); this.downed = false;
      if (Math.random() < 0.5) play('thud', { pos: this.h.pos, vol: 0.5, ref: 4 });
      if (G.onEnemyKilled) G.onEnemyKilled(this);
    };
    this.h.onHurt = (dmg, dir) => {
      if (this.downed) return;
      if (this.state === 'fire' || this.state === 'aim') { this.state = 'cover'; this.t = rr(0.6, 1.2); releaseToken(this); }
      this.wake();
      if (this.h.hp > 0 && G.bark && Math.random() < 0.6) G.bark('RU_05', this.h.pos, true);
      if (this.h.hp > 0 && Math.random() < 0.5) this.wantMove = true;
      if (this.h.hp > 0 && this.kind !== 'gunner') { this.stagT = 0.3; if (dir) this.hitDir.set(dir.x, 0, dir.z); }
    };
    if (kind === 'gunner') this.updateGunnerPos();
    G.enemies.push(this);
  }
  wake() { if (!this.active) { this.active = true; this.state = 'cover'; this.t = rr(1.0, 2.2); if (G.bark && Math.random() < 0.45) G.bark(pick(['RU_01', 'RU_04']), this.h.pos); } }
  updateGunnerPos() {
    const D = T.dshk; const f = fwdYaw(D.yaw.rotation.y), h = this.h;
    h.pos.set(GUN_PIVOT.x - f.x * 0.95, DECK, GUN_PIVOT.z - f.z * 0.95);
    h.yaw = D.yaw.rotation.y;
    // hands stay on the spade grips, also before he is alerted (he visibly mans the gun)
    D.yaw.updateMatrixWorld(true); h.noWeapon = true;
    if (!this.active) h.aim.copy(f);
    h.grips = h.grips || { R: new THREE.Vector3(), L: new THREE.Vector3() };
    D.pitch.localToWorld(h.grips.R.set(0.09, -0.02, 0.5)); D.pitch.localToWorld(h.grips.L.set(-0.09, -0.02, 0.5));
  }
  update(dt) {
    const h = this.h; if (!h.alive) return;
    const P = G.player;
    if(h.stumble&&!this.downed)return stumbleStep(this,dt,catchStep);
    h.vel.set(0, 0, 0); h.onGround = false;
    if (this.downed) return downedUpdate(this, dt);
    if(shaken(this,dt,releaseToken)||changingMag(this,dt,releaseToken))return;
    const eye = _o.copy(h.j[J.Hc]);
    if (!this.active) {
      h.crouchT = 0; h.aimTarget = 0.2;
      // Proximity and gunfire can wake a guard without giving him an aiming point.
      const d2 = h.pos.distanceToSquared(P.pos);
      if (d2 < 14 ** 2 || (G.t - G.lastShotT < 0.1 && d2 < 22 ** 2)) this.wake();
      else if (d2 < 34 ** 2 && scanContact(this, dt, eye, 34)) this.wake();
      return;
    }
    if (this.kind === 'gunner') { // v7: heavy MG with its own fire cadence (no attack token: he was starved and never fired)
      const D = T.dshk;
      D.pitch.updateMatrixWorld(true);
      const mz = D.pitch.localToWorld((this.mzV || (this.mzV = new THREE.Vector3())).copy(D.muzzleLocal)); // own vector: shootAtPlayer reuses _e
      const due = this.t <= dt && this.state === 'fire';
      const scan = (this.losT || 0) <= dt || due;
      const contact = scanContact(this, dt, mz, 80, null, due);
      const onP = contact && !contact.shared && G.t - contact.at < 3;
      if (scan && !onP) {
        this.mt = trainMate(mz, 70);
        if (this.mt) this.matePoint = (this.matePoint || new THREE.Vector3()).copy(this.mt.h.j[J.Ne]);
      }
      const tgt = onP ? contact.point : this.mt?.h.alive && !this.mt.h.hidden ? this.matePoint : null;
      if (tgt) h.aim.subVectors(tgt, GUN_PIVOT).normalize();
      else if (contact) h.aim.subVectors(contact.point, GUN_PIVOT).normalize();
      else fwdYaw(D.yaw.rotation.y, h.aim);
      const wy = yawOf(h.aim), wp = Math.asin(clamp(h.aim.y, -0.5, 0.6));
      D.yaw.rotation.y += clamp(angDiff(D.yaw.rotation.y, wy), -1.8 * dt, 1.8 * dt);
      D.pitch.rotation.x = damp(D.pitch.rotation.x, wp, 5, dt);
      this.updateGunnerPos(); h.crouchT = 0.25; h.aimTarget = 0;
      this.t -= dt;
      if (this.state === 'fire') {
        if (!tgt) { this.state = 'cover'; this.t = 0.8; }
        else if (this.t <= 0) {
          if (friendlyInLine(h, mz, tgt)) { this.state = 'cover'; this.t = 0.45; return; }
          D.movement?.shot(G.t);
          this.t = 0.11; this.burst--; h.recoil = 1; D.pitch.rotation.x += 0.012;
          const near = mz.distanceToSquared(tgt) < 900;
          if (onP && this.seen) shootAtPlayer(mz, { shooter: h, dmg: 13, acc: 0.65, snd: near ? 'dshk' : 'dshk_far', vol: near ? 0.8 : 1.1, flash: 2.2, width: 0.05, tracer: 0.75 });
          else shootAt(h, mz, _t.copy(tgt).add(_o.set(rr(-0.7, 0.7), rr(-0.4, 0.5), rr(-0.7, 0.7))), { dmg: 0, skip: 'ru', spread: 0.03, tracer: 0.7, snd: near ? 'dshk' : 'dshk_far', vol: 0.9 });
          if (this.burst <= 0) { this.state = 'cover'; this.t = rr(1.5, 2.7); if (G.bark && Math.random() < 0.2) G.bark('RU_02', h.pos); }
        }
      } else if (this.t <= 0) {
        if (tgt && Math.abs(angDiff(D.yaw.rotation.y, wy)) < 0.1) { this.state = 'fire'; this.burst = 5 + (Math.random() * 5 | 0); this.t = 0.15; }
        else this.t = 0.25;
      }
      return;
    }
    this.t -= dt;
    const force = this.t <= 0 && (this.state === 'fire' || this.state === 'peek' || this.state === 'cover');
    const target = scanContact(this, dt, eye, Infinity, null, force);
    const dist = target ? target.point.distanceTo(eye) : Infinity;
    peekFromCover(this,target);
    const close = dist < 5, w = this.w;
    if (this.state !== 'aimM' && this.state !== 'fireM' && this.state !== 'move') {
      if (target) h.aim.subVectors(target.point, eye).normalize();
      else fwdYaw(h.yaw, h.aim);
      h.yaw += clamp(angDiff(h.yaw, yawOf(h.aim)), -4 * dt, 4 * dt);
    }
    if (enemyMelee(this, dt, 1.085)) return;
    const nd = nearbyGrenade(this);
    if (nd) {
      if (this.dodge !== nd) {
        this.dodge = nd; this.dest = this.lob = null;
        const car = carAt(h.pos.z);
        const dir = Math.sign(h.pos.z - nd.pos.z) || 1;
        this.escapeZ = car ? (dir > 0 ? car.z1 - 0.6 : car.z0 + 0.6) : h.pos.z;
        this.state = 'cover'; releaseToken(this);
      }
      // Walk around the crates via the centre lane and stay on the current car.
      laneMove(h, 0, this.escapeZ, 3.8, dt);
      h.crouchT = 0; h.aimTarget = 0.2;
      this.t = 0.4; this.relT = 0.6;
      return;
    }
    this.dodge = null;
    if (!this.seen && (this.state === 'aim' || this.state === 'fire')) {
      this.state = 'cover'; this.t = 0.35; releaseToken(this);
    }
    // hit: flinch and stagger half a step back along the shot (same car, centre-lane rules)
    if (this.stagT > 0) {
      // Pointer lock and render-only frames can hold time at zero. Keep
      // the pose and muzzle finite until the knockback can actually move.
      if (dt <= 0) return;
      this.stagT -= dt; h.crouchT = 0.25; h.aimTarget = 0.2;
      const car = carAt(h.pos.z);
      let nz = h.pos.z + Math.sign(this.hitDir.z || 1) * 1.72 * Math.max(0,this.stagT/.3)**2 * dt;
      if (car) nz = clamp(nz, car.z0 + 0.5, car.z1 - 0.5);
      if (Math.abs(supportAt(h.pos.x, nz, 0.2, h.pos.y, 0.4).y - h.pos.y) < 0.2) { h.vel.z = (nz - h.pos.z) / dt; h.pos.z = nz; }
      return;
    }
    if (this.state === 'throw') {
      h.crouchT = 0; h.aimTarget = 0;
      if (this.t <= 0) releaseLob(this);
      return;
    }
    // Runtime cars are copies of the definitions referenced by COVER. Match by index.
    this.relT = (this.relT ?? rr(7, 13)) - dt;
    if (this.kind === 'c' && this.state === 'cover' && (this.relT <= 0 || this.wantMove)) {
      this.relT = rr(8, 14) * w.hold; this.wantMove = false;
      const car = carAt(h.pos.z), opts = [];
      if (car && !car.falling) for (const c of COVER.enemy) {
        if (c.car !== (CARS[car.idx] || car) || Math.hypot(c.x - h.pos.x, c.z - h.pos.z) <= 1 || !available(this, c)) continue;
        const score = Math.abs(c.z - h.pos.z) * 0.35 + (target ? w.pref * Math.abs(c.z - target.foot.z) : 0) + rr(0, 1.5);
        opts.push({ spot: c, score });
      }
      this.dest = chooseCover(this, opts, target, h.pos.y);
      if (this.dest) { this.state = 'move'; releaseToken(this); }
    }
    switch (this.state) {
      case 'move':
        h.crouchT = 0.35; h.aimTarget = 0.3;
        if (laneMove(h, this.dest.x, this.dest.z, 3.4 * w.spd, dt)) { this.dest = null; this.state = 'cover'; this.t = rr(0.4, 1.0); }
        break;
      case 'peek':
      case 'cover':
        h.crouchT = this.kind === 'rusher' || this.state === 'peek' ? 0 : 1; h.aimTarget = 0.3;
        if (this.kind === 'rusher' && target && target.foot.z < -20) { // charge toward the player along the center lane
          const tz = target.foot.z + 5.2*Math.sign(h.pos.z-target.foot.z||1);
          const dz = clamp(tz - h.pos.z, -3.5, 3.5)*pace(h);
          if (Math.abs(tz - h.pos.z) > 1.0) { h.vel.z = dz; h.pos.z += dz * dt; h.pos.x = damp(h.pos.x, 0, 3, dt); const s = supportAt(h.pos.x, h.pos.z, 0.2, h.pos.y, 0.6); h.pos.y = s.y; }
        }
        if (this.t <= 0) {
          if (!this.seen && this.state === 'cover' && this.kind !== 'rusher') { this.state = 'peek'; this.t = 0.33; break; }
          this.state = 'cover';
          if (prepareScreen(this,dist)||prepareLob(this, dist, 0.55) || suppress(this)) break;
          if (this.seen && friendlyInLine(h, eye, target.point)) {
            if (blockedAgain(this)) this.wantMove = true;
            this.t = rr(0.4, 0.7); break;
          }
          if (this.seen && (close || requestToken(this))) {
            this.state = 'aim'; this.t = close ? 0.15 : aimTime(this);
          } else if (!this.seen && Math.random() < 0.3 && (this.mt = trainMate(eye))) {
            this.matePoint = (this.matePoint || new THREE.Vector3()).copy(this.mt.h.j[J.Ne]);
            this.state = 'aimM'; this.t = 0.35;
          } else this.t = rr(0.45, 0.85);
        }
        break;
      case 'supp':
        if (G.t > this.suppUntil || !this.suppPoint) { this.state = 'cover'; this.t = 0.5; break; }
        h.crouchT = 0; h.aimTarget = 1; h.aim.subVectors(this.suppPoint, eye).normalize();
        if (this.t <= 0) {
          this.t = w.rate * rr(0.95, 1.2); this.burst--; h.recoil = 1;
          enemyFireAt(this, _e.copy(h.j[J.W1]), this.suppPoint);
          if (this.burst <= 0) { this.state = 'cover'; this.t = rr(1.4, 2.8); }
        }
        break;
      case 'aim':
        h.crouchT = 0; h.aimTarget = 1;
        if (w.gk === 'dmr') glint(this, dist);
        if (this.t <= 0) { this.state = 'fire'; this.burst = burstOf(this); this.t = 0; }
        break;
      case 'fire':
        h.crouchT = 0; h.aimTarget = 1;
        if (this.t <= 0) {
          if (enemyFire(this, _e.copy(h.j[J.W1]), dist) === null) {
            if (blockedAgain(this)) this.wantMove = true;
            this.state = 'cover'; this.t = rr(0.4, 0.8); releaseToken(this); break;
          }
          this.blockedAt = -Infinity;
          this.t = w.rate * rr(0.9, 1.15); this.burst--; h.recoil = 1;
          if (this.burst <= 0) { this.state = 'cover'; this.t = (close ? rr(0.3, 0.6) : rr(1.2, 2.6)) * w.pause; releaseToken(this); if (G.bark && Math.random() < 0.18) G.bark('RU_02', this.h.pos); }
        }
        break;
      case 'aimM': case 'fireM': { // pin down a squad mate the player can't see
        const m = this.mt;
        if (!m || !m.h.alive || m.h.hidden || (this.t <= 0 && !los(eye, m.h.j[J.Ne]))) { this.state = 'cover'; this.t = 0.5; break; }
        if (this.t <= 0) this.matePoint.copy(m.h.j[J.Ne]);
        h.crouchT = 0; h.aimTarget = 1;
        h.aim.subVectors(this.matePoint, eye).normalize(); h.yaw += clamp(angDiff(h.yaw, yawOf(h.aim)), -5 * dt, 5 * dt);
        if (this.state === 'aimM') { if (this.t <= 0) { this.state = 'fireM'; this.burst = burstOf(this); this.t = 0; } break; }
        if (this.t <= 0) {
          this.t = w.rate * rr(0.9, 1.15); this.burst--; h.recoil = 1;
          enemyFireAt(this, _e.copy(h.j[J.W1]), _d.copy(this.matePoint).add(_o.set(rr(-0.6, 0.6), rr(-0.3, 0.6), rr(-0.6, 0.6))));
          if (this.burst <= 0) { this.state = 'cover'; this.t = rr(1.4, 2.6); }
        }
        break;
      }
    }
  }
}
function trainMate(eye, range = 40) {
  for (const m of G.mates) { if (!m.h.alive || m.h.hidden || m.arc) continue; if (m.h.pos.distanceTo(eye) < range && los(eye, m.h.j[J.Ne])) return m; }
  return null;
}

export function spawnTrainEnemies(minZ = -999) {
  for (const [x, z, k] of SPAWNS) {
    if (k !== 'gunner' && z > minZ) continue;
    new Enemy(x, z, k);
  }
}

if (typeof window !== 'undefined') window.__spawnTrain = spawnTrainEnemies; // test hook (tools/t_bridge.py)
// ---------- walking on the train: centre lane between cars, never drop into a gap
const _lane = new THREE.Vector3();
function catchStep(h,dt) {
  const z=h.pos.z+h.vel.z*dt,x=clamp(h.pos.x+h.vel.x*dt,-1.28,1.28);
  const car=carAt(h.pos.z);
  const nz=car&&h.pos.z>=car.z0+.35&&h.pos.z<=car.z1-.35?clamp(z,car.z0+.35,car.z1-.35):z;
  const ny=deckY(x,nz,h.pos.y);
  if(Math.abs(ny-h.pos.y)<.29)h.pos.set(x,ny,nz);
}
export function laneMove(h, tx, tz, speed, dt) {
  speed*=pace(h);
  const dx = tx - h.pos.x, dz = tz - h.pos.z;
  let vx = 0, vz = 0;
  if (Math.abs(dz) > 0.35) {
    if (Math.abs(h.pos.x) > 0.16) vx = -Math.sign(h.pos.x) * speed;
    else { vz = Math.sign(dz) * Math.min(speed, Math.abs(dz) * 3); vx = -h.pos.x * 4; }
  } else if (Math.abs(dx) > 0.06) vx = Math.sign(dx) * Math.min(speed * 0.8, Math.abs(dx) * 4);
  h.pos.x += vx * dt; h.pos.z += vz * dt;
  h.pos.x = clamp(h.pos.x, -1.35, 1.35);
  h.pos.y = deckY(h.pos.x, h.pos.z, h.pos.y);
  h.vel.set(vx, 0, vz); h.onGround = false; // deck walkers are in the train frame: no world-scroll compensation in the gait speed
  const moving = Math.abs(vx) + Math.abs(vz) > 0.05;
  if (moving) h.yaw += clamp(angDiff(h.yaw, yawOf(_lane.set(vx, 0, vz))), -7 * dt, 7 * dt);
  return !moving && Math.abs(dx) < 0.12 && Math.abs(dz) < 0.4;
}

// ---------- teammates ----------
export class Mate {
  constructor(name, head, offs) {
    this.name = name;
    this.h = new Human('us', { head, invuln: true, name: name, torso: name === 'TRUCK' ? 'torso_big' : null });
    this.offs = offs; this.mode = 'idle'; this.target = new THREE.Vector3(); this.fireT = rr(0.5, 1.5); this.burst = 0;
    this.speed = 4.2; this.arc = null; this.spot = null; this.cs = 'move'; this.ct = 0; this.pickT = 0;
    G.mates.push(this);
  }
  place(x, z, y = null) {
    const s = supportAt(x, z, 0.2, 5, 5);
    this.h.pos.set(x, y ?? s.y, z); this.target.copy(this.h.pos);
  }
  jumpTo(x, y, z, dur = 0.55, h = 0.8) {
    this.h.onGround = false;
    this.arc = { from: this.h.pos.clone(), to: new THREE.Vector3(x, y, z), t: 0, dur, h };
  }
  // best visible target: exposed shooters first, then the nearest; downed men last (finish them when nothing else is up)
  pickTarget(fromEye) {
    if (!fromEye && !G.order) { // cached for a few frames (line-of-sight tests are the expensive part)
      this.ptT = (this.ptT || 0) - (G.dt || 0.016);
      if (this.ptT > 0 && (!this.tgtE || this.tgtE.h.alive)) return this.ptC;
      this.ptT = 0.2;
    }
    const eye = fromEye || this.h.j[J.Hc];
    let best = null, bd = 60, be = null;
    const focus=G.order?.visible && G.order.enemy;
    if(focus?.active && focus.h.alive && !focus.downed && focus.h.j?.[J.Ne] && focus.h.j[J.Ne].distanceToSquared(eye)<3600 && los(eye,focus.h.j[J.Ne])) {
      // A marked target can outrank an exposed vehicle, but never bypass a teammate's sight test.
      best=focus.h.j[J.Ne]; be=focus; bd=-100;
    }
    for (const e of G.enemies) {
      if (!e.h.alive || !e.active) continue;
      const d = e.h.j[J.P].distanceTo(eye) + (e.downed ? 14 : 0) - (e.state === 'fire' || e.state === 'aim' || e.state === 'supp' ? 6 : 0) - (e === this.tgtE ? 8 : 0); // stay on one man until he drops
      if (d < bd && !screened(eye,e.h.j[J.Ne]) && los(eye, e.h.j[J.Ne])) { bd = d; best = e.h.j[J.Ne]; be = e; }
    }
    for (const s of G.sleds) {
      if (s.dead) continue;
      const tgt = s.gunner && s.gunner.alive ? s.gunner : s.driver;
      if (!tgt || !tgt.alive) continue;
      const d = tgt.j[J.P].distanceTo(eye);
      if (d < bd + 10 && los(eye, tgt.j[J.Ne])) { bd = d; best = tgt.j[J.Ne]; be = null; }
    }
    if (!best && G.hind && G.hind.visible && G.hind.pos.distanceTo(eye) < 220) best = G.hind.pos;
    if (be) { // callouts about what we see
      if (AI.quietT > 12 || !this.engaged) { this.engaged = true; if (AI.quietT > 12) callout(this, 'MC_CONTACT'); }
      if (be.firedMG && !AI.seen.mg) { AI.seen.mg = 1; callout(this, 'MC_MG'); }
      else if (be.w && be.w.gk === 'dmr' && be.state === 'aim' && !AI.seen.dmr) { AI.seen.dmr = 1; callout(this, 'MC_SNIPER'); }
      else if (be.w && be.w.gk === 'shotgun' && be.state === 'rush' && !AI.seen.sg) { AI.seen.sg = 1; callout(this, 'MC_SHOTGUN'); }
    }
    if (!fromEye) { this.tgtE = be; this.ptC = best; }
    if (best) this.lastTgtT = G.t;
    return best;
  }
  fireAt(tgt, dt) {
    const h = this.h;
    h.aim.subVectors(tgt, h.j[J.Hc]).normalize();
    h.yaw += clamp(angDiff(h.yaw, yawOf(h.aim)), -5 * dt, 5 * dt);
    h.aimTarget = 1;
    if (this.reloadT > 0) { this.reloadT -= dt; h.aimTarget = 0.3; return false; }
    this.fireT -= dt;
    if (this.fireT <= 0) {
      if (this.burst <= 0) this.burst = 3 + (Math.random() * 3 | 0);
      this.burst--; this.fireT = this.burst > 0 ? 0.11 : rr(0.7, 1.6);
      h.recoil = 1;
      const isHind = G.hind && tgt === G.hind.pos;
      // aim error ~0.3 m at the target whatever the range (a trained shooter), capped up close
      const sp = clamp(0.3 / Math.max(1, tgt.distanceTo(h.j[J.W1])), 0.005, 0.02);
      shootAt(h, _e.copy(h.j[J.W1]), isHind ? _t.copy(tgt).add(_o.set(rr(-2, 2), rr(-1, 1), rr(-2, 2))) : _t.set(tgt.x, tgt.y - 0.12, tgt.z), { dmg: isHind ? 0 : 34, hitChance: 0.6, skip: 'us', snd: G.weaponDef?.('m4')?.far ?? 'm4', vol: 0.75, spread: sp, by: isHind ? null : this });
      if (isHind && Math.random() < 0.4) G.hind.hurt(4, null);
      this.mag = (this.mag ?? 30) - 1;
      if (this.mag <= 0) { this.mag = 30; this.burst = 0; this.reloadT = rr(1.8, 2.4); play('magout', { pos: h.pos, vol: 0.4, ref: 3 }); if (Math.random() < 0.35) callout(this, 'MC_RELOAD'); }
      return this.burst <= 0;
    }
    return false;
  }
  update(dt) {
    const h = this.h; if (h.hidden) return;
    if (this.custom) return this.custom(dt);
    h.vel.set(0, 0, 0);
    if (this.arc) {
      const a = this.arc; a.t += dt; const u = Math.min(1, a.t / a.dur);
      h.pos.lerpVectors(a.from, a.to, u); h.pos.y += Math.sin(u * Math.PI) * a.h;
      h.crouchT = 0.5; h.aimTarget = 0;
      if (u >= 1) { this.arc = null; this.target.copy(h.pos); if (this.onArcDone) { const f = this.onArcDone; this.onArcDone = null; f(); } }
      return;
    }
    if (this.mode === 'run' || this.mode === 'ground' || this.mode === 'jump') return this.groundUpdate(dt);
    if ((this.mode === 'follow' || this.mode === 'hold') && mateMelee(this, dt)) return;
    if (this.mode === 'cab') { // Grinch heading for the cab: vault the sandbag ring, then the door
      if (h.pos.z > -44.4) laneMove(h, 0, -44.6, 5, dt);
      else if (h.pos.z > -49) { this.jumpTo(0.95, DECK, -49.3, 0.55, 0.75); this.onArcDone = () => this.target.set(0.85, 0, -50.7); }
      else laneMove(h, this.target.x, this.target.z, 3.5, dt);
      h.aimTarget = 0; h.crouchT = 0;
      return;
    }
    if (this.mode === 'hold') { // stand at an assigned spot and fight
      const arrived = laneMove(h, this.target.x, this.target.z, 3.5, dt);
      const tgt = arrived ? this.pickTarget() : null;
      h.crouchT = 0;
      if (tgt) this.fireAt(tgt, dt); else { h.aimTarget = 0.4; }
      return;
    }
    // follow: leapfrog between cover spots behind the battle line
    this.pickT -= dt;
    if (this.pickT <= 0 || !this.spot) { this.pickT = 0.6; this.chooseSpot(); }
    const sp = this.spot;
    const arrived = laneMove(h, sp.x, sp.z, this.speed, dt);
    if (!arrived) { this.cs = 'move'; h.crouchT = 0; h.aimTarget = 0.2; h.aim.copy(fwdYaw(h.yaw, _d)); h.aim.y = -0.1; return; }
    if (this.cs === 'move') { this.cs = 'crouch'; this.ct = rr(0.6, 1.4); }
    this.ct -= dt;
    const standEye = _o.copy(h.pos).setY(h.pos.y + 1.62);
    if (this.cs === 'crouch') {
      h.crouchT = 1; h.aimTarget = 0.5;
      h.yaw += clamp(angDiff(h.yaw, 0), -4 * dt, 4 * dt); // face the engine
      if (this.ct <= 0) { const t = this.pickTarget(standEye); this.cs = t ? 'peek' : 'crouch'; this.ct = t ? rr(1.4, 2.6) : rr(0.6, 1.2); }
    } else if (this.cs === 'peek') {
      h.crouchT = 0;
      const tgt = this.pickTarget();
      if (!tgt || this.ct <= 0) { this.cs = 'crouch'; this.ct = rr(1.0, 2.2); }
      else if (this.fireAt(tgt, dt) && Math.random() < 0.5) { this.cs = 'crouch'; this.ct = rr(0.8, 1.8); }
    }
  }
  chooseSpot() {
    const P = G.player;
    let line = -999;
    for (const e of G.enemies) if (e.h.alive && e.kind !== 'gunner') line = Math.max(line, e.h.pos.z);
    const want = P.pos.z + this.offs[1];
    const taken = G.mates.filter((m) => m !== this && m.spot).map((m) => m.spot);
    let best = null, bd = 1e9;
    for (const c of COVER.mate) {
      if (line > -999 && c.z < line + 3.5) continue;
      if (taken.some((t) => Math.abs(t.z - c.z) < 1 && Math.abs(t.x - c.x) < 0.5)) continue;
      const d = Math.abs(c.z - want) + (c.z < P.pos.z - 6 ? 6 : 0);
      if (d < bd) { bd = d; best = c; }
    }
    if (!best || bd > 7) { // open ground on the centre lane
      let z = clamp(want, line > -999 ? line + 4.5 : -44.5, 30);
      if (taken.some((t) => Math.abs(t.z - z) < 1)) z += 1.4;
      best = { x: this.offs[0] * 0.5, z, h: 0 };
    }
    if (!this.spot || Math.abs(best.z - this.spot.z) > 0.6 || Math.abs(best.x - this.spot.x) > 0.3) this.spot = best;
  }
  groundUpdate(dt) {
    const h = this.h;
    if (this.mode === 'ground') { h.pos.z += G.v * dt; this.target.z += G.v * dt; }
    const dx = this.target.x - h.pos.x, dz = this.target.z - h.pos.z, dist = Math.hypot(dx, dz);
    if (dist > 0.3) {
      const sp = Math.min(this.speed, dist * 3);
      h.vel.x = (dx / dist) * sp; h.vel.z = (dz / dist) * sp;
      h.pos.x += h.vel.x * dt; h.pos.z += h.vel.z * dt;
      h.yaw += clamp(angDiff(h.yaw, yawOf(_d.set(dx, 0, dz))), -6 * dt, 6 * dt);
    }
    h.pos.y = groundY(h.pos.x, h.pos.z);
    if (this.mode === 'ground') h.vel.z += G.v;
    h.onGround = true;
    h.aimTarget = 0; if (this.mode !== 'ground') h.crouchT = 0;
  }
}

export function updateAI(dt) {
  updateCombat(dt);
  if(dt>0&&G.state==='play'){
    assignRescue(AI.command);
    directSections(AI.command,suppress);
    markFacility(G.survival);
  }
  for (const e of G.enemies){
    if(e.relieve&&rescueStep(e,dt,nearbyGrenade,catchStep))continue;
    e.update(dt);
  }
  for (const m of G.mates) {
    m.update(dt);
    const rem=m.reloadT||0;
    if(rem>0){
      m.h.magSpan=Math.max(rem,m.h.magSpan||0);m.h.reloadPhase=1-rem/m.h.magSpan;
    }else if(m.h.magSpan){m.h.magSpan=m.h.reloadPhase=0;}
  }
}

export function mateFollow() {}
