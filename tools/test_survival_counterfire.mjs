// Run with node --test tools/test_survival_counterfire.mjs. Real infantry,
// sentry, physics rays, cover and rocket updates; no WebGL or audio device.
import assert from 'node:assert/strict';
import {test,after} from 'node:test';
import {TOK,enemyFireAt,shootAt} from '../src/combat.js';
import {G,THREE as T,V3,mulberry32,reseed} from '../src/core.js';
import {P} from '../src/player.js';
import {TX} from '../src/mats.js';
import {S} from '../src/station.js';
import {initHumans,clearHumans,J} from '../src/humans.js';
import {addBox} from '../src/physics.js';
import {clearContact,scanContact} from '../src/contact.js';
import {Raider} from '../src/raider.js';
import {updateRockets} from '../src/vehicles.js';
import {createRun} from '../src/survival-rules.js';
import {deployEnemy} from '../src/survival-field.js';
import {deploySentry} from '../src/watch-sentry.js';

const ctx=new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)})},
  {get:(o,k)=>o[k]||(()=>({addColorStop(){}}))});
globalThis.window={};globalThis.document={createElement:()=>({getContext:()=>ctx})};
TX.camoRU=TX.camoUS={map:null,normalMap:null,orm:null};
G.scene=new T.Scene();G.camera=new T.PerspectiveCamera();G.groundFn=()=>0;
const noop=()=>{},rnd=Math.random;
let shots=0,blasts=[];
G.fx=new Proxy({alpha:{spawn:noop},add:{spawn:noop},muzzle(){shots++;},
  explosion(p){blasts.push(p.clone());}},{get:(o,k)=>o[k]??noop});
