// Real characters, flight rigs, mobile poses, collision, shots, melee and explosions.
import assert from 'node:assert/strict';
import {AI,enemyFire,enemyMelee,shootAt,shootAtPlayer} from '../src/combat.js';
import {scanContact} from '../src/contact.js';
import {G,THREE,V3,mulberry32,reseed} from '../src/core.js';
import {P} from '../src/player.js';
import {TX} from '../src/mats.js';
import {J,MS,initHumans,clearHumans,updateHumans} from '../src/humans.js';
import {S,ground5,stationTerrain} from '../src/station.js';
import {addBox,los,raycast,rayGround,supportAt,moveChar} from '../src/physics.js';
import {insideBody} from '../src/mobile-collision.js';
import {buildCover,canBuildCover} from '../src/relief-cover.js';
import {deploySentry} from '../src/watch-sentry.js';
import {engage} from '../src/watch-hostiles-fire.js';
import {RidgeView} from '../src/atmosphere.js';
import {PP} from '../src/post.js';
import {Mate,updateAI} from '../src/ai.js';
import {explodeAt} from '../src/vehicles.js';
import {updateCrowd} from '../src/crowd.js';
import {createRun,advance,wavePlan} from '../src/survival-rules.js';
import {deployEnemy,sendTeam,takeWatch,updateField,clearSquad} from '../src/survival-field.js';

const ctx=new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)})},
  {get:(o,k)=>o[k]||(()=>({addColorStop(){}}))});
globalThis.window={};globalThis.document={createElement:()=>({getContext:()=>ctx})};
TX.camoRU=TX.camoUS={map:null,normalMap:null,orm:null};
G.scene=new THREE.Scene();G.camera=new THREE.PerspectiveCamera();G.groundFn=()=>0;G.lvl=5;G.state='play';
G.fx={smoke(){},impact(){},explosion(){},muzzle(){},flash(){},decal(){},tracer(){},bloodPool(){}};
initHumans();
const dt=.04;
let s;
function reset(seed=8311){
  if(s)clearSquad(s);
  clearHumans();G.boxes.length=G.enemies.length=G.mates.length=0;
  G.resetCombat();G.order=null;G.t=0;G.dt=dt;G.frame=0;
  Math.random=mulberry32(seed);reseed(seed-7970);
  P.pos.set(0,.15,1);P.eye.set(0,1.76,1);P.chest.set(0,1.35,1);
  P.enabled=true;P.alive=true;P.god=true;P.vel.set(0,0,0);P.grounded=true;
  S.cover=[{x:0,z:-39,tier:0}];AI.forceDown=0;
  s=G.survival=createRun();
}
function station(){
  // Actual station footprint, north window, rear door, generator, stairs,
  // the two sandbag lines and forward barriers. No teleport through a wall.
  for(const b of [
    [-8.2,-.2,-5.2,8.2,.15,5.2],[-8,0,-5,8,1,-4.7],
    [-8,1,-5,-1,4,-4.7],[1,1,-5,8,4,-4.7],
    [-8,0,-4.7,-7.7,4,4.7],[7.7,0,-4.7,8,4,4.7],
    [-8,0,4.7,-1,4,5],[1,0,4.7,8,4,5],[8,0,-4.7,9.7,4,3.6],
    [-11.5,0,-1.2,-9.2,2,1.1],[-6.2,0,-7.6,-1.8,1,-6.9],
    [1.8,0,-7.6,6.2,1,-6.9],[-4.5,0,-17.3,-2.5,.95,-16.7],
    [2,0,-15.3,4,.95,-14.7],[2.2,.15,1.2,4.4,.95,2.6]
  ])addBox(...b);
}
function step(){
  G.t+=dt;G.frame++;
  updateField(s,dt);
  for(const m of G.mates)m.update(dt);
  updateCrowd(dt);
  for(const h of G.humans)h.update(dt);
}
function go(seconds){for(let i=0;i<Math.ceil(seconds/dt);i++)step();}
function foe(x,z){
  const unit={role:'ak',slot:0,team:0,lane:'north',bounty:40};
  s.phase='combat';s.wave=1;s.live.set(++s.serial,unit);
  const e=deployEnemy(s,unit,s.serial);
  e.h.pos.set(x,0,z);e.h.aim.set(0,0,1);e.h.yaw=Math.PI;e.h.update(dt);
  return e;
}
reset();station();
for(let i=0;i<3;i++)assert.ok(sendTeam(s,2,'heli'));
assert.equal(sendTeam(s,2),false);
assert.equal(s.squad.length,6);
assert.equal(new Set(s.squad.map(m=>m.squadId)).size,6);
assert.ok(s.squad.every(m=>m.h.slot>=0&&m.h.alive&&!m.h.invuln&&m.duty==='aboard'&&m.h.sit));
assert.equal(s.transports.length,1);
const aircraft=s.transports[0].group,blade=aircraft.userData.rotor;
const initial=aircraft.position.clone();
const done=takeWatch(s,20);assert.equal(typeof done,'function');assert.equal(G.mates.length,6);
go(1);assert.ok(aircraft.position.distanceTo(initial)>10&&blade.rotation.y!==0);
done();assert.equal(G.mates.length,6);
const seen=new Set();
const lighting=aircraft.getObjectByName('Cabin lamps');
assert.ok(lighting&&lighting.material.transparent);
let lampsDisposed=0,lit=false,wash=0;
lighting.material.addEventListener('dispose',()=>lampsDisposed++);
G.fx.smoke=()=>wash++;
for(let i=0;i<375;i++){
  step();
  const pools=G.scene.getObjectByName('Rope floodlights');
  if(pools?.visible&&pools.children.length>=4){
    lit=true;
    assert.equal(G.scene.getObjectByProperty('isLight',true),undefined,'added a new light permutation');
  }
  for(const m of s.squad){
    if(m.duty==='rope'){assert.ok(m.h.grips&&!m.h.sit);seen.add(m);}
    assert.ok(m.h.j.every(p=>Number.isFinite(p.lengthSq())));
    if(m.duty!=='aboard'&&m.duty!=='rope')assert.ok(m.h.pos.y<.7);
  }
}
assert.equal(seen.size,6);
assert.equal(s.transports.length,0);
assert.ok(!aircraft.parent);
assert.ok(lit&&wash>100&&wash<350);
assert.equal(lampsDisposed,1);
assert.equal(G.scene.getObjectByName('Rope floodlights'),undefined);
G.fx.smoke=()=>{};
assert.ok(s.squad.every(m=>!m.h.sit&&!m.h.grips&&!m.h.noCrowd&&m.goal));
assert.equal(new Set(s.squad.map(m=>m.goal)).size,6);
for(const m of s.squad)for(const n of s.squad)if(m!==n)
  assert.ok(m.h.pos.distanceTo(n.h.pos)>.57,'reinforcements stacked after landing');
