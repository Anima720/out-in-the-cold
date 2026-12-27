// Run with node tools/test_watch_hostiles.mjs. Exercise the actual rigs,
// collision, raiders, projectiles and wave tickets without a WebGL context.
import { createHostiles } from '../src/watch-hostiles.js';
import assert from 'node:assert/strict';
import { G, THREE as T, V3, mulberry32, reseed } from '../src/core.js';
import { TX, M } from '../src/mats.js';
import { W } from '../src/world.js';
import { initTrees, TREE } from '../src/trees.js';
import { S, ground5, buildStation, stationColliders } from '../src/station.js';
import { P } from '../src/player.js';
import { J, initHumans, clearHumans } from '../src/humans.js';
import { addBox, raycast } from '../src/physics.js';
import { insideBody, landingLift, travelBlocked } from '../src/mobile-collision.js';
import { fireRocket, updateRockets } from '../src/vehicles.js';
import { createRun, advance, resolveEnemy } from '../src/survival-rules.js';
import { clearSquad, sendTeam, updateField } from '../src/survival-field.js';
import { createAirWing } from '../src/wing.js';

const ctx=new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)})},
  {get:(o,key)=>o[key]??(()=>({addColorStop(){}}))});
globalThis.document={createElement:()=>({getContext:()=>ctx})};
globalThis.window={};
Math.random=mulberry32(418);reseed(111);
G.scene=new T.Scene();G.camera=new T.PerspectiveCamera();
G.state='play';G.lvl=5;G.groundFn=ground5;
const noop=()=>{};
let hits=0,explosions=0;
G.fx=new Proxy({embers:{feed:noop},alpha:{spawn:noop},add:{spawn:noop},explosion:()=>explosions++},
  {get:(o,key)=>o[key]??noop});
TX.camoRU=TX.camoUS={map:null,normalMap:null,orm:null};
M.pWhite=new T.MeshStandardMaterial();
initHumans();
P.damage=amount=>{hits+=amount;};P.addShake=noop;
let s;
function start(kind,lane='west',passengers=0){
  if(s){clearSquad(s);s.hostiles.dispose();clearHumans();}
  G.enemies.length=G.boxes.length=G.rockets.length=0;
  hits=explosions=0;
  S.cover=[{x:-10,z:-21,tier:2},{x:6,z:-8,tier:2},{x:0,z:-36,tier:0}];
  P.pos.set(0,.1,-6);P.eye.set(0,1.7,-6);P.chest.set(0,1.1,-6);P.alive=true;
  s=G.survival=createRun();
  const unit={role:kind,lane,bounty:160,gap:.71,team:1,slot:0,vehicle:true};
  const infantry={...unit,role:'ak',vehicle:false,bounty:40};
  s.plan.units=[unit,...Array(passengers).fill(infantry)];
  s.phase='combat';s.wave=5;s.serial=s.sent=1;s.live.set(1,unit);
  s.hostiles=createHostiles(s);
  return s.hostiles.spawn(unit,1);
}
function step(t,dt=1/60){
  for(let i=0;i<Math.round(t/dt);i++){
    G.frame++;G.t+=dt;G.dt=dt;
    s.time+=dt;s.hostiles.update(dt);
    for(const h of G.humans)if(h.alive&&!h.removed)h.animate(dt);
    updateField(s,dt);
  }
}

