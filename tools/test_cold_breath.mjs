import assert from 'node:assert/strict';
import { G, THREE as T, V3 } from '../src/core.js';
import { IN } from '../src/indoor.js';
import { coldBreath } from '../src/cold-breath.js';

const cam=G.camera=new T.PerspectiveCamera(72,1.777,.04,380);
cam.position.set(0,1.64,2);cam.updateMatrixWorld();
const particles=[];
const cloud={n:0,cap:1024,spawn(...args){particles.push(args);}};
G.fx={alpha:cloud};G.lvl=5;
const head=new T.Matrix4(),inv=new T.Matrix4();
const av={bones:{5:{matrixWorld:head}},mesh:{visible:true,skeleton:{boneInverses:{5:inv}}}};
const h={av,alive:true,j:[V3(0,1.642,0)],vel:V3(),slot:0,faction:'ru'};
function run(fps,secs,speed=0) {
  particles.length=0;h.condensation=null;h.vel.x=speed;
  for(let i=0;i<secs*fps;i++){G.t=i/fps;coldBreath(h,1/fps);}
  return particles.length;
}

const rest=run(30,12);
assert.ok(rest>=9 && rest<=15);
assert.equal(run(120,12),rest);
const hurry=run(30,12,5);
assert.ok(hurry>rest*1.6&&hurry<rest*2.5);
assert.ok(Math.abs(run(120,12,5)-hurry)<=1);
for(const [x,y,z,,,vz,o] of particles){
  assert.ok(Math.abs(x)<.001 && Math.abs(y-1.597)<.01 && z>.162 && z<.18 && vz>0);
  assert.ok(o.alpha<.155&&o.fadeIn>0&&o.life<.8&&Number.isFinite(o.rotation));
}
head.makeRotationY(Math.PI/2);head.setPosition(.4,-.36,-.12);
assert.ok(run(24,4)>0);
for(const [x,y,z,vx] of particles)assert.ok(x>.55&&y<1.3&&Math.abs(z+.12)<.001&&vx>0);
head.identity();
for(const key of ['hidden','sit']){h[key]=true;assert.equal(run(30,4),0);h[key]=false;}
h.alive=false;assert.equal(run(30,4),0);h.alive=true;
av.crew=true;assert.equal(run(30,4),0);av.crew=false;
av.mesh.visible=false;assert.equal(run(30,4),0);av.mesh.visible=true;
G.lvl=1;assert.equal(run(30,4),0);G.lvl=5;
IN.boxes.push([-1,0,-1,1,3,1]);assert.equal(run(30,4),0);
IN.boxes.length=0;cam.position.z=16;cam.updateMatrixWorld();
assert.equal(run(30,4),0);
cam.zoom=2;cam.updateProjectionMatrix();assert.ok(run(30,4)>0);
cam.rotation.y=Math.PI;cam.updateMatrixWorld();assert.equal(run(30,4),0);
cam.rotation.y=0;cam.updateMatrixWorld();
cloud.n=1001;assert.equal(run(30,4),0);
console.log('PASS cold breath, rest/sprint',rest,hurry,'30/120Hz, crouched head, shelter, camera and FX budget');