console.log('PASS six passengers, rotor motion, two ropes, independent landing and real cover');

const wounded=s.squad.find(m=>m.h.pos.z< -5.3);
assert.ok(wounded);
wounded.h.hurt(78,V3(0,0,1),'torso',J.P,{bullet:true});
let doorway=false;
for(let i=0;i<700;i++){
  const p=wounded.h.pos,old=p.clone();step();
  if(Math.abs(p.x)<1&&p.z>4.55&&p.z<5.35)doorway=true;
  assert.ok(p.distanceTo(old)<.42,'a wounded soldier moved through a wall');
  if(wounded.duty==='shelter')break;
}
assert.ok(doorway&&wounded.duty==='shelter'&&Math.abs(wounded.h.pos.x)<7.4&&Math.abs(wounded.h.pos.z)<4.5);
assert.ok(wounded.h.hp<=22);
console.log('PASS a wounded soldier routes around the walls and enters through the rear door');
go(15);
assert.ok(wounded.h.hp>=80&&!wounded.wounded&&wounded.duty!=='shelter'&&wounded.duty!=='recover');
assert.notEqual(wounded.goal.kind,'shelter');
console.log('PASS protected rest restores health and returns a soldier to duty');

reset();station();
const end=takeWatch(s,20);assert.ok(end);go(7);end();
const survivor=s.squad[0];
assert.equal(s.squad.length,2);
const e=foe(survivor.h.pos.x,survivor.h.pos.z-3);
const target=scanContact(e,dt,e.h.j[J.Hc],55,null,true);
assert.ok(target&&target.foot.distanceTo(survivor.h.pos)<.01);
const muzzle=e.h.pos.clone().add(V3(0,1.35,.25));
const {x,z}=survivor.h.pos;
addBox(x-2,0,z-1.8,x+2,3,z-1.6);
assert.equal(enemyFire(e,muzzle,3),null,'cached sighting let a burst through cover');
assert.equal(survivor.h.hp,100);
G.boxes.pop();
for(let i=0;i<75&&survivor.h.alive;i++)enemyFire(e,muzzle,3);
assert.ok(!survivor.h.alive&&survivor.h.hp<=0);
step();assert.equal(s.squad.length,1);
assert.ok(sendTeam(s,1));assert.equal(s.squad.length,2);
const other=s.squad.find(m=>!m.h.sit);
e.h.pos.copy(other.h.pos).add(V3(0,0,-.9));e.h.update(dt);
assert.ok(enemyMelee(e,dt));e.h.meleeT=MS+.01;enemyMelee(e,dt);
assert.equal(other.h.hp,other.maxHp-35);
explodeAt(other.h.j[J.P].clone(),1,4,0);
assert.ok(!other.h.alive);
clearSquad(s);clearSquad(s);
assert.equal(G.mates.length,0);assert.equal(s.squad.length,0);assert.equal(s.transports.length,0);
assert.ok(!G.scene.getObjectByName('Watch transport'));
const story=new Mate('campaign','head_helmet',[0,0]);
assert.equal(story.h.invuln,true);
console.log('PASS enemy contact, rifle, melee and blast damage, replacement and campaign protection');

reset();station();
// Later dispatches get their own slot, never piling multiple rotors up at
// the LZ. Even the last pair has to come off a real cabin, then stay.
const flights=[];
const closest=(a,b)=>a.group.position.distanceTo(b.group.position);
for(let i=0;i<690;i++){
  if([0,32,181].includes(i)){
    assert.ok(sendTeam(s,2,'heli'));flights.push(s.transports.at(-1));
  }
  step();
  const visible=s.transports.filter(f=>f.group.visible);
  for(const a of visible){
    for(const b of visible)if(a!==b)assert.ok(closest(a,b)>24,'overlapping rotor disks');
    // The rotating 7 m antenna on the 15 m tower at (16, -13) sweeps
    // right across the outbound route. Clear it with wheels and blades.
    const {x,y,z}=a.group.position;
    if(Math.hypot(x-16,z+13)<14)assert.ok(y>19.6,'transport hit the station radar');
  }
}
assert.equal(new Set(flights).size,3);
assert.ok(s.squad.every(m=>m.goal));
assert.equal(s.transports.length,0);
const oldPosts=s.squad.map(m=>m.goal);
const focus=foe(35,-12);focus.h.invuln=true;focus.active=true;
G.order={visible:true,enemy:focus};go(2);
assert.ok(s.squad.every(m=>m.mark===focus));
assert.ok(s.squad.some((m,i)=>m.goal!==oldPosts[i]),'T mark did not influence firing positions');
console.log('PASS spaced transport waves, cleanup and relocation toward a T mark');