// Bullets use the actual glazing callback and the animated driver's capsule.
// A driver does not pay twice when his inert vehicle is destroyed afterwards.
for(const kind of ['suv','truck'])for(const lane of ['west','east','north']){
  const v=start(kind,lane,2);
  assert.equal(s.sent,3);assert.equal(s.live.size,3);
  const cash=s.money;
  step(1);
  const h=v.driver.h;
  const origin=V3(0,kind==='truck'?2.54:1.65,-9).applyMatrix4(v.group.matrixWorld);
  const dir=V3().subVectors(h.j[J.Hc],origin).normalize();
  const hit=raycast(origin,dir,40);
  assert.equal(hit?.ent===h,true,'windshield must expose seated driver');
  assert.equal(hit.part,'head');
  assert.ok(h.hurt(65,dir,hit.part,hit.joint,{point:hit.point}));
  assert.ok(h.inTransport&&v.rig.fractures?.length&&v.braking);
  assert.equal(s.kills,1);assert.equal(s.live.size,2);assert.equal(s.money-cash,160);
  const initial=v.pos.clone(),heading=v.yaw;
  step(.58);assert.equal(v.state,'skid');
  step(5.5);
  assert.ok(v.arrived&&v.v===0&&initial.distanceTo(v.pos)>6&&initial.distanceTo(v.pos)<19);
  assert.ok(Math.abs(v.yaw-heading)>.05,'disabled car did not veer');
  assert.equal(G.enemies.length,2);
  assert.ok(G.enemies.every(e=>e.active&&!e.ride&&!e.h.inTransport&&!e.h.sit&&!e.h.noCrowd&&e.h.alive));
  assert.equal(s.hostiles.targets.length,0);
  for(const r of G.enemies)r.h.pos.set(0,1,0);
  // Move their actual capsules as well, beyond the secondary blast radius.
  step(.1);
  v.hurt(4000,null,'body',0,{support:true});
  assert.equal(s.kills,1);assert.equal(s.money-cash,160);assert.equal(s.live.size,2);
}
console.log('PASS six windshield shots, driver credit, coast, steering and passenger handover');

for(const kind of ['suv','truck']){
  const v=start(kind,'west',2);
  const count=s.live.size,cash=s.money;
  step(1);
  s.hostiles.strike(v.target.h.pos,2.4,3800);
  assert.ok(v.dead&&!v.crashing);assert.equal(s.live.size,0);
  assert.equal(s.kills,count);assert.equal(s.supportKills,count);
  assert.equal(s.money-cash,120);
  s.hostiles.strike(v.target.h.pos,6,3800);
  assert.equal(s.kills,count);assert.ok(!s.supporting);
  advance(s,1/60,false,noop);
  assert.equal(s.phase,'prepare');
  for(const [live,burnt] of v.rig.burnt){
    assert.notEqual(live,burnt);
    assert.equal(live.onBeforeCompile,burnt.onBeforeCompile);
    assert.equal(live.customProgramCacheKey(),burnt.customProgramCacheKey());
  }
  const materials=[...v.rig.burnt.values()];
  let released=0;
  for(const m of materials)m.addEventListener('dispose',()=>released++);
  step(10.2);assert.ok(v.removed&&!v.collider&&!v.group.parent);
  assert.equal(released,materials.length);
  s.hostiles.dispose();s.hostiles.dispose();assert.equal(released,materials.length);
}
{
  const v=start('truck','west',3);
  addBox(-65,-2,-21,-64,20,-7);
  step(3);
  assert.ok(v.arrived&&v.pos.x< -68,'transport must stop before the obstruction');
  step(6);
  assert.ok(G.enemies.every(e=>e.h.alive&&!e.ride&&e.active));
  assert.equal(s.live.size,4);
}
{
  const v=start('truck','north',3);
  step(7.98);
  assert.equal(v.arrived,true);
  v.hurt(1900,null,'body',0,{projectile:{owner:'player'}});
  step(2.6);
  assert.ok(G.enemies.every(e=>!e.ride&&e.active),'soldier remained in destroyed vehicle');
  assert.equal(s.live.size+s.kills,4);
}
console.log('PASS vehicle ticket, chained blast, blocked road, wreck during unloading and release');

