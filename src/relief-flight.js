// One transport can carry three pairs. Further calls join while the cabin
// is beyond the fog, or approach behind it with a separate landing slot.
import {G,THREE,V3,clamp,smooth,yawOf} from './core.js';
import {buildTransportHeli} from './rotorcraft.js';
import {seated} from './motor-kit.js';
import {loop,play} from './audio.js';
import {groundY} from './physics.js';
import {transportLights} from './relief-lights.js';
import {driveIn,advanceRoad,ageParking} from './relief-road.js';

const HOVER=3.9,PAIR=2.31,SLIDE=1.62,CLIMB=.9,EXIT=3.92;
const anchors=[V3(1.61,.95,-2.09),V3(0,-1.03,3.95)];
const down=V3(0,-1,0),dir=V3(),at=V3(),tip=V3(),seat=V3();
const occupied=(a,p)=>Math.hypot(a.x-p.x,a.z-p.z)<1.25;
function landing(anchor){
  // Keep both the touch-down and the first step clear of sandbags, the
  // player, other ropes and men who have not yet cleared the ground.
  const result=V3();
  for(const [dx,dz] of [[0,0],[1.5,0],[-1.5,0],[0,1.55],[0,-1.55],[1.7,1.4],[-1.7,-1.4]]){
    result.set(anchor.x+dx,0,anchor.z+dz);
    const {x,z}=result;
    if(G.boxes.some(b=>b.enabled&&!b.inv&&b.min.y<1.85&&b.max.y>.32&&x>b.min.x-.48&&x<b.max.x+.48&&z>b.min.z-.48&&z<b.max.z+.48))continue;
    if(occupied(result,G.player.pos)||G.humans.some(h=>h.alive&&!h.hidden&&h.pos.y<2&&occupied(result,h.pos)))continue;
    return result.setY(groundY(x,z));
  }
  return result.copy(anchor).setY(groundY(anchor.x,anchor.z));
}

function transport(wait,parent=G.scene){
  const group=buildTransportHeli(),door=group.getObjectByName('sliding door');
  group.name='Watch transport';parent.add(group);
  const cable=new THREE.CylinderGeometry(.027,.027,1,7).translate(0,-.5,0);
  const ropeMat=new THREE.MeshStandardMaterial({color:0x27251c,roughness:.92});
  const ropes=anchors.map(()=>{
    const mesh=new THREE.Mesh(cable,ropeMat);
    parent.add(mesh);
    return {mesh,top:V3(),end:null};
  });
  const lights=transportLights(group,parent);
  const f={type:'heli',group,door,ropes,lights,passengers:[],t:-wait,leave:HOVER+2,wash:0};
  f.dispose=()=>{
    f.snd?.stop();f.snd=null;
    group.removeFromParent();
    for(const r of ropes)r.mesh.removeFromParent();
    // The airframe's materials and geometry are shared with the campaign.
    cable.dispose();ropeMat.dispose();lights.dispose();
  };
  return f;
}

// Prepare geometry off the map. No crew, rotor sounds, physics or shadows
// enter the live scene before a real order. The first call takes ownership.
export function standbyLift(){
  const parent=new THREE.Group();
  let unit=transport(0,parent);
  return {
    traverse(fn){parent.traverse(fn);},
    dispatch(wait){
      if(!unit)return;
      const flight=unit;unit=null;
      flight.t=-wait;
      G.scene.add(...parent.children.slice());
      return flight;
    },
    dispose(){unit?.dispose();unit=null;}
  };
}

function pose(f,dt){
  const {group:g,t}=f;
  const inbound=clamp(1-t/HOVER,0,1),out=clamp((t-f.leave-CLIMB)/EXIT,0,1);
  const x=out*out-inbound*inbound,flare=Math.sin(Math.PI*inbound);
  // The radar sweeps through the departure line. Lift first, cross above
  // the antenna and below the orbiting gunship, then climb beyond the yard.
  const lift=30*inbound*inbound+10.3*smooth((t-f.leave+.05)/1.65)+19.7*smooth((out-.72)/.28);
  g.visible=t>=0;
  g.position.set(162*x,11.4+lift+.124*Math.sin(t*2),-11.8-18*x+.095*Math.cos(t*1.6));
  g.rotation.set(.16*flare-.14*(out+inbound),-Math.PI/2+.12*Math.abs(x),.058*flare-.13*out,'YXZ');
  g.userData.rotor.rotation.y=t*22.1;g.userData.tail.rotation.x=t*59.8;
  f.door.position.z=1.54*smooth((t-2.24)/1.04)*(1-smooth((t-f.leave+.32)/1.17));
  g.updateMatrixWorld(true);
  f.lights.update(t,f.leave);
  if(g.visible&&!f.snd)f.snd=loop('heli',{pos:g.position,vol:.89,ref:23,roll:.72,rev:.22});
  f.snd?.setPos(g.position);
  if(Math.abs(x)<.16&&lift<5&&(f.wash-=dt)<=0){
    // Opposing arcs fling light sheets of powder out from the rotor disk.
    // Keep the central area and the two men on the ropes readable.
    f.wash=.076;
    for(const side of [-1,1]){
      const a=t*21.7,dx=side*Math.cos(a),dz=side*Math.sin(a);
      G.fx.smoke?.(at.set(g.position.x+3.42*dx,.24,g.position.z+3.42*dz),
        {vx:dx*9,vz:dz*9,vy:.78,life:.91,size:1.32,grow:3.86,color:0xd1e5f3,alpha:.33,wind:.32});
    }
  }
  const length=smooth((t-3.32)/.56)*(1-smooth((t-f.leave+.24)/.71));
  for(const [i,r] of f.ropes.entries()){
    r.top.copy(anchors[i]).applyMatrix4(g.matrixWorld);
    r.mesh.visible=length>0&&f.passengers.length>i;
    if(!r.mesh.visible)continue;
    if(!r.end)r.end=landing(r.top);
    r.mesh.position.copy(r.top);
    dir.subVectors(r.end,r.top);
    r.mesh.scale.y=(dir.length()+.08)*length;
    r.mesh.quaternion.setFromUnitVectors(down,dir.normalize());
  }
}