for(const m of s.squad)m.h.hurt(78,V3(0,0,1),'torso',J.P,{bullet:true});
const sheltered=new Set();
for(let i=0;i<800;i++){
  step();for(const m of s.squad)if(m.duty==='shelter'||m.duty==='recover')sheltered.add(m);
}
assert.equal(s.squad.length,6);
assert.equal(sheltered.size,6,'blocked at door: '+s.squad.map(m=>[m.duty,m.h.pos.x.toFixed(1),m.h.pos.z.toFixed(1)]).join(' | '));
assert.equal(new Set(s.squad.map(m=>m.goal)).size,6);
console.log('PASS six wounded defenders share the doorway and find distinct shelters');

// Six is an upper bound, not an invulnerable automatic win. Use real
// Raider fire, aim time and token logic instead of scripted damage.
function clash(seed){
  reset(seed);station();
  for(let i=0;i<3;i++)assert.ok(sendTeam(s,2));
  s.cleared=5;s.plan=wavePlan(6);
  go(17);
  for(let i=0;i<825&&s.cleared===5&&s.squad.length;i++){
    G.t+=dt;G.frame++;
    advance(s,dt,true,(u,id)=>deployEnemy(s,u,id));
    updateField(s,dt);
    updateAI(dt);
    updateCrowd(dt);
    for(const h of G.humans)h.update(dt);
  }
  assert.equal(s.supportKills,s.kills);
  return {kills:s.kills,lost:6-s.squad.length,reward:s.earned};
}
const battles=[8311,8721,13247,19019,45023].map(clash);
console.log('Sixth wave, six defenders, first 33 s',battles);
const mean=key=>battles.reduce((n,b)=>n+b[key],0)/battles.length;
assert.ok(mean('kills')>=6,'a full squad cannot hold off a single approaching detachment');
assert.ok(mean('lost')*270>mean('reward'),'an unattended defense paid for its own replacements');
console.log('PASS defenders exchange real fire against a multi-directional assault');

reset();station();
for(let i=0;i<3;i++)assert.ok(sendTeam(s,2));
go(4.52);
const casualty=s.squad.find(m=>m.duty==='rope');
assert.ok(casualty&&casualty.h.pos.y>3);
assert.ok(casualty.h.hurt(125,V3(0,0,1),'torso',J.P,{bullet:true}));
assert.equal(s.squad.length,5);
assert.ok(sendTeam(s,1));
const replacement=s.squad.find(m=>m.squadId===casualty.squadId);
assert.notEqual(replacement,casualty);
assert.ok(casualty.h.removed&&replacement.h.slot>=0);
assert.equal(new Set(s.squad.map(m=>m.h.slot)).size,6);
assert.ok(!sendTeam(s,1));
go(20);
assert.equal(s.squad.length,6);
assert.ok(s.squad.every(m=>m.h.alive&&m.goal));
assert.ok(!G.scene.getObjectByName('Rope floodlights'));
console.log('PASS casualty on cable frees a seat and all six live bodies retain distinct slots');

reset();station();
assert.ok(sendTeam(s,2));updateField(s,23);
assert.equal(s.transports.length,0);
assert.ok(s.squad.every(m=>m.duty==='landing'&&!m.h.sit&&!m.h.grips&&!m.h.hidden));
console.log('PASS an oversized frame cannot strand the crew in a disposed aircraft');

reset();station();
const events=[];
s.radio=(event,detail)=>events.push([event,detail]);
for(let i=0;i<3;i++)assert.ok(sendTeam(s,2));
assert.deepEqual(s.transports.map(f=>f.type),['heli','bike','suv']);
assert.equal(s.squad.length,6);
const [heli,bike,suv]=s.transports;
for(const v of [bike,suv]){
  assert.ok(v.group.parent&&v.group.position.z>72);
  assert.ok(v.collider&&v.passengers.length===2&&v.passengers[0].m.h.sit);
  assert.ok(v.passengers.every(p=>p.m.h.noCrowd&&p.m.h.alive&&p.m.duty==='riding'));
}
go(4.5);
for(const v of [bike,suv])assert.ok(v.pos.z<43&&v.pos.z>14&&v.vel.z<0);
assert.ok(bike.rig.front.rotation.x!==0&&suv.rig.wheels.count===4);
let sawDoor=false;
for(let k=0;k<300;k++){
  step();sawDoor||=Math.abs(suv.doors[0].g.rotation.y)>.6;
  for(const m of s.squad)assert.ok(m.h.j.every(p=>Number.isFinite(p.lengthSq())));
}
assert.ok(sawDoor);
assert.equal(s.transports.length,0);
assert.equal(s.parked.length,2);
assert.ok(s.squad.every(m=>m.goal&&!m.h.noCrowd&&!m.h.grips&&!m.h.sit));
for(const m of s.squad){
  const p=m.h.pos;
  assert.ok(!insideBody(p.x,p.z,.2,.26,1.65),'crewman stuck inside vehicle');
}
assert.equal(events.filter(([ev])=>ev==='arrival').length,3);
assert.equal(events.filter(([ev])=>ev==='landed').length,3);
go(9);
assert.ok(s.covers.some(c=>c.owner==='squad'&&!c.dead));
assert.ok(events.some(([ev])=>ev==='build'));
clearSquad(s);
for(const v of [bike,suv])assert.ok(!v.group.parent&&!v.collider);
assert.equal(s.parked.length+s.covers.length,0);
console.log('PASS three insertion routes, working doors, active driver, passenger, radio and autonomous fortification');

