// Validate all combinations without uploading geometry or compiling shaders.
import assert from 'node:assert/strict';
import {G,THREE as T} from '../src/core.js';
import {fieldGeometry,prepareFieldArm} from '../src/field-geometry.js';
import {armBounds} from '../src/arm-bounds.js';
import {weaponFit,carry} from '../src/carried-arms.js';

const models=['m4','ak','ak12','smg','saiga','pistol','rpg','svd','pkm'];
const ids=new Set(),stats=[];
for(let i=0;i<40;i++)if(!prepareFieldArm())break;
assert.equal(prepareFieldArm(),0);
for(const key of models)for(const optic of ['iron','reddot','holo','x2'])for(const under of [null,'gl','shotgun']){
  const b=armBounds(key,{optic,under});
  if(ids.has(b.id))continue;
  ids.add(b.id);
  const a=fieldGeometry(b),[near,mid,far]=a.views;
  assert.equal(fieldGeometry(armBounds(key,{optic,under})),a);
  assert.ok(near.drawRange.count>mid.drawRange.count*2.5 && mid.drawRange.count>far.drawRange.count*2);
  assert.equal(near.index,far.index);
  assert.equal(near.attributes.position,mid.attributes.position);
  assert.equal(far.drawRange.start+far.drawRange.count,near.index.count);
  const {position:p,part:type,normal:n}=near.attributes;
  near.computeBoundingBox();
  const {min,max}=near.boundingBox;
  assert.ok(min.x>=-b.right-.0002 && max.x<=b.left+.0002,b.id+' lateral bounds');
  assert.ok(min.z>=-b.up-.0003 && max.z<=b.down+.0003,b.id+' sight and magazine');
  assert.ok(Math.abs(min.y-b.low)<.002 && Math.abs(max.y-b.high)<.002,b.id+' longitudinal bounds');
  for(const v of Object.values(near.attributes))assert.ok(v.array.every(Number.isFinite));
  for(const g of a.views){
    const {start,count}=g.drawRange;assert.equal(count%3,0);
    let muzzle=-Infinity;
    for(let j=start;j<start+count;j+=3){
      const x=g.index.array[j],y=g.index.array[j+1],z=g.index.array[j+2];
      assert.ok(x<p.count&&y<p.count&&z<p.count);
      assert.equal(type.getX(x),type.getX(y));assert.equal(type.getX(y),type.getX(z));
      muzzle=Math.max(muzzle,p.getY(x),p.getY(y),p.getY(z));
    }
    assert.ok(b.length-muzzle<.028,b.id+' shortened far silhouette');
  }
  assert.ok(n.array.some(x=>x!==0));
  stats.push(a.counts.map(x=>x/3));
}
assert.equal(ids.size,48);
assert.equal(weaponFit({faction:'us'}).id,'m4_reddot_');
assert.equal(weaponFit({faction:'jg'}).key,'pkm');
assert.equal(weaponFit({faction:'ru',gunKind:'dmr'}).key,'svd');
G.scene=new T.Scene();
G.camera=new T.PerspectiveCamera(72,16/9,.03,100);
G.quality='medium';
const f={meshes:{},list:[],weapons:[],cap:72},h={faction:'ru',gunKind:'rifle',dropWeapon:'ak12',dropAtt:{optic:'holo',under:'gl'}};
for(const [dist,fov,level] of [[2,72,0],[5.15,72,0],[8,72,1],[18,72,2],[14.7,72,2],[14.7,31,1],[9,31,0]]){
  G.camera.fov=fov;G.camera.updateProjectionMatrix();
  carry(f,h,false,new T.Matrix4().makeTranslation(0,0,-dist));
  assert.equal(h.primaryDetail,level);
  const o=f.meshes['ak12_holo_gp@'+level],count=o.geometry.drawRange.count;
  o.onBeforeShadow();assert.ok(o.geometry.drawRange.count<=count);
  o.onAfterShadow();assert.equal(o.geometry.drawRange.count,count);
}
console.log('PASS',ids.size,'carried and dropped configurations, three LODs, zoom hysteresis and shadow restoration');
console.log('Triangles',stats[0].map((_,k)=>[Math.min(...stats.map(a=>a[k])),Math.max(...stats.map(a=>a[k]))]));
