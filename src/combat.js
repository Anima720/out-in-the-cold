// Shared combat layer for every AI soldier (train Enemy/Mate in ai.js, Raider/mateCustom in raider.js):
// attack tokens, enemy shots, weapon loadouts, the downed "last stand" state, melee for both sides,
// squad-level awareness (player pinned -> flank, suppression cooldowns) and the squad mates' callouts.
import { G, THREE, rr, ri, clamp, yawOf, angDiff, fwdYaw, rightYaw, pick } from './core.js';
import { J, MS } from './humans.js';
import { raycast, rayBoxes, rayShields, los, supportAt, moveChar } from './physics.js';
import { play, impactSnd } from './audio.js';
import { clearScreens,screened,updateScreens } from './field-screen.js';
import { coverPartner } from './fireteam.js';
import { issueMagazine,discharge,aimCondition } from './field-drill.js';
import { NADES, lobAt, throwNade } from './grenade.js';
import { clearContact, friendlyInLine, knownContact, operatorAway } from './contact.js';
import { say, LINES, D } from './director.js';
import { WDEF } from './weapon.js';

const commandState=()=>({due:0,helpDue:0,orders:0,crossings:0,suppressed:0,rescues:0});
// squad-level state; window.__ai for tests
export const AI = {
  command:commandState(),
  anchor: new THREE.Vector3(), stillT: 0, lastFireT: -99, flankT: 6, suppT: 0, rushT: 0, cT: 0, cx: 0, cz: 0, n: 0, quietT: 99,
  callT: -99, callIds: {}, seen: {},
  stats: { mateKills: {}, mateShots: {}, mateHit: {}, downs: 0, downKills: 0, bleedOuts: 0, melee: { enemy: 0, enemyHits: 0, mate: 0, mateKills: 0 }, flanks: 0, retreats: 0, supp: 0, nades: 0, loadouts: {} },
};
if (typeof window !== 'undefined') window.__ai = AI;

G.resetCombat = () => {
  AI.command=commandState();
  for (const e of G.enemies) { clearContact(e); e.hasTok = false; }
  for (const v of G.sleds) { clearContact(v); v.hasTok = false; }
  if (G.hind) clearContact(G.hind);
  AI.anchor.set(0, 0, 0); AI.stillT = AI.cT = AI.n = 0; AI.lastFireT = AI.callT = -99; AI.flankT = 6; AI.suppT = AI.rushT = 0; AI.quietT = 99; AI.callIds = {}; AI.seen = {};
  clearScreens();
  TOK.n = 0; TOK.last = -9; G.lastEnemyNade = -99;
};
// ---------- attack tokens: limits how many enemies shoot at the player at once
export const TOK = { n: 0, last: -9 };
export function requestToken(e) {
  if (e.hasTok) return true;
  if (TOK.n >= 2 || G.t - TOK.last < 0.55) return false;
  TOK.n++; TOK.last = G.t; e.hasTok = true; return true;
}
export function releaseToken(e) { if (e.hasTok) { e.hasTok = false; TOK.n = Math.max(0, TOK.n - 1); } }

const _smz = new THREE.Vector3(), _so = new THREE.Vector3(), _sd = new THREE.Vector3(), _st = new THREE.Vector3(), _se = new THREE.Vector3(), _sq = new THREE.Vector3(), _sm = new THREE.Vector3();
const _o = new THREE.Vector3(), _d = new THREE.Vector3(), _t = new THREE.Vector3(), _e = new THREE.Vector3(), _q = new THREE.Vector3(), _m = new THREE.Vector3();

// Charge only the first solid hit after all nearer obstructions have
// been resolved. A shotgun's single damage roll is shared by its pellets
// for the shield. A tripod retains its existing per-pellet damage.
function strikeDefense(hit,damage,pellets=1,dir=_sd){
  if(!hit||!(damage>0))return;
  if(hit.shield)hit.shield.hurt(damage/Math.max(1,pellets));
  else hit.box?.watchPost?.hurt(damage);
  if(G.survival&&hit.box?.stormHit&&hit.point)hit.box.stormHit(damage/Math.max(1,pellets),hit.point,dir);
}
function hasDefenses(){
  return !!G.survival?.facility||G.survival?.sentries?.length||G.survival?.squad?.some(m=>m.h.shield);
}
function buckshot(muzzle,dir,dist,o){
  const reach=Math.min(60,dist+6),trace=hasDefenses();
  for(let k=1;k<o.pellets;k++){
    _sq.copy(dir).add(_se.set(rr(-.06,.06),rr(-.05,.05),rr(-.06,.06))).normalize();
    const h=trace ?
      raycast(muzzle,_sq,reach,o.ignore??o.shooter,{noCorpse:true}):
      rayBoxes(muzzle,_sq,reach,true,false,o.ignore);
    if(!h)continue;
    strikeDefense(h,o.dmg||8,o.pellets,_sq);
    G.fx.impact(_sm.copy(muzzle).addScaledVector(_sq,h.t),h.normal,h.mat);
  }
}

