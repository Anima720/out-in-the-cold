// Ground-combat AI shared by Parts 1, 2 and 4: the Raider enemy, the squad mates' scripted behaviour (mateCustom),
// station routing through the fence gaps, and the steering helper. Split out of part5.js (v6) so AI work and
// Part 4 story work can proceed in separate files.
import { G, THREE, rr, ri, clamp, pick, yawOf, angDiff } from './core.js';
import { Human, J } from './humans.js';
import { moveChar, los } from './physics.js';
import { requestToken, releaseToken, shootAtPlayer, shootAt, AI, WPN, setLoadout, rollLoadout, enemyFire, enemyFireAt, aimTime, burstOf, tryDown, downedUpdate, enemyMelee, mateMelee, mateYield, nearbyGrenade, prepareLob, prepareScreen, releaseLob, suppress, pinned, nearestMate, callout, glint } from './combat.js';
import { available, blockedAgain, claimedByOther, chooseCover, escapePoint, friendlyInLine, knownContact, scanContact } from './contact.js';
import { P } from './player.js';
import { play } from './audio.js';
import { S, ground5 } from './station.js';
import { choosePost, clearBarrel, fold, underFire, workPost } from './watch-cover.js';
import { stumbleStep } from './watch-stumble.js';
import { crossLow,crossing } from './stride.js';
import { peekFromCover,shaken } from './fireteam.js';
import { issueMagazine,changingMag,pace } from './field-drill.js';
import { closeQuarters,coverMove } from './watch-section.js';
import { engageFacility } from './field-sabotage.js';

const _o = new THREE.Vector3(), _t = new THREE.Vector3(), _e = new THREE.Vector3(), _d = new THREE.Vector3();
const postStates=new Set(['advance','cover','peek','aim','fire']);
const faceYaw = (h, y, dt, r = 4) => { h.yaw += clamp(angDiff(h.yaw, y), -r * dt, r * dt); };
const faceTarget = (h, dir, dt) => { h.aim.copy(dir).normalize(); faceYaw(h, yawOf(h.aim), dt, 5); };
export const INSIDE = (x, z) => Math.abs(x) < 29.8 && z > -29.8 && z < 25.8;
export const IN_BLDG = (x, z) => Math.abs(x) < 7.9 && Math.abs(z) < 4.9;
export const ENTRY = G.stationEntries?.() || [{ o: [0, -34], i: [0, -26.5] }];

export function route(from, to) {
  const pts = [];
  const fin = INSIDE(from.x, from.z), tin = INSIDE(to.x, to.z);
  if (tin !== fin) {
    let best = ENTRY[0], bd = 1e9;
    for (const e of ENTRY) {
      const a = fin ? e.i : e.o, b = fin ? e.o : e.i;
      const d = Math.hypot(a[0] - from.x, a[1] - from.z) + Math.hypot(b[0] - to.x, b[1] - to.z);
      if (d < bd) { bd = d; best = e; }
    }
    const a = fin ? best.i : best.o, b = fin ? best.o : best.i;
    if (Math.hypot(a[0] - from.x, a[1] - from.z) > 0.45) pts.push({ x: a[0], z: a[1] }); // match walk arrival radius; don't cut across a narrow gap's fence edge
    pts.push({ x: b[0], z: b[1] });
  }
  pts.push({ x: to.x, z: to.z });
  return pts;
}

// steer a character toward (tx,tz) through the collision world; sidesteps when stuck. returns true on arrival
export function walk(ent, h, tx, tz, speed, dt) {
  const dx = tx - h.pos.x, dz = tz - h.pos.z, d = Math.hypot(dx, dz);
  if (d < 0.45) { h.vel.x = h.vel.z = 0; moveChar(h, dt, false); return true; }
  speed*=pace(h);
  let vx = (dx / d) * speed, vz = (dz / d) * speed;
  ent.chk = (ent.chk ?? 1) - dt;
  if (ent.chk <= 0) { if ((ent.lastD ?? 1e9) - d < 0.3) { ent.detour = 0.9; ent.side = -(ent.side || 1); } ent.lastD = d; ent.chk = 1; }
  if (ent.detour > 0) { ent.detour -= dt; const s = ent.side || 1; vx = vx * 0.25 + (-dz / d) * s * speed; vz = vz * 0.25 + (dx / d) * s * speed; }
  h.vel.x = vx; h.vel.z = vz;
  moveChar(h, dt, false);
  return false;
}
export function prep(h, r = 0.3) { h.r = r; h.h = 1.75; h.grounded = true; }

