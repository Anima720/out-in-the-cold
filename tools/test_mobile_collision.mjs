// CPU-only vehicle collision regression. Run with node tools/test_mobile_collision.mjs.
// Uses the game physics, projectile loops, carrier planes and THREE transforms.
// Rendering, the audio engine and the campaign director are not started.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

const bundle=await build({stdin:{resolveDir:fileURLToPath(new URL('../',import.meta.url)),contents:`
  export {G,THREE,V3} from './src/core.js';
  export * from './src/mobile-collision.js';
  export {moveChar,raycast,los,supportAt,rayBoxes,addBox} from './src/physics.js';
  export {carrierHit} from './src/carrier.js';
  export {fireRocket,updateRockets} from './src/vehicles.js';
  export {NADES,GL,updateNades} from './src/grenade.js';
`},bundle:true,format:'esm',platform:'node',write:false,logLevel:'warning'});
const game=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const {G,THREE,V3:v,attachBody,detachBody,syncBody,clearBodies,travelBlocked,landingLift,
  slideBodies,bodyCeiling,bumpPlayer,insideBody,clipLaunch,nearParts,resolveJoint,
  moveChar,raycast,rayBoxes,los,addBox,supportAt,rayBody,traceBodies,carrierHit,
  fireRocket,updateRockets,NADES,GL,updateNades}=game;
const dt=1/60, X=v(1,0,0), Z=v(0,0,1), down=v(0,-1,0);
const actor=(x,y,z)=>({pos:v(x,y,z),h:1.75,r:.32,vel:v(),grounded:true,alive:true});
const flat=()=>0;
const effects=[];
let checks=0;
function test(name,fn) {
  clearBodies();
  G.groundFn=flat; G.scene=new THREE.Scene(); G.sleds.length=G.boxes.length=G.rockets.length=0;
  G.humans.length=NADES.length=GL.length=effects.length=0;
  G.frame++; G.v=0; G.t=5; G.dt=dt;
  G.fx={impact(){},flash(){},explosion(p){effects.push(p.clone());},alpha:{spawn(){}},add:{spawn(){}}};
  G.player={...actor(50,0,1),eye:v(50,1.62,1),chest:v(50,1.15,1),damage(d){this.hit=(this.hit||0)+d;},addShake(){}};
  fn(); checks++; console.log('PASS',name);
}
function create(kind,x=0,y=0,z=0,yaw=0) {
  const group=new THREE.Group(),pos=group.position.set(x,y,z);
  group.rotation.set(0,yaw,0,'YXZ'); G.scene.add(group);
  const e={kind,group,pos,hits:[],hurt(d,dir,part,joint,opt){this.hits.push({d,opt});},
    rayTest(o,d,m){return rayBody(this,o,d,m);}};
  attachBody(e,kind,kind==='btr'?carrierHit:null);
  return e;
}
const close=(x,y,err=1e-4)=>assert.ok(Math.abs(x-y)<err,`${x} expected ${y}`);
const move=(e,x,y,z)=>{e.group.position.set(x,y,z);syncBody(e);};

