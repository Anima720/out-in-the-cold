// Slow fire control, live line-of-sight on every shot. The radar station
// walls, mobile hulls and built defences block both acquisition and fire.
import { G, THREE as T, V3, clamp, angDiff, damp, yawOf } from './core.js';
import { screened } from './field-screen.js';
import { J } from './humans.js';
import { rayBoxes, rayGround, rayShields } from './physics.js';
import { shootAtPlayer } from './combat.js';
import { play } from './audio.js';

const pivot=V3(),muzzle=V3(),toward=V3(),target=V3(),end=V3(),normal=V3();
const inverse=new T.Matrix4();
function exposed(v,origin,point,object){
  toward.subVectors(point,origin);
  const range=toward.length();
  if(range<1||range>137||screened(origin,point))return false;
  toward.divideScalar(range);
  if(!v.air&&(toward.y>.674||toward.y<-.37))return false;
  const hit=rayBoxes(origin,toward,range-.09,true,false,v);
  if(hit&&(!object.box||hit.box!==object.box))return false;
  return !rayGround(origin,toward,range-.42);
}
function valid(object,type){
  if(!object||object.removed||object.hidden||object.alive===false||object.dead||object.hp<=0)return false;
  if(type==='player')return !G.sortie&&!object.scriptMove;
  if(type==='soldier')return !object.sit&&!object.firstPose;
  return true;
}
function locate(type,o,p){
  if(type==='player')p.copy(o.chest);
  else if(type==='soldier'){p.copy(o.j[J.Ne]);p.y-=.134;}
  else if(o.box?.min&&o.box.max)p.lerpVectors(o.box.min,o.box.max,.5);
  else p.copy(o.pos);
}
function acquire(s,v){
  let best=Infinity,unit,kind;
  function offer(o,type,priority){
    if(!valid(o,type))return;
    locate(type,o,target);
    const d=pivot.distanceToSquared(target);
    const cost=d*.002+priority-(v.lock?.unit===o ? .75 : 0);
    if(cost>=best||!exposed(v,pivot,target,o))return;
    best=cost;unit=o;kind=type;
  }
  if(s.wing?.helo)offer(s.wing.helo,'air',-13);
  if(s.sentries)for(const post of s.sentries)offer(post,'turret',-.9);
  if(s.squad)for(const m of s.squad)offer(m.h,'soldier',1.15);
  offer(G.player,'player',1.38);
  if(!unit&&s.covers)for(const cover of s.covers)offer(cover,'cover',4);
  if(!unit){v.lock=null;v.burst=0;return;}
  if(v.lock?.unit!==unit){
    v.lock={unit,type:kind,point:V3()};
    v.wait=Math.max(v.wait||0,.61);v.burst=0;
  }
}
function shootOther(v,lock){
  const {unit,type,point}=lock;
  const aircraft=type==='air',human=type==='soldier';
  const chance=aircraft?.59:human?.31:.58;
  const damage=aircraft?(v.air?23:18):human?(v.air?8:9):v.air?15:17;
  const rand=v.rollSeed;
  const hit=rand()<chance;
  end.copy(point);
  if(!hit){
    end.x+=(rand()<.5?-1:1)*(.77+rand()*1.44);
    end.y+=(rand()-.51)*2.73;
    end.z+=(rand()-.45)*2.9;
  }
  toward.subVectors(end,muzzle).normalize();
  const wall=hit?null:rayBoxes(muzzle,toward,154,true,false,v);
  const surface=hit?null:rayGround(muzzle,toward,wall?.t??154)||wall;
  const guard=rayShields(muzzle,toward,hit?muzzle.distanceTo(end):surface?.t??154);
  if(guard){
    end.copy(guard.point);
    guard.shield.hurt(damage);
    G.fx.impact(end,guard.normal,guard.mat);
  }else if(hit){
    if(human)unit.hurt(damage,toward,'torso',J.P,{bullet:true,force:3});
    else unit.hurt(damage,toward);
    G.fx.impact(end,normal.copy(toward).negate(),human?'flesh':'metal');
  }else{
    end.copy(muzzle).addScaledVector(toward,surface?.t??154);
    if(surface)G.fx.impact(end,surface.normal,surface.mat);
  }
  G.fx.tracer(muzzle,end,{start:.15,width:.043,len:4.7,speed:452});
  G.fx.muzzle(muzzle,toward,1.8);
  G.fx.flash(muzzle,0xffb268,11,7,.048);
  play('dshk_far',{pos:muzzle,vol:.84,ref:13,rev:.41});
}

export function engage(s,v,dt){
  const turret=v.rig?.turret,barrel=v.rig?.barrel;
  if(v.faults?.breakTime>0){
    if(barrel)barrel.rotation.x=damp(barrel.rotation.x,-.225,3.7,dt);
    v.lock=null;v.burst=0;return;
  }
  if(v.air)pivot.set(0,-.73,-5.55).applyMatrix4(v.group.matrixWorld);
  else pivot.set(0,.347,0).applyMatrix4(turret.matrixWorld);
  v.scan=(v.scan||0)-dt;
  v.wait=(v.wait||0)-dt;
  if(v.scan<=0){
    v.scan=.24;acquire(s,v);
  }
  const lock=v.lock;
  if(!lock||!valid(lock.unit,lock.type)){
    v.lock=null;v.scan=Math.min(v.scan,.09);return;
  }
  locate(lock.type,lock.unit,lock.point);
  const offset=target.subVectors(lock.point,pivot);
  if(v.air){
    if(Math.abs(angDiff(v.yaw,yawOf(offset)))>.44)return;
    muzzle.copy(pivot);
  }else{
    offset.transformDirection(inverse.copy(v.group.matrixWorld).invert());
    const bearing=yawOf(offset),elevation=Math.asin(clamp(offset.y,-1,1));
    turret.rotation.y+=clamp(angDiff(turret.rotation.y,bearing),-dt*(v.faults?.turret?.63:1.53),dt*(v.faults?.turret?.63:1.53));
    barrel.rotation.x=damp(barrel.rotation.x,clamp(elevation,-.39,.74),8,dt);
    barrel.position.z=damp(barrel.position.z,-.636,22,dt);
    turret.updateMatrixWorld(true);
    if(Math.abs(angDiff(turret.rotation.y,bearing))>.085||Math.abs(barrel.rotation.x-elevation)>.09)return;
    muzzle.set(0,0,-1.523).applyMatrix4(barrel.matrixWorld);
  }
  if(v.wait>0)return;
  if(!exposed(v,muzzle,lock.point,lock.unit)){
    v.lock=null;v.burst=0;v.wait=.26;return;
  }
  if(!v.burst)v.burst=v.air?8:6;
  if(lock.type==='player'){
    const fired=shootAtPlayer(muzzle,{ignore:v,dmg:v.air?7:9,pBase:v.air?.119:.145,
      snd:'dshk_far',vol:.88,flash:1.86,width:.041,tracer:.79});
    if(fired===null){v.lock=null;v.burst=0;return;}
  }else shootOther(v,lock);
  if(barrel)barrel.position.z+=.05;
  v.fired=(v.fired||0)+1;
  v.wait=--v.burst>0?(v.air?.106:.118):(v.air?4.1:3.7);
}
