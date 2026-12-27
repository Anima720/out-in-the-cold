// Actual station geometry, infantry poses, targeting and damage. No renderer.
import { TOK } from '../src/combat.js';
import assert from 'node:assert/strict';
import { G, THREE as T, V3, mulberry32, reseed } from '../src/core.js';
import { P } from '../src/player.js';
import { TX, M } from '../src/mats.js';
import { W } from '../src/world.js';
import { initTrees, TREE } from '../src/trees.js';
import { S, ground5, buildStation, stationColliders } from '../src/station.js';
import { J, initHumans, clearHumans } from '../src/humans.js';
import { addBox, los } from '../src/physics.js';
import { createRun } from '../src/survival-rules.js';
import { deployEnemy, updateField } from '../src/survival-field.js';
import { updateCrowd } from '../src/crowd.js';
import { updateAI } from '../src/ai.js';
import { NADES } from '../src/grenade.js';
import { clearBodies } from '../src/mobile-collision.js';
import { approachMap } from '../src/watch-route.js';

const ctx=new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)})},
  {get:(o,key)=>o[key]??(()=>({addColorStop(){}}))});
globalThis.document={createElement:()=>({getContext:()=>ctx})};
globalThis.window={};
Math.random=mulberry32(418);reseed(111);
G.scene=new T.Scene();G.camera=new T.PerspectiveCamera();
G.state='play';G.lvl=5;G.groundFn=ground5;
const noop=()=>{};
let shots=0;
G.fx=new Proxy({alpha:{spawn:noop},add:{spawn:noop},muzzle:()=>shots++},
  {get:(o,key)=>o[key]??noop});
TX.camoRU=TX.camoUS={map:null,normalMap:null,orm:null};
M.pWhite=new T.MeshStandardMaterial();
initHumans();
P.damage=P.addShake=noop;
let s;
function reset(){
  clearBodies();clearHumans();G.resetCombat();
  Math.random=mulberry32(419);reseed(111);
  G.enemies.length=G.boxes.length=G.rockets.length=0;
  G.frame=G.t=shots=0;G.lastEnemyNade=10000;
  P.pos.set(0,.15,-3);P.eye.set(0,1.78,-3);P.chest.set(0,1.25,-3);P.alive=true;
  s=G.survival=createRun();s.phase='combat';s.wave=6;
}
function spawn(lane='north',slot=1,role='ak'){
  const unit={role,lane,slot,team:0,bounty:40};
  const id=++s.serial;s.live.set(id,unit);
  const e=deployEnemy(s,unit,id);
  e.h.animate(0);
  return e;
}
function step(dt=1/30){
  G.frame++;G.t+=dt;G.dt=dt;s.time+=dt;
  updateField(s,dt);updateAI(dt);updateCrowd(dt);
  for(const h of G.humans)h.update(dt);
}

const tex=new T.DataTexture();
TX.bark={map:tex,normalMap:tex,orm:tex};
ctx.getImageData=(x,y,w,h)=>ctx.createImageData(w,h);initTrees();
TREE.distant=TREE.geo.map(tree=>({crown:tree.crown,mat:TREE.mat}));
for(const key of ['wood','pWhite','steel','rock','snow','concrete','rubber','dark','pGrey','paint','glass','tarp','tin','sand','black','charcoal','gauge']){
 M[key]=new T.MeshStandardMaterial({map:tex,normalMap:tex});
}
W.mat={snow:M.snow,rock:M.rock,scrub:M.wood};
W.geo={rock:new T.DodecahedronGeometry(1),scrub:new T.BoxGeometry()};
reset();G.groundFn=ground5;buildStation();stationColliders();

function ready(which){
  reset();stationColliders();
  P.pos.set(0,0,-6);P.eye.set(0,1.64,-6);P.chest.set(0,1.22,-6);
  const e=spawn(),h=e.h;
  const c=s.approaches.posts.find(which);
  assert.ok(c&&c.box.enabled);
  h.pos.set(c.x,0,c.z);
  assert.ok(e.takeSpot(c,[]));h.firstPose=true;h.animate(0);
  return e;
}
function until(test,seconds=4){
  for(let i=0;i<seconds*30;i++){
    step();
    if(test())return;
  }
  assert.fail('timeout at '+G.t+' s');
}
const low=c=>c.box.tag==='fieldwork'&&c.x<0&&c.x>-10;
const tall=c=>c.box.tag==='yardCrate'&&c.lean===1&&c.x<0;
for(const which of [low,tall]){
  const e=ready(which),{h,spot}=e;
  const start=h.pos.clone();
  until(()=>e.state==='cover'&&!los(P.eye,h.j[J.Hc]));
  assert.equal(shots,0);
  until(()=>e.state==='aim');
  assert.ok(los(P.eye,h.j[J.Hc]));
  const before=h.hp;h.hp=17;
  assert.equal(e.tryRetreat(h.pos.distanceTo(P.pos)),false);
  assert.equal(e.retreatDone,undefined);
  assert.equal(e.spot,spot);
  h.hp=before;
  assert.ok(los(h.j[J.W0],h.j[J.W1])&&los(h.j[J.W1],P.eye));
  if(which===tall)assert.ok(h.peekLean>.85);
  until(()=>shots>0&&e.state==='cover');
  assert.equal(shots,3);
  assert.equal(TOK.n,0);
  until(()=>!los(P.eye,h.j[J.Hc]));
  assert.ok(start.distanceTo(h.pos)<.12&&spot.used===e);
  until(()=>shots===6);
  assert.equal(e.spot,spot);
}
console.log('PASS standing over concrete and leaning past crates, two aimed bursts, concealed recovery');

