// Node regression checks for the main campaign's mine and yard. Canvas operations are
// counted here. Actual colour, alpha, light and GLSL are exercised in capture_depot.py.
import { strict as assert } from 'node:assert';
import { G, THREE, reseed, rnd } from '../src/core.js';
import { Builder } from '../src/geom.js';
import { M } from '../src/mats.js';
import { dressDepot, dressLanding, rockPillar } from '../src/depot.js';
import { indoor } from '../src/indoor.js';

const surfaces = [];
globalThis.document = {
  createElement(tag) {
    assert.equal(tag,'canvas');
    const c = { stack:0, rects:0, getContext() { return ctx; } };
    const gradient = { addColorStop() {} };
    const ctx = {
      save() { c.stack++; },
      restore() { assert.ok(--c.stack >= 0); },
      fillRect(...xywh) { assert.ok(xywh.every(Number.isFinite)); c.rects++; },
      createRadialGradient() { return gradient; },
      createLinearGradient() { return gradient; }
    };
    for(const name of ['arc','beginPath','clip','fill','fillText','lineTo','rect','resetTransform',
      'rotate','scale','setTransform','stroke','strokeRect','transform','translate']) ctx[name] = () => {};
    surfaces.push(c);
    return c;
  }
};
M.mfloor = new THREE.MeshStandardMaterial();
M.concrete = indoor(new THREE.MeshStandardMaterial());
const snow = new THREE.MeshStandardMaterial();
snow.onBeforeCompile = sh => { sh.fragmentShader = '// base snow\n' + sh.fragmentShader; };
snow.customProgramCacheKey = () => 'base-snow';
const terrain = { material: snow };
const group = new THREE.Group(), pit = new Builder(), yard = new Builder();
const originalFloor = M.mfloor.customProgramCacheKey(), originalSlab = M.concrete.customProgramCacheKey();
reseed(4707); const reference = rnd(); reseed(4707);
const mine = dressLanding(pit,group), supply = dressDepot(yard,group,terrain,()=>0,()=>0);
assert.equal(reference,rnd(),'scenery must not advance encounter RNG');
assert.equal(G.boxes.length,0);
assert.equal(group.children.length,2);
assert.ok(group.children.every(o => o.isPoints && !o.castShadow));
assert.equal(mine.enamel,supply.enamel);
assert.equal(surfaces.length,4,'three maps and one shared atlas');
assert.ok(surfaces.every(c => c.stack===0 && c.rects>100));
assert.notEqual(mine.mfloor,M.mfloor);
assert.notEqual(supply.landing,M.concrete);
assert.notEqual(terrain.material,snow);
assert.equal(snow.customProgramCacheKey(),'base-snow');
assert.equal(M.mfloor.customProgramCacheKey(),originalFloor);
assert.equal(M.concrete.customProgramCacheKey(),originalSlab);
assert.ok(new Set([mine.mfloor, supply.landing, terrain.material].map(m => m.customProgramCacheKey())).size===3);
for(const m of [mine.mfloor, supply.landing, terrain.material]) {
  indoor(m);
  const shader = { ...THREE.ShaderLib.standard, uniforms:{} };
  m.onBeforeCompile(shader,{});
  assert.ok(shader.uniforms.depotMask?.value?.isCanvasTexture);
  assert.equal((shader.fragmentShader.match(/texture2D\(depotMask/g)||[]).length,1);
  assert.equal((shader.fragmentShader.match(/float indoorK/g)||[]).length,1);
  assert.ok(shader.vertexShader.includes('vDepotXZ = position.xz'));
  if(m===terrain.material) assert.ok(shader.fragmentShader.includes('// base snow'));
}

function inspect(builder) {
  let count=0;
  for(const [key, parts] of builder.parts) {
    for (const geo of parts) {
      const {position,normal,uv}=geo.attributes;
      assert.equal(position.count,normal.count);
      assert.equal(uv.count,position.count);
      for (const a of [position,normal,uv]) assert.ok(a.array.every(Number.isFinite));
      if(key==='enamel') assert.ok(uv.array.every(v=>v>0&&v<1));
      count+=position.count/3;
    }
  }
  return count;
}
const pillarBuilder=new Builder();
rockPillar(pillarBuilder,-4.5,-118,1,0x999999);
const pillar=pillarBuilder.geometry('rock');
pillar.computeBoundingBox();
assert.equal(pillar.boundingBox.min.y,0); assert.equal(pillar.boundingBox.max.y,7);
assert.ok(pillar.boundingBox.min.x>=-5.701 && pillar.boundingBox.max.x<=-3.299);
const uv=pillar.attributes.uv;
for(let j=0;j<uv.count;j+=3) {
  const u=[uv.getX(j),uv.getX(j+1),uv.getX(j+2)];
  assert.ok(Math.max(...u)-Math.min(...u)<.1,'pillar UV must be continuous within a triangle');
}
// No added geometry intrudes into the open hoist doorway.
for(const parts of yard.parts.values()) for(const geo of parts) {
  geo.computeBoundingBox();
  const box=geo.boundingBox;
  const close=box.max.z>=-6.6 && box.min.z<=-4.7;
  assert.ok(!close || box.min.y>=4.19 || box.min.x>=3 || box.max.x<=-3, JSON.stringify(box));
}
const triangles={mine:inspect(pit),onePillar:inspect(pillarBuilder),yard:inspect(yard)};
assert.ok(triangles.mine+4*triangles.onePillar<8000 && triangles.yard<8000);
console.log('depot geometry, map isolation, shader chaining, RNG, open passage: PASS',triangles);
