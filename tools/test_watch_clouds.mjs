import assert from 'node:assert/strict';
import { G } from '../src/core.js';
import { A } from '../src/audio.js';
import { crossingClouds } from '../src/watch-clouds.js';

const untouched={...G},saved={...A},external={name:'campaign'},nodes=[];
function param(value=0){
  return {value,setTargetAtTime(v,time,tau){
    assert.ok(Number.isFinite(v)&&time>=0&&tau>0);
    this.value=v;
  }};
}
const node=()=>({connect(){},disconnect(){}});
const gain=()=>({...node(),gain:param()});
const ctx={
  currentTime:0,createGain:gain,createStereoPanner:()=>({...node(),pan:param()}),
  createBiquadFilter:()=>({...node(),frequency:param(),Q:param()}),
  createBuffer:(channels,n,rate)=>{
    const arrays=Array.from({length:channels},()=>new Float32Array(n));
    return {getChannelData:i=>arrays[i],duration:n/rate};
  },
  createBufferSource(){
    const src={...node(),playbackRate:param(1),start(){assert.ok(!this.active);this.active=true;},
      stop(){assert.ok(this.active);this.active=false;}};
    nodes.push(src);return src;
  }
};
Object.assign(A,{on:true,ctx,loops:new Set([external]),sfx:gain()});
function check(mode,quality,returning){
  const cloud=crossingClouds(mode,quality);
  let count=0,scene,uniforms;
  const renderer={
    autoClear:mode===9,toneMapping:51,toneMappingExposure:1.5,
    getSize:v=>v.set(returning?490:1600,900),
    render(s,c){
      assert.equal(this.autoClear,false);
      assert.ok(c.isOrthographicCamera);
      assert.ok(s!==G.scene&&c!==G.camera);
      if(scene)assert.equal(scene,s);
      scene=s;count++;
      assert.equal(s.children.length,2);
      const [volume,ice]=s.children;
      assert.ok(volume.geometry.attributes.position.count===3);
      uniforms=volume.material.uniforms;
      // Both particle families use [left normal, forward] as their basis,
      // a negative determinant; their winding must survive backface culling.
      const attr=ice.geometry.attributes.position,[i,j,k]=ice.geometry.index.array;
      const signed=(attr.getX(j)-attr.getX(i))*(attr.getY(k)-attr.getY(i))
        -(attr.getY(j)-attr.getY(i))*(attr.getX(k)-attr.getX(i));
      assert.ok(signed<0);
      const near=uniforms.squall.value.x>.001?{high:243,medium:169,low:94}[quality]:0;
      assert.equal(ice.geometry.instanceCount,{high:236,medium:149,low:76}[quality]+near);
      assert.equal(uniforms.slices.value,{high:11,medium:7,low:4}[quality]);
      assert.ok(uniforms.field.value.isData3DTexture);
      assert.ok(uniforms.eye.value.toArray().every(Number.isFinite));
      assert.ok(uniforms.centre.value.toArray().every(Number.isFinite));
      assert.equal(uniforms.aspect.value,(returning?490:1600)/900);
      for(const o of s.children){
        assert.ok(o.material.transparent&&!o.material.depthTest&&!o.material.depthWrite);
        assert.ok(!o.frustumCulled&&!o.material.toneMapped);
      }
    }
  };
  const sample=u=>{
    cloud.update(u,returning,1/60);
    cloud.render(renderer);
    assert.equal(renderer.autoClear,mode===9);
    assert.equal(renderer.toneMapping,51);
    assert.equal(renderer.toneMappingExposure,1.5);
  };
  sample(-1);sample(0);assert.equal(count,0);
  sample(.11);
  assert.equal(uniforms.squall.value.x>.96,!returning);
  assert.equal(A.loops.size,2);assert.equal(uniforms.shutter.value,0);
  assert.ok(uniforms.feather.value>0&&uniforms.feather.value<1);
  const source=nodes.at(-1);
  assert.ok(source.active);
  assert.notDeepEqual(source.buffer.getChannelData(0),source.buffer.getChannelData(1));
  const released=new Map();
  for(const resource of [uniforms.field.value,...scene.children.flatMap(o=>[o.geometry,o.material])]){
    released.set(resource,0);
    resource.addEventListener('dispose',()=>released.set(resource,released.get(resource)+1));
  }
  let previous=0;
  for(let i=0;i<15;i++){
    const u=.16+i*.02;sample(u);
    assert.ok(uniforms.shutter.value>=previous);
    previous=uniforms.shutter.value;
  }
  for(const u of [.45,.48,.499999,.5,.500001,.523,.55]){
    sample(u);assert.equal(uniforms.shutter.value,1);
    assert.equal(uniforms.squall.value.x,0);
    assert.equal(uniforms.feather.value,1);
  }
  const before=uniforms.eye.value.clone(),travel=uniforms.travel.value;
  cloud.pause();sample(.97);sample(NaN);
  assert.ok(uniforms.eye.value.equals(before));
  assert.equal(uniforms.travel.value,travel);
  cloud.pause(false);sample(.742);
  assert.ok(uniforms.shutter.value<.1);
  sample(.885);assert.equal(uniforms.squall.value.x>.96,returning);
  sample(returning ? .885 : .115);assert.ok(uniforms.squall.value.x>.99999);
  assert.ok(Math.abs(uniforms.squall.value.y)<1e-6);
  sample(returning ? .68 : .32);assert.ok(uniforms.squall.value.z<.79);
  const interrupted={...renderer,render(){throw Error('renderer lost');}};
  assert.throws(()=>cloud.render(interrupted),/renderer lost/);
  assert.equal(interrupted.autoClear,renderer.autoClear);
  if(mode!==10){
    const n=count;sample(1);sample(2);assert.equal(count,n);
    assert.ok(!source.active);
  }
  const n=count;
  cloud.dispose();cloud.dispose();sample(.5);
  assert.equal(count,n);assert.equal(scene.children.length,0);
  assert.deepEqual([...A.loops],[external]);assert.ok(!source.active);
  for(const n of released.values())assert.equal(n,1);
}
try{
  for(const mode of [8,9,10])for(const quality of ['high','medium','low']){
    for(const returning of [false,true])check(mode,quality,returning);
  }
  assert.ok(nodes.every(s=>!s.active));
  A.on=false;
  const quiet=crossingClouds(9);
  quiet.update(.5,false,0);quiet.dispose();
  assert.deepEqual([...A.loops],[external]);
  assert.deepEqual(G,untouched);
}finally{Object.assign(A,saved);}
console.log('clouds: three modes, all quality levels, both directions, overlap, pause, skip and disposal passed');
