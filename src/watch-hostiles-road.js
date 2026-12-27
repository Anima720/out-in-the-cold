// Outer roads only. The centre of the north gate is reserved for the
// defending team. The armoured carrier fires from outside the fence.
import { G, THREE as T, V3, clamp, damp, angDiff, smooth, yawOf } from './core.js';
import { Human } from './humans.js';
import { ground5 } from './station.js';
import { attachBody, syncBody, travelBlocked, bumpPlayer } from './mobile-collision.js';
import { roadRig, rideRoad } from './motor-vehicles.js';
import { carrier, carrierHit, runCarrier } from './carrier.js';
import { seated } from './motor-kit.js';
import { coast } from './runaway.js';
import { loop, play } from './audio.js';
import { carryTeam } from './watch-hostiles-team.js';

const lanes={
  west:[[-85,-13.1],[-60,-12.6],[-38,-12.5],[-28,-12.5],[-22.9,-12.5]],
  east:[[85,-3.88],[62,-5],[40,-4.6],[30,-4.5],[23.1,-4.5]],
  northwest:[[-16.3,-90],[-16,-83],[-16.7,-76],[-19.5,-62],[-21,-44],[-20.5,-37],[-20.5,-30],[-20.5,-24.1]],
  northeast:[[85,-26.92],[70,-26.4],[42,-27.2],[30,-27.5],[23.5,-27.5]],
};
function approach(v,unit,fleet){
  const north=unit.lane==='north';
  const choices=north?['northwest','northeast','west','east']:
    v.side<0?['west','northwest','east','northeast']:['east','northeast','west','northwest'];
  const free=name=>!fleet.some(other=>other.lane===name&&!other.removed);
  const lane=v.lane=choices.find(free)||choices[0];
  v.side=lane.endsWith('west')?-1:1;
  v.rid=lane+(v.side<0?'W':'E');
  const points=lanes[lane].map(([x,z])=>V3(x,0,z));
  if(v.kind==='btr'){
    while(Math.abs(lane==='northwest'?points.at(-1).z:points.at(-1).x)<39)points.pop();
    if(lane==='northwest'){
      // The heavy chassis needs another half metre past the rock on
      // its left. Keep the bow above the concrete barrier at z=-36.
      points.at(-1).x=-21.65;
      points.push(V3(-21.63,0,-41.35));
    }
    else points.push(V3(v.side*37.8,0,points.at(-1).z));
  }
  return new T.CatmullRomCurve3(points);
}

const ahead=V3(),behind=V3(),plume=V3();
function suspension(v,dt){
  const truck=v.kind==='truck',sn=Math.sin(v.yaw),cs=Math.cos(v.yaw);
  const {x,z}=v.pos,w=truck?1.09:.84,d=truck?2.62:1.52;
  const front=ground5(x-sn*d,z-cs*d),back=ground5(x+sn*d,z+cs*d);
  const left=ground5(x-cs*w,z+sn*w),right=ground5(x+cs*w,z-sn*w);
  v.pos.y=(front+back+left+right)*.25;
  const pitch=Math.atan2(front-back,2*d),roll=Math.atan2(right-left,2*w);
  v.pitch=dt?damp(v.pitch,pitch,10,dt):pitch;
  v.roll=dt?damp(v.roll,roll,10,dt):roll;
  rideRoad(v,dt,ground5);
}
function drive(v,dt){
  const k=v.curve.getUtoTmapping(v.s/v.L);
  v.curve.getPoint(k,v.pos);
  v.curve.getPoint(Math.min(1,k+.0005),ahead);
  v.curve.getPoint(Math.max(0,k-.0005),behind);
  v.tan.subVectors(ahead,behind).normalize();
  const yaw=yawOf(v.tan);
  if(v.kind==='btr'){
    const turn=dt?angDiff(v.yaw,yaw)/dt:0;
    v.yaw=yaw;v.pos.y=ground5(v.pos.x,v.pos.z);
    runCarrier(v,dt,ground5,turn,G.t);
    syncBody(v,dt===0);
  }else{
    v.yaw=yaw;v.ground(dt);v.place(dt===0);
  }
}