// enemy shot at the player: hit chance model + visible tracer / near-miss. o: dmg, acc, pBase, snd, rate, vol, tracer, width, flash, pellets
export function shootAtPlayer(muzzle, o = {}) {
  if(o.shooter?.feed?.remaining&&!o.shooter.downed)return null;
  muzzle = _smz.copy(muzzle);
  const P = G.player;
  // A cached sighting can never authorize a live shot. Check from the real muzzle first.
  // null means no round left the barrel. false still means a genuine miss.
  if (!P?.alive) return null;
  const defender=o.shooter?.watchTarget;
  if(defender){
    if(!defender.alive||defender.removed||defender.hidden)return null;
    const point=_st.copy(defender.j[J.Ne]);point.y-=.12;
    if(screened(muzzle,point)||!los(muzzle,point)||friendlyInLine(o.shooter,muzzle,point))return null;
    const spread=clamp((o.pellets?.64:o.pBase?.26:.395)/Math.max(1,muzzle.distanceTo(point)),.008,.062);
    shootAt(o.shooter,muzzle,point,{...o,defendersOnly:true,skip:o.shooter.faction,spread});
    AI.lastFireT=G.t;
    return true;
  }
  if(operatorAway())return null;
  const visHead = los(muzzle, P.eye, o.ignore), visChest = los(muzzle, P.chest, o.ignore);
  if (!visHead && !visChest) return null;
  if (friendlyInLine(o.shooter, muzzle, visChest ? P.chest : P.eye)) return null;
  if(screened(muzzle,P.chest)||G.t<o.shooter?.dazedUntil||!discharge(o.shooter))return null;
  if(!G.survival)coverPartner(o.shooter);
  const dist = muzzle.distanceTo(P.eye);
  let p = (o.pBase ?? clamp(0.4 - dist * 0.01, 0.06, 0.34)) * (o.acc || 1) * (G.diff?.acc ?? 1);
  if (P.moving) p *= 0.75; if (P.crouched) p *= 0.75; if (P.sprinting) p *= 0.6;
  if (!visChest) p *= 0.5;
  const visibility=G.survival?.front?.visibility??1;
  p = Math.min(p*aimCondition(o.shooter)*(1-(1-visibility)*clamp((dist-9)/42,0,.53)), 0.8);
  let hitP = Math.random() < p;
  if (hitP) _st.copy(visChest ? P.chest : P.eye).add(_se.set(rr(-0.15, 0.15), rr(-0.2, 0.2), rr(-0.15, 0.15)));
  else _st.copy(visHead ? P.eye : P.chest).add(_se.set(rr(-1, 1), rr(-0.8, 1.0), rr(-1, 1)).normalize().multiplyScalar(rr(0.5, 1.6)));
  _sd.subVectors(_st, muzzle).normalize();
  let end;
  const guard=hitP&&G.survival&&rayShields(muzzle,_sd,muzzle.distanceTo(_st));
  if (guard) {
    hitP=false;end=guard.point;
    strikeDefense(guard,o.dmg||11,o.pellets);
    G.fx.impact(end,guard.normal,guard.mat);
  } else if (hitP) {
    end = _st.clone();
    P.damage(o.dmg || 11, muzzle);
  } else {
    const h = raycast(muzzle, _sd, 300, o.ignore ?? o.shooter ?? null, { noCorpse: true });
    strikeDefense(h,o.dmg||11,o.pellets);
    end = h ? h.point.clone() : _so.copy(muzzle).addScaledVector(_sd, 300).clone();
    if (h) {
      G.fx.impact(h.point, h.normal, h.mat);
      if (h.box && !h.box.stormHit && h.mat !== 'soft' && h.point.distanceTo(P.eye) < 12)
        G.fx.decal(h.point, h.normal, 0.07, h.mat);
      if (h.point.distanceTo(P.eye) < 6) impactSnd(h.mat, h.point, 0.6, 3);
    }
    // near miss whiz
    const toEye = _se.subVectors(P.eye, muzzle); const along = toEye.dot(_sd);
    if (along > 0 && along < muzzle.distanceTo(end) + 1) {
      const closest = toEye.addScaledVector(_sd, -along).length();
      if(closest<1.8){
        // The report follows the round. Place the crack at the actual side of passage.
        const pass=P.eye.clone().sub(toEye),time=Math.min(.14,along/710);
        play(closest<.72?'crack':'whiz',{pos:pass,vol:.64-.22*closest,delay:time,ref:2,rev:.11});
      }
    }
  }
  if(o.pellets>1)buckshot(muzzle,_sd,dist,o);
  if (Math.random() < (o.tracer ?? 0.45)) G.fx.tracer(muzzle, end, { start: 1, width: o.width || 0.025, speed: 300 });
  G.fx.muzzle(muzzle, _sd, o.flash || 1);
  G.fx.flash(muzzle, 0xffb060, o.light ?? 10, o.lightRange ?? 8, o.lightTime ?? 0.05);
  play(o.snd || 'ak_far', { pos: muzzle, vol: o.vol ?? 0.8, ref: 6, rev: 0.5, rate: o.rate });
  AI.lastFireT = G.t;
  return hitP;
}

// NPC shot at an arbitrary target point (teammates -> enemies, enemies -> teammates). o.by: the Mate (kill credit)
export function shootAt(shooter, muzzle, target, o = {}) {
  muzzle = _smz.copy(muzzle);
  if (shooter && shooter.faction !== 'us' && friendlyInLine(shooter, muzzle, target)) return false;
  if(screened(muzzle,target)||!discharge(shooter))return false;
  _sd.subVectors(target, muzzle).normalize();
  const sp = (o.spread ?? 0.03)/aimCondition(shooter);
  _sd.x += rr(-sp, sp); _sd.y += rr(-sp, sp); _sd.z += rr(-sp, sp); _sd.normalize();
  const h = raycast(muzzle, _sd, 300, shooter, { factionSkip: o.skip, noCorpse: true });
  const end = h ? h.point.clone() : muzzle.clone().addScaledVector(_sd, 300);
  if(G.survival && shooter?.faction!=='us'){
    strikeDefense(h,o.dmg,o.pellets);
    if(o.pellets>1 && o.dmg>0 && hasDefenses())
      buckshot(muzzle,_sd,muzzle.distanceTo(target),{...o,shooter});
  }
  let killed = false;
  if (h) {
    if (h.ent && h.ent.hurt && o.dmg && (!o.defendersOnly||h.ent.defender)) {
      if (h.ent.faction === 'us' || !(o.hitChance !== undefined && Math.random() > o.hitChance)) {
        const hp0 = h.ent.hp; killed = h.ent.hurt(o.dmg, _sd, h.part, h.joint, { force: 5, bullet: true, point:h.point });
        if (o.by && AI.dbg) AI.dbg.push([Math.round(hp0), Math.round(h.ent.hp), h.part, h.ent.alive, !!h.ent.downed, !!h.ent.invuln, !!h.ent.sit, h.ent.faction]);
      }
      if(!h.ent.inTransport)G.fx.impact(h.point, h.normal, !h.mobile&&h.ent.faction ? 'flesh' : 'metal');
    } else G.fx.impact(h.point, h.normal, h.mat);
  }
  if (Math.random() < (o.tracer ?? 0.35)) G.fx.tracer(muzzle, end, { start: 1, speed: 300 });
  G.fx.muzzle(muzzle, _sd, o.flash || 1);
  play(o.snd || 'ak_far', { pos: muzzle, vol: o.vol ?? 0.7, ref: 6, rev: 0.5, rate: o.rate });
  if (o.by) {
    const n = o.by.name, k = !h ? 'miss' : h.ent ? (h.ent.faction === 'ru' || h.ent.faction === 'jg' ? 'enemy' : 'other') : h.box ? 'box' : 'ground';
    AI.stats.mateShots[n] = (AI.stats.mateShots[n] || 0) + 1; AI.stats.mateHit[k] = (AI.stats.mateHit[k] || 0) + 1;
    if (killed && h.ent.faction !== 'us') mateKill(o.by);
  }
  return killed;
}
function mateKill(m) {
  const n = m.name; AI.stats.mateKills[n] = (AI.stats.mateKills[n] || 0) + 1;
  if (Math.random() < 0.45) callout(m, Math.random() < 0.5 ? 'MC_DOWN' : 'MC_DOWN2');
}

