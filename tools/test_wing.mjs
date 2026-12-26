import assert from 'node:assert/strict';
import { G, THREE as T, mulberry32 } from '../src/core.js';
import { A } from '../src/audio.js';
import { startWingIntro } from '../src/wing-intro.js';
import { createAirWing } from '../src/wing.js';

const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const close=(a,b,delta=1e-5)=>assert.ok(Math.abs(a-b)<delta,a+' != '+b);
const finite=(a,label)=>assert.ok(a.every(Number.isFinite),label);
const snapshot={...G};
const setup=()=>{
  const camera=new T.PerspectiveCamera(71,16/9,.05,1900);
  camera.position.set(0,1.76,-3.3);camera.updateMatrixWorld();
  const scene=new T.Scene(),sentinel=new T.Group();
  scene.add(sentinel);
  return {camera,scene,sentinel};
};

function expectReleased(scene){
  const items=new Map();
  const watch=x=>{
    if(!x||items.has(x))return;
    items.set(x,0);
    x.addEventListener('dispose',()=>items.set(x,items.get(x)+1));
  };
  scene.traverse(o=>{
    if(o.geometry&&!o.isSprite){
      for(const a of Object.values(o.geometry.attributes))finite(a.array,o.name+' invalid attribute');
      watch(o.geometry);
    }
    if(o.isInstancedMesh)watch(o);
    if(o.material){
      watch(o.material);watch(o.material.map);
      for(const {value} of Object.values(o.material.uniforms||{}))if(value?.isTexture)watch(value);
    }
  });
  assert.ok(items.size>40);
  return ()=>{
    for(const [item,count] of items)assert.equal(count,1,'dispose count for '+item.type);
  };
}

function movie(){
  let width=1366,height=768,clears=0,draws=0;
  const renderer={
    getSize(out){return out.set(width,height);},
    clear(){clears++;},
    render(scene,camera){
      draws++;
      assert.ok(scene.isScene&&camera.isPerspectiveCamera);
      scene.updateMatrixWorld();
      scene.traverseVisible(o=>finite(o.matrixWorld.elements,o.name));
    }
  };
  const film=startWingIntro({renderer}),released=expectReleased(film.scene);
  const aircraft=film.scene.getObjectByName('27 • deck strike aircraft');
  const second=film.scene.getObjectByName('28 • wingman');
  const gear=aircraft.getObjectByName('tow link');
  assert.ok(film.scene!==G.scene&&film.camera!==G.camera);
  assert.equal(film.duration,12.8);
  const at=t=>film.update(t-film.time);
  const project=o=>o.getWorldPosition(vec()).project(film.camera);
  function framed(o,margin=1){
    const p=project(o);
    assert.ok(Math.max(Math.abs(p.x),Math.abs(p.y))<margin,o.name+' outside frame at '+film.time);
    assert.ok(p.z<1&&p.z>0);
  }
  assert.equal(at(1.4),false);framed(aircraft);
  at(3.45);framed(aircraft);framed(film.scene.getObjectByName('launch director'));
  const initial=aircraft.position.clone();
  film.pause();film.update(3,false);close(film.time,3.45);
  assert.ok(initial.equals(aircraft.position));assert.equal(draws,2);
  film.pause(false);at(4.92);
  assert.ok(gear.visible&&initial.equals(aircraft.position));
  width=812;height=812;at(5.731);
  close(film.camera.aspect,1);framed(aircraft);
  assert.ok(aircraft.position.z<-5&&aircraft.position.z>-7);
  width=1920;height=1080;
  for(const t of [6.63,6.65,7.52,7.66,7.78,8.6,8.61,9.7,10.8,11.7,12.51]){
    at(t);framed(aircraft,.68);
    if(t>=10.8)framed(second);
  }
  assert.ok(!gear.visible&&second.visible&&aircraft.position.y>38);
  assert.equal(at(12.8),true);
  assert.equal(clears,draws);
  film.stop();film.stop();assert.equal(film.update(1),true);
  assert.equal(film.scene.children.length,0);released();
  for(const t of [0,3.96,5.322,10.498]){
    const skip=startWingIntro({renderer}),check=expectReleased(skip.scene);
    skip.update(t,false);skip.stop();skip.pause(false);skip.stop();
    assert.equal(skip.scene.children.length,0);check();
  }
}

