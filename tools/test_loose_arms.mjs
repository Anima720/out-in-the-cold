// CPU regression of the actual release, support and inventory paths. Run with
// node tools/test_loose_arms.mjs [--sweep]. No renderer, input events or audio.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
const bundle=await build({stdin:{resolveDir:fileURLToPath(new URL('../',import.meta.url)),contents:`
  import './src/combat.js';
  export { G,THREE,V3,mulberry32,reseed } from './src/core.js';
  export { T } from './src/train.js';
  export { HUD } from './src/hud.js';
  export { TX } from './src/mats.js';
  export { Human,J,initHumans,clearHumans } from './src/humans.js';
  export { updatePickups,clearPickups } from './src/pickups.js';
  export { beginLoose,updateLoose,loosePose,replaceLoose } from './src/loose-arms.js';
  export { armBounds } from './src/arm-bounds.js';
  export { fieldGeometry } from './src/field-geometry.js';
  export { input } from './src/input.js';
  export { WP,WDEF } from './src/weapon.js';
  export { addBox } from './src/physics.js';
  export { attachBody,detachBody,syncBody } from './src/mobile-collision.js';
`},bundle:true,format:'esm',platform:'node',write:false,logLevel:'warning'});
const {G,THREE,V3:v,mulberry32,reseed,T,HUD,TX,Human,J,initHumans,clearHumans,
  updatePickups,clearPickups,beginLoose,updateLoose,loosePose,replaceLoose,
  armBounds,fieldGeometry,input,WP,WDEF,addBox,attachBody,detachBody,syncBody}=
  await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const noop=()=>{},blank=(w,h)=>({data:new Uint8ClampedArray(w*h*4)});
const ctx=new Proxy({createImageData:blank,getImageData:(x,y,w,h)=>blank(w,h),
  createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop})},
  {get:(o,k)=>o[k]??noop});
globalThis.document={createElement(tag){assert.equal(tag,'canvas');return {getContext:()=>ctx};}};
TX.camoRU=TX.camoUS=TX.bark=TX.wood={map:null,normalMap:null,orm:null};
Math.random=mulberry32(881);reseed(3221);
G.scene=new THREE.Scene();G.state='play';G.lvl=5;
G.player={pos:v(),alive:true};
G.dt=1/60;HUD.toast=noop;
initHumans();
const flat=()=>0;
const M=()=>new THREE.Matrix4();
const state=(ammo,reserve)=>({ammo,reserve});
const iron={optic:'iron',under:null}, scope={optic:'x2',under:'gl'}, red={optic:'reddot',under:'shotgun'};
const same=(a,b,tol=1e-7)=>assert.ok(Math.abs(a-b)<tol,`${a} vs ${b}`);
const sameMatrix=(a,b)=>a.elements.forEach((x,i)=>same(x,b.elements[i]));
function reset() {
  clearHumans();clearPickups();
  G.boxes.length=0;T.cars.length=0;G.groundFn=flat;G.s=G.v=0;G.otherPrompt=false;
  input.down.clear();G.player.pos.set(0,0,0);
  const models={};
  for(const key in WDEF)models[key]={g:new THREE.Group(),muzzle:v(),ubm:true,ak:key==='ak'||key==='ak12'};
  Object.assign(WP,{models,flash:new THREE.Group(),cur:'m4',prim:'m4',launch:null,att:{m4:{...red}},
    st:{m4:state(9,273),pistol:state(8,72)},ub:{kind:'shotgun',ammo:0,reserve:7,def:{name:'M26'}},
    ubOn:false,nades:4,sw:null,reloadT:-1,togT:-1});
}
function actor(key='ak',att=iron,x=0,y=0,z=0) {
  const h=new Human('ru',{noAvatar:true});
  h.dropWeapon=key;h.dropAtt={...att};h.pos.set(x,y,z);h.animate(G.dt);h.animate(G.dt);
  return h;
}
function ticks(h,n=80) {for(let i=0;i<n;i++)h.update(G.dt);}
function collect(n=1){for(let i=0;i<n;i++)updatePickups();}
function hold(n=22){input.down.add('KeyF');collect(n);}
function release(){input.down.clear();collect();}
function rest(h,pistol=false,floor=G.groundFn) {
  const a=pistol?h.loosePistol:h.loosePrimary;
  assert.ok(a.rest,'weapon has settled');
  const m=loosePose(h,pistol,null),b=a.bounds;
  same(m.determinant(),1);
  assert.ok(Math.abs(m.elements[1])>.85,'resting on a side');
  const projected=v(0,(b.high+b.low)*.5,0).applyMatrix4(m);
  same(projected.distanceTo(a.point),0);
  let min=Infinity;
  for(const x of [-b.right,b.left])for(const y of [b.low,0,b.high])for(const z of [-b.up,b.down]){
    const p=v(x,y,z).applyMatrix4(m);
    min=Math.min(min,p.y-floor(p.x,p.z));
  }
  assert.ok(min>=0 && min<.004,`support skin is ${min} m`);
}

