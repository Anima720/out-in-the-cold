import assert from 'node:assert/strict';
import { G,THREE as T } from '../src/core.js';
import { W } from '../src/world.js';
import { PP } from '../src/post.js';
import { stage,invalidateStage } from '../src/preflight.js';

// Exercise the real stage lifecycle with a CPU-only renderer. Verify that
// a chapter or quality change releases assignments and respects overrides.
globalThis.document={createElement:()=>({classList:{toggle(){}},setAttribute(){},querySelector(){return {};}}),body:{append(){}}};
const scene=G.scene=new T.Scene(),camera=G.camera=new T.PerspectiveCamera();
const vm={scene:new T.Scene(),cam:new T.PerspectiveCamera()};
const sun=new T.DirectionalLight();
sun.castShadow=true;scene.add(sun);
G.lvl=1;G.state='play';
W.root=new T.Group();W.root.visible=false;W.mat={snow:new T.MeshBasicMaterial()};
const pass={material:new T.MeshBasicMaterial()};
Object.assign(PP,{scene:{rt:{},resolve:pass.material,surfaces:[]},output:pass,film:pass,bloom:{enabled:false}});
G.renderer={shadowMap:{enabled:true},getRenderTarget(){},setRenderTarget(){},compile(){},info:{programs:[]}};
const geometry=new T.BoxGeometry(),opaque=new T.MeshStandardMaterial();
function add(o){o.castShadow=true;scene.add(o);return o;}
const soldier=add(new T.SkinnedMesh(geometry,opaque));
const first=add(new T.InstancedMesh(geometry,opaque,1)),next=add(new T.InstancedMesh(geometry,opaque,1));
const tinted=add(new T.InstancedMesh(geometry,opaque,1));
tinted.setColorAt(0,new T.Color(0xffffff));
const masked=add(new T.InstancedMesh(geometry,new T.MeshStandardMaterial({alphaTest:.5}),1));
const plain=add(new T.Mesh(geometry,opaque));
const override=add(new T.InstancedMesh(geometry,opaque,1)),material=override.customDepthMaterial=new T.MeshDepthMaterial();
function run(){
  assert.equal(stage(vm),1);
  // A cold field-model cache can span multiple 7 ms loading slices.
  let status=1;
  for(let i=0;i<128&&status===1;i++)status=stage(vm);
  assert.equal(status,-1);
  assert.equal(stage(vm),0);
}
run();
assert.equal(first.customDepthMaterial,next.customDepthMaterial);
assert.ok(first.customDepthMaterial?.isMeshDepthMaterial);
assert.equal(first.customDepthMaterial.depthPacking,T.RGBADepthPacking);
assert.notEqual(first.customDepthMaterial,tinted.customDepthMaterial);
assert.notEqual(soldier.customDepthMaterial,first.customDepthMaterial);
assert.ok(soldier.customDepthMaterial?.isMeshDepthMaterial);
assert.equal(masked.customDepthMaterial,undefined);
assert.equal(plain.customDepthMaterial,undefined);
assert.equal(override.customDepthMaterial,material);
let disposals=0;
first.customDepthMaterial.addEventListener('dispose',()=>disposals++);
next.customDepthMaterial=material;
invalidateStage();
assert.equal(disposals,1);
assert.equal(first.customDepthMaterial,undefined);
assert.equal(next.customDepthMaterial,material);
G.renderer.shadowMap.enabled=false;run();
assert.equal(soldier.customDepthMaterial,undefined);
assert.equal(first.customDepthMaterial,undefined);
G.renderer.shadowMap.enabled=true;G.lvl=3;run();
assert.ok(soldier.customDepthMaterial?.isMeshDepthMaterial);
invalidateStage();
console.log('depth variants, alpha tests, external overrides, quality and chapter switches OK');