function pass(timing){
  const {scene,camera,sentinel}=setup();
  const before=camera.matrixWorld.clone(),groundY=(x,z)=>.031*x+.018*z;
  let now=0;
  const hits=[],mark=vec(8,429,-32),copy=mark.clone();
  const wing=createAirWing({scene,camera,groundY,random:mulberry32(49),
    strike:(p,r,d)=>hits.push({p,r,d,t:now})});
  const check=expectReleased(scene);
  assert.equal(wing.callStrike(vec(NaN)),false);
  assert.equal(wing.callStrike(mark),true);
  assert.ok(mark.equals(copy));mark.set(87,-5,10);
  assert.equal(wing.callStrike(mark),false);
  assert.ok(wing.jetActive&&!wing.heloActive);
  wing.pause();wing.update(9);wing.update(Infinity);
  assert.equal(wing.callHelo(),false);assert.equal(hits.length,0);
  wing.pause(false);
  let i=0;
  while(now<8.8){
    const dt=timing[i++%timing.length];now+=dt;wing.update(dt);
    if(now>3.02&&now<3.43){
      const stores=scene.getObjectByName('27 • deck strike aircraft').children.filter(o=>o.name==='live store');
      assert.equal(stores.filter(o=>o.visible).length,0);
      assert.equal(scene.getObjectByName('strike flight').children.filter(o=>o.name==='released store'&&o.visible).length,5);
    }
  }
  assert.equal(hits.length,5);
  for(const [i,{p,r,d,t}] of hits.entries()){
    close(t,3.53+i*.223,Math.max(...timing)+1e-5);
    close(p.y,groundY(p.x,p.z)+.136);
    assert.equal(r,7.5);assert.equal(d,500);
  }
  close(hits[2].p.x,copy.x);close(hits[2].p.z,copy.z);
  assert.ok(!wing.jetActive&&wing.callStrike(mark));
  wing.update(2.672);wing.dispose();wing.dispose();wing.update(35);
  assert.equal(hits.length,5);assert.ok(!wing.callStrike(copy)&&!wing.callHelo());
  assert.deepEqual(scene.children,[sentinel]);
  assert.ok(before.equals(camera.matrixWorld));check();
  return hits.map(x=>x.p.toArray());
}

