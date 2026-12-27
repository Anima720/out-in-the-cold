// Ground combat remains in Raider / Mate. This file owns only the deployment
// schedule, team credit and lifetime of actors in the 25-wave defense.
import { G, THREE, clamp, rr } from './core.js';
import { J } from './humans.js';
import { Mate, releaseToken } from './ai.js';
import { Raider, prep } from './raider.js';
import { approachMap } from './watch-route.js';
import { ground5 } from './station.js';
import { clearContact } from './contact.js';
import { resolveEnemy, reservedSeats, SQUAD_LIMIT } from './survival-rules.js';
import { embark, updateTransports } from './relief-flight.js';
import { defenderAI, findDefender, updateDetails } from './relief-tactics.js';
import { counterFire } from './relief-counterfire.js';
import { clearCovers } from './relief-cover.js';
import { issueShield } from './relief-shield.js';
import { enlist } from './relief-members.js';
import { incomingShot } from './watch-cover.js';
import { sectionDuty } from './watch-section.js';

function deployment(u,n){
  // The first section runs down the open snow road. Successive sections
  // spread across the ridge and the two breaks flanking the receiver.
  const column=[0,-1,1,-2,2][u.slot], drift=rr(-.85,.85);
  const back=(u.team%3)*5+Math.abs(column)*1.6;
  const north=u.lane==='north', side=u.lane==='west'?-1:1;
  let x=north?column*(n===1?3.2:5.9)+drift+(u.team%2?3.5:0):side*(49+back+rr(0,5));
  let z=north?-48-back-rr(0,3):-14+column*5.2+drift-(u.team%2)*3;
  const p=G.player.pos;
  if (Math.hypot(p.x-x,p.z-z)<21) {
    if(north)z=p.z-22;
    else x=p.x+22*side;
  }
  return [x,z];
}

export function deployEnemy(s,u,id) {
  const [x,z]=deployment(u,s.wave);
  const heavy=u.role==='jugg', longRange=u.role==='svd'||u.role==='rpg';
  s.nearShot??=incomingShot;
  const watch={id,unit:u,unseen:0,attempts:0,check:8,findDefender,counterFire,tactics:!heavy,...sectionDuty(s,u),
    assault:!longRange&&(u.role==='smg'||u.role==='saiga'||u.slot===0)};
  const e=new Raider(x,z,{wk:u.role,jugg:heavy,rpg:u.role==='rpg',maxTier:longRange?1:2,watch});
  watch.anchor=e.h.pos.clone();
  const pressure=s.plan.tempo;
  e.h.hp=heavy ? Math.min(1400,520+110*pressure) : e.h.hp*(1+Math.min(.55,.075*pressure));
  if(!heavy){
    const gun=e.w;
    // Never mutate the campaign's shared weapon definitions.
    e.w={...gun,
      dmg:gun.dmg*(1+.18*pressure),
      spd:gun.spd*(1+Math.min(.24,.06*pressure)),
      hold:gun.hold*clamp(.72-.09*pressure,.32,.72),
      pause:gun.pause*clamp(1-.12*pressure,.47,1)
    };
  }
  const {onDeath,onHurt}=e.h;
  // A squad bullet can down a soldier whose bleed-out finishes after the
  // squad has left. A later player finishing shot takes precedence.
  e.h.onHurt=(...args)=>{
    e.watch.teamHit=!!s.supporting;
    e.watch.hitRecord=s.firingRecord;
    onHurt(...args);
  };
  e.h.onDeath=part=>{
    if(e.watch.replaced)return; // A stale callback cannot retire the live replacement.
    onDeath(part);
    const support=s.supporting || (e.h.downed && e.watch.teamHit);
    const cash=resolveEnemy(s,id,support?'support':'kill');
    if (cash) {
      const record=s.supporting?s.firingRecord:e.h.downed&&e.watch.hitRecord;
      if(record)record.kills++;
      if(!support&&part==='head')s.feats.heads++;
      const label=support?'支援击杀':heavy?'重装兵':'击杀';
      s.receipt={label,cash,until:s.time+1.65};
    }
  };
  return e;
}

