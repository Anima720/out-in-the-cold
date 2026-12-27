// The impulse and stance curves must survive frame drops and pellet bursts.
import assert from 'node:assert/strict';
import {stumbleStep} from '../src/watch-stumble.js';
import {Box} from '../src/physics.js';
import {G,V3} from '../src/core.js';
import {J} from '../src/humans.js';
import {advancePose, takeImpact, fallImpulse} from '../src/watch-reaction.js';
import {sampleWorkLight} from '../src/station-night.js';

const actor=()=>({faction:'ru',j:Array.from({length:19},()=>V3()),yaw:0,crouch:0,meleeT:-1});
function hit(h,part,joint,dir=V3(0,0,1)){
  takeImpact(h,J,31,dir,part,joint,h.j[joint]);
  return h;
}
for(const fps of [24,30,48,60,90,144]){
  const h=hit(actor(),'arm',J.SL),a=hit(actor(),'arm',J.SR);
  const rear=hit(actor(),'torso',J.Ne,V3(0,0,-1)),leg=hit(actor(),'leg',J.KL);
  let peak=0,drop=0,back=0;
  for(let i=0;i<fps;i++){
    for(const m of [h,a,rear,leg])advancePose(m,1/fps);
    if(!h.reaction)continue;
    assert.ok(Math.abs(h.reaction.turn+a.reaction.turn)<1e-6);
    assert.ok(Math.abs(h.reaction.swing+a.reaction.swing)<1e-6);
    peak=Math.max(peak,a.reaction.swing);
    drop=Math.max(drop,leg.reaction.drop);
    back=Math.min(back,rear.reaction.pitch);
  }
  assert.ok(peak>.23&&drop>.18&&back<-.2&&h.reaction===null);
  h.coverLean=-1;
  for(let i=0;i<fps/6;i++)advancePose(h,1/fps);
  assert.ok(h.peekLean<-.9);
  h.coverLean=0;
  for(let i=0;i<fps/2;i++)advancePose(h,1/fps);
  assert.equal(h.peekLean,0);
}
const h=actor();
for(let i=0;i<9;i++)hit(h,'arm',J.SR);
assert.equal(h.reaction.pulses.length,1);
for(let i=0;i<46;i++){
  advancePose(h,1/24);
  hit(h,'torso',J.Ne);
  assert.ok(h.reaction.pulses.length<=4);
  assert.ok(h.reaction.drop<=.235&&Math.abs(h.reaction.roll)<=.39&&h.reaction.lift<=.37);
}
const rag={h,prev:h.j};
fallImpulse(rag,J,V3(0,0,1),J.ER,6,'arm');
assert.ok(rag.prev[J.SR].z<rag.prev[J.SL].z);
assert.ok(rag.prev[J.ER].z<rag.prev[J.SR].z);
assert.ok(rag.prev[J.P].y===0);
const dir=V3();
assert.ok(sampleWorkLight(-4.6,1.48,-5.9,dir)>.45&&dir.y>0);
assert.equal(sampleWorkLight(0,5.88,-3,dir),0);
assert.ok(sampleWorkLight(0,1.48,0,dir)>.14);
G.lvl=5;G.groundFn=()=>0;
for(const fps of [24,60,144]){
  for(const wall of [true,false]){
    G.t=1;G.boxes=wall?[new Box(.83,-.1,-1,1.1,1.6,1)]:[];
    const man=Object.assign(actor(),{pos:V3(),vel:V3(4.6,0,0),grounded:true,hp:90,watchRunner:true,r:.3,h:1.74});
    const e={h:man,watch:{},spot:{x:5,z:0},path:[{x:5,z:0}],state:'advance'};
    takeImpact(man,J,31,V3(0,0,-1),'leg',J.KL,man.j[J.KL],true);
    let steps=0;
    while(man.stumble&&steps++<fps){
      G.t+=1/fps;
      stumbleStep(e,1/fps);
      advancePose(man,1/fps);
      if(wall)assert.ok(man.pos.x<.531,'stumble must stop at the wall');
    }
    assert.ok(steps>fps*.58&&steps<fps*.8&&e.state==='advance');
    assert.ok(wall?man.pos.x>.49:man.pos.x>.76&&man.pos.x<1.46);
    man.vel.x=4.6;
    takeImpact(man,J,31,V3(0,0,-1),'leg',J.KL,man.j[J.KL],true);
    assert.equal(man.stumble,null,'second hit cannot start another missed step yet');
  }
}
const waist=actor();
waist.j[J.Ne].y=.5;
takeImpact(waist,J,31,V3(0,0,1),'torso',J.P,V3(0,.08,0));
advancePose(waist,.135);
assert.ok(waist.reaction.pitch<-.2&&waist.reaction.lift<-.14);
console.log('PASS running impacts, wall collision, lockout and low torso response');
console.log('PASS 24–144 Hz impact response, shot groups, limb impulse, recovery and work lights');
