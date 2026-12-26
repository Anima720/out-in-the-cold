// The truck is the origin. +Z is a vehicle losing ground to the convoy.
import {G,V3,clamp,damp,smooth,yawOf} from './core.js';
import {Human,J} from './humans.js';
import {roadRig,rideRoad} from './motor-vehicles.js';
import {Panels,darken,releaseRig} from './motor-kit.js';
import {board,poseRoadPassenger,holdCasualty} from './motor-riders.js';
import {attachBody,syncBody,detachBody,rayBody} from './mobile-collision.js';
import {loop,play} from './audio.js';
import {ingress,pace} from './ice-pursuit.js';
import {COURSE} from './ice-course.js';

const ice=()=>0;
const gunSeat=side=>V3(side*.39,1.35,1.52);
const tower=COURSE.find(h=>h.type==='pylon').at;

// Convert both SUV LODs to an open patrol car. Only the local copies lose
// their roof and rear glazing. Never edit the bank or dispose its buffers.
function patrolKit(group,side){
  const owned=[];
  group.traverse(o=>{
    if(!o.isMesh||o.isInstancedMesh)return;
    const body=o.name.startsWith('body '),door=o.name.startsWith('door ');
    if(!body&&!door)return;
    if(door&&o.name.endsWith(' glass')){o.visible=false;return;}
    const g=o.geometry,p=g.attributes.position,idx=g.index.array,keep=[];
    for(let i=0;i<idx.length;i+=3){
      const a=idx[i],b=idx[i+1],c=idx[i+2];
      const top=Math.max(p.getY(a),p.getY(b),p.getY(c));
      const back=Math.min(p.getZ(a),p.getZ(b),p.getZ(c));
      // Retain the raked windscreen, door mirrors and spare wheel.
      if(door?top>1.52:back>-.64&&top>1.68)continue;
      keep.push(a,b,c);
    }
    if(keep.length===idx.length)return;
    const local=g.clone();
    local.setIndex(keep);o.geometry=local;owned.push(local);
  });
  const b=new Panels(),steel=0x394249,grip=0x25292a,seat=gunSeat(side);
  // Reverse rumble seat, braced footwell, side rails and a striped grab bar.
  b.block(seat.x,1.207,seat.z,.613,.152,.477,grip,0,0,0,.02);
  b.block(seat.x,1.427,1.264,.583,.459,.092,grip,-.08,0,0,.018);
  for(const s of [-1,1]){
    const x=.904*s;
    b.link([x,1.195,.395],[x,1.899,.395],.043,steel,10);
    b.link([x,1.899,.395],[x,1.151,2.116],.042,steel,10);
    b.link([x,1.18,1.159],[x,1.18,2.134],.034,steel);
    b.block(.818*s,.704,2.235,.203,.071,.051,0xf3aa43,0,0,0,0,'light');
    b.block(seat.x+s*.176,1.159,1.907,.175,.041,.303,steel);
  }
  b.link([-.904,1.899,.395],[.904,1.899,.395],.044,steel,10);
  for(let i=-3;i<=3;i++)
    b.link([i*.211-.067,1.899,.395],[i*.211+.067,1.899,.395],.045,0xc4953c);
  b.build(group,'patrol');
  group.traverse(o=>{if(o.isMesh&&o.name.startsWith('patrol '))owned.push(o.geometry);});
  return owned;
}

function crew(v,driver){
  const h=new Human('ru',{hp:driver?70:75});
  const ride={v,drv:driver,st:'ride',ord:driver?0:3,ly:driver?0:Math.PI,
    ls:driver?V3(-.42,.88,-.08):gunSeat(v.side)};
  const r={h,ride};
  v.pax.push(r);board(v,r);
  // A mounted player can't pick up a fallen weapon. Keep the same rifle
  // through the crash instead of assembling a randomized pickup on impact.
  h.noCrowd=true;h.looted=true;
  if(!driver){h.noWeapon=false;h.grips=null;h.aimTarget=1;}
  return h;
}

function syncCrew(v,x){
  const m=v.group.matrixWorld;
  for(const r of v.pax){
    const {h,ride}=r;
    if(!h.alive){holdCasualty(r,m);continue;}
    const seat=h.sit.seat.copy(ride.ls).applyMatrix4(m);
    h.pos.copy(seat);h.pos.y-=.9;
    h.vel.copy(v.vel);h.yaw=v.yaw+ride.ly;
    poseRoadPassenger(v,r,m);
    if(!ride.drv){
      h.aim.set(x-seat.x,1.76-seat.y-.42,-3.3-seat.z).normalize();
      if(v.retreat){h.aim.set(0,-.23,1).transformDirection(m);h.aimTarget=0;}
      h.yaw=yawOf(h.aim);
    }
  }
}

