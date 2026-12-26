import assert from 'node:assert/strict';
import { G } from '../src/core.js';
import { initPacing, resetScale, stagePacing, frameTime, DYN } from '../src/pacing.js';

globalThis.window={};
globalThis.addEventListener=()=>{};
globalThis.document={createElement:()=>({}),body:{append(){}},hidden:false};
G.state='play';
let changes=0;
initPacing({adaptive:'1'},()=>changes++);
function feed(n,ms){for(let i=0;i<n;i++)frameTime(ms/1000);}
for(const hz of [59,59.94,60,72,120]){
  resetScale();
  for(let i=0;i<3600;i++)frameTime(i%51===40?.130:1/hz);
}
resetScale();
for(let i=0;i<30;i++){
  feed(64,17.3);
  feed(75,15.5);
}
assert.equal(changes,0,'normal display cadence, short dips and sporadic stalls');
resetScale();
feed(100,17.2);
stagePacing();
feed(100,17.2);
assert.equal(changes,0,'a scene change must reset the old timing window');
feed(35,17.2);
assert.equal(changes,1);
assert.equal(DYN.s,.92);
resetScale();
feed(86,17.8);
assert.equal(changes,2,'larger misses still respond within two windows');
resetScale();
feed(41,20);
assert.equal(changes,3,'heavy load still responds in one window');
console.log('display cadence and mild, moderate and heavy sustained loads OK');
