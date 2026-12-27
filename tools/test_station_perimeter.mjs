// Compare the final merged meshes with the real collision queries. No
// renderer, audio, network access or persistent game state is needed.
import assert from 'node:assert/strict';
import { G, THREE as T, V3, mulberry32 } from '../src/core.js';
import { M, TX } from '../src/mats.js';
import { W } from '../src/world.js';
import { TREE, initTrees } from '../src/trees.js';
import { S, buildStation, stationColliders, ground5, updateStation } from '../src/station.js';
import { moveChar, supportAt, rayBox, rayBoxes, rayGround, findLedge } from '../src/physics.js';
import { battlefieldDamage } from '../src/watch-damage.js';
import { excavate } from '../src/relief-earth.js';
import { canBuildCover } from '../src/relief-cover.js';
import { sampleWorkLight } from '../src/station-night.js';
import { lamps } from '../src/station-yard.js';
import { fieldworks } from '../src/station-perimeter.js';
import { J } from '../src/humans.js';

const ctx=new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)})},
  {get:(o,k)=>o[k]??(()=>({addColorStop(){}}))});
ctx.getImageData=(x,y,w,h)=>ctx.createImageData(w,h);
globalThis.document={createElement:()=>({getContext:()=>ctx})};
globalThis.window={};
G.camera=new T.PerspectiveCamera();G.scene=new T.Scene();G.groundFn=ground5;
Math.random=mulberry32(33);
const tex=new T.DataTexture();
TX.bark={map:tex,normalMap:tex,orm:tex};initTrees();
TREE.distant=TREE.geo.map(tree=>({crown:tree.crown,mat:TREE.mat}));
for(const k of ['wood','pWhite','steel','rock','snow','concrete','rubber','dark','pGrey','pGreen','pRust','paint','tarp','tin','sand','black','charcoal','gauge'])
  M[k]=new T.MeshStandardMaterial({map:tex,normalMap:tex});
W.mat={snow:M.snow,rock:M.rock,scrub:M.wood};
W.geo={scrub:new T.BoxGeometry()};
function enter(survival){
  G.survival=survival?{}:null;
  G.boxes.length=0;
  buildStation();stationColliders();updateStation(0);
  S.root.updateMatrixWorld(true);
}
function walk(x,z,dx,dz,steps=60){
  const e={pos:V3(x,ground5(x,z),z),vel:V3(),r:.32,h:1.75,grounded:true};
  for(let j=0;j<steps;j++){
    e.vel.x=dx;e.vel.z=dz;
    moveChar(e,1/60);
  }
  return e.pos;
}
enter(true);
const meshOf=material=>S.root.children.find(m=>m.material===material);
const fabric=meshOf(S.mats.fence);
const fences=G.boxes.filter(b=>b.tag==='fence');
assert.equal(fences.length,13);
let samples=0;
for(const [along,fixed] of [[true,-30],[true,26],[false,-30],[false,30]]){
  for(let u=-29.9375;u<(along?30:26);u+=.125){
    const o=along?V3(u,1.3,fixed-.41):V3(fixed-.41,1.3,u);
    const d=along?V3(0,0,1):V3(1,0,0);
    const visible=new T.Raycaster(o,d,0,.82).intersectObject(fabric).length>0;
    const solid=fences.some(b=>rayBox(o,d,b,.82)>=0);
    assert.equal(visible,solid,'misaligned fence near '+o.toArray());
    samples++;
  }
}
for(const {i,o} of G.stationEntries()){
  const dx=Math.sign(i[0]-o[0]),dz=Math.sign(i[1]-o[1]);
  for(const dir of [-1,1]){
    const [x,z]=dir===1?o:i;
    const p=walk(x,z,dx*dir*7.5,dz*dir*7.5);
    assert.ok(Math.hypot(p.x-x,p.z-z)>7.45,'blocked gate '+[x,z]);
  }
}
assert.ok(walk(10,-28.9,0,-4).z> -30);
assert.equal(rayBoxes(V3(10,1,-29),V3(0,0,-1),2,true),null);
assert.equal(rayBoxes(V3(10,1,-29),V3(0,0,-1),2,false).box.tag,'fence');
console.log('PASS',samples,'fence samples, all gates in both directions, walk and bullet separation');

