// Run with node tools/test_ice_instruments.mjs.
import '../src/combat.js';
import assert from 'node:assert/strict';
import { G, THREE as T, V3 } from '../src/core.js';
import { COURSE,TRACK,winterRide,steerRide,crossHazard } from '../src/ice-course.js';
import { laneOrder,drumCue } from '../src/ice-instruments.js';
import { stageIceRoad } from '../src/ice-obstacles.js';

const ctx=new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)})},
  {get:(o,key)=>o[key]??(()=>({addColorStop(){}}))});
globalThis.document={createElement:()=>({getContext:()=>ctx})};
const root=new T.Group(),stages=stageIceRoad(root,0);
for(const h of COURSE){
  const event=stages.at(h);
  for(const lane of [-1,0,1]){
    const ride=winterRide(false);
    ride.x=lane*TRACK;ride.lane=lane;
    const {key,hold,state}=laneOrder(h,lane);
    if(h.type==='barricade'){
      assert.equal(key,'左键');assert.equal(state,'block');
      assert.equal(laneOrder(h,lane,true).key,'');
      assert.equal(crossHazard(ride,h,true),'cleared');continue;
    }
    const input=key==='A'?-1:key==='D'?1:0;
    const tap=hold?.65:.1;
    for(let j=0;j<110;j++)steerRide(ride,j/60<tap?input:0,1/60);
    const result=crossHazard(ride,h,false);
    assert.equal(result,h.type==='supply'?'repair':'pass',h.name+' from '+lane);
    if(event.box){
      const {min,max}=event.box;
      assert.ok(ride.x+1.36<min.x||ride.x-1.36>max.x,'Drum intrudes in '+h.name);
    }
  }
}
stages.dispose();
assert.equal(root.children.length,0);
const bridge=COURSE.find(h=>h.at===865),east=COURSE.find(h=>h.at===2074);
assert.equal(laneOrder(bridge,0,false,-1,true).action,'松开 A 键');
assert.equal(laneOrder(bridge,0,false,0,true).state,'turn');
assert.equal(laneOrder(east,0,false,1,true).hold,true);
console.log('PASS all 36 starting lane orders, repair pickups and barrel clearances');

const out=V3(),target=V3(0,1.18,-60);
for(const aspect of [16/9,.55,2.35,1]){
  const cam=new T.PerspectiveCamera(66,aspect,.1,200);
  cam.position.set(0,4.8,2);
  cam.lookAt(target);cam.updateMatrixWorld();
  assert.ok(drumCue(out,cam,target,61,true));
  assert.ok(out.y<.43&&out.y>.29);
  assert.ok(!drumCue(out,cam,target,161,true));
  assert.ok(!drumCue(out,cam,target,6,true));
  assert.ok(!drumCue(out,cam,target,12,false));
  assert.ok(!drumCue(out,cam,V3(0,4,18),61,true));
  for(let i=-45;i<=45;i++){
    cam.rotation.set(Math.sin(i)*.22,i*.084,.03,'YXZ');
    cam.updateMatrixWorld();
    if(drumCue(out,cam,target,61,true)){
      assert.ok(out.x>.19&&out.x<.81&&out.y>.16&&out.y<.72);
      assert.ok(Math.abs(out.x-.5)*aspect>.09||out.y<.43);
    }
  }
}
console.log('PASS aiming ring, reverse view, edge clipping and short-range suppression');
