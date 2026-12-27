// CPU integration with actual Raider/Mate actors, pose, combat and collision.
// Only the visual effect sinks and texture inputs are replaced.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
import {existsSync} from 'node:fs';
const root=fileURLToPath(new URL('../',import.meta.url));
assert.ok(existsSync(new URL('../src/survival-field.js',import.meta.url)), 'field integration must exist');
const bundle=await build({stdin:{resolveDir:root,contents:`
  export {AI,requestToken,TOK} from './src/combat.js';
  export {G,THREE,reseed,mulberry32} from './src/core.js';
  export {P} from './src/player.js';
  export {S} from './src/station.js';
  export {TX} from './src/mats.js';
  export {initHumans,clearHumans,J} from './src/humans.js';
  export {D} from './src/director.js';
  export {createRun,advance,callSupport,purchase} from './src/survival-rules.js';
  export {createAirWing} from './src/wing.js';
  export * from './src/survival-field.js';
`}, write:false, bundle:true, platform:'node', format:'esm'});
globalThis.window={};
const ctx=new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)})},
  {get:(o,k)=>o[k]||(()=>({addColorStop(){}}))});
globalThis.document={createElement:()=>({getContext:()=>ctx})};
const {G,THREE,reseed,mulberry32,P,S,TX,initHumans,clearHumans,J,D,AI,requestToken,TOK,createRun,advance,purchase,callSupport,createAirWing,
  deployEnemy,updateField,fireSupport,sendTeam,takeWatch,clearSquad}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const dt=1/60;