const rock=meshOf(S.mats.rock),down=V3(0,-1,0);
const stones=G.boxes.filter(b=>b.mat==='rock');
assert.equal(stones.length,12);
let clear=0,hits=0;
for(const b of stones){
  const p=walk((b.min.x+b.max.x)/2,b.max.z+1,0,-3,35);
  const ledge=findLedge(p,V3(0,0,-1));
  assert.ok(ledge,'cannot mantle stone at '+p.toArray());
  assert.ok(Math.abs(b.hull.height(ledge.x,ledge.z)-ledge.y)<.001,'floating mantle');
  for(let i=0;i<11;i++)for(let j=0;j<11;j++){
    const x=T.MathUtils.lerp(b.min.x,b.max.x,(i+.34)/11);
    const z=T.MathUtils.lerp(b.min.z,b.max.z,(j+.62)/11);
    const o=V3(x,b.max.y+1,z),n=V3();
    const t=rayBox(o,down,b,5,n);
    const hit=new T.Raycaster(o,down,0,5).intersectObject(rock)[0];
    const floor=supportAt(x,z,.23,b.max.y+1,0).y;
    if(!hit){
      clear++;
      assert.equal(t,-1);
      assert.equal(floor,ground5(x,z));
    }else{
      hits++;
      assert.ok(Math.abs(hit.distance-t)<.001,'shot above the visible stone');
      assert.ok(n.dot(hit.face.normal)>.999,'wrong impact normal');
      assert.ok(Math.abs(floor-Math.max(hit.point.y,ground5(x,z)))<.001,'floating feet');
    }
  }
}
assert.ok(clear>180&&hits>900);
// Graze an exposed corner, inside the old expanded AABB. A player can
// pass it without climbing or being pushed off the original line.
const near=stones[0],z=near.max.z+.267;
const tangent=walk(near.min.x-1,z,3,0,47);
assert.ok(tangent.x>near.min.x+1.33&&Math.abs(tangent.z-z)<.001);
console.log('PASS',hits,'stone contacts,',clear,'empty corners, sliding and mantle heights');