function passenger(f,p){
  const {m,i}=p,h=m.h;
  if(!h.alive||h.removed||p.landed)return;
  h.hidden=f.t<0;
  const k=i%2,sg=k?-1:1,row=i>>1;
  const elapsed=f.t-(HOVER+row*PAIR+k*.2);
  const matrix=f.group.matrixWorld,r=f.ropes[k];
  if(elapsed<-.59){
    const a=h.sit;
    const z=-.83+row*.999;
    seat.set(sg*.677,-.55,z);
    a.seat.copy(seat).applyMatrix4(matrix);
    a.forward.set(-sg,0,0).transformDirection(matrix);
    a.up.set(0,1,0).transformDirection(matrix);
    a.footL.set(sg*.242,-.96,z+.18*sg).applyMatrix4(matrix);
    a.footR.set(sg*.242,-.96,z-.18*sg).applyMatrix4(matrix);
    a.barL.set(sg*.44,-.39,z+.142*sg).applyMatrix4(matrix);
    a.barR.set(sg*.44,-.39,z-.142*sg).applyMatrix4(matrix);
    h.aim.copy(a.forward);h.yaw=yawOf(h.aim);
    h.pos.copy(a.seat);h.pos.y-=.9;
    return;
  }
  if(h.sit){
    h.sit=null;h.grips={L:V3(),R:V3()};
    r.end=landing(k?at.set(-3.95,0,-11.8):at.set(2.09,0,-10.19));
  }
  if(!r.end)r.end=landing(r.top);
  const u=smooth(elapsed/SLIDE);
  tip.lerpVectors(r.top,r.end,u);
  // The head clears the door sill first. Both hands then follow the
  // actual cable, including when the pilot shifts the landing point.
  at.copy(tip);at.y-=1.86*(1-u);
  if(k)at.x-=.245;else at.z+=.245;
  if(elapsed<0){
    seat.set(sg*.677,-1.07,-.83+row*.999).applyMatrix4(matrix);
    at.lerpVectors(seat,at,smooth((elapsed+.59)/.59));
  }else m.duty='rope';
  h.pos.copy(at);h.aim.set(k?1:0,-.09,k?0:-1).normalize();h.yaw=yawOf(h.aim);
  h.crouchT=.3;h.aimTarget=0;
  for(const side of [-1,1]){
    const y=h.pos.y+(side>0?1.65:1.25)+.068*Math.sin(elapsed*14+side);
    const grip=side>0?h.grips.R:h.grips.L;
    grip.lerpVectors(r.end,r.top,clamp((y-r.end.y)/(r.top.y-r.end.y),0,1));
  }
  if(elapsed<SLIDE)return;
  p.landed=true;
  h.pos.y=groundY(h.pos.x,h.pos.z);
  h.grips=null;h.noCrowd=false;h.grounded=true;h.crouchT=1;
  m.duty='landing';m.landTime=.33;
  play('thud',{pos:h.pos,vol:.4,ref:6});
}

export function embark(s,members,type){
  if(type!=='heli'&&driveIn(s,members,type))return type;
  let f=s.transports.findLast(o=>o.type==='heli');
  if(!f||f.t>1.1||f.passengers.length+members.length>6){
    const wait=f?Math.max(0,f.leave-f.t-.36):0;
    f=s.flightRig?.lift?.dispatch(wait)??transport(wait);
    s.transports.push(f);pose(f,0);
  }
  for(const m of members){
    const h=m.h;
    m.duty='aboard';h.noCrowd=true;h.noWeapon=true;
    h.sit=seated(false);h.grips={L:h.sit.barL,R:h.sit.barR};
    const p={m,i:f.passengers.length};
    f.passengers.push(p);passenger(f,p);
    f.leave=HOVER+(p.i>>1)*PAIR+.2+SLIDE+.32;
  }
  return 'heli';
}
export function updateTransports(s,dt){
  ageParking(s,dt);
  for(let i=s.transports.length-1;i>=0;i--){
    const f=s.transports[i];
    if(f.type!=='heli'){
      if(advanceRoad(s,f,dt))s.transports.splice(i,1);
      continue;
    }
    f.t+=dt;
    const exited=f.t>f.leave+CLIMB+EXIT;
    if(!exited)pose(f,dt);
    // A long frame can cross both the drop and the despawn threshold.
    // Commit each live passenger's landing before retiring the airframe.
    for(const p of f.passengers)passenger(f,p);
    if(!f.reported){
      const m=f.passengers.find(p=>p.landed&&p.m.h.alive)?.m;
      if(m){
        f.reported=true;
        s.radio?.('landed',{type:f.type,speaker:m,pos:m.h.pos});
      }
    }
    if(exited){f.dispose();s.transports.splice(i,1);}
  }
}
