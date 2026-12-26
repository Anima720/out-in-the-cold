// Flight controller, including re-attack geometry and the safety envelope.
// Run independently of WebGL so very low and very high refresh rates can be checked.
import assert from 'node:assert/strict';
import { readyFlight, fly, relative, bombFlight, CENTRE_Z } from '../src/sortie-flight.js';

const neutral={thrust:0,right:0,up:0,rudder:0,mouseX:0,mouseY:0,rejoin:false};
function step(f,i,hz,t){
  for(let n=0;n<Math.round(t*hz);n++)fly(f,i,1/hz);
  return f;
}
const start=readyFlight();
fly(start,{...neutral,thrust:1},0);
assert.deepEqual(start,readyFlight());
const left=step(readyFlight(),{...neutral,right:-1,up:1},60,.52);
const right=step(readyFlight(),{...neutral,right:1,up:-1},60,.52);
assert(left.heading>300&&right.heading>12&&left.bank<0&&right.bank>0);
assert(left.alt>right.alt+4&&left.pitch>0&&right.pitch<-.37);
const rudder=step(readyFlight(),{...neutral,rudder:1},60,.52);
assert(rudder.heading>start.heading&&rudder.heading<right.heading);
const mouse=readyFlight();
fly(mouse,{...neutral,mouseX:.1,mouseY:-.1},1/60);
step(mouse,neutral,60,1);
assert(mouse.heading>start.heading&&mouse.pitch>start.pitch);
assert(Math.abs(mouse.trimX)+Math.abs(mouse.trimY)<.0001);
assert.equal(relative({heading:90,x:0,z:0},120,0,1).y,120);
assert.equal(relative({heading:0,x:0,z:0},0,CENTRE_Z,1).y,-CENTRE_Z);

for(const hz of [15,30,60,75,90,144]){
  for(const thrust of [-1,0,1]){
    const f=readyFlight(),track={x:12,z:-60,y:.35};
    const i={...neutral,thrust,rejoin:true,track};
    let climb=0,passes=0,aim=0,aligned=false;
    for(let n=0;n<45*hz;n++){
      const ext=f.extend;
      fly(f,i,1/hz);
      if(!ext&&f.extend)climb++;
      if(f.extend)aligned=false;
      const scale=(track.y+.64-f.alt)/f.vy;
      if(scale>0&&Math.hypot(f.x+f.vx*scale-track.x,f.z+f.vz*scale-track.z)<4.8){
        aim+=1/hz;
        if(!aligned){passes++;aligned=true;}
      }
      assert(f.alt>=45&&f.alt<380&&f.range<890);
      assert(Number.isFinite(f.g)&&f.g>=.21&&f.g<8.56);
      if(n%hz===0){
        const b=bombFlight(f,track.y);
        assert(b.seconds>0);
        const y=f.alt+(f.vy-6)*b.seconds-4.905*b.seconds*b.seconds;
        assert(Math.abs(y-track.y)<1e-6);
        assert(Math.abs(f.z+b.seconds*f.vz-b.z)<1e-6);
      }
    }
    assert(climb>=2&&passes>=2&&aim>2,{hz,thrust,climb,passes,aim});
    step(f,{...neutral,right:1},hz,.7);
    assert(!f.extend&&!f.setting&&f.bank>.8);
  }
  for(const up of [-1,0,1]){
    const f=readyFlight();
    let max=0,guard=false;
    for(let n=0;n<45*hz;n++){
      fly(f,{...neutral,up,thrust:1},1/hz);
      max=Math.max(max,f.range);
      guard||=f.guard;
      assert(f.alt>=45&&f.alt<=390);
    }
    assert(max<=1370,'left the map at '+hz+' Hz, '+max);
    assert(guard,'the boundary turn must engage');
  }
}
console.log('PASS manual pitch, bank, rudder, trim, bearing, 18 repeated attack runs, 18 boundary flights and bomb trajectories');