// ---------- enemies ----------
// Behaviour: advance from cover spot to cover spot by tiers (maxTier bounds how deep they come), crouch in cover and
// peek to fire (crouched if the cover is low enough to shoot over), react to hits (flinch, stagger, relocate),
// suppress where the player was last seen, flank a pinned player, fall back when wounded and alone, lob grenades
// at a camping player, melee anyone in arm's reach. Loadout (combat.js WPN) shapes all of it.
export class Raider {
  constructor(x, z, o = {}) {
    if(o.watch)this.watch=o.watch;
    this.jugg = !!o.jugg;
    const h = this.h = new Human(this.jugg ? 'jg' : 'ru');
    h.watchRunner=!this.jugg;
    h.hp = this.jugg ? 1500 : 100;
    prep(h, this.jugg ? 0.4 : 0.3);
    h.pos.set(x, (G.groundFn || ground5)(x, z) + 0.05, z);
    h.yaw = yawOf(_t.set(-x, 0, -z));
    this.active = true; this.hasTok = false; this.burst = 0; this.t = rr(0.3, 1); this.losT = 0; this.hiddenT = 0; this.lastSeenT = -99;
    this.maxTier = o.maxTier ?? 2; this.tier = -1; this.spot = null; this.path = []; this.state = 'advance';
    this.side = Math.random() < 0.5 ? -1 : 1; this.coverT = 0; this.rpg = !!o.rpg; this.cover = o.cover || null; this.noRoute = !!o.cover;
    this.lastSeen = new THREE.Vector3(); this.hitDir = new THREE.Vector3(); this.stagT = 0;
    if (this.jugg) { this.wk = 'pkm'; this.w = WPN.pkm; issueMagazine(h,G.weaponDef?.('pkm')||{mag:100,reload:[4.6,5]}); h.dropWeapon = 'pkm'; h.dropAtt = G.rollAtt?.('pkm') ?? null; }
    else setLoadout(this, this.rpg ? 'rpg' : o.wk || rollLoadout(G.lvl));
    this.canDown = !this.jugg && !this.rpg && !o.noDown;
    h.onLethal = (dmg, dir, part, op) => tryDown(this, dir, part, op);
    h.onDeath = () => {
      releaseToken(this); this.freeSpot(); this.downed = false;
      if (Math.random() < 0.5) play('thud', { pos: h.pos, vol: 0.5, ref: 4 });
      if (this.jugg && G.p5JuggDown) G.p5JuggDown();
    };
    h.onHurt = (dmg, dir) => {
      if (this.jugg || this.downed) return;
      if(this.watch?.tactics){
        underFire(this,true);
        if(h.hp>0&&G.bark&&Math.random()<.5)G.bark('RU_05',h.pos,true);
        return;
      }
      if (this.state === 'aim' || this.state === 'fire' || this.state === 'supp') { this.state = 'cover'; this.t = rr(0.5, 1.0); releaseToken(this); }
      if (h.hp > 0 && G.bark && Math.random() < 0.5) G.bark('RU_05', h.pos, true);
      this.hurtMove = true;
      if (h.hp > 0 && this.state !== 'advance') { this.stagT = 0.32; if (dir) this.hitDir.set(dir.x, 0, dir.z).normalize(); }
    };
    G.enemies.push(this);
    if (!this.jugg) this.pickNext(); else this.state = 'pause';
  }
  freeSpot() {
    if(this.watch?.tactics)fold(this);
    if (this.spot?.used === this) this.spot.used = null;
    this.spot = null;
  }
  takeSpot(c,path) {
    if (claimedByOther(this, c)) return false;
    this.freeSpot(); this.spot = c; c.used = this; this.tier = c.tier;
    this.path = path || (this.noRoute ? [{ x: c.x, z: c.z }] : route(this.h.pos, c));
    this.chk = 1; this.lastD = Infinity; this.detour = this.stkN = 0; this.stkT = 2;
    this.state = 'advance'; releaseToken(this); return true;
  }
  // Advance by tier. Without a sighting, choose by walking distance and spacing alone.
  pickNext(same) {
    if(this.watch?.tactics)return choosePost(this);
    const p = this.h.pos, target = knownContact(this);
    const opts = [], CL = this.cover || S.cover;
    for (let t = same ? this.tier : Math.min(this.maxTier, this.tier + 1); t >= Math.max(0, this.tier) && !opts.length; t--) {
      for (const c of CL) {
        if (c.tier !== t || c === this.spot || !available(this, c)) continue;
        let score = Math.hypot(c.x - p.x, c.z - p.z) + rr(0, 3);
        if (target) score += this.w.pref * Math.hypot(c.x - target.foot.x, c.z - target.foot.z);
        opts.push({ spot: c, score });
      }
    }
    const best = chooseCover(this, opts, target);
    if (best) this.takeSpot(best);
    else { this.state = 'cover'; this.coverT = this.spot ? rr(6, 10) : rr(2.5, 4); }
  }
  arrive() { this.state = 'cover'; this.coverT = (this.retreat ? rr(12, 18) : rr(8, 15)) * this.w.hold; this.t = rr(0.3, 0.9); this.flank = this.retreat = false; }
  // the player is pinned down: one man at a time works around to a spot well off the main line of fire
  tryFlank(dist) {
    if (AI.flankT > 0 || !pinned(this) || this.rpg || this.flankDone || this.w.gk === 'pkm' || this.w.gk === 'dmr' || dist > 45) return false;
    const target = knownContact(this), pos = target.foot, h = this.h;
    // Use the local firing line. A lone runner can't recruit an absent or remote squad.
    let cx = 0, cz = 0, count = 0, support = null;
    for (const o of G.enemies) {
      if (o === this || !o.h.alive || o.h.hidden || o.h.sit || o.downed || !o.active || o.h.pos.distanceToSquared(h.pos) > 36 * 36) continue;
      const c = knownContact(o);
      if (!c || c.point.distanceToSquared(target.point) > 36) continue;
      count++; cx += o.h.pos.x - pos.x; cz += o.h.pos.z - pos.z;
      if (!o.seen && o.state === 'cover' && !o.mel && !(o.stagT > 0) && (o.w?.gk === 'pkm' || o.w?.gk === 'rifle')) support = o;
    }
    if (count < 2) return false;
    const cl = Math.hypot(cx, cz) || 1; cx /= cl; cz /= cl;
    const opts = [];
    for (const c of this.cover || S.cover) {
      if (c === this.spot || c.tier > this.maxTier || !available(this, c)) continue;
      const dx = c.x - pos.x, dz = c.z - pos.z, d = Math.hypot(dx, dz);
      if (d < 6 || d > 28) continue;
      const ca = (dx * cx + dz * cz) / d; if (ca > 0.5) continue;
      const dm = Math.hypot(c.x - h.pos.x, c.z - h.pos.z); if (dm < 4 || dm > 40) continue;
      opts.push({ spot: c, score: ca * 8 + dm * 0.2 + d * 0.1 + rr(0, 2) });
    }
    const best = chooseCover(this, opts, target);
    if (!best) { AI.flankT = 2; return false; }
    this.takeSpot(best); this.flank = this.flankDone = true; AI.flankT = rr(12, 18); AI.stats.flanks++;
    if (support) suppress(support, true);
    const m = nearestMate(h.pos, 40); if (m) callout(m, 'MC_FLANK');
    return true;
  }
  // wounded and alone with two guns on him: fall back to a spot further from the player
  tryRetreat(dist) {
    // A watch unit can duck or sidestep into nearby cover, but never
    // receives the campaign order to abandon its position when isolated.
    if(this.watch)return false;
    const target = knownContact(this);
    if (!target || this.retreatDone || this.rpg || dist > 24 || (this.retCk = (this.retCk ?? 0) - 1) > 0) return false;
    this.retCk = 3;
    const h = this.h;
    let nf = 0; for (const o of G.enemies) if (o !== this && o.h.alive && !o.downed && o.h.pos.distanceToSquared(h.pos) < 196) nf++;
    let foes = 1; for (const m of G.mates) if (m.h.alive && !m.h.hidden && m.h.pos.distanceToSquared(h.pos) < 400 && los(h.j[J.Hc], m.h.j[J.Ne])) foes++;
    if (!((h.hp < 50 && nf <= 1) || (nf === 0 && foes >= 2))) return false;
    this.retreatDone = true;
    if (Math.random() < 0.45) return false; // some stand and fight
    const CL = this.cover || S.cover, opts = [];
    for (const c of CL) {
      if (c === this.spot || c.tier > this.tier || !available(this, c)) continue;
      const dm = Math.hypot(c.x - h.pos.x, c.z - h.pos.z); if (dm < 3 || dm > 26) continue;
      if (Math.hypot(c.x - target.foot.x, c.z - target.foot.z) < dist + 5) continue;
      opts.push({ spot: c, score: dm });
    }
    const best = chooseCover(this, opts, target);
    if (!best) return false;
    this.takeSpot(best); this.retreat = true; AI.stats.retreats++;
    const m = nearestMate(h.pos, 40); if (m) callout(m, 'MC_RETREAT');
    return true;
  }
  decide(dist, eye) {
    const w = this.w;
    const target = knownContact(this);
    if (this.rpg) {
      // A watch gunner carries one launcher for both air and ground shots.
      if(this.watch?.rpgReady>G.t){this.t=this.watch.rpgReady-G.t;return;}
      // The scripted dish strike must remain available even without a player contact.
      // The other branch in p5Rpg requires a current clear shot to the chest.
      const mz = this.h.j[J.W1];
      this.seen = this.seen && !!target && los(mz, P.chest) && !friendlyInLine(this.h, mz, target.point);
      if (G.p5Rpg?.(this)) {
        this.t = rr(3, 5); this.h.crouchT = 0; this.h.aimTarget = 1;
        if(this.watch)this.watch.rpgReady=G.t+this.t;
      } else this.t = rr(0.8, 1.6);
      return;
    }
    if (target && (prepareScreen(this,dist)||this.tryFlank(dist) || this.tryRetreat(dist) || prepareLob(this, dist, 0.45))) return;
    if (this.seen && target) {
      const pos = target.foot, h = this.h;
      const sameSide = G.lvl !== 5 || (INSIDE(h.pos.x, h.pos.z) === INSIDE(pos.x, pos.z) && !IN_BLDG(pos.x, pos.z) && pos.y < 2);
      if (w.gk === 'shotgun' && sameSide && dist > 6 && dist < 17 && AI.rushT <= 0 && los(_e.copy(h.pos).setY(h.pos.y + 0.6), _d.copy(pos).setY(pos.y + 0.6))) {
        AI.rushT = rr(7, 11); this.freeSpot(); this.state = 'rush'; this.t = 3; releaseToken(this); return;
      }
      const close = dist < 6;
      if (friendlyInLine(h, eye, target.point)) {
        this.t = rr(0.4, 0.7);
        if (blockedAgain(this)) this.pickNext(this.tier >= this.maxTier);
        return;
      }
      if (close || requestToken(this)) {
        this.state = 'aim'; this.t = close ? rr(0.12, 0.25) : aimTime(this);
        this.lowFire = los(_e.set(h.pos.x, h.pos.y + 1.02, h.pos.z), target.point);
        return;
      }
    }
    if (suppress(this)) return;
    if (!this.seen && Math.random() < 0.55 && (this.mt = visibleMate(eye))) {
      this.matePoint = (this.matePoint || new THREE.Vector3()).copy(this.mt.h.j[J.Ne]);
      this.state = 'aimM'; this.t = 0.35; return;
    }
    this.t = rr(0.55, 1.05);
  }
  update(dt) {
    const h = this.h; if (!h.alive) return;
    if (this.downed) return downedUpdate(this, dt);
    if(h.vault)return crossing(this,dt);
    if(h.stumble)return stumbleStep(this,dt);
    if(shaken(this,dt,releaseToken)){moveChar(h,dt,false);return;}
    if(changingMag(this,dt,releaseToken)){moveChar(h,dt,false);return;}
    const eye = _o.copy(h.j[J.Hc]);
    this.t -= dt;
    const force = this.t <= 0 && (this.state === 'fire' || this.state === 'peek' || this.state === 'cover');
    const target = scanContact(this, dt, eye, Infinity, null, force);
    if(!this.watch)peekFromCover(this,target);
    const toP = target ? _t.subVectors(target.point, eye) : _t.set(-Math.sin(h.yaw), 0, -Math.cos(h.yaw));
    const dist = target ? toP.length() : Infinity;
    // A short anti-equipment burst suspends the current route. It neither
    // supplies a player sighting to the squad nor consumes a player token.
    if(this.watch&&!this.facilityOrder&&!(G.t<this.watch.pinnedUntil)&&!this.dodge&&this.watch.counterFire?.(this,eye,dt,dist)){
      if(this.watch.tactics)fold(this);
      return;
    }
    if (this.jugg) return this.juggUpdate(dt, dist, toP, target);
    if ((!this.watch?.tactics||closeQuarters(this,dt))&&enemyMelee(this, dt, 1.085)) {
      if(this.watch?.tactics){fold(this);releaseToken(this);}
      moveChar(h, dt, false); return;
    }
    const nd = nearbyGrenade(this);
    if (nd) {
      this.facilityOrder=null;
      if (this.dodge !== nd) {
        if(this.watch?.tactics)this.watch.avoid=this.spot;
        releaseToken(this); this.freeSpot(); this.path.length = 0;
        this.state = 'cover'; this.lob = null; this.flank = this.retreat = false;
        this.detour = 0; this.lastD = Infinity; this.chk = 1;
      }
      const dest = escapePoint(this, nd);
      this.t = 0.4; this.coverT = 0.5;
      walk(this, h, dest.x, dest.z, 4.5, dt);
      h.crouchT = 0; h.aimTarget = 0.2;
      if (h.vel.x || h.vel.z) faceTarget(h, _d.set(h.vel.x, 0, h.vel.z), dt);
      return;
    }
    if(this.watch?.tactics&&(this.dodge||G.t>=this.watch.retryAt))this.pickNext();
    this.dodge = null;
    if(this.facilityOrder&&engageFacility(this,dt,dist))return;
    if (!this.seen && (this.state === 'fire' || this.state === 'aim' || this.state === 'rush')) {
      releaseToken(this); this.state = 'cover'; this.t = 0.35; h.vel.x = h.vel.z = 0;
      if (!this.spot) this.coverT = Math.min(this.coverT, 1.5);
    }
    // hit: flinch and stagger back along the shot before doing anything else
    if (this.stagT > 0) {
      this.stagT -= dt; h.crouchT = 0.3; h.aimTarget = 0.15;
      const recoil=1.9*Math.max(0,this.stagT/.32)**2;
      h.vel.x = this.hitDir.x * recoil; h.vel.z = this.hitDir.z * recoil; moveChar(h, dt, false);
      return;
    }
    if(this.state==='advance'&&crossLow(this,this.spot,dt))return;
    if(this.watch?.tactics&&this.spot?.post&&postStates.has(this.state))return workPost(this,dt,target,dist);
    const w = this.w;
    switch (this.state) {
      case 'advance': {
        const fast = this.flank || this.retreat;
        h.crouchT = fast ? 0.15 : 0.3; h.aimTarget = 0.35;
        const wp = this.path[0];
        if (!wp) { this.arrive(); break; }
        if (walk(this, h, wp.x, wp.z, (fast ? 5.0 : 4.3) * w.spd, dt)) { this.path.shift(); this.stkN = 0; }
        if ((this.stkT = (this.stkT ?? 2) - dt) <= 0) { // no headway for a while: re-plan, then give up on that spot
          this.stkT = 2;
          if (!this.stkP) this.stkP = h.pos.clone();
          this.stkN = h.pos.distanceTo(this.stkP) < 0.6 ? (this.stkN || 0) + 1 : 0; this.stkP.copy(h.pos);
          if (this.stkN === 3 && this.spot) { this.path = this.noRoute ? [{ x: this.spot.x, z: this.spot.z }] : route(h.pos, this.spot); this.side = -this.side; }
          else if (this.stkN >= 5) { this.stkN = 0; this.freeSpot(); this.arrive(); this.coverT = rr(2, 4); }
        }
        if (Math.abs(h.vel.x) + Math.abs(h.vel.z) > 0.3) { h.aim.set(h.vel.x, 0, h.vel.z).normalize(); h.yaw += clamp(angDiff(h.yaw, yawOf(h.aim)), -7 * dt, 7 * dt); }
        break;
      }
      case 'rush': { // shotgunner closing in on the player, weapon up
        h.crouchT = 0.1; h.aimTarget = 0.8; faceTarget(h, toP, dt);
        if (dist < 5.5 || this.t <= 0 || !this.seen) { this.state = 'aim'; this.t = 0.15; this.lowFire = false; this.coverT = Math.min(this.coverT, rr(3, 5)); h.vel.x = h.vel.z = 0; moveChar(h, dt, false); break; }
        walk(this, h, target.foot.x, target.foot.z, 4.6, dt);
        break;
      }
      case 'cover':
        h.vel.x = h.vel.z = 0; moveChar(h, dt, false);
        h.crouchT = 1; h.aimTarget = 0.3; faceTarget(h, toP, dt);
        this.coverT -= dt;
        if (this.coverT <= 0 || this.hurtMove) {
          const hurt = this.hurtMove; this.hurtMove = false;
          if (this.tier < this.maxTier || (this.cover && w.pref > 0.5)) { this.pickNext(this.tier >= this.maxTier); break; }
          if (hurt && Math.random() < 0.6) { this.pickNext(true); break; }  // relocate after taking a hit
          this.coverT = rr(6, 12) * w.hold;
        }
        if (this.t <= 0) {
          if (this.seen) this.decide(dist, eye);
          else { this.state = 'peek'; this.t = rr(0.28, 0.39); }
        }
        break;
      case 'peek': // rise before testing actual visibility above a crate or a parapet
        h.vel.x = h.vel.z = 0; moveChar(h, dt, false);
        h.crouchT = 0; h.aimTarget = 0.65; faceTarget(h, toP, dt);
        if (this.t <= 0) { this.state = 'cover'; this.decide(dist, eye); }
        break;
      case 'aim':
        h.vel.x = h.vel.z = 0; moveChar(h, dt, false);
        h.crouchT = this.lowFire ? 0.85 : 0; h.aimTarget = 1; faceTarget(h, toP, dt);
        if (w.gk === 'dmr') glint(this, dist);
        if (this.t <= 0) { this.state = 'fire'; this.burst = burstOf(this); this.t = 0; }
        break;
      case 'fire':
        h.crouchT = this.lowFire ? 0.85 : 0; h.aimTarget = 1; faceTarget(h, toP, dt);
        if (this.t <= 0) {
          if (enemyFire(this, _e.copy(h.j[J.W1]), dist) === null) {
            this.state = 'cover'; releaseToken(this); this.t = rr(0.4, 0.8);
            if (blockedAgain(this)) this.pickNext(this.tier >= this.maxTier);
            break;
          }
          this.blockedAt = -Infinity;
          this.t = w.rate * rr(0.9, 1.15); this.burst--; h.recoil = 1;
          if (this.burst <= 0) { this.state = 'cover'; this.t = rr(1.2, 2.6) * w.pause; releaseToken(this); if (G.bark && Math.random() < 0.15) G.bark(pick(['RU_02', 'RU_06']), h.pos); }
        }
        break;
      case 'supp': // suppressive fire at the player's last position (stands up to clear the cover)
        h.vel.x = h.vel.z = 0; moveChar(h, dt, false);
        if (G.t > this.suppUntil || !this.suppPoint) { this.state = 'cover'; this.t = 0.5; break; }
        h.crouchT = 0; h.aimTarget = 1; h.aim.subVectors(this.suppPoint, eye).normalize(); h.yaw += clamp(angDiff(h.yaw, yawOf(h.aim)), -5 * dt, 5 * dt);
        if (this.t <= 0) {
          this.t = w.rate * rr(0.95, 1.2); this.burst--; h.recoil = 1;
          enemyFireAt(this, _e.copy(h.j[J.W1]), this.suppPoint);
          if (this.burst <= 0) { this.state = 'cover'; this.t = rr(1.4, 2.8); }
        }
        break;
      case 'aimM': case 'fireM': {
        const m = this.mt;
        if (!m || !m.h.alive || m.h.hidden || (this.t <= 0 && !los(eye, m.h.j[J.Ne]))) { this.state = 'cover'; this.t = 0.5; break; }
        if (this.t <= 0) this.matePoint.copy(m.h.j[J.Ne]);
        h.crouchT = 0; h.aimTarget = 1;
        h.aim.subVectors(this.matePoint, eye).normalize(); h.yaw += clamp(angDiff(h.yaw, yawOf(h.aim)), -5 * dt, 5 * dt);
        if (this.state === 'aimM') { if (this.t <= 0) { this.state = 'fireM'; this.burst = burstOf(this); this.t = 0; } break; }
        if (this.t <= 0) {
          this.t = w.rate * rr(0.9, 1.15); this.burst--; h.recoil = 1;
          enemyFireAt(this, _e.copy(h.j[J.W1]), _d.copy(this.matePoint).add(_o.set(rr(-0.6, 0.6), rr(-0.3, 0.6), rr(-0.6, 0.6))));
          if (this.burst <= 0) { this.state = 'cover'; this.t = rr(1.2, 2.4); }
        }
        break;
      }
      case 'throw':
        h.vel.x = h.vel.z = 0; moveChar(h, dt, false);
        h.crouchT = 0; h.aimTarget = 0; faceTarget(h, toP, dt);
        if (this.t <= 0 && releaseLob(this) && G.bark) G.bark('RU_09', h.pos);
        break;
      default: this.state = 'cover'; this.t = 0.3;
    }
  }
  juggUpdate(dt, dist, toP, target) {
    const h = this.h;
    if ((!this.watch||closeQuarters(this,dt))&&enemyMelee(this,dt,1.085)) { moveChar(h,dt,false); return; }
    h.crouchT = 0; h.aimTarget = 1;
    h.aim.copy(toP).normalize();
    h.yaw += clamp(angDiff(h.yaw, yawOf(h.aim)), -2.2 * dt, 2.2 * dt);
    this.repathT = (this.repathT ?? 0) - dt;
    if (!this.spot?.breach&&!this.spot?.screen&&(this.repathT <= 0 || this.tracking !== !!target)) {
      this.repathT = 2; this.tracking = !!target;
      // With no sighting, close on the fixed station approach, never the unseen player.
      const pos = target?.foot;
      const tgt = !pos ? { x: 0, z: -9 } : IN_BLDG(pos.x, pos.z) || pos.y > 3 ? { x: clamp(pos.x, -5, 5), z: -9 } : pos;
      this.path = route(h.pos, tgt);
    }
    const wp = this.path[0];
    // A heavy keeps pressing down his lane until he can brace the gun.
    // Use separate halt and restart distances to avoid shuffling in place.
    if(this.watch){
      const w=this.watch;
      w.planted=this.seen&&dist<(w.planted?11:9.5)&&!(G.t<w.shiftUntil&&dist>8);
    }
    if (dist > 3.5 && !this.watch?.planted && wp && h.meleeT < 0) { if (walk(this, h, wp.x, wp.z, 1.7, dt)) this.path.shift(); }
    else { h.vel.x = h.vel.z = 0; moveChar(h, dt, false); }
    if (!target && (h.vel.x || h.vel.z)) faceTarget(h, _d.set(h.vel.x, 0, h.vel.z), dt);
    this.stepT = (this.stepT ?? 0) - dt * Math.hypot(h.vel.x, h.vel.z);
    if (this.stepT <= 0) { this.stepT = 0.9; play('thud', { pos: h.pos, vol: 0.35, ref: 6, rate: 0.7 }); }
    if (this.state === 'fire') {
      if (!this.seen) { this.state = 'pause'; this.t = 0.55; return; }
      if (this.t <= 0) {
        this.t = 0.085; this.burst--;
        if(this.watch&&(!target||!clearBarrel(h,target.point))){
          this.watch.shiftUntil=G.t+.9;this.state='pause';this.t=.42;return;
        }
        const fired = shootAtPlayer(_e.copy(h.j[J.W1]), { shooter: h, dmg: 7, acc: 0.55, snd: G.weaponDef?.('pkm')?.far ?? 'ak_far', vol: 1.0, tracer: 0.7, flash: 1.6, rate: 0.84 });
        if (fired !== null) {
          h.recoil = 1;
          if(this.watch?.planted)coverMove(this,target);
        }
        if (this.burst <= 0 || fired === null) { this.state = 'pause'; this.t = rr(0.8, 1.4); }
      }
    } else if (this.t <= 0) {
      if (this.seen) { this.state = 'fire'; this.burst = 10 + ri(0, 8); this.t = 0; }
      else if (!this.seen && (this.mt = visibleMate(_o.copy(h.j[J.Hc])))) {
        this.t = 0.9; this.jmBurst = 5; this.jmT = 0;
      } else this.t = 0.4;
    }
    if (this.jmBurst > 0 && (this.jmT -= dt) <= 0) { // short burst at a mate the player can't see
      this.jmBurst--; this.jmT = 0.09;
      if (this.mt && this.mt.h.alive && !this.mt.h.hidden && los(h.j[J.Hc], this.mt.h.j[J.Ne])) { h.recoil = 1; shootAt(h, _e.copy(h.j[J.W1]), _d.copy(this.mt.h.j[J.Ne]).add(_o.set(rr(-0.7, 0.7), rr(-0.3, 0.6), rr(-0.7, 0.7))), { dmg: 0, skip: 'jg', spread: 0.04, tracer: 0.6, snd: G.weaponDef?.('pkm')?.far ?? 'ak_far', rate: 0.84 }); }
    }

  }
}

