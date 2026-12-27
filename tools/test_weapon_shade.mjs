import assert from 'node:assert/strict';
import { weaponSamples } from './weapon_samples.mjs';
import { geometryKey,shadeWeapon } from '../src/weapon-shade.js';
import { weaponVisibility } from '../src/weapon-shade-data.js';
import { inflateRawSync } from 'node:zlib';

let total=0;
const samples=weaponSamples();
assert.deepEqual(Object.keys(samples),Object.keys(weaponVisibility));
for(const [id,root] of Object.entries(samples)){
  const {offsets,bytes}=weaponVisibility[id];
  const mask=inflateRawSync(Buffer.from(bytes,'base64'));
  let sum=0,dark=0,light=0,receivers=0;
  for(const k of mask){
    sum+=k;dark+=k<=134;light+=k>=240;
  }
  assert.ok(dark>mask.length*.018 && light>mask.length*.012,id+' lacks occlusion range');
  assert.ok(sum/mask.length>133 && sum/mask.length<245);
  const unique=new Set();
  root.traverse(o=>{
    if(!o.isMesh||!o.material.isMeshStandardMaterial||o.material.transparent)return;
    const k=geometryKey(o.geometry);
    if(!k)return;
    assert.ok(k in offsets,id+' missing coverage '+k);
    receivers+=o.geometry.attributes.position.count;
    unique.add(o.geometry.attributes.color);
  });
  // The belt links share a single colour buffer but occur at different
  // transforms in the rest pose. They must cast and receive at every link.
  const original=Array.from(unique).reduce((n,c)=>n+c.count,0);
  assert.equal(receivers,mask.length,id);
  assert.equal(shadeWeapon(root,id),original,id);
  assert.equal(shadeWeapon(root,id),0,id+' duplicate after reload');
  let assigned=0;
  root.traverse(o=>{
    if(o.geometry?.userData.contactShade){
      const c=o.geometry.attributes.color;
      assert.ok(c.array.every(v=>v>=0&&Number.isFinite(v)),id);
      assigned+=c.count;
    }
  });
  assert.equal(assigned,receivers,id);
  total+=receivers;
}
assert.ok(total>600000,total);
console.log('PASS',Object.keys(samples).length,'assemblies',total,'matched vertex samples, dark and clear zones, single application');
