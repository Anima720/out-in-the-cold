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
const {G,THREE,V3:v,TX,M,W,Builder,P,HUD,D,BTR,surfGround,StationHind,launchMissile,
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
G.fx=new Proxy({add:{spawn:noop},alpha:{spawn:noop}},{get:(o,k)=>o[k]??noop});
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
  M.steel=new THREE.MeshStandardMaterial();
  W.mat={snow:M.steel,tree:M.steel,scrub:M.steel};
  W.geo={tree1:new THREE.BoxGeometry(),tree2:new THREE.BoxGeometry(),scrub:new THREE.BoxGeometry()};
  const originals=Object.getOwnPropertyDescriptors(Builder.prototype);
  for (const k of Object.keys(originals)) if (k!=='constructor') Builder.prototype[k]=function(){return this;};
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
  const stopped=send('suvE',0);
  addBox(125,-30,-14,126,30,22);
  advance(175,()=>updateVehicles(dt));
  assert.ok(stopped.arrived && stopped.v===0 && stopped.s<stopped.L-40 && stopped.pos.x>126);
  console.log('PASS blocked route stops short for emergency unloading');
  clear();
  G.groundFn=surfGround; G.lvl=3;
  const b=new BTR([[2,-130],[0,-90],[3,-55],[0,-28]]);
  const driver=b.cabDriver; const start=b.pos.clone();
  advance(34,()=>updateVehicles(dt)); assert.ok(start.distanceTo(b.pos)>1);
  const shoot=()=>{
    const o=v(-8,1.45,0).applyMatrix4(b.group.matrixWorld);
    const d=v(1,0,0).transformDirection(b.group.matrixWorld);
    const projectile=fireRocket(o,d,{owner:'player',speed:62});
    advance(7,()=>updateVehicles(dt)); return projectile;
  };
  b.hurt(500); assert.equal(b.impacts,0);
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
  advance(125,()=>updateHelos(dt));
  for(const e of [west,east]){
    assert.ok(e.dead && e.wreckT>0 && !e.group.userData.rotor.visible);
    assert.ok(e.collider.min.y<ground5(e.pos.x,e.pos.z)+1.4);
    assert.ok(!los(e.pos.clone().add(v(-8,0,0)),e.pos.clone().add(v(8,0,0))));
  }
  assert.ok(!helosBusy()); clear(); assert.equal(west.collider,null);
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
  advance(124,()=>updateVehicles(dt));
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
