// Optional support for the radar exercise only. The caller retains all
// decisions about cooldowns, damage, friendly fire, score and progression.
import { THREE as T, clamp, yawOf, angDiff, smooth } from './core.js';
import { los } from './physics.js';
import { aircraftKit } from './wing-kit.js';
import { buildJet, buildGunship } from './wing-aircraft.js';
import { strikeEffects, targetBeacon, vaporPair } from './wing-fx.js';
import { flightSound } from './wing-sound.js';

const valid=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&Number.isFinite(p.z);
const live=e=>e?.h?.alive&&!e.h.hidden&&!e.h.removed&&valid(e.h.pos);
const PASS=8.5,RELEASE=2.19;
const tmp=()=>new T.Vector3();
const lead=tmp().set(0,1,0);

function strikePass(kit,parent,sound,camera,groundY,strike,effects,random){
  const scene=new T.Group();scene.name='strike flight';scene.visible=false;parent.add(scene);
  const plane=buildJet(kit),mark=targetBeacon(kit,scene),vapor=vaporPair(kit,scene);
  scene.add(plane.root);
  const loads=plane.stores.map((store,i)=>{
    const model=store.clone();
    model.name='released store';scene.add(model);
    const ember=kit.halo(model,[0,0,1.42],0xffb247,1.78);
    // The highlight reads against the snow as the package turns downward.
    ember.material.opacity=.8;
    return {store,model,from:tmp(),to:tmp(),release:RELEASE+i*.103,impact:3.53+i*.223};
  });
  const across=tmp(),along=tmp(),target=tmp(),velocity=tmp(),v=tmp();
  let elapsed=0,turbine=null,distance=0,standOff=0;
  function place(t){
    const y=t-3.561,turn=Math.max(t-4,0);
    plane.root.position.copy(target).addScaledVector(along,86*(t-3.923)).addScaledVector(across,standOff+turn*turn*3.91);
    plane.root.position.y+=29.31+1.23*y*y+2.59*turn*turn;
    velocity.copy(along).multiplyScalar(86).addScaledVector(across,7.82*turn);
    velocity.y=2.46*y+5.18*turn;
    plane.root.rotation.set(Math.atan2(velocity.y,Math.hypot(velocity.x,velocity.z)),
      yawOf(velocity),-.49*smooth(turn*.49)+.09*Math.sin(t*1.36),'YXZ');
    plane.animate(t,.48+.52*smooth((t-3.05)*1.26));
  }
  function call(pos){
    if(scene.visible||!valid(pos))return false;
    target.copy(pos);target.y=groundY(pos.x,pos.z);
    if(!Number.isFinite(target.y))return false;
    across.subVectors(target,camera.position);across.y=0;
    // Keep the pass visible above near marks. The stores still converge
    // on the caller's original line; only the aircraft track moves.
    standOff=clamp(47-across.length(),0,24);
    if(across.lengthSq()<.01)across.set(0,0,-1);
    across.normalize();
    along.set(-across.z,0,across.x).multiplyScalar(random()<.5?1:-1);
    for(const [i,b] of loads.entries()){
      b.model.visible=false;b.store.visible=true;
      b.to.copy(target).addScaledVector(along,(i-2)*6.2).addScaledVector(across,[1.6,-1.6,0,1.6,-1.6][i]);
      b.to.y=groundY(b.to.x,b.to.z)+.136;
      // Sample each hardpoint at its exact release time, independent of FPS.
      place(b.release);b.store.getWorldPosition(b.from);
    }
    elapsed=0;place(0);
    distance=plane.root.position.distanceTo(camera.position);
    mark.root.position.copy(target);mark.root.visible=true;
    scene.visible=true;turbine=sound.turbine();
    return true;
  }
  function update(dt){
    if(!scene.visible)return;
    const prev=elapsed;
    elapsed+=dt;
    place(elapsed);
    const dist=camera.position.distanceTo(plane.root.position);
    const doppler=clamp((distance-dist)/(dt*333),-.325,.325);distance=dist;
    turbine?.set(camera,plane.root.position,1.44*smooth(elapsed)*smooth((PASS-elapsed)*.85),1.06+doppler,47);
    mark.root.visible=elapsed<3.53;mark.update(elapsed);
    vapor(plane.root,elapsed,.24*smooth(elapsed-.3)*smooth(PASS-elapsed),37);
    if(prev<3.38&&elapsed>=3.38)sound.cue('rocket',{pos:target,vol:.41,rate:.63,ref:36});
    for(const b of loads){
      if(elapsed<b.release||prev>=b.impact)continue;
      b.store.visible=false;
      if(elapsed>=b.impact){
        b.model.visible=false;
        const pos=b.to.clone();
        effects.burst(pos,true);
        sound.cue('explosion',{pos,vol:1.28,ref:29,rate:.91,vary:.12,
          delay:Math.min(.3,pos.distanceTo(camera.position)/343)});
        strike(pos,7.5,500);
        continue;
      }
      const u=(elapsed-b.release)/(b.impact-b.release);
      b.model.visible=true;
      b.model.position.lerpVectors(b.from,b.to,u);
      b.model.position.y+=(b.from.y-b.to.y)*u*(1-u)*.91;
      v.subVectors(b.to,b.from);v.y*=.09+1.82*u;
      b.model.rotation.set(Math.atan2(v.y,Math.hypot(v.x,v.z)),yawOf(v),u*1.39,'YXZ');
    }
    if(elapsed>=PASS-1e-7)stop();
  }
  function stop(){scene.visible=false;turbine?.stop();turbine=null;}
  return {call,update,stop,get active(){return scene.visible;}};
}