export function visibleMate(eye) {
  let best = null, bd = 80;
  for (const m of G.mates) {
    if (!m.h.alive || m.h.hidden) continue;
    const d = m.h.pos.distanceTo(eye);
    if (d < bd && los(eye, m.h.j[J.Ne])) { bd = d; best = m; }
  }
  return best;
}


const mateMove = (h, dt) => moveChar(h, dt, false);
// uplink operator: hands on the keyboard at the front of the west console, tapping; eyes on the panel screen with
// glances up at the wall monitors, a shift of weight now and then
const _ck = new THREE.Vector3(), _ce = new THREE.Vector3();
function consoleHands(m, h, dt) {
  const c = m.cons || (m.cons = { t: rr(0, 9), look: 0, lt: rr(2, 4), lz: 0, pause: 0 });
  c.t += dt; m.typing = true;
  h.grips = h.grips || { R: new THREE.Vector3(), L: new THREE.Vector3() };
  c.pause -= dt; if (c.pause < -rr(2.5, 5)) c.pause = rr(0.6, 1.4);                 // stop typing for a moment and read
  const ty = c.pause > 0 ? 0 : 1, kx = -6.33, ky = 1.035, kz = -2.55;
  const tap = (ph, f) => ty * 0.014 * Math.max(0, Math.sin(c.t * f + ph)) ** 3;
  h.grips.R.set(kx + 0.015 * Math.sin(c.t * 1.3), ky + tap(0, 10.5) + 0.006, kz + 0.1 + 0.03 * Math.sin(c.t * 0.65) * ty);
  h.grips.L.set(kx + 0.015 * Math.sin(c.t * 1.1 + 1), ky + tap(1.9, 9.2) + 0.006, kz - 0.12 + 0.025 * Math.sin(c.t * 0.8 + 2) * ty);
  c.lt -= dt; if (c.lt <= 0) { c.look = c.look ? 0 : 1; c.lt = c.look ? rr(1.0, 2.0) : rr(2.5, 5); c.lz = rr(-0.9, 0.6); }
  if (c.look) _ck.set(-7.06, 1.4, -2.3 + c.lz); else _ck.set(-6.2, 0.82, -2.62);  // wall monitors / panel screen
  _ce.set(h.pos.x, h.pos.y + 1.62, h.pos.z);
  _ck.sub(_ce).normalize(); h.aim.lerp(_ck, 1 - Math.exp(-5 * dt)).normalize();
}

