// Exercise the operator clock and the moving Mi-24 with the actual field
// colliders. Stub rendering, audio and the unrelated ground squad.
import assert from 'node:assert/strict';
import { createHostiles } from '../src/watch-hostiles.js';
import { G, THREE as T, mulberry32, reseed } from '../src/core.js';
import { P } from '../src/player.js';
import { WP } from '../src/weapon.js';
import { HUD } from '../src/hud.js';
import { W } from '../src/world.js';
import { ground5 } from '../src/station.js';
import { createRun, wavePlan } from '../src/survival-rules.js';
import { launchSortie } from '../src/sortie.js';
import { SYSTEMS, updateIncoming } from '../src/sortie-weapons.js';
import { markable } from '../src/sortie-intercept.js';
import { clearInput, endFrame, input } from '../src/input.js';

const noop=()=>{};
const ctx=new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)})},
  {get:(o,k)=>o[k]??(()=>({addColorStop:noop}))});
const element=()=>({style:{setProperty:noop},classList:{add:noop,remove:noop},
  append:noop,remove:noop,querySelector:element,getContext:()=>ctx});
globalThis.document={createElement:element};
globalThis.innerHeight=720;
const clouds={reset:noop,update:noop,pause:noop};
const flightRig={clouds,attach:()=>({}),detach:noop};
HUD.root=element();
HUD.show=HUD.setPrompt=HUD.setThreat=noop;
let message;
HUD.toast=text=>{message=text;};
W.sky={scale:new T.Vector3(1,1,1),material:{uniforms:{uFog:{value:0}}}};
W.fogDensity=.01;
G.scene=new T.Scene();
G.scene.fog=new T.FogExp2(0,W.fogDensity);
G.camera=new T.PerspectiveCamera(75,16/9,.05,1900);
G.camera.position.set(0,1.7,-4);
G.fx=new Proxy({add:{spawn:noop},alpha:{spawn:noop}},{get:(o,k)=>o[k]??noop});
Object.assign(G,{state:'play',lvl:5,groundFn:ground5});
P.alive=P.enabled=true;
WP.throwT=-1;
Math.random=mulberry32(731);
reseed(718);

function run(mode,hz=60){
  clearInput();
  message='';
  G.stats.shots=G.stats.hits=0;
  const s=G.survival=createRun(),dt=1/hz,plan=wavePlan(5);
  const unit=plan.units.find(u=>u.role==='hind');
  Object.assign(s,{phase:'combat',wave:5,plan,flightRig,takeWatch:noop,ui:{render:noop}});
  s.live.set(1,unit);
  s.hostiles=createHostiles(s);
  s.targets=()=>[...s.hostiles.targets];
  const impacts=[];
  s.strike=(p,r,d,kind)=>{
    impacts.push(p.clone());
    s.hostiles.strike(p,r,d,true,kind);
  };
  const v=s.hostiles.spawn(unit,1),cash=s.money;
  assert.ok(v?.collider?.parts.length>10);
  assert.ok(launchSortie(s,mode));
  const op=G.sortie,{f}=op;
  function step(n=1){
    for(let i=0;i<n;i++){
      G.frame++;G.t+=dt;G.dt=dt;s.time+=dt;
      updateIncoming(s,dt);
      s.hostiles.update(dt);
      G.sortie?.update(dt);
      endFrame();
    }
  }
  input.pressed.add('Space');
  step();
  assert.equal(f.phase,'active');
  assert.equal(G.stats.shots,0);
  function credit(){
    assert.equal(s.kills,1);
    assert.equal(s.supportKills,1);
    assert.equal(s.live.size,0);
    assert.equal(s.money-cash,unit.bounty/2);
    assert.ok(!v.active && (v.crashing||v.dead));
    assert.ok(G.stats.hits<=G.stats.shots);
  }
  function dispose(){
    op.stop();
    assert.ok(!G.sortie&&P.enabled);
    s.hostiles.dispose();
    assert.equal(v.collider,null);
    G.survival=null;
  }
  return {s,v,f,op,step,impacts,credit,dispose};
}

// Hold R and fire on the inbound pass against a moving Mi-24.
for(const hz of [24,60,144])for(const weapon of [0,1]){
  const {v,f,step,impacts,credit,dispose}=run(9,hz);
  input.down.add('KeyR');
  input.pressed.add(weapon?'Digit2':'Digit1');
  input.lmb=true;
  for(let i=0;i<7*hz&&v.active;i++)step();
  assert.equal(v.hp,0);
  assert.equal(f.kills,1);
  assert.equal(f.hits,G.stats.hits);
  assert.ok(impacts.some(p=>p.y>15));
  credit();
  dispose();
}
console.log('PASS manual re-attack with live Mi-24 maneuver, cannon and rockets at 24/60/144 Hz');