function recover(s,e,dt) {
  const w=e.watch,h=e.h,p=h.pos;
  if(h.removed){
    // A lost render/physics slot must never erase an enemy. Recreate only
    // a missing actor, under its original ticket, class and remaining HP.
    releaseToken(e);e.freeSpot();e.active=false;h.hidden=true;
    if(s.phase==='combat'&&s.live.has(w.id)&&!w.replaced){
      w.replaced=true;
      const replacement=deployEnemy(s,w.unit,w.id);
      replacement.h.hp=Math.max(1,Math.min(replacement.h.hp,h.hp||1));
      replacement.watch.teamHit=w.teamHit;
      replacement.watch.hitRecord=w.hitRecord;
    }
    return;
  }
  if(e.ride||h.inTransport)return;
  if(!Number.isFinite(p.x+p.y+p.z)||p.y< -18||Math.abs(p.x)>146||Math.abs(p.z)>142){
    // Outside the playable world after a broken physics step. A regular
    // stalled enemy always walks, including the last defender of a post.
    const last=w.anchor;
    let x=last.x,z=last.z;
    if(!Number.isFinite(x+z)||Math.abs(x)>106||Math.abs(z)>114)[x,z]=deployment(w.unit,s.wave);
    p.set(x,ground5(x,z),z);h.vel.setScalar(0);h.firstPose=true;
    clearContact(e);releaseToken(e);w.check=0;
  }
  if (e.downed || e.seen || G.t-e.lastSeenT<2 || e.state==='fireM') {
    w.unseen=0; w.attempts=w.stranded=0; w.check=8;
    w.anchor.copy(p);
    return;
  }
  w.unseen+=dt;
  w.check-=dt;
  if(w.check>0)return;
  const stalled=p.distanceToSquared(w.anchor)<6.25;
  w.anchor.copy(p); w.check=7;
  w.stranded=stalled?(w.stranded||0)+1:0;
  if(!stalled||w.order&&w.order===e.spot&&w.stranded<2)return;
  w.attempts++;
  releaseToken(e);
  if(w.stranded>=2&&!e.jugg){
    // Change the route to a fixed gate, never to a hidden player. Rebuild
    // the path graph so opened gates and shattered fieldworks are usable.
    s.approaches=null;
    const nav=approachMap(s),goals=[[.2,-10.3],[10.2,6.5],[-10,6.5],[.1,7.5]];
    for(let i=0;i<goals.length;i++){
      const [x,z]=goals[(w.id+i+w.attempts)%goals.length];
      if(Math.hypot(p.x-x,p.z-z)<2)continue;
      const entry={x,z,lean:0,tier:2,post:true,screen:true};
      const path=nav.route(p,entry);
      if(!path?.length||!e.takeSpot(entry,path))continue;
      clearContact(e);w.order=entry;w.retryAt=Infinity;w.assignedAt=G.t;
      w.bound=w.back=false;w.misses=w.travel=0;w.anchorWalk=p.clone();return;
    }
  }
  e.side=-e.side; e.detour=0; e.stkN=0;
  if (e.jugg) {
    e.repathT=0;
    e.detour=.85;
  } else {
    // Approach a different, fixed entry even if there is no player contact.
    // Never warp a live actor to the player's position or grant wall vision.
    clearContact(e);
    w.avoid=e.spot;w.assault=true;e.pickNext();
  }
}

