// Independent geometry, collision and long-range light checks, run in Node.
import {strict as assert} from 'node:assert';
import {THREE as T,reseed,rnd} from '../src/core.js';
import {oreYard} from '../src/ore-yard.js';
import {glazing,lantern} from '../src/mill-skin.js';
import {horizonField} from '../src/snow-horizon.js';
import {flue} from '../src/flue.js';
import {coverWorks} from '../src/yard-cover.js';
import {M} from '../src/mats.js';

reseed(7022);const want=rnd();reseed(7022);
const group=new T.Group(),boxes=[],ground=()=>-.31;
const buildings=oreYard(group,boxes,ground);
assert.equal(new Set(group.children.map(m=>m.material)).size,1);
assert.ok(group.children.length<=11);
const kinds=new Set();
let triangles=0,panes=0;
for(const mesh of group.children){
  assert.ok(mesh.castShadow&&mesh.receiveShadow);
  const {attributes:a,index}=mesh.geometry;
  const n=a.position.count;
  assert.ok(index.array.every(i=>i>=0&&i<n));
  assert.ok(index.count%3===0);
  triangles+=index.count/3;
  for(const attr of Object.values(a)){
    assert.equal(attr.count,n);
    assert.ok(attr.array.every(Number.isFinite));
  }
  for(let i=0;i<n;i++){
    const k=a.surfaceKind.getX(i);kinds.add(k);
    assert.ok(Math.abs(Math.hypot(a.normal.getX(i),a.normal.getY(i),a.normal.getZ(i))-1)<1e-5);
    if(k===glazing){
      assert.ok(a.apertureXY.getW(i)>0&&a.apertureXY.getZ(i)>0);
      panes++;
    }
  }
  for(let i=0;i<index.count;i+=3){
    const tag=j=>a.surfaceKind.getX(index.getX(i+j));
    assert.equal(tag(0),tag(1));assert.equal(tag(0),tag(2));
  }
}
assert.ok(triangles>35000&&triangles<85000);
assert.ok(panes>500&&kinds.size===7&&kinds.has(lantern));
for(const [x,y,z,X,Y,Z,mat] of boxes){
  assert.ok([x,y,z,X,Y,Z].every(Number.isFinite)&&x<X&&z<Z&&y<Y);
  assert.ok(['metal','concrete'].includes(mat));
  assert.ok(y>=7||x>22||X< -22,'no solid wall in the approach or infantry lanes');
}
const bridge=group.getObjectByName('Concentrator / pipe bridge');
bridge.geometry.computeBoundingBox();
assert.ok(bridge.geometry.boundingBox.min.y>6.58);
const crane=group.getObjectByName('Concentrator / grab crane');
const extents=new T.Box3().setFromObject(crane);
assert.ok(extents.min.x>11&&extents.max.y>20);
function blocked(x,y,z){
  return boxes.some(([a,b,c,A,B,C])=>x>a&&x<A&&y>b&&y<B&&z>c&&z<C);
}
assert.ok(blocked(25,2,-104.457)&&blocked(39,3,-112.743));
assert.ok(!blocked(25,2,-108.6)&&!blocked(39,2,-108.6),'open between the legs');
assert.ok(blocked(17.83,8,-108.6)&&!blocked(17.83,2,-108.6),'clear below the grab');
assert.ok(blocked(21.82,12.9,-106.22));
assert.ok(!blocked(32,15.93,-107.069),'open truss');
const plane=new T.PlaneGeometry(192,192,32,32).rotateX(-Math.PI/2);
const {texture}=horizonField(plane,[[],[],[]],[],{span:192,size:384,z:-48,buildings});
const sample=(x,z,c)=>texture.image.data[(Math.floor(2*x+192)+Math.floor(2*z+288)*384)*4+c];
assert.ok(sample(23.7,-40,3)>76);
assert.ok(sample(18,-40,3)<24);
assert.ok(sample(0,-48,3)===0);
assert.ok(sample(20,-20,0)>104,'furnace stack casts a long shadow');
assert.ok(sample(36,-71,0)<5);
const steam=flue(group,33.281,32.93,-38.532,new T.Vector3(.63,.36,-.84).normalize());
assert.equal(steam.material.depthWrite,false);
assert.equal(steam.material.premultipliedAlpha,true);
const bounds=new T.Box3().setFromObject(steam);
assert.ok(bounds.min.y>32.9&&bounds.min.x<0&&bounds.max.x>35);
M.burlap=new T.MeshStandardMaterial();
const walls=new T.Group(),cover=[];
const add=coverWorks(walls,cover,ground);
add(-4.6,-11.6,2.8,4,false);add(11,-31,2.4,3,true);add(-7,-93,3,3,false);
assert.equal(walls.children.length,3);
for(const [i,mesh] of walls.children.entries()){
  const b=new T.Box3().setFromObject(mesh);
  const [x,y,z,X,Y,Z,mat]=cover[i];
  assert.equal(mat,'soft');
  for(const [a,c] of [[b.min.x,x],[b.max.x,X],[b.min.y,y],[b.max.y,Y],[b.min.z,z],[b.max.z,Z]])
    assert.ok(Math.abs(a-c)<.119,[a,c]);
}
assert.equal(want,rnd(),'scenery leaves the encounter seed alone');
console.log('PASS ore yard',triangles,'indexed triangles,',boxes.length,'hulls, smoke, snow, three cover positions');
