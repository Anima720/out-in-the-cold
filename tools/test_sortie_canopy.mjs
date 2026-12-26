// Run with node tools/test_sortie_canopy.mjs. Exercise the real station
// batches with a CPU stand-in for the one GPU-baked silhouette texture.
import assert from 'node:assert/strict';
import { THREE as T, G, mulberry32 } from '../src/core.js';
import { W } from '../src/world.js';
import { M, TX } from '../src/mats.js';
import { TREE, initTrees, treeMeshes } from '../src/trees.js';
import { prepareFoliage } from '../src/foliage.js';
import { S, stationTerrain, ground5 } from '../src/station.js';
import { buildSortieHorizon } from '../src/sortie-horizon.js';

const ctx=new Proxy({
  getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4).fill(255)}),
},{get:(target,key)=>target[key]??(()=>{})});
globalThis.document={createElement:()=>({getContext:()=>ctx})};
const texture=new T.DataTexture(),snow=new T.MeshStandardMaterial({map:texture,normalMap:texture});
const scene=G.scene=new T.Scene(),camera=G.camera=new T.PerspectiveCamera(78,16/9,.61,2830);
scene.fog=new T.FogExp2(0x425d74,.00064);
W.sky={material:{uniforms:{lattice:{value:texture}}}};
W.sunDir=new T.Vector3(.38,.46,-.78).normalize();
W.mat={snow};M.ice=M.rock=snow;TX.bark={map:texture,normalMap:texture,orm:texture};
initTrees();
const cutout=new T.MeshBasicMaterial({map:texture,alphaTest:.28,side:T.DoubleSide});
TREE.distant=TREE.geo.map(o=>({crown:o.crown,mat:cutout}));

// The first spruce is isolated so its umbra can be measured on both sides.
const stand=[[],[],[]],rng=mulberry32(4710),positions=[];
const anchor=[-67,-75],axis=new T.Vector3(0,1,0);
for(let i=0;i<411;){
  const a=rng()*2*Math.PI,r=48+195*rng();
  const x=i?r*Math.cos(a):anchor[0],z=i?r*Math.sin(a):anchor[1];
  if(i&&Math.hypot(x-anchor[0],z-anchor[1])<37)continue;
  const scale=i ? .74+.64*rng() : 1;
  const m=new T.Matrix4().compose(new T.Vector3(x,ground5(x,z)-.3,z),
    new T.Quaternion().setFromAxisAngle(axis,6*rng()),new T.Vector3(scale,scale,scale));
  stand[(i+1)%3].push(m);positions.push(m);i++;
}
const base=S.root=new T.Group(),flight=new T.Group(),bed=stationTerrain();
bed.userData.snowSurface=true;
const forest=S.forest=treeMeshes(stand,{shadow:true});
base.add(bed,forest);scene.add(base,flight);
const originals=positions.map(m=>m.clone());
const bedCopy=bed.geometry.attributes.position.array.slice();
camera.position.set(1,1.7,-3);camera.lookAt(100,0,20);
prepareFoliage(camera);scene.updateMatrixWorld(true);
assert.ok(forest.batches.some(b=>b.viewCount<b.live.length),'fixture must include culled trees');
// The ground view can compact its own live index before a support arrives.
bed.geometry.index.array.fill(0);
const horizon=buildSortieHorizon(flight);
const mesh=name=>flight.getObjectByName(name);
const caps=mesh('Station spruce / crown infill'),tracks=mesh('Service road / approaches');
const basin=mesh('Ice watershed / station rim');
assert.equal(caps.count,positions.length,'all true placements need a crown');
assert.equal(caps.material.map,TREE.mat.map);
assert.notEqual(caps.material,TREE.mat);
assert.ok(!caps.castShadow&&!tracks.castShadow);
assert.equal(tracks.material.depthWrite,false);
assert.notEqual(tracks.geometry.attributes.position,bed.geometry.attributes.position);
assert.ok(tracks.geometry.index.count<bed.geometry.index.count*.45,'sparse projected shadow receiver');
const m=new T.Matrix4(),key=(x,z)=>[Math.fround(x),Math.fround(z)].join('/');
const unsampled=new Set(positions.map(({elements:e})=>key(e[12],e[14])));
for(let i=0;i<caps.count;i++){
  caps.getMatrixAt(i,m);
  assert.ok(unsampled.delete(key(m.elements[12],m.elements[14])),'canopy has no source tree');
}
assert.equal(unsampled.size,0);

function shader(mat,base){
  const sh={...T.ShaderLib[base],uniforms:{}};
  mat.onBeforeCompile(sh);
  return sh;
}
const inner=shader(tracks.material,'basic').uniforms.canopyShade.value;
const outer=shader(basin.material[0],'standard').uniforms.canopyShade.value;
const sample=(t,span,x,z)=>{
  const {data,width}=t.image;
  return data[Math.floor((z/span+.5)*width)*width+Math.floor((x/span+.5)*width)];
};
for(const map of [inner,outer]){
  assert.equal(map.format,T.RedFormat);
  assert.ok(map.generateMipmaps);
}
assert.ok(inner.image.data.length+outer.image.data.length<=3*1024*1024);
const azimuth=Math.atan2(-W.sunDir.z,-W.sunDir.x);
const along=t=>sample(inner,560,anchor[0]+t*Math.cos(azimuth),anchor[1]+t*Math.sin(azimuth));
assert.ok(along(0)>110&&along(6)>49&&along(-6)<3,'tree base and down-light shadow');
assert.equal(sample(inner,560,0,0),0,'no stain in station courtyard');

