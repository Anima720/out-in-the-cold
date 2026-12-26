// Sweep the actual first person rig as well as the simulation clock.
// Cases where key-up precedes the pull used to leave both wrists in the swing.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';

const bundle=await build({stdin:{resolveDir:fileURLToPath(new URL('../',import.meta.url)),contents:`
  export {THREE} from './src/core.js';
  export * from './src/throw-clock.js';
  export * from './src/throw-motion.js';
`},bundle:true,write:false,platform:'node',format:'esm',logLevel:'warning'});
const {THREE,beginCast,stepCast,clearCast,buildThrowArm,moveThrowArm,READY,SNATCH,RETURN}
  =await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const cam=new THREE.PerspectiveCamera(50,16/9,.01,12);
const mat=()=>new THREE.MeshStandardMaterial({vertexColors:true});
const cloth=mat();
const rig=buildThrowArm({anodized:mat(),chrome:mat(),gloveV:mat(),default:mat(),sleeve:cloth});
cam.add(rig.pivot);
// Inspect the last ring of each cloth tube, even on an ultrawide
// display. Seeing its far end makes the forearm look detached.
const edgePoint=new THREE.Vector3();
const sleeves=[rig.left,rig.right].map(node=>node.children.find(n=>n.name.startsWith('sleeve.'))
  .children.find(m=>m.material===cloth));
let edgeHits=[0,0];
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} differs from ${b}`);
const makeBack=()=>({held:true,rest:false,owner:'player',fuse:1.31,g:new THREE.Group(),vel:new THREE.Vector3()});
const state={throwArm:rig};
const epoch=3;
let count=0,frames=0,swings=0;
function check(hz,duration,back=false,hidden=false){
  const dt=1/hz,live=back?makeBack():null;
  beginCast(state,epoch,live);
  let launched=0,sound=0,pull=0,prev=0,lastCharge=0;
  const held=Math.round(duration*hz);
  for(let i=0;i<held+2*hz;i++){
    const s=stepCast(state,dt,i<held,epoch);
    if(!s)break;
    const t=state.throwT;
    frames++;
    moveThrowArm(rig,s,t,cam,hidden);
    cam.updateMatrixWorld(true);
    const tags=[];
    cam.traverseVisible(node=>{
      const tag=node.geometry?.userData.gripTag;
      if(tag)tags.push(tag);
      assert.ok(node.matrixWorld.elements.every(Number.isFinite));
    });
    if(hidden)assert.equal(tags.length,0);
    if(rig.pivot.visible){
      for(let side=0;side<(rig.right.visible?2:1);side++){
        const m=sleeves[side],pos=m.geometry.attributes.position;
        for(let j=pos.count-31;j<pos.count;j++){
          const p=edgePoint.fromBufferAttribute(pos,j).applyMatrix4(m.matrixWorld);
          if(p.z>=-cam.near)continue;
          p.project(cam);
          if(Math.abs(p.x)<2&&Math.abs(p.y)<1){edgeHits[side]++;break;}
        }
      }
      const one=back||t>=READY;
      assert.deepEqual(tags,one?['nade']:['nade','loopPull']);
      assert.equal(rig.ring.visible,!one);
      assert.equal(rig.nade.visible,t<s.toss);
      if(one)swings++;
      if(!one&&t>=.229&&t<=.26){
        // The index fingertip stays inside the pull ring.
        const tip=rig.right.localToWorld(rig.tip.clone());
        close(tip.distanceTo(rig.ring.getWorldPosition(new THREE.Vector3())),0);
      }
    }
    if(!back&&i<held){
      assert.ok(s.heat>=lastCharge&&s.heat<=1);
      lastCharge=s.heat;
      assert.ok(!s.release&&!state.thrown&&s.toss===Infinity);
    }else assert.equal(state.throwCharge,null);
    if(s.pull)pull++;
    if(s.whoosh)sound++;
    if(s.release){
      launched++;
      assert.ok(!hidden&&!rig.right.visible&&!rig.nade.visible&&rig.pivot.visible);
      assert.ok(prev<s.toss && t>=s.toss);
      if(back)close(s.toss,SNATCH);
      else close(s.toss,Math.max(held*dt,READY)+.157-.023*lastCharge);
      close(rig.launch.distanceTo(new THREE.Vector3(-.077,.027,-.55)),0);
      close(rig.rotation.length(),1);
      state.thrown=true;
      if(live){live.held=false;state.tb=null;}
    }
    prev=t;
    if(hidden&&i===held-1){clearCast(state);break;}
  }
  assert.equal(launched,hidden?0:1);
  assert.equal(sound,launched);
  assert.equal(pull,back?0:1);
  assert.ok(!state.cast&&!rig.pivot.visible&&state.throwT<0&&state.throwCharge===null);
  count++;
}
for(const hz of [10,15,20,24,30,48,50,60,72,90,120,144,165,240]){
  for(const d of [0,.088,.216,.366,.386,.4,.67,1,1.1,3.87])check(hz,d);
  check(hz,0,true);
  check(hz,1.07,false,true);
}
// A pending tap is just as cancellable as a hold, until the release frame.
for(const held of [true,false]){
  beginCast(state,epoch);
  for(let i=0;i<31;i++)assert.ok(!stepCast(state,1/60,held,epoch).release);
  assert.equal(stepCast(state,1/60,false,epoch+1),null);
  assert.ok(!state.cast&&state.throwT<0);
}
const grenade=makeBack();
beginCast(state,epoch,grenade);
assert.ok(stepCast(state,.02,true,epoch+1));
clearCast(state);
assert.ok(!grenade.held&&grenade.g.visible&&grenade.owner==='enemy');
assert.equal(grenade.fuse,1.31);
assert.ok(RETURN>.206);
assert.deepEqual(edgeHits,[0,0],'Exposed sleeve end');
console.log('PASS',count,'casts,',frames,'steps,',swings,'single-wrist frames, 10–240 Hz, cancelled tap, live drop');