try {
  // Measure real indexed vertices, not just the nominal box, for every
  // supported combination. The near mesh should almost touch either side.
  reset();
  const held=M().makeBasis(v(-1,0,0),v(0,0,-1),v(0,-1,0)).setPosition(0,1.25,0);
  const models=new Set();let minGap=Infinity,maxGap=0;
  for(const key of ['m4','ak','ak12','smg','mp5','saiga','pkm','svd','rpg','pistol'])
    for(const optic of ['iron','reddot','holo','x2'])for(const under of [null,'gl','shotgun']){
      const b=armBounds(key,{optic,under});
      if(models.has(b.id))continue;
      models.add(b.id);
      const g=fieldGeometry(b).views[0],{start,count}=g.drawRange;
      for(const phase of [.2,.8]) {
        const h={pos:v(),dropWeapon:key,dropAtt:{optic,under},phase};
        beginLoose(h,key==='pistol',held,null);updateLoose(h,1);
        const m=loosePose(h,key==='pistol',null).elements,p=g.attributes.position;
        let lowest=Infinity;
        for(let i=start;i<start+count;i++) {
          const j=g.index.getX(i);
          lowest=Math.min(lowest,m[1]*p.getX(j)+m[5]*p.getY(j)+m[9]*p.getZ(j)+m[13]);
        }
        assert.ok(lowest>=0 && lowest<.007,`support width for ${b.id}: ${lowest}`);
        minGap=Math.min(minGap,lowest);maxGap=Math.max(maxGap,lowest);
      }
    }
  console.log('PASS',models.size,'indexed near models, underside clearance (mm)',(minGap*1000).toFixed(2),(maxGap*1000).toFixed(2));
  let n=0;
  for(const id of ['m4','ak','ak12','smg','mp5','saiga','pkm','svd','rpg','pistol'])for(const s of [-1,1])for(const ground of [flat,(x,z)=>.13*x-.08*z]){
    reset();G.groundFn=ground;
    const b=armBounds(id,scope),h=actor(id,scope);h.phase=s<0?.2:.8;
    const before=M().makeBasis(v(-1,0,0),v(0,0,-1),v(0,-1,0)).setPosition(.12,1.32,0);
    const side=id==='pistol';
    assert.ok(loosePose(h,side,before)===before);
    beginLoose(h,side,before,null);
    sameMatrix(loosePose(h,side,null),before);
    updateLoose(h,.19);
    const a=side?h.loosePistol:h.loosePrimary;
    assert.ok(a.point.y<1.32 && a.point.y>.9,'gravity before contact');
    for(let j=0;j<30;j++)updateLoose(h,1/30);
    assert.ok(a.bounds===b && a.sign===s);
    rest(h,side);
    const old=a.matrix.clone();h.pos.set(21,6,5);
    for(let j=0;j<2500;j++)updateLoose(h,1/60);
    sameMatrix(a.matrix,old);n++;
  }
  console.log('PASS',n,'model, side and slope combinations, 2500 stationary steps each');
  reset();
  const wall=addBox(.25,-.1,-6,.28,2,6);
  const along=actor();along.phase=.8;along.die(null,J.P,0);ticks(along);
  const a=along.loosePrimary;
  rest(along);
  assert.ok(a.point.x<wall.min.x,'no drop through thin wall');
  reset();
  const high=actor('pkm',iron,0,15);high.die(null,J.P,0);ticks(high,40);
  assert.ok(!high.loosePrimary.rest && high.loosePrimary.point.y>10,'no airborne freeze');
  ticks(high,90);rest(high);
  console.log('PASS thin walls and a 15 m fall');

  reset();
  const h=actor('ak12',scope);
  h.goDown(v(0,0,1));ticks(h);
  rest(h);const primary=h.dropM.clone();
  assert.ok(!h.loosePistol && !G.pickups.length);
  h.pos.z-=3.4;ticks(h,20);sameMatrix(h.dropM,primary);
  h.die(null,J.P,0);ticks(h);
  rest(h,true);sameMatrix(h.dropM,primary);
  assert.ok(h.loosePistol.point.distanceTo(h.loosePrimary.point)>2);
  G.onCorpse(h);assert.equal(G.pickups.length,1);
  G.pickups[0].pistol=4; WP.st.pistol.reserve=60;
  const reserve=WP.st.m4.reserve;
  G.player.pos.copy(h.loosePistol.point);collect();assert.equal(G.pickPrompt,null);
  assert.equal(WP.st.pistol.reserve,64);assert.equal(WP.st.m4.reserve,reserve);
  G.player.pos.copy(h.loosePrimary.point);collect();assert.match(G.pickPrompt,/AK-12/);
  addBox(-2,0,h.loosePrimary.point.z+.41,2,2,h.loosePrimary.point.z+.45);
  G.player.pos.z+=.9;collect();assert.equal(G.pickPrompt,null);
  console.log('PASS separate rifle and pistol, crawl, target position, line of sight');

  reset();G.groundFn=null;
  const train=new THREE.Group();train.updateMatrixWorld(true);
  T.cars.push({inner:train});addBox(-1.5,1,-6,1.5,1.65,6).car=0;
  const rider=actor('svd',iron,0,1.65);rider.die(null);ticks(rider);
  rest(rider,false,()=>1.65);const before=rider.dropM.clone();
  G.s=141;updateLoose(rider,G.dt);sameMatrix(rider.dropM,before);
  train.rotation.set(-.82,.06,.16);train.position.set(.2,-17,15);train.updateMatrixWorld(true);
  updateLoose(rider,G.dt);sameMatrix(rider.dropM,M().multiplyMatrices(train.matrixWorld,before));
  const snow=actor('ak',iron,0,.3,11);snow.die(null);ticks(snow);
  const sz=snow.loosePrimary.point.z;G.s+=33;updateLoose(snow,G.dt);
  same(snow.loosePrimary.point.z,sz+33);
  console.log('PASS train deck, tumbling bridge span and scrolling ground');

  reset();
  const vehicle={group:new THREE.Group()};attachBody(vehicle,'truck');syncBody(vehicle,true);
  const pax=actor('ak',iron,0,1.7,1.4);
  pax.onDeath=()=>{pax.noWeapon=true;};
  pax.die(null);ticks(pax);
  const loc=pax.dropM.clone();rest(pax,false,()=>1.7);
  assert.ok(pax.loosePrimary.owner===vehicle && G.pickups[0].w==='ak');
  vehicle.group.position.set(8,.11,-11);vehicle.group.rotation.set(.08,1.2,.15);
  syncBody(vehicle);updateLoose(pax,G.dt);
  sameMatrix(pax.dropM,M().multiplyMatrices(vehicle.group.matrixWorld,loc));
  detachBody(vehicle);
  const parked=pax.loosePrimary.point.clone();
  for(let i=0;i<72;i++)updateLoose(pax,G.dt);
  const fallen=pax.loosePrimary.point;
  same(fallen.x,parked.x);same(fallen.z,parked.z);
  assert.ok(pax.loosePrimary.rest && fallen.y<.1);
  const driver=actor();driver.noWeapon=true;driver.die(null);
  assert.ok(!driver.loosePrimary && !G.pickups.at(-1).w);
  console.log('PASS actual truck bed, moving passenger and unarmed driver');

  reset();
  const rifle=actor('ak12',scope);rifle.die(null);ticks(rifle);
  const k=G.pickups[0], total=WP.st.m4.reserve+k.ammo;
  collect();same(WP.st.m4.reserve+k.ammo,total);
  assert.equal(k.mag,30);
  assert.match(G.pickPrompt,/AK-12/);
  const save={...WP.st.m4};
  G.dt=0;hold(35);assert.equal(WP.prim,'m4','no pickup while the clock is stopped');
  G.dt=1/60;
  G.otherPrompt=true;hold(23);assert.equal(WP.prim,'m4');
  G.otherPrompt=false;hold(22);assert.equal(WP.prim,'ak12');
  assert.deepEqual(WP.att.ak12,scope);
  assert.equal(k.w,'m4');assert.deepEqual(k.att,red);
  assert.ok(!rifle.weaponGone && rifle.dropWeapon==='m4');
  assert.equal(WP.ub.ammo,1);assert.ok(WP.ub.reserve>=3);
  assert.deepEqual(WP.st.m4,state(0,0));
  rest(rifle);
  const spare=WP.st.ak12.reserve;
  hold(32);assert.equal(WP.prim,'ak12','one swap per press');
  release();WP.st.ak12.ammo=0;WP.ub.ammo=0;WP.ub.reserve=0;
  for(let i=0;i<8;i++) {
    hold();release();assert.equal(WP.prim,'m4');assert.deepEqual(WP.st.m4,save);
    assert.equal(WP.ub.ammo,0);assert.equal(WP.ub.reserve,7);
    assert.equal(k.w,'ak12');assert.equal(k.mag,0);assert.equal(k.ammo,spare);
    hold();release();assert.equal(WP.prim,'ak12');assert.deepEqual(WP.st.ak12,state(0,spare));
    assert.equal(WP.ub.ammo,0);assert.equal(WP.ub.reserve,0);rest(rifle);
  }
  console.log('PASS 16 reciprocal swaps, empty magazines, exact reserves, underbarrels, F priority');
  reset();
  const twin=actor('m4',scope);twin.die(null);ticks(twin);
  collect();const saved={...WP.st.m4};hold();release();
  assert.deepEqual(twin.dropAtt,red);assert.deepEqual(WP.att.m4,scope);
  hold();release();assert.deepEqual(WP.att.m4,red);assert.deepEqual(WP.st.m4,saved);
  assert.equal(WP.ub.reserve,7);assert.equal(WP.ub.ammo,0);
  reset();
  const rocket=actor('rpg');rocket.die(null);ticks(rocket);
  WP.launch='igla';collect();assert.equal(G.pickPrompt,null);
  WP.launch=null;const ub=WP.ub;hold();release();
  assert.equal(WP.launch,'rpg');assert.deepEqual(WP.st.rpg,state(1,2));
  assert.ok(rocket.weaponGone && !rocket.loosePrimary && !rocket.dropWeapon);
  assert.ok(WP.ub===ub && ub.ammo===0 && ub.reserve===7);
  assert.equal(G.pickPrompt,null);
  console.log('PASS same model with different sights, RPG pickup, Igla protection');
  reset();
  const one=actor('smg',iron,-1), two=actor('svd',iron,1);
  one.die(null);two.die(null);ticks(one);ticks(two);
  G.player.pos.copy(one.loosePrimary.point);hold(13);
  G.player.pos.copy(two.loosePrimary.point);hold(12);assert.equal(WP.prim,'m4');
  hold(8);release();assert.equal(WP.prim,'svd');
  two.removed=true;collect();assert.equal(G.pickups.length,1);
  clearPickups();assert.equal(G.pickPrompt,null);
  console.log('PASS hold reset on changing targets and cleanup');

  if(process.argv.includes('--sweep')) {
    // Sample the actual ragdoll 1.67 s after impact and project the
    // shoulder / torso envelopes onto the stock-to-muzzle segment.
    let obscured=0,partial=0;
    for(let i=0;i<192;i++){
      reset();
      const h=actor(), angle=Math.floor(i/12)*2*Math.PI/16;
      h.phase=i*.31;h.yaw=(i%12)/12*2*Math.PI;
      h.aim.set(-Math.sin(h.yaw),0,-Math.cos(h.yaw));
      h.vel.copy(h.aim).multiplyScalar(i%3*2);
      h.aimTarget=i%2;
      for(let k=0;k<14;k++){h.pos.addScaledVector(h.vel,1/60);h.animate(1/60);}
      h.die(v(Math.sin(angle),.17,Math.cos(angle)).normalize(),i%2?J.P:J.Ne,3+i%9);
      ticks(h,100);rest(h);
      const a=h.loosePrimary;
      let count=0;
      for(let k=0;k<=20;k++) {
        const p=v(0,k*a.bounds.high/20,0).applyMatrix4(a.matrix);
        if([J.P,J.Ne,J.Hc,J.SL,J.SR].some(j=>Math.hypot(p.x-h.j[j].x,p.z-h.j[j].z)<.19))count++;
      }
      if(count>=11)obscured++;
      if(count>=1)partial++;
    }
    assert.equal(obscured,0);
    console.log('PASS 192 moving deaths, at least half visible. Partial torso overlaps:',partial);
  }
} catch (e) {
  console.error(e.name,e.message,String(e.stack).split('\n').filter(s=>s.includes('test_loose_arms.mjs')).join('\n'));
  process.exitCode=1;
}
