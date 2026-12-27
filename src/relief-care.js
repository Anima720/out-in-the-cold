import {G,V3,angDiff,clamp,yawOf} from './core.js';
import {J} from './humans.js';
import {los,moveChar} from './physics.js';
import {nearPost} from './relief-orders.js';
import {play} from './audio.js';
import {input} from './input.js';

const busy=new Set(['aboard','rope','riding','dismount','landing']);
const landed=m=>m.h.alive&&!m.h.removed&&!m.h.hidden&&!m.h.sit&&!busy.has(m.duty);
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const resetRoute=m=>{m.goal=m.route=m.home=null;m.nextChoice=m.ptT=0;};
const from=V3(),to=V3();
function reachable(p,at){
  from.set(p.x,p.y+.64,p.z);to.set(at.x,at.y+.57,at.z);
  return distance(p,at)<1.41&&Math.abs(p.y-at.y)<.86&&los(from,to);
}

// A critical wound is still vulnerable to the next impact. A lethal hit
// never creates an extra life, including aboard transports and on the ropes.
export function criticalWound(s,m,dir){
  const h=m.h;
  if(!landed(m)||m.bleed||h.hp<=0||h.hp>.18*m.maxHp)return;
  const hp=h.hp;
  m.savedSidearm=h.sidearm;
  if(h.sidearm)h.noWeapon=true;
  h.goDown(dir);
  h.hp=hp;h.noWeapon=true;
  m.bleed=14;m.duty='awaitAid';m.mel=null;
  resetRoute(m);
  s.taskAt=0;
}

function recover(s,m,patient){
  const h=patient.h;
  if(patient.bleed){
    h.downed=false;h.down=null;h.sidearm=patient.savedSidearm;
    h.loosePrimary=h.dropM=null;h.firstPose=true;
    patient.bleed=0;
  }
  patient.wounded=false;patient.shelteredAt=null;patient.hitUntil=G.t;
  h.hp=Math.max(h.hp,Math.ceil(patient.maxHp*(m.role==='medic'?.77:.52)));
  if(m.record)m.record.rescues++;
  else s.personalRescues=(s.personalRescues||0)+1;
  s.radio?.('recover',{type:patient.transport,speaker:patient,pos:h.pos});
}

export function beginPlayerAid(s,player){
  if(s.firstAid||player.mounted||player.mantle)return;
  const patient=s.squad.filter(p=>p.wounded&&landed(p)&&reachable(player.pos,p.h.pos))
    .sort((a,b)=>(a.bleed||Infinity)-(b.bleed||Infinity)||a.h.hp-b.h.hp)[0];
  if(!patient)return;
  patient.helper?.cancelTask();
  const aid=s.firstAid={patient,player,start:player.pos.clone(),hit:player.lastHit,t:0};
  aid.cancelTask=()=>{
    if(s.firstAid!==aid)return;
    s.firstAid=null;patient.helper=null;
    if(patient.h.alive&&!patient.bleed){
      patient.h.noWeapon=false;patient.duty=patient.wounded?'wounded':'cover';resetRoute(patient);
    }
    if(!s.building&&!s.repair&&!s.treat){
      G.hud?.setHold?.(null);G.hud?.setPrompt?.(null);G.otherPrompt=false;
    }
  };
  s.taskOrder=null;
  patient.helper=aid;patient.h.noWeapon=true;patient.duty='awaitAid';
  patient.h.vel.setScalar(0);resetRoute(patient);
  return '救助'+patient.callsign+' · 保持原位';
}

function playerAid(s,dt){
  const aid=s.firstAid,{patient,player}=aid;
  if(!patient.h.alive||!player.alive||G.sortie||s.repair||s.treat||s.building||input.lmb||
    input.lmbPressed||player.lastHit!==aid.hit||player.pos.distanceTo(aid.start)>.45||
    !reachable(player.pos,patient.h.pos)){aid.cancelTask();return;}
  aid.t+=dt;
  G.hud?.setPrompt?.('救助'+patient.callsign+'　·　移动或开火中断');
  G.hud?.setHold?.(aid.t/2.4);G.otherPrompt=true;
  if(aid.t>=2.4){
    recover(s,aid,patient);
    aid.cancelTask();G.hud?.toast?.(patient.callsign+'已恢复行动');
  }
}

function clearTask(s,m,completed=false){
  const t=m.task;
  if(!t)return;
  m.task=null;m.cancelTask=null;
  if(t.patient){
    const p=t.patient;
    p.helper=null;
    if(p.h.alive&&!p.bleed){p.h.noWeapon=false;p.duty=p.wounded?'wounded':'cover';resetRoute(p);}
  }
  m.h.grips=null;m.h.noWeapon=false;
  if(m.h.alive)m.duty='cover';
  resetRoute(m);
  if(completed&&s.taskOrder===t.kind)s.taskOrder=null;
  s.taskAt=G.t+.48;
}