// Shoot production wheel, power pack, turret and boom hit volumes.
function surfaceHit(v,local,dir,amount,zone,options={}){
  const m=v.group.matrixWorld;
  const o=V3(...local).applyMatrix4(m),d=V3(...dir).transformDirection(m);
  const hit=v.rayTest(o,d,18);
  assert.equal(hit?.zone,zone,v.kind+' '+hit?.zone+' expected '+zone);
  v.hurt(amount,d,hit.part,0,{...options,point:hit.point,zone:hit.zone,bullet:true});
}
for(const type of ['truck','suv']){
  const v=start(type,'west',2);step(1.24);
  const z=v.rig.layout.axles[0];
  surfaceHit(v,[4,.21,z],[-1,0,0],26,'wheel');
  step(.18);
  assert.ok(v.faults.drive<.75&&v.rig.flats.size===1&&v.rig.flats.has(1));
  const matrix=new T.Matrix4();v.rig.wheels.getMatrixAt(1,matrix);
  assert.ok(Math.abs(matrix.determinant()-.72)<.001);
  surfaceHit(v,[0,type==='truck'?1.54:.89,-7],[0,0,1],153,type==='truck'?'bonnet':'frame');
  assert.ok(v.braking&&v.faults.burn&&!v.dead);
  step(6.1);
  assert.ok(v.arrived&&!v.dead&&G.enemies.every(r=>!r.ride&&r.h.alive));
  assert.equal(s.live.size,3);
  // Simulate the dismounted soldiers clearing the danger zone.
  for(const e of G.enemies)e.h.pos.copy(P.pos);
  step(4);
  assert.ok(v.dead&&v.cooked);assert.equal(s.live.size,3);assert.equal(s.kills,0);
}
{
  const v=start('btr');step(6);
  surfaceHit(v,[5,2.65,-.7],[-1,0,0],1500,'armor',{projectile:{}});
  const shots=v.fired||0;
  step(2.4);
  assert.ok(v.faults.turret&&v.faults.breakTime>0&&!v.lock);
  assert.equal(v.fired||0,shots);
  step(1.6);assert.equal(v.faults.breakTime,0);
  surfaceHit(v,[0,1.5,7],[0,0,-1],1500,'armor',{projectile:{}});
  assert.ok(v.faults.drive<.5&&v.impacts===2&&v.hp===3000);
}
{
  const v=start('hind','east');step(6);
  surfaceHit(v,[4,.85,5],[-1,0,0],360,'boom');
  step(1);
  assert.ok(v.faults.rudder&&v.state==='break'&&!v.lock);
  step(4);assert.equal(v.state,'strafe');
}
console.log('PASS tyre squeeze, emergency exit, delayed ignition, turret recovery, motor hit and tail failure');