reset();station();
const face=V3(0,0,-1),at=V3(8.5,0,-13);
assert.ok(!canBuildCover(s,V3(0,0,5.9),face),'rear door obstructed');
assert.ok(!canBuildCover(s,V3(0,0,-19),face),'north vehicle route obstructed');
assert.ok(!canBuildCover(s,V3(1,0,22),face),'south vehicle route obstructed');
assert.ok(!canBuildCover(s,V3(4,0,-7.3),face),'overlap with permanent cover');
assert.ok(canBuildCover(s,at,face));
const n=G.boxes.length,wall=buildCover(s,at,face);
assert.ok(wall?.group.parent&&wall.box.enabled&&G.boxes.length>n);
assert.equal(buildCover(s,at,face),null);
const low=V3(at.x,.94,at.z+2),high=low.clone().setY(1.54);
assert.ok(!los(low,low.clone().addScaledVector(face,4)));
assert.ok(los(high,high.clone().addScaledVector(face,4)));
assert.equal(raycast(low,face,5).box,wall.box);
wall.hurt(1e4);assert.ok(wall.dead&&!wall.group.parent&&!wall.box.enabled);
assert.equal(G.boxes.length,n);assert.ok(los(low,low.clone().addScaledVector(face,4)));
console.log('PASS door, vehicle and overlap exclusions; real crouch-height ballistic cover and teardown');

// Use the actual south slope and the six-metre gate. A passenger left
// outside still has to walk all the way into the station after a stop.
function southGate(){
  reset();station();G.groundFn=ground5;
  addBox(-30,0,25.94,-3,2.4,26.06,'metal','fence');
  addBox(3,0,25.94,30,2.4,26.06,'metal','fence');
}
for(const type of ['bike','suv'])for(const t of [.64,1.45,1.75,2.52,4.28]){
  southGate();assert.ok(sendTeam(s,2,type));
  const v=s.transports[0],[driver,rider]=s.squad;
  go(t);
  if(t===2.52)for(const m of [driver,rider]){
    const side=m===driver?-1:1;
    const from=m.h.j[J.Ne].clone().add(V3(side*4,0,0));
    const hit=raycast(from,V3(-side,0,0),10,null,{factionSkip:'ru'});
    assert.equal(hit?.ent,m.h,'shielded occupant of '+type);
  }
  if(t===2.52&&type==='suv'){
    const origin=V3(4,.72,-.22).applyMatrix4(v.group.matrixWorld);
    const inward=V3(-1,0,0).transformDirection(v.group.matrixWorld);
    const friendly=raycast(origin,inward,6,null,{factionSkip:'us'});
    const enemy=raycast(origin,inward,6,null,{factionSkip:'ru'});
    assert.ok(friendly?.mobile===v&&friendly.mat==='metal'&&!friendly.ent,'friendly hull must absorb fire without damage credit');
    assert.ok(enemy?.ent===v&&enemy.mat==='metal','enemy rounds cannot damage the hull');
    G.survival=null;
    assert.ok(raycast(origin,inward,6,null,{factionSkip:'us'}).ent===v,'campaign ray behavior changed');
    G.survival=s;
  }
  driver.h.hurt(144,V3(1,0,0),'torso',J.P,{bullet:true});
  assert.ok(v.braking&&s.squad.length===1);
  go(23);
  assert.ok(v.arrived&&v.pos.z>v.goal);
  assert.ok(rider.h.alive&&!rider.h.sit&&!rider.h.noCrowd&&rider.h.pos.z<25,
    [type,t,rider.duty,...rider.h.pos.toArray()].join(' '));
  assert.equal(s.transports.length,0);
}
console.log('PASS real terrain, both seats exposed, emergency stops and walk-in after losing either driver');

for(const type of ['bike','suv']){
  southGate();P.pos.set(type==='bike'?-1.48:1.15,0,22);
  for(let i=0;i<3;i++)assert.ok(sendTeam(s,2,type));
  assert.deepEqual(s.transports.map(f=>f.type),[type,type,'heli']);
  const [first,second]=s.transports;
  for(let k=0;k<500;k++){
    step();
    if(second.group.visible)assert.ok(second.pos.z-first.pos.z>(type==='bike'?2.75:5.1),'stacked convoy');
    assert.ok(first.pos.z>P.pos.z+(type==='bike'?1.5:2.8),'ran over the player');
  }
  assert.equal(s.transports.length,0);assert.equal(s.parked.length,2);
  assert.ok(s.squad.every(m=>m.h.alive&&!m.h.sit&&!m.h.noCrowd));
  P.pos.set(0,.15,1);G.camera.position.copy(P.pos);G.camera.lookAt(0,0,27);
  go(28);assert.equal(s.parked.length,2,'visible parked vehicles disappeared');
  G.camera.lookAt(0,0,-15);go(.4);
  assert.equal(s.parked.length,0);assert.ok(!first.collider&&!second.collider);
  G.camera.lookAt(0,0,-15);
}
console.log('PASS player right of way, following distance, full bays, air fallback and off-screen retirement');