// ---------- weapons: enemy loadouts. gk = third-person model (humans.js GK); behaviour knobs:
// rate s/shot, burst [min,max], dmg, aim [min,max] s, pause (x between bursts), hold (x time in a cover spot),
// pref (+ = prefers cover spots near the player, - = far), spd (move speed x), far (beyond this they want to close in)
export const WPN = {
  ak: { gk: 'rifle', rate: 0.11, burst: [3, 5], dmg: 7, aim: [0.35, 0.6], pause: 1, hold: 1, pref: 0, spd: 1, far: 99, snd: 'ak_far', sr: 1, vol: 0.8, tr: 0.45 },
  ak12: { gk: 'rifle', rate: 0.092, burst: [3, 4], dmg: 7, aim: [0.3, 0.5], pause: 1, hold: 1, pref: 0.1, spd: 1, far: 99, snd: 'ak_far', sr: 1.1, vol: 0.8, tr: 0.45 },
  smg: { gk: 'smg', rate: 0.068, burst: [6, 10], dmg: 4.5, aim: [0.22, 0.38], pause: 0.8, hold: 0.7, pref: 0.55, spd: 1.08, far: 18, snd: 'smg_far', sr: 1.3, vol: 0.55, tr: 0.35 },
  saiga: { gk: 'shotgun', rate: 0.4, burst: [2, 3], dmg: 20, aim: [0.18, 0.3], pause: 0.8, hold: 0.5, pref: 1.1, spd: 1.08, far: 9, snd: 'saiga_far', sr: 0.55, vol: 0.95, tr: 0.25, pellets: 5 },
  svd: { gk: 'dmr', rate: 1.3, burst: [1, 2], dmg: 17, aim: [0.9, 1.4], pause: 1.3, hold: 1.8, pref: -0.6, spd: 0.95, far: 99, snd: 'ak_far', sr: 0.68, vol: 1.0, tr: 1 },
  pkm: { gk: 'pkm', rate: 0.085, burst: [8, 14], dmg: 6, aim: [0.5, 0.8], pause: 1.2, hold: 1.5, pref: -0.2, spd: 0.82, far: 99, snd: 'ak_far', sr: 0.84, vol: 0.95, tr: 0.6, heavy: true },
  rpg: { gk: 'rpg', rate: 1, burst: [0, 0], dmg: 0, aim: [0.5, 0.8], pause: 1, hold: 1.2, pref: -0.3, spd: 1, far: 99, snd: 'ak_far', sr: 1, vol: 0.8, tr: 0 },
};
// per level mix (weights); RPG men are placed by the level scripts
const MIX = {
  1: [['ak', 44], ['ak12', 10], ['smg', 26], ['saiga', 17], ['pkm', 3]],
  2: [['ak', 40], ['ak12', 15], ['smg', 20], ['saiga', 15], ['svd', 4], ['pkm', 6]],
  3: [['ak', 36], ['ak12', 16], ['smg', 12], ['saiga', 10], ['svd', 13], ['pkm', 13]],
  5: [['ak', 37], ['ak12', 15], ['smg', 13], ['saiga', 12], ['svd', 11], ['pkm', 12]],
};
export function rollLoadout(lvl = G.lvl) {
  const mix = MIX[lvl] || MIX[5];
  let svd = 0, pkm = 0;
  for (const e of G.enemies) if (e.h.alive) { if (e.wk === 'svd') svd++; else if (e.wk === 'pkm') pkm++; }
  for (let tries = 0; tries < 4; tries++) {
    let sum = 0; for (const [, w] of mix) sum += w;
    let r = rr(0, sum), k = mix[0][0];
    for (const [key, w] of mix) { if ((r -= w) <= 0) { k = key; break; } }
    if ((k === 'svd' && svd >= 2) || (k === 'pkm' && pkm >= 2)) continue;
    return k;
  }
  return 'ak';
}
export function setLoadout(e, key) {
  const h = e.h, w = WPN[key] || WPN.ak;
  e.wk = key; e.w = w;
  // drop = this gun, if the player's arsenal knows it (W adds every key; until then fall back to the AK)
  const drop = WDEF[key] ? key : key === 'ak12' || key === 'smg' ? 'ak' : key;
  issueMagazine(h,WDEF[key]);
  h.gunKind = w.gk; h.dropWeapon = drop; h.dropAtt = G.rollAtt?.(drop) ?? null;
  if (w.heavy) h.hp = Math.max(h.hp, 130);
  AI.stats.loadouts[key] = (AI.stats.loadouts[key] || 0) + 1;
}
export function aimTime(e) { const a = e.w ? e.w.aim : WPN.ak.aim; return rr(a[0], a[1])*(e.guardUntil>G.t?.82:1)/Math.sqrt(aimCondition(e.h)); }
export function burstOf(e) { const b = e.w ? e.w.burst : WPN.ak.burst; return ri(b[0], b[1]); }
function accAt(w, d) {
  switch (w.gk) {
    case 'smg': return d < 12 ? 1.15 : Math.max(0.2, 1.15 - (d - 12) * 0.07);
    case 'shotgun': return d < 6 ? 2.0 : d < 12 ? 1.25 : Math.max(0.1, 1.25 - (d - 12) * 0.12);
    case 'pkm': return 0.7;
    default: return 1;
  }
}
function dmgAt(w, d) { if (w.gk === 'shotgun') return d < 5 ? w.dmg : d < 10 ? w.dmg * 0.65 : d < 16 ? w.dmg * 0.35 : 3; return w.dmg + rr(-1, 1); }
// one shot of the enemy's weapon at the player
export function enemyFire(e, mz, dist, o = {}) {
  const w = e.w || WPN.ak;
  if (w.gk === 'dmr') return shootAtPlayer(mz, { shooter: e.h, dmg: w.dmg + rr(-1, 2), pBase: clamp(0.5 - dist * 0.003, 0.3, 0.5) * (o.acc ?? 1), snd: WDEF[e.wk]?.far ?? w.snd, rate: w.sr, vol: w.vol, tracer: 1, width: 0.034, flash: 1.3 });
  if (w.gk==='pkm') e.firedMG = true;
  return shootAtPlayer(mz, { shooter: e.h, dmg: dmgAt(w, dist), acc: accAt(w, dist) * (o.acc ?? 1), snd: WDEF[e.wk]?.far ?? w.snd, rate: w.sr, vol: w.vol, tracer: w.tr, pellets: w.pellets, flash: w.gk === 'shotgun' ? 1.5 : w.gk === 'smg' ? 0.8 : 1 });
}
// Story squadmates retain their protection. A station guard is vulnerable
// even when hit by a burst fired at an earlier reported position.
export function enemyFireAt(e, mz, tgt) {
  const w = e.w || WPN.ak;
  if(e.h.watchRunner){
    // Suppression may strike the very cover a rifle rests against.
    // Clamp a protruding barrel on the near side, never shoot past it.
    const stock=e.h.j[J.W0],length=_sq.subVectors(mz,stock).length();
    const stop=rayBoxes(stock,_sq.normalize(),length);
    if(stop)mz=_sm.copy(stock).addScaledVector(_sq,Math.max(0,stop.t-.055));
    if(!los(e.h.j[J.Hc],mz))return;
  }
  shootAt(e.h, mz, tgt, { dmg:e.watch?w.dmg:0, pellets:w.pellets, defendersOnly:true, skip: e.h.faction, spread: w.gk === 'shotgun' ? 0.07 : 0.04, tracer: w.tr, vol: w.vol * 0.7, snd: WDEF[e.wk]?.far ?? w.snd, rate: w.sr });
}
const watchSpread={smg:.025,shotgun:.031,dmr:.006,pkm:.018};
export function fireAtSentry(e,muzzle,point){
  const w=e.w,dist=muzzle.distanceTo(point);
  shootAt(e.h,muzzle,point,{dmg:dmgAt(w,dist),pellets:w.pellets,defendersOnly:true,
    spread:watchSpread[w.gk]??.014,skip:e.h.faction,tracer:.76,snd:WDEF[e.wk]?.far??w.snd,rate:w.sr,vol:w.vol});
}
// scope glint of a marksman taking aim (visible from far away)
export function glint(e, dist) {
  const h = e.h; e.glT = (e.glT || 0) - G.dt;
  if (e.glT > 0) return; e.glT = 0.07;
  _o.subVectors(h.j[J.W1], h.j[J.W0]).normalize();
  _t.copy(h.j[J.W0]).addScaledVector(_o, 0.54).addScaledVector(h.weaponUp, 0.09);
  G.fx.add.spawn(_t.x, _t.y, _t.z, 0, 0, 0, { life: 0.11, size: clamp(dist * 0.011, 0.14, 0.7), c: [1.4, 1.3, 1.05], alpha: 1, drag: 0, rv: 0 });
}

