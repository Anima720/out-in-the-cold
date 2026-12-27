// The real soldier mesh, clips, enemy state machine and collision queries.
// Only Canvas and the audio/particles sinks are replaced.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { G, THREE as T, V3, mulberry32, reseed } from '../src/core.js';
import { P } from '../src/player.js';
import { TX,M } from '../src/mats.js';
import { J, initHumans, clearHumans } from '../src/humans.js';
import { addBox } from '../src/physics.js';
import { createRun } from '../src/survival-rules.js';
import { deployEnemy, updateField } from '../src/survival-field.js';
import { updateCrowd } from '../src/crowd.js';
import { updateAI } from '../src/ai.js';
import { clearBodies } from '../src/mobile-collision.js';
import { AI, TOK, suppress, enemyFireAt } from '../src/combat.js';
import { Raider } from '../src/raider.js';
import { directSections } from '../src/field-command.js';
import { knownContact, scanContact, clearContact } from '../src/contact.js';

const ctx=new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)})},
  {get:(o,key)=>o[key]??(()=>({addColorStop(){}}))});
globalThis.document={createElement:()=>({getContext:()=>ctx})};
globalThis.Image=class {};
const asset=name=>readFileSync(new URL('../assets/'+name+'.json',import.meta.url),'utf8');
globalThis.window={__AV:{},__AVANIM:JSON.parse(asset('motion/anims'))};
for(const id of ['mm01','mm03','mm04','jugg'])window.__AV[id]={mesh:asset('avatars/'+id)};
G.scene=new T.Scene();G.camera=new T.PerspectiveCamera();
G.state='play';G.lvl=5;G.groundFn=()=>0;
const noop=()=>{};
let shots=0;
G.fx=new Proxy({alpha:{spawn:noop},add:{spawn:noop},muzzle:()=>shots++},
  {get:(o,key)=>o[key]??noop});
TX.camoRU=TX.camoUS={map:null,normalMap:null,orm:null};
M.pWhite=new T.MeshStandardMaterial();
initHumans();
P.damage=P.addShake=noop;
let s;
function reset(campaign=false){
  clearBodies();clearHumans();G.resetCombat();
  Math.random=mulberry32(419);reseed(111);
  G.enemies.length=G.boxes.length=G.rockets.length=0;
  G.frame=G.t=shots=0;G.lastEnemyNade=10000;G.lastShotT=-9;G.sortie=null;G.bark=noop;
  P.pos.set(0,.15,-3);P.eye.set(0,1.78,-3);P.chest.set(0,1.25,-3);P.alive=true;
  s=G.survival=campaign?null:createRun();
  if(s){s.phase='combat';s.wave=6;s.waveTime=10;}
}
function soldier(x,z,slot=0,role='ak'){
  const unit={role,lane:'north',slot,team:0,bounty:40};
  const id=s&&++s.serial;
  if(s)s.live.set(id,unit);
  const e=s?deployEnemy(s,unit,id):new Raider(x,z,{wk:role});
  e.takeSpot({x,z,post:true,lean:0,tier:2},[]);
  e.state='cover';e.coverT=16;e.t=9;
  const h=e.h;
  h.pos.set(x,0,z);h.aim.set(0,0,1);h.yaw=Math.PI;h.firstPose=true;h.update(.02);
  assert.ok(h.av?.st);
  return e;
}
function step(dt=1/30){
  G.frame++;G.t+=dt;G.dt=dt;
  if(s){s.time+=dt;updateField(s,dt);}
  updateAI(dt);updateCrowd(dt);
  for(const h of G.humans)h.update(dt);
}
const scan=e=>scanContact(e,.03,e.h.j[J.Hc],Infinity,null,true);