southGate();
s.stock[6]=2;s.stock[13]=4;
const handBack=takeWatch(s,20);assert.ok(handBack);handBack();
assert.equal(s.squad.length,0,'a sortie took reserved seats');
assert.equal(s.stock[13],4);assert.equal(s.stock[6],2);
assert.ok(!sendTeam(s,2,'heli','typo'));
southGate();
assert.ok(sendTeam(s,2,'suv','elite'));
const [automatic]=s.squad;
assert.deepEqual(s.squad.map(m=>[m.kind,m.weapon,m.mag]),[['elite','mp5',30],['elite','pistol',8]]);
go(2);updateHumans(dt);
for(const m of s.squad)assert.ok(m.h.sit&&m.h.shield&&!m.h.shield.group.visible);
go(9);
for(const [i,m] of s.squad.entries()){
  assert.ok(m.h.alive&&m.maxHp>100&&!m.h.sit&&!m.h.noWeapon&&!m.work);
  m.h.pos.set(i?5.4:-5.4,0,-12);m.h.aim.set(0,0,-1);
  m.h.vel.setScalar(0);m.h.yaw=m.h.crouch=m.h.crouchT=0;m.h.aimT=m.h.aimTarget=1;
}
updateHumans(dt);
const gun=G.scene.getObjectByName('mp5_iron_@0');
assert.ok(gun?.visible&&gun.count===1&&gun.geometry.name==='MP5');
gun.geometry.computeBoundingBox();
assert.ok(gun.geometry.boundingBox.max.y>.499&&gun.geometry.boundingBox.max.z>.21);
assert.ok(G.scene.getObjectByName('pistol_iron_@1')?.visible||G.scene.getObjectByName('pistol_iron_@2')?.visible);
let impacts=[];
G.fx.impact=(p,n,mat)=>impacts.push(mat);
for(const m of s.squad){
  const h=m.h,shield=h.shield,plate=shield.group;
  const full=m.weapon==='mp5'?120:150;
  assert.equal(shield.hp,full);assert.equal(shield.maxHp,full);
  assert.ok(plate.visible&&plate.parent&&plate.getObjectByName('Ballistic shield glass'));
  const grip=plate.localToWorld(V3(-.078,.048,.118));
  assert.ok(grip.distanceTo(h.j[J.HL])<.01&&h.heldR.distanceTo(h.j[J.HR])<.01);
  assert.ok(plate.worldToLocal(h.j[J.W1].clone()).x>.35,'muzzle trapped inside shield');
  const chest=h.j[J.Ne].clone().add(V3(0,-.14,0));
  const front=chest.clone().add(V3(0,0,-4));
  const shot=(at,dir)=>raycast(at,dir,5,null,{factionSkip:'ru'});
  assert.equal(shot(front,V3(0,0,1)).part,'shield');
  assert.equal(shot(front.clone().setY(h.j[J.Hc].y),V3(0,0,1)).part,'shield','visor is armoured');
  assert.equal(shot(front.clone().setY(.21).setX(h.pos.x-.1),V3(0,0,1)).part,'leg');
  assert.equal(shot(chest.clone().add(V3(4,0,0)),V3(-1,0,0)).ent,h);
  const fire=from=>shootAt(null,from,chest,{dmg:15,skip:'ru',spread:0,defendersOnly:true});
  assert.ok(shield.covers(front,chest));
  assert.equal(shield.hp,full,'sight and targeting checks consumed durability');
  const {x,z}=h.pos;
  addBox(x-.4,0,z-2,x+.4,2,z-1.9);
  fire(front);G.boxes.pop();
  assert.equal(shield.hp,full,'a nearer wall took the shot');
  fire(front);assert.equal(h.hp,m.maxHp);assert.equal(impacts.at(-1),'metal');
  assert.equal(shield.hp,full-15);
  fire(chest.clone().add(V3(0,0,4)));assert.equal(h.hp,m.maxHp-15);
  h.yaw=Math.PI;h.aim.set(0,0,1);h.update(dt);
  fire(front);assert.equal(h.hp,m.maxHp-30,'plate did not turn with the wearer');
  assert.equal(shield.hp,full-15,'rear hits consumed plate durability');
  h.yaw=0;h.aim.set(0,0,-1);h.update(dt);
}
// A successful player hit roll is intercepted if a friendly is actually
// standing in the line of fire. Check the independently driven blast ray.
const gunner=automatic.h,chest=gunner.j[J.Ne].clone().add(V3(0,-.12,0));
const saved=Math.random,damage=P.damage;
let wounds=0;
P.damage=()=>wounds++;P.chest.copy(chest).add(V3(0,0,2));P.eye.copy(P.chest);
Math.random=()=>.5;
assert.equal(shootAtPlayer(chest.clone().add(V3(0,0,-4)),{pBase:.8}),false);
assert.equal(wounds,0);assert.equal(impacts.at(-1),'metal');
assert.equal(gunner.shield.hp,120-15-11,'intercepted player round counted more than once');
Math.random=saved;P.damage=damage;
gunner.hp=automatic.maxHp;
explodeAt(gunner.j[J.P].clone().add(V3(0,0,-3)),1,5,0);
assert.ok(gunner.alive&&gunner.hp<automatic.maxHp&&gunner.hp>70);
assert.ok(Math.abs(gunner.shield.hp-1.2)<1e-5,'blast charges only the absorbed part');
const plate=gunner.shield.group;
explodeAt(gunner.j[J.P].clone().add(V3(0,0,3)),1,5,0);
assert.ok(!gunner.alive&&!plate.parent);
assert.ok(sendTeam(s,1,'bike','elite'));assert.equal(s.squad[0].weapon,'mp5');
assert.equal(s.squad[0].h.shield.hp,120);
clearSquad(s);assert.ok(!G.scene.getObjectByName('Watch shield'));
G.fx.impact=()=>{};
console.log('PASS elite roles, paid seats, hand contacts, weapon batches, directional fire and blast protection');

