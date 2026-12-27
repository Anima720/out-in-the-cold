// Ground ownership during manual air support. Run with
// node --test tools/test_survival_handoff.mjs. Real station tick, mine,
// infantry, poses and ballistics without WebGL, the DOM or an audio device.
import assert from 'node:assert/strict';
import {test,after} from 'node:test';
import {AI,TOK,requestToken,shootAtPlayer,enemyMelee,downedUpdate} from '../src/combat.js';
import {G,V3,THREE as T,reseed,mulberry32} from '../src/core.js';
import {P} from '../src/player.js';
import {M,TX} from '../src/mats.js';
import {J,MS,initHumans,clearHumans} from '../src/humans.js';
import {HUD} from '../src/hud.js';
import {S} from '../src/station.js';
import {input,clearInput} from '../src/input.js';
import {WP} from '../src/weapon.js';
import {Mate} from '../src/ai.js';
import {Raider,prep} from '../src/raider.js';
import {scanContact,knownContact} from '../src/contact.js';
import {createRun} from '../src/survival-rules.js';
import {deployEnemy} from '../src/survival-field.js';
import {updateSurvival} from '../src/survival.js';

const ctx=new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)})},
  {get:(o,k)=>o[k]||(()=>({addColorStop(){}}))});
globalThis.window={};globalThis.document={createElement:()=>({getContext:()=>ctx})};
TX.camoRU=TX.camoUS={map:null,normalMap:null,orm:null};
M.paint=M.gun=new T.MeshStandardMaterial();
G.scene=new T.Scene();G.camera=new T.PerspectiveCamera();G.groundFn=()=>0;
const noop=()=>{},random=Math.random,dt=.04;
let blasts=0,shots=0,s;
G.fx=new Proxy({alpha:{spawn:noop},add:{spawn:noop},explosion(){blasts++;},muzzle(){shots++;}},
  {get:(o,k)=>o[k]??noop});
HUD.toast=HUD.setThreat=noop;
initHumans();
function playerAt(x,z){
  P.pos.set(x,0,z);P.eye.set(x,1.62,z);P.chest.set(x,1.25,z);
}
function handoff(phase){
  G.sortie=phase?{f:{phase}}:null;
  P.enabled=!phase;P.shield=P.lockLook=P.noCrowd=!!phase;
}
function reset(){
  clearInput();clearHumans();G.resetCombat();
  G.enemies.length=G.mates.length=G.boxes.length=G.rockets.length=0;
  Math.random=mulberry32(317);reseed(311);
  G.lvl=5;G.state='play';G.paused=false;G.t=56;G.dt=dt;G.frame=0;
  S.cover=[];P.alive=P.grounded=true;P.mounted=P.god=false;P.health=100;P.yaw=0;
  playerAt(0,0);handoff(null);WP.throwT=-1;WP.clay=2;
  shots=blasts=0;
  s=G.survival=createRun();
  Object.assign(s,{wave:1,phase:'combat',timer:100,engineer:{update:()=>true,blast:noop},
    battery:{update:noop,clear:noop},ui:{render:noop},net:{update:noop},wing:{update:noop},hostiles:{targets:[],update:noop}});
}
after(()=>{reset();G.survival=null;Math.random=random;});
function soldier(role,x=0,z=-20){
  const unit={role,lane:'north',team:0,slot:0,bounty:40},id=++s.serial;
  s.live.set(id,unit);
  const e=deployEnemy(s,unit,id),h=e.h;
  e.freeSpot();e.path.length=0;e.t=e.coverT=10;e.state=e.jugg?'pause':'cover';
  h.pos.set(x,0,z);h.yaw=Math.PI;h.aim.set(0,0,1);h.update(dt);
  return e;
}
const scan=(e,r=Infinity,force=true)=>scanContact(e,dt,e.h.j[J.Hc],r,null,force);
function tick(){
  G.t+=dt;G.frame++;updateSurvival(dt,dt);input.pressed.clear();
}