for(const campaign of [false,true]){
  reset(campaign);
  const lead=soldier(0,-21),support=soldier(3,-22,1,'pkm'),wing=soldier(-4,-19,2,'smg');
  const team=[lead,support,wing],voices=[];
  G.bark=id=>voices.push(id);
  for(const now of [1,1.08,2.2]){
    G.lastShotT=G.t=now;
    for(const e of team)assert.ok(scan(e));
  }
  const o=lead.observation;
  assert.equal(o.volleys,2,'one automatic burst should not count as many sightings');
  const fix=o.point.clone();
  addBox(-9,0,-13,9,3,-12);
  P.pos.x=P.eye.x=P.chest.x=2;
  G.lastShotT=G.t=2.73;
  for(const e of team){scan(e);assert.equal(e.seen,false);}
  directSections(AI.command,suppress);
  assert.equal(AI.command.orders,1);
  assert.equal(AI.command.crossings,1);
  assert.equal(AI.command.suppressed,1);
  assert.equal(lead.h.gesture?.code,'sweep');
  assert.deepEqual(voices,['RU_06']);
  assert.equal(support.state,'supp');assert.ok(support.suppPoint.equals(fix));
  assert.equal(TOK.n,0);assert.ok(o.point.equals(fix));
  assert.ok(lead.h.lookSweep);
  if(campaign)assert.equal(wing.coverT,.36);
  else assert.ok(wing.watch.crossUntil>G.t);
  G.t+=10;
  directSections(AI.command,suppress);
  assert.equal(knownContact(lead),null);assert.equal(lead.h.lookSweep,0);
  clearContact(lead);assert.equal(lead.observation,null);
}
console.log('PASS observed volleys, hand signal, voice, suppression and frozen search in both modes');
reset();
const observer=soldier(0,-48);
s.front={phase:3,visibility:.35};
assert.equal(scan(observer),null);
s.front.visibility=1;
assert.ok(scan(observer)&&observer.seen);
G.sortie={};
assert.equal(scan(observer),null);
console.log('PASS whiteout visibility and loss of ground contact on sortie');

for(const mode of ['direct','wall','damaged','last','jammer']){
  reset();
  const e=soldier(0,-24,2,'ak12');
  const box=addBox(-1.5,0,-6,1.5,2,-4);
  box.service='gen';let hits=0,warn=-1;
  box.stormHit=(damage,p,dir)=>{
    assert.ok(damage>0&&Math.abs(p.z+6)<.01&&dir.z>.9&&G.t-warn>=.8);hits++;
  };
  const gen={id:'gen',active:true,broken:false,targets:[V3(0,1.32,-5)]};
  s.facility={units:mode==='jammer'?{jammer:gen}:{gen}};
  s.facilityThreat=(id,m)=>{assert.ok(e===m&&id==='gen');warn=G.t;};
  for(let i=0;i<60;i++){
    if(i===12){
      if(mode==='wall')addBox(-2,0,-11,2,2.4,-10);
      if(mode==='damaged')gen.broken=true;
      if(mode==='last')s.sent=s.plan.units.length;
    }
    step();
  }
  assert.equal(warn>=0,mode!=='jammer');
  assert.equal(hits,mode==='direct'?4:0,mode);
  if(hits)assert.equal(e.h.feed.capacity-e.h.feed.left,hits);
}
console.log('PASS warning and live muzzle, interruption by obstruction or damage, no final straggler diversion');

reset();
{
  const e=soldier(0,-18,1,'pkm'),j=e.h.j;
  j[J.Hc].set(0,1.61,-18);j[J.W0].set(0,1.41,-17.92);j[J.W1].set(0,1.41,-16.8);
  const wall=addBox(-1,0,-17.25,1,2.32,-17.12);
  let contact=null;
  wall.stormHit=(d,p)=>{contact=p.clone();};
  enemyFireAt(e,j[J.W1],V3(0,1.42,-5));
  assert.equal(shots,1);
  assert.ok(contact&&Math.abs(contact.z+17.25)<.0005,'a protruding barrel bypassed cover');
}
console.log('PASS suppressive fire strikes the near face of the wall');

