// CPU campaign regression for the real vehicles, riders and projectile loops.
// Uses a canvas stub for texture painting and skips scenery mesh generation.
// No WebGL, audio, checkpoints or game files are written.
// Run with: node tools/test_mobile_scenarios.mjs
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { readFile } from 'node:fs/promises';
import { basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const priv={'cave.js':'BTR,surfGround','part5.js':'StationHind,launchMissile,updateMissiles,Q'};
const bundle=await build({stdin:{resolveDir:fileURLToPath(new URL('../',import.meta.url)),contents:`
  import './src/combat.js';
  export { G,THREE,V3,reseed,mulberry32 } from './src/core.js';
  export { TX,M } from './src/mats.js';
  export { W } from './src/world.js';
  export { Builder } from './src/geom.js';
  export { P } from './src/player.js';
  export { HUD } from './src/hud.js';
  export { D } from './src/director.js';
  export { stageCarrier } from './src/carrier.js';
  export { BTR,surfGround } from './src/cave.js';
  export { StationHind,launchMissile,updateMissiles,Q } from './src/part5.js';
  export { ground5,buildStation,stationColliders } from './src/station.js';
  export { initHumans,clearHumans } from './src/humans.js';
  export { updateVehicles,fireRocket,clearVehicles } from './src/vehicles.js';
  export { sendHelos,updateHelos,clearHelos,helosBusy } from './src/helo.js';
  export { clearAssault } from './src/assault.js';
  export { raycast,los,addBox } from './src/physics.js';
  export { rayBody,travelBlocked,syncBody,insideBody } from './src/mobile-collision.js';
`},bundle:true,format:'esm',write:false,platform:'node',logLevel:'warning',plugins:[{
  name:'local-test-exports',setup(b) {
    b.onLoad({filter:/[\\/](cave|part5)\.js$/},async ({path})=>({
      contents:await readFile(path,'utf8')+'\nexport { '+priv[basename(path)]+' };'
    }));
  }
}]});
globalThis.window={};
const mod=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const {G,THREE,V3:v,stageCarrier,TX,M,W,Builder,P,HUD,D,BTR,surfGround,StationHind,launchMissile,
  updateMissiles,Q,ground5,buildStation,stationColliders,initHumans,clearHumans,updateVehicles,
  fireRocket,clearVehicles,sendHelos,updateHelos,clearHelos,helosBusy,clearAssault,
  raycast,los,addBox,rayBody,travelBlocked,syncBody,insideBody,reseed,mulberry32}=mod;
const {A,ROUTES,send}=window.__assault();
const noop=()=>{},blank=(w,h)=>({data:new Uint8ClampedArray(w*h*4)});
const ctx=new Proxy({createImageData:blank,getImageData:(x,y,w,h)=>blank(w,h),
  createRadialGradient:()=>({addColorStop:noop}),createLinearGradient:()=>({addColorStop:noop}),
  measureText:()=>({width:10})},{get:(o,k)=>o[k]??noop});
globalThis.document={createElement(tag){assert.equal(tag,'canvas');return {getContext:()=>ctx};}};
TX.camoRU=TX.camoUS=TX.wood=TX.bark={map:null,normalMap:null,orm:null};
G.scene=new THREE.Scene(); G.camera=new THREE.PerspectiveCamera();
G.fx=new Proxy({embers:{feed:noop},add:{spawn:noop},alpha:{spawn:noop}},{get:(o,k)=>o[k]??noop});
G.state='play'; G.groundFn=ground5; G.lvl=5;
G.bark=G.p2BtrDown=G.p5HeloDown=G.p5HindDown=G.onNearBlast=noop;
D.cur={id:'body-test'}; D.p5={truckHit:true}; G.hud=null;
HUD.toast=HUD.objective=HUD.setThreat=noop;
P.pos.set(-7,0,22); P.eye.set(-7,1.62,22); P.chest.set(-7,1.18,22); P.god=true;
Math.random=mulberry32(99); reseed(19); initHumans();
const dt=1/30;
function tick() { G.frame++; G.t+=dt; G.real+=dt; G.dt=dt; }
function clear() {
  clearVehicles(); clearAssault(); clearHelos(); clearHumans();
  G.enemies.length=0; G.boxes.length=0;
}
function advance(n,fn) { for(let i=0;i<n;i++){ tick(); fn(); } }
function station() {
  M.concrete=M.steel=new THREE.MeshStandardMaterial();
  W.mat={snow:M.steel,tree:M.steel,scrub:M.steel};
  W.geo={tree1:new THREE.BoxGeometry(),tree2:new THREE.BoxGeometry(),scrub:new THREE.BoxGeometry()};
  const originals=Object.getOwnPropertyDescriptors(Builder.prototype);
  for (const k of Object.keys(originals)) if (k!=='constructor') Builder.prototype[k]=function(){return this;};
  Builder.prototype.geometry=()=>new THREE.BoxGeometry(); // standalone rotating fan blades
  Builder.prototype.build=()=>[]; // station iterates the list of material batches
  try { buildStation(); stationColliders(); } finally { Object.defineProperties(Builder.prototype,originals); }
}
try {
  station();
  const boxes=G.boxes.length;
  for (const id of Object.keys(ROUTES)) send(id,2);
  assert.equal(A.veh.length,9);
  let frames=0;
  while (frames++<1200 && A.veh.some(e=>!e.arrived)) { tick(); updateVehicles(dt); }
  for (const e of A.veh) {
    assert.ok(e.arrived&&!e.dead&&Math.abs(e.s-e.L)<1e-6,e.rid+' stopped at '+e.s+'/'+e.L);
    assert.ok(!travelBlocked(e),'parked overlap '+e.rid);
  }
  assert.equal(G.boxes.length,boxes);
  console.log('PASS nine simultaneous routes, full distance, no overlap;',boxes,'static obstacles');
  const first=A.veh.find(e=>e.rid==='truckW');
  const local=(x,y,z)=>v(x,y,z).applyMatrix4(first.group.matrixWorld);
  const before=local(0,2,6),along=local(0,2,0).sub(before).normalize();
  assert.equal(first.rayTest(before,along,3).zone,'gate');
  advance(90,()=>updateVehicles(dt));
  assert.equal(first.rayTest(before,along,3),null);
  console.log('PASS moving tailgate');
  clear(); assert.equal(first.collider,null);
  for(const id of ['truckW','suvW']) {
    const vehicle=send(id,4), truck=vehicle.kind==='truck', centre=truck?2.38:1.56;
    advance(5,()=>{updateVehicles(dt);for(const r of vehicle.pax) r.h.update(dt);});
    const place=(x,y,z)=>v(x,y,z).applyMatrix4(vehicle.group.matrixWorld);
    function cabin(seat,origin) {
      const h=vehicle.pax[seat].h,d=h.j[0].clone().sub(origin).normalize();
      const exposed=h.rayTest(origin,d,16);
      assert.ok(exposed,id+' seat '+seat+' has no exposed head');
      assert.ok(!vehicle.rayTest(origin,d,exposed.t),id+' seat '+seat+' blocked at the exact actor hit distance');
      assert.ok(raycast(origin,d,16)?.ent===h,id+' seat '+seat+' behind glass');
      assert.equal(rayBody(vehicle,origin,d,16)?.zone,'glass');
    }
    cabin(0,place(0,centre,-9));
    const bonnet=place(0,truck?1.36:.78,-7);
    assert.ok(raycast(bonnet,v(0,0,1).transformDirection(vehicle.group.matrixWorld),12).ent===vehicle);
    if (!truck) {
      cabin(1,place(4,centre,-.16));
      cabin(3,place(4,centre,.84));
      cabin(2,place(-.42,centre,6));
    }
    clear();
  }
  console.log('PASS exposed cab occupants through glazing, low shots still hit metal');
  // Damage the same Raider that rides in the cab. The first shot only
  // wounds him. Losing a rear passenger must not change the vehicle path.
  function roadTest(id,mode,hz=30) {
    const truck=id.startsWith('truck'), obstacle=mode==='impact', live=mode==='wounded';
    const step=1/hz, e=send(id,truck?5:3), occupant=e.pax[0], h=occupant.h;
    const roll=()=>{
      G.frame++; G.t+=step; G.real+=step; G.dt=step;
      updateVehicles(step);
      for (const r of e.pax) if(r.h.alive){
        if(Object.hasOwn(r,'update'))r.update(step);
        if(r.ride.st!=='done')r.h.update(step);
      }
    };
    const ahead=(x,y,z)=>v(x,y,z).applyMatrix4(e.group.matrixWorld);
    const shootCab=dmg=>{
      const o=live ? ahead(-2.65,truck?2.51:1.73,truck?-2.47:-.29) : ahead(0,truck?2.4:1.56,-9);
      const d=h.j[0].clone().addScaledVector(v(0,1,0),live?.051:0).sub(o).normalize(), hit=raycast(o,d,13);
      assert.ok(hit?.ent===h&&hit.part==='head',id+' window shot');
      const count=e.rig.fractures?.length||0;
      const killed=hit.ent.hurt(dmg,d,hit.part,hit.joint,{bullet:true,point:hit.point});
      assert.equal(e.rig.fractures?.length,count+1);
      assert.ok(e.rig.fractures.at(-1).parent.material.name==='vehicle glass');
      return killed;
    };
    for(let i=0;i<hz;i++)roll();
    const hp=h.hp;
    assert.ok(!shootCab(5)&&h.alive&&h.hp===hp-20&&!e.braking&&e.cabDriver===h);
    if(live){
      e.pax[1].h.hurt(160,v(0,0,-1),'head',0,{bullet:true});
      assert.ok(!e.braking&&e.cabDriver===h);
      const pane=e.rig.fractures[0], door=e.doors[0].g;
      assert.ok(pane.parent.parent===door,'Side pane did not use the door hinge');
      const at=()=>pane.localToWorld(v().fromBufferAttribute(pane.geometry.attributes.position,0));
      const hinge=door.worldToLocal(at());
      const stages=new Set();
      for(let i=0;i<hz*36 && occupant.ride.st!=='done';i++){
        roll();stages.add(occupant.ride.st);
      }
      assert.deepEqual([...stages],['ride','turn','jump','land','done']);
      assert.equal(e.s,e.L);assert.ok(e.arrived&&!e.skid&&!e.cabDriver);
      assert.ok(h.alive&&h.hp===hp-20&&!h.sit&&!h.noWeapon&&!h.noCrowd&&h.grounded);
      assert.ok(G.enemies.includes(occupant)&&occupant.active&&!Object.hasOwn(occupant,'update'));
      assert.ok(e.doors[0].snd&&Math.abs(door.rotation.y)>1);
      assert.ok(door.worldToLocal(at()).distanceTo(hinge)<1e-5,'Glass mark drifted off the opening door');
      // A subsequent fatal shot on foot must act only on this infantryman.
      const end=e.pos.clone();h.hurt(300,v(0,0,1),'head',0,{bullet:true});roll();
      assert.ok(!h.alive&&!e.braking&&!occupant.ride.belt&&e.pos.equals(end));
      clear();assert.equal(e.rig.fractures,null);return;
    }
    const a=e.pos.clone(), angle=e.yaw, initial=e.v;
    assert.ok(shootCab(36)&&!h.alive&&!e.cabDriver&&e.braking&&!e.dead);
    if(obstacle){
      const p=ahead(0,0,-8.5);
      addBox(p.x-12,-9,p.z-.15,p.x+12,10,p.z+.15);
    }
    const n=e.pax.length;
    let top=0,last=e.v;
    for(let i=0;i<hz*4&&!e.arrived;i++){
      const previous=e.pos.clone();
      roll();
      const movement=e.pos.distanceTo(previous);
      assert.ok(movement<initial*step+.085&&e.v<=last+1e-6,id+' jumped or sped up');
      last=e.v;top=Math.max(top,movement);
    }
    assert.ok(e.skid&&e.arrived&&!e.dead&&e.v===0&&top>.02);
    assert.equal(e.skid.hit,obstacle);assert.ok(!travelBlocked(e));
    const dist=e.pos.distanceTo(a),off=Math.abs((e.pos.x-a.x)*Math.cos(angle)-(e.pos.z-a.z)*Math.sin(angle));
    if(obstacle)assert.ok(dist<5.3 && dist>2.9,id+' impact '+dist);
    else assert.ok(dist>7 && dist<20 && off>1 && Math.abs(e.yaw-angle)>.25,id+' slide '+dist+'/'+off);
    const b=e.pos.clone();
    for(let i=0;i<hz*8;i++)roll();
    assert.ok(b.equals(e.pos)&&e.pax.filter(r=>r.ride.st==='done'&&r.active&&r.h.alive&&!r.h.sit&&!r.h.noWeapon).length===n-1);
    assert.ok(!occupant.active&&occupant.ride.belt&&!e.doors[0].snd&&e.s<e.L-40);
    assert.ok(h.j[2].distanceTo(occupant.ride.ls.clone().applyMatrix4(e.group.matrixWorld))<.04);
    clear();return [dist,off];
  }
  for(const id of ['truckW','truckE','suvW','suvE','suvNW']){
    const low=roadTest(id,'skid'), high=roadTest(id,'skid',120);
    assert.ok(low.every((a,i)=>Math.abs(a-high[i])<.21),id+' time step dependence '+low+' vs '+high);
    roadTest(id,'wounded');
    console.log('PASS',id,'skid, surviving driver exits armed, passenger death, 30/120Hz',low.map(x=>x.toFixed(2)));
  }
  roadTest('truckW','impact');
  console.log('PASS out-of-control truck strikes a wall and unloads without snapping back');
  const stopped=send('suvE',0);
  addBox(125,-30,-14,126,30,22);
  advance(175,()=>updateVehicles(dt));
  assert.ok(stopped.arrived && stopped.v===0 && stopped.s<stopped.L-40 && stopped.pos.x>126);
  console.log('PASS blocked route stops short for emergency unloading');
  clear();
  G.groundFn=surfGround; G.lvl=3;
  const parked=stageCarrier();
  assert.equal(parked,stageCarrier());
  assert.equal(parked.group.parent,null);
  const b=new BTR([[2,-130],[0,-90],[3,-55],[0,-28]]);
  assert.equal(b.rig,parked);
  assert.ok(stageCarrier()!==b.rig && stageCarrier().wheels!==b.rig.wheels);
  const driver=b.cabDriver; const start=b.pos.clone();
  advance(34,()=>updateVehicles(dt)); assert.ok(start.distanceTo(b.pos)>1);
  const shoot=()=>{
    const o=v(-8,1.45,0).applyMatrix4(b.group.matrixWorld);
    const d=v(1,0,0).transformDirection(b.group.matrixWorld);
    const projectile=fireRocket(o,d,{owner:'player',speed:62});
    advance(7,()=>updateVehicles(dt)); return projectile;
  };
  b.hurt(500); assert.equal(b.impacts,0);
  b.hurt(30,null,'body',0,{point:v(0,2.72,-.9).applyMatrix4(b.group.matrixWorld),bullet:true});
  assert.ok(!b.faults?.turret&&b.hp===3000);
  b.hurt(60,null,'body',0,{point:v(1.31,.25,1).applyMatrix4(b.group.matrixWorld),bullet:true,zone:'wheel',heavy:true});
  assert.ok(b.rig.flats.has(5)&&b.faults.drive<1&&b.hp===3000&&b.impacts===0);
  const rocket=shoot(); assert.ok(b.hp===1500 && b.impacts===1 && !b.dead && driver.alive);
  b.hurt(1500,null,null,null,{projectile:rocket});
  assert.equal(b.impacts,1);
  shoot(); assert.ok(b.dead && b.impacts===2 && !b.cabDriver && driver.removed);
  const o=v(-6,1.45,1).applyMatrix4(b.group.matrixWorld), d=v(1,0,0).transformDirection(b.group.matrixWorld);
  assert.equal(raycast(o,d,15).mobile,b); assert.equal(G.boxes.length,0);
  clear(); assert.equal(raycast(o,d,15),null);
  console.log('PASS moving BTR, two distinct direct hits, protected crew and no restart ghost');
  G.groundFn=ground5; G.lvl=5; stationColliders();
  sendHelos();
  const [west,east]=G.helos;
  advance(24,()=>updateHelos(dt)); assert.equal(east.group.visible,false);
  assert.equal(east.rayTest(east.pos,v(1,0,0),100),null);
  for (let i=0;i<690 && (west.state!=='hover' || east.state!=='hover');i++) {
    tick(); updateHelos(dt);
    for (const r of G.enemies) if(r.ride?.st==='rope') r.update(dt);
  }
  console.log('Transport approach',west.state,east.state,west.t.toFixed(1),'s',west.exited,'started descent');
  assert.equal(west.state,'hover'); assert.equal(east.state,'hover');
  for(const e of [west,east]) {
    assert.ok(!insideBody(e.pos.x,e.pos.z,.32,0,1.75,e));
    const hp=e.hp;
    e.hurt(1200,d,'body',0,{}); assert.equal(e.hp,hp);
    e.hurt(4201,d,'body',0,{heavy:true});
  }
  advance(105,()=>updateHelos(dt));
  for(const h of [west,east])assert.ok(h.falling&&h.wreckT==null&&h.group.userData.rotor.visible);
  advance(118,()=>updateHelos(dt));
  for(const e of [west,east]){
    assert.ok(e.dead && e.wreckT>0 && !e.group.userData.rotor.visible);
    assert.ok(e.collider.min.y<ground5(e.pos.x,e.pos.z)+1.4);
    assert.ok(!los(e.pos.clone().add(v(-8,0,0)),e.pos.clone().add(v(8,0,0))));
  }
  assert.ok(!helosBusy());
  advance(177,()=>updateHelos(dt));
  assert.ok(west.removed&&east.removed&&!west.collider&&!east.collider);
  clear(); assert.equal(west.collider,null);
  console.log('PASS paired Mi-8 arrival, hover clearance, heavy-only damage and visible solid wrecks');
  const hind=new StationHind();
  hind.pos.set(0,19,-45); hind.group.position.copy(hind.pos); syncBody(hind);
  hind.vel.set(0,0,0);
  const launch=()=>launchMissile(v(0,19,-17),v(0,0,-1),{hind,speed:120,speed0:30,turn:2.8});
  const wall=addBox(-12,0,-30,12,33,-29);
  launch(); advance(21,()=>updateMissiles(dt));
  assert.equal(Q.missiles.length,0); assert.ok(!hind.crashing); wall.enabled=false;
  launch(); advance(21,()=>updateMissiles(dt));
  assert.ok(hind.crashing);
  advance(119,()=>updateVehicles(dt));
  assert.ok(G.hind===hind&&Math.abs(hind.yaw-hind.falling.heading)>Math.PI);
  advance(110,()=>updateVehicles(dt));
  assert.ok(hind.pos.distanceTo(v(0,0,0))>54);
  assert.ok(!G.hind && Q.wreck?.body===hind && hind.group.parent===G.scene && !hind.group.userData.rotor.visible);
  assert.equal(raycast(hind.pos.clone().add(v(-9,0,0)),v(1,0,0),18).mobile,hind);
  Q.wreck.body.remove(); Q.wreck=null;
  assert.ok(!hind.collider && !hind.group.parent);
  console.log('PASS Igla cover, locked impact, Hind wreck handoff and scene cleanup');
  const moving=new StationHind();
  moving.pos.set(-60,35,-80); moving.group.position.copy(moving.pos); syncBody(moving);
  advance(45,()=>updateVehicles(dt));
  const origin=v(-12,1.7,16), aim=moving.pos.clone().sub(origin).normalize();
  launchMissile(origin,aim,{hind:moving,speed:120,speed0:30,turn:2.8});
  advance(90,()=>{updateMissiles(dt); updateVehicles(dt);});
  assert.ok(moving.crashing&&Q.missiles.length===0,'lock failed on moving target');
  clear();
  console.log('PASS moving Hind interception');
  console.log('PASS all vehicle scenarios');
} catch (e) {
  console.error(e.message, String(e.stack).replace(/data:text[^\n]+/g,'[bundle]').slice(0,1200)); process.exitCode=1;
}