// where an idle or watching mate looks (head and shoulders follow h.aim): idle men glance about (ahead, aside, at the
// player, at a buddy, now and then up), watching men sweep their sector around yaw0. Without this the aim kept pointing
// wherever the last fight was and the head stayed wrung round that way.
const _la = new THREE.Vector3(), _le = new THREE.Vector3();
function idleLook(m, h, dt, watch) {
  const c = m.idl || (m.idl = { next: rr(0.5, 2), kind: 'fwd', off: 0, pitch: 0, buddy: null });
  c.next -= dt;
  if (c.next <= 0) {
    const r = Math.random();
    if (watch) { c.kind = 'fwd'; c.off = rr(-0.6, 0.6); c.pitch = rr(-0.12, 0.04); c.next = rr(1.6, 3.4); }
    else {
      c.kind = r < 0.38 ? 'fwd' : r < 0.6 ? 'side' : r < 0.76 ? 'player' : r < 0.9 ? 'buddy' : 'up';
      c.off = c.kind === 'side' ? rr(0.5, 1.0) * (Math.random() < 0.5 ? -1 : 1) : rr(-0.25, 0.25);
      c.pitch = c.kind === 'up' ? rr(0.45, 0.8) : rr(-0.22, 0.05);
      c.next = c.kind === 'fwd' ? rr(2.2, 4.5) : rr(1.1, 2.4);
      c.buddy = c.kind === 'buddy' ? G.mates.find((o) => o !== m && o.h.alive && o.h.pos.distanceTo(h.pos) < 6) : null;
      if (c.kind === 'buddy' && !c.buddy) c.kind = 'fwd';
    }
  }
  _le.set(h.pos.x, h.pos.y + (h.crouchT > 0.5 ? 1.05 : 1.6), h.pos.z);
  if (h.handL) { h.aim.lerp(_la.subVectors(h.handL, _le).normalize(), 1 - Math.exp(-5 * dt)).normalize(); return m.yaw0 ?? null; } // eyes on what the hand does
  if (c.kind === 'player' && P.alive && P.pos.distanceTo(h.pos) < 12) _la.subVectors(P.eye, _le);
  else if (c.kind === 'buddy' && c.buddy) _la.copy(c.buddy.h.pos).setY(c.buddy.h.pos.y + 1.55).sub(_le);
  else { const y = (m.yaw0 ?? h.yaw) + c.off, cp = Math.cos(c.pitch); _la.set(-Math.sin(y) * cp, Math.sin(c.pitch), -Math.cos(y) * cp); }
  h.aim.lerp(_la.normalize(), 1 - Math.exp(-(watch ? 2 : 3.2) * dt)).normalize();
  // a look further round than the neck and shoulders go turns the feet part of the way
  const base = m.yaw0 ?? null, ly = yawOf(_la), d = angDiff(base ?? h.yaw, ly);
  if (!watch && Math.abs(d) > 0.85) return ly - Math.sign(d) * 0.55;
  return base;
}

