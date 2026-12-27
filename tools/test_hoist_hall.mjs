// Check the real hall apertures and one batched sheet of breakable glass in CPU geometry.
import assert from 'node:assert/strict';
import { G,THREE as T } from '../src/core.js';
import { rideLights,landings } from '../src/shaft-kit.js';
import { winding } from '../src/hoist-machinery.js';
import { Builder } from '../src/geom.js';
import { addBox,raycast,moveChar,rayBoxes } from '../src/physics.js';
import { hallShell,hallLightPorts,roofBays,ropeEnds,clerestory,breakablePanes,DRUM_RADIUS } from '../src/hoist-hall.js';

G.lvl=3;G.boxes=[];G.humans=[];G.groundFn=()=>0;
const V=T.Vector3;
hallShell((x0,y0,z0,x1,y1,z1,k,c,m)=>{
  assert.ok(x0<x1&&y0<y1&&z0<z1);
  addBox(x0,y0,z0,x1,y1,z1,m);
});
for(const [x0,x1,z0,z1] of roofBays)addBox(x0,9,z0,x1,9.4,z1,'steel');
for(const x of [-2.63,0,2.63,3.56,-5.4]){
  const p={r:.32,h:1.76,grounded:true,pos:new V(x,0,-4),vel:new V()};
  for(let i=0;i<65;i++){p.vel.z=-4;moveChar(p,1/60);}
  if(Math.abs(x)<3)assert.ok(p.pos.z<-8);
  else assert.ok(Math.abs(p.pos.z+5.68)<.001);
}
for(const x of [-2.98,0,2.98]){
  assert.equal(rayBoxes(new V(x,4.19,-1),new V(0,0,-1),15),null);
  assert.equal(rayBoxes(new V(x,4.21,-1),new V(0,0,-1),15).mat,'concrete');
}
assert.ok(hallLightPorts.length<=12);
const dir=new V(0,1,0);
for(const z of [5.7,6.7]){
  assert.equal(rayBoxes(new V(0,1,z),dir,26),null);
  const v=new V(...ropeEnds[0],z), u=new V(...ropeEnds[1],z), d=u.clone().sub(v).normalize();
  assert.equal(rayBoxes(v,d,21),null);
  for(const [p,x,y,r] of [[v,-5,3.6,DRUM_RADIUS],[u,-1.5,22.6,1.5]]){
    const n=p.clone().sub(new V(x,y,z));
    assert.ok(Math.abs(n.length()-r)<1e-6 && Math.abs(n.dot(d))<1e-6);
  }
}
assert.equal(rayBoxes(new V(3.4,2,5.7),dir,14).mat,'steel');
const coil=winding(),v=coil.getAttribute('position'),n=coil.getAttribute('normal');
for(let j=0;j<v.count;j++){
  const r=Math.hypot(v.getX(j),v.getY(j));
  assert.ok(r<=DRUM_RADIUS+.0001 && r>=1.402 && Math.abs(v.getZ(j))<=1.8);
  assert.ok(Math.abs(new V().fromBufferAttribute(n,j).length()-1)<.0001);
}
assert.ok(coil.index.count<100000);
const glass=new Builder(),frames=clerestory(new Builder(),glass);
const geo=glass.geometry('glass'),reset=breakablePanes(frames,geo);
assert.equal(frames.length,20);
const pieces=frames.flatMap(f=>f.pieces),p=geo.attributes.position;
assert.equal(pieces.length*6,p.count);
const area=(first)=>new V().fromBufferAttribute(p,first).distanceTo(new V().fromBufferAttribute(p,first+1));
reset(addBox);
const hits=[];
G.onGlass=(b,point)=>{const q=b.breakPaneAt(point); if(q)hits.push(q);};
for(const pane of pieces){
  const c=pane.c,axis=pane.rotY?'x':'z',d=new V();d[axis]=Math.sign(c[axis]);
  const start=c.clone().addScaledVector(d,-2);
  assert.equal(rayBoxes(start,d,4),null);
  assert.ok(area(pane.first)>.4);
  raycast(start,d,4);
  assert.equal(hits.at(-1),pane);
  assert.equal(area(pane.first),0);
  raycast(start,d,4);
}
assert.equal(hits.length,pieces.length);
assert.equal(G.boxes.filter(b=>b.tag==='glass'&&b.enabled).length,0);
G.boxes=[];
reset(addBox);
for(const q of pieces)assert.ok(area(q.first)>.4 && !q.gone);
const lights=[new T.PointLight(),new T.PointLight(),new T.PointLight()];
let last=0,levelEnergy=0,rackEnergy=0;
for(let k=0;k<=6400;k++){
  const y=-64+k*.01;
  rideLights(lights,y);
  const [work,level,rack]=lights;
  assert.equal(work.position.y,y+2.45);
  // No spatial jump while an inspection light is on. Each temporary
  // lamp must go dark before its slot is returned to a roof light.
  if (k>0) {
    for(let i=1;i<3;i++){
      const current=lights[i];
      const prev=last[i];
      if (current.intensity>0 && prev.power>0) assert.ok(current.position.distanceTo(prev.p)<.0001);
      assert.ok(Math.abs(current.intensity-prev.power)<.3);
    }
  }
  last=lights.map(l=>({power:l.intensity,p:l.position.clone()}));
  if(y<-14){
    levelEnergy+=level.intensity;
    rackEnergy+=rack.intensity;
  }
}
assert.equal(lights[1].intensity,37);
assert.equal(lights[2].intensity,29);
assert.ok(levelEnergy>8500&&rackEnergy>11000);
for(const [y,,color] of landings){
  rideLights(lights,y);
  assert.ok(lights[1].intensity>10 && lights[1].color.getHex()===color);
}
console.log('PASS hoist hall → five walk paths, lintel, rope tangents, roof slots,',frames.length,'bays,',pieces.length,'independent pane impacts and checkpoint restore');