// ---------- squad awareness
export function updateCombat(dt) {
  updateScreens(dt);
  const P = G.player; if (!P) return;
  AI.flankT -= dt; AI.suppT -= dt; AI.rushT -= dt;
  if ((AI.cT -= dt) <= 0) {
    AI.cT = 0.5; let n = 0, x = 0, z = 0, latest = null;
    for (const e of G.enemies) {
      const h = e.h;
      if (!h.alive || h.hidden || h.sit || e.downed || e.active === false || e.kind === 'gunner') continue;
      n++; x += h.pos.x; z += h.pos.z;
      const c = knownContact(e);
      if (c && !c.shared && (!latest || c.at > latest.at)) latest = c;
    }
    AI.n = n; if (n) { AI.cx = x / n; AI.cz = z / n; }
    // For diagnostics only. Each decision below requires the actor's own local contact.
    if (latest) AI.anchor.copy(latest.foot);
    AI.stillT = latest?.still ?? 0;
  }
  AI.quietT = AI.n ? 0 : AI.quietT + dt;
  for (const n of NADES) if (n.owner === 'enemy' && !n.utility && !n._called && n.pos.distanceTo(P.pos) < 6 && n.fuse < 2.4) { n._called = true; const m = nearestMate(P.pos, 30); if (m) callout(m, 'MC_NADE', true); }
}
// the player has stayed put under fire for a while: time to flank him
export function pinned(e) {
  const c = knownContact(e);
  return !!c && c.still > 4 && G.t - c.at < 1.5 && G.t - AI.lastFireT < 3;
}
export function nearestMate(pos, maxD = 40) {
  let best = null, bd = maxD;
  for (const m of G.mates) { const h = m.h; if (!h.alive || h.hidden || h.sit) continue; const d = h.pos.distanceTo(pos); if (d < bd) { bd = d; best = m; } }
  return best;
}
// Suppression is visual only. Both the cooldown and the frozen point bound the burst.
export function suppress(e, coordinated = false) {
  const c = knownContact(e), kind = e.w.gk;
  if (e.seen || !c || G.t - c.at > 3.5 || e.h.pos.distanceToSquared(c.point) > 2500 ||
      (kind !== 'pkm' && kind !== 'rifle') || AI.suppT > 0) return false;
  if (!coordinated && Math.random() >= 0.5) return false;
  if (friendlyInLine(e.h, e.h.j[J.W1], c.point)) return false;
  releaseToken(e);
  AI.suppT = rr(3, 6); AI.stats.supp++;
  e.suppPoint = (e.suppPoint || new THREE.Vector3()).copy(c.point);
  e.suppUntil = c.at + (c.shared ? 2.4 : 3.5);
  e.state = 'supp'; e.burst = kind === 'pkm' ? ri(10, 16) : ri(4, 7); e.t = rr(0.2, 0.4);
  return true;
}