function direct(v){
  const point=v.target.h.pos;
  const origin=V3(v.air?12:8,v.air?.4:1.53,0).applyMatrix4(v.group.matrixWorld);
  const rocket=fireRocket(origin,V3().subVectors(point,origin).normalize(),{owner:'player',speed:62});
  for(let i=0;i<20&&G.rockets.length;i++){
    step(1/60);updateRockets(1/60);
  }
  assert.equal(G.rockets.length,0);
  return rocket;
}
{
  const v=start('btr','north');step(6);
  assert.ok(v.driver===null&&v.cabDriver?.sit);
  assert.equal(v.maxHp,6000);
  for(let i=1;i<=3;i++){
    const r=direct(v);
    assert.ok(v.active&&v.rig.impact.visible);
    assert.equal(v.hp,6000-1500*i);
    v.hurt(1500,null,'body',0,{heavy:true,projectile:r});
    assert.equal(v.impacts,i);assert.equal(v.hp,6000-1500*i);
    assert.equal(v.target.h.hp,v.hp);assert.equal(s.kills,0);
    step(3.1); // empty reload plus time to aim at the moving hull
    assert.ok(v.active,'BTR withdrew during the RPG reload');
  }
  direct(v);
  assert.ok(v.dead&&v.impacts===4&&v.hp===0&&!v.cabDriver);
  assert.equal(s.kills,1);assert.equal(s.live.size,0);
  step(10.3);assert.ok(v.removed&&v.collider===null);
}
// Use an actual hull point. Only a heavy bomb or a naval round should
// defeat an intact BTR with one hit. Reward only the lethal round.
for(const [kind,payload,radius,power,contact,count] of [
  ['btr','bomb',7.5,500,2500,3],['btr','pass',12.5,640,3200,2],
  ['btr','rocket',10.2,453,1812,4],['btr','bomb',21,1250,6250,1],
  ['btr','shell',17.6,980,4410,2],['btr','shell',14.6,1480,6660,1],
  ['btr','field',8.2,480,960,7],['hind','rocket',10.2,453,453,7],
  ['hind','gun',4.8,148,148,19],['hind','shell',17.6,980,1470,2]
]){
  const v=start(kind,'east');step(2);
  const aim=v.collider.parts[0].center.clone();
  const strike=()=>s.hostiles.strike(aim,radius,power,true,payload);
  for(let i=1;i<count;i++){
    strike();
    assert.equal(v.hp,v.maxHp-i*contact);
    assert.ok(v.active&&s.live.size===1&&s.kills===0&&s.money===200);
  }
  strike();
  assert.ok((v.dead||v.crashing)&&v.hp===0&&v.bySupport&&s.live.size===0,payload);
  strike();
  assert.deepEqual([s.kills,s.supportKills,s.money],[1,1,280]);
}
{
  const v=start('btr');step(4);
  const aim=v.target.h.pos.clone();
  for(const [r,d] of [[2.4,70],[4.8,148],[8.7,336]]){
    s.hostiles.strike(aim,r,d,true,'gun');
    assert.ok(v.active&&v.hp>0);
  }
  const prev=v.hp;
  s.hostiles.strike(aim.clone().add(V3(0,0,11)),21,1250,true,'bomb');
  assert.ok(v.active&&v.hp>prev-1250&&v.hp<prev);
  s.hostiles.strike(aim,7.5,365,false,'bomb');
  assert.ok(v.active&&v.hp>0&&!s.kills);
}
for(const [lane,delay] of [['east',.1],['north',2.8],['west',6.8]]){
  const v=start('btr',lane,3);step(delay);
  const wing=s.wing=createAirWing({scene:G.scene,camera:G.camera,groundY:ground5,
    strike:(p,r,power,payload)=>s.hostiles.strike(p,r,power,true,payload),random:mulberry32(72)});
  assert.ok(wing.callStrike(v.target.h.pos,v));
  for(let j=0;j<320;j++){step(1/60);wing.update(1/60);}
  assert.ok(v.active&&v.hp>0&&v.hp<3600,lane+' '+delay+' '+v.hp);
  assert.deepEqual([s.kills,s.supportKills,s.money],[0,0,200]);
  wing.dispose();
}
console.log('PASS weapon-specific contact damage, single reward, edge splash and moving BTR tracking');
{
  const v=start('hind','east');step(7);
  assert.equal(v.maxHp,2800);
  const r=direct(v);
  v.hurt(1700,null,'body',0,{heavy:true,projectile:r});
  assert.ok(v.active&&!v.crashing&&v.hp===1100&&s.kills===0);
  step(4.5); // reload and reacquire the turning gunship
  assert.ok(v.active,'Mi-24 left before a second shot');
  direct(v);
  const altitude=v.pos.y,heading=v.yaw;
  assert.ok(v.crashing&&!v.dead&&v.hp===0);
  assert.equal(s.live.size,0);assert.equal(s.kills,1);
  assert.equal(s.hostiles.targets.length,0);
  step(.54);
  assert.ok(v.crashing&&v.pos.y<altitude&&Math.abs(v.yaw-heading)>.14);
  step(3.7);assert.ok(v.crashing&&Math.abs(v.yaw-heading)>Math.PI);
  step(3.25);assert.ok(Math.hypot(v.pos.x,v.pos.z)>55);
  assert.ok(v.dead&&!v.crashing&&v.state==='wreck'&&explosions>=2);
  assert.ok(Math.abs(landingLift(v,ground5))<.02,'wreck suspended in air');
  step(11);assert.ok(v.removed&&!v.collider&&!v.group.parent);
}
console.log('PASS four real RPG hits on BTR, two on Mi-24, duplicate rejection and descent');