function orbit(){
  const {scene,camera,sentinel}=setup();
  const a={h:{alive:true,hidden:true,pos:vec(7,0,-30)}};
  const b={h:{alive:true,removed:true,pos:vec(-18,0,-40)}};
  const hits=[],wing=createAirWing({scene,camera,getTargets:()=>[a,b],random:mulberry32(199),
    strike:(p,r,d)=>hits.push({p,r,d})});
  const check=expectReleased(scene);
  assert.ok(!wing.callHelo(-5)&&!wing.callHelo(NaN));
  assert.ok(wing.callHelo()&&!wing.callHelo());
  assert.ok(wing.callStrike(vec(3,0,-57)));
  wing.update(5.1);
  assert.equal(hits.length,5);assert.ok(hits.every(x=>x.d===500));
  const root=scene.getObjectByName('27 • naval gunship'),start=root.position.clone();
  const rotor=root.getObjectByName('main rotor'),first=rotor.rotation.y;
  assert.ok(root.visible&&!root.getObjectByName('gunship searchlight').visible);
  a.h.hidden=false;
  wing.pause(true);wing.update(5);
  assert.ok(start.equals(root.position)&&first===rotor.rotation.y);
  wing.pause(false);
  // Exercise the ground target occlusion check with an overhead slab.
  G.boxes.push({min:vec(-400,5,-400),max:vec(400,6,400),enabled:true});
  try{wing.update(2.51);}finally{G.boxes.pop();}
  assert.equal(hits.length,5);
  wing.update(2.27);assert.equal(hits.length,9);
  assert.ok(root.position.distanceTo(start)>9&&rotor.rotation.y!==first);
  assert.ok(root.getObjectByName('gunship searchlight').visible);
  for(const h of hits.slice(5)){
    assert.equal(h.d,70);assert.equal(h.r,2.4);
    assert.ok(h.p.distanceTo(a.h.pos)<1.1);
  }
  a.h.alive=false;b.h.removed=false;
  wing.update(3.12);assert.ok(hits.length>9);
  for(const h of hits.slice(9))assert.ok(h.p.distanceTo(b.h.pos)<1.1);
  wing.update(27);
  assert.equal(wing.heloActive,false);assert.equal(root.visible,false);
  const n=hits.length;wing.update(4);assert.equal(hits.length,n);
  assert.ok(wing.callHelo(7));wing.update(7);assert.ok(!wing.heloActive);
  wing.dispose();assert.deepEqual(scene.children,[sentinel]);check();
}

// Mock only Web Audio nodes used by the real game sound mixer. Verify that
// skipping and re-entering never stops another scene's loops or leaves our own.
function audio(){
  const saved={...A},other={name:'campaign'},sources=[];
  const parameter=()=>({value:0,setTargetAtTime(v){assert.ok(Number.isFinite(v));this.value=v;}});
  const node=()=>({connect(){},disconnect(){}});
  const gain=()=>({...node(),gain:parameter()});
  const ctx={
    currentTime:0,createGain:gain,
    createStereoPanner:()=>({...node(),pan:parameter()}),
    createPanner:()=>({...node(),setPosition(){}}),
    createBiquadFilter:()=>({...node(),frequency:parameter(),Q:parameter()}),
    createBuffer:(channels,n,rate)=>({duration:n/rate,getChannelData(){return new Float32Array(n);}}),
    createBufferSource(){
      const src={...node(),playbackRate:parameter(),start(){this.running=true;},
        addEventListener(event,fn){this.ended=fn;},
        stop(){this.running=false;this.onended?.();this.ended?.();}
      };
      sources.push(src);return src;
    }
  };
  Object.assign(A,{ctx,on:true,loops:new Set([other]),sfx:gain(),b:{}});
  for(const s of ['wind','heli','explosion','rocket','clang','clack','clink','dshk_far','imp_hard'])A.b[s]={duration:1};
  try{
    const f=startWingIntro({renderer:{getSize:s=>s.set(1366,768)}});
    f.update(7.74,false);assert.equal(A.loops.size,3);f.stop();
    assert.deepEqual([...A.loops],[other]);assert.equal(A.voices,0);
    const {scene,camera}=setup();
    const wing=createAirWing({scene,camera,strike:()=>{},
      getTargets:()=>[{h:{pos:vec(0,0,-26),alive:true}}]});
    wing.callHelo();wing.callStrike(vec(0,0,-42));wing.update(4.57);
    assert.equal(A.loops.size,3);wing.pause();wing.dispose();wing.dispose();
    assert.deepEqual([...A.loops],[other]);assert.equal(A.voices,0);
    assert.ok(sources.length>=15&&sources.every(s=>!s.running));
  }finally{Object.assign(A,saved);}
}

movie();
const at30=pass([1/30]),at90=pass([1/90]),variable=pass([.019,.053,.117,.017,.042]);
assert.deepEqual(at30,at90);assert.deepEqual(at90,variable);
orbit();audio();
assert.deepEqual(G,snapshot);
console.log('wing: intro, framing, skips, strikes, occlusion, retargeting, audio, pause and disposal passed');
