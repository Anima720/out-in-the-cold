// The campaign helicopter follows a moving train and cannot die outside a
// scripted event. This sortie uses the same airframe, independently flown.
import { G, V3, clamp, damp, angDiff, yawOf } from './core.js';
import { attachBody, syncBody, landingLift, travelBlocked } from './mobile-collision.js';
import { scorched } from './motor-kit.js';
import { buildHindHeli } from './rotorcraft.js';
import { ground5 } from './station.js';
import { spinOut } from './watch-spin.js';
import { play, loop } from './audio.js';

export function gunship(s,v){
  const group=v.group=buildHindHeli(),{rotor,tail}=group.userData;
  const {pos,side}=v;
  pos.set(68*side,32,-94);
  const drift=V3(-side*6,-1.1,15),destination=V3(),course=V3();
  const burnt=new Map();
  let spin,heading,bank,tilt,fallT=0,clearance=0,rotorRate=24;
  const aim=V3(0,2,-8),phase=v.rollSeed()*1.4;
  v.pitch=0;v.roll=0;v.yaw=yawOf(course.subVectors(aim,pos));
  G.scene.add(group);
  place(0);attachBody(v,'hind');
  v.snd=loop('heli',{pos,ref:31,vol:1.2,roll:.68,rev:.23});
  return {move,fall,disable,dispose};

  function place(dt){
    group.position.copy(pos);group.rotation.set(v.pitch,v.yaw,v.roll+(v.crashing?0:v.faults?.bank||0),'YXZ');
    rotor.rotation.y+=rotorRate*dt;tail.rotation.x+=rotorRate*dt*(v.faults?.rudder?.79:2.87);
    group.updateMatrixWorld(true);syncBody(v,dt===0);
    v.snd?.setPos(pos);
  }
  function move(dt){
    if(v.crashing){
      fallT+=dt;
      const state=spin.sample(fallT,pos);
      rotorRate=24*state.rate;
      v.yaw=heading+state.spin;
      v.roll=bank*(1-Math.min(1,fallT))-state.bank;
      v.pitch=tilt*(1-Math.min(1,fallT))+state.pitch;
      v.snd.setRate(Math.max(.44,rotorRate/24));
      place(dt);
      const lift=landingLift(v,ground5);
      if(lift>=0||fallT>=spin.seconds){
        pos.y+=lift;place(0);v.finish();
      }
      return;
    }
    // Even the last gunship keeps making passes until it is destroyed.
    const a=(v.t-4.7)*.315+phase;
    if(!v.active)return;
    {
      // Later passes cross the north opening so the gunship cannot stay
      // permanently behind the east or west hangar.
      const cross=clamp((v.t-30)/7,0,1);
      const x=side*((34+15*Math.sin(a))*(1-cross)+41*cross*Math.cos(a*.71));
      destination.set(x,21.6+3.6*Math.sin(a*.72),-41+17*Math.cos(a));
      if(v.t>v.activeAt)v.state='strafe';
      // Bank out of the firing line while the pilot recovers. Keep the
      // aircraft in play so a second shot can still finish it.
      if(v.faults?.breakTime>0){
        v.state='break';
        // Build collective before turning. A step change here makes the
        // second rocket miss based on a single frame of hit timing.
        const evade=clamp(((v.faults.rudder?4.6:3.4)-v.faults.breakTime-.31)/1.16,0,1);
        const shift=evade*evade*(3-2*evade)*Math.min(1,v.faults.breakTime);
        destination.x+=side*11*shift;destination.y+=6*shift;destination.z-=10*shift;
        v.lock=null;v.burst=0;
      }
    }
    destination.y=Math.max(destination.y,ground5(pos.x,pos.z)+15,clearance);
    clearance=Math.max(0,clearance-dt*2.25);
    course.subVectors(destination,pos).multiplyScalar(1.19).clampLength(0,16);
    drift.lerp(course,1-Math.exp(-dt*1.72));
    pos.addScaledVector(drift,dt);
    if(v.state==='break'&&v.faults.breakTime<(v.faults.rudder?4.1:2.9))aim.copy(destination);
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
    spin=spinOut(pos,drift,side,ground5);
    heading=v.yaw;bank=v.roll;tilt=v.pitch;v.lock=null;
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
      if(!burnt.has(mat))burnt.set(mat,scorched(mat,.24));
      mesh.material=burnt.get(mat);
    });
  }
  function dispose(){
    for(const mat of burnt.values())mat.dispose();
    burnt.clear();
  }
}
