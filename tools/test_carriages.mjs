// Check train collision and visibility invariants independently of WebGL.
import {strict as assert} from 'node:assert';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {initAvatars,AV} from '../src/avatars.js';
import {Human} from '../src/humans.js';
import {G,THREE as T,V3,mulberry32,reseed,rnd} from '../src/core.js';
import {M,TX} from '../src/mats.js';
import {gorge} from '../src/physics.js';
import {T as train,CAB,cabKnob,CARS,buildTrain,buildPassingTrain,buildDShK,updateTrain,cabDoor} from '../src/train.js';
const noop=()=>{}, gradient=()=>({addColorStop:noop});
const blank=(width,height)=>({width,height,data:new Uint8ClampedArray(width*height*4)});
const ctx=new Proxy({createImageData:blank,getImageData:(x,y,w,h)=>blank(w,h),
  createRadialGradient:gradient,createLinearGradient:gradient,measureText:()=>({width:9})},{get:(o,k)=>o[k]??noop});
globalThis.Path2D=class {constructor(){return ctx;}};
globalThis.document={createElement(k){assert.equal(k,'canvas');return {getContext:()=>ctx};}};
const keys='wood crate pGreen pOlive pRed pRust pGrey pWhite pBridge steel snow ore tarp ice gravel gun gunW poly glove sleeve burlap'.split(' ');
for(const key of keys){
  M[key]=new T.MeshStandardMaterial({vertexColors:true});M[key].name=key;
  TX[key]={map:new T.Texture(),normalMap:new T.Texture(),orm:new T.Texture()};
}
TX.camoUS=TX.camoRU=TX.glove;
M.dark=M.steel;
Math.random=mulberry32(4913);reseed(3471);const next=rnd();reseed(3471);
G.scene=new T.Scene(); G.camera=new T.PerspectiveCamera();
buildTrain();buildDShK();updateTrain(0);G.scene.updateMatrixWorld(true);
assert.equal(next,rnd());
const boxes=()=>createHash('sha256').update(JSON.stringify(G.boxes)).digest('hex');
const before=boxes();
// Snapshot the original rail gameplay boxes, including the enabled flags.
assert.equal(G.boxes.length,71);
assert.equal(before,'76c20dd0523acb78782a25d468fedb39213a34ac193030fba9480f1e8d93bbac');
console.log('boxes',G.boxes.length,before);
const {cars,wheels,batch,dshk,cab}=train;
assert.equal(cars.length,CARS.length);
assert.equal(wheels.count,60);
const profile=wheels.geometry.attributes.position;
let radius=0;
for(let i=0;i<profile.count;i++)radius=Math.max(radius,Math.hypot(profile.getY(i),profile.getZ(i)));
const hub=new T.Matrix4();
for(let j=0;j<wheels.count;j++){
  wheels.getMatrixAt(j,hub);
  assert.ok(Math.abs(Math.abs(hub.elements[12])-.76)<1e-5);
  assert.ok(Math.abs(hub.elements[13]-radius-.44)<1e-5,'tread follows the rail head');
}
G.s=radius*Math.PI*.5;updateTrain(0);wheels.getMatrixAt(1,hub);
assert.ok(Math.abs(hub.elements[5])<1e-5&&Math.abs(hub.elements[6]+1)<1e-5);
G.s=0;updateTrain(0);
assert.equal(batch.first,0);
assert.deepEqual(dshk.eyeLocal.toArray(),[0,.175,.92]);
assert.deepEqual(dshk.muzzleLocal.toArray(),[0,0,-1.25]);
assert.equal(cars[5].inner.getObjectByName('dispatch-3').visible,true);
const keysByMaterial=new Map(Object.entries(train.mats).map(([k,m])=>[m,k]));
function count(g){return Math.min(g.index?.count??g.attributes.position.count,g.drawRange.count)/3;}
const trianglesByCar=cars.map(c=>c.shell.reduce((n,m)=>n+count(m.geometry),0));
let calls=0,tris=0,shadowCalls=0,shadowTris=0,textures=new Set(),vertices=new Set(),working=0;
G.scene.traverseVisible(m=>{
  if(!m.isMesh)return;
  const g=m.geometry,mat=m.material,tri=count(g)*(m.count??1),twice=mat.transparent&&mat.side===T.DoubleSide&&!mat.forceSinglePass;
  calls+=twice?2:1;tris+=twice?tri*2:tri;
  if(m.castShadow){shadowCalls++;shadowTris+=tri;}
  if(mat.map)textures.add(mat.map);
  for(const a of [...Object.values(g.attributes),g.index].filter(Boolean))if(!vertices.has(a)){
    assert.ok(a.array.every(Number.isFinite));
    vertices.add(a);working+=a.array.byteLength;
  }
});
console.log({calls,tris,shadowCalls,shadowTris,trianglesByCar,textures:textures.size,working});
console.log('batches',batch.strips.map(s=>[keysByMaterial.get(s.body.material),count(s.body.geometry)]));
assert.ok(calls<=60&&tris<=113970&&shadowCalls<=41&&shadowTris<=113396&&working<=10090316);
const atlas=batch.strips.find(s=>s.body.material===train.mats.plates);
assert.ok(atlas&&!atlas.body.castShadow);
assert.equal(atlas.body.material.map.image.width,1024);
assert.ok(atlas.body.geometry.attributes.uv.array.every(v=>v>0&&v<1));
for(const s of batch.strips){
  const g=s.body.geometry,total=g.attributes.position.count;
  assert.ok(g.index.array.every(v=>v<total));
  if(total<65535)assert.equal(g.index.array.BYTES_PER_ELEMENT,2);
}
const ray=new T.Raycaster(new T.Vector3(.82,3.35,-49),new T.Vector3(0,0,-1),0,5);
const doorHits=()=>ray.intersectObject(cab.door,true);
const windowHits=doorHits();
assert.ok(windowHits.length&&windowHits.every(hit=>hit.object.material.transparent));
assert.ok(cab.doorBox.enabled);
const needles=cars[0].inner.children.find(m=>m.isInstancedMesh&&m.count===6);
assert.ok(needles);
const rest=needles.instanceMatrix.array.slice();
checkGrip();
const main=[...cars];
const {group,roll,cars:other}=buildPassingTrain();
roll(23);group.position.z=17;group.updateMatrixWorld(true);
assert.equal(boxes(),before); assert.equal(train.batch,batch); assert.equal(train.cars,cars);
assert.equal(other.length,main.length);assert.equal(group.getObjectByName('dispatch-3'),undefined);
cabDoor(true);cab.leverK=1;cab.brakeK=.8;updateTrain(.5);
assert.equal(doorHits().length,0);
assert.ok(needles.instanceMatrix.array.every(Number.isFinite));
assert.ok(needles.instanceMatrix.array.some((x,i)=>Math.abs(x-rest[i])>.01));
assert.ok(!cab.doorBox.enabled&&cab.door.rotation.y < -1.7&&cab.lever.rotation.x<-.3);
Object.assign(gorge,{active:true,broken:true,D:230});
for(const [i,c] of main.entries()){
  G.s=gorge.D+gorge.span0+c.z0+1;updateTrain(.03); G.scene.updateMatrixWorld(true);
  assert.ok(c.falling&&c.boxes.every(b=>!b.enabled));
  assert.equal(batch.first,i+1);
  for(const m of c.shell)assert.ok(m.visible);
  const visible=new Set();
  for(const section of batch.strips)for(const p of section.pieces){
    assert.ok(!visible.has(p.mesh)); visible.add(p.mesh);
    assert.equal(p.mesh.visible,!section.body.visible||p.car<=i);
    assert.equal(p.mesh.geometry.drawRange.start,p.start);
    assert.ok(p.end<=p.mesh.geometry.index.count);
  }
  if(i===1)assert.equal(dshk.glue.c,c);
}
if(process.argv.includes('--surfaces'))checkFaces();
console.log('PASS carriages');

