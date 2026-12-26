// Geometry-only checks. No browser, image or audio context needed.
// node tools/test_frag_model.mjs
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
const bundle=await build({stdin:{resolveDir:fileURLToPath(new URL('../',import.meta.url)),contents:`
  import './src/combat.js';
  export {G,THREE} from './src/core.js';
  export {fragShell,makeFrag} from './src/frag-model.js';
  export {throwNade,clearNades} from './src/grenade.js';
`},bundle:true,write:false,platform:'node',format:'esm',logLevel:'warning'});
const {G,THREE,fragShell,makeFrag,throwNade,clearNades}=await import('data:text/javascript;base64,'+
  Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const VM={anodized:new THREE.MeshStandardMaterial({vertexColors:true}),
  chrome:new THREE.MeshStandardMaterial({vertexColors:true})};
const start=performance.now(), {body,ring,lever}=makeFrag(VM);
console.log('Model warm-up ms', (performance.now()-start).toFixed(2));
const another=makeFrag(VM);
const v=(...p)=>new THREE.Vector3(...p);
const mesh=group=>group.children[0];
const triangles=g=>(g.index?.count??g.attributes.position.count)/3;
const [shell,paint]=fragShell();
assert.ok(body.isGroup && lever.parent===body && ring.parent===body);
assert.ok(lever.position.equals(v(.0075,.051,.002)));
assert.ok(ring.position.equals(v(.037,.045,.009)));
assert.equal(mesh(body).geometry,shell);
assert.equal(mesh(body).material,paint);
assert.equal(mesh(ring).material,VM.chrome);
assert.equal(mesh(lever).material,VM.anodized);
assert.equal(mesh(another.ring).geometry,mesh(ring).geometry);
assert.equal(mesh(another.lever).geometry,mesh(lever).geometry);
let draws=0,total=0;
body.traverse(m=>{
  if(!m.isMesh)return;
  draws++;
  total+=triangles(m.geometry);
  assert.ok(!m.material.transparent && !Array.isArray(m.material));
  for(const key of ['uv','position','normal','color']){
    const a=m.geometry.attributes[key];
    assert.ok(a && a.array.every(Number.isFinite),m.parent.name+' '+key);
    assert.equal(a.count,m.geometry.attributes.position.count);
  }
});
assert.equal(draws,3);
assert.ok(shell.index && shell.attributes.position.count<1150,'indexed shell');
assert.ok(total<3600 && triangles(shell)<2000);
const profilePts=[];
const shellPts=shell.attributes.position;
for(let i=0;i<shellPts.count;i++){
  const x=shellPts.getX(i), y=shellPts.getY(i), z=shellPts.getZ(i);
  if(Math.abs(x)<1e-5 && z>=0 && y<.0343)profilePts.push([y,z]);
}
profilePts.sort(([y],[x])=>y-x);
const profile=y=>{
 for(let i=1;i<profilePts.length;i++){
  const [a,x]=profilePts[i-1], [b,z]=profilePts[i];
  if(y>=a && y<b)return x+(z-x)*(y-a)/(b-a);
 }
 return 0;
};
let minimum=1, close;
const lip=mesh(lever).geometry.attributes.position;
for(let k=0;k<17;k++){
  lever.rotation.z=-.065*k;
  lever.updateMatrixWorld(true);
  for(let i=0;i<lip.count;i++){
    const p=v().fromBufferAttribute(lip,i).applyMatrix4(lever.matrixWorld);
    if(p.y>.034)continue;
    const gap=Math.hypot(p.x,p.z)-profile(p.y);
    if(gap<minimum){minimum=gap;close=[k,i,p.toArray()];}
  }
}
lever.rotation.z=0;
assert.ok(minimum>.0006,JSON.stringify({minimum,close}));
console.log('PASS lever sweep radial clearance mm',(minimum*1000).toFixed(2));

const tip=new THREE.Box3().setFromObject(lever);
const shape=new THREE.Box3().setFromObject(mesh(body));
assert.ok(shape.min.y>=-.0361 && shape.min.y<=-.0359);
assert.ok(shape.max.y<.052 && shape.max.y>.05);
assert.ok(shape.max.x<.032 && shape.max.x>.030);
assert.ok(tip.max.y<=.055 && tip.min.y<-.009);
const loop=mesh(ring).geometry.attributes.position;
let inner=Infinity,outer=0;
for(let i=0;i<loop.count;i++){
  const r=Math.hypot(loop.getX(i),loop.getY(i));
  inner=Math.min(inner,r);
  if(loop.getX(i)>0)outer=Math.max(outer,r);
}
assert.ok(inner>.012 && outer>.016 && outer<.017,[inner,outer].join(','));
console.log('PASS meshes',draws,'triangles',total,'shell',triangles(shell),
  'loop radial clearance',inner.toFixed(5),'radius',outer.toFixed(5));
assert.equal(paint.map.colorSpace,THREE.SRGBColorSpace);
assert.equal(paint.metalnessMap,paint.roughnessMap);
const bytes=paint.map.image.data.byteLength+paint.metalnessMap.image.data.byteLength;
assert.ok(bytes<=655360);
for(const {image} of [paint.map,paint.roughnessMap]){
  assert.ok(image.data.every((x,i)=>i%4!==3 || x===255));
}
ring.position.x+=.1;
lever.rotation.z=-1.15;
const open=new THREE.Box3().setFromObject(lever);
assert.ok(open.min.x<tip.min.x && open.min.y>tip.min.y);
assert.equal(another.lever.rotation.z,0);
assert.equal(another.ring.position.x,.037);
G.scene=new THREE.Scene();
for(const owner of ['player','enemy']){
  const n=throwNade(v(.2,1.4,-.7),v(0,2,-1),owner);
  assert.equal(n.g.children.length,1);
  assert.equal(mesh(n.g).geometry,shell);
  assert.equal(mesh(n.g).material,paint);
  assert.ok(mesh(n.g).castShadow);
}
clearNades();
assert.equal(G.scene.children.length,0);
console.log('PASS independent pivots, identical single-draw projectile, cached texture bytes',bytes);