{
  const e=ready(low),{h,spot}=e;
  until(()=>e.state==='aim');
  const start=h.pos.clone(),ray=h.j[J.Ne].clone().sub(P.eye).normalize();
  s.nearShot(P.eye,ray,3.5);
  assert.equal(e.state,'aim','distant wall stopped the shot');
  s.nearShot(P.eye,ray,40);
  assert.equal(e.state,'cover');
  assert.equal(TOK.n,0);
  const end=e.watch.pinnedUntil;
  for(let i=0;i<16;i++){s.nearShot(P.eye,ray,40);step();}
  assert.equal(end,e.watch.pinnedUntil);
  assert.equal(shots,0);
  until(()=>e.state==='aim');
  h.hurt(12,ray,'torso',J.P,{bullet:true,point:h.j[J.Ne].clone()});
  assert.ok(e.state==='cover'&&!e.hasTok);
  for(let i=0;i<20;i++)step();
  assert.ok(h.pos.distanceTo(start)<.12&&spot.used===e);
  until(()=>shots>0);
}
console.log('PASS finite suppression by real near misses and wounds, no hit slide or lost post');

{
  const e=ready(low),{h}=e;
  until(()=>e.state==='fire');
  // Eye and muzzle see the target. A low thin slab crosses just the
  // barrel between its two joints, as when a rifle clips a window sill.
  const middle=V3().lerpVectors(h.j[J.W0],h.j[J.W1],.5);
  const {x,y,z}=middle;
  const wall=addBox(x-.22,y-.06,z-.03,x+.22,y+.06,z+.03);
  assert.ok(los(h.j[J.Hc],P.eye)&&los(h.j[J.W1],P.eye)&&!los(h.j[J.W0],h.j[J.W1]));
  step();
  assert.equal(shots,0);
  assert.equal(e.state,'cover');
  wall.enabled=false;
  until(()=>shots>0);
  addBox(-12,-1,-11,12,4,-10);
  const before=shots;
  for(let i=0;i<54;i++)step();
  assert.equal(shots,before,'shot continued through a new wall');
  assert.equal(TOK.n,0);
}
console.log('PASS a blocked barrel or newly occluded target interrupts the burst');

{
  const e=ready(tall),c=e.spot;
  until(()=>e.state==='aim');
  for(const b of G.boxes)if(b.stack===c.box.stack)b.enabled=false;
  step();
  assert.ok(!e.hasTok&&!c.used&&e.spot!==c&&e.h.coverLean===0);
  assert.ok(e.state==='advance'&&e.path.length>0);
  e.h.hurt(250,null,'head',J.Hc,{});
  assert.ok(!e.spot);
}
console.log('PASS destroyed posts and casualties relinquish reservations');

{
  const e=ready(tall),old=e.spot;
  until(()=>e.state==='aim');
  const start=e.h.pos.clone();
  NADES.push({owner:'player',pos:start.clone(),rest:true,fuse:1.1});
  for(let i=0;i<21;i++)step();
  assert.ok(e.dodge&&!old.used&&!e.hasTok&&e.h.pos.distanceTo(start)>2);
  NADES.length=0;
  step();
  assert.ok(!e.dodge&&e.spot&&e.spot!==old&&e.path.length);
  until(()=>e.spot?.box&&!e.watch.bound&&e.state==='cover',13);
  assert.equal(e.spot.used,e);
}
console.log('PASS displace from a grenade, route to a fresh position and resume fighting');

for(const [x,y,z] of [[0,.15,-3.6],[1.5,4.3,-3.1]]){
  reset();stationColliders();s.wave=1;
  P.pos.set(x,y,z);P.eye.set(x,y+1.64,z);P.chest.set(x,y+1.16,z);
  let first=0;
  for(let i=0;i<30*18;i++){
    if(i<150&&i%30===0){
      const unit=s.plan.units[i/30];
      s.live.set(++s.serial,unit);
      deployEnemy(s,unit,s.serial).h.animate(0);
    }
    step();
    if(shots&&!first)first=G.t;
  }
  assert.ok(first>1&&first<10&&shots>12);
  console.log('PASS opening contact',y>4?'roof':'north window',{first:first.toFixed(2),shots});
}