const trees=[],stands=[],sectors=new Uint16Array(8),buckets=new Map();
let shaded=0,visible=0,calls=0;
camera.position.set(-26,152,614);camera.rotation.set(-.231,-.041,0,'YXZ');
camera.updateMatrixWorld();horizon.update(camera.position,0);
const frustum=new T.Frustum().setFromProjectionMatrix(
  new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
flight.traverse(o=>{
  if(!o.geometry)return;
  const g=o.geometry;
  if(o.visible&&(!o.frustumCulled||frustum.intersectsObject(o))){
    if(Array.isArray(o.material)){
      for(const a of g.groups){visible+=a.count/3;calls++;}
    }else{
      visible+=(g.index?.count||g.attributes.position.count)/3*(o.count||1);calls++;
    }
  }
  if(o.name!=='Upper treeline'&&o.name!=='Winter spruce')return;
  stands.push(o);
  assert.equal(o.castShadow,false);
  assert.equal(o.material.map,texture);
  assert.ok(g.attributes.rime&&o.instanceColor);
  g.computeBoundingBox();
  for(let i=0;i<o.count;i++){
    o.getMatrixAt(i,m);
    const e=m.elements,x=e[12],z=e[14],r=Math.hypot(x,z);
    assert.ok(r>=235,'new tree inside the defended station');
    if(r<1400)assert.ok(e[13]+e[5]*g.boundingBox.max.y<42,'flight clearance');
    if(r<440)sectors[Math.floor((Math.atan2(z,x)+Math.PI)*4/Math.PI)]++;
    if(r<280)assert.ok(Math.abs(x-(z<0?4:.5))>=9.9,'station approach blocked');
    if(sample(outer,4096,x,z)>25)shaded++;
    const cell=Math.floor(x/12)+512*Math.floor(z/12);
    if(!buckets.has(cell))buckets.set(cell,[]);
    const tree={x,z,cell};
    buckets.get(cell).push(tree);trees.push(tree);
  }
});
function hasNeighbour(t){
  for(let x=-1;x<=1;x++)for(let z=-1;z<=1;z++){
    const neighbours=buckets.get(t.cell+x+z*512);
    if(neighbours?.some(o=>o!==t&&(o.x-t.x)**2+(o.z-t.z)**2<144))return true;
  }
  return false;
}
const neighbours=trees.filter(hasNeighbour).length;
assert.ok(trees.length>5200&&trees.length<8500);
assert.ok(neighbours>trees.length*.58,'woods should form stands');
assert.ok(shaded>trees.length*.89,'tree wells must meet the forest');
assert.ok(Math.min(...sectors)>31,'empty sector at the station boundary');
assert.ok(visible<250000&&calls<=32,'opening flight view exceeded its draw budget');
const versions=[inner.version,outer.version,caps.instanceMatrix.version];
// Long-range batches should disappear over the clear centre, but a skipped
// batch must not contain a single tree inside even a steeply banked frustum.
camera.position.set(0,149,-21.46);
camera.up.set(0,0,-1);camera.lookAt(0,.16,-27);camera.up.set(0,1,0);
camera.fov=54;camera.updateProjectionMatrix();camera.updateMatrixWorld();
horizon.update(camera.position,0);
assert.ok(stands.every(o=>!o.visible)&&caps.visible&&tracks.visible);
horizon.update(camera.position.clone(),0);
assert.ok(stands.every(o=>o.visible),'unknown camera must use conservative fallback');
const box=new T.Box3(),pv=new T.Matrix4();
let rejected=0;
for(let i=0;i<24;i++){
  camera.position.set(430*Math.sin(i),45+13*i,920*Math.cos(i));
  camera.fov=[12,37,54,78][i%4];camera.updateProjectionMatrix();
  camera.rotation.set(-1.4+.062*i,i*.61,Math.cos(i),'YXZ');
  camera.updateMatrixWorld();horizon.update(camera.position,i);
  frustum.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  for(const o of stands){
    if(o.visible||!frustum.intersectsSphere(o.boundingSphere))continue;
    rejected++;
    for(let j=0;j<o.count;j++){
      o.getMatrixAt(j,m);
      box.copy(o.geometry.boundingBox).applyMatrix4(m);
      assert.ok(!frustum.intersectsBox(box),'visible spruce disappeared');
    }
  }
}
assert.ok(rejected>15);
assert.deepEqual([inner.version,outer.version,caps.instanceMatrix.version],versions);
const owned=[inner,outer,caps,caps.material,caps.geometry,tracks.geometry];
const borrowed=[texture,bed.material,bed.geometry,cutout,TREE.mat,TREE.mat.map];
const released=new Map();
for(const item of [...owned,...borrowed])item.addEventListener('dispose',()=>released.set(item,(released.get(item)||0)+1));
horizon.dispose();horizon.dispose();
for(const item of owned)assert.equal(released.get(item),1);
for(const item of borrowed)assert.ok(!released.has(item));
assert.equal(flight.children.length,0);
assert.equal(forest.parent,base);
assert.ok(positions.every((p,i)=>p.equals(originals[i])));
assert.deepEqual(bed.geometry.attributes.position.array,bedCopy);
assert.ok(bed.geometry.index.array.every(i=>!i));
console.log('PASS flight woodland, original stations, shade, clearance and release', {
  trees:trees.length,neighbours,shaded,calls,visible:Math.ceil(visible),
});