// Stack two plates in one line. A single round can spend durability on
// only one of them, and the shot that breaks it is still stopped.
{
  southGate();assert.ok(sendTeam(s,2,'heli','elite'));go(11);
  const [first,second]=s.squad;
  for(const [i,{h}] of s.squad.entries()){
    h.pos.set(0,0,-12+i*3);h.aim.set(0,0,-1);h.vel.setScalar(0);
    h.yaw=h.crouch=h.crouchT=0;h.aimT=h.aimTarget=1;
  }
  updateHumans(dt);
  const victim=first.h,plate=victim.shield,other=second.h.shield;
  const neck=victim.j[J.Ne].clone().add(V3(0,-.12,0));
  const start=neck.clone().add(V3(0,0,-1.35));
  const shoot=(dmg,pellets)=>shootAt(null,start,neck,{dmg,pellets,spread:0,skip:'ru',defendersOnly:true});
  shoot(20,5);assert.equal(plate.hp,100,'five real pellets share one shell damage roll');
  assert.equal(other.hp,150);assert.equal(victim.hp,first.maxHp);
  const plane={air:true,yaw:Math.PI,rollSeed:()=>0,scan:1,wait:.5,
    group:{matrixWorld:new THREE.Matrix4().makeTranslation(start.x,start.y+.73,start.z+5.55)},
    lock:{unit:victim,point:V3(),type:'soldier'}};
  engage(s,plane,dt);assert.equal(plate.hp,100,'checking a firing lane spent plate HP');
  plane.wait=0;engage(s,plane,dt);
  assert.equal(plane.fired,1);assert.equal(plate.hp,92);
  const attacker=foe(0,-13.01);
  assert.ok(enemyMelee(attacker,dt));attacker.h.meleeT=MS+.01;enemyMelee(attacker,dt);
  assert.equal(plate.hp,64);assert.equal(victim.hp,first.maxHp-7);
  attacker.h.remove();G.enemies.length=0;
  const debris=[];G.fx.debrisBurst=(_p,_n,o)=>debris.push(o.mat);
  shoot(70);
  assert.equal(victim.shield,null);assert.equal(plate.hp,0);assert.ok(!plate.group.parent&&!plate.group.visible);
  assert.equal(victim.hp,first.maxHp-7);assert.equal(other.hp,150);assert.equal(s.shieldBreak.id,first.squadId);
  assert.ok(!plate.covers(start,neck));plate.hurt(100);
  assert.deepEqual(debris,['metal','glass']);delete G.fx.debrisBurst;
  assert.ok(!first.goal&&!first.route);
  updateHumans(dt);
  assert.ok(Math.abs(victim.j[J.W0].distanceTo(victim.j[J.W1])-.5)<1e-6,'unshielded MP5 lost its muzzle');
  assert.ok(victim.heldL.distanceTo(victim.heldR)<.3);
  // The support arm can now take this round before the torso.
  shoot(12);assert.ok(victim.hp<first.maxHp-7,'broken shield blocked the next round');
  const point=second.h,at=point.j[J.Ne].clone().add(V3(0,-.12,0));
  shootAt(null,at.clone().add(V3(0,0,-1.5)),at,{dmg:150,spread:0,skip:'ru',defendersOnly:true});
  assert.equal(point.shield,null);assert.equal(point.sidearm,2);assert.equal(point.hp,second.maxHp);
  updateHumans(dt);assert.ok(point.heldL.distanceTo(point.heldR)<.1);
  s.phase='prepare';go(15);
  assert.equal(victim.hp,first.maxHp,'health recovery should continue');
  assert.ok(s.squad.every(m=>m.goal&&!m.h.shield&&m.h.alive));
  assert.ok(!G.scene.getObjectByName('Watch shield'),'regenerated shields during a lull');
  console.log('PASS finite independent shields, buckshot, aerial gun, melee, permanent loss, two-hand poses and recovery');
}

southGate();assert.ok(sendTeam(s,2,'heli','elite'));
const threat=foe(-1,-31);threat.active=threat.h.invuln=true;G.order={visible:true,enemy:threat};
const shots=s.squad.map(m=>AI.stats.mateShots[m.name]||0),reloaded=new Set();
for(let i=0;i<550;i++){
  step();
  for(const m of s.squad)if(m.reloadT>0)reloaded.add(m.weapon);
}
const fired=s.squad.map((m,i)=>AI.stats.mateShots[m.name]-shots[i]);
assert.ok(fired[0]>fired[1]&&fired[1]>=8,JSON.stringify(fired));
assert.equal(reloaded.size,2);
assert.ok(s.squad.every(m=>m.mark===threat&&!m.h.noWeapon&&!m.work&&m.goal));
assert.notEqual(s.squad[0].goal,s.squad[1].goal);
threat.h.invuln=false;go(3);
assert.ok(!threat.h.alive&&s.supportKills===1&&s.kills===1);
console.log('PASS moving cover fire, MP5 bursts, pistol shots, magazine changes, marked target and shared credit');

