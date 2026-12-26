// The campaign helicopter follows a moving train and cannot die outside a
// scripted event. This sortie uses the same airframe, independently flown.
import { G, V3, clamp, damp, angDiff, yawOf } from './core.js';
import { attachBody, syncBody, landingLift, travelBlocked } from './mobile-collision.js';
import { buildHindHeli } from './rotorcraft.js';
import { ground5 } from './station.js';
import { play, loop } from './audio.js';

export function gunship(s,v){
  const group=v.group=buildHindHeli(),{rotor,tail}=group.userData;
  const {pos,side}=v;
  pos.set(68*side,32,-94);
  const drift=V3(-side*6,-1.1,15),destination=V3(),course=V3();
  const burnt=new Map();
  let fallT=0,clearance=0,alone=0,last=0,rotorRate=24;
  const aim=V3(0,2,-8),phase=v.rollSeed()*1.4;
  v.pitch=0;v.roll=0;v.yaw=yawOf(course.subVectors(aim,pos));
  G.scene.add(group);
  place(0);attachBody(v,'hind');
  v.snd=loop('heli',{pos,ref:31,vol:1.2,roll:.68,rev:.23});
  return {move,fall,disable,dispose};

  function place(dt){
    group.position.copy(pos);group.rotation.set(v.pitch,v.yaw,v.roll,'YXZ');
    rotor.rotation.y+=rotorRate*dt;tail.rotation.x+=rotorRate*dt*2.87;
    group.updateMatrixWorld(true);syncBody(v,dt===0);
    v.snd?.setPos(pos);
  }
  function move(dt){
    if(v.crashing){
      fallT+=dt;
      // Tail-rotor failure. Lift decays, the helicopter carries its lateral
      // velocity into a yawing descent and settles on its actual hit boxes.
      rotorRate=24*Math.exp(-fallT*.67);
      drift.y-=dt*(3.8+6.01*Math.min(1,fallT));
      drift.x*=Math.exp(-dt*.14);drift.z*=Math.exp(-dt*.14);
      pos.addScaledVector(drift,dt);
      v.yaw+=dt*side*Math.min(2.18,.57+fallT*1.34);
      v.roll=damp(v.roll,-side*1.06,1.31,dt);
      v.pitch=damp(v.pitch,-.41,1.14,dt);
      v.snd.setRate(Math.max(.44,rotorRate/24));
      place(dt);
      const lift=landingLift(v,ground5);
      if(lift>=0){
        pos.y+=lift;place(0);v.finish();
      }
      return;
    }
    if(v.lock)last=v.t;
    alone=s&&s.sent>=s.plan.units.length&&s.live.size<=1?alone+dt:0;
    if(v.active&&(v.t>=32||alone>=10.5||v.t-last>17)){
      v.state='withdraw';v.retire('retreat');v.lock=null;
    }
    const a=(v.t-4.7)*.315+phase;
    if(v.active){
      destination.set(side*(34+15*Math.sin(a)),21.6+3.6*Math.sin(a*.72),-41+17*Math.cos(a));
      if(v.t>v.activeAt)v.state='strafe';
    }else{
      destination.set(136*side,59,-153);
      if(pos.distanceToSquared(destination)<28*28||v.t>43)return v.dispose();
    }
    destination.y=Math.max(destination.y,ground5(pos.x,pos.z)+15,clearance);
    clearance=Math.max(0,clearance-dt*2.25);
    course.subVectors(destination,pos).multiplyScalar(1.19).clampLength(0,v.active?16:31);
    drift.lerp(course,1-Math.exp(-dt*1.72));
    pos.addScaledVector(drift,dt);
    if(!v.active)aim.copy(destination);
    else if(v.lock)aim.copy(v.lock.point);
    else aim.set(0,4,-8);
    const bearing=yawOf(course.subVectors(aim,pos));
    const turn=clamp(angDiff(v.yaw,bearing),-dt*1.39,dt*1.39);
    v.yaw+=turn;
    const c=Math.cos(v.yaw),sn=Math.sin(v.yaw);
    v.roll=damp(v.roll,clamp(turn/dt*.19-(drift.x*c-drift.z*sn)*.016,-.37,.37),3.2,dt);
    v.pitch=damp(v.pitch,clamp((drift.x*sn+drift.z*c)*.012-.056,-.26,.15),3.3,dt);
    place(dt);
    if(travelBlocked(v)){
      pos.sub(v.collider.motion);
      clearance=pos.y+7;
      drift.set(0,4.56,0);place(0);
    }
  }
  function fall(){
    drift.y=Math.min(drift.y,-1.9);
    play('crash',{pos,vol:1,ref:21});
    G.fx.explosion(pos,.83,{wind:.4});
  }
  function disable(){
    rotor.scale.set(.33,1,.33);
    // Airframe meshes are shared with future sorties. Darken private
    // material copies only. Leave the stationary blade geometry intact.
    group.traverse(mesh=>{
      if(!mesh.isMesh)return;
      if(mesh.name==='smear'||mesh.name==='lit'){mesh.visible=false;return;}
      const mat=mesh.material;
      if(!mat.color)return;
      if(!burnt.has(mat)){
        const clone=mat.clone();clone.color.multiplyScalar(.24);
        burnt.set(mat,clone);
      }
      mesh.material=burnt.get(mat);
    });
  }
  function dispose(){
    for(const mat of burnt.values())mat.dispose();
    burnt.clear();
  }
}