test('closest exposed panel wins and the entity survives raycast',()=>{
  const far=create('truck',12),near=create('suv');
  let h=raycast(v(-8,.76,0),X,35);
  assert.equal(h.ent,near); close(h.point.x,-.945); close(h.normal.x,-1);
  assert.equal(raycast(v(-8,.76,0),X,35,near).ent,far);
  const box=addBox(-5,0,-1,-4,2,1);
  assert.equal(raycast(v(-8,.76,0),X,35).box,box);
  assert.equal(near.hits.length,0);
});
test('non-uniform scale, orientation and world-space normal',()=>{
  const e=create('jeep',13,4,-8,.714);
  e.group.scale.set(.937,.953,.777); e.group.rotation.x=.12; e.group.rotation.z=.08; syncBody(e);
  const o=v(-5,.7,0).applyMatrix4(e.group.matrixWorld),d=X.clone().transformDirection(e.group.matrixWorld);
  const h=rayBody(e,o,d,10);
  close(h.t,(5-.945)*.937); close(h.normal.dot(d),-1);
  close(h.point.distanceTo(o),h.t);
});
test('open air above bonnet and below chassis stays clear',()=>{
  const e=create('suv');
  assert.equal(rayBody(e,v(-4,1.5,-1.79),X,8),null);
  assert.equal(rayBody(e,v(-4,.14,0),X,8),null);
  assert.equal(rayBody(e,v(-4,.14,-1.55),X,8).zone,'wheel');
  assert.equal(los(v(-3,.65,0),v(3,.65,0)),false);
  assert.ok(los(v(-3,.65,0),v(3,.65,0),e));
  assert.ok(los(v(-3,1.5,-1.79),v(3,1.5,-1.79)));
});
test('BTR glacis, turret and exposed tyres use distinct surfaces',()=>{
  const e=create('btr');
  const prow=rayBody(e,v(0,1.136,-8),Z,10);
  close(prow.t,8-4.132,.004);
  assert.equal(rayBody(e,v(-3,1.45,-4.05),X,8),null);
  const head=rayBody(e,v(0,1.85,-8),Z,10);
  close(head.t,8-(3.081-1.85)/.461);
  assert.ok(head.normal.y>.8 && head.normal.z<0);
  assert.equal(rayBody(e,v(-4,2.64,-3.3),X,10),null);
  assert.equal(rayBody(e,v(-4,2.64,-.7),X,10).zone,'armor');
  assert.equal(rayBody(e,v(-4,.18,1),X,10).zone,'wheel');
  assert.equal(rayBody(e,v(-4,3.25,-.7),X,10),null);
});
test('blade sweep leaves air open, tail and gunship pods take hits',()=>{
  const h=create('hind',0,15);
  assert.equal(rayBody(h,v(4.6,25,0),down,20),null);
  assert.equal(rayBody(h,v(2.55,14.4,-7),Z,15).zone,'pod');
  assert.equal(rayBody(h,v(-3,15.75,7.96),X,10).zone,'boom');
  const t=create('mi8',0,30);
  assert.equal(rayBody(t,v(-3,32.56,11.82),X,10).zone,'tail hub');
  assert.equal(rayBody(t,v(-3,30.01,9.7),X,10),null);
});
test('swept walking and side slide on a rotated vehicle',()=>{
  const e=create('truck',14,0,9,.461);
  const from=v(-6,0,0).applyMatrix4(e.group.matrixWorld);
  const a=actor(from.x,0,from.z);
  a.vel.set(260,0,23).applyQuaternion(e.group.quaternion);
  moveChar(a,.05);
  const local=e.group.worldToLocal(a.pos.clone()),speed=a.vel.clone().applyQuaternion(e.group.quaternion.clone().invert());
  assert.ok(local.x<=-1.53 && local.x>-1.68); close(local.z,1.15,.01); close(speed.x,0);
  assert.ok(!insideBody(a.pos.x,a.pos.z,a.r,.5,1.75));
});
test('stationary actor exits an overlapping vehicle and can move away',()=>{
  create('sled');
  const a=actor(.30,0,.42);
  moveChar(a,dt,false);
  assert.ok(a.pos.x>.72);
  a.vel.x=5; moveChar(a,dt,false); assert.ok(a.pos.x>.79);
});
test('airborne, descending, wreck, hidden, detached and reset states',()=>{
  const h=create('mi8',0,24);
  assert.ok(!insideBody(0,0,.32,0,1.75));
  close(bodyCeiling(0,0,.25,0,25),24-1.298);
  move(h,0,2.178,0); h.dead=true;
  assert.ok(insideBody(0,0,.32,.1,1.75));
  const hit=raycast(v(-5,2.17,0),X,10);
  assert.equal(hit.mobile,h); assert.equal(hit.ent,undefined);
  h.group.visible=false; assert.equal(rayBoxes(v(-5,2.17,0),X,10),null);
  h.group.visible=true; detachBody(h);
  assert.ok(!insideBody(0,0,.32,.1,1.75));
  create('btr'); clearBodies(); assert.equal(rayBoxes(v(-4,1,0),X,10),null);
});
test('vehicle top supports feet, head bump respects underside',()=>{
  const e=create('suv');
  const a=actor(0,2.1,0); a.vel.y=-6; a.grounded=false;
  moveChar(a,.05); assert.ok(a.grounded); close(a.pos.y,1.91); assert.ok(!a.onTrain);
  assert.equal(supportAt(0,0,.1,1.92,.3).mobile,e);
  move(e,0,1.56,0); syncBody(e);
  const p=actor(0,0,0); p.vel.y=5; p.grounded=false;
  moveChar(p,.05); close(p.pos.y,.11); close(p.vel.y,0);
});
test('wheel and roof support includes yaw, pitch and bank',()=>{
  const h=create('mi8',0,1.9);
  h.group.rotation.set(.18,.7,.41,'YXZ'); syncBody(h);
  const lift=landingLift(h,flat);
  close(lift,-h.collider.min.y);
  h.pos.y+=lift; syncBody(h); close(h.collider.min.y,0);
  const roof=addBox(-10,0,-8,10,4,14);
  move(h,0,4.2,0);
  close(landingLift(h,flat),roof.max.y-h.collider.min.y,.008);
});
test('touchdown on a truck and separation of aircraft in flight',()=>{
  const truck=create('mine');
  const helo=create('mi8',0,4.24,0);
  assert.ok(travelBlocked(helo));
  const gap=landingLift(helo,flat);
  assert.ok(gap>.45 && gap<1.2, 'aircraft should touch the cargo roof, not the lower wheels');
  helo.pos.y+=gap+.001; syncBody(helo,true); assert.ok(!travelBlocked(helo));
  detachBody(truck);
  const gunship=create('hind',-12,helo.pos.y);
  move(gunship,12,helo.pos.y,0); assert.ok(travelBlocked(gunship));
  gunship.pos.set(-12,helo.pos.y,0); syncBody(gunship,true); assert.ok(!travelBlocked(gunship));
  move(gunship,-12,helo.pos.y+12,0); move(gunship,12,helo.pos.y+12,0);
  assert.ok(!travelBlocked(gunship));
});
test('continuous vehicle / static and vehicle / vehicle contact by altitude',()=>{
  const a=create('suv',-10),b=create('truck');
  move(a,10,0,0); assert.ok(travelBlocked(a),'long move across a truck');
  move(a,10,10,0); move(a,-10,10,0); assert.ok(!travelBlocked(a),'passes high above');
  detachBody(b); move(a,-10,0,0);
  const fence=addBox(-.02,0,-4,.02,2,4,'metal','fence');
  move(a,10,0,0); assert.ok(travelBlocked(a));
  fence.enabled=false; assert.ok(!travelBlocked(a));
  addBox(4,0,-4,4.3,4,4,'metal','inv'); assert.ok(!travelBlocked(a));
});
test('nearby rotated boxes do not collide at empty AABB corners',()=>{
  const a=create('suv',0,0,0,Math.PI/4);
  const b=create('suv',1.7,0,-1.7,Math.PI/4);
  assert.ok(!travelBlocked(a) && !travelBlocked(b));
  move(b,1,0,-1); assert.ok(travelBlocked(b));
});
test('vehicle collision damage needs horizontal and vertical contact',()=>{
  const e=create('btr'),p=G.player;
  p.pos.set(2.45,0,0); bumpPlayer(e,5,60); assert.equal(p.hit,undefined);
  p.pos.set(0,4,0); bumpPlayer(e,5,60); assert.equal(p.hit,undefined);
  p.pos.set(1.48,0,0); bumpPlayer(e,5,60); assert.equal(p.hit,60);
  assert.ok(p.pos.x>1.76); p.pos.x=1.5; bumpPlayer(e,5,60); assert.equal(p.hit,60);
});
test('rocket hits only the nearest entity and never its launcher',()=>{
  const near=create('btr'),far=create('mi8',8,1.4);
  const r=fireRocket(v(-6,1.41,0),X,{owner:'player',speed:240});
  updateRockets(.08);
  assert.equal(effects.length,1); assert.equal(near.hits.length,1);
  assert.equal(near.hits[0].d,1500); assert.equal(near.hits[0].opt.projectile,r);
  assert.equal(far.hits.length,0); assert.equal(G.rockets.length,0);
  fireRocket(v(8,1.4,0),X,{source:far,speed:65}); updateRockets(.03);
  assert.equal(G.rockets.length,1);
});
test('crossing motion uses a shared frame fraction; no old-pose ghost',()=>{
  const e=create('sled',-3);
  move(e,3,0,0);
  const o=v(0,.61,-5);
  assert.equal(traceBodies(o,Z,10),null);
  const hit=traceBodies(o,Z,10,null,{step:10,pad:.02});
  assert.equal(hit.mobile,e); assert.ok(hit.t>4 && hit.t<6); close(hit.point.x,0);
  G.frame++; assert.equal(traceBodies(o,Z,10,null,{step:10,pad:.02}),null);
});
test('grenade ricochet uses the local panel normal and moves with its support',()=>{
  const e=create('suv');
  const g=new THREE.Group(),n={g,pos:g.position.set(-2,.8,0),vel:v(23,0,2),fuse:3,spin:v()};
  NADES.push(n); updateNades(.05);
  assert.ok(n.vel.x<0 && n.vel.z>0); assert.ok(n.pos.x<-.945);
  n.pos.set(0,1.946,0); n.vel.set(0,-.1,0); updateNades(dt);
  assert.ok(n.rest && n.anchor);
  move(e,3,0,0); updateNades(dt); close(n.pos.x,3);
  detachBody(e); updateNades(dt); assert.ok(!n.rest && !n.anchor);
});
test('launched grenade catches the first surface and retains its arming distance',()=>{
  create('truck');
  for (const dist of [1,10]) {
    const g=new THREE.Group(); GL.push({g,pos:g.position.set(-2,1.5,0),vel:v(46,0,0),life:0,dist,smoke:0});
    updateNades(.05); assert.equal(GL.length,0); assert.equal(effects.length,dist>6?1:0);
  }
});
test('launch origin cannot skip an obstruction and ragdoll joints rest on the bed',()=>{
  create('truck'); const start=v(-1.51,1.42,1),tip=v(-.8,1.42,1);
  clipLaunch(start,tip); assert.ok(tip.x<-1.227);
  const joints=[],p=v(0,1.777,2); nearParts(p,joints);
  let supported=false;
  for (const piece of joints) if(resolveJoint(piece,p,.1)) supported=true;
  assert.ok(supported); close(p.y,1.8);
});
test('aid vans, long recovery lorry and movable cart leave their interaction lanes open',()=>{
  const van=create('van',.8,0,-43.5);
  assert.ok(!insideBody(.8,-41.8,.32,.5,1.75));
  assert.ok(insideBody(.8,-48,.32,.5,1.75));
  detachBody(van);
  const truck=create('rescue',-2.38,0,-.93);
  assert.ok(!insideBody(0,0,.32,.5,1.75));
  assert.ok(insideBody(-2.38,-8,.32,.5,1.75));
  detachBody(truck);
  const cart=create('cart',-1.415,.023,5.14,.237);
  for(let i=0;i<=40;i++) {
    const u=i/40,z=5.14-14.6*u,x=-(11-z)*.24155;
    move(cart,x,.023,z);
    assert.ok(insideBody(x,z,.32,.5,1.75));
    assert.ok(!insideBody(-.94-3.53*u,z+2.03,.32,.5,1.75));
  }
  assert.ok(!insideBody(-1.415,5.14,.32,.5,1.75));
});
test('an animated truck tailgate lowers without blocking the bed above it',()=>{
  const truck=create('truck'); detachBody(truck);
  const gate=truck.gate=new THREE.Group();
  gate.position.set(0,1.687,3.528); truck.group.add(gate); attachBody(truck,'truck');
  const start=v(0,2,6),dir=v(0,0,-1);
  assert.equal(rayBody(truck,start,dir,4).zone,'gate');
  gate.rotation.x=2.6; syncBody(truck);
  assert.equal(rayBody(truck,start,dir,4),null);
  assert.equal(rayBody(truck,v(0,1.36,6),dir,4).zone,'gate');
});
console.log('PASS',checks,'mobile collision cases');
