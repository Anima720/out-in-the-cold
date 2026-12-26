// Exercise the production track builder without a GL context. Substitute
// simple bounds only for the precomputed tree and sleeper source meshes.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { G,THREE as T } from '../src/core.js';
import { W,rebuildChunks,updateChunks } from '../src/world.js';
import { TREE } from '../src/trees.js';
import { M } from '../src/mats.js';

globalThis.document={createElement:()=>({getContext:()=>({fillRect(){},fillText(){}})})};
const box=new T.BoxGeometry();
const materials=keys=>Object.fromEntries(keys.split(' ').map(key=>[key,new T.MeshBasicMaterial({name:key})]));
Object.assign(M,materials('concrete pWhite snow pGrey wood steel pGreen pRust'));
W.geo={sleeper:box,scrub:box,rock:box};
W.mat=materials('snow bed rail sleeper pole');
W.root=new T.Group();
G.camera=new T.PerspectiveCamera();
TREE.geo=Array.from({length:3},()=>({trunk:box,crown:box}));
TREE.distant=TREE.geo;
function snapshot(group){
  const result=[];
  group.traverse(o=>{
    if(!o.geometry)return;
    o.updateMatrix();
    const hash=createHash('sha256');
    hash.update(JSON.stringify([o.material.name,o.matrix.elements,o.castShadow,o.receiveShadow]));
    for(const attr of ['position','normal','uv'])if(o.geometry.attributes[attr])hash.update(o.geometry.attributes[attr].array);
    if(o.geometry.index)hash.update(o.geometry.index.array);
    if(o.instanceMatrix)hash.update(o.instanceMatrix.array);
    result.push(hash.digest('hex'));
  });
  return result.sort();
}
// At 595m a new halt becomes resident beyond the fog.
G.s=587;W.fogDensity=.0115;rebuildChunks();
assert.ok(!W.chunks.has(13));
G.s=596;updateChunks();
const ahead=W.chunks.get(13),early=snapshot(ahead);
assert.equal(ahead.visible,false);
W.fogDensity=.003;updateChunks();
assert.equal(ahead.visible,true);
const complete=snapshot(ahead);
assert.ok(complete.length>early.length);
const sign=ahead.children.find(o=>o.userData.stationLabel);
let released=0;
for(const asset of [sign.material,sign.material.map])asset.addEventListener('dispose',()=>released++);
rebuildChunks();
assert.equal(released,2);
assert.deepEqual(snapshot(W.chunks.get(13)),complete);
W.fogDensity=.0115;G.s=587;rebuildChunks();
G.s=596;
for(let i=0;i<18;i++)updateChunks();
assert.deepEqual(snapshot(W.chunks.get(13)),complete);
G.s=1314;rebuildChunks();
G.s=1316;updateChunks();
const abandoned=W.chunks.get(22);
G.s=2200;rebuildChunks();
assert.equal(abandoned.parent,null);
const oldCount=abandoned.children.length;
for(let i=0;i<20;i++)updateChunks();
assert.equal(abandoned.children.length,oldCount);
console.log('fog lift, deferred and forced geometry, label disposal and checkpoint changes OK');