southGate();assert.ok(sendTeam(s,2,'suv'));
function untilBuilding(){
  for(let i=0;i<525;i++){step();if(s.builder?.work?.cover?.amount>.35)return s.builder;}
  assert.fail('crew did not begin work');
}
const worker=untilBuilding(),halfWall=worker.work.cover;
const held=G.scene.getObjectByName('Sack in hands');
assert.ok(held?.visible,'the worker was building empty-handed');
const ownWall=buildCover(s,V3(13,0,-18),face);
assert.ok(ownWall);
step();assert.equal(s.builder===worker,true,'a distant player placement cancelled an active job');
worker.h.hurt(79,V3(0,0,1),'torso',J.P,{bullet:true});
assert.ok(worker.wounded&&!worker.h.grips&&!worker.h.noWeapon);
assert.ok(!held.parent&&!s.builder&&halfWall.dead&&!halfWall.group.parent&&!G.boxes.includes(halfWall.box));
const secondWorker=untilBuilding(),pending=secondWorker.work.cover;
clearSquad(s);
assert.ok(!s.builder&&pending.dead&&!pending.group.parent&&!G.boxes.includes(pending.box));
assert.equal(s.parked.length+s.transports.length+s.covers.length+G.mates.length,0);
assert.ok(!G.scene.getObjectByName('Sack in hands'));
console.log('PASS taking fire interrupts construction and leaving clears a job in progress');

southGate();
const calls=[];
s.radio=(key,data)=>calls.push([key,data.type]);
assert.ok(sendTeam(s,1,'bike'));go(9);
const hurt=s.squad[0];
hurt.h.hurt(77,V3(0,0,1),'torso',J.P,{bullet:true});
for(let i=0;i<650&&hurt.h.hp<57;i++)step();
assert.equal(hurt.duty,'recover');
hurt.h.hurt(4,V3(0,0,1),'torso',J.P,{bullet:true});
const beforeHeal=hurt.h.hp;
go(4.8);
assert.ok(hurt.wounded&&hurt.h.hp===beforeHeal&&Math.abs(hurt.h.pos.z)<4.5);
go(9);
assert.ok(!hurt.wounded&&hurt.h.hp>=82);
assert.deepEqual(calls.filter(([key])=>['wounded','recover'].includes(key)),[['wounded','bike'],['recover','bike']]);
console.log('PASS fresh hits stop recovery without prematurely releasing a wounded soldier');

// A sentry with an ally directly in front of it must initially hold fire.
// The ally should leave that lane, even if his current firing position has
// better hard cover. Keeping the same post used to lock out a gun forever.
southGate();s.sentries=[];s.targets=()=>G.enemies;
sendTeam(s,1,'bike');s.nextWork=1e4;go(9);
const rifleman=s.squad[0];
rifleman.h.pos.set(-12,0,-18);rifleman.h.update(dt);
addBox(-13,0,-19.5,-11,.95,-19);
const deployAt=V3(-12,0,-15.6);
assert.ok(canBuildCover(s,deployAt,face));
const sentry=deploySentry(s,deployAt,0),hostile=foe(-12,-33);
hostile.h.invuln=true;hostile.active=true;
for(let i=0;i<26;i++)sentry.update(dt);
assert.ok(sentry.lock&&sentry.fired===0,'fired through a friendly');
for(let i=0;i<75;i++){step();sentry.update(dt);}
assert.ok(sentry.fired>0&&Math.abs(rifleman.h.pos.x+12)>.35,'friendly never yielded the barrel');
sentry.dispose();assert.ok(!G.boxes.includes(sentry.box));
G.enemies.length=0;go(5);
const newSite=rifleman.h.pos.clone();
s.building={id:11,valid:false,pos:newSite};
go(3);
assert.ok(rifleman.h.pos.distanceTo(newSite)>1.65,'friendly blocked a player deployment');
s.building=null;
console.log('PASS deployed sentry holds fire, defender clears its lane and yields player work area');

