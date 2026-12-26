// Exercise the same camera ray, human capsules, mobile collider and DShK as the game.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
// The campaign's combat tables initialise the weapon module before using it.
import '../src/combat.js';
import {G,THREE as T,V3,mulberry32} from '../src/core.js';
import {TX} from '../src/mats.js';
import {initHumans,J} from '../src/humans.js';
import {T as train} from '../src/train.js';
import {fireDShK,WP} from '../src/weapon.js';
import {raycast} from '../src/physics.js';
import {traceBodies} from '../src/mobile-collision.js';
import {roadRig} from '../src/motor-vehicles.js';
import {releaseRig} from '../src/motor-kit.js';
import {spawnInterceptor} from '../src/ice-interceptor.js';

const ctx=new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)})},
  {get:(o,k)=>o[k]||(()=>({addColorStop(){}}))});
const asset=name=>readFileSync(new URL('../assets/'+name,import.meta.url),'utf8');
globalThis.Image=class {};
globalThis.window={__AVANIM:JSON.parse(asset('motion/anims.json')),
  __AV:Object.fromEntries(['mm01','mm03','mm04'].map(id=>[id,{mesh:asset('avatars/'+id+'.json')}]))};
globalThis.document={createElement:()=>({getContext:()=>ctx})};
TX.camoRU=TX.camoUS={map:null,normalMap:null,orm:null};
G.scene=new T.Scene();
G.camera=new T.PerspectiveCamera(67,16/9,.01,1200);
G.lvl=40; G.state='play'; G.groundFn=()=>0;
train.dshk={pitch:new T.Group(),muzzleLocal:V3()};
Object.assign(WP,{shotN:0,bloom:0,heat:0});
let bursts,blasts,damage;
G.fx={impact(){},muzzle(){},flash(){},smoke(){},debrisBurst(){},decal(){},
  explosion(){blasts++;},tracer(a,b){assert.ok(a.distanceTo(b)>1);bursts++;}};
Math.random=mulberry32(5082);
initHumans();
const baseline=roadRig('suv');
let sharedReleases=0;
baseline.group.traverse(o=>{
  o.geometry?.addEventListener('dispose',()=>sharedReleases++);
  o.material?.addEventListener('dispose',()=>sharedReleases++);
});
let handle,v;
function start(side=1){
  bursts=blasts=damage=0;
  G.s=700;G.v=24;G.camera.position.set(0,4.65,2);
  handle=spawnInterceptor(side,n=>{assert.ok(n>0);damage+=n;});
  v=G.sleds.find(o=>o.pos===handle.pos);
  assert.ok(v?.driver?.alive&&v.gunner?.alive&&v.collider);
  assert.ok(v.driver.av&&v.gunner.av);
  assert.equal(G.humans.length,2);assert.equal(v.kind,'suv');
  assert.ok(v.pos.z<=-70&&v.pos.z>=-100);
}
function tick(dt=1/60,x=0){
  G.t+=dt;G.frame++;G.dt=dt;G.s+=dt*G.v;G.camera.position.x=x;
  handle.update(dt,G.s,x);
  const old=handle.pos.clone();
  if(!handle.finished)v.update(dt);
  assert.ok(old.equals(handle.pos),'global vehicle loop double-stepped interceptor');
  for(const h of G.humans){
    h.update(dt);
    assert.ok(h.j.every(p=>Number.isFinite(p.lengthSq())));
  }
}
function finish(){
  handle.dispose();handle.dispose();handle.update(.25,0,0);
  assert.ok(handle.finished);assert.ok(!v.collider&&!v.group.parent);
  assert.ok(!G.sleds.includes(v));assert.equal(G.humans.length,0);
  assert.equal(sharedReleases,0,'shared SUV model was disposed');
  assert.equal(traceBodies(v.pos.clone().add(V3(0,5,0)),V3(0,-1,0),8),null);
}
function fire(point,ent,zone){
  G.camera.lookAt(point);G.camera.updateMatrixWorld();
  const hit=raycast(G.camera.position,G.camera.getWorldDirection(V3()),900,null,{noCorpse:true,factionSkip:'us'});
  assert.ok(hit?.ent===ent,'expected '+zone+' but hit '+(hit?.zone||hit?.part));
  if(zone)assert.equal(hit.zone,zone);
  const rng=Math.random;
  try{Math.random=()=>0;fireDShK({addShake(){},recoil(){}});}finally{Math.random=rng;}
}