function pickTask(s,nav,m,patient,unit){
  const at=patient?.h.pos||unit.access||unit.pos;
  const kind=patient?'aid':'repair';
  if(!nav.flood(m.h.pos))return false;
  const goal=nearPost(nav,at,1.24,kind,(x,z,d)=>{
    if(patient&&d<.75)return Infinity;
    if(!reachable({x,y:at.y,z},at))return Infinity;
    return (patient?Math.abs(d-1)*1.4:0)+distance({x,z},m.h.pos)*.35;
  });
  if(!goal)return false;
  const path=nav.path(goal);
  m.cancelWork?.();
  m.task={kind,patient,unit,t:0,limit:G.t+20};
  m.cancelTask=()=>clearTask(s,m);
  m.goal=goal;m.route=path;m.home=null;
  m.checkStep=G.t+1.3;m.lastStep=m.h.pos.clone();
  if(patient){
    patient.helper=m;patient.duty='awaitAid';patient.h.noWeapon=true;
    patient.h.vel.setScalar(0);resetRoute(patient);
  }
  return true;
}

// Allocate at most one medic and one maintenance detail. On a direct
// order another healthy soldier may fill either role, at a slower rate.
export function dispatchCare(s,dt,getYard){
  for(let i=s.squad.length-1;i>=0;i--){
    const m=s.squad[i];
    if(m.bleed&&(m.bleed-=dt)<=0){m.h.hp=0;m.h.die(null,J.P,0);}
  }
  if(s.firstAid)playerAid(s,dt);
  if(!s.squad.length||G.t<s.taskAt)return;
  s.taskAt=G.t+.57;
  const kind=s.taskOrder;
  const patients=s.squad.filter(p=>p.wounded&&landed(p)&&!p.helper&&(p.bleed||kind==='aid'));
  patients.sort((a,b)=>(a.bleed||Infinity)-(b.bleed||Infinity)||a.h.hp-b.h.hp);
  const patient=patients[0];
  const repair=kind==='repair'||!kind&&s.phase==='prepare'&&s.facility;
  const unit=repair?s.facility?.nearest(G.player.pos,100):null;
  const aiding=patient&&kind!=='repair';
  if(!aiding&&!unit){
    if(kind&&!s.squad.some(m=>m.task?.kind===kind))s.taskOrder=null;
    return;
  }
  const task=aiding?'aid':'repair',expert=aiding?'medic':'engineer';
  if(s.squad.some(m=>m.task?.kind===task))return;
  const at=aiding?patient.h.pos:unit.access||unit.pos;
  const rank=m=>distance(m.h.pos,at)+(m.role===expert?0:40);
  const helpers=s.squad.filter(m=>landed(m)&&!m.wounded&&!m.task&&!m.mel&&!(G.t<m.hitUntil)&&
    (kind===task||m.role===expert));
  helpers.sort((a,b)=>rank(a)-rank(b));
  for(const m of helpers)if(pickTask(s,getYard(),m,aiding?patient:null,aiding?null:unit))return;
}

export function performCare(s,m,dt){
  const h=m.h;
  if(m.bleed||m.helper){
    m.duty='awaitAid';h.noWeapon=true;h.aimTarget=0;h.crouchT=1;
    h.vel.setScalar(0);return true;
  }
  const t=m.task;
  if(!t)return false;
  const {patient,unit}=t,at=patient?.h.pos||unit.access||unit.pos;
  const valid=patient?patient.h.alive&&patient.wounded:unit.active!==false&&unit.hp<unit.maxHp;
  if(!valid||!m.goal||t.limit<G.t){m.cancelTask();return false;}
  m.duty=t.kind;
  const p=h.pos;
  while(m.route.length&&distance(p,m.route[0])<.125)m.route.shift();
  const wp=m.route[0];
  if(wp&&!reachable(p,at)){
    if(G.t>m.checkStep){
      if(distance(p,m.lastStep)<.32){m.cancelTask();return false;}
      m.lastStep.copy(p);m.checkStep=G.t+1.3;
    }
    const speed=Math.min(4.65,distance(p,wp)/Math.max(dt,.001));
    h.aim.set(wp.x-p.x,0,wp.z-p.z).normalize();
    h.vel.x=h.aim.x*speed;h.vel.z=h.aim.z*speed;
    h.crouchT=.24;h.aimTarget=.16;
    h.yaw+=clamp(angDiff(h.yaw,yawOf(h.aim)),-dt*7,dt*7);
    moveChar(h,dt,false);
    return true;
  }
  if(!reachable(p,at)){m.cancelTask();return false;}
  t.t+=dt;
  h.vel.setScalar(0);h.noWeapon=true;h.crouchT=1;h.aimTarget=0;
  h.aim.set(at.x-p.x,-.56,at.z-p.z).normalize();
  h.yaw+=clamp(angDiff(h.yaw,yawOf(h.aim)),-dt*7,dt*7);
  h.grips??={L:V3(),R:V3()};
  for(const sign of [-1,1]){
    const hand=sign<0?h.grips.L:h.grips.R;
    hand.copy(p).addScaledVector(h.aim,.46);
    hand.x-=sign*.135*h.aim.z;hand.z+=sign*.135*h.aim.x;
    hand.y=p.y+(patient?.44:.77)+sign*.06*Math.sin(t.t*11);
  }
  const duration=patient?(m.role==='medic'?1.86:3.62):(m.role==='engineer'?2.8:5.4);
  if(t.t>=duration){
    if(patient)recover(s,m,patient);
    else if(s.facility.repair(unit.id))m.record.repairs++;
    play('ui',{vol:.25,rate:1.29,rev:0});
    clearTask(s,m,true);
  }
  return true;
}