function safeLob(e, target) {
  if (G.t - (G.lastEnemyNade ?? -99) < 11 || NADES.some((n) => n.owner === 'enemy')) return false;
  for (const o of G.enemies) if (o.h.alive && !o.h.hidden && o.h.pos.distanceToSquared(target) < 30) return false;
  return true;
}
export function nadeOk(e, dist) {
  const c = knownContact(e);
  return !!c && !c.shared && !e.seen && e.hiddenT >= 3 && c.still >= 2.5 &&
    dist >= 9 && dist <= 28 && G.t - c.at <= 5.5 && safeLob(e, c.foot);
}

// A section can cover a crossing with smoke, then try a short stun toss
// on a later contact. Flight, bounce and fuse use the standard grenade.
export function prepareScreen(e,dist){
  const c=knownContact(e);
  if(e.rpg||e.jugg||e.kind==='gunner'||e.utility||e.h.stumble||!e.seen||
     !c||c.shared||c.still<1.3||G.t-(G.lastEnemyNade??-99)<7||
     G.t<(G.screenAt||0)||dist<6.3||dist>29||e.h.feed?.remaining)return false;
  if(G.survival&&(G.survival.wave<3||G.survival.waveTime<6))return false;
  if(!G.survival&&G.levelUpdate==null)return false;
  const smoke=dist>14;
  if(!smoke&&(G.t<(G.stunAt||0)||G.survival?.wave<6))return false;
  const target=c.foot.clone().lerp(e.h.pos,smoke?.53:.17);
  if(!smoke&&G.enemies.some(m=>m.h.alive&&m.h.pos.distanceToSquared(target)<13))return false;
  target.y+=.14;
  e.lob={target,at:c.at,utility:smoke?'smoke':'stun'};
  e.state='throw';e.t=.56;releaseToken(e);
  G.screenAt=G.t+4;
  return true;
}
export function prepareLob(e, dist, chance) {
  if (!nadeOk(e, dist) || Math.random() >= chance) return false;
  const c = knownContact(e), a = rr(0, Math.PI * 2), r = rr(1.25, 2.5);
  const target = c.foot.clone().add(_q.set(Math.sin(a) * r, 0.1, Math.cos(a) * r));
  if (!safeLob(e, target)) return false;
  e.lob = { target, at: c.at }; e.state = 'throw'; e.t = 0.45;
  releaseToken(e);
  return true;
}

export function releaseLob(e) {
  const plan = e.lob, c = knownContact(e);
  e.lob = null; e.state = 'cover'; e.t = rr(1.5, 2.5);
  if (!plan || !c || c.shared || (plan.utility?G.t-plan.at>1.55||!e.seen:c.at !== plan.at || !safeLob(e, plan.target))) return false;
  const from = _o.copy(e.h.j[J.HR]); from.y += 0.35;
  const time = plan.utility?clamp(from.distanceTo(plan.target)/15,.5,1.02):clamp(from.distanceTo(plan.target) / 13, 0.9, e.kind ? 1.6 : 1.7);
  const vel = lobAt(from, plan.target, time);
  // Sample the same ballistic arc as grenade.js, including low mine ceilings.
  _e.copy(from);
  for (let i = 1; i <= 8; i++) {
    const t = time * i / 8;
    _t.copy(from).addScaledVector(vel, t); _t.y -= 9.5 * t * t;
    const length = _d.subVectors(_t, _e).length();
    if (rayBoxes(_e, _d.normalize(), length, true) || friendlyInLine(e.h, _e, _t)) return false;
    _e.copy(_t);
  }
  const n=throwNade(from, vel, 'enemy',plan.utility); G.lastEnemyNade = G.t; AI.stats.nades++;
  if(plan.utility){
    n.utility=e.utility=plan.utility;G.screenAt=G.t+16;
    if(n.utility==='stun')G.stunAt=G.t+32;
    n.fuse=time+(n.utility==='stun'?.76:.25);
  }
  return true;
}

export function nearbyGrenade(e) {
  let best = null, d2 = e.kind ? 36 : 25;
  for (const n of NADES) {
    if (n.held || n.fuse <= 0 || (n.owner === 'enemy' && !n.rest && n.fuse > 1.25)) continue;
    if (!n.rest && !n.warned && n.vel?.lengthSq() > 36 && n.fuse > 1.1) continue;
    const d = n.pos.distanceToSquared(e.h.pos);
    if (d < d2) { best = n; d2 = d; }
  }
  return best;
}