for(const side of [-1,1]){
  start(side);
  const first=v.rig.wheels.instanceMatrix.array.slice();
  const frozen=v.pos.clone();handle.update(0,G.s,0);assert.ok(v.pos.equals(frozen));
  let closest=Infinity;
  for(let i=0;i<320&&!handle.finished;i++){
    G.v=24+3*Math.sin(i*.07);
    tick(.05,side*5);
    assert.ok(side*v.pos.x>=7.9&&side*v.pos.x<=12.6);
    if(!v.retreat)closest=Math.min(closest,-v.pos.z);
    if(Math.abs(v.pos.z)<5)assert.ok(Math.abs(v.pos.x-side*5)>3.8);
    if(i===60)assert.notDeepEqual(v.rig.wheels.instanceMatrix.array,first);
  }
  assert.ok(closest>=12&&closest<=21,'closest z '+closest);
  assert.ok(handle.finished&&bursts>=6&&damage>0&&damage<=12&&blasts===0);
  finish();
}
console.log('PASS 21–27 m/s, both flanks, steering, bursts, damage limit, automatic withdrawal');

for(const side of [-1,1]){
  start(side);
  for(let i=0;i<120;i++)tick(.05);
  fire(v.gunner.j[J.Hc],v.gunner);
  assert.ok(!v.gunner.alive&&v.driver.alive&&!v.dead);
  tick(.05);tick(.05);tick(.05);
  const last=damage;
  for(let i=0;i<24;i++)tick(.05);
  assert.equal(damage,last);
  fire(v.driver.j[J.Hc],v.driver);
  assert.ok(v.dead&&!v.driver.alive&&blasts===1);
  const p=v.pos.clone(),yaw=v.yaw;
  for(let i=0;i<12;i++)tick(.05);
  assert.ok(!handle.finished&&v.pos.z>p.z&&Math.abs(v.yaw-yaw)>.1);
  for(let i=0;i<180&&!handle.finished;i++)tick(.05,side*5);
  assert.ok(handle.finished);assert.equal(blasts,1);
  finish();
}
console.log('PASS mounted DShK hits both crew, silences the gun and sends a wreck sliding clear');

for(const side of [-1,1]){
  start(side);
  for(let i=0;i<125;i++)tick(.05);
  fire(v.group.localToWorld(V3(-side*.967,.28,1.62)),v,'wheel');
  assert.ok(v.dead&&blasts===1);finish();
}
start();
for(let i=0;i<120;i++)tick(.05);
for(let i=0;i<9&&!v.dead;i++)fire(v.group.localToWorld(V3(.07,.9,2.4)),v,'spare');
assert.ok(v.dead&&blasts===1);
finish();
console.log('PASS live wheel and hull hit zones, no shared material or geometry disposal');

const sled={pos:V3(10,0,-24),vel:V3(),side:1};
G.sleds.push(sled);
start();
for(let i=0;i<235;i++){
  tick(.05);
  const p=v.pos;
  assert.ok(Math.abs(p.z-sled.pos.z)>4.6||Math.abs(p.x-sled.pos.x)>1.85,'swept into snowmobile');
}
v.remove();finish();
assert.equal(G.sleds.length,1);assert.equal(G.sleds[0],sled);
releaseRig(baseline);
console.log('PASS mixed traffic, global cleanup and idempotent disposal');
