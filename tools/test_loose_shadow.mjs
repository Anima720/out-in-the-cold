// CPU checks for the shared side-profile atlas, receiver clipping and cost.
// node tools/test_loose_shadow.mjs
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
const bundle=await build({stdin:{resolveDir:fileURLToPath(new URL('../',import.meta.url)),contents:`
  import './src/combat.js';
  export {G,THREE,V3} from './src/core.js';
  export {fieldGeometry} from './src/field-geometry.js';
  export {W} from './src/world.js';
  export {T} from './src/train.js';
  export {addBox} from './src/physics.js';
  export {armBounds} from './src/arm-bounds.js';
  export {attachBody,syncBody,detachBody} from './src/mobile-collision.js';
  export {beginLoose,updateLoose,replaceLoose} from './src/loose-arms.js';
  export {queueContact,finishContacts} from './src/loose-shadow.js';
`},bundle:true,write:false,platform:'node',format:'esm',logLevel:'warning'});
const {fieldGeometry,G,THREE,V3:v,T,W,addBox,armBounds,attachBody,detachBody,syncBody,
  beginLoose,updateLoose,replaceLoose,queueContact,finishContacts}=
  await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const matrix=()=>new THREE.Matrix4();
const eq=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,`${a} vs ${b}`);
G.camera=new THREE.PerspectiveCamera(72,16/9,.05,2500);
G.camera.position.set(0,1.55,1.2);G.scene=new THREE.Scene();G.lvl=5;G.quality='low';
G.groundFn=()=>0;W.sunDir=v(.63,.36,-.84).normalize();
function drop(key,phase,att={},feet=0) {
  const held=matrix().makeBasis(v(-1,0,0),v(0,0,-1),v(0,-1,0)).setPosition(0,feet+1.2,0);
  const h={pos:v(0,feet,0),phase,dropWeapon:key,dropAtt:att};
  beginLoose(h,key==='pistol',held,null);
  const a=h.loosePrimary||h.loosePistol;
  return {h,a};
}
const lookup=()=>G.scene.getObjectByName('Loose weapon contacts');
const draw=(...arms)=>{for(const a of arms)queueContact(a);finishContacts();return lookup();};
const held=drop('ak',.9);
draw(held.a);assert.ok(!lookup(),'no shadow before contact');
updateLoose(held.h,1);
const main=draw(held.a);
const {position,shade,uv,limits}=main.geometry.attributes;
const atlas=main.material.uniforms.masks.value;
assert.equal(main.parent,G.scene);
assert.equal(main.material.transparent,true);
assert.equal(main.material.depthWrite,false);
assert.equal(main.material.depthTest,true);
assert.ok(!main.castShadow&&main.visible);
eq(main.geometry.drawRange.count,6);
for(let j=0;j<4;j++)eq(position.getY(j),.0015);
const before=uv.getX(0);
replaceLoose(held.h,'m4',{optic:'holo',under:'gl'});
draw(held.a);assert.notEqual(uv.getX(0),before,'swap changes shadow silhouette');
const shape=()=>[0,1,2,3].map(i=>v().fromBufferAttribute(position,i));
const normal=()=>{const [p,q,r]=shape();return q.sub(p).cross(r.sub(p)).normalize();};
const seen=new Set(),arms=[];
let maxBake=0;
const start=performance.now();
for(const key of ['ak','ak12','saiga','smg','mp5','m4','pkm','svd','pistol','rpg'])
 for(const optic of ['iron','reddot','holo','x2'])for(const under of [null,'gl','shotgun']) {
  const att={optic,under},fit=armBounds(key,att);
  if(seen.has(fit.id))continue;
  seen.add(fit.id);
  for(const phase of [.2,.8]) {
    const {h,a}=drop(key,phase,att);updateLoose(h,1);arms.push(a);
    const t=performance.now();
    assert.ok(draw(a)===main);
    maxBake=Math.max(maxBake,performance.now()-t);
    eq(normal().y,1);
    const {width:w,height:hgt,data}=atlas.image,side=phase>.5?0:1;
    const x0=Math.round(uv.getX(0)*w),x1=Math.round(uv.getX(1)*w);
    const y0=Math.round(Math.min(uv.getY(0),uv.getY(2))*hgt);
    const y1=Math.round(Math.max(uv.getY(0),uv.getY(2))*hgt);
    let count=0,peak=0,border=0,soft=0;
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++) {
      const value=data[(x+y*w)*2+side];
      count+=value>50;
      peak=Math.max(peak,value);
      soft+=value>10&&value<110;
      if(y===y0||y===y1-1||x===x0||x===x1-1)border=Math.max(border,value);
    }
    assert.ok(count>160&&peak>97&&soft>160&&border===0,`${fit.id} coverage [${count},${peak},${soft},${border}]`);
    const ctr=shape().reduce((s,p)=>s.add(p),v()).multiplyScalar(.25);
    const z=v().setFromMatrixColumn(a.matrix,2);
    eq(ctr.sub(a.point).dot(z),(fit.down-fit.up)/2);
    assert.ok(shade.getX(0)+shade.getY(0)>.8);
  }
}
console.log('PASS',seen.size,'profiles, both sides. Atlas bytes',atlas.image.data.byteLength,
  'total sweep ms',Math.round(performance.now()-start),'max one-time bake ms',maxBake.toFixed(2));
