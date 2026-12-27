// Simulate the real input, yard, combat and human animation clocks. The
// only substitutes are audio, the rendering canvas and the facility API.
import assert from 'node:assert/strict';
import {G,THREE,V3,mulberry32,reseed} from '../src/core.js';
import {P} from '../src/player.js';
import {TX} from '../src/mats.js';
import {J,initHumans,clearHumans} from '../src/humans.js';
import {S} from '../src/station.js';
import {addBox} from '../src/physics.js';
import {AI} from '../src/combat.js';
import {updateCrowd} from '../src/crowd.js';
import {input,endFrame,clearInput} from '../src/input.js';
import {prepareOrder,updateOrder,cancelWheel,clearOrder} from '../src/command.js';
import {issueOrder,orders} from '../src/relief-orders.js';
import {wheelIndex} from '../src/relief-wheel.js';
import {createRun,callSupport} from '../src/survival-rules.js';
import {deployEnemy,sendTeam,takeWatch,updateField,clearSquad} from '../src/survival-field.js';

const ctx=new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)})},
  {get:(o,k)=>o[k]||(()=>({addColorStop(){}}))});
globalThis.window={};globalThis.document={createElement:()=>({getContext:()=>ctx})};
TX.camoRU=TX.camoUS={map:null,normalMap:null,orm:null};
G.scene=new THREE.Scene();G.camera=new THREE.PerspectiveCamera();G.groundFn=()=>0;G.lvl=5;G.state='play';
G.fx={smoke(){},impact(){},explosion(){},muzzle(){},flash(){},decal(){},tracer(){},bloodPool(){}};
G.hud={toast(){}};
initHumans();
const dt=.04;
let s;
function reset(count=0){
  if(s)clearSquad(s);
  clearHumans();clearInput();cancelWheel();clearOrder();
  G.boxes.length=G.enemies.length=G.mates.length=0;
  G.resetCombat();G.t=0;G.dt=dt;G.frame=0;
  Math.random=mulberry32(13247);reseed(2021);
  P.pos.set(0,.15,1);P.eye.set(0,1.76,1);P.chest.set(0,1.35,1);P.yaw=0;
  P.enabled=true;P.alive=true;P.god=true;P.vel.setScalar(0);P.grounded=true;
  S.cover=[{x:0,z:-39,tier:0}];AI.forceDown=0;
  s=G.survival=createRun();s.nextWork=1e5;
  // The single south passage is the only route to the ground floor.
  for(const b of [[-8.2,-.2,-5.2,8.2,.15,5.2],[-8,0,-5,8,4,-4.7],
    [-8,0,-4.7,-7.7,4,4.7],[7.7,0,-4.7,8,4,4.7],
    [-8,0,4.7,-1,4,5],[1,0,4.7,8,4,5],[8,0,-4.7,9.7,4,3.6],
    [-11.5,0,-1.2,-9.2,2,1.1],[-6.2,0,-7.6,-1.8,1,-6.9],
    [1.8,0,-7.6,6.2,1,-6.9],[2.2,.15,1.2,4.4,.95,2.6]])addBox(...b);
  for(let i=0;i<count;i+=2)assert.ok(sendTeam(s,Math.min(2,count-i),'heli'));
  if(count)go(14);
}
function step(){
  G.t+=dt;G.frame++;updateField(s,dt);
  for(const m of G.mates)m.update(dt);
  updateCrowd(dt);
  for(const h of G.humans)h.update(dt);
}
function go(seconds){for(let i=0;i<Math.ceil(seconds/dt);i++)step();}
function enemy(x,z){
  const unit={role:'ak',slot:0,team:0,lane:'north',bounty:40};
  s.phase='combat';s.wave=1;s.live.set(++s.serial,unit);
  const e=deployEnemy(s,unit,s.serial);
  e.h.pos.set(x,0,z);e.h.aim.set(0,0,1);e.h.yaw=Math.PI;e.h.update(dt);
  return e;
}
function keys(){
  prepareOrder(P);updateOrder(P,false);endFrame();
}
const wound=(m,n)=>m.h.hurt(n,V3(0,0,1),'torso',J.P,{bullet:true});
const tell=id=>issueOrder(s,id,P);
const entering=()=>{input.down.add('KeyT');input.pressed.add('KeyT');keys();};
const release=()=>{input.down.delete('KeyT');keys();};
reset(2);
const e=enemy(0,-21);
G.camera.position.set(0,1.7,-11);G.camera.lookAt(e.h.j[J.Ne]);
entering();assert.equal(G.order,null);G.t+=.1;release();
assert.ok(G.order.enemy===e);
entering();G.t+=.1;release();assert.equal(G.order,null);
for(let i=0;i<orders.length;i++)assert.equal(wheelIndex(40*Math.sin(i*Math.PI/4),-40*Math.cos(i*Math.PI/4)),i);
assert.equal(wheelIndex(1,1),-1);
entering();G.t+=.3;input.mdx=-40;input.lmb=true;prepareOrder(P);
assert.equal(input.mdx,0);assert.equal(input.lmb,false);
updateOrder(P,false);endFrame();assert.equal(input.lmb,true);input.lmb=false;
release();assert.equal(s.command.id,'left');assert.equal(G.order,null);
entering();G.t+=.3;input.down.add('ArrowDown');prepareOrder(P);assert.ok(!input.down.has('ArrowDown'));
updateOrder(P,false);assert.ok(input.down.has('ArrowDown'));input.down.delete('ArrowDown');release();
assert.equal(s.command.id,'floor');
entering();G.t+=.32;keys();clearInput();keys();assert.equal(s.command.id,'floor');
entering();G.t+=.32;release();assert.equal(s.command.id,'floor');
G.survival=null;entering();assert.ok(G.order.enemy===e);release();G.survival=s;
console.log('PASS tap, held T, mouse and arrow masks, neutral release, lost capture, story press');