initHumans();
let s;
const dt=.04;
function reset(wave=12){
  for(const p of [...s?.sentries||[]])p.dispose();
  G.resetCombat();clearHumans();G.enemies.length=G.boxes.length=G.mates.length=G.rockets.length=0;
  Math.random=mulberry32(192);reseed(719);
  G.frame=0;G.t=0;G.dt=dt;G.lvl=5;G.state='play';G.paused=false;
  P.pos.set(0,0,37);P.eye.set(0,1.7,37);P.chest.set(0,1.1,37);P.alive=true;P.god=true;
  S.cover=[];s=G.survival=createRun();s.sentries=[];s.phase='combat';s.wave=wave;s.wing={helo:null};
  shots=0;blasts=[];
  // Station wall between the test range and the player.
  addBox(-60,-1,19,60,5,19.4);
}
after(()=>{reset();G.survival=null;Math.random=rnd;});
function soldier(role,x=0,z=-28){
  const unit={role,slot:0,team:0,lane:'north',bounty:40};
  const id=++s.serial;s.live.set(id,unit);
  const e=deployEnemy(s,unit,id),h=e.h;
  e.freeSpot();e.path.length=0;e.state=e.jugg?'pause':'cover';e.t=e.coverT=120;
  h.pos.set(x,0,z);h.yaw=Math.PI;h.aim.set(0,0,1);h.update(dt);
  return e;
}
function post(x=0,z=-8){
  const p=deploySentry(s,V3(x,0,z),0);
  p.fired=1;p.lastShot=G.t;
  return p;
}
function plane(x=0,y=26,z=11){
  return s.wing.helo={pos:V3(x,y,z),vel:V3(),hp:1600,alive:true,
    hurt(dmg){if(!this.alive)return false;this.hp-=dmg;this.alive=this.hp>0;return true;}};
}
function step(n=1,until=()=>false){
  for(let i=0;i<n;i++){
    G.t+=dt;s.time+=dt;G.frame++;
    for(const e of G.enemies)e.update(dt);
    for(const h of G.humans)h.update(dt);
    if(until())return true;
  }
  return false;
}
test('an exposed sentry draws an aimed burst, destruction releases the lock and a second sentry draws fire',()=>{
  reset();
  const e=soldier('ak'),p=post();
  assert.ok(step(160,()=>p.hp<p.maxHp),'assault rifle never engaged a visible MG');
  assert.ok(shots>0&&p.hp>0);
  const other=post(5);
  p.hurt(5000);
  assert.equal(e.watch.counter?.target===p,false);
  assert.ok(step(150,()=>other.hp<other.maxHp));
  clearContact(e);
  assert.ok(!e.watch.counter);
  assert.equal(TOK.n,0);
});
test('a wall raised after target acquisition blocks fire, removal permits reacquisition',()=>{
  reset();
  const e=soldier('ak12'),p=post();
  assert.ok(step(100,()=>e.watch.counter?.target===p));
  addBox(-4,-1,-19,4,3,-18);
  step(85);
  assert.equal(shots,0);assert.equal(p.hp,p.maxHp);
  G.boxes.pop();p.lastShot=G.t;
  assert.ok(step(130,()=>p.hp<p.maxHp));
});
test('shotgun and SMG do not snipe distant guns; the same weapons hurt a nearby tripod',()=>{
  for(const role of ['saiga','smg']){
    reset();const e=soldier(role,0,-48),p=post();
    step(100);assert.equal(p.hp,p.maxHp);
    e.h.pos.z=-13;p.lastShot=G.t;
    assert.ok(step(100,()=>p.hp<p.maxHp));
    if(role==='saiga')assert.ok(p.maxHp-p.hp>e.w.dmg,'only the centre pellet hit');
  }
});
test('a sentry intercepts a real enemy round aimed beyond it; friendly fire and a nearer wall do not hurt it',()=>{
  reset();
  const e=soldier('ak'),p=post();
  const a=V3(0,.56,-13),b=V3(0,.56,-3);
  shootAt(e.h,a,b,{dmg:11,spread:0,defendersOnly:true});
  assert.equal(p.hp,p.maxHp-11);
  shootAt({faction:'us'},a,b,{dmg:11,spread:0});
  assert.equal(p.hp,p.maxHp-11);
  addBox(-1,0,-11,1,1.7,-10);
  enemyFireAt(e,a,b);assert.equal(p.hp,p.maxHp-11);
});
test('no counterfire through friendly ranks, while seated, or during a withdrawal',()=>{
  reset();
  const e=soldier('ak'),p=post(),shield=soldier('smg',0,-16);
  shield.update=noop;
  step(80);assert.equal(p.hp,p.maxHp);
  shield.h.hidden=true;
  e.ride={};step(55);assert.equal(p.hp,p.maxHp);
  e.ride=null;s.phase='prepare';step(55);assert.equal(p.hp,p.maxHp);
});
test('early waves limit counterfire and do not expose the escort to ordinary small arms',()=>{
  reset(1);
  soldier('ak',0,-52);const t=post(),heli=plane();
  step(95);
  assert.equal(t.hp,t.maxHp);assert.equal(heli.hp,1600);
  reset(30);soldier('ak');const high=plane();step(120);assert.equal(high.hp,1600);
});
test('a moving enemy halts for a burst and resumes the same patrol without a player sighting',()=>{
  reset();
  const e=soldier('ak12'),p=post(5);
  const goal={x:0,z:-1,tier:0};
  assert.ok(e.takeSpot(goal));
  assert.ok(step(80,()=>e.watch.counter?.target===p));
  const hold=e.h.pos.clone();
  assert.ok(step(100,()=>!e.watch.counter));
  assert.ok(e.h.pos.distanceTo(hold)<.1&&e.state==='advance'&&e.spot===goal);
  step(14);
  assert.ok(e.h.pos.z>hold.z+1);
  assert.equal(e.seen,false);assert.ok(!e.contact);
  assert.equal(TOK.n,0);
});
test('a firing line shares targets; heavy guns cannot all turn skyward at once',()=>{
  for(const [wave,limit] of [[1,1],[16,2]]){
    reset(wave);const p=post(),air=plane();
    const team=Array.from({length:8},(_,i)=>soldier(i%2?'ak':'pkm',i*2-7,-25));
    let high=0,sky=0;
    for(let i=0;i<80;i++){
      p.lastShot=G.t;step();
      high=Math.max(high,team.filter(e=>e.watch.counter?.target===p).length);
      sky=Math.max(sky,team.filter(e=>e.watch.counter?.target===air).length);
    }
    assert.equal(high,limit);
    assert.equal(sky,wave===1?0:1);
  }
});
test('a silent distant decoy is ignored, and a close player takes priority over an active gun',()=>{
  reset();
  const e=soldier('ak',0,-42),p=post();
  p.lastShot=-Infinity;
  step(85);assert.equal(shots,0);
  p.lastShot=G.t;
  assert.ok(step(50,()=>e.watch.counter?.target===p));
  P.pos.set(3,0,-38);P.eye.set(3,1.7,-38);P.chest.set(3,1.1,-38);
  e.losT=0;step();
  assert.ok(e.seen&&!e.watch.counter);
  assert.ok(e.contact.foot.distanceTo(P.pos)<.01);
  assert.equal(p.hp,p.maxHp);
});
test('a snow bank between the muzzle and the tripod stops an otherwise exposed shot',()=>{
  reset();
  const e=soldier('ak'),p=post(),ground=G.groundFn;
  try{
    G.groundFn=(x,z)=>z< -16&&z> -20?2.5:0;
    step(100);assert.equal(p.hp,p.maxHp);assert.ok(!e.watch.counter);
  }finally{G.groundFn=ground;}
  p.lastShot=G.t;
  assert.ok(step(100,()=>p.hp<p.maxHp));
});
test('no support means no polling or route changes; a pause never consumes a pending round',()=>{
  reset();
  const e=soldier('ak'),eye=e.h.j[J.Hc];
  step(40);assert.equal(e.watch.probeAt,undefined);
  const p=post();
  assert.ok(step(80,()=>e.watch.counter?.target===p));
  const order=e.watch.counter,left=order.left;
  G.t=order.ready+.01;
  G.paused=true;
  assert.ok(e.watch.counterFire(e,eye,dt,Infinity));
  G.paused=false;
  assert.ok(e.watch.counterFire(e,eye,0,Infinity));
  assert.equal(order.left,left);assert.equal(shots,0);
  assert.ok(step(100,()=>p.hp<p.maxHp));
});
test('heavy guns must see the escort and cannot continue firing into a newly built roof',()=>{
  reset();
  const e=soldier('pkm'),h=plane();
  assert.ok(step(210,()=>h.hp<1600),'PKM never engaged the escort');
  const after=h.hp;assert.ok(after>=1450);
  addBox(-15,4,-37,15,4.6,10);step(125);
  assert.equal(h.hp,after);
  assert.ok(!e.watch.counter);
});
test('a single RPG cannot switch between ground and air to bypass reloading in either direction',()=>{
  reset();
  const e=soldier('rpg'),old=G.p5Rpg,eye=e.h.j[J.Hc];
  plane();let calls=0;
  try{
    G.p5Rpg=r=>{assert.ok(r.seen);calls++;return true;};
    assert.ok(step(200,()=>G.rockets.length===1));
    P.pos.set(0,0,5);P.eye.set(0,1.7,5);P.chest.set(0,1.1,5);
    scanContact(e,dt,eye,Infinity,null,true);
    e.decide(33,eye);assert.equal(calls,0);assert.ok(e.t>3.9);
    G.t=e.watch.rpgReady+.01;scanContact(e,dt,eye,Infinity,null,true);
    e.decide(33,eye);assert.equal(calls,1);assert.ok(e.watch.rpgReady>=G.t+3);
    // Even with the squad's shared anti-air timer manually cleared,
    // an individual still needs to reload after firing at the player.
    s.airRocketAt=0;e.watch.probeAt=0;e.t=60;
    step(60);assert.equal(G.rockets.length,1);
    assert.ok(step(90,()=>G.rockets.length===2));
  }finally{G.p5Rpg=old;}
});
test('anti-air RPG crosses real space and cannot bypass a wall or hit a repurchased escort',()=>{
  for(const action of ['contact','moving','block','replace','evade']){
    reset();
    soldier('rpg');const target=plane();
    if(action==='moving')target.vel.x=8;
    assert.ok(step(240,()=>G.rockets.length===1),'no physical projectile');
    assert.equal(G.rockets[0].home,null);
    assert.equal(target.hp,1600);
    if(action==='block')addBox(-5,-2,-16,5,40,-15.5);
    if(action==='replace'){target.alive=false;plane();}
    if(action==='evade')target.pos.x+=12;
    for(let i=0;i<160&&G.rockets.length;i++){
      target.pos.addScaledVector(target.vel,dt);updateRockets(dt);
    }
    assert.equal(G.rockets.length,0);
    if(action==='contact'||action==='moving'){
      assert.ok(target.hp<1600&&target.hp>=1300);assert.equal(blasts.length,1);
      assert.ok(blasts[0].distanceTo(target.pos)<3);
    }else{
      assert.equal(s.wing.helo.hp,1600);
      if(action==='block')assert.ok(blasts[0].z<=-15.5);
    }
  }
});
test('a campaign raider has no support targeting or background rocket behavior',()=>{
  reset();const h=plane(),p=post();G.survival=null;
  const e=new Raider(0,-20,{wk:'pkm'});e.t=e.coverT=60;e.state='cover';
  step(120);assert.equal(h.hp,1600);assert.equal(p.hp,365);assert.equal(G.rockets.length,0);
  assert.equal(e.watch,undefined);
});
