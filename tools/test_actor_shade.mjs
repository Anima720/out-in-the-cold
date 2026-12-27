import assert from 'node:assert/strict';
import { actorSamples } from './actor_samples.mjs';
import { actorVisibility } from '../src/actor-shade-data.js';
import { fitVisibility } from '../src/actor-shade.js';

const samples=actorSamples();
assert.deepEqual(Object.keys(actorVisibility),[...samples.keys()],
  'Run node tools/bake_actor_shade.mjs after changing clothing or body geometry');
let vertices=0;
for(const {g,id} of samples.values()){
  const a=g.attributes.localLight,n=g.attributes.position.count;
  assert.ok(a?.normalized&&a.itemSize===1&&a.count===n,id);
  assert.ok(a.array instanceof Uint8Array);
  const data=Buffer.from(actorVisibility[id],'base64');
  assert.equal(data.length,n,id);
  const sum=data.reduce((sum,value,i)=>{
    assert.equal(a.array[i],value,id);
    assert.ok(value>=65,'fully black crevice in '+id);
    return sum+value;
  },0);
  const mean=sum/n/255;
  assert.ok(mean>.37&&mean<.98,'missing or excessive occlusion on '+id);
  vertices+=n;
}
const first=[...samples.values()][0],g=first.g.clone();
g.attributes.position.array[0]+=.004;
fitVisibility(first.id.split('.')[0],g);
assert.ok(g.attributes.localLight.array.every(v=>v===255),'replacement geometry inherited stale shadow');
console.log('PASS',samples.size,'actor layers,',vertices,'matched samples and safe fallback on changed vertex positions');
