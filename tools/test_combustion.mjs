import assert from 'node:assert/strict';
import * as T from 'three';
import { billowField } from '../src/billow-field.js';
import { BattleClouds } from '../src/combustion.js';
import { sootBindings,smokeShadows } from '../src/soot-shadow.js';

const tile=billowField(),raw=tile.image.data;
assert.ok(tile.isData3DTexture);assert.equal(tile,billowField());
assert.equal(raw.length,4*64**3);
for(let i=0;i<4;i++){
  let s=0,v=0;
  for(let j=i;j<raw.length;j+=4){s+=raw[j];v+=raw[j]*raw[j];}
  s/=64**3;
  assert.ok(s>96&&s<164&&v/64**3-s*s>350,[i,s]);
}

const camera=new T.PerspectiveCamera(69,16/9,.1,700);
camera.updateMatrixWorld();
const gas=new BattleClouds();
const wall=new T.WebGLRenderTarget(960,540);
wall.depthTexture=new T.DepthTexture(960,540);
let active=wall,alpha=.51,colour=new T.Color(0x5e4d3d),saved=colour.clone();
const mock={
  autoClear:true,setRenderTarget(dest){active=dest;},getRenderTarget(){return active;},
  getClearColor(c){return c.copy(colour);},getClearAlpha(){return alpha;},
  setClearColor(c,a){colour.set(c);alpha=a;},clear(){},
  render(scene,c){assert.equal(scene,gas.scene);assert.equal(c,camera);assert.equal(active,gas.target);}
};
const submit=(q='high',prime=false)=>gas.render(mock,camera,wall,960,540,q,prime);
assert.ok(submit('high',true));
assert.equal(gas.phase.getW(0),0);
assert.equal(active,wall);
assert.ok(colour.equals(saved)&&alpha===.51&&mock.autoClear);
assert.ok(!submit());
const first=gas.target;
let freed=0;
first.addEventListener('dispose',()=>freed++);
const direction=new T.Vector3(.7,.56,-.4).normalize();
for(let j=0;j<27;j++)gas.ignite(new T.Vector3(.1*j,0,-17-j*.21),1,.7);
gas.update(.47,6,2);
gas.collect(1.6,direction);
assert.equal(gas.pending.length,24);
assert.ok(gas.pending.every(item=>item.position.z> -21&&item.age===.47));
const u=sootBindings();
smokeShadows(u,gas,camera,1);
assert.equal(u.sootCount.value,3);
smokeShadows(u,gas,camera,0);
assert.equal(u.sootCount.value,0);
const lamp=new T.PointLight(0xffaa33);
for(const v of [3,30,4,33,1]){lamp.intensity=v;gas.illuminate(lamp,camera);}
assert.deepEqual(gas.u.gasLamp.value.map(v=>v.w),[33,30]);
assert.ok(submit());
assert.equal(gas.fog.geometry.instanceCount,6);
assert.ok(gas.pending.every((p,i,a)=>!i||p.d<=a[i-1].d));
assert.equal(gas.target,first);
gas.update(3.21,6,1);gas.collect(1,direction);
assert.ok(!submit());assert.equal(gas.u.gasLamp.value[0].w,0);
gas.begin();gas.add(0,0,12,4,.2,.49,.89,.08);
assert.ok(!submit());
gas.clear();assert.equal(gas.pending.length,0);
gas.begin();
for(let j=0;j<17;j++)gas.add(0,0,-3,3,.29,.6,.97,.1);
assert.ok(submit('medium'));
assert.equal(gas.fog.geometry.instanceCount,1);
assert.equal(gas.target.height,180);
assert.equal(freed,1);
assert.ok(!submit('low'));assert.equal(gas.target,null);
assert.equal(gas.u.volume.value,null);
gas.dispose();wall.dispose();
console.log('PASS 3D noise, wind, two flash sources, 24-event ring, 3 shadow casters, sort, budget, expiry and restore');