export function roadColumn(s,v,unit,fleet){
  const armor=v.kind==='btr',truck=v.kind==='truck';
  const rig=v.rig=armor?carrier():roadRig(v.kind),group=v.group=rig.group;
  const rate=armor?.64:truck?.79:1.17;
  const max=armor?8.3:truck?10.68:12.7;
  const curve=approach(v,unit,fleet);
  Object.assign(v,{curve,L:curve.getLength(),v:max*.93,vmax:max,tan:V3(),s:0,
    doors:rig.doors,gate:rig.gate,pitch:0,roll:0,yaw:0,at:0,
    k:{snd:['train',.45,rate]},ground:dt=>suspension(v,dt),place,arrive});
  let team,blocked=0,paused=0,reverse=false,backstop=0,powder=0,alone=0,unseen=0;
  if(armor){
    const h=v.cabDriver=new Human('ru',{invuln:true});
    h.sit=seated(true);h.noWeapon=h.noCrowd=true;h.rayTest=()=>null;
  }
  G.scene.add(group);
  drive(v,0);
  attachBody(v,v.kind,armor?carrierHit:null);
  v.snd=loop('train',{pos:v.pos,vol:armor?.59:.43,rate,ref:11});
  if(!armor){
    team=carryTeam(s,v,unit);
    team.pose();
  }
  return {move,dispose,disable};

  function place(reset=false){
    group.position.copy(v.pos);
    group.rotation.set(v.pitch,v.yaw,v.roll+rig.tilt,'YXZ');
    group.updateMatrixWorld(true);
    syncBody(v,reset);team?.pose();
  }
  function arrive(){
    v.v=0;v.arrived=true;v.state='unload';v.at=0;
    v.snd.setVol(.19);v.snd.setRate(rate*.53);
    if(truck)play('bolt',{pos:v.pos,ref:7,vol:.71});
    place(true);
  }
  function move(dt){
    if(v.arrived){
      v.at+=dt;
      team.unload(dt);
      if(v.at>3&&!v.idleOff){v.snd.stop();v.idleOff=true;}
      if(v.at>12)v.dispose();
      return;
    }
    if(v.braking){v.state='skid';coast(v,dt);return;}
    if(armor){
      const last=s.sent>=s.plan.units.length&&s.live.size<=1;
      alone=last?alone+dt:0;
      unseen=v.lock?0:unseen+dt;
      // Four RPG hits require three 2.8 s reloads plus aim and flight time.
      if(v.active&&(v.t>34||alone>16||unseen>16)){
        v.retire('retreat');v.state='withdraw';reverse=true;paused=blocked=0;
      }
      if(!v.active&&(v.s<.1||blocked>1.25||v.t>45))return v.dispose();
      if(paused>0){paused-=dt;return;}
    }
    const stop=reverse&&v.active?backstop:reverse?0:v.L;
    const brake=truck||armor?3.28:4.94;
    const remaining=Math.abs(stop-v.s);
    const speed=armor&&v.active&&v.state!=='approach'?3.36:max;
    const wanted=Math.min(speed,Math.sqrt(2*brake*remaining)+.26)*(reverse?-1:1);
    v.v=damp(v.v,wanted,4.9,dt);
    const prev=v.s;
    v.s=clamp(prev+v.v*dt,reverse?stop:0,reverse?v.L:stop);
    drive(v,dt);
    if(travelBlocked(v)){
      v.s=prev;v.v=0;drive(v,0);blocked+=dt;
      if(blocked>.55){
        if(!armor)arrive();
        else if(v.active){
          reverse=!reverse;backstop=Math.max(0,v.s-13);
          v.state='guard';paused=1.63;blocked=0;
        }
      }
      return;
    }
    blocked=0;
    if(!G.sortie)bumpPlayer(v,Math.abs(v.v)>3?Math.abs(v.v):0,armor?34:26);
    v.snd.setPos(v.pos);v.snd.setRate(rate*(.64+.5*Math.abs(v.v)/max));
    if(Math.abs(v.v)>3&&(powder-=dt)<0&&v.pos.distanceToSquared(G.camera.position)<110*110){
      powder=.089;
      for(const side of [-1,1]){
        plume.set(side*rig.layout.tread,.14,rig.layout.axles.at(-1)+.31).applyMatrix4(group.matrixWorld);
        G.fx.smoke(plume,{color:0xcddeed,size:.29,grow:2.32,life:.54,alpha:.26,vy:.72,wind:.39});
      }
    }
    if(Math.abs(stop-v.s)<.015){
      if(!armor)return arrive();
      v.v=0;
      if(!v.active)return v.dispose();
      v.state='guard';reverse=!reverse;paused=2.4;
      backstop=Math.max(0,v.s-13);
      v.snd.setRate(.46);
    }
  }
  function removeDriver(){
    if(v.cabDriver&&!v.cabDriver.removed)v.cabDriver.remove();
    v.cabDriver=null;
  }
  function disable(){
    if(!armor)return team.destroy();
    removeDriver();
    rig.turret.rotation.z=.35;rig.turret.position.y+=.17;
    rig.barrel.rotation.x=-.43;rig.door.rotation.y=-1.12;
    group.rotation.z-=.057;group.position.y-=.093;group.updateMatrixWorld(true);
  }
  function dispose(){
    if(armor)removeDriver();
    else team.dispose();
  }
}
