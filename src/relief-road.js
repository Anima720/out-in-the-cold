// South gate logistics. The two passengers ARE the reinforcements, including
// the driver. They leave the parked machine behind and fight on foot.
import {G,THREE,V3,clamp,smooth} from './core.js';
import {loop,play} from './audio.js';
import {groundY} from './physics.js';
import {attachBody,syncBody,detachBody,rayBody,insideBody} from './mobile-collision.js';
import {Panels,releaseRig} from './motor-kit.js';
import {roadRig,rideRoad} from './motor-vehicles.js';
import {board,poseRoadPassenger,turnInSeat,throughGlass,holdCasualty} from './motor-riders.js';
import {bikeRig,mountBike,poseBiker} from './relief-bike.js';
import {invalidateYard} from './relief-cover.js';

const point=V3(),look=V3();
let markings;
function suvRig(){
  const rig=roadRig('suv');
  if(!markings){
    markings=new THREE.Group();
    const b=new Panels(),tape=0x45cbb7;
    for(const sign of [-1,1]){
      b.block(sign*.66,1.925,.82,.11,.016,2.52,tape,0,0,0,0,'light');
      b.block(sign*.849,.736,-2.479,.183,.043,.032,tape,0,0,0,0,'light');
      b.block(sign*.937,1.08,1.777,.036,.057,.433,tape,0,0,0,0,'light');
    }
    b.build(markings,'convoy tape');
  }
  rig.group.add(markings.clone());
  return rig;
}
// Reuse the mobile solver's moving-part records with the actual bike's
// tyre, frame and tank dimensions. No invisible volume around the riders.
function body(v){
  if(v.type==='suv'){
    const b=attachBody(v,'suv');
    // Rolled-down side windows expose the occupants to enemy sight tests.
    b.parts=b.parts.filter(p=>p.zone!=='glass');
  }else{
    const b=attachBody(v,'sled');
    const shapes=[
      ['frame',0,.515,.086,.213,.232,.61],['seat',0,.781,.361,.202,.11,.56],
      ['tank',0,.91,-.32,.217,.161,.31],['fork',0,.738,-.644,.16,.323,.117],
      ['wheel',0,.36,-.776,.087,.35,.33],['wheel',0,.36,.766,.087,.35,.33],
      ['pack',.287,.646,.793,.12,.201,.244],['pack',-.287,.646,.793,.12,.201,.244]
    ];
    b.kind='bike';b.parts.length=shapes.length;
    shapes.forEach(([zone,x,y,z,...size],i)=>{
      const part=b.parts[i];
      part.zone=zone;part.local.set(x,y,z);part.radii=size;
    });
  }
  syncBody(v,true);
}
function assignSeat(v,m,i){
  const bike=v.type==='bike',sx=i?1:-1,h=m.h;
  const ls=bike?V3(0,i?.992:.958,i?.635:.032):V3(sx*.42,.88,-.08);
  const ride={v,ls,sx,ord:i,ly:0,drv:!i,go:.37+.19*i,st:'ride'};
  const p={m,h,ride,original:h.onDeath};
  v.passengers.push(p);h.noCrowd=true;m.duty='riding';
  if(bike){
    mountBike(m,!i);
    h.onDeath=part=>{
      p.original?.(part);
      if(!i&&!v.arrived)v.braking=true;
      h.sit=h.grips=null;
    };
  }else board(v,p);
  h.hidden=v.t<0;
}
function outside(v,p){
  const {sx,ls}=p.ride,at=V3(),bike=v.type==='bike';
  // In an emergency the preferred shoulder can be against a boulder.
  // Swing across the bike or follow the first man out the other door.
  for(const side of [sx,-sx])for(const dz of [.41,.83,-.34,1.27,-.91])for(const off of [0,.52,.91]){
    at.set(side*((bike?1.06:1.91)+off),0,ls.z+dz).applyMatrix4(v.group.matrixWorld);
    const {x,z}=at,y=groundY(x,z);
    if(insideBody(x,z,.34,y+.24,y+1.65))continue;
    if(G.boxes.some(b=>b.enabled&&!b.inv&&b.min.y<y+1.7&&b.max.y>y+.26&&
      x>b.min.x-.39&&x<b.max.x+.39&&z>b.min.z-.39&&z<b.max.z+.39))continue;
    const near=h=>h.alive&&!h.hidden&&Math.hypot(h.pos.x-x,h.pos.z-z)<.8;
    if(near(G.player)||G.humans.some(near))continue;
    if(v.passengers.some(q=>q!==p&&q.to&&!q.landed&&q.h.alive&&Math.hypot(q.to.x-x,q.to.z-z)<.84))continue;
    p.side=side;
    return at.setY(y);
  }
  return null;
}
function passenger(s,v,p){
  const {m,h,ride:d}=p,bike=v.type==='bike',mat=v.group.matrixWorld;
  if(!h.alive||h.removed){if(!bike)holdCasualty(p,mat);return;}
  if(p.landed)return;
  h.hidden=v.t<0;
  const t=v.at-d.go;
  if(t<0){
    h.yaw=v.yaw;
    if(bike)poseBiker(v,p);
    else{
      h.sit.seat.copy(d.ls).applyMatrix4(mat);
      poseRoadPassenger(v,p,mat);
    }
    h.pos.copy(h.sit.seat);h.pos.y-=.9;
    h.vel.copy(v.vel);
    return;
  }
  m.duty='dismount';
  if(!p.from){
    d.st='turn';
    if(bike){
      poseBiker(v,p,smooth(t/.41));
      h.pos.copy(h.sit.seat);h.pos.y-=.9;
      if(t<.41)return;
    }else if(!turnInSeat(v,h,d,mat,t))return;
    p.to=outside(v,p);
    if(!p.to)return;
    p.from=h.pos.clone();p.from.y+=bike?.17:.25;p.step=v.at;
    h.onDeath=p.original;h.sit=h.grips=null;h.vel.setScalar(0);
    h.firstPose=true;h.crouch=h.crouchT=.94;
    if(v.cabDriver===h)v.cabDriver=null;
  }
  const u=clamp((v.at-p.step)/(bike?.47:.526),0,1);
  h.pos.lerpVectors(p.from,p.to,smooth(u));h.pos.y+=Math.sin(u*Math.PI)*(bike?.215:.098);
  h.yaw=v.yaw-p.side*Math.PI*.48;h.aim.set(-Math.sin(h.yaw),-.18,-Math.cos(h.yaw)).normalize();
  h.crouchT=.68-.44*u;h.noWeapon=u<.71;
  if(u<1)return;
  p.landed=true;h.noCrowd=false;h.grounded=true;
  m.duty='landing';m.landTime=.23;
  play('step_snow',{pos:h.pos,vol:.44,ref:5});
  if(!v.reported){
    v.reported=true;
    s.radio?.('landed',{type:v.type,speaker:m,pos:h.pos});
  }
}
function moveRig(v,dt){
  const {rig,pos,group}=v,bike=v.type==='bike';
  const z=pos.z,travel=v.start-z;
  const drift=bike?.14:.09;
  pos.x=v.lane+drift*Math.sin(travel*.11)*Math.min(1,(z-v.goal)*.2);
  pos.y=groundY(pos.x,z);
  const span=bike?.78:1.55,side=bike?.18:.88;
  v.yaw=-.011*Math.cos(travel*.11)*Math.min(1,v.v*.17);
  v.pitch=Math.atan2(groundY(pos.x,z-span)-groundY(pos.x,z+span),2*span);
  v.roll=Math.atan2(groundY(pos.x+side,z)-groundY(pos.x-side,z),2*side);
  const steering=-.033*Math.sin(travel*.116)*Math.min(1,v.v*.29);
  if(bike){
    rig.turn(travel,steering);
    v.roll+=steering*.81-.084*smooth((v.at-1.3)/.63);
  }else{
    v.skid.wheel=steering;rideRoad(v,dt,groundY);
    for(const door of v.doors.slice(0,v.passengers.length)){
      const t=v.at-.18*(door.sx>0);
      door.g.rotation.y=door.sx*1.15*smooth(t/.39)*(1-smooth((t-1.46)/.49));
    }
  }
  group.visible=v.t>=0;
  group.position.copy(pos);
  group.rotation.set(v.pitch,v.yaw,v.roll,'YXZ');
  group.updateMatrixWorld(true);syncBody(v);
}
function approach(s,v,dt){
  if(v.t<0)return;
  const bike=v.type==='bike',p=v.pos;
  if(!v.snd)v.snd=loop(bike?'sled':'train',{pos:p,vol:bike?.53:.58,ref:12,rate:1.18});
  if(v.arrived){v.at+=dt;return;}
  // A blocked lane or a fallen driver causes a short stop, never a forced
  // relocation of the player, the men on the road or an earlier machine.
  let stop=v.goal;
  const gap=bike?1.79:3.03;
  const avoid=o=>{
    if(!o.alive||o.hidden||o.sit||o.removed||Math.abs(o.pos.y-p.y)>2.6)return;
    if(Math.abs(o.pos.x-p.x)>(bike?.86:1.47)||o.pos.z>p.z)return;
    stop=Math.max(stop,o.pos.z+gap);
  };
  avoid(G.player);G.humans.forEach(avoid);
  for(const other of [...s.parked,...s.transports]){
    if(other===v||other.type!==v.type||other.pos.z>=p.z)continue;
    stop=Math.max(stop,other.pos.z+gap+(bike?1.36:2.69));
  }
  const remain=Math.max(0,p.z-stop);
  v.v=v.braking?Math.max(0,v.v-dt*15):Math.min(v.v+dt*5,Math.sqrt(2*7.4*remain),v.speed);
  const step=Math.min(v.v*dt,remain);
  p.z-=step;v.s+=step;v.vel.set(0,0,-v.v);
  if(v.v<.1||remain<=.025){
    v.vel.setScalar(0);v.v=0;
    if(stop>v.goal&&!v.braking&&(v.wait+=dt)<1.12)return;
    v.arrived=true;invalidateYard(s);
    play('soft',{pos:p,vol:.72,ref:9});
    return;
  }
  v.wait=0;
  v.snd?.setRate((bike?1.03:.87)+.035*v.v);
  v.snd?.setPos(p);
  if((v.trail-=dt)<=0){
    v.trail=.08;
    for(const side of bike?[0]:[-1,1]){
      point.set(p.x+side*.84,p.y+.18,p.z+(bike?.86:1.62));
      G.fx.smoke?.(point,{vx:side*1.6,vy:.81,vz:2.3,size:.57,life:.8,
        color:0xe2eef3,alpha:.31,grow:2.1});
    }
  }
}
export function driveIn(s,members,type){
  const bike=type==='bike',parked=s.parked??=[];
  // The gate at z=26 is only six metres wide. Keep the bikes to the
  // west, giving the SUV room to open both doors inside the fence.
  const lane=bike?-1.48:1.15,start=bike?96:94;
  const prev=[...parked,...s.transports].filter(v=>v.type===type);
  if(prev.length>=2)return false;
  const goal=bike?(prev.length?16.4:10.5):(prev.length?20.3:13.8);
  // A replacement may only use a bay reachable without passing through
  // the vehicle that was already there. Otherwise route the pair by air.
  if(prev.some(o=>o.arrived&&o.pos.z>goal-(bike?3.23:5.68)))return false;
  const rig=bike?bikeRig():suvRig(),group=rig.group;
  group.name='Watch '+type;G.scene.add(group);
  const passengers=[],speed=bike?17.8:15.74;
  const v={type,kind:type,rig,group,passengers,pax:passengers,doors:rig.doors||[],
    pos:V3(lane,0,start),vel:V3(),lane,goal,start,speed,v:speed,s:0,skid:{wheel:0},at:0,trail:0,
    t:Math.min(0,...prev.map(o=>o.t-1.46)),arrived:false,wait:0,defender:true,faction:'us',
    hp:bike?260:720,dead:false,removed:false,
    rayTest(o,d,max,occupant){return rayBody(v,o,d,max,bike?null:throughGlass,0,occupant);},
    hurt(dmg){
      if(v.dead||v.removed||!(dmg>0))return false;
      v.hp=Math.max(0,v.hp-dmg);
      if(v.hp>0)return false;
      v.dead=v.braking=true;
      G.fx.smoke?.(v.pos,{size:1.53,color:0x4f5053,life:2.58,vy:2.22,grow:1.65});
      return true;
    },
    dispose(){
      if(v.removed)return;
      v.removed=true;v.snd?.stop();v.snd=null;
      detachBody(v);group.removeFromParent();
      if(!bike)releaseRig(rig);
    }};
  members.forEach((m,i)=>assignSeat(v,m,i));
  moveRig(v,0);body(v);
  for(const p of passengers)passenger(s,v,p);
  s.transports.push(v);
  return true;
}
export function advanceRoad(s,v,dt){
  // Substep so low frame rates cannot tunnel past the braking point or
  // skip the driver's animated turn through the front door.
  while(dt>1e-6){
    const step=Math.min(.05,dt);dt-=step;v.t+=step;
    approach(s,v,step);
    moveRig(v,step);
    for(const p of v.passengers)passenger(s,v,p);
    if(v.at>2.23&&v.passengers.every(p=>p.landed||!p.h.alive)){
      v.snd?.stop();v.snd=null;v.passengers.length=0;v.cabDriver=null;
      v.age=0;s.parked.push(v);invalidateYard(s);
      return true;
    }
  }
  return false;
}
export function ageParking(s,dt){
  const list=s.parked;
  if(!list?.length)return;
  for(let i=list.length-1;i>=0;i--){
    const v=list[i];v.age+=dt;
    if(v.age<34||G.player.pos.distanceToSquared(v.pos)<100)continue;
    const camera=G.camera;
    if(camera){
      camera.getWorldDirection(look);
      if(look.dot(point.subVectors(v.pos,camera.position).normalize())>-.18)continue;
    }
    v.dispose();list.splice(i,1);invalidateYard(s);
  }
}