TX.camoRU=TX.camoUS={map:null,normalMap:null,orm:null};
G.scene=new THREE.Scene(); G.groundFn=()=>0; G.fx={impact(){},decal(){},flash(){},tracer(){},bloodPool(){},muzzle(){}};
initHumans();
const rnd=Math.random;
let s;
function reset(){
  if(s)clearSquad(s);
  Math.random=mulberry32(80311); reseed(55);
  clearHumans(); G.mates.length=G.enemies.length=G.boxes.length=0;
  G.resetCombat(); G.lvl=5; G.state='play'; G.t=0; G.dt=dt; G.hud=null;
  S.cover=[{x:-2,z:-39,tier:0},{x:5,z:-49,tier:0}];
  P.pos.set(0,.15,-3); P.eye.set(0,1.7,-3); P.chest.set(0,1.05,-3); P.alive=true;
  D.p5=null; D.phase='survival'; D.cur=null; D.q.length=0;
  s=G.survival=createRun();
}
function spawn(u,id){ deployEnemy(s,u,id); }
function tick(dt=1/60){
  G.t+=dt;
  advance(s,dt,true,spawn);
  for(const e of G.enemies) if(e.h.firstPose)e.h.animate(dt);
  updateField(s,dt);
}
try {
  reset(); tick();
  const first=G.enemies[0];
  const funds=s.money;
  first.h.sit={};
  fireSupport(s,first.h.pos.clone(),8,500);
  assert.ok(first.h.alive&&s.money===funds,'passenger hit through the vehicle body');
  first.h.sit=null;first.h.hidden=true;
  fireSupport(s,first.h.pos.clone(),8,500);
  assert.ok(first.h.alive&&s.money===funds,'hidden passenger hit before deployment');
  first.h.hidden=false;
  fireSupport(s,new THREE.Vector3(100,0,100),7.5,500);
  assert.equal(s.money,funds);
  assert.equal(first.h.alive,true);
  const point=first.h.pos.clone(); fireSupport(s,point,7.5,500);
  assert.equal(first.h.alive,false);
  assert.equal(s.kills,1); assert.equal(s.supportKills,1); assert.ok(s.money>funds);
  fireSupport(s,point,7.5,500); assert.equal(s.kills,1);
  assert.equal(P.health,100);
  console.log('PASS friendly airstrike applies real radial damage with one team bounty');

  for(const id of [5,7]){
    reset(); tick();
    const target=G.enemies[0];
    const cam=new THREE.PerspectiveCamera(72,16/9,.05,2500);
    cam.position.copy(P.eye); cam.updateMatrixWorld();
    const wing=createAirWing({scene:G.scene,camera:cam,getTargets:()=>G.enemies,
      groundY:G.groundFn,strike:(point,radius,damage)=>fireSupport(s,point,radius,damage)});
    s.money=2000;
    assert.ok(purchase(s,id,{}));
    assert.ok(callSupport(s,id,order=>id===5?wing.callStrike(target.h.pos):wing.callHelo(order.duration)));
    wing.pause(true);
    wing.update(9);
    assert.ok(target.h.alive);
    wing.pause(false);
    for(let i=0;i<60*12;i++){
      G.t+=dt; wing.update(dt); updateField(s,dt);
    }
    assert.ok(!target.h.alive,'an isolated support flight must be able to eliminate an exposed target');
    assert.equal(s.kills,1); assert.equal(s.supportKills,1); assert.equal(s.earned,20);
    wing.dispose();
    assert.equal(G.scene.getObjectByName('radar • air support'),undefined);
    console.log('PASS independent air support dispatch, pause, real kill and disposal',id);
  }

  reset(); tick();
  const stuck=G.enemies[0];
  assert.ok(requestToken(stuck));
  for(let i=0;i<60*68;i++){ G.t+=dt; updateField(s,dt); }
  assert.ok(!stuck.h.removed&&!stuck.h.hidden&&stuck.h.alive);
  assert.ok(s.live.has(stuck.watch.id)&&stuck.watch.attempts>1);
  assert.equal(TOK.n,0);assert.equal(s.kills,0);assert.equal(s.earned,0);
  assert.equal(G.enemies.length,1);
  stuck.h.pos.y=-31;stuck.h.hp=19;updateField(s,dt);
  assert.ok(Number.isFinite(stuck.h.pos.y)&&stuck.h.pos.y>-10);
  stuck.h.remove();updateField(s,dt);
  const rescued=G.enemies[0];
  assert.ok(rescued!==stuck&&rescued.h.hp===19&&rescued.watch.id===stuck.watch.id);
  assert.equal(s.live.size,1);assert.equal(s.earned,0);
  console.log('PASS stranded soldiers re-route, missing transforms and slots retain their original ticket and health');

  reset(); tick();
  const seen=G.enemies[0];
  for(let i=0;i<60*85;i++){ G.t+=dt; seen.seen=true; seen.lastSeenT=G.t; updateField(s,dt); }
  assert.equal(seen.h.alive,true); assert.equal(s.live.size,1);
  console.log('PASS a stationary shooter in contact is never removed by the watchdog');

  reset(); tick();
  const enemy=G.enemies[0];
  enemy.h.pos.set(-2,0,-20); enemy.h.firstPose=true; enemy.h.animate(dt);
  const before=s.money;
  assert.equal(sendTeam(s,2),true);
  const troops=[...G.mates];
  assert.equal(sendTeam(s,7),false);
  assert.equal(G.mates.length,2);
  AI.forceDown=0;
  for(let i=0;i<60*28 && enemy.h.alive;i++) {
    G.t+=dt; updateField(s,dt);
    for (const m of G.mates){ m.update(dt); m.h.update(dt); }
    enemy.h.update(dt);
  }
  assert.equal(enemy.h.alive,false, 'two paid soldiers must be able to kill a stationary exposed contact');
  assert.ok(s.money>before);
  assert.equal(s.kills,1); assert.equal(s.supportKills,1);
  for(let i=0;i<60*53;i++){ G.t+=dt; updateField(s,dt); }
  assert.equal(G.mates.length,2,'living defenders stay until killed');
  clearSquad(s);
  assert.ok(troops.every(m=>m.h.removed));
  assert.ok(!G.humans.some(h=>h.faction==='us'));
  console.log('PASS gunmen can shoot, kill, earn support credit and remain on station');

  reset();
  assert.equal(takeWatch(s,Infinity),false);
  assert.equal(takeWatch(s,0),false);
  const retire=takeWatch(s,20);
  assert.equal(typeof retire,'function');
  assert.equal(G.mates.length,2);
  const guards=G.mates.slice();
  tick();
  assert.ok(sendTeam(s,2));
  const paid=G.mates.slice(2);
  assert.equal(G.mates.length,4);
  assert.ok(G.mates.every(m=>m.h.slot>=0));
  assert.equal(takeWatch(s,20),false,'the same sortie cannot request another handoff');
  retire();retire();
  assert.equal(G.mates.length,4);
  assert.ok(guards.every(m=>!m.h.removed));
  assert.ok(paid.every(m=>G.mates.includes(m)&&!m.h.hidden));
  const finishNext=takeWatch(s,45);
  retire();
  assert.equal(G.mates.length,4,'an old callback cannot end a new handoff');
  assert.ok(s.relief);
  for(let i=0;i<46*20;i++)updateField(s,.05);
  assert.equal(G.mates.length,4);
  assert.ok(paid.every(m=>G.mates.includes(m)&&!m.h.hidden));
  assert.ok(!s.relief);
  const endThird=takeWatch(s,40);
  finishNext();
  for(let i=0;i<6*20;i++)updateField(s,.05);
  assert.equal(G.mates.length,4);
  assert.ok(paid.every(m=>!m.h.removed));
  endThird();
  clearSquad(s);
  assert.equal(G.mates.length,0);
  assert.ok(!G.humans.some(h=>h.faction==='us'));
  s.phase='dead';assert.equal(takeWatch(s,20),false);
  console.log('PASS relief guards and purchased infantry stay after manual and timed handoffs');

  reset();tick();
  const reliefEnemy=G.enemies[0];
  reliefEnemy.h.pos.set(-2,0,-21);reliefEnemy.h.animate(dt);
  assert.ok(takeWatch(s,45));
  for(let i=0;i<60*35&&reliefEnemy.h.alive;i++){
    G.t+=dt;updateField(s,dt);
    for(const m of G.mates){m.update(dt);m.h.update(dt);}
    reliefEnemy.h.update(dt);
  }
  assert.equal(reliefEnemy.h.alive,false);
  assert.equal(s.supportKills,1);assert.equal(s.earned,20);
  console.log('PASS replacement guards engage while the player is airborne, with support credit');

  reset();tick();
  assert.ok(sendTeam(s,2));assert.ok(sendTeam(s,2));
  const returnToPost=takeWatch(s,40);
  const both=G.mates.slice();
  assert.equal(both.length,4);
  for(let i=0;i<680&&s.cleared<1;i++){
    tick(.05);
    for(const m of G.mates){m.update(.05);m.h.update(.05);}
    for(const e of G.enemies)if(e.h.alive){
      e.h.pos.set((e.watch.id-3)*2,0,-24);
      e.h.update(.05);
    }
  }
  assert.equal(s.cleared,1,'combined ground defense can stop an exposed first wave');
  assert.equal(s.supportKills,5);
  assert.equal(s.money,200+5*20+120);
  assert.equal(G.mates.length,4,'a wave transition must not recall the relief guards');
  tick();assert.equal(s.wave,2);
  returnToPost();
  assert.equal(G.mates.length,4);
  assert.ok(G.mates.every(m=>both.includes(m)&&m.h.alive));
  console.log('PASS both squads defend concurrently across a wave transition, no duplicate credit');

  for(const finish of [false,true]) {
    reset(); tick();
    AI.forceDown=1;
    const foe=G.enemies[0];
    const dir=new THREE.Vector3(0,0,-1);
    s.supporting=true;
    foe.h.hurt(105,dir,'torso',J.P,{bullet:true});
    s.supporting=false;
    assert.ok(foe.downed);
    if(finish)foe.h.hurt(105,dir,'torso',J.P,{bullet:true});
    for(let i=0;i<60*19 && foe.h.alive;i++){
      G.t+=dt; foe.update(dt); foe.h.update(dt);
    }
    assert.equal(foe.h.alive,false);
    assert.equal(s.supportKills,finish?0:1,'a delayed bleed-out retains its source unless another shot finishes it');
    assert.equal(s.earned,finish?40:20);
  }
  AI.forceDown=0;
  console.log('PASS delayed squad credit and full reward for a player finishing shot');

  reset();
  P.pos.set(0,.25,-47.5);
  tick();
  assert.ok(G.enemies[0].h.pos.distanceTo(P.pos)>18,'do not materialize a patrol next to a forward player');
  console.log('PASS a forward defense cannot be ambushed by a spawn at point-blank range');

  reset();
  let peak=0;
  for(let i=0;i<19000 && s.cleared<20;i++){
    tick(.05);
    for(const e of G.enemies)if(e.h.alive)e.h.hurt(5000,new THREE.Vector3(0,0,-1),'torso',J.P,{force:10});
    peak=Math.max(peak,G.humans.length);
  }
  assert.equal(s.cleared,20);
  assert.ok(peak<=16,'bounded corpses in a long run');
  assert.equal(s.supportKills,0);
  assert.ok(s.kills>300 && s.kills===s.serial);
  assert.equal(D.q.length,0); assert.equal(D.p5,null);
  console.log('PASS 20 rounds with real actors', {kills:s.kills,peak});
} finally {
  clearHumans();
  Math.random=rnd;
}