// Use the same coarse 560 m indexed plane as the station. Only cells under
// the excavation are replaced, and each gameplay height must lie on the
// actual rendered triangle rather than a second, approximate analytic pit.
southGate();
const oldGround=S.ground;
const snow=new THREE.MeshStandardMaterial(),terrain=S.ground=stationTerrain(snow);
const original=terrain.geometry.index.array.slice(),points=terrain.geometry.attributes.position;
const oldScenePass=PP.scene,view=new RidgeView(terrain,192);
PP.scene={surfaceViews:new WeakMap([[terrain,view]])};
function turnCamera(x,z){
  G.camera.position.set(12,2,-16);G.camera.lookAt(x,0,z);
  G.camera.updateMatrixWorld(true);view.update(G.camera);
  assert.ok(terrain.geometry.drawRange.count<original.length);
}
turnCamera(12,-35);
const terrainRay=new THREE.Raycaster(),down=V3(0,-1,0);
function verifySurface(center){
  terrain.updateMatrixWorld(true);
  for(const x of [-1.72,-1.14,-.703,-.215,0,.462,.87,1.205,1.573])
    for(const z of [-1.3,-.806,-.125,0,.379,.947,1.51]){
      const o=V3(center.x+x,2,center.z+z);
      terrainRay.set(o,down);
      const hits=terrainRay.intersectObject(terrain,true);
      assert.ok(hits.length,'crack in terrain');
      const y=ground5(o.x,o.z);
      assert.ok(hits.every(h=>Math.abs(h.point.y-y)<.012),'visual and physical snow disagree');
      assert.ok(Math.abs(rayGround(o,down,4).point.y-y)<.006);
    }
}
const dig={owner:'player',hp:480,progress:1,dig:true};
const line=V3(0,0,-1),front=V3(12,0,-18);
const center=front.clone().addScaledVector(line,-1.52);
P.pos.copy(center);
const fort=buildCover(s,front,line,dig);
assert.ok(fort?.pit&&fort.hp===480&&s.dug.length===1);
const floor=ground5(center.x,center.z);
assert.ok(floor<-.42&&floor>-.52);
assert.ok(ground5(center.x-1.21,center.z)>.1&&ground5(center.x+1.21,center.z)>.1);
assert.equal(ground5(front.x,front.z),0);
assert.ok(s.earth.mesh.parent===terrain);
turnCamera(8,16);turnCamera(12,-35);view.restore();
verifySurface(center);
assert.ok(Math.abs(supportAt(center.x,center.z,.23,0,.5).y-floor)<.001);
for(let i=0;i<20;i++)moveChar(P,dt,true);
assert.ok(Math.abs(P.pos.y-floor)<.001);
const upright=P.pos.clone().add(V3(0,1.62,0)),ducked=P.pos.clone().add(V3(0,1.08,0));
assert.ok(los(upright,upright.clone().addScaledVector(line,8)),'cannot fire standing over dug cover');
assert.ok(!los(ducked,ducked.clone().addScaledVector(line,8)),'crouching defender exposed');
assert.equal(raycast(ducked,line,8).box,fort.box);
const across=V3(1,0,0),buried=center.clone().setY(.075);
assert.ok(s.earth.occluded(buried,buried.clone().addScaledVector(across,5)));
assert.ok(!los(buried,buried.clone().addScaledVector(across,5)));
const ridge=s.earth.intersect(buried,across,5);
assert.ok(ridge&&ridge.t>.65&&ridge.t<1.35&&ridge.normal.y>0);
const longStart=buried.clone().addScaledVector(across,-32);
const distant=rayGround(longStart,across,40);
assert.ok(distant&&distant.t>30&&distant.t<31&&distant.normal.x<-.05);
assert.equal(rayGround(longStart,across,29),null);
// A grazing shot that reaches flat ground six centimetres before the cut
// must not tunnel through the lip and emerge on the opposite inner bank.
const grazing=V3(10.908615,1.208024,-7.533706),slope=V3(.14172,-.16057,-.976797).normalize();
assert.ok(Math.abs(rayGround(grazing,slope,20).t+grazing.y/slope.y)<.005);
const shoot=mulberry32(897);
for(let i=0;i<64;i++){
  const theta=shoot()*Math.PI*2,eye=.05+shoot()*1.68,range=4+shoot()*10;
  const o=V3(center.x+range*Math.sin(theta),eye,center.z+range*Math.cos(theta));
  const dir=fort.pit.pos.clone().add(V3(shoot()*1.2-.6,shoot()*.38,shoot()*1.2-.6)).sub(o).normalize();
  terrainRay.set(o.clone().add(V3(0,-.01,0)),dir);
  const surface=terrainRay.intersectObject(terrain,true)[0],ground=rayGround(o,dir,range+4);
  assert.ok(surface&&ground&&Math.abs(ground.t-surface.distance)<.004,'oblique shot crossed snow at '+theta);
}
assert.ok(!s.earth.intersect(buried,across,.56));
assert.equal(s.earth.intersect(upright,line,22),null);
const after=terrain.geometry.index.array;
const touched=after.reduce((n,i,k)=>n+(i!==original[k]),0);
assert.ok(touched>0&&touched<=6*9&&points===terrain.geometry.attributes.position);
let replaced=0;
s.earth.mesh.geometry.addEventListener('dispose',()=>replaced++);
const diagonal=V3(1,0,-1).normalize();
const second=buildCover(s,V3(-14,0,-21),diagonal,dig);
assert.ok(second?.pit&&s.dug.length===2&&replaced===1);
verifySurface(second.pit.pos);
const third=buildCover(s,V3(17,0,4),across,dig);
assert.ok(third?.pit&&s.dug.length===3);
assert.ok(!buildCover(s,V3(-16,0,6),across,dig).pit,'excavations exceeded their budget');
const roof=buildCover(s,V3(5,4.3,1),line,dig);
assert.ok(roof&&!roof.pit&&roof.box.min.y>4);
const abandoned=second.pit;
second.hurt(1e4);
assert.ok(s.dug.includes(abandoned)&&ground5(abandoned.x,abandoned.z)<-.42);
const replacementWall=buildCover(s,V3(-16,0,16),line,dig);
assert.ok(replacementWall.pit&&s.dug.length===3&&!s.dug.includes(abandoned));
assert.equal(ground5(abandoned.x,abandoned.z),0);
assert.ok(ground5(center.x,center.z)<-.42,'active foxhole refilled');
const altered=s.earth.mesh;
turnCamera(-12,0);
clearSquad(s);
assert.ok(!s.earth&&!s.dug.length&&!altered.parent);
assert.equal(ground5(center.x,center.z),0);
assert.deepEqual(terrain.geometry.index.array,original);
turnCamera(12,-35);view.restore();
assert.deepEqual(view.source,original);
assert.deepEqual(terrain.geometry.index.array,original);
assert.strictEqual(terrain.material,snow);
G.survival=null;
assert.ok(los(buried,buried.clone().addScaledVector(across,5)));
assert.equal(rayGround(longStart,across,40),null);
assert.ok(Math.abs(rayGround(center.clone().setY(2),down,4).point.y)<.003);
assert.equal(supportAt(center.x,center.z,.23,0,.5).y,0);
terrain.geometry.dispose();snow.dispose();S.ground=oldGround;
PP.scene=oldScenePass;
console.log('PASS three physical foxholes, local tessellation, real snow banks, clearance, vertical rays and restoration');
reset();