const epoch=atlas.version;
draw(...arms);assert.equal(G.scene.children.length,1);
eq(main.geometry.drawRange.count,arms.length*6);
assert.equal(atlas.version,epoch,'no re-baking on steady frames');
G.camera.position.z=12;draw(...arms);assert.ok(!main.visible);
G.camera.position.z=1;G.lvl=1;
const galleryDrop=drop('ak',.72);
updateLoose(galleryDrop.h,1);draw(galleryDrop.a);
assert.ok(main.visible,'visible mine mask');
for(const p of shape())assert.ok(p.y>.02,'clear the gallery ballast');
eq(shade.getZ(0),0);eq(shade.getW(0),0);
G.lvl=2;G.groundFn=null;
const car=new THREE.Group();car.updateMatrixWorld(true);T.cars=[{inner:car}];
const deck=addBox(-.96,1,-1,.96,1.45,1);deck.car=0;
const rider=drop('pkm',.9,{},1.45);
updateLoose(rider.h,1);draw(rider.a);
const deckVerts=shape(),rect=limits.array.slice(0,16);
for(const p of deckVerts)eq(p.y,1.4515);
for(const [j,p] of deckVerts.entries()) {
  eq(limits.getX(j),p.x-deck.min.x);eq(limits.getY(j),p.z-deck.min.z);
  eq(limits.getZ(j),deck.max.x-p.x);eq(limits.getW(j),deck.max.z-p.z);
}
car.rotation.set(-.45,.12,-.24);car.position.set(1,-3,.4);
car.updateMatrixWorld(true);deck.enabled=false;
updateLoose(rider.h,.11);draw(rider.a);
for(const [j,p] of shape().entries())eq(p.distanceTo(deckVerts[j].applyMatrix4(car.matrixWorld)),0);
assert.deepEqual(limits.array.slice(0,16),rect,'clipping travels with the deck');
G.boxes.length=0;T.cars.length=0;G.groundFn=()=>0;
const truck={group:new THREE.Group()};attachBody(truck,'truck');
const cargo=drop('smg',.25,{},1.7);
updateLoose(cargo.h,1);
assert.ok(cargo.a.owner===truck);
draw(cargo.a);
const local=shape();
truck.group.rotation.set(.12,.51,-.08);truck.group.position.set(1.5,.05,-1.5);
syncBody(truck);updateLoose(cargo.h,.03);draw(cargo.a);
for(const [j,p] of shape().entries())eq(p.distanceTo(local[j].applyMatrix4(truck.group.matrixWorld)),0);
detachBody(truck);
G.groundFn=(x,z)=>.13*x-.05*z;
const slope=drop('rpg',.2);
updateLoose(slope.h,1);draw(slope.a);
for(const p of shape())eq(p.y,G.groundFn(p.x,p.z)+.0015);
G.groundFn=()=>-90;draw(slope.a);assert.ok(!main.visible,'no mask across the shaft');
draw();assert.equal(main.geometry.drawRange.count,0);
console.log('PASS one batch, near-only, moving truck, collapsing train, slope, shaft and scene clearing');

// Compare actual indexed vertices against the rendered rails and sleepers.
G.lvl=1;
G.groundFn=()=>0;
let seed=119921;
const rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
for(const key of ['ak','pistol','pkm','rpg']){
 let total=0;
 for(let n=0;n<128;n++) {
  const yaw=rng()*Math.PI*2, x=rng()*3-1.5,z=rng()*10-60;
  const held=matrix().makeBasis(v(-1,0,0),v(0,0,-1),v(0,-1,0)).premultiply(matrix().makeRotationY(yaw)).setPosition(x,1.2,z);
  const h={pos:v(x,0,z),phase:rng(),dropWeapon:key};
  beginLoose(h,key==='pistol',held,null);updateLoose(h,1);
  const a=h.loosePrimary||h.loosePistol;
  const {views,starts,counts}=fieldGeometry(a.bounds),g=views[0],p=v();
  let gap=Infinity;
  for(let j=starts[0],end=j+counts[0];j<end;j++){
    p.fromBufferAttribute(g.attributes.position,g.index.getX(j)).applyMatrix4(a.matrix);
    const floor=Math.abs(Math.abs(p.x)-.62)<=.04?.14:Math.abs(p.x)<=.90 && Math.abs(p.z-.9*Math.round(p.z/.9))<=.11?.075:.02;
    gap=Math.min(gap,p.y-floor);
  }
  assert.ok(gap>-.003 && gap<.025,`${key} diagonal mine landing ${n} gap ${gap}`);
  total++;
 }
 console.log('PASS',key,total,'diagonal mine landings');
}
