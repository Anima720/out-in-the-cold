// Each weapon has one visible hand per side. Magazines, covers and rounds
// supply contact frames and fingertip poses, never another visible arm.
import { ROUND } from './launcher-motion.js';
import { THREE, V3, clamp, smooth } from './core.js';

const rigs = new WeakMap();
const mat = () => new THREE.Matrix4(), quat = () => new THREE.Quaternion();
const tmp = mat(), frame = mat(), home = mat(), there = mat(), inv = mat();
const scale = V3(), pivot = V3(), goal = V3(), turn = quat(), next = quat();
const axis = V3(), elbow = V3(), bend = quat(), from = V3(), pole = V3();
const ramp = (v,a,b) => smooth(clamp((v-a)/(b-a),0,1));

// The support arm owns the sleeve, strap and watch throughout a reload.
// Its one glove changes contact basis only at the shared open shape.
export function rigArm(builder, mats, node) {
  const {tag,frame:rest,elbow:tip,target} = builder.limb;
  const batch = builder.build(mats,node,{cast:false});
  const skin = batch.find(m=>m.material===mats.gloveV);
  const shape = skin.geometry;
  shape.userData.gripTag = tag;
  skin.name = 'glove.'+tag;
  const p = V3().setFromMatrixPosition(rest);
  const rig = {node,rest,skin,shape,unpose:rest.clone().invert(),p,
    axis:tip.clone().sub(p).normalize(), neutral:quat().setFromRotationMatrix(rest).invert()};
  rigs.set(node,rig);
  if(target){
    skin.visible=false;
    return;
  }
  const sleeve = rig.sleeve = new THREE.Group();
  sleeve.name = 'sleeve.'+tag;
  node.add(sleeve);
  for (const m of batch)if(m!==skin){
    sleeve.add(m);
    m.position.copy(p).negate();
  }
  sleeve.position.copy(p);
  skin.matrixAutoUpdate=false;
}

// Accumulate only the short chain inside the first-person camera. Updating
// the whole world matrix tree here doubles work in scenes with many actors.
function cameraSpace(out,node,cam){
  out.identity();
  for(let n=node;n&&n!==cam;n=n.parent){
    if(n.matrixAutoUpdate)n.updateMatrix();
    out.premultiply(n.matrix);
  }
  return out;
}
export function loosen(mesh,v) {
  const a=mesh.morphTargetInfluences;
  const t=clamp(v,0,1)*2;
  a[0]=1-Math.abs(t-1);
  a[1]=Math.max(0,t-1);
}

// Blend in wrist space. The fingers let go before the wrist backs off and
// close only after it has reached the second surface.
function reach(rig,cam,a,b,t,dx,dy,dz,initial=0){
  const p=ramp(t,.075,.925), k=4*p*(1-p);
  const src=rigs.get(a)||rig, dst=rigs.get(b)||rig;
  cameraSpace(home,src.node,cam).multiply(src.rest).decompose(pivot,turn,scale);
  cameraSpace(there,dst.node,cam).multiply(dst.rest).decompose(goal,next,scale);
  pivot.lerp(goal,p);
  pivot.x+=dx*k; pivot.y+=dy*k; pivot.z+=dz*k;
  turn.slerp(next,ramp(t,.08,.92));
  const v=(initial+(1-initial)*ramp(t,0,.425))*ramp(1-t,0,.425);
  return place(rig,t<.5?src:dst,v,true);
}
function stay(rig,cam,node,open=0){
  const src=rigs.get(node)||rig;
  cameraSpace(home,src.node,cam).multiply(src.rest).decompose(pivot,turn,scale);
  place(rig,src,open,true);
}

// Point the forearm toward a body-relative elbow. Limit radial deviation
// and wrist flex independently in the palm frame. The fabric rotates about
// the wrist seam, so a rolled weapon cannot also swing the elbow overhead.
function place(rig,src,open,left) {
  const {skin,sleeve}=rig;
  if(skin.geometry!==src.shape)skin.geometry=src.shape;
  loosen(skin,open);
  frame.makeRotationFromQuaternion(turn).setPosition(pivot);
  skin.matrix.multiplyMatrices(inv,frame).multiply(src.unpose);
  skin.matrixWorldNeedsUpdate=true;

  elbow.set(left?-.34:.325,left?-.335:-.318,left?-.066:-.03);
  axis.subVectors(elbow,pivot).normalize();
  pole.copy(axis).applyQuaternion(bend.copy(turn).invert());
  // Avoid a discontinuous flip when a grip rolls past the elbow.
  pole.x=clamp(pole.x,-.51,.51);
  pole.y=clamp(pole.y,-.81,.81);
  pole.z=Math.max(.38,pole.z);
  pole.normalize().applyQuaternion(turn);
  axis.lerp(pole,.46).normalize();
  // Track pronation only partway, the cuff should turn less than the palm.
  from.copy(rig.axis);
  next.copy(turn).multiply(rig.neutral);
  from.applyQuaternion(next);
  bend.setFromUnitVectors(from,axis);
  turn.premultiply(bend).multiply(rig.neutral);
  frame.makeRotationFromQuaternion(turn).setPosition(pivot);
  tmp.multiplyMatrices(inv,frame).decompose(sleeve.position,sleeve.quaternion,scale);
}