reset();stationColliders();
const team=[];
for(const lane of ['north','east','west']){
  for(const i of [0,1,2,3])team.push(spawn(lane,i));
}
const covered=team.filter(e=>e.spot?.box);
assert.ok(covered.length>=8);
assert.equal(new Set(covered.map(e=>e.spot)).size,covered.length);
const nav=approachMap(s),arrived=new Set(),entered=new Set();
for(let i=0;i<30*25;i++){
  step();
  for(const e of team){
    if(e.spot?.box&&!e.watch.bound&&e.state==='cover')arrived.add(e);
    if(Math.abs(e.h.pos.x)<29&&e.h.pos.z>-29)entered.add(e);
  }
}
assert.equal(approachMap(s),nav);
assert.ok(arrived.size>=9&&entered.size>=10&&shots>12);
console.log('PASS three approaches on the real station', {arrived:arrived.size,entered:entered.size,shots});

// An order is observed at the instant of an actual outgoing shot, then
// checked against movement in the next 1.45 s. Inspect both handoffs.
reset();stationColliders();
const section=[spawn('north',0),spawn('north',1,'pkm'),spawn('north',2,'smg')];
assert.deepEqual(section.map(e=>e.watch.duty),['point','support','flank']);
const order=section[0].watch.section;
assert.ok(section.every(e=>e.watch.section===order&&e.spot?.box));
assert.ok(Math.abs(section[2].spot.x-section[1].spot.x)>7);
let expiry=0,signal;
const bounds=[];
for(let i=0;i<30*14;i++){
  const before=shots;
  step();
  if(order.until>expiry){
    assert.ok(shots>before,'advance was ordered without covering fire');
    expiry=order.until;
    const a=section.find(e=>e.watch.id===order.gunner);
    const b=section.find(e=>e.watch.id===order.mover);
    assert.ok(a&&b&&a!==b);
    signal={a,b,from:a.h.pos.clone(),start:b.h.pos.clone()};
  }
  if(signal&&G.t>=expiry-.1){
    const {a,b,from,start}=signal;
    assert.ok(a.h.pos.distanceTo(from)<.2,'covering soldier abandoned his partner');
    const d=b.h.pos.distanceTo(start);
    if(d>2)bounds.push([a.watch.id,b.watch.id,+d.toFixed(2)]);
    signal=null;
  }
}
assert.ok(bounds.some(([a,b])=>bounds.some(([x,y])=>x===b&&y===a)));
console.log('PASS reciprocal covering fire and flank movement',bounds);

// Give the rifleman a route that would cross the player in open snow.
// He should abandon that route and use his weapon at a useful distance.
function encounter(gap,role='ak',wall=false){
  reset();G.groundFn=()=>0;
  P.pos.set(0,0,-8);P.eye.set(0,1.65,-8);P.chest.set(0,1.18,-8);
  if(wall)addBox(-2,0,-8.54,2,.92,-8.43);
  const e=spawn('north',0,role),h=e.h;
  h.pos.set(0,0,-8-gap);h.aim.set(0,0,1);h.yaw=Math.PI;h.firstPose=true;h.animate(.04);
  if(!e.jugg){
    e.takeSpot({x:0,z:-6,tier:2,lean:0,post:true},[{x:0,z:-6}]);
    e.watch.anchorWalk.copy(h.pos);
  }
  return e;
}
for(const gap of [1.45,2.8,6.5]){
  const e=encounter(gap);
  for(let i=0;i<30*9;i++){
    step();assert.ok(!e.mel&&e.h.pos.distanceTo(P.pos)>=gap-.1);
  }
  assert.ok(shots>=3&&e.h.pos.distanceTo(P.pos)>8);
}
for(const role of ['ak','jugg']){
  const blocked=encounter(.94,role,true);
  for(let i=0;i<60;i++){step();assert.ok(!blocked.mel);}
  const close=encounter(.94,role);
  step();assert.ok(close.mel?.tgt===P);
  addBox(-2,0,-8.54,2,.92,-8.43);
  step();assert.ok(!close.mel,'a fresh obstruction must cancel the swing');
}
const heavy=encounter(19,'jugg');
until(()=>heavy.watch.planted,8);
const brace=heavy.h.pos.clone(),before=shots;
assert.ok(brace.distanceTo(P.pos)>=8&&brace.distanceTo(P.pos)<=11);
for(let i=0;i<90;i++)step();
assert.ok(!heavy.mel&&heavy.h.pos.distanceTo(brace)<.1&&shots>=before+6);
console.log('PASS rifle spacing, defensive melee only, wall check and braced heavy fire');

const runner=encounter(27),from=runner.h.pos.clone();
const line=runner.h.j[J.Ne].clone().sub(P.eye).normalize();
for(let i=0;i<6;i++){s.nearShot(P.eye,line,35);step();}
assert.ok(runner.h.pos.distanceTo(from)<.1);
for(let i=0;i<24;i++){s.nearShot(P.eye,line,35);step();}
assert.ok(runner.h.pos.distanceTo(from)>1.4,'repeated near misses froze the runner');
console.log('PASS a running soldier checks his stride and resumes under fire');