// ---------- downed ("last stand") ----------
const DOWN_P = 0.22;
// called by Human.hurt on a lethal hit (h.onLethal). true = he goes down instead of dying
export function tryDown(e, dir, part, o) {
  const h = e.h;
  if (!e.canDown || h.vault || e.downed || e.jugg || e.rpg || e.kind === 'gunner' || (e.ride && e.ride.st !== 'done') || h.sit || h.grips || G.state !== 'play') return false;
  if (!o || !(o.bullet || o.point) || o.melee || part === 'head' || h.hp < -70) return false;
  let n = 0; for (const x of G.enemies) if (x.downed && x.h.alive) n++;
  if (n >= 2 || Math.random() > (AI.forceDown ?? DOWN_P)) return false;
  // room to lie down: the body runs along the shot line (head away from the shooter); try a few angles
  const y0 = dir ? yawOf(_d.set(-dir.x, 0, -dir.z)) : h.yaw;
  const cands = G.lvl === 2 ? [Math.cos(y0) > 0 ? 0 : Math.PI] : [y0, y0 + 0.6, y0 - 0.6, y0 + 1.5, y0 - 1.5];
  let ok = null;
  h.wallBack=0;
  // If the backward fall would intersect cover, slide into a seated
  // last stand. Reject panes, narrow rails and moving vehicles.
  if(G.lvl!==2){
    const back=fwdYaw(y0,_q).negate();
    _o.copy(h.pos);_o.y+=.68;
    const wall=rayBoxes(_o,back,.82,false);
    if(wall?.box&&wall.box.tag!=='fence'&&wall.box.max.y-h.pos.y>.86&&
       wall.t>.265&&lieRoom(h,y0,.18,1.04)){
      ok=y0;h.wallBack=Math.acos(clamp((wall.t-.19)/.71,.10,.73));
    }
  }
  if(ok==null)for (const y of cands) { if (lieRoom(h, y, 0.85, 1.05)) { ok = y; break; } }
  if (ok === null) return false;
  h.downYaw = ok;
  clearContact(e); e.downed = true; e.state = 'downed'; releaseToken(e); e.freeSpot?.(); e.mel = null;
  e.bleedT = rr(10, 15); e.dfT = rr(1.0, 1.6); e.dlT = 0; e.dtg = null; e.pooled = false;
  e.crawlLeft = h.wallBack?0:rr(0.5, 1.3); e.dph = 'aim'; e.dphT = rr(0.6, 1.2);
  h.downed = true; AI.stats.downs++;
  const m = nearestMate(h.pos, 35); if (m) callout(m, 'MC_FINISH');
  return true;
}
// free floor behind (head) and in front (feet) along yaw, no drop-off
function lieRoom(h, yaw, back, front) {
  const f = fwdYaw(yaw, _q); _o.copy(h.pos); _o.y += 0.28;
  if (rayBoxes(_o, _e.copy(f).negate(), back, false) || rayBoxes(_o, f, front, false)) return false;
  for (let i = 0; i < 2; i++) { const s = i ? front : -back, x = h.pos.x + f.x * s, z = h.pos.z + f.z * s; if (Math.abs(supportAt(x, z, 0.05, h.pos.y + 0.3, 0.6).y - h.pos.y) > 0.3) return false; }
  return true;
}
export function downedUpdate(e, dt) {
  const h = e.h, d = h.down, P = G.player; if (!d) return;
  h.vel.set(0, 0, 0); h.onGround = false; d.cw = 0;
  if (d.die >= 0) { h.aimTarget = 0; return; }
  if (!e.pooled && d.t > 0.7) { e.pooled = true; const f = fwdYaw(d.yaw, _q); G.fx.bloodPool?.(_o.copy(h.pos).addScaledVector(f, -0.25), 0.5); }
  e.bleedT -= dt;
  if (e.bleedT <= 1.1 || !P.alive && G.state !== 'play') { d.die = 0; h.aimTarget = 0; AI.stats.bleedOuts++; return; }
  if (d.t < 0.8) return;
  if(e.dragged?.relieve?.v===e&&e.dragged.h.alive){
    h.aimTarget=0;e.dtg=e.downPoint=null;e.dlT=0;
    return;
  }
  const f = fwdYaw(d.yaw, _q);
  // pick a target in front of him every 0.4 s: the player, else a mate
  const away=e.watch && operatorAway();
  if(away && e.dtg===P){e.dtg=e.downPoint=null;e.dlT=0;}
  if ((e.dlT -= dt) <= 0 || (e.dfT <= dt && h.aimT > 0.75 && e.dph === 'aim' && e.dtg)) {
    e.dlT = 0.4; e.dtg = null;
    const eye = _o.copy(h.j[J.Hc]); eye.y += 0.05;
    const front = (p) => { const dx = p.x - h.pos.x, dz = p.z - h.pos.z, L = Math.hypot(dx, dz) || 1; return (dx * f.x + dz * f.z) / L > 0.2 && L < 32; };
    if (!away && P.alive && front(P.pos) && los(eye, P.eye)) e.dtg = P;
    else for (const m of G.mates) { if (!m.h.alive || m.h.hidden) continue; if (front(m.h.pos) && los(eye, m.h.j[J.Ne])) { e.dtg = m; break; } }
    if (e.dtg) e.downPoint = (e.downPoint || new THREE.Vector3()).copy(e.dtg === P ? P.eye : e.dtg.h.j[J.Ne]);
  }
  // alternate: crawl back a little (pistol on the chest), then aim and fire
  e.dphT -= dt;
  if (e.dph === 'crawl') {
    h.aimTarget = 0.1;
    const step = 0.32 * dt;
    if (e.crawlLeft > 0 && lieRoom(h, d.yaw, 0.85 + step, 0.2)) { h.pos.addScaledVector(f, -step); e.crawlLeft -= step; d.cw = 1; d.cph += dt * 1.3; }
    if (e.dphT <= 0 || e.crawlLeft <= 0) { e.dph = 'aim'; e.dphT = rr(3, 5); }
    return;
  }
  if (e.dphT <= 0 && e.crawlLeft > 0 && e.dtg && e.downPoint.distanceToSquared(h.pos) < 256) { e.dph = 'crawl'; e.dphT = rr(1.2, 2.2); return; }
  const tg = e.dtg;
  if (!tg) { h.aimTarget = 0.15; return; }
  const tp = e.downPoint;
  h.aim.subVectors(tp, h.j[J.SR]).normalize(); h.aimTarget = 1;
  if ((e.dfT -= dt) <= 0 && h.aimT > 0.75) {
    e.dfT = rr(1.3, 2.3); h.recoil = 1;
    const mz = _t.copy(h.j[J.W1]);
    if (tg === P) shootAtPlayer(mz, { shooter: h, dmg: 5, acc: 0.45, snd: WDEF.pistol?.far ?? 'pistol', rate: 1.12, vol: 0.55, tracer: 0.25, flash: 0.35, light: 0.8, lightRange: 2.2, lightTime: 0.03 });
    else shootAt(h, mz, _e.copy(tp).add(_m.set(rr(-0.5, 0.5), rr(-0.3, 0.5), rr(-0.5, 0.5))), { dmg: 0, skip: h.faction, spread: 0.05, snd: WDEF.pistol?.far ?? 'pistol', rate: 1.12, vol: 0.5, tracer: 0.25, flash: 0.35 });
  }
}