export function mateCustom(m) {
  return (dt) => {
    const h = m.h;
    if (!h.alive) return;
    if (m.typing && m.p5 !== 'console') { m.typing = false; h.grips = null; }
    if (m.p5 === 'walk') {
      const wp = m.path[0];
      h.crouchT = 0; h.aimTarget = 0.25;
      if (!wp) { m.p5 = m.next || 'idle'; m.home = h.pos.clone(); return; }
      if (walk(m, h, wp.x, wp.z, m.walkSpeed || 4.2, dt)) m.path.shift();
      if (Math.abs(h.vel.x) + Math.abs(h.vel.z) > 0.3) { h.aim.set(h.vel.x, 0, h.vel.z).normalize(); h.yaw += clamp(angDiff(h.yaw, yawOf(h.aim)), -7 * dt, 7 * dt); }
      return;
    }
    const fight = m.p5 === 'defend' || m.p5 === 'idle';
    if ((fight || m.p5 === 'console' || m.p5 === 'kneel') && mateMelee(m, dt)) { if (m.typing) { m.typing = false; h.grips = null; } moveChar(h, dt, false); return; }
    h.vel.x = h.vel.z = 0;
    if (!(fight && mateYield(m, dt, mateMove))) moveChar(h, dt, false);
    switch (m.p5) {
      case 'idle': { h.crouchT = 0; h.aimTarget = 0.2; const by = idleLook(m, h, dt, false); if (by !== null) faceYaw(h, by, dt, 2.5); break; }
      case 'console': h.crouchT = 0; h.aimTarget = 0; h.noWeapon = true; faceYaw(h, Math.PI / 2, dt); consoleHands(m, h, dt); break;
      case 'defend': { // crouch behind the post, rise (or fire crouched over low cover) when there is a target
        h.noWeapon = false;
        m.ct -= dt;
        if (m.lastTgtT === undefined) m.lastTgtT = G.t;
        // Parts 1-2: nothing to shoot at from this post for a while -> shift to a nearby spot with a line of fire
        if ((G.lvl === 1 || G.lvl === 3) && AI.n > 0 && G.t - m.lastTgtT > 7 && G.t - (m.repoT ?? -99) > 10 && (m.reloadT ?? 0) <= 0) {
          m.repoT = G.t; const p = newPost(m);
          if (p) { goMate(m, [[p.x, p.z]], 'defend', 3.6); m.lastTgtT = G.t; break; }
        }
        if (m.reloadT > 0) { m.reloadT -= dt; h.crouchT = 1; h.aimTarget = 0.25; faceYaw(h, m.yaw0 ?? 0, dt); break; }
        if (m.cs === 'crouch') {
          h.crouchT = 1; h.aimTarget = 0.3; faceYaw(h, m.yaw0 ?? 0, dt); idleLook(m, h, dt, true);
          if (m.ct <= 0) {
            m.cs = 'peek'; m.ct = rr(2.4, 4.2);
            m.low = !!m.pickTarget(_e.set(h.pos.x, h.pos.y + 1.05, h.pos.z)); // a target visible from a crouch: stay low
          }
        } else {
          const tgt = m.pickTarget();
          h.crouchT = m.low ? 0.85 : 0;
          if (tgt) m.fireAt(tgt, dt); else { h.aimTarget = 0.6; faceYaw(h, m.yaw0 ?? 0, dt); idleLook(m, h, dt, true); }
          if (m.ct <= 0 || (!tgt && m.ct > 1.2)) { m.cs = 'crouch'; m.ct = tgt ? rr(0.8, 1.6) : rr(0.6, 1.2); }
        }
        break;
      }
      case 'wounded': h.noWeapon = true; h.aimTarget = 0; h.crouchT = 0; break;
      case 'kneel': h.crouchT = 1; h.aimTarget = 0; if (m.look) faceYaw(h, yawOf(_e.subVectors(m.look, h.pos)), dt); break;
      case 'sitTalk': h.noWeapon = true; h.aimTarget = 0; break;
    }
  };
}
// a spot within ~7 m of the mate's post (straight walk, level floor) that sees at least one active enemy
function newPost(m) {
  const h = m.h, home = m.home || h.pos;
  _o.set(h.pos.x, h.pos.y + 1.5, h.pos.z);
  for (const r of [2.5, 4.5, 7]) for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 4 + r, x = home.x + Math.sin(a) * r, z = home.z + Math.cos(a) * r;
    const gy = (G.groundFn || ground5)(x, z);
    if (Math.abs(gy - h.pos.y) > 0.6) continue;
    _t.set(x, gy + 1.5, z);
    if (!los(_o, _t) || !los(_d.set(h.pos.x, h.pos.y + 0.5, h.pos.z), _e.set(x, gy + 0.5, z))) continue;
    for (const e of G.enemies) {
      if (!e.h.alive || e.downed || e.h.pos.distanceTo(_t) > 55) continue;
      if (los(_t, e.h.j[J.Ne])) return { x, z };
    }
  }
  return null;
}
export function goMate(m, pts, next, speed) { m.path = pts.map(([x, z]) => ({ x, z })); m.next = next; m.p5 = 'walk'; m.walkSpeed = speed; m.chk = 1; m.lastD = 1e9; m.home = null; }

export function placeMate(m, x, z, y) { m.h.pos.set(x, y ?? (G.groundFn || ground5)(x, z), z); m.h.vel.set(0, 0, 0); m.home = null; }
if (typeof window !== 'undefined') window.__Raider = Raider; // test hook (tools/test_ai.py)