for(const kind of ['btr','hind'])for(const mode of ['air','turret','cover','wall','soldier']){
  const v=start(kind,'north',2);
  s.wing={};s.sentries=[];s.covers=[];
  const victim={pos:V3(31,36,-5),alive:true,hp:1600,dispose:noop,remove:noop,
    hurt(d){assert.ok(d>0&&d<=23);this.hp-=d;}};
  if(mode==='wall')addBox(-200,-9,-14,200,57,-13);
  if(mode==='air')s.wing.helo=victim;
  if(mode==='turret'||mode==='cover'){
    victim.box=addBox(-8,.1,-17,-6,2,-15);victim.pos.set(-7,.5,-16);
    (mode==='turret'?s.sentries:s.covers).push(victim);
  }
  if(mode==='soldier'){
    victim.pos.set(-7,.1,-14);victim.j=[];victim.j[J.Ne]=V3(-7,1.43,-14);
    s.squad=[{h:victim}];
  }
  if(mode==='cover'||mode==='soldier')G.sortie={};
  step(v.activeAt);
  assert.ok(!v.fired&&victim.hp===1600&&hits===0,'no attack during entry warning');
  step(8.5);G.sortie=null;
  if(mode==='wall'){
    assert.ok(!v.fired&&hits===0,'shot through wall');
  }else{
    assert.equal(v.lock?.type,mode);
    assert.ok(v.fired>0&&victim.hp<1600&&victim.hp>=1100&&hits===0);
  }
}
for(const kind of ['btr','hind']){
  const v=start(kind),cash=s.money;
  step((v.air?14:16)-.2);
  assert.ok(v.active&&s.live.size===1);
  step(107,.05);
  assert.ok(v.active&&s.live.has(1)&&s.hostiles.targets.length===1&&v.collider);
  assert.ok(v.pos.length()<90&&v.state!=='withdraw');
  assert.equal(s.kills,0);assert.equal(s.money,cash);
  advance(s,1/60,true,noop);
  assert.equal(s.phase,'combat');
  assert.equal(s.cleared,0,'an ignored wave must not pay');
  v.hurt(1e5,null,'body',0,{support:true});
  assert.equal(s.kills,1);assert.equal(s.live.size,0);
  advance(s,1/60,false,noop);
  assert.equal(s.phase,'prepare');
  step(14);
  assert.ok(v.removed&&!v.collider);
}
{
  const v=start('btr'),pos=v.pos.clone();
  s.hostiles.pause();
  step(5);s.hostiles.strike(v.target.h.pos,12,9000);
  assert.ok(v.pos.equals(pos)&&v.hp===v.maxHp);
  s.hostiles.dispose();s.hostiles.dispose();
  assert.ok(v.removed&&s.hostiles.active.length===0&&s.hostiles.targets.length===0);
}
console.log('PASS warning window, four friendly target types, wall occlusion, indefinite patrol and pause');

// Use both live controllers. A line of sight to a target's centre has to
// ignore its own hull, while a third party in front must still stop a shot.
for(const kind of ['btr','hind']){
  const v=start(kind,'north',1);
  let attacks=0;
  const wing=s.wing=createAirWing({scene:G.scene,camera:G.camera,getTargets:()=>s.hostiles.targets,
    strike:(p,r,damage)=>{attacks++;s.hostiles.strike(p,r,damage);},groundY:ground5,random:mulberry32(445)});
  assert.ok(wing.callHelo());
  const helo=wing.helo;
  for(let j=0;j<60*24;j++){step(1/60);wing.update(1/60);}
  assert.ok(attacks>0&&v.hp<v.maxHp,'escort failed to fire through target proxy');
  assert.ok(helo.hp>0&&helo.hp<helo.maxHp&&v.fired>0,'enemy failed to engage escort');
  if(v.air){
    assert.ok(v.active&&v.hp>0,'escort downed Mi-24 too quickly');
    for(let j=0;j<60*8&&v.active;j++){step(1/60);wing.update(1/60);}
    step(7.5);assert.ok(v.dead&&s.kills===1&&s.supportKills===1);
  }
  wing.dispose();
}
console.log('PASS two-way combat between live air support and BTR or Mi-24');

// Fast-forward the dispatch queue. Remove foot teams immediately and
// neutralise transports with everyone aboard to expose duplicate tickets.
s.hostiles.dispose();clearHumans();
G.enemies.length=G.boxes.length=G.rockets.length=0;
s=G.survival=createRun();s.hostiles=createHostiles(s);
let expected=0,vehicles=0;
function deploy(unit,id){
  if(!unit.vehicle){resolveEnemy(s,id,'kill');return;}
  const v=s.hostiles.spawn(unit,id);
  assert.ok(v);vehicles++;
  if(v.pax)assert.ok(v.pax.length>1,'no passengers in light column');
}
for(let n=1;n<=25;n++){
  expected+=s.plan.units.length;
  for(let j=0;j<900&&s.cleared<n;j++){
    G.t+=.05;G.frame++;
    s.hostiles.update(.05);updateField(s,.05);
    for(const v of [...s.hostiles.active])if(v.t>.87)v.hurt(v.maxHp,null,'body',0,{support:true});
    advance(s,.05,true,deploy);
    assert.ok(s.live.size<=s.plan.cap);
  }
  assert.equal(s.cleared,n);assert.equal(s.kills,expected);
}
assert.ok(vehicles>=24);
console.log('PASS 25 consecutive wave queues',{vehicles,tickets:expected});