test('a planted claymore arms and triggers during a sortie, but 4 cannot lay another mine',()=>{
  reset();input.pressed.add('Digit4');tick();
  assert.equal(WP.clay,1);
  playerAt(13,1);
  const enemy=soldier('ak',0,-2);
  handoff('enter');input.pressed.add('Digit4');
  for(let i=0;i<20;i++)tick();
  assert.equal(blasts,0);assert.equal(WP.clay,1);
  handoff('active');
  for(let i=0;i<25;i++)tick();
  assert.equal(blasts,1);assert.ok(!enemy.h.alive);
  assert.equal(s.kills,1);assert.equal(s.supportKills,0);assert.equal(s.earned,40);
  handoff(null);tick();assert.equal(blasts,1);
});
test('a triggered mine retains its short fuse across the handoff and cannot detonate twice on return',()=>{
  reset();input.pressed.add('Digit4');tick();playerAt(14,0);
  for(let i=0;i<35;i++)tick();
  soldier('smg',0,-2);tick();
  assert.equal(blasts,0);handoff('enter');
  for(let i=0;i<7;i++)tick();
  assert.equal(blasts,1);handoff(null);
  for(let i=0;i<20;i++)tick();
  assert.equal(blasts,1);
});
test('active rifle and heavy bursts lose the operator immediately and reacquire only on return',()=>{
  for(const role of ['ak','jugg']){
    reset();const e=soldier(role);
    assert.ok(scan(e)&&e.seen);
    if(!e.jugg)assert.ok(requestToken(e));
    e.state='fire';e.t=0;e.burst=5;e.losT=1;
    for(const phase of ['enter','active','return']){
      handoff(phase);G.t+=dt;e.update(dt);e.h.update(dt);
      assert.ok(!e.seen&&!knownContact(e),role+' still tracked the operator during '+phase);
      assert.equal(shots,0);assert.equal(TOK.n,0);
    }
    assert.equal(shootAtPlayer(e.h.j[J.W1],{shooter:e.h}),null);
    handoff(null);assert.ok(scan(e)&&e.seen);
  }
});
test('a stale radio report and an unlaunched grenade cannot keep the ground operator targeted',()=>{
  reset();const a=soldier('ak'),b=soldier('ak',4,-17);
  assert.ok(scan(a));assert.ok(scan(b,.1)?.shared);
  a.lob={target:P.pos.clone(),at:G.t};a.suppPoint=P.eye.clone();
  handoff('enter');
  // The listener updates before the original witness.
  assert.ok(!scan(b,.1));assert.ok(!scan(a,Infinity,false));
  assert.ok(!a.lob&&!a.suppPoint);
  handoff(null);assert.ok(scan(a));
});
test('a defender is still a real target and can be reported during all phases of a flight',()=>{
  reset();const e=soldier('ak'),listener=soldier('ak',6,-20);
  assert.ok(scan(e));
  const m=new Mate('guard','head_helmet',[0,0]),h=m.h;
  prep(h);h.pos.set(0,0,-7);h.invuln=false;h.defender=true;h.update(dt);s.squad.push(m);
  for(const phase of ['enter','active','return']){
    handoff(phase);G.t+=dt;
    assert.ok(scan(e)&&e.seen);assert.equal(e.h.watchTarget,h);
    assert.ok(scan(listener,.1)?.shared);
    assert.ok(listener.contact.foot.equals(h.pos));
  }
  for(let i=0;i<16&&h.hp===100;i++)shootAtPlayer(e.h.j[J.W1],{shooter:e.h,dmg:5});
  assert.ok(h.hp<100);assert.equal(P.health,100);
});
test('neither a melee wind-up nor a downed gunner can hold the departing player',()=>{
  reset();const e=soldier('smg',0,-1.2);
  assert.ok(enemyMelee(e,dt));assert.equal(e.mel.tgt,P);
  handoff('enter');e.h.meleeT=MS;
  assert.equal(enemyMelee(e,dt),false);assert.ok(!e.mel);assert.equal(AI.stats.melee.enemyHits,0);
  assert.equal(enemyMelee(e,dt),false);
  reset();const last=soldier('ak');AI.forceDown=1;
  last.h.hurt(101,V3(0,0,-1),'torso',J.P,{bullet:true});
  assert.ok(last.downed);
  last.h.down.yaw=Math.PI;last.h.down.t=1;last.dlT=0;
  downedUpdate(last,dt);assert.equal(last.dtg,P);
  handoff('active');downedUpdate(last,dt);assert.ok(!last.dtg);
  handoff(null);last.dlT=0;downedUpdate(last,dt);assert.equal(last.dtg,P);
  AI.forceDown=undefined;
});
test('cached RPG sightings cannot launch at the absent player, normal campaign behavior remains live',()=>{
  reset();const e=soldier('rpg');
  assert.ok(scan(e));handoff('enter');
  assert.equal(G.p5Rpg(e),false);assert.equal(G.rockets.length,0);
  assert.ok(!scan(e));handoff(null);
  G.survival=null;
  const regular=new Raider(0,-24,{rpg:true});regular.h.update(dt);
  assert.ok(scan(regular));assert.equal(G.p5Rpg(regular),true);assert.equal(G.rockets.length,1);
});