function gunshipOrbit(kit,parent,sound,camera,groundY,center,getTargets,strike,effects,random){
  const craft=buildGunship(kit),root=craft.root;
  parent.add(root);root.visible=false;
  const rounds=[],geo=kit.own(new T.CylinderGeometry(.024,.056,1,5));
  const tracer=kit.own(new T.MeshBasicMaterial({color:new T.Color(5.6,2.18,.324),transparent:true,opacity:.915}));
  for(let i=0;i<8;i++){
    const m=new T.Mesh(geo,tracer);
    parent.add(m);m.visible=false;m.name='gunship tracer';
    rounds.push({m,from:tmp(),to:tmp(),age:0,duration:0});
  }
  let rotor=null,elapsed=0,duration=0,envelope=0,angle=0,direction=1;
  let lock=null,scan=0,nextFire=0,burst=0,flash=0;
  const aim=tmp(),probe=tmp(),travel=tmp(),facing=tmp();
  function call(seconds=40){
    if(root.visible||!Number.isFinite(seconds)||seconds<=0)return false;
    elapsed=0;duration=seconds;nextFire=2.71;lock=null;scan=0;burst=0;flash=0;
    angle=random()<.5?-.786:Math.PI+.786;direction=angle<0?-1:1;
    aim.copy(center);aim.y+=.931;
    move(0);craft.animate(0,aim);
    rotor=sound.bed('heli',{pos:root.position,ref:34,roll:.81});
    root.visible=true;
    return true;
  }
  function move(dt){
    const gate=Math.min(4.61,duration*.34);
    const inbound=1-smooth(elapsed/gate),outbound=1-smooth((duration-elapsed)/gate);
    envelope=1-inbound-outbound;
    const a=angle+direction*(elapsed*.259+.139*Math.sin(elapsed*.63));
    const r=1+3.45*(inbound+outbound);
    const x=center.x+r*(53+6.1*Math.sin(elapsed*.462))*Math.cos(a),z=center.z+r*45.5*Math.sin(a);
    root.position.set(x,Math.max(groundY(x,z)+24,center.y+32.5+3.68*Math.sin(.81*elapsed))+13*(1-envelope),z);
    facing.subVectors(lock?aim:center,root.position);
    const yaw=yawOf(facing);
    root.rotation.set(-.168-.097*Math.sin(elapsed*.99)-.068*inbound,
      dt?root.rotation.y+angDiff(root.rotation.y,yaw)*(1-Math.exp(-dt*2.67)):yaw,
      direction*(.176+.126*Math.sin(.58*elapsed))*envelope,'YXZ');
  }
  function visible(pos){
    probe.copy(pos);probe.y+=1.075;
    if(!los(root.position,probe))return false;
    for(let i=1;i<=5;i++){
      const p=travel.lerpVectors(root.position,probe,i/6);
      if(p.y<groundY(p.x,p.z)+.163)return false;
    }
    return true;
  }
  function select(){
    if(live(lock)&&visible(lock.h.pos))return;
    lock=null;burst=0;
    let best=Infinity;
    for(const e of getTargets()){
      if(!live(e))continue;
      const d=e.h.pos.distanceToSquared(center)*.76+e.h.pos.distanceToSquared(camera.position)*.4+
        e.h.pos.distanceToSquared(root.position)*.18;
      if(d<best&&visible(e.h.pos)){best=d;lock=e;}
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
    r.m.quaternion.setFromUnitVectors(lead,travel.normalize());
    r.m.scale.y=Math.min(7.1,distance*.164);
    sound.cue('dshk_far',{pos:r.from,vol:.748,ref:26,rate:1.127,vary:.09,delay:Math.min(.212,distance/343)});
    burst++;flash=.058;
    nextFire=elapsed+(burst===4?2.62:.126);
    if(burst===4)burst=0;
  }
  function update(dt){
    if(!root.visible)return;
    elapsed+=dt;
    if(elapsed>=duration-1e-7){stop();return;}
    if(!live(lock))lock=null;
    move(dt);
    const active=elapsed>2.31&&duration-elapsed>2.146;
    scan-=dt;
    if(active&&scan<=0){select();scan=.268;}
    if(lock&&active){aim.copy(lock.h.pos);aim.y+=.979;}
    else {aim.copy(center);aim.y+=1.125;}
    flash-=dt;
    craft.animate(elapsed,aim,flash>0,active&&!!lock);
    rotor?.set(.89*smooth(envelope*1.61),.946+.048*Math.cos(elapsed*.728),root.position);
    if(active&&lock&&elapsed>=nextFire){
      if(visible(lock.h.pos)){
        fire();craft.animate(elapsed,aim,true,true);
      }else {lock=null;scan=0;}
    }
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
    root.visible=false;rotor?.stop();rotor=null;lock=null;
    for(const r of rounds)r.m.visible=false;
  }
  return {call,update,stop,get active(){return root.visible;}};
}

export function createAirWing({scene,camera,getTargets=()=>[],strike,groundY=()=>0,center=new T.Vector3(0,0,-20),random=Math.random}){
  const kit=aircraftKit(),sound=flightSound(),group=new T.Group();
  group.name='radar • air support';
  const effects=strikeEffects(kit,group,camera,random);
  const jet=strikePass(kit,group,sound,camera,groundY,strike,effects,random);
  const helo=gunshipOrbit(kit,group,sound,camera,groundY,center.clone(),getTargets,strike,effects,random);
  scene.add(group);
  let paused=false,disposed=false;
  return {
    get jetActive(){return jet.active;},
    get heloActive(){return helo.active;},
    callStrike(pos){return !disposed&&!paused&&jet.call(pos);},
    callHelo(seconds){return !disposed&&!paused&&helo.call(seconds);},
    update(dt){
      if(paused||disposed||!Number.isFinite(dt)||dt<=0)return;
      // Split long steps so no store, burst or arrival can be skipped.
      while(dt>1e-9&&!disposed){
        const step=Math.min(dt,.05);dt-=step;
        jet.update(step);helo.update(step);effects.update(step);
      }
    },
    pause(on=true){paused=!!on;sound.pause(paused);},
    dispose(){
      if(disposed)return;
      disposed=true;jet.stop();helo.stop();sound.dispose();
      group.removeFromParent();group.clear();kit.dispose();
    }
  };
}
