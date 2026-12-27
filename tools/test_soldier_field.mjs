// The watch can be entered before or after a campaign chapter in the same
// WebGL context. Exercise both paths with the real mesh and skin weights.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { G, THREE } from '../src/core.js';
import { AV, initAvatars, makeAvatar } from '../src/avatars.js';
import { updateActorDetail } from '../src/actor-detail.js';
import { poseSoldierFace } from '../src/soldier-face.js';

globalThis.Image = class {};
globalThis.window = { __AV: {} };
const noop=()=>{};
globalThis.document={createElement:()=>({getContext:()=>({
  save:noop,restore:noop,translate:noop,fillRect:noop,fillText:noop,setLineDash:noop,strokeRect:noop
})})};
for (const name of ['mm01','mm03','mm04','jugg','price']) {
  const mesh = readFileSync(new URL('../assets/avatars/'+name+'.json',import.meta.url),'utf8');
  window.__AV[name]={mesh};
}
G.scene=new THREE.Scene();
G.camera=new THREE.PerspectiveCamera(72,16/9,.01,300);
G.state='play';G.quality='medium';
assert.ok(initAvatars());
const regular=makeAvatar('mm03','ru');
const hero=makeAvatar('price','us','PRICE');
const campaign=makeAvatar('mm03','us','SANDMAN');
const equipment=av=>av.mesh.children[0];
const compile=material=>{
  const {vertexShader,fragmentShader}=THREE.ShaderLib.standard;
  const sh={vertexShader,fragmentShader,uniforms:{}};
  material.onBeforeCompile(sh);
  return sh;
};

G.survival={};
const enemies=['mm01','mm03','mm04','jugg'].map(n=>makeAvatar(n,n==='jugg'?'jg':'ru'));
const squad=[1,2,3,4].map(n=>makeAvatar('mm03','us','雪隼'+n+'号'));
assert.equal(new Set(squad.map(av=>av.model.name)).size,3);
assert.equal(squad[0].model,squad[3].model);
assert.equal(equipment(squad[0]).geometry,equipment(squad[3]).geometry);
assert.equal(equipment(enemies[1]).geometry,equipment(regular).geometry);
assert.equal(enemies[1].mesh.material,regular.mesh.material);
assert.notEqual(regular.mesh.material,campaign.mesh.material);
assert.equal(equipment(enemies[1]).material, equipment(regular).material);
assert.equal(enemies[1].model.g,regular.model.g,'base skin should remain shared');
assert.equal(squad[0].model.g,campaign.model.g);
assert.equal(makeAvatar('price','us','PRICE').mesh.material,hero.mesh.material);
assert.equal(makeAvatar('mm03','us','SANDMAN').mesh.material,campaign.mesh.material);

for (const av of [...enemies,...squad]) {
  const layer=equipment(av),g=layer.geometry;
  assert.equal(av.mesh.children.length,1,'one extra skinned draw');
  assert.equal(av.mesh.skeleton,layer.skeleton);
  const {position,skinIndex,skinWeight,finish}=g.attributes;
  assert.ok(g.index.count/3 < 5800 && position.count<7000,'avoid unindexed fittings');
  assert.ok(g.index.array.every(i=>i<position.count));
  for (const attr of Object.values(g.attributes)) assert.ok(attr.array.every(Number.isFinite));
  let helmet=0,band=0;
  for(let i=0;i<position.count;i++){
    let total=0;
    for(let j=0;j<4;j++){
      assert.ok(skinIndex.getComponent(i,j)<layer.skeleton.bones.length);
      total+=skinWeight.getComponent(i,j);
    }
    assert.ok(Math.abs(total-1)<1e-6);
    if(position.getY(i)>1.67){
      assert.equal(skinIndex.getX(i),5);
      assert.equal(skinWeight.getX(i),1);
      helmet++;
    }
    if(finish.getX(i)===2&&[7,11].includes(skinIndex.getX(i)))band++;
  }
  assert.ok(helmet>100&&band>40);
  const shader=compile(av.mesh.material);
  assert.ok(shader.uniforms.uFieldCloth.value.isTexture);
  assert.equal(shader.uniforms.uFieldKit.value.x,Number(squad.includes(av)));
  assert.equal(shader.uniforms.uFieldKit.value.y,Number(av.model.name==='jugg'));
  const kit=compile(layer.material);
  assert.equal(kit.fragmentShader.includes('vKitRange'),enemies.includes(av));
  av.model.bind.forEach((m,i)=>av.bones[i].matrixWorld.copy(m));
  poseSoldierFace(av,{alive:true,faction:'ru'},{open:1});
  layer.skeleton.update();
  assert.ok(layer.skeleton.boneMatrices.every(Number.isFinite));
  poseSoldierFace(av,null,null);
}
G.humans=enemies.map(av=>({av}));
G.camera.position.z=42;
updateActorDetail(G.camera);
const body=enemies[0].mesh;
assert.ok(body.geometry.drawRange.count<enemies[0].model.g.index.count);
G.camera.fov=19;G.camera.updateProjectionMatrix();
updateActorDetail(G.camera);
assert.equal(body.geometry.drawRange.count,enemies[0].model.g.index.count);

G.survival=null;
const other=makeAvatar('mm03','ru');
assert.equal(other.mesh.material,regular.mesh.material);
assert.equal(equipment(other).geometry,equipment(regular).geometry);
assert.ok(compile(other.mesh.material).uniforms.uFieldKit);
assert.ok(compile(equipment(other).material).fragmentShader.includes('vKitRange'));
for (const a of AV.live) a.dispose();
assert.equal(G.scene.children.length,0);
console.log('PASS watch uniforms, optics, skin weights, shared equipment, campaign parity and preserved named characters');