const merged=S.root.children.filter(o=>o.isMesh&&o.geometry.attributes.position.count>100);
for(const x of [-.79,0,.79])for(const y of [.24,.75,1.14,1.91]){
  const r=new T.Raycaster(V3(x,y,4.17),V3(0,0,1),0,1.29);
  assert.equal(r.intersectObjects(merged,false).length,0,'rod across the entrance');
}
assert.ok(walk(0,7.1,0,-4).z<3.2,'blocked passage');
assert.ok(walk(9,4.1,0,-4,120).y>=4.29,'cannot climb to roof');
assert.ok(walk(16,-10.9,0,-4).z< -14.8,'hidden column in radar mast');
console.log('PASS open door sight lines, stair rise and unobstructed mast centre');
const extra=G.boxes.filter(b=>b.tag==='yard');
for(const side of [-1,1]){
  const roof=V3(1.5,5.96,-3.75),crash=V3(side*43,ground5(side*43,-51)+1.5,-51);
  const dir=crash.clone().sub(roof).normalize();
  assert.ok(extra.some(b=>rayBox(roof,dir,b,roof.distanceTo(crash))>0),'wreck exposed');
}
const group=S.perimeter.root,count=G.boxes.length;
assert.equal(S.ground.material,S.apron.snow);
assert.equal(S.nightActive.value,1);
const lighting=V3();
assert.ok(sampleWorkLight(0,1.43,5.98,lighting)>.5&&lighting.y>.8);
assert.equal(sampleWorkLight(0,5.8,5,lighting),0);
for(const [x,z,h,tx,tz] of lamps){
  const k=1.48/h;
  assert.ok(sampleWorkLight(tx+(x-tx)*k,1.48,tz+(z-tz)*k,lighting)>.75);
  assert.ok(lighting.y>0&&Math.abs(lighting.length()-1)<1e-5);
}
const work=G.boxes.filter(b=>b.tag==='fieldwork');
assert.equal(work.length,fieldworks.length);
for(const [x,z,w,d] of fieldworks){
  const b=work.find(b=>Math.abs(b.min.x-x+w/2)<.001&&Math.abs(b.min.z-z+d/2)<.001);
  assert.ok(b&&Math.abs(b.max.y-1.32)<.001);
  assert.ok(Math.abs(supportAt(x,z,.15,1.32,.08).y-b.max.y)<.001);
}
const contact=S.root.getObjectByName('Watch / ground contacts');
assert.equal(contact.parent,S.root,'campaign needs contact shadows on the shared station');
const walker={alive:true,pos:V3(5,0,-12),j:[]};
walker.j[J.AL]=V3(5.13,.09,-12);walker.j[J.TL]=V3(5.14,.03,-12.2);
walker.j[J.AR]=V3(4.87,.09,-12);walker.j[J.TR]=V3(4.86,.03,-12.2);
G.humans.push(walker);updateStation(0);
assert.ok(contact.visible&&contact.geometry.drawRange.count===72);
walker.j[J.AR].y=walker.j[J.TR].y=.64;updateStation(0);
assert.equal(contact.geometry.drawRange.count,48,'lifted foot still shaded');
G.humans.pop();updateStation(0);
assert.ok(!contact.visible);
console.log('PASS directed work lamps, night-only concrete stops and planted boot occlusion');
const post=S.roofPost.root;
function openRoof(){
  assert.ok(!post.visible&&Math.abs(supportAt(1.5,-3.75,.31,4.3,.4).y-4.3)<.001);
  assert.ok(canBuildCover(G.survival,V3(1.5,4.3,-3.75),V3(0,0,-1)),'old gun zone blocks construction');
  assert.ok(!canBuildCover(G.survival,V3(-3.5,4.3,-.5),V3(0,0,-1)),'dish no longer protected');
}
assert.ok(group.visible&&extra.length>=12);
openRoof();
enter(false);
assert.ok(!group.visible&&!G.boxes.some(b=>b.tag==='yard'));
assert.ok(!G.boxes.some(b=>b.tag==='fieldwork')&&S.nightActive.value===0&&S.ground.material===S.apron.day);
assert.ok(post.visible&&post.children.length===2,'missing campaign gun base or bags');
G.stationBattle={};G.humans.push(walker);updateStation(0);
assert.ok(contact.visible&&contact.geometry.drawRange.count===48,'campaign contact shadow on planted foot');
G.humans.pop();G.stationBattle=null;updateStation(0);
const platform=supportAt(1.5,-3.75,.31,4.3,.4);
assert.ok(Math.abs(platform.y-4.55)<.001&&platform.box.mat==='concrete');
enter(true);
assert.ok(group===S.perimeter.root&&group.visible&&G.boxes.length===count);
assert.ok(S.nightActive.value===1&&S.ground.material===S.apron.snow);
openRoof();
console.log('PASS wreck occlusion on both flanks, campaign isolation and challenge re-entry');

// Physical damage and cleanup against the same station used above.
const s=G.survival,damage=battlefieldDamage(s),original=S.ground.geometry.index.array.slice();
const cover=S.cover.slice(),boxes=G.boxes.slice();
const primed=[];
damage.traverse(m=>primed.push(m));
const blocks=primed.find(o=>o.name==='Watch foxholes'),surface=blocks.geometry;
assert.ok(!s.earth&&s.snowReserve.mesh===blocks&&!blocks.parent);
assert.equal(blocks.geometry.drawRange.count,0);
assert.ok(primed.some(o=>o.name==='Watch splinters'&&!o.parent&&!o.count));
const hit=(x,z,size)=>damage.impact(V3(x,ground5(x,z)+.21,z),size);
const stacks=()=>G.boxes.filter(b=>b.tag==='yardCrate').length;
assert.equal(stacks(),4);
assert.equal(hit(0,-1,1),false,'shell cut through the operations floor');
assert.equal(damage.impact(V3(-6,12,-12),2),false,'airburst excavated the yard');
assert.ok(S.panes.every(p=>p.mesh.visible));
assert.ok(hit(0,-7.3,1));
assert.equal(S.panes.filter(p=>!p.mesh.visible&&!p.box.enabled).length,2);
assert.ok(S.panes.every(p=>p.mesh.visible||Math.abs(p.c.x)<.7&&p.c.z<0));
console.log('PASS nearby glass shattered, distant panes intact');
assert.equal(stacks(),4);
assert.equal(rayBoxes(V3(-6,1.55,-10.5),V3(0,0,-1),3).box.tag,'yardCrate');
assert.equal(hit(-6,-12,1),true);
assert.equal(stacks(),2);
assert.ok(!S.stacks[0].root.visible&&!S.cover.includes(S.stacks[0].spot));
assert.ok(!rayBoxes(V3(-6,1.55,-10.5),V3(0,0,-1),3));
assert.ok(ground5(-6,-12)<-.27&&ground5(-6,-12)>-.4);
const parts=G.scene.getObjectByName('Watch splinters');
assert.equal(parts.count,28);
const matrix=parts.instanceMatrix.array.slice();
damage.update(.1);
assert.ok(matrix.some((v,i)=>Math.abs(v-parts.instanceMatrix.array[i])>.04),'immobile fragments');
assert.equal(hit(8,-17,1.5),true);
assert.equal(stacks(),0);assert.equal(parts.count,56);
for(let i=0;i<265;i++)damage.update(.05);
assert.equal(parts.count,0);
console.log('PASS crate cover, splinters, removal and clearance after impact');