export function spawnInterceptor(side,onBreak,event,reserve){
  side=side<0?-1:1;
  event??={at:G.s,side,entry:'front',kind:'suv'};
  const rig=reserve??roadRig('suv'),group=rig.group,owned=patrolKit(group,side);
  const pos=V3(side*10,0,ingress(event)),vel=V3();
  const v={kind:'suv',isSled:true,rid:'ice'+side,side,event,rig,group,doors:rig.doors,pax:[],
    pos,vel,yaw:0,pitch:0,roll:0,s:0,v:10,skid:{wheel:0},hp:550,armor:.35,
    dead:false,removed:false,update,remove:dispose,dispose,hurt,
    get finished(){return this.removed;},
    rayTest(o,d,max){return rayBody(this,o,d,max);}
  };
  pace(v,event.at,0);
  const engine=loop('train',{pos,vol:.49,ref:12,rate:1.24});
  const towerRun=side===1&&event.at<tower&&event.at>tower-240;
  const chip=G.diffKey==='recruit'?.75:G.diffKey==='hardcore'?2:1.5;
  let age=0,crashT=0,spin=0,previous=G.s,volley=0,nextShot=3.48,fxT=0,loss=0;
  const aim=V3(),dir=V3(),muzzle=V3(),point=V3(),inFlight=[];
  group.name='Ice patrol';G.scene.add(group);
  v.driver=crew(v,true);v.gunner=crew(v,false);
  const driverDown=v.driver.onDeath;
  v.driver.onDeath=part=>{driverDown(part);wreck();};
  place(0,0);
  const body=attachBody(v,'suv');
  body.parts=body.parts.filter(p=>p.zone!=='roof');
  // With the roof down and all side panes removed, only the windshield
  // can stop a round. The crew are real human ray targets in the open cab.
  const pane=body.parts.find(p=>p.zone==='glass');
  pane.local.z=-.86;pane.radii[2]=.08;
  syncBody(v,true);
  G.sleds.push(v);

  function place(dt,x){
    pos.y=0;rideRoad(v,dt,ice);
    group.position.copy(pos);
    group.rotation.set(v.pitch,v.yaw,v.roll+rig.tilt,'YXZ');
    group.updateMatrixWorld(true);syncBody(v);syncCrew(v,x);
  }
  function hurt(dmg,dir,part,joint,opts){
    if(v.dead||v.removed)return false;
    v.hp-=dmg;
    if(v.hp>0&&!(opts?.zone==='wheel'&&dmg>=90))return false;
    wreck();return true;
  }
  function wreck(towerHit=false){
    if(v.dead||v.crashing||v.removed)return;
    v.crashing=true;v.hp=0;engine.stop();
    // Seated casualties keep the moving car's transform while it spins.
    for(const {h} of v.pax)if(h.alive)h.die(dir.set(side,.4,.7).normalize(),J.P,6);
    v.dead=true;spin=side*(towerHit?4.45:3.36);v.towerHit=towerHit;
    darken(rig);
    // Material.clone copies the indoor flag but not its shader callbacks.
    // Keep the compiled body and wheel programs when the paint chars.
    for(const [paint,burnt] of rig.burnt){
      burnt.onBeforeCompile=paint.onBeforeCompile;
      burnt.customProgramCacheKey=paint.customProgramCacheKey;
    }
    point.set(0,.98,-.77).applyMatrix4(group.matrixWorld);
    if(towerHit){
      v.v*=.18;
      point.set(pos.x,.93,pos.z-2.18);
      play('crash_big',{pos:point,vol:1.12,ref:29,rev:.5});
      G.fx.debrisBurst(point,15,{speed:11,size:.34,dir:V3(-.42,.72,.52),wind:1,mat:'metal'});
      G.fx.debrisBurst(point,12,{speed:7,size:.51,color:0xbcdcec,life:1.7,wind:1});
      G.player?.addShake(.37);
    }
    G.fx.explosion(point,towerHit?1.93:1.5,{wind:.9});
    play('explosion',{pos:point,vol:1,ref:16,rev:.35});
    play('crash',{pos,vol:.88,ref:10});
  }

  function shoot(dt,x){
    for(let i=inFlight.length-1;i>=0;i--){
      const round=inFlight[i];
      round.time-=dt;
      if(round.time>0)continue;
      inFlight.splice(i,1);
      if(round.hit&&Math.abs(round.at.x-x)<1.32&&loss<6){
        G.fx.impact(round.at,round.normal,'metal');
        play('clang',{pos:round.at,vol:.42,ref:5});
        loss++;onBreak?.(chip);
        if(v.removed)return;
      }else if(!round.hit)G.fx.impact(round.at,dir.set(0,1,0),'ice');
    }
    const g=v.gunner;
    if(!g.alive||g.firstPose||v.retreat||age<nextShot||pos.z< -36||pos.z> -3)return;
    const n=volley++%4,hit=n===1||n===2;
    nextShot=age+(n===3?1.35:.133);
    muzzle.copy(g.j[J.W1]).addScaledVector(vel,dt);
    aim.set(x+side*[2.2,.56,-.27,-2.7][n],hit?1.64+.17*n:.025,hit?-3.8:-.7);
    dir.subVectors(aim,muzzle);
    inFlight.push({at:aim.clone(),hit,time:dir.length()/210,normal:dir.clone().normalize().negate()});
    G.fx.tracer(muzzle,aim,{start:.1,width:.052,speed:210,len:4.6});
    G.fx.muzzle(muzzle,dir.normalize(),1.17,.49);
    G.fx.flash(muzzle,0xffad59,10,7,.064);
    play('ak_far',{pos:muzzle,vol:.94,ref:14,rev:.42});
    g.recoil=1;
  }

  function update(dt,distance,x=0){
    // G.sleds also receives the generic updateVehicles(dt). The road owns
    // this clock and is the only caller with a convoy distance.
    if(v.removed||!Number.isFinite(distance)||!(dt>0))return;
    age+=dt;
    const speed=clamp((distance-previous)/dt||G.v||24,9,29);
    previous=distance;
    if(!v.dead){
      pace(v,distance,dt);
      v.v=Math.hypot(vel.x,speed-vel.z);
      const clearance=tower-distance+pos.z;
      const braking=towerRun?smooth((20-clearance)/16):0;
      if(braking&&!v.skidding){
        v.skidding=true;play('screech',{pos,vol:.84,ref:24,rate:1.08});
      }
      const heading=Math.atan2(-vel.x,Math.max(6,speed-vel.z))+.52*braking;
      v.skid.wheel=clamp((heading-v.yaw)*1.65,-.33,.33);
      v.yaw=damp(v.yaw,heading,5.7,dt);
      v.pitch=.005*Math.sin(v.s*.66)-.087*braking;
      v.roll=.017*Math.sin(age*3.18)+v.skid.wheel*.046;
      engine.setRate(.83+v.v*.024);engine.setPos(pos);
      if(towerRun&&clearance<3.91){pos.z=distance-tower+3.91;wreck(true);}
    }else{
      crashT+=dt;
      spin*=Math.exp(-.88*dt);
      v.yaw+=spin*dt;v.skid.wheel=side*.32;
      v.pitch=(v.towerHit?-.255:.088)*Math.sin(10*crashT)*Math.exp(-2*crashT);
      v.roll=side*(v.towerHit?.35:.123)*Math.sin(8*crashT)*Math.exp(-1.7*crashT);
      v.v*=Math.exp(-1.77*dt);
      const x=damp(pos.x,side*(event.outer?11.74:8.84),3.2,dt);
      let z=pos.z+dt*(speed-v.v*Math.cos(v.yaw));
      if(towerRun)z=Math.max(z,distance-tower+3.91);
      vel.set((x-pos.x)/dt,0,(z-pos.z)/dt);pos.set(x,0,z);
    }
    v.s+=v.v*dt;
    place(dt,x);shoot(dt,x);
    if(v.removed)return;
    if((fxT-=dt)<=0){
      fxT=.074;
      for(const sx of [-1,1]){
        point.set(.882*sx,.083,1.84).applyMatrix4(group.matrixWorld);
        G.fx.smoke(point,{color:0xd3e5ef,size:.28,grow:3.9,life:.47,alpha:.29,
          vx:1.2*sx,vy:.73,vz:2.1,wind:.72});
      }
      if(v.dead||v.hp<=220){
        point.set(0,1.22,-1.6).applyMatrix4(group.matrixWorld);
        G.fx.smoke(point,{color:0x262c32,size:v.dead?1.3:.57,life:1.3,alpha:.52,vy:1.8,wind:.8});
      }
    }
    if((v.dead||v.retreat)&&pos.z>48||crashT>8||age>19)dispose();
  }
  function dispose(){
    if(v.removed)return;
    v.removed=true;
    if(!v.dead)engine.stop();
    inFlight.length=0;
    for(const {h} of v.pax){
      h.onDeath=null;
      if(!h.removed)h.remove();
    }
    detachBody(v);group.removeFromParent();
    releaseRig(rig);for(const g of owned)g.dispose();
    const i=G.sleds.indexOf(v);
    if(i>=0)G.sleds.splice(i,1);
  }
  return v;
}