// Use the real radar station geometry and collision setup with flat test materials.
const tex=new T.DataTexture();
TX.bark={map:tex,normalMap:tex,orm:tex};
ctx.getImageData=(x,y,w,h)=>ctx.createImageData(w,h);initTrees();
TREE.distant=TREE.geo.map(tree=>({crown:tree.crown,mat:TREE.mat}));
for(const key of ['wood','pWhite','steel','rock','snow','concrete','rubber','dark','pGrey','paint','glass','tarp','tin','sand','black','charcoal','gauge']){
 M[key]=new T.MeshStandardMaterial({map:tex,normalMap:tex});
}
W.mat={snow:M.snow,rock:M.rock,scrub:M.wood};
W.geo={rock:new T.DodecahedronGeometry(1),scrub:new T.BoxGeometry()};

buildStation();

const stationCover=S.cover;
assert.ok(S.cols.length>100);
for(const kind of ['suv','truck','btr','hind'])for(const lane of ['west','east','north']){
  const v=start(kind,lane,3);S.cover=stationCover;stationColliders();
  P.pos.set(0,4.35,-3);P.eye.set(0,5.95,-3);P.chest.set(0,5.43,-3);
  for(let j=0;j<120;j++){
    step(.1);
    assert.ok(!travelBlocked(v),'station obstacle '+kind+' '+lane);
    assert.ok(Math.abs(v.pos.x)>5,'crossed friendly entry lane');
  }
  if(v.air||kind==='btr')assert.ok(v.fired>0,'no line of sight to roof');
  else{
    assert.ok(v.arrived&&Math.abs(v.s-v.L)<.05,'did not reach dismount point');
    assert.ok(G.enemies.every(e=>!e.ride&&!e.h.sit&&e.active),'passenger on board');
  }
}
console.log('PASS production station colliders, three approaches and protected central relief lane');
for(const [lane,kind,friend] of [
  ['north','truck','bike'],['west','suv','suv'],['east','truck','suv'],['east','btr','bike'],['north','suv','heli']
]){
  const v=start(kind,lane,2);S.cover=stationCover;stationColliders();
  assert.ok(sendTeam(s,2,friend));
  const transport=s.transports[0];
  for(let j=0;j<130;j++){
    step(.1);
    assert.ok(!travelBlocked(v));
    if(transport.collider)assert.ok(!travelBlocked(transport));
    if(transport.pos)assert.ok(transport.pos.distanceTo(v.pos)>10);
  }
  assert.equal(s.transports.length,0);
}
for(const kind of ['suv','truck'])for(const lane of ['west','east','north']){
  for(const t of [.02,.74,1.37,1.91,2.28,2.68,3.27,3.93,4.32,4.81,5.34,5.76,6.14]){
    const v=start(kind,lane,3);S.cover=stationCover;stationColliders();
    step(t,1/30);
    const h=v.driver.h;
    if(!h.sit)continue;
    h.hurt(200,V3(1,0,.2),'head',J.Hc);
    step(7,1/30);
    for(const e of G.enemies){
      assert.ok(e.active&&!e.ride);
      const {x,y,z}=e.h.pos;
      assert.ok(!insideBody(x,z,.29,y+.24,y+1.63));
      assert.ok(!G.boxes.some(b=>b.enabled&&!b.inv&&b.min.y<y+1.7&&b.max.y>y+.24&&
        x>b.min.x-.31&&x<b.max.x+.31&&z>b.min.z-.31&&z<b.max.z+.31));
    }
  }
}
clearSquad(s);s.hostiles.dispose();clearHumans();
console.log('PASS concurrent friendly convoys and emergency dismount clearance');
