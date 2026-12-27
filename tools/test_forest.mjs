import assert from 'node:assert/strict';
import { THREE as T } from '../src/core.js';
import { boreal } from '../src/boreal.js';
import { snowShelter,saplings,shadeTrackSnow } from '../src/track-snow.js';

const bounds=[];
for(const args of [[11,8.5,2.07,0],[23,11,2.23,1],[37,6.4,1.85,2]]){
  const {trunk,crown}=boreal(...args);
  for(const g of [trunk,crown]){
    for(const a of Object.values(g.attributes))assert.ok(a.array.every(Number.isFinite));
    assert.ok(g.index.array.every(i=>i<g.attributes.position.count));
    assert.ok(g.boundingSphere.radius<args[1]);
    g.computeBoundingBox();
  }
  assert.ok(trunk.boundingBox.min.y<-.5&&crown.boundingBox.max.y>=args[1]);
  assert.ok((trunk.index.count+crown.index.count)/3<2050);
  assert.deepEqual(crown.attributes.position.array,boreal(...args).crown.attributes.position.array);
  bounds.push(crown.boundingBox.min.y);
}
assert.ok(bounds[1]>1.6&&bounds[0]<.2&&bounds[2]<.2);
const trees=[[new T.Matrix4().makeTranslation(21,0,-40)],[],[]];
const field=snowShelter(0,80,trees,[],[],false,false);
const seed=field.slice();
assert.deepEqual(snowShelter(0,80,trees,[],[],false,false),seed);
const cell=(x,z)=>((Math.floor(z*224/80)*512+Math.floor((x+96)*512/192))*4);
assert.ok(field[cell(21,40)]>160);
assert.ok(field[cell(21,40)+3]>60);
assert.ok(field[cell(21,40)+1]<128&&field[cell(20.8,40)+1]>128);
for(let i=0;i<80;i++)assert.equal(field[cell(0,i)],0);
const planted=()=>{const t=trees.map(a=>a.slice());saplings(t,10,0,80,()=>1,(x,d)=>d>25&&d<45);return t;};
const fresh=planted();
assert.ok(fresh[2].length>13&&fresh[2].length<190);
for(const m of fresh[2]){
  const [x,y,z]=m.elements.slice(12,15);
  assert.ok(Math.abs(x)>=14&&(z<=-45||z>=-25)&&y<1&&y>0);
}
assert.deepEqual(fresh,planted());
const old=new T.MeshStandardMaterial(),layer=shadeTrackSnow(old,0,80,trees,[],[],false,false);
assert.notEqual(layer.material,old);
assert.deepEqual(layer.tex.image.data,field);
console.log('Forest profiles, bounds, contact wells, clearings and repeatability OK');
