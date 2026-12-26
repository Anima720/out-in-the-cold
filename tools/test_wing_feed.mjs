import assert from 'node:assert/strict';
import { G, THREE as T, mulberry32 } from '../src/core.js';
import { input } from '../src/input.js';
import { createAirWing } from '../src/wing.js';

const v=(...a)=>new T.Vector3(...a);
const initial={...G},keys={rmb:input.rmb,waiting:input.waiting};
const restore=()=>{for(const k of Object.keys(G))if(!(k in initial))delete G[k];Object.assign(G,initial);Object.assign(input,keys);};

function flight(quality,seed,show){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(74,1.8,.05,2300),calls=[];
  camera.position.set(3.1,1.65,-3);camera.rotateY(.71);camera.updateMatrixWorld();
  const initialPose=camera.matrixWorld.clone(),target=seed===1?v(-17,0,-37):v(31,0,1.74);
  const wing=createAirWing({scene,camera,groundY:()=>0,random:mulberry32(seed),
    strike:(p,r,damage)=>calls.push([...p.toArray(),r,damage])});
  const aircraft=scene.getObjectByName('27 • deck strike aircraft');
  const bombs=scene.getObjectByName('strike flight').children.filter(o=>o.name==='released store');
  const view={width:1366,height:768,draws:0,captures:0,previous:{tag:'original framebuffer'}};
  const resources=new Map();
  function track(o){
    if(!resources.has(o)){
      resources.set(o,0);
      o.addEventListener('dispose',()=>resources.set(o,resources.get(o)+1));
    }
  }
  const scissor=new T.Vector4(7,8,160,175);
  const frame={face:2,mip:1,rt:view.previous,test:seed===1,box:scissor.clone()};
  const renderer={
    autoClear:seed===1,toneMapping:3,toneMappingExposure:2,
    shadowMap:{autoUpdate:true,needsUpdate:seed===1},
    getScissorTest:()=>frame.test,setScissorTest:b=>{frame.test=b;},
    getScissor:b=>b.copy(frame.box),
    setScissor(...a){if(a.length===1)frame.box.copy(a[0]);else frame.box.set(...a);},
    getSize:q=>q.set(view.width,view.height),
    getRenderTarget:()=>frame.rt,getActiveCubeFace:()=>frame.face,getActiveMipmapLevel:()=>frame.mip,
    setRenderTarget(rt,face,mip){Object.assign(frame,{rt,face,mip});},
    clear(){assert.notEqual(frame.rt,view.previous);},
    render(world,observer){
      assert.ok(!this.autoClear);
      if(world.name==='wing • preflight'){
        assert.ok(observer.isPerspectiveCamera);
        assert.equal(frame.rt.width,{high:512,medium:416,low:288}[quality]);
        assert.ok(frame.rt.scissorTest&&frame.rt.scissor.equals(new T.Vector4(0,0,1,1)));
        assert.ok(!this.shadowMap.autoUpdate&&!this.shadowMap.needsUpdate);
        const spray=world.getObjectByName('drifting spray');
        assert.ok(spray.visible&&spray.count===1&&spray.instanceColor!==null);
        assert.ok(world.getObjectByName('strike flight').visible&&world.getObjectByName('gunship tracer').visible);
        if(view.fail)throw Error('preflight interrupted');
        view.warmed=frame.rt;track(frame.rt);
      }else if(world===scene){
        assert.ok(observer.isPerspectiveCamera&&observer!==camera);
        assert.equal(view.warmed,frame.rt);assert.equal(frame.rt.scissorTest,false);
        assert.ok(!this.shadowMap.autoUpdate&&!this.shadowMap.needsUpdate&&!world.matrixWorldAutoUpdate);
        assert.equal(frame.rt.width,{high:512,medium:416,low:288}[quality]);track(frame.rt);
        view.captures++;
        if(view.fail)throw Error('context interrupted');
        const subject=elapsed<2.594?aircraft.position:elapsed<3.354?bombs[2].position:target;
        const projected=subject.clone().project(observer);
        assert.ok(Math.abs(projected.x)<.72&&Math.abs(projected.y)<.76&&projected.z<1,
          'subject out of frame at '+elapsed);
      }else{
        assert.ok(observer.isOrthographicCamera);
        if(!frame.rt){
          assert.ok(frame.test&&frame.box.equals(new T.Vector4(0,0,1,1)));
          assert.equal(world.children[0].material.uniforms.opacity.value,0);
          view.submissions=(view.submissions||0)+1;return;
        }
        assert.equal(frame.rt,view.previous);assert.equal(frame.face,2);assert.equal(frame.mip,1);
        const panel=world.children[0],u=panel.material.uniforms;
        track(panel.geometry);track(panel.material);track(u.mask.value);track(u.grains.value);
        assert.ok(panel.material.transparent&&!panel.material.depthWrite&&!panel.material.depthTest);
        assert.ok(u.tile.value.x+u.tile.value.z<-.25&&u.tile.value.y+u.tile.value.w<-.23);
        assert.ok(u.opacity.value>=0&&u.opacity.value<=1);
        view.draws++;
      }
    }
  };
  let elapsed=0;
  const verify=()=>{
    assert.equal(renderer.autoClear,seed===1);
    assert.equal(renderer.toneMapping,3);assert.equal(renderer.toneMappingExposure,2);
    assert.equal(renderer.shadowMap.autoUpdate,true);assert.equal(renderer.shadowMap.needsUpdate,seed===1);
    assert.ok(scissor.equals(frame.box));assert.equal(frame.test,seed===1);
    assert.equal(scene.matrixWorldAutoUpdate,true);assert.ok(camera.matrixWorld.equals(initialPose));
    assert.equal(frame.rt,view.previous);assert.equal(frame.face,2);assert.equal(frame.mip,1);
  };
  const sample=t=>{
    wing.update(t-elapsed);elapsed=t;scene.updateMatrixWorld(true);
    if(show)wing.renderPass(renderer);verify();
  };
  Object.assign(G,{state:'play',survival:{phase:'battle'},paused:false,sortie:null,renderQuality:quality});
  input.rmb=false;input.waiting=false;
  if(show){
    const flags=()=>{const result=[];scene.traverse(o=>result.push([o.id,o.parent?.id,o.visible,o.frustumCulled,o.count]));return result;};
    const initial=flags();view.fail=true;
    const hidden=[];
    wing.traverse(o=>hidden.push(o));
    assert.ok(hidden.includes(aircraft)&&hidden.includes(bombs[0])&&hidden.some(o=>o.name==='gunship tracer'));
    assert.ok(!hidden.includes(scene)&&!wing.jetActive&&!wing.heloActive);
    assert.throws(()=>wing.warm(renderer),/preflight interrupted/);verify();
    assert.deepEqual(flags(),initial);view.fail=false;
    wing.warm(renderer);wing.warm(renderer);verify();
    assert.deepEqual(flags(),initial);
    assert.ok(!wing.jetActive&&!wing.heloActive&&!wing.helo&&!calls.length);
    assert.equal(view.submissions,1);
  }
  assert.equal(wing.callStrike(v(NaN,0,0)),false);wing.renderPass(renderer);assert.equal(view.draws,0);
  assert.ok(wing.callStrike(target));assert.ok(!wing.callStrike(target));
  if(show){
    view.width=398;sample(.1);assert.equal(view.draws,0);view.width=1366;
    view.height=398;sample(.2);assert.equal(view.draws,0);view.height=768;
    wing.pause();wing.renderPass(renderer);wing.pause(false);assert.equal(view.draws,0);
    G.paused=true;sample(.3);G.paused=false;
    G.survival.phase='dead';sample(.4);G.survival.phase='battle';
    G.survival.building=true;sample(.45);G.survival.building=false;
    G.sortie={mode:9};sample(.51);G.sortie=null;
    input.rmb=true;sample(.6);input.rmb=false;sample(.69);
    assert.equal(view.draws,0);sample(.859);assert.equal(view.draws,1);
    sample(.86);assert.equal(view.draws,2);assert.equal(view.captures,1);
  }else sample(.86);
  for(let i=87;i<=585;i++){
    const t=i*.01;
    if(show&&i===372){
      view.fail=true;
      // The alternate lens has already rotated impact sprites by this point.
      assert.throws(()=>sample(t+.079),/context interrupted/);
      verify();view.fail=false;i+=8;continue;
    }
    sample(t);
  }
  assert.equal(calls.length,5);
  assert.ok(calls.every(c=>c[3]===7.5&&c[4]===500));
  const count=view.draws;
  if(show){
    assert.ok(count>470);
    assert.ok(view.captures<=5*{low:14,medium:21,high:27}[quality]+6);
  }
  sample(6.01);sample(8.62);
  assert.equal(view.draws,count);assert.ok(!wing.jetActive);
  assert.ok(wing.callStrike(target));elapsed=0;sample(.52);
  wing.dispose();wing.dispose();wing.renderPass(renderer);wing.warm(renderer);
  wing.traverse(()=>assert.fail('disposed wing traversal'));
  if(show)assert.equal(view.submissions,1);
  assert.ok(scene.children.length===0);verify();
  for(const count of resources.values())assert.equal(count,1);
  return calls;
}

try{
  for(const q of ['high','medium','low'])for(const seed of [1,2]){
    assert.deepEqual(flight(q,seed,true),flight(q,seed,false));
  }
}finally{restore();}
console.log('wing feed: framing, cadence, aiming, masks, impacts, renderer recovery, reuse and disposal passed');