for(const mode of ['haul','campaign','wall','hit','finish']){
  reset(mode==='campaign');AI.forceDown=1;
  const v=soldier(0,-16),e=soldier(.3,-16.82,1);
  if(mode==='wall')addBox(-3,0,-17.67,3,1.42,-17.55);
  const from=v.h.pos.clone();
  v.h.hurt(130,V3(0,0,-1),'torso',J.Ne,{bullet:true,force:7});
  assert.ok(v.downed);
  const left=v.bleedT;
  for(let i=0;i<110;i++){
    step();
    if(i===58&&mode!=='wall'){
      assert.ok(v.dragged===e&&e.h.hauling&&v.h.down.tug>.9);
      assert.ok(e.h.j[J.HL].distanceTo(v.h.j[J.SR])<.235,'glove missed the vest');
      assert.ok(Math.abs(left-G.t-v.bleedT)<.01);
      if(mode==='hit')e.h.hurt(32,V3(0,0,-1),'arm',J.EL,{bullet:true});
      if(mode==='finish')v.h.hurt(80,V3(0,0,-1),'head',J.Hc,{bullet:true});
    }
    if(i===60&&['hit','finish'].includes(mode))assert.ok(!e.relieve&&!e.h.handL&&!v.dragged);
  }
  assert.ok(!e.relieve&&!e.h.handL&&!v.dragged);
  const length=from.distanceTo(v.h.pos);
  if(mode==='wall')assert.equal(AI.command.rescues,0);
  else if(mode==='hit'||mode==='finish')assert.ok(length<1);
  else assert.ok(length>1.6&&length<2.15);
  while(G.t<left+.25)step();
  assert.equal(v.h.alive,false,'drag cannot reset bleed-out');
  if(s)assert.ok(s.kills===1&&s.earned===40&&!s.live.has(v.watch.id));
}
console.log('PASS compatible rescue, real grip, obstruction, rescuer hit, finishing shot and one ticket per casualty');

for(const fps of [24,60,120]){
  reset();const e=soldier(0,-5),h=e.h,dt=1/fps;
  for(let i=0;i<fps;i++)h.update(dt);
  let lifted=0,count=0,drift=0,switches=0,last=-1;
  for(let i=0;i<2*fps;i++){
    h.yaw=Math.PI+Math.min(i*dt*3.7,Math.PI*.65);
    h.aim.set(-Math.sin(h.yaw),0,-Math.cos(h.yaw));h.update(dt);
    const st=h.av.st;
    if(st.swingBoot>=0){
      const foot=st.swingBoot?J.AL:J.AR;
      if(last!==st.swingBoot){last=st.swingBoot;switches++}
      const j=h.j[foot],old=h.lj[foot];
      drift=Math.max(drift,Math.hypot(j.x-old.x,j.z-old.z));
      const other=h.j[st.swingBoot?J.AR:J.AL];lifted=Math.max(lifted,other.y-j.y);count++;
    }
  }
  assert.ok(count>0&&switches>=2&&lifted>.045&&drift<.01,'turning feet slipped at '+fps+' fps');
  h.vel.set(0,0,4.8);h.aim.set(0,0,1);h.yaw=Math.PI;
  for(let i=0;i<fps/3;i++){h.pos.z+=4.8*dt;h.update(dt)}
  const hz=h.pos.z;
  h.vel.setScalar(0);addBox(-2,0,hz+.44,2,2.7,hz+.73);
  h.hurt(500,V3(0,0,1),'torso',J.P,{force:6,bullet:true});
  assert.ok([J.SL,J.SR,J.P].includes(h.rag.caught));
  assert.ok(Math.abs(h.momentum.z-4.8)<.05&&h.j[J.P].z-h.rag.prev[J.P].z>.055);
  for(let i=0;i<fps*2;i++)h.update(dt);
  assert.ok(h.j[J.P].z<hz+.44&&h.j[J.P].y<.5);
  assert.ok(h.j.every(v=>Number.isFinite(v.lengthSq())));
}
reset(true);
const runner=soldier(0,-6),h=runner.h;
h.vel.z=4.4;
for(let i=0;i<20;i++){h.pos.z+=h.vel.z/60;h.update(1/60);}
h.vel.z=0;h.update(1/60);
assert.ok(h.brake>.5);
for(let i=0;i<40;i++)h.update(1/60);
assert.ok(h.brake<.01);
for(const kind of ['knife','butt']){
  h.meleeT=0;h.meleeKind=kind;
  for(let i=0;i<26;i++)h.update(1/60);
  const j=h.j;
  assert.ok(j[J.Hc].distanceTo(j[J.Ne])<.148);
  assert.ok(j[J.SR].distanceTo(j[J.Hc])<.25);
  G.camera.position.copy(j[J.ER]).add(V3(0,0,.46));
  h.render();
  assert.ok(h.av.mesh.visible,'nearby elbow hid the soldier');
}
console.log('PASS 24–120 Hz turning foot contact, sudden stop, shoulder and collar, momentum and wall contact');