// On the orbiting gunship the ground focal point lies beyond the helicopter.
// Point the real camera through its fuselage. A detached round must resolve
// exactly once while the handoff is still in progress.
function aimThrough(f,v,weapon){
  const eye=G.camera.position;
  for(let i=0;i<5;i++){
    const y=ground5(f.focus.x,f.focus.z)+.16;
    f.focus.lerpVectors(eye,v.pos,(eye.y-y)/(eye.y-v.pos.y));
  }
  input.pressed.add('Digit'+(weapon+1));
  input.lmbPressed=true;
}
for(const weapon of [0,1,2])for(const late of [false,true]){
  const {v,f,s,op,step,impacts,credit,dispose}=run(10);
  step(143);
  aimThrough(f,v,weapon);
  const amount=SYSTEMS[10][weapon].power;
  v.hurt(v.hp-amount*.5);
  step();
  assert.equal(f.airAim,true);
  assert.equal(G.stats.shots,1);
  assert.equal(f.shots.length,1);
  assert.equal(impacts.length,0);
  if(late){
    op.complete();
    assert.equal(f.phase,'return');
    assert.equal(s.incoming.length,1);
    assert.equal(f.late.pending,1);
    assert.ok(!s.incoming[0].mesh);
    updateIncoming(s,0);
    assert.equal(f.late.pending,1);
  }
  step(65);
  assert.equal(impacts.length,1);
  assert.ok(impacts[0].y>15);
  assert.equal(G.stats.hits,1);
  assert.equal(f.late.pending,0);
  assert.equal(f.late.hits,Number(late));
  assert.equal(f.late.kills,Number(late));
  assert.equal(f.kills,Number(!late));
  if(!late)op.complete();
  step(165);
  assert.ok(!G.sortie&&P.enabled);
  assert.equal(f.kills,1);
  assert.equal(f.hits,1);
  assert.match(message,/击杀 1/);
  assert.equal(impacts.length,1);
  credit();
  dispose();
}
console.log('PASS all gunship calibres, visible and detached hits, single kill, payout and handoff receipt');

// The later turning pass evades a slow shell. The missed shell continues
// to the snow instead of bursting at its predicted intercept point.
{
  const {v,f,step,impacts,dispose}=run(10);
  step(235);
  aimThrough(f,v,2);
  step();
  assert.equal(f.airAim,true);
  step(68);
  assert.equal(impacts.length,1);
  const p=impacts[0];
  assert.ok(Math.abs(p.y-ground5(p.x,p.z))<.25);
  assert.equal(v.hp,v.maxHp);
  assert.equal(G.stats.hits,0);
  dispose();
}
console.log('PASS missed shell continues past air prediction to ground');

// Exclude airframes from ground-only runs and drop lock immediately when
// changing from pilot rockets to bombing. The pilot can reacquire afterwards.
{
  const {v,f,step,dispose}=run(9);
  input.down.add('KeyR');
  input.pressed.add('Digit2');
  step(72);
  assert.ok(f.tracked===v.target);
  input.pressed.add('Digit3');
  step();
  assert.ok(!markable(9,2,v.target)&&!f.airAim&&!f.tracked);
  step(9);
  assert.equal(f.contacts.length,0);
  input.pressed.add('Digit1');
  step(9);
  assert.ok(f.tracked===v.target&&f.contacts.length===1);
  dispose();
}
{
  const {v,f,s,step,dispose,impacts}=run(8);
  step(160);
  assert.equal(markable(8,0,v.target),false);
  assert.equal(f.contacts.length,0);
  f.focus.copy(v.pos);
  input.lmbPressed=true;
  step();
  assert.equal(f.airAim,false);
  assert.equal(f.shots.length,3);
  assert.ok(f.shots.every(q=>!q.direct));
  assert.equal(f.ammo[0],2);
  assert.equal(G.stats.shots,3);
  step(112);
  assert.equal(impacts.length,3);
  assert.ok(impacts.every(p=>Math.abs(p.y-ground5(p.x,p.z))<.01));
  assert.equal(v.hp,v.maxHp);
  assert.equal(s.kills,0);
  assert.equal(G.stats.hits,0);
  dispose();
}
console.log('PASS bomb selection drops air lock and one designated pass records three ground-only stores');