// A separating-axis test in the projection of each axis-aligned face.
// Test only same-facing triangles on the same plane. Opposite sides sharing
// an edge and edge-to-edge joints do not compete for the visible depth.
function checkFaces(){
  const pieces=train.cars.map(c=>[c.type+c.idx,c.shell]);
  pieces.push(['gun',dshk.pitch.children.filter(m=>m.isMesh)],['cab door',cab.door.children]);
  const components=['x','y','z'];
  let checked=0;
  for(const [key,meshes] of pieces){
    const planes=new Map();
    for(const m of meshes){
      const g=m.geometry,p=g.attributes.position,start=g.drawRange.start,end=start+count(g)*3;
      for(let i=start;i<end;i+=3){
        const v=[i,i+1,i+2].map(k=>{
          const id=g.index?.getX(k)??k;
          return [p.getX(id),p.getY(id),p.getZ(id)];
        });
        const axis=components.findIndex((_,d)=>v.every(q=>Math.abs(q[d]-v[0][d])<1e-5));
        if(axis<0)continue;
        const a=v.map(q=>[q[(axis+1)%3],q[(axis+2)%3]]);
        const area=(a[1][0]-a[0][0])*(a[2][1]-a[0][1])-(a[2][0]-a[0][0])*(a[1][1]-a[0][1]);
        if(Math.abs(area)<1e-5)continue;
        const plane=(area>0?'+':'-')+components[axis]+'@'+v[0][axis].toFixed(4);
        const others=planes.get(plane)||[];
        const apart=(r,s)=>{
          for(let j=0;j<3;j++){
            const x=r[j][0],y=r[j][1],dx=r[(j+1)%3][0]-x,dy=r[(j+1)%3][1]-y;
            if(s.every(q=>Math.sign(area)*((q[1]-y)*dx-(q[0]-x)*dy)<=1e-5))return true;
          }
          return false;
        };
        for(const old of others)if(!apart(old,a)&&!apart(a,old))assert.fail(key+' overlapping '+plane+' at '+a[0]);
        others.push(a);planes.set(plane,others);checked++;
      }
    }
  }
  console.log('PASS axis-aligned faces',checked);
}

