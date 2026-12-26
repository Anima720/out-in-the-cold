// Run with node tools/test_light_horizons.mjs. Geometry, clipping and
// lifetime checks only. The browser review covers actual shaders and light.
import assert from 'node:assert/strict';
import { G, THREE as T } from '../src/core.js';
import { W } from '../src/world.js';
import { M, TX } from '../src/mats.js';
import { TREE, initTrees } from '../src/trees.js';
import { prepareFoliage } from '../src/foliage.js';
import { DYN } from '../src/pacing.js';
import { S, ground5 } from '../src/station.js';
import { surfaceSnow } from '../src/north-snow.js';
import { buildIceValley } from '../src/ice-valley.js';
import { buildSortieHorizon } from '../src/sortie-horizon.js';

const context=new Proxy({
  getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4).fill(255)}),
},{get:(target,key)=>target[key]??(()=>{})});
globalThis.document={createElement:()=>({getContext:()=>context})};
const root=new T.Group(),camera=G.camera=new T.PerspectiveCamera(75,16/9,.61,2830);
const scene=G.scene=new T.Scene(),point=new T.Vector3(),matrix=new T.Matrix4();
scene.add(root);scene.fog=new T.FogExp2(0x99aabc,.0079);
const map=new T.DataTexture(),snow=new T.MeshStandardMaterial({map,normalMap:map});
TX.bark={map,normalMap:map,orm:map};
for(const key of ['pWhite','rock','ice','snow'])M[key]=snow;
W.sky={material:{uniforms:{lattice:{value:map},top:{value:new T.Color()}}}};
W.fogDensity=scene.fog.density;W.fogColor=scene.fog.color;
W.sunDir=new T.Vector3(.63,.36,-.84).normalize();
W.mat={snow,rock:snow,scrub:snow};
W.geo={rock:new T.DodecahedronGeometry(1,1).scale(1.3,.7,1),scrub:new T.BoxGeometry(1.8,1.5,1.8)};
initTrees();
const cutout=new T.MeshBasicMaterial({map,alphaTest:.28,side:T.DoubleSide});
TREE.distant=TREE.geo.map(tree=>({crown:tree.crown,mat:cutout}));

const borrowed=new Set([map,snow,cutout,...Object.values(W.geo),TREE.mat,TREE.mat.map,TREE.bark]);
for(const tree of TREE.geo){borrowed.add(tree.crown);borrowed.add(tree.trunk);}
function lifetime(subject){
  const owned=new Set(),listeners=[];
  root.traverse(o=>{
    if(o.isInstancedMesh)owned.add(o);
    if(o.geometry)owned.add(o.geometry);
    if(o.name==='Overhead wires')borrowed.add(o.material);
    if(o.material)for(const mat of [o.material].flat()){
      owned.add(mat);
      if(mat.map)owned.add(mat.map);
    }
    if(o.geometry?.attributes.river){
      const shader={...T.ShaderLib.standard,uniforms:{}};
      o.material.onBeforeCompile(shader);
      owned.add(shader.uniforms.iceBreak.value);
    }
  });
  for(const res of new Set([...owned,...borrowed])){
    let calls=0;
    const count=()=>calls++;
    res.addEventListener('dispose',count);
    listeners.push(()=>{
      res.removeEventListener('dispose',count);
      assert.equal(calls,borrowed.has(res)?0:1,res.name||res.type);
    });
  }
  subject.dispose();subject.dispose();
  for(const verify of listeners)verify();
  assert.equal(root.children.length,0);
}