// ---------- melee (both sides). Human animates h.meleeT (wind-up, strike at MS, recovery); the AI lands the blow.
// returns true while the soldier is busy with melee (skip the rest of his AI this frame)
const _ma = new THREE.Vector3(), _mb = new THREE.Vector3();
const _ml = { pos: new THREE.Vector3(), vel: new THREE.Vector3(), r: 0.3, h: 1.75, grounded: true };
function meleeClear(h, target) {
  _ma.copy(h.pos); _ma.y += 1; _mb.copy(target.pos); _mb.y += target.downed ? 0.3 : 1; _mb.sub(_ma);
  const d = _mb.length(); return d < 0.01 || !rayBoxes(_ma, _mb.multiplyScalar(1 / d), d, false);
}
function meleeFace(h, tp, dt, chestY) {
  _o.subVectors(tp, h.pos); _o.y = 0; const d = _o.length();
  if (d > 1e-3) { h.yaw += clamp(angDiff(h.yaw, yawOf(_o)), -11 * dt, 11 * dt); h.aim.copy(_o).multiplyScalar(1 / d); h.aim.y = clamp((chestY - h.j[J.Ne].y) / Math.max(0.5, d), -0.7, 0.3); h.aim.normalize(); }
  // One short, collision-tested approach during the wind-up. Copy only the horizontal result so the
  // caller's ordinary movement step still owns gravity, and cannot apply the lunge velocity twice.
  const reach = h.meleeKind === 'knife' ? 1.23 : 1.08;
  if (h.meleeT >= 0 && h.meleeT < MS && d > reach && dt > 0 && Math.abs(tp.y - h.pos.y) < 0.65) {
    const speed = Math.min(2.5, (d - reach) / dt);
    _ml.pos.copy(h.pos); _ml.vel.copy(_o).multiplyScalar(speed / d); _ml.vel.y = 0;
    _ml.r = h.r || 0.3; _ml.h = h.h || 1.75; _ml.grounded = true;
    moveChar(_ml, dt, false);
    if (Math.abs(_ml.pos.y - h.pos.y) < 0.24) { h.pos.x = _ml.pos.x; h.pos.z = _ml.pos.z; }
  }
  return Math.hypot(tp.x - h.pos.x, tp.z - h.pos.z);
}
export function enemyMelee(e, dt, reach) {
  const h = e.h, P = G.player;
  const away=e.watch && operatorAway();
  if(away && e.mel?.tgt===P){e.mel=null;h.meleeT=-1;}
  if (e.mel) {
    const m = e.mel, isP = m.tgt === P;
    const target = isP ? P : m.tgt.h;
    const canReach = target.alive && !target.hidden && target.pos.distanceToSquared(h.pos) < 9 && meleeClear(h, target);
    const d = canReach ? meleeFace(h, target.pos, dt, isP ? P.chest.y : target.j[J.Ne].y - 0.18) : Infinity;
    h.crouchT = 0; h.aimTarget = 0.4; h.vel.x = h.vel.z = 0;
    if (!m.hit && h.meleeT >= MS) {
      m.hit = true;
      const dy = Math.abs((isP ? P.pos.y : m.tgt.h.pos.y) - h.pos.y);
      if (d < 1.48 && dy < 1.2 && (isP ? P.alive : m.tgt.h.alive) && meleeClear(h, isP ? P : m.tgt.h)) {
        _d.subVectors(isP ? P.pos : m.tgt.h.pos, h.pos).setY(0.2).normalize();
        if (isP) { P.damage(h.meleeKind === 'knife' ? 50 : 38, h.pos); P.addShake(0.7); AI.stats.melee.enemyHits++; }
        else {
          const guard=target.shield?.block(h.j[J.Ne],target.j[J.Ne],28);
          target.hurt(guard?7:35,_d,'torso',J.Ne,{force:4,melee:true});
          m.tgt.meleeCD=0;AI.stats.melee.enemyOnMate=(AI.stats.melee.enemyOnMate||0)+1;
        }
        play('thud', { pos: h.pos, vol: 0.95, ref: 4, rev: 0.1 }); play('flesh', { pos: h.pos, vol: 0.8, ref: 4, rev: 0.1 });
      } else play('rustle', { pos: h.pos, vol: 0.6, ref: 4 });
    }
    if (h.meleeT < 0) { e.mel = null; e.meleeCD = e.jugg ? 1.8 : rr(0.9, 1.6); return false; }
    return true;
  }
  if ((e.meleeCD = (e.meleeCD || 0) - dt) > 0 || h.sit || h.grips) return false;
  let tgt = null, bd = reach??(e.jugg ? 2.3 : 1.9);
  if (!away && P.alive && G.state === 'play' && !P.mounted) { const d = Math.hypot(P.pos.x - h.pos.x, P.pos.z - h.pos.z); if (d < bd && Math.abs(P.pos.y - h.pos.y) < 1.0) { bd = d; tgt = P; } }
  for (const m of G.mates) { const mh = m.h; if (!mh.alive || mh.hidden || mh.sit || m.arc) continue; const d = Math.hypot(mh.pos.x - h.pos.x, mh.pos.z - h.pos.z); if (d < Math.min(bd - 0.25, 1.55) && Math.abs(mh.pos.y - h.pos.y) < 1.0) { bd = d; tgt = m; } }
  if (!tgt) return false;
  if (!meleeClear(h, tgt === P ? P : tgt.h)) { e.meleeCD = 0.5; return false; }
  e.mel = { tgt, hit: false }; h.meleeT = 0; h.meleeKind = !e.jugg && (h.gunKind === 'smg' || h.gunKind === 'rpg' || Math.random() < 0.3) ? 'knife' : 'butt';
  releaseToken(e); e.state = e.jugg ? 'pause' : 'cover'; e.t = 0.6; e.jmBurst = 0;
  AI.stats.melee.enemy++;
  play('rustle', { pos: h.pos, vol: 0.5, ref: 4 });
  return true;
}
// a squad mate strikes an enemy that got within arm's reach
export function mateMelee(m, dt) {
  const h = m.h;
  if (m.mel) {
    const e = m.mel.tgt;
    const d = meleeFace(h, e.h.pos, dt, e.h.j[J.Ne].y - 0.18);
    h.crouchT = 0; h.aimTarget = 0.4; h.vel.x = h.vel.z = 0;
    if (!m.mel.hit && h.meleeT >= MS) {
      m.mel.hit = true;
      if (e.h.alive && d < 1.48 && Math.abs(e.h.pos.y - h.pos.y) < 1.2 && meleeClear(h, e.h)) {
        _d.subVectors(e.h.pos, h.pos).setY(0.25).normalize();
        const k = e.h.hurt(e.jugg ? 60 : 300, _d, 'torso', J.Ne, { force: 8, melee: true });
        G.fx.impact(_o.copy(e.h.j[J.Ne]).lerp(e.h.j[J.P], 0.35).addScaledVector(_d, -0.15), _e.copy(_d).negate(), 'flesh');
        play('thud', { pos: h.pos, vol: 0.95, ref: 4, rev: 0.1 }); play('flesh', { pos: h.pos, vol: 0.8, ref: 4, rev: 0.1 });
        if (k) { AI.stats.melee.mateKills++; mateKill(m); }
      } else play('rustle', { pos: h.pos, vol: 0.6, ref: 4 });
    }
    if (h.meleeT < 0) { m.mel = null; m.meleeCD = rr(0.6, 1.2); return false; }
    return true;
  }
  if ((m.meleeCD = (m.meleeCD || 0) - dt) > 0 || h.sit || h.hidden || m.arc) return false;
  let best = null, bd = 2.05;
  for (const e of G.enemies) {
    const eh = e.h; if (!eh.alive || e.kind === 'gunner' || eh.sit) continue;
    const d = Math.hypot(eh.pos.x - h.pos.x, eh.pos.z - h.pos.z);
    if (d < bd && Math.abs(eh.pos.y - h.pos.y) < 1.0 && meleeClear(h, eh)) { bd = d; best = e; }
  }
  if (!best) return false;
  m.mel = { tgt: best, hit: false }; h.meleeT = 0; h.meleeKind = h.noWeapon || Math.random() < 0.5 ? 'knife' : 'butt';
  AI.stats.melee.mate++;
  if (Math.random() < 0.5) callout(m, 'MC_MELEE');
  return true;
}

