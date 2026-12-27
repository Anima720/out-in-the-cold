// Local damage affects a mechanism, without paying a second kill ticket or
// changing armour penetration. Each rig owns its wheel state, even with LOD.
import { G, V3, clamp } from './core.js';
import { play } from './audio.js';

const p=V3(),surface=V3();
function impaired(v){
  return v.faults??={wheels:0,drive:1,engine:0,tail:0,turret:0,hardware:0,damaged:0,
    smoke:0,breakTime:0,escape:0,shudder:0,burst:0,age:0};
}
function notice(v,message){
  const s=G.survival;
  if(!s||!v.active||s.phase!=='combat')return;
  s.damageNotice={text:v.label+'  ·  '+message,until:s.time+2.1};
  s.disabled=(s.disabled||0)+1;
}
function mark(v,at,type){
  if(!at)return;
  play(type==='wheel'?'thud':'metal',{pos:at,vol:.84,ref:14,rate:.72,rev:.34});
  G.fx?.smoke?.(at,{size:.32,grow:1.62,life:.82,color:0x677077,vy:1.15,alpha:.54});
  for(let j=0;j<7;j++)G.fx?.add?.spawn?.(at.x,at.y,at.z,
    Math.sin(j*4.3)*2.4,.9+j*.49,Math.cos(j*4.3)*2.4,
    {life:.24,size:.047,c:[1,.52,.19],alpha:.96,gravity:12});
}
export function hitMechanism(v,amount,o={}){
  if(!o.point||!v.group||v.dead||v.crashing||!Number.isFinite(amount)||amount<=0)return;
  const air=v.air||v.isHind||v.isHelo,armor=v.kind==='btr',truck=v.kind==='truck';
  if(!air&&!armor&&!truck&&v.kind!=='suv')return;
  const f=impaired(v),q=v.group.worldToLocal(p.copy(o.point));
  const zone=o.zone;
  const force=!!o.projectile||o.heavy;
  const direct=!o.splash||o.support&&Math.abs(q.x)<1.8&&Math.abs(q.z)<4;
  if(!direct)return;
  if(air){
    // The two exhausts and the tail boom produce visibly different failures.
    const rear=['tail','fin','boom','stern'].includes(zone)||q.z>3.5;
    const drive=zone==='engine'||(q.y>.67&&q.z<2&&q.z>-2.6)||force;
    if(!drive&&!rear)return;
    if(rear)f.tail+=amount;
    else f.engine+=amount;
    if(!f.damaged&&f.engine>=Math.min(420,v.maxHp*.21)){
      f.damaged=1;f.side=q.x<0?-1:1;
      f.breakTime=3.4;f.shudder=1;f.smoke=0;
      mark(v,o.point);notice(v,'发动机冒烟');
    }
    if(!f.rudder&&f.tail>=Math.min(215,v.maxHp*.11)){
      f.rudder=true;f.shudder=1;f.breakTime=4.6;
      mark(v,o.point);notice(v,'尾桨失稳');
    }
    return;
  }
  const rig=v.rig;
  if(!rig)return;
  if(zone==='wheel'){
    const ax=rig.layout.axles;
    let j=0;
    for(let n=1;n<ax.length;n++)if(Math.abs(q.z-ax[n])<Math.abs(q.z-ax[j]))j=n;
    const i=j*2+(q.x>0?1:0);
    const flats=rig.flats??=new Set(),hits=f.hits??=new Float32Array(2*ax.length);
    hits[i]+=amount;
    if(!flats.has(i)&&(force||hits[i]>=(armor?9:22))){
      flats.add(i);f.wheels++;f.shudder=1;
      f.drive=Math.max(.34,1-f.wheels*(armor?.19:.36));
      rig.list=(rig.list||0)-(q.x>0?1:-1)*(armor?.018:.045);
      mark(v,o.point,'wheel');notice(v,'轮胎破损');
    }
  }
  if(armor&&q.y>2.22&&Math.abs(q.z+.77)<1.7){
    f.hardware+=amount;
    if(!f.turret&&f.hardware>=160){
      f.turret=1;f.breakTime=3.65;f.shudder=1;v.burst=0;v.lock=null;
      mark(v,o.point);notice(v,'炮塔卡滞');
    }
  }
  const motor=armor?q.z>1.93:truck?zone==='bonnet'||q.z< -3.04:q.z< -1.18;
  if(motor&&zone!=='wheel')f.engine+=amount;
  if(!f.damaged&&f.engine>=(armor?490:truck?132:86)){
    f.damaged=1;f.smoke=0;f.shudder=1;
    f.drive=Math.min(f.drive,armor?.46:.39);
    mark(v,o.point);notice(v,'动力受损');
  }
  if(!armor&&!f.abandoned&&(f.damaged||f.wheels>1)){
    f.abandoned=true;f.burn=!!f.damaged;
    if(!v.arrived)v.braking=true;
    // Keep the delay between seats, and keep blocked doors shut.
    for(const r of v.pax||[]){
      const d=r.ride;
      if(d?.st==='ride'&&r.h.alive)d.go=.14+Math.max(0,d.go-.33)*.78;
    }
    for(const door of v.doors||[])if(Number.isFinite(door.t0))door.t0=Math.max(0,door.t0-.34);
    play('stall',{pos:v.pos,ref:17,vol:.56,rate:truck?.88:1.04});
  }
}
export function machineTick(v,dt){
  const f=v.faults;
  if(!f||dt<=0||v.crashing||v.dead)return;
  f.age+=dt;
  f.breakTime=Math.max(0,f.breakTime-dt);
  f.shudder=Math.max(0,f.shudder-1.2*dt);
  const air=v.air||v.isHind||v.isHelo;
  if(air&&(f.damaged||f.rudder)){
    f.bank=(f.side||1)*(.036+.116*Math.min(1,f.breakTime))*
      Math.sin(f.age*(f.rudder?5.6:3.9));
    v.snd?.setRate(.94+Math.cos(f.age*14.3)*.027);
  }
  if(f.abandoned&&v.arrived){
    if((f.escape+=dt)>.1&&!f.idle){
      f.idle=true;v.idleOff=true;v.snd?.stop();
    }
    // An early stop leaves time to evacuate. The driver may already own
    // this ticket on foot, so the empty hull cannot pay out another kill.
    if(f.burn&&f.escape>6.3&&!v.dead&&(!G.survival||G.survival.phase==='combat')){
      f.burn=false;v.wreck();return;
    }
  }
  if((f.smoke-=dt)>0||!(f.damaged||f.rudder||f.turret&&f.breakTime>0))return;
  f.smoke=.116;
  if(air)surface.set(f.rudder?0:(f.side||1)*.72,1.15,f.rudder?6.37:1.34);
  else if(v.kind==='btr')surface.set(.36,f.damaged?2.26:2.76,f.damaged?2.72:-1.03);
  else if(v.kind==='truck')surface.set(-.16,1.93,-3.59);
  else surface.set(.45,1.14,-1.86);
  surface.applyMatrix4(v.group.matrixWorld);
  G.fx?.smoke?.(surface,{size:.41,grow:1.97,life:air?1.19:2.12,color:f.burn?0x302c26:0x636669,
    alpha:.66,vy:air?.45:1.1,wind:.64});
  if(f.burn||air&&f.breakTime>1.5)G.fx?.add?.spawn?.(surface.x,surface.y,surface.z,0,.96,0,
    {life:.32,size:.44+.24*Math.abs(Math.sin(f.age*12)),c:[1,.36,.09],alpha:.86});
}
export function secondaryFire(v,dt){
  if(!v.dead||!v.group||!(dt>0)||v.air||v.kind==='sled')return;
  v.ember=(v.ember||0)+dt;
  const hot=1-clamp((v.ember-6)/17,0,1);
  if(hot){
    const btr=v.kind==='btr',truck=v.kind==='truck';
    surface.set(-.38,btr?2.32:1.84,btr?2.07:truck?-1.93:-1.32).applyMatrix4(v.group.matrixWorld);
    G.fx?.embers?.feed(surface,(btr?1.3:truck?1.12:.82)*hot);
  }
  if(v.ember<1.16||v.cooked)return;
  v.cooked=true;
  const large=v.kind==='btr'||v.kind==='truck';
  surface.set(-.66,large?1.77:1.16,large?1.94:-1.36).applyMatrix4(v.group.matrixWorld);
  // Fuel flash and loose fittings only. No score, splash or collision callbacks.
  G.fx?.explosion?.(surface.clone(),large?.71:.49,{snow:false});
  play('explosion',{pos:surface,vol:.55,rate:1.28,ref:13,rev:.48});
}
export function rotorPass(v,dt){
  if(v.overhead||v.dead||v.crashing||!G.camera||!dt)return;
  const near=surface.subVectors(G.camera.position,v.pos);
  if(near.lengthSq()>53*53||near.dot(v.vel)<80)return;
  v.overhead=true;
  play('overhead',{pos:v.pos,ref:50,vol:.63,vary:0,rev:.3});
}
