// Ground combat remains in Raider / Mate. This file owns only the deployment
// schedule, team credit and lifetime of actors in the 25-wave defense.
import { G, THREE, clamp, rr } from './core.js';
import { J } from './humans.js';
import { Mate, releaseToken } from './ai.js';
import { Raider, prep } from './raider.js';
import { clearContact } from './contact.js';
import { resolveEnemy, reservedSeats, SQUAD_LIMIT } from './survival-rules.js';
import { embark, updateTransports } from './relief-flight.js';
import { defenderAI, findDefender } from './relief-tactics.js';
import { counterFire } from './relief-counterfire.js';
import { clearCovers } from './relief-cover.js';
import { issueShield } from './relief-shield.js';

const approach=[[-1,-19],[2,-23],[-2,-25],[4,-12],[-3,-10],[1,-10],[-4,-21],[7,-19]];
function enterYard(e,idx){
  const [x,z]=approach[idx%approach.length];
  e.takeSpot({x,z,tier:2});
}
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
  const e=new Raider(x,z,{wk:u.role,jugg:heavy,rpg:u.role==='rpg',maxTier:longRange?1:2});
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
    if (!longRange && (u.role==='smg'||u.role==='saiga'||u.slot===0)) enterYard(e,id);
  }
  e.watch={id,unseen:0,attempts:0,check:8,anchor:e.h.pos.clone(),findDefender,counterFire};
  const {onDeath,onHurt}=e.h;
  // A squad bullet can down a soldier whose bleed-out finishes after the
  // squad has left. A later player finishing shot takes precedence.
  e.h.onHurt=(...args)=>{
    e.watch.teamHit=!!s.supporting;
    onHurt(...args);
  };
  e.h.onDeath=part=>{
    onDeath(part);
    const support=s.supporting || (e.h.downed && e.watch.teamHit);
    const cash=resolveEnemy(s,id,support?'support':'kill');
    if (cash) {
      const label=support?'支援击杀':heavy?'重装兵':'击杀';
      s.receipt={label,cash,until:s.time+1.65};
    }
  };
  return e;
}

function withdraw(s,e) {
  releaseToken(e); e.freeSpot(); clearContact(e); e.active=false;
  e.h.hidden=true;
  if (!e.h.removed) e.h.remove();
  resolveEnemy(s,e.watch.id,'retreat');
}
function recover(s,e,dt) {
  const w=e.watch, h=e.h, p=h.pos;
  if (h.removed || !Number.isFinite(p.x+p.y+p.z) || p.y< -18) {
    withdraw(s,e); return;
  }
  if (e.downed || e.seen || G.t-e.lastSeenT<2 || e.state==='fireM') {
    w.unseen=0; w.attempts=0; w.check=8;
    w.anchor.copy(p);
    return;
  }
  w.unseen+=dt;
  if (w.unseen>52) {
    // A stranded survivor is never counted as a kill or paid a bounty.
    withdraw(s,e);
    return;
  }
  w.check-=dt;
  if(w.check>0)return;
  const stalled=p.distanceToSquared(w.anchor)<6.25;
  w.anchor.copy(p); w.check=7;
  if(!stalled && w.unseen<18)return;
  w.attempts++;
  e.side=-e.side; e.detour=0; e.stkN=0;
  if (e.jugg) {
    e.repathT=0;
    e.detour=.85;
  } else {
    // Approach a different, fixed entry even if there is no player contact.
    // Never warp a live actor to the player's position or grant wall vision.
    clearContact(e);
    enterYard(e,w.id+3*w.attempts);
  }
}

// A synchronous attribution scope covers hits, melee and lethal callbacks.
// Player bullets fired in the same frame receive their own full bounty.
function supporting(s,fn) {
  const before=s.supporting;
  s.supporting=true;
  try { return fn(); }
  finally { s.supporting=before; }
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
  for(let i=0;i<count;i++){
    let id=1;while(s.squad.some(m=>m.squadId===id))id++;
    const m=new Mate('雪隼'+id+'号','head_helmet',[0,0]),h=m.h;
    m.squadId=id;m.kind=kind;h.invuln=false;
    m.weapon=loadout[i];
    m.maxHp=h.hp=m.weapon==='m4'?100:m.weapon==='mp5'?165:185;
    if(kind==='elite')issueShield(h,m.weapon,()=>{
      // Leave the exposed screening position as soon as the plate fails.
      m.hitUntil=G.t+2.7;m.goal=m.route=null;m.nextChoice=0;
      s.shieldBreak={id,until:s.time+2.75};
    });
    h.defender=true;
    prep(h);
    h.onDeath=()=>{
      m.duty='fallen';m.goal=null;
      m.cancelWork?.();
      removeMember(s,m);
      s.casualty={id,until:s.time+2.75};
      s.radio?.('fallen',{type:m.transport});
    };
    const think=defenderAI(s,m);
    m.custom=dt=>supporting(s,()=>think(dt));
    s.squad.push(m);members.push(m);
  }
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
  // A relief pair uses only unreserved places. It must never strand paid
  // reinforcements in the shop when the pilot returns to the station.
  const free=SQUAD_LIMIT-s.squad.length-reservedSeats(s);
  if(s.squad.length<2&&free>0)sendTeam(s,Math.min(free,2-s.squad.length));
  const relief=s.relief={left:duration};
  relief.finish=()=>{if(s.relief===relief)s.relief=null;};
  return relief.finish;
}
function updateTeam(s,dt){
  if(s.relief && (s.relief.left-=dt)<=0)s.relief.finish();
  updateTransports(s,dt);
}
export function clearSquad(s){
  s.relief?.finish();
  s.builder?.cancelWork?.();
  s.builder=null;
  for(const f of s.transports)f.dispose();
  s.transports.length=0;
  for(const v of s.parked||[])v.dispose();
  if(s.parked)s.parked.length=0;
  clearCovers(s);
  for(const m of [...s.squad]){
    if(!m.h.removed)m.h.remove();
    removeMember(s,m);
  }
  s.yard=null;
}

export function updateField(s,dt) {
  updateTeam(s,dt);
  for(let i=G.enemies.length-1;i>=0;i--){
    const e=G.enemies[i];
    if(!e.watch)continue;
    if(e.h.alive)recover(s,e,dt);
    else if(s.live.has(e.watch.id))withdraw(s,e);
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
