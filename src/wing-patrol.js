// An escort stays on station until brought down. Each purchase gets a new
// damage receiver, so an old projectile cannot damage its replacement.
import { THREE as T, clamp, yawOf, angDiff, smooth } from './core.js';
import { spinOut } from './watch-spin.js';
import { los } from './physics.js';
import { buildGunship } from './wing-aircraft.js';

const maxHp=1600,arrival=4.5;
const vec=()=>new T.Vector3();
const up=new T.Vector3(0,1,0);
const finite=v=>v&&Number.isFinite(v.x)&&Number.isFinite(v.y)&&Number.isFinite(v.z);
const live=e=>e?.h?.alive&&!e.h.hidden&&!e.h.removed&&finite(e.h.pos);

export function gunshipOrbit(kit,parent,sound,camera,groundY,center,getTargets,strike,effects,random,radio,running){
  const craft=buildGunship(kit),root=craft.root;
  parent.add(root);root.visible=false;
  // The moving pool belongs to the terrain, never the facing sprite over
  // a soldier. Fit the footprint to the slope and stretch it down-beam.
  const pool=new T.Mesh(kit.own(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2)),
    kit.own(new T.MeshBasicMaterial({map:kit.mist,color:0xb9e5ff,opacity:.17,transparent:true,
      depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2,
      blending:T.AdditiveBlending,toneMapped:false})));
  pool.name='gunship snow pool';pool.visible=false;parent.add(pool);
  const normal=vec(),cross=vec(),along=vec(),basis=new T.Matrix4();
  function scanSnow(){
    pool.visible=false;
    if(!lock||lock.vehicle?.air)return;
    const {x,z}=aim,y=groundY(x,z),rise=aim.y-y;
    if(rise>3.2||rise<-.3||Math.abs(x)<8.1&&Math.abs(z)<5.1)return;
    along.subVectors(aim,root.position);
    const range=along.length(),drop=-along.y;
    if(drop<4||range>119)return;
    const u=x+along.x*rise/drop,v=z+along.z*rise/drop,h=groundY(u,v);
    normal.set(groundY(u-.74,v)-groundY(u+.74,v),1.48,
      groundY(u,v-.74)-groundY(u,v+.74)).normalize();
    const cosine=-along.dot(normal)/range;
    if(cosine<=.173)return;
    cross.crossVectors(normal,along);
    if(cross.lengthSq()<1e-5)cross.set(1,0,0);
    else cross.normalize();
    along.crossVectors(cross,normal);
    basis.makeBasis(cross,normal,along);
    pool.quaternion.setFromRotationMatrix(basis);
    pool.position.set(u,h+.047,v);
    const width=clamp(.131*range,3.4,8.5);
    pool.scale.set(width,1,width/Math.max(.49,cosine));
    pool.material.opacity=.21*smooth((cosine-.173)/.421);
    pool.visible=true;
  }
  const rounds=[],geo=kit.own(new T.CylinderGeometry(.024,.056,1,5));
  const tracer=kit.own(new T.MeshBasicMaterial({color:new T.Color(5.6,2.18,.324),transparent:true,opacity:.915}));
  for(let i=0;i<8;i++){
    const m=new T.Mesh(geo,tracer);
    parent.add(m);m.visible=false;m.name='gunship tracer';
    rounds.push({m,from:vec(),to:vec(),age:0,duration:0});
  }
  let rotor=null,elapsed=0,envelope=0,angle=0,direction=1;
  let lock=null,scan=0,nextFire=0,burst=0,flash=0;
  let crash,heading,bank,tilt,unit=null,spin=0,fall=0,wobble=0,puff=0,scorch=0,lastImpact=-1;
  const aim=vec(),probe=vec(),travel=vec(),facing=vec(),engine=vec(),inertia=vec();
  function call(legacySeconds){
    if(root.visible||legacySeconds!==undefined&&!(legacySeconds>=0))return false;
    elapsed=0;nextFire=2.71;lock=null;scan=0;burst=0;flash=0;
    spin=fall=wobble=puff=scorch=0;lastImpact=-1;
    angle=random()<.5?-.786:Math.PI+.786;direction=angle<0?-1:1;
    const escort={
      pos:vec(),vel:vec(),entry:0,hp:maxHp,maxHp,alive:true,group:root,
      hurt(damage,dir){return hurt(escort,damage,dir);}
    };
    unit=escort;
    aim.copy(center);aim.y+=.931;
    move(0);craft.animate(0,aim);
    rotor=sound.bed('heli',{pos:root.position,ref:34,roll:.81});
    root.visible=true;
    return true;
  }
  function hurt(escort,damage,dir){
    if(escort!==unit||!escort.alive||!running()||!Number.isFinite(damage)||damage<=0)return false;
    const before=escort.hp;
    escort.hp=Math.max(0,before-damage);
    scorch=.87;wobble=Math.min(.171,wobble+.043+damage*.00023);
    engine.copy(root.position);
    if(finite(dir))engine.addScaledVector(travel.copy(dir).normalize(),-1.138);
    if(elapsed-lastImpact>.086||!escort.hp){
      effects.burst(engine,false);
      sound.cue('imp_hard',{pos:engine,vol:.75,ref:26,vary:.16});
      lastImpact=elapsed;
    }
    if(!escort.hp){
      escort.alive=false;
      inertia.copy(escort.vel).clampLength(0,23.4);
      if(finite(dir))inertia.addScaledVector(travel.copy(dir).normalize(),3.7);
      crash=spinOut(root.position,inertia,direction,groundY);
      heading=root.rotation.y;bank=root.rotation.z;tilt=root.rotation.x;
      unit=null;lock=null;flash=0;pool.visible=false;
      craft.animate(elapsed,aim,false,false,spin,false);
      effects.burst(root.position,true);
      sound.cue('explosion',{pos:root.position,vol:1.01,ref:39,rate:.87});
      radio?.('helo-down');
    }else if(before>.4*maxHp&&escort.hp<=.4*maxHp)radio?.('helo-hit');
    return true;
  }
  function move(dt){
    const inbound=1-smooth(elapsed/arrival);
    envelope=1-inbound;
    const a=angle+direction*(elapsed*.259+.139*Math.sin(elapsed*.63));
    const r=1+3.45*inbound;
    const x=center.x+r*(53+6.1*Math.sin(elapsed*.462))*Math.cos(a),z=center.z+r*45.5*Math.sin(a);
    root.position.set(x,Math.max(groundY(x,z)+24,center.y+38.5+3.46*Math.sin(.81*elapsed))+13*inbound,z);
    if(dt)unit.vel.subVectors(root.position,unit.pos).multiplyScalar(1/dt);
    unit.pos.copy(root.position);unit.entry=elapsed;
    facing.subVectors(lock?aim:center,root.position);
    const yaw=yawOf(facing);
    root.rotation.set(-.168-.097*Math.sin(elapsed*.99)-.068*inbound+wobble*Math.sin(elapsed*29),
      dt?root.rotation.y+angDiff(root.rotation.y,yaw)*(1-Math.exp(-dt*2.67)):yaw,
      direction*(.176+.126*Math.sin(.58*elapsed))*envelope+wobble*Math.cos(elapsed*21),'YXZ');
    wobble*=Math.exp(-dt*3.12);
  }
  function visible(e){
    probe.copy(e.h.pos);if(!e.vehicle)probe.y+=1.075;
    // A vehicle exposes its centre; its own shell is not intervening cover.
    if(!los(root.position,probe,e.vehicle||null))return false;
    for(let i=1;i<=5;i++){
      const p=travel.lerpVectors(root.position,probe,i/6);
      if(p.y<groundY(p.x,p.z)+.163)return false;
    }
    return true;
  }
  function select(){
    if(live(lock)&&visible(lock))return;
    lock=null;burst=0;
    let best=Infinity;
    for(const e of getTargets()){
      if(!live(e))continue;
      const d=(e.h.pos.distanceToSquared(center)*.76+e.h.pos.distanceToSquared(camera.position)*.4+
        e.h.pos.distanceToSquared(root.position)*.18)*(e.vehicle ? .66 : 1);
      if(d<best&&visible(e)){best=d;lock=e;}
    }
  }
  function fire(){
    const r=rounds.find(r=>!r.m.visible);if(!r)return;
    craft.muzzle(r.from);
    r.to.copy(aim);r.to.x+=(random()-.5)*.535;r.to.z+=(random()-.5)*.535;
    travel.subVectors(r.to,r.from);const distance=travel.length();
    r.duration=clamp(distance/291,.113,.481);
    r.age=0;
    r.m.position.copy(r.from);r.m.visible=true;
    r.m.quaternion.setFromUnitVectors(up,travel.normalize());
    r.m.scale.y=Math.min(7.1,distance*.164);
    sound.cue('dshk_far',{pos:r.from,vol:.748,ref:26,rate:1.127,vary:.09,delay:Math.min(.212,distance/343)});
    burst++;flash=.058;
    nextFire=elapsed+(burst===4?2.62:.126);
    if(burst===4)burst=0;
  }
  function patrol(dt){
    if(!live(lock))lock=null;
    move(dt);
    const active=elapsed>2.31;
    scan-=dt;
    if(active&&scan<=0){select();scan=.268;}
    if(lock&&active){
      aim.copy(lock.h.pos);
      if(!lock.vehicle)aim.y+=.979;
      if(finite(lock.h.vel))aim.addScaledVector(lock.h.vel,clamp(aim.distanceTo(root.position)/291,.11,.476));
    }else {aim.copy(center);aim.y+=1.125;}
    flash-=dt;
    craft.animate(elapsed,aim,flash>0,active&&!!lock);
    scanSnow();
    rotor?.set(.89*smooth(envelope*1.61),.946+.048*Math.cos(elapsed*.728),root.position);
    if(active&&lock&&elapsed>=nextFire){
      if(visible(lock)){
        fire();craft.animate(elapsed,aim,true,true);
      }else {lock=null;scan=0;}
    }
  }
  function descend(dt){
    fall+=dt;
    travel.copy(root.position);
    const state=crash.sample(fall,root.position),speed=state.rate;
    inertia.subVectors(root.position,travel).multiplyScalar(1/dt);
    root.rotation.set(tilt*(1-smooth(fall))+state.pitch,heading+state.spin,
      bank*(1-smooth(fall))+state.bank,'YXZ');
    spin+=speed*dt;
    craft.animate(elapsed,aim,false,false,spin,false);
    rotor?.set(.98*Math.sqrt(speed),speed,root.position);
    const floor=groundY(root.position.x,root.position.z);
    if(root.position.y<=floor+1.186||fall>=crash.seconds){
      probe.copy(root.position);probe.y=floor+.493;
      effects.burst(probe,true);
      sound.cue('explosion',{pos:probe,vol:1.49,ref:46,rate:.742,
        delay:Math.min(.36,probe.distanceTo(camera.position)/343)});
      stop();
    }
  }
  function smoke(dt){
    puff-=dt;scorch-=dt;
    const loss=unit?1-unit.hp/maxHp:1;
    if(puff>0||loss<.26&&scorch<0)return;
    engine.set(.61,.864,1.237).applyQuaternion(root.quaternion).add(root.position);
    effects.exhaust(engine,unit?.vel||inertia,loss);
    puff=unit ? .163-.104*loss : .043;
  }
  function update(dt){
    if(!root.visible)return;
    const prev=elapsed;
    elapsed+=dt;
    if(unit){
      spin=elapsed;
      patrol(dt);
      if(prev<arrival&&elapsed>=arrival)radio?.('helo-on');
    }else descend(dt);
    if(root.visible)smoke(dt);
    for(const r of rounds){
      if(!r.m.visible)continue;
      r.age+=dt;
      if(r.age<r.duration)r.m.position.lerpVectors(r.from,r.to,r.age/r.duration);
      else {
        r.m.visible=false;
        const p=r.to.clone();
        effects.burst(p,false);
        sound.cue('imp_hard',{pos:p,vol:.531,ref:16});
        strike(p,2.4,70);
      }
    }
  }
  function stop(){
    root.visible=pool.visible=false;rotor?.stop();rotor=null;lock=null;
    if(unit){unit.alive=false;unit=null;}
    for(const r of rounds)r.m.visible=false;
  }
  return {call,update,stop,get active(){return root.visible;},get unit(){return unit;}};
}