reset(6);
assert.equal(new Set(s.squad.map(m=>m.callsign)).size,6);
assert.deepEqual(s.squad.map(m=>m.weapon),['m4','m4','m4','pkm','svd','m4']);
assert.deepEqual(s.squad.map(m=>m.role),['rifle','medic','engineer','gunner','marksman','rifle']);
tell('floor');let through=false;
for(let i=0;i<500;i++){
  step();
  for(const {h} of s.squad)if(Math.abs(h.pos.x)<1&&Math.abs(h.pos.z-5)<.26)through=true;
}
const report=()=>s.squad.map(m=>[m.role,m.duty,m.h.pos.toArray().map(n=>n.toFixed(1)),m.goal?.kind].join(' ')).join(' | ');
assert.ok(through&&s.squad.every(m=>Math.abs(m.h.pos.x)<7.6&&Math.abs(m.h.pos.z)<4.5),report());
tell('left');go(18);assert.ok(s.squad.every(m=>m.h.pos.x< -8),report());
tell('right');go(18);assert.ok(s.squad.every(m=>m.h.pos.x>8),report());
P.pos.set(0,0,-15);tell('follow');go(12);
assert.ok(s.squad.every(m=>m.h.pos.distanceTo(P.pos)<6.4),report());
P.pos.x=-10;go(9);assert.ok(s.squad.every(m=>m.h.pos.distanceTo(P.pos)<6.4),report());
tell('hold');const held=s.squad.map(m=>m.h.pos.clone());P.pos.x=5;go(5);
assert.ok(s.squad.every((m,i)=>m.h.pos.distanceTo(held[i])<1.2),report());
tell('cover');go(12);assert.ok(s.squad.every(m=>m.h.pos.z<P.pos.z),report());
tell('cover');assert.equal(s.command,null);
console.log('PASS six uniforms, specialties, south entry, flanks, moving formation, hold and covering sector');