function ridgeExit(route,surface,banks){
  const bridge=route.getObjectByName('Broken ice landing');
  const stairs=route.getObjectByName('Lineman steps');
  const tower=route.getObjectByName('Hilltop relay');
  const sign=route.getObjectByName('Trailhead');
  const ray=new T.Raycaster();
  ray.ray.direction.set(0,-1,0);
  function height(group,x,z){
    ray.ray.origin.set(x,80,z).applyMatrix4(group.matrixWorld);
    return ray.intersectObject(group)[0]?.point.y??-Infinity;
  }
  // A broken deck with a genuine hole, two standing spans and fragments
  // below road level. Keep the walking route on the near side of the break.
  assert.ok(height(bridge,0,-7)>1&&height(bridge,0,-26)>4);
  for(const x of [-1,0,1])for(const s of [14,16,18])assert.ok(height(bridge,x,-s)<1.1);
  assert.ok(sign.position.z>bridge.position.z&&sign.position.z< -2880);
  const climb=[[-19.4,2886.1],[-31.3,2891.45],[-33.6,2892.6],[-45.6,2898.55],
    [-53.2,2907],[-56.4,2923],[-52.8,2938],[-52.1,2954.14]];
  let prior=0;
  for(let i=1;i<climb.length;i++){
    const [ax,ad]=climb[i-1],[bx,bd]=climb[i];
    const count=Math.ceil(Math.hypot(bx-ax,bd-ad)/.29);
    for(let j=0;j<=count;j++){
      const x=ax+(bx-ax)*j/count,z=-ad-(bd-ad)*j/count;
      const y=height(stairs,x,z-stairs.position.z);
      assert.ok(Number.isFinite(y)&&Math.abs(y-prior)<.32,'disconnected step');
      if(j%9===0){
        const ground=height(banks,x,z);
        assert.ok(Number.isFinite(ground)&&y>ground,'step under snow');
      }
      prior=y;
    }
  }
  assert.ok(prior>18&&Math.abs(prior-height(tower,-10.86,-3.1))<.23,'relay landing');
  // Every vertex on the outer edge of the ice must meet the adjacent
  // snowbank at exactly y=0, including the abrupt bend under the bridge.
  const {position:p,river}=surface.geometry.attributes,shelf=banks.geometry.attributes.position;
  const edges=new Map();
  for(let k=0;k<p.count;k++){
    const d=-p.getZ(k);
    if(d<2850||d>2965)continue;
    if(d===2850)assert.ok(Math.abs(river.getX(k))<1);
    if(d===2905)assert.ok(Math.abs(river.getX(k)-bridge.position.x)<.01);
    if(!edges.has(d))edges.set(d,p.getX(k));
  }
  assert.ok(edges.has(2850)&&edges.has(2905));
  for(let k=0;k<shelf.count;k++){
    const d=-shelf.getZ(k);
    if(!edges.has(d))continue;
    assert.equal(shelf.getX(k),edges.get(d));
    assert.equal(shelf.getY(k),0);
    edges.delete(d);
  }
  assert.equal(edges.size,0);
}

function iceRoad(){
  G.s=1450;
  const valley=buildIceValley(root),route=root.children[0];
  assert.equal(route.position.z,G.s,'direct gorge checkpoint');
  valley.update(0,0);root.updateMatrixWorld(true);
  let surface,banks,forest,clearance=Infinity,side=Infinity;
  route.traverse(o=>{
    if(o.batches)forest=o;
    if(!o.geometry||o.isInstancedMesh)return;
    const a=o.geometry.attributes,p=a.position;
    if(a.river)surface=o;
    if(a.shelf)banks=o;
    for(let i=0;i<p.count;i++){
      point.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);
      assert.ok(Number.isFinite(point.lengthSq()));
      if(a.river){
        assert.equal(point.y,0);
        assert.equal(a.normal.getY(i),1);
        if(Math.abs(point.x)<.01){
          const shade=a.shelter.getX(i);
          assert.ok(shade>=0&&shade<.65);
          if(point.z===-1290)assert.ok(shade>.44,'missing winter gorge shade');
          if(point.z===-2000)assert.equal(shade,0,'lake in shadow');
        }
      }else{
        if(Math.abs(point.x)<=14)clearance=Math.min(clearance,point.y);
        if(point.y<9)side=Math.min(side,Math.abs(point.x));
        if(a.shelf)assert.ok(a.normal.getY(i)>0);
      }
    }
  });
  assert.ok(clearance>=9&&clearance<20&&side>14);
  const ray=new T.Raycaster(),seen=new Set();
  for(let j=0;j<=60;j++){
    const d=j*47.5;
    camera.position.set(5*Math.sin(j),4.8,2);
    camera.rotation.set(.37*Math.sin(j*.77),j*.34,.14*Math.cos(j),'YXZ');
    camera.setViewOffset(1600,900,18,0,1572,900);
    valley.update(d,1/60);prepareFoliage(camera);root.updateMatrixWorld(true);
    for(const batch of forest.batches)for(const item of batch.live){
      if(seen.has(item))continue;
      seen.add(item);
      if(item.a>14||item.X< -14)continue;
      for(const mesh of batch.meshes){
        const p=mesh.geometry.attributes.position;
        for(let i=0;i<p.count;i++){
          point.fromBufferAttribute(p,i).applyMatrix4(item.matrix);
          assert.ok(Math.abs(point.x)>14||point.y>=9,'vegetation in the riding envelope');
        }
      }
    }
    for(const o of [surface,banks]){
      o.onBeforeRender(null,scene,camera);
      const {index,attributes,drawRange:{start,count}}=o.geometry;
      const near=-attributes.position.getZ(index.getX(start));
      const far=-attributes.position.getZ(index.getX(start+count-3));
      for(const x of [-1,1])for(const y of [-1,1]){
        ray.setFromCamera({x,y},camera);
        const station=d-camera.position.z-275*ray.ray.direction.z;
        assert.ok(station>=near&&station<=far,'visible section trimmed during a turn');
      }
    }
  }
  assert.ok(seen.size>1000);camera.clearViewOffset();
  // The reduced stand keeps all original placement objects. A return to
  // native resolution must restore every rock and stem, even while stopped.
  camera.position.set(0,4.8,2);camera.rotation.set(0,0,0);
  function standAt(scale){
    DYN.s=scale;
    valley.update(1930,1/60);prepareFoliage(camera);root.updateMatrixWorld(true);
    return new Set(forest.batches.flatMap(b=>b.live));
  }
  const full=standAt(1),trim=standAt(.88);
  assert.ok(trim.size<full.size&&trim.size>full.size*.3);
  for(const item of trim)assert.ok(full.has(item));
  for(const item of full)if(Math.abs(item.matrix.elements[14]+1930)<50)assert.ok(trim.has(item));
  const restored=standAt(1);
  assert.equal(restored.size,full.size);
  for(const item of full)assert.ok(restored.has(item));
  valley.update(2870.21,0);root.updateMatrixWorld(true);
  ridgeExit(route,surface,banks);
  lifetime(valley);
  console.log('PASS ice road, checkpoint, turning, ridge exit and release',{clearance,side,placements:seen.size});
}