const hole=excavate(s,S.ground,{x:12,y:0,z:-18,hx:1.17,hz:.34},V3(0,0,-1));
assert.ok(hole&&ground5(hole.x,hole.z)<-.42);
assert.equal(hit(.3,-21.4,2.45),true);
const deep=ground5(.3,-21.4);
assert.ok(deep<-.72&&deep>-.97);
assert.ok(Math.max(...Array.from({length:32},(_,i)=>ground5(.3+i*.1,-21.4)))>.105);
assert.ok(!hit(0,-1,2.45)&&ground5(0,-1)===0);
const hill=ground5(-14.9,-69.7);
assert.ok(hit(-14.9,-69.7,2.45));
assert.ok(ground5(-14.9,-69.7)<hill-.53,'no deformation on hillside');
function compare(x,z){
  const o=V3(x,21,z),t=new T.Raycaster(o,down,0,42).intersectObject(s.earth.mesh)[0];
  assert.ok(t&&Math.abs(t.point.y+.01-ground5(x,z))<.001,'floating snow at '+[x,z]);
  const h=rayGround(o,down,42);
  assert.ok(h&&Math.abs(h.point.y-ground5(x,z))<.008,'missed shellhole at '+[x,z]);
}
for(const [x,z] of [[-6,-12],[.3,-21.4],[-14.9,-69.7],[hole.x,hole.z]]){
  for(let i=-5;i<=5;i++)compare(x+i*.219,z-i*.156);
  assert.ok(Math.abs(supportAt(x,z,.32,ground5(x,z),.32).y-ground5(x,z))<.001);
}
assert.ok(s.earth.occluded(V3(.3,deep+.13,-21.4),V3(.3,.38,-26)));
for(let j=0;j<28;j++)hit(-27+j*2,-23-j%4*5,j%3===0?2.45:1);
assert.ok(s.earth.craters.length<=18&&s.earth.craters.length>=12);
assert.equal(s.dug.length,1);assert.ok(ground5(hole.x,hole.z)<-.42);
for(const m of s.earth.craters)compare(m.x,m.z);
for(let j=0;j<20;j++)hit(-90+j*9,-82-(j%2)*22,2.45);
assert.ok(s.earth.cells.size<=105&&s.earth.capacity<=128);
assert.equal(s.earth.mesh.geometry,surface);
assert.equal(s.snowReserve,null);
assert.equal(parts,primed.find(o=>o.name==='Watch splinters'));
damage.dispose();damage.dispose();
assert.ok(ground5(hole.x,hole.z)<-.42,'restoring damage erased a fortification');
assert.equal(ground5(.3,-21.4),0);assert.equal(ground5(-14.9,-69.7),hill);
assert.ok(!parts.parent&&S.stacks.every(c=>c.root.visible));
assert.ok(S.panes.every(p=>p.mesh.visible&&p.box.enabled));
assert.ok(G.boxes.length===boxes.length&&boxes.every((b,i)=>G.boxes[i]===b&&b.enabled));
assert.ok(cover.every((c,i)=>S.cover[i]===c));
assert.ok(!hit(-6,-12,1));
s.earth.dispose();s.earth=null;
assert.deepEqual(S.ground.geometry.index.array,original);
console.log('PASS overlapping artillery craters, ray and footing agreement, preserved foxhole, cleanup');