reset(2);
const [victim,medic]=s.squad;
victim.h.pos.set(2,0,-11);medic.h.pos.set(-2,0,-11);
wound(victim,86);assert.ok(victim.bleed&&victim.h.downed);
go(.9);assert.equal(medic.duty,'aid');
wound(medic,3);assert.ok(!medic.task&&!victim.helper&&!medic.h.grips);
go(8);assert.ok(!victim.h.downed&&victim.h.hp>=77&&!victim.h.noWeapon&&!victim.h.loosePrimary);
assert.equal(medic.record.rescues,1);
wound(medic,medic.h.hp-14);assert.ok(medic.bleed);tell('aid');go(9);
assert.equal(victim.record.rescues,1);assert.ok(!medic.bleed);
wound(medic,200);wound(victim,victim.h.hp-10);go(15);assert.equal(s.squad.length,0);
assert.equal(s.feats.lost,2);assert.ok(s.rosterLog.every(m=>m.fallen));
assert.ok(sendTeam(s,1));assert.equal(s.rosterLog.length,3);assert.equal(s.squad[0].record.kills,0);
console.log('PASS critical wounds, interrupted care, medic, manual fallback, fatal damage, timeout and new identities');

reset(1);
const buddy=s.squad[0];
buddy.h.pos.set(2,0,-11);P.pos.set(2,0,-10);wound(buddy,87);
function chooseAid(){
  entering();G.t+=.31;input.mdx=-60;input.mdy=60;keys();release();
}
chooseAid();assert.ok(s.firstAid);
go(.4);input.lmb=true;step();input.lmb=false;
assert.ok(!s.firstAid&&buddy.h.downed);
chooseAid();go(2.6);
assert.ok(!buddy.wounded&&!buddy.h.downed&&!s.firstAid);
assert.equal(s.personalRescues,1);
console.log('PASS player proximity rescue through the wheel, fire cancellation and recovery');

reset(3);s.phase='combat';
const unit={id:'radar',pos:V3(-.8,5.02,1.95),access:V3(-5.7,.15,-2.3),active:true,hp:0,maxHp:340};
s.facility={nearest:()=>unit.hp<unit.maxHp?unit:null,repair(id){
  assert.equal(id,'radar');unit.hp=unit.maxHp;return true;
}};
const tech=s.squad[2];tell('repair');go(1);assert.equal(tech.duty,'repair');assert.equal(unit.hp,0);
go(19);assert.equal(unit.hp,340,report());assert.equal(tech.record.repairs,1);
assert.match(tell('repair'),/暂无/);
console.log('PASS assigned engineer physically walks to the ground-level service console');

reset();
s.stock[6]=2;s.stock[13]=4;
const done=takeWatch(s,21);
assert.equal(s.squad.length,2);assert.ok(s.squad.every(m=>m.temporary&&m.h.alive&&!m.h.sit));
assert.equal(s.transports.length,0);go(1);assert.ok(s.squad.every(m=>m.goal?.kind==='floor'));
done();done();assert.equal(s.squad.length,0);assert.equal(G.mates.length,0);
for(const id of [13,6,13])assert.ok(callSupport(s,id,o=>sendTeam(s,o.count,'heli',o.team)));
assert.equal(s.squad.length,6);assert.equal(s.squad.filter(m=>m.h.shield).length,4);
assert.equal(s.stock[6]+s.stock[13],0);
console.log('PASS temporary ground guards, idempotent recall and subsequent delivery of all six paid seats');

reset(1);const member=s.squad[0];
const enemyOne=enemy(member.h.pos.x,member.h.pos.z-5);
G.order={visible:true,enemy:enemyOne};
go(15);assert.equal(member.record.kills,1);assert.equal(s.supportKills,1);assert.equal(s.kills,1);
const enemyTwo=enemy(0,-22);enemyTwo.h.hurt(500,V3(0,0,1),'torso',J.P);
assert.equal(member.record.kills,1);assert.equal(s.supportKills,1);assert.equal(s.kills,2);
console.log('PASS personal service record attribution is separate from player credit');
clearSquad(s);clearHumans();