// A synchronous attribution scope covers hits, melee and lethal callbacks.
// Player bullets fired in the same frame receive their own full bounty.
function supporting(s,fn,record=null) {
  const before=s.supporting,prior=s.firingRecord;
  s.supporting=true;s.firingRecord=record;
  try { return fn(); }
  finally { s.supporting=before;s.firingRecord=prior; }
}
const push=new THREE.Vector3();
export function fireSupport(s,pos,radius,damage){
  if(s.phase!=='combat' || radius<=0 || damage<=0)return;
  supporting(s,()=>{
    for(const e of G.enemies) {
      const h=e.h;
      if(!h.alive || h.hidden || h.removed || h.sit || !e.watch)continue;
      const d=h.pos.distanceTo(pos);
      if(d>=radius)continue;
      push.subVectors(h.pos,pos); push.y+=.8; push.normalize();
      h.hurt(damage*(1-d/radius),push,'torso',J.P,{force:radius>4?13:5});
    }
  });
}
function removeMember(s,m){
  for(const list of [s.squad,G.mates]){
    const i=list.indexOf(m);
    if(i>=0)list.splice(i,1);
  }
}
function defender(s,kind,weapon,temporary=false){
  let id=1;while(s.squad.some(m=>m.squadId===id))id++;
  const m=new Mate('雪隼'+id+'号','head_helmet',[0,0]),h=m.h;
  m.squadId=id;m.kind=kind;h.invuln=false;
  enlist(s,m,weapon,temporary);
  if(kind==='elite')issueShield(h,m.weapon,()=>{
    // Leave the exposed screening position as soon as the plate fails.
    m.hitUntil=G.t+2.7;m.goal=m.route=null;m.nextChoice=0;
    s.shieldBreak={id,until:s.time+2.75};
  });
  h.defender=true;
  prep(h);
  h.onDeath=()=>{
    m.duty='fallen';m.goal=null;m.record.fallen=true;
    m.cancelWork?.();m.cancelTask?.();m.helper?.cancelTask?.();
    removeMember(s,m);
    s.feats.lost++;s.casualty={id,until:s.time+2.75};
    s.radio?.('fallen',{type:m.transport});
  };
  const think=defenderAI(s,m);
  m.custom=dt=>supporting(s,()=>think(dt),m.record);
  s.squad.push(m);
  return m;
}
const transportTypes=['heli','bike','suv'];
export function sendTeam(s,count=2,transport,kind='regular'){
  if((s.phase!=='prepare'&&s.phase!=='combat')||!Number.isInteger(count)||count<1||count>2||
    s.squad.length+count>SQUAD_LIMIT||transport&&!transportTypes.includes(transport)||
    kind!=='regular'&&kind!=='elite')return false;
  const members=[];
  // A single replacement fills the missing role. Each complete pair has
  // one forward shield with a sidearm and one automatic weapon.
  const pointFirst=kind==='elite'&&
    s.squad.filter(m=>m.weapon==='mp5').length>s.squad.filter(m=>m.weapon==='pistol').length;
  const loadout=kind==='regular'?['m4','m4']:pointFirst?['pistol','mp5']:['mp5','pistol'];
  for(let i=0;i<count;i++)members.push(defender(s,kind,loadout[i]));
  s.squad.sort((a,b)=>a.squadId-b.squadId);
  const next=s.teamSequence??0;
  const type=embark(s,members,transport||transportTypes[next%3]);
  s.teamSequence=next+1;
  for(const m of members)m.transport=type;
  s.radio?.('arrival',{type});
  return true;
}
export function takeWatch(s,duration){
  if(s.relief || s.phase==='dead' || s.phase==='victory' || !Number.isFinite(duration) || duration<=0)return false;
  // Ordinary relief remains on duty after the player returns. If the
  // remaining seats were paid for, borrow station guards for this sortie
  // alone, without consuming a single waiting seat or spawning a transport.
  const free=SQUAD_LIMIT-s.squad.length-reservedSeats(s);
  if(s.squad.length<2&&free>0)sendTeam(s,Math.min(free,2-s.squad.length));
  const relief=s.relief={left:duration,guards:[]};
  while(s.squad.length<2){
    const m=defender(s,'regular','m4',true);
    m.duty='cover';m.transport='station';
    m.place(m.squadId===1?-1.5:1.5,-2,.15);
    relief.guards.push(m);
  }
  relief.finish=()=>{
    if(s.relief!==relief)return;
    for(const m of relief.guards){
      if(!m.h.alive)continue;
      m.cancelTask?.();m.helper?.cancelTask?.();
      m.h.remove();removeMember(s,m);
    }
    s.relief=null;
  };
  return relief.finish;
}
function updateTeam(s,dt){
  if(s.relief && (s.relief.left-=dt)<=0)s.relief.finish();
  updateTransports(s,dt);
  if(s.squad.length)updateDetails(s,dt);
}
export function clearSquad(s){
  s.relief?.finish();
  s.firstAid?.cancelTask();
  s.builder?.cancelWork?.();
  s.builder=null;
  for(const f of s.transports)f.dispose();
  s.transports.length=0;
  for(const v of s.parked||[])v.dispose();
  if(s.parked)s.parked.length=0;
  clearCovers(s);
  for(const m of [...s.squad]){
    m.cancelTask?.();
    if(!m.h.removed)m.h.remove();
    removeMember(s,m);
  }
  s.yard=null;
  s.command=s.taskOrder=null;
}

export function updateField(s,dt) {
  updateTeam(s,dt);
  for(let i=G.enemies.length-1;i>=0;i--){
    const e=G.enemies[i];
    if(!e.watch)continue;
    if(e.h.alive)recover(s,e,dt);
    else if(s.live.has(e.watch.id))resolveEnemy(s,e.watch.id,e.watch.teamHit?'support':'kill');
    if(!e.h.alive || e.h.removed)G.enemies.splice(i,1);
  }
  // Ragdolls stay lootable briefly and use the existing body pool. Removing a
  // body also retires its pickup in the shared updatePickups pass.
  let bodies=0;
  for(let i=G.humans.length-1;i>=0;i--){
    const h=G.humans[i];
    if(!h.alive && (h.deadT>30 || ++bodies>10))h.remove();
  }
}
