// Numerical checks only. Measure actual firing with benchmark_play.py.
import assert from 'node:assert/strict';
import { G, THREE as T, mulberry32 } from '../src/core.js';
import { initPacing, frameTime, resetScale, stagePacing, DYN } from '../src/pacing.js';
import { configureLights, prepareSunCull, placeSun, renderSunScene } from '../src/sunlight.js';
import { cloudLattice } from '../src/atmosphere.js';
import { W, updateWorld } from '../src/world.js';

const random=mulberry32(11191);
const sun=new T.DirectionalLight(), camera=new T.PerspectiveCamera(72,16/9,.05,2500);
const world={sun,sunDir:new T.Vector3(.63,.36,-.84).normalize()};
sun.castShadow=true;
Object.assign(sun.shadow.camera,{left:-26,right:26,top:26,bottom:-26,near:1,far:160});
configureLights();
configureLights();
assert.equal(T.ShaderChunk.shadowmap_pars_fragment.match(/float sunVisibility\(/g).length,1);
assert.match(T.ShaderChunk.lights_fragment_begin,/pointLight.color != vec3/);
assert.match(T.ShaderChunk.lights_fragment_begin,/getShadow\( spotShadowMap/);
assert.match(T.ShaderChunk.lights_fragment_begin,/sunVisibility\( directionalLightShadow/);
const xAxis=new T.Vector3(), yAxis=new T.Vector3();
const mesh=new T.Mesh(new T.BoxGeometry(.12,.12,.12));
let kept=0,offscreen=0,culled=0;
const depth=T.ShaderLib.standard.uniforms.sunDepth.value[0];
// Simulate the same precompiled material drawn in the two different sets.
{
  const cut=new T.DirectionalLight(), copy=T.UniformsUtils.clone(T.ShaderLib.standard.uniforms);
  cut.castShadow=true;
  let drawing;
  const renderer={shadowMap:{enabled:true},render(){drawing=copy.sunDepth.value[0];}};
  renderSunScene(renderer,{},camera,cut);
  assert.notEqual(drawing,depth);
  assert.equal(drawing,cut.shadow.map.depthTexture);
  assert.equal(drawing.compareFunction,T.LessEqualCompare);
  assert.equal(copy.sunDepth.value[0],depth);
  renderer.render=()=>{throw new Error('interrupted pass');};
  assert.throws(()=>renderSunScene(renderer,{},camera,cut),/interrupted pass/);
  assert.equal(copy.sunDepth.value[0],depth);
  cut.shadow.dispose();
}
for(const size of [1024,2048,1024]){
  const grid=52/size;
  const previous=T.ShaderLib.standard.uniforms.sunDepth.value[0];
  sun.shadow.map?.dispose();
  sun.shadow.map=null;
  sun.shadow.mapSize.set(size,size);
  for(let i=0;i<120;i++){
    world.sunDir.set(random()-.5,.25+random(),random()-.5).normalize();
    camera.position.set(random()*60,random()*42,random()*600-290);
    camera.rotation.set(random()-.5,random()*6.28,random()*.05,'YXZ');
    camera.updateMatrixWorld(true);
    placeSun(world,camera);
    sun.updateMatrixWorld();sun.target.updateMatrixWorld();sun.shadow.updateMatrices(sun);
    prepareSunCull(world,camera);
    const current=T.ShaderLib.standard.uniforms.sunDepth.value[0];
    assert.equal(sun.shadow.map.depthTexture,current);
    assert.equal(current.image.width,size);assert.equal(current.image.height,size);
    assert.notEqual(current,previous);
    assert.equal(sun.shadow.map.width,size);
    xAxis.set(world.sunDir.z,0,-world.sunDir.x).normalize();
    yAxis.crossVectors(world.sunDir,xAxis);
    for(const axis of [xAxis,yAxis,world.sunDir]){
      const t=sun.target.position.dot(axis)/grid;
      assert.ok(Math.abs(t-Math.round(t))<1e-8);
    }
    const frustum=sun.shadow.getFrustum();
    const view=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    for(let j=0;j<110;j++){
      // A visible receiver with a caster between it and the light.
      const p=new T.Vector3(random()*1.96-.98,random()*1.96-.98,.985+random()*.011).unproject(camera);
      if(!frustum.containsPoint(p))continue;
      mesh.position.copy(p).addScaledVector(world.sunDir,random()*23);
      mesh.updateMatrixWorld();
      if(!frustum.containsPoint(mesh.position))continue;
      assert.ok(frustum.intersectsObject(mesh),'caster projects onto a visible receiver');
      kept++;
      if(!view.containsPoint(mesh.position))offscreen++;
      mesh.position.copy(camera.position).add(new T.Vector3(random()*48-24,random()*48-24,random()*48-24));
      mesh.updateMatrixWorld();
      if(frustum.containsPoint(mesh.position)&&!frustum.intersectsObject(mesh))culled++;
    }
  }
}
assert.ok(offscreen>1000 && culled>1000);
console.log('Shadow sweep and snap', {kept,offscreen,culled});

// Slide continuously through all exposed day/night light directions. A
// world point should move only by whole shadow texels when following the
// camera. Quantise the matrix to the same precision used by the GPU.
let crossings=0,maxSlip=0,maxSlip32=0,steps=0;
const refPoint=new T.Vector3(),nowPoint=new T.Vector3(),gpuPoint=new T.Vector3();
const lamp32=new T.Matrix4();
for(const dir of [[.63,.36,-.84],[.41,.51,-.79],[.48,.44,-.83],[.71,.39,-.57]]){
  world.sunDir.set(...dir).normalize();
  for(const size of [1024,2048]){
    sun.shadow.map.dispose();sun.shadow.map=null;
    sun.shadow.mapSize.set(size,size);
    for(const origin of [[0,1.7,17.81],[1.45,5.9,-3.05],[0,2,-87],[-6.32,37.9,-191.5],[8.8,2,-312]]){
      refPoint.set(...origin).add(new T.Vector3(1,-1,-7));
      let last=null;
      for(let i=0;i<=600;i++){
        const t=i/60;
        camera.position.set(origin[0]+1.7*Math.sin(t*.39),origin[1]+.055*Math.sin(t*9.5),origin[2]-t*1.22);
        camera.updateMatrixWorld(true);
        placeSun(world,camera);sun.updateMatrixWorld();sun.target.updateMatrixWorld();sun.shadow.updateMatrices(sun);
        const m=sun.shadow.matrix;
        lamp32.fromArray(new Float32Array(m.elements));
        nowPoint.copy(refPoint).applyMatrix4(m).multiplyScalar(size);
        gpuPoint.copy(refPoint).applyMatrix4(lamp32).multiplyScalar(size);
        if(last){
          for(const k of ['x','y']){
            const change=nowPoint[k]-last[k],n=Math.round(change);
            maxSlip=Math.max(maxSlip,Math.abs(change-n));
            maxSlip32=Math.max(maxSlip32,Math.abs((gpuPoint[k]-last[k+'f'])-n));
            crossings+=+(n!==0);
          }
        }
        last={x:nowPoint.x,y:nowPoint.y,xf:gpuPoint.x,yf:gpuPoint.y};
        steps++;
      }
    }
  }
}
assert.ok(crossings>1000 && maxSlip<1e-8 && maxSlip32<.002);
console.log('Continuous camera', {steps,crossings,maxSlip,maxSlip32});

// Match the original 16 nearest depth comparisons to four bilinear taps.
let maxError=0;
for(let i=0;i<5000;i++){
  const f=random(),g=random(), taps=Array.from({length:16},()=>Number(random()<.5));
  const lerp=(a,b,t)=>a+(b-a)*t;
  const linear=(x,y,u,v)=>lerp(lerp(taps[4*y+x],taps[4*y+x+1],u),lerp(taps[4*y+x+4],taps[4*y+x+5],u),v);
  const xw=[1-f,1,1,f],yw=[1-g,1,1,g];
  let ref=0;
  for(let j=0;j<16;j++)ref+=taps[j]*xw[j%4]*yw[j>>2];
  const u=1/(2-f),v=1/(2-g),w=f/(1+f),z=g/(1+g);
  const val=(2-g)*((2-f)*linear(0,0,u,v)+(1+f)*linear(2,0,w,v))
           +(1+g)*((2-f)*linear(0,2,u,z)+(1+f)*linear(2,2,w,z));
  maxError=Math.max(maxError,Math.abs(ref-val)/9);
}
assert.ok(maxError<1e-12);
const tex=cloudLattice(), samples=tex.image.data;
const mean=samples.reduce((s,b)=>s+b,0)/samples.length;
assert.ok(mean>120 && mean<132 && tex.minFilter===T.LinearFilter);
console.log('PCF max error, cloud mean',maxError,mean);

// Cross the falling-snow volume several times. A wrapped height must
// not rewind the sideways phase of the entire particle system.
G.camera=camera;
G.scene={fog:{}};
G.groundFn=()=>0;
W.root={};
W.crystals={};
W.snowOffset=new T.Vector3();
W.snowWind=new T.Vector3(0,-3.2,0);
const snow={uSway:{value:0},uOffset:{value:new T.Vector3()},uAlpha:{},uStorm:{value:0},uVelocity:{value:new T.Vector3()}};
W.snow={material:{uniforms:snow}};
W.sky={material:{uniforms:{uT:{value:0},uNight:{},uPolar:{},uFog:{}}}};
let wraps=0;
for(let i=0;i<3600;i++){
  const before=W.snowOffset.y,phase=snow.uSway.value;
  updateWorld(1/60);
  if(W.snowOffset.y>before)wraps++;
  assert.ok(Math.abs(Math.sin(phase)-Math.sin(snow.uSway.value))<.01121);
  assert.ok(Math.abs(Math.sin(snow.uSway.value)-Math.sin((i+1)*(-3.2*.21/60)))<1e-10);
}
assert.equal(wraps,5);
console.log('Snow wraps',wraps);

globalThis.window={};
globalThis.addEventListener=()=>{};
globalThis.document={createElement:()=>({}),body:{append(){}},hidden:false};
G.state='play';
const changes=[];
initPacing({adaptive:'1'},()=>changes.push(DYN.s));
const play=(count,ms)=>{for(let i=0;i<count;i++)frameTime((typeof ms==='function'?ms(i):ms)/1000);};
resetScale();
play(1200,i=>i%90===10 ? 121 : 1000/60);
play(1200,i=>[8,16,25,10][i%4]);
assert.deepEqual(changes,[],'stalls or frame variance alone must not resize');
play(70,32);
assert.equal(DYN.s,.6);
const atFloor=changes.length;
play(900,26);
assert.equal(changes.length,atFloor);
G.paused=true;play(1500,12);G.paused=false;
assert.equal(changes.length,atFloor);
stagePacing();
for(let i=0;i<270 && changes.length===atFloor;i++)frameTime(.01667);
assert.equal(DYN.s,.64);
play(55,20);
assert.equal(DYN.s,.6);
play(1100,16.67);
assert.equal(DYN.s,.6,'held after failed recovery');
stagePacing();play(3200,12);
assert.equal(DYN.s,1);
console.log('Simulated scale changes',changes);