function human(name) {
  const model=AV.models[name];
  const h=Object.create(Human.prototype);
  Object.assign(h, {
    j:Array.from({length:19},()=>V3()),lj:Array.from({length:19},()=>V3()),pos:V3(),vel:V3(),yaw:0,
    aim:V3(0,0,-1),aimT:0,aimTarget:0,crouch:0,crouchT:0,phase:.29,flinch:0,flinchSide:1,recoil:0,
    alive:true,hp:100,noWeapon:false,headFwd:V3(),bodyFwd:V3(),weaponUp:V3(),heldL:V3(),heldR:V3(),
    firstPose:true,meleeT:-1,faction:'ru',av:{model,bones:model.bind.map(()=>({matrixWorld:new T.Matrix4()})),
      mesh:{position:V3()},bulk:1}
  });
  return h;
}
function palm(h,side) {
  const i=side?13:9;
  return (side?h.av.model.off.palmR:h.av.model.off.palmL).clone().applyMatrix4(h.av.bones[i].matrixWorld);
}


function checkGrip(){
  const data=p=>readFileSync(new URL('../assets/'+p, import.meta.url),'utf8');
  globalThis.window={__AV:{mm04:{mesh:data('avatars/mm04.json')}},__AVANIM:JSON.parse(data('motion/anims.json'))};
  globalThis.Image=class {};
  initAvatars();
  const h=human('mm04');
  h.faction='us';h.noWeapon=true;h.pos.copy(CAB.stand);h.grips={L:V3(),R:V3()};
  const dt=1/60;
  let left=0,right=0;
  for(let i=0;i<540;i++){
    G.dt=dt;G.t=i*dt;
    h.aim.set(Math.sin(G.t*.37)*.3,-.1,-1).normalize();
    cab.leverK=i<45?0:i<115?(i-45)/70:i<334?1:Math.max(0,1-(i-334)/24);
    cab.brakeK=Math.min(1,Math.max(0,(i-334)/27));
    updateTrain(dt);
    cabKnob('lever',h.grips.L);cabKnob('brake',h.grips.R);
    h.update(dt);
    if(i<30)continue;
    left=Math.max(left,palm(h,0).distanceTo(cab.lever.localToWorld(cab.knobL.clone())));
    right=Math.max(right,palm(h,1).distanceTo(cab.brake.localToWorld(cab.knobB.clone())));
  }
  console.log('max palm errors (mm)',+(left*1000).toFixed(2),+(right*1000).toFixed(2));
  assert.ok(left<.025&&right<.04);
  cab.leverK=cab.brakeK=0;updateTrain(0);
}