function workingHand(r,cam,m,w,u){
  const rl=m.rl, pk=m.pk, ub=w.ubOn&&w.cur===w.prim&&m.ub?.rig;
  if(ub){
    const kind=m.ub.kind, start=kind==='gl'?.237:kind==='gp'?.10:.08;
    const take=kind==='gl'?.339:kind==='gp'?.22:.2;
    const back=kind==='gl'?.652:kind==='gp'?.697:.76;
    const done=kind==='gl'?.73:kind==='gp'?.81:.91;
    if(u<start||u>done)return stay(r,cam);
    if(u<take)return reach(r,cam,null,ub.hand,(u-start)/(take-start),-.054,-.025,.015);
    const at=kind==='gl'?.57:kind==='gp'?.62:0;
    const count=w.ubNeed||1, round=clamp((u-.2)/.56,0,1)*count;
    const progress=round-Math.min(count-1,Math.floor(round));
    const loose=at?ramp(u,at-.014,at+.026)*.82:
      .68*Math.max(ramp(progress,.72,.92),round>1?1-ramp(progress,0,.18):0);
    if(u>back)return reach(r,cam,ub.hand,null,(u-back)/(done-back),-.052,-.018,.022,at?.82:.68);
    return stay(r,cam,ub.hand,loose);
  }
  if(pk){
    const cover=pk.coverHand,box=rl.inner;
    if(u<.12)return reach(r,cam,null,cover,u/.12,-.10,.045,.025);
    if(u<.235)return stay(r,cam,cover);
    if(u<.322)return reach(r,cam,cover,box,(u-.235)/.087,-.118,.01,.054);
    if(u<.625)return stay(r,cam,box,ramp(u,.57,.607)*.63);
    if(u<.704)return reach(r,cam,box,cover,(u-.625)/.079,-.109,.026,.039,.63);
    if(u<.788)return stay(r,cam,cover);
    if(u<.9)return reach(r,cam,cover,null,(u-.788)/.112,-.09,.046,.03);
    return stay(r,cam);
  }
  if(m.rk){
    const grip=m.rk.hand;
    const {reach:take,release,clear,home}=ROUND;
    if(u<take)return reach(r,cam,null,grip,u/take,-.115,-.088,.076);
    if(u<clear)return stay(r,cam,grip,.87*ramp(u,release,clear));
    if(u<home)return reach(r,cam,grip,null,(u-clear)/(home-clear),-.101,-.091,.027,.87);
    return stay(r,cam);
  }
  if(!rl)return stay(r,cam);
  const pistol=rl.bolt==='pistol',take=pistol?.192:.15;
  if(u<take)return reach(r,cam,null,rl.inner,u/take,pistol?-.062:-.085,pistol?-.018:-.092,.025);
  const start=rl.returnAt,done=rl.homeAt;
  if(u<start)return stay(r,cam,rl.inner,
    w.reloadEmpty&&rl.bolt==='m4'?ramp(u,.634,.682)*.79:0);
  if(u<done)return reach(r,cam,rl.inner,null,(u-start)/(done-start),-.082,-.081,.021,w.reloadEmpty&&rl.bolt==='m4'?.79:0);
  return stay(r,cam);
}

// A free hand carries its own grip. Preserve the wrist seam but let
// the sleeve aim back towards the elbow while the prop rotates.
export function freeWrist(node,cam,open,left) {
  const r=rigs.get(node);
  cameraSpace(home,node,cam);
  inv.copy(home).invert();
  home.multiply(r.rest).decompose(pivot,turn,scale);
  place(r,r,open,left);
}

export function driveHands(w,m,u) {
  const cam=w.cam, a=rigs.get(m.lh?.userData.anim), b=rigs.get(m.rh?.userData.anim);
  if(a){
    cameraSpace(inv,a.node,cam).invert();
    if(u>=0)workingHand(a,cam,m,w,u);
    else stay(a,cam,null,Math.max(0,w.checkMix||0)*.085);
    a.node.visible=true;
  }
  if(b){
    cameraSpace(home,b.node,cam);
    inv.copy(home).invert();
    home.multiply(b.rest).decompose(pivot,turn,scale);
    const safe=u>=0?Math.min(ramp(u,0,.10),ramp(1-u,0,.10)):Math.max(w.sprintT||0,w.checkMix||0);
    const trigger=clamp(1-(w.adsT||0)-(w.cool>0?1:0),0,1);
    place(b,b,Math.max(safe,.12*trigger),false);
    b.node.visible=!(w.knife.pivot.visible && w.meleeT>.045);
  }
}