// ---------- squad mates step out of the player's way, then drift back to their post
export function mateYield(m, dt, moveFn) {
  const h = m.h, P = G.player;
  if (!m.home) m.home = h.pos.clone();
  const dx = h.pos.x - P.pos.x, dz = h.pos.z - P.pos.z, d = Math.hypot(dx, dz), pv = Math.hypot(P.vel.x, P.vel.z);
  if (d < 1.2 && pv > 0.8 && Math.abs(P.pos.y - h.pos.y) < 1.2) {
    const px = P.vel.x / pv, pz = P.vel.z / pv, ahead = -(dx * px + dz * pz); // < 0: the mate is ahead of the player
    if (ahead < 0.3) {
      const side = dx * pz - dz * px >= 0 ? 1 : -1;
      h.vel.x = pz * side * 2.4 + px * 0.8; h.vel.z = -px * side * 2.4 + pz * 0.8;
      moveFn(h, dt); m.yT = 1.4; return true;
    }
  }
  m.yT = (m.yT || 0) - dt;
  const hd = Math.hypot(m.home.x - h.pos.x, m.home.z - h.pos.z);
  if (m.yT <= 0 && hd > 0.3 && d > 1.7) {
    h.vel.x = (m.home.x - h.pos.x) / hd * 1.6; h.vel.z = (m.home.z - h.pos.z) / hd * 1.6;
    moveFn(h, dt); return true;
  }
  return false;
}

// ---------- callouts (subtitles through the director's dialogue queue; only when no story line is playing or queued)
import { CALL } from './speech-script.js';
import { cineFree } from './dialogue-cues.js';
export function callout(m, id, urgent) {
  if (!m || !m.h || !m.h.alive || m.h.hidden || G.state !== 'play' || !CALL[id] || !m.name) return false;
  if (D.cur || D.q.length || !cineFree(D)) return false;
  if (G.t - AI.callT < (urgent ? 5 : 11) || G.t - (AI.callIds[id] ?? -99) < 28) return false;
  const key = `${id}_${m.name}`;
  if (!LINES[key]) return false;
  AI.callT = G.t; AI.callIds[id] = G.t; say(key, 0); AI.stats.calls = (AI.stats.calls || 0) + 1;
  return true;
}