function plateau(){
  const g=new T.PlaneGeometry(560,560,180,180).rotateX(-Math.PI/2);
  const p=g.attributes.position;
  for(let i=0;i<p.count;i++)p.setY(i,ground5(p.getX(i),p.getZ(i))-.01);
  g.computeVertexNormals();
  const bed=new T.Mesh(g,snow);
  surfaceSnow(bed,{map,rect:new T.Vector4()},{value:0},'Relay station / snow');
  S.root=new T.Group();S.root.add(bed);scene.add(S.root);
  borrowed.add(g);borrowed.add(bed.material);
  // A standing player's frustum may already have compacted the live index.
  g.index.array.fill(0);
  return p;
}

function flight(bed,local){
  const world=buildSortieHorizon(root,{local});
  const g=root.getObjectByName('Ice watershed / station rim').geometry;
  const p=g.attributes.position,edge=new Set(),frustum=new T.Frustum();
  const xyz=(attr,i)=>point.fromBufferAttribute(attr,i).toArray().join('/');
  for(let i=0;i<bed.count;i++)if(Math.max(Math.abs(bed.getX(i)),Math.abs(bed.getZ(i)))===280)
    edge.add(xyz(bed,i));
  assert.equal(edge.size,720);
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i);
    assert.ok(Math.max(Math.abs(x),Math.abs(z))>=280);
    if(i<720)assert.ok(edge.delete(xyz(p,i)),'disconnected station rim');
    if(Math.hypot(x,z)<=1400)assert.ok(p.getY(i)<27);
  }
  const trace=root.getObjectByName('Service road / approaches').geometry;
  trace.computeBoundingBox();
  assert.ok(trace.boundingBox.min.z===-280&&trace.boundingBox.max.z===280);
  root.traverse(o=>{
    if(!o.geometry||o.geometry===g||o.geometry===trace)return;
    const attr=o.geometry.attributes.position;
    if(o.isInstancedMesh)o.geometry.computeBoundingBox();
    for(let i=0;i<(o.isInstancedMesh?o.count:attr.count);i++){
      if(o.isInstancedMesh){
        o.getMatrixAt(i,matrix);point.set(0,o.geometry.boundingBox.max.y,0).applyMatrix4(matrix);
      }else point.fromBufferAttribute(attr,i);
      const radius=Math.hypot(point.x,point.z);
      assert.ok(radius>230,'decoration inside battlefield');
      if(radius<=1400)assert.ok(point.y<42,'aircraft clearance');
    }
  });
  const drawn=new Uint8Array(p.count);
  for(let i=0;i<16;i++){
    camera.position.set(930*Math.sin(i*1.7),50+330*Math.abs(Math.sin(.4*i)),640*Math.cos(i));
    camera.fov=27+i*3.4;camera.aspect=.71+1.53*Math.abs(Math.cos(i*.72));
    camera.rotation.set(-1.34+.11*i,.92*i,Math.cos(i*.43),'YXZ');
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
    world.update(camera.position,i);
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    drawn.fill(0);
    for(const {start,count} of g.groups)
      for(let k=start;k<start+count;k++)drawn[g.index.array[k]]=1;
    for(let k=0;k<p.count;k++)if(!drawn[k])
      assert.ok(!frustum.containsPoint(point.fromBufferAttribute(p,k)),'visible terrain clipped');
  }
  lifetime(world);
  console.log('PASS',local?'local':'flight','perimeter, tracks, clearance, frustum and release');
}

iceRoad();
const bed=plateau();
flight(bed,false);
flight(bed,true);
