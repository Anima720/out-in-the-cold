// Geometry and uniform wiring in a headless Node process. Real compilation
// and the timed rail crossing are covered by the browser chapter checks.
import assert from 'node:assert/strict';
const labels=[];
const canvas={
  fillRect(){},fillText(text){labels.push(text);},
  createRadialGradient(){return {addColorStop(){}};}
};
Object.assign(globalThis,{
  window:{}, location:{search:''}, innerWidth:1920,innerHeight:1080,
  document:{createElement(){return {style:{},getContext:()=>canvas};}}
});
const {THREE:T,G}=await import('../src/core.js');
const {W,makeGorge}=await import('../src/world.js');
const {M}=await import('../src/mats.js');
const {Builder}=await import('../src/geom.js');
const {railFloor}=await import('../src/north-rail.js');
const {SPAN_DISTANCE:D}=await import('../src/track14.js');
const {dressJunction,dressYard}=await import('../src/north-landmarks.js');
const {bridgeLead,dressCrossing}=await import('../src/north-crossing.js');
const {northernSnow}=await import('../src/north-snow.js');
const {drawWires,WireBatch}=await import('../src/wire-batch.js');
const finite=g=>{
  for(const a of Object.values(g.attributes))assert.ok(a.array.every(Number.isFinite));
  if(g.index)assert.ok(g.index.array.every(i=>i<g.attributes.position.count));
  g.computeBoundingSphere();
  assert.ok(g.boundingSphere.radius>0 && Number.isFinite(g.boundingSphere.radius));
};
const originalBoxes=G.boxes.slice();
{
  const group=new T.Group();
  assert.equal(new WireBatch().build(group),null);
  const o=drawWires(group,[0,3,0, 2,2,0, 2,2,0, 4,3,0, 5,2,0, 7,2,0]);
  finite(o.geometry);
  assert.equal(o.geometry.attributes.position.count,10); // one shared knot
  assert.equal(o.geometry.index.count,18);
  const other=new WireBatch().path([[0,8,0],[0,7,-12],[0,8,-24]],.016,12).build(group);
  assert.equal(other.material,o.material);
  assert.equal(other.geometry.index.count,72);
  finite(other.geometry);
  const rt={height:1080,viewport:new T.Vector4(0,0,1152,648)};
  const r={getRenderTarget:()=>rt,domElement:{height:810}};
  const scene={fog:{density:.008}},m=o.material;
  const draw=()=>o.onBeforeRender(r,scene,null,o.geometry,m);
  draw();
  assert.equal(m.uniforms.targetHeight.value,648);
  assert.equal(m.uniforms.mist.value,.008);
  rt.viewport=null;draw();assert.equal(m.uniforms.targetHeight.value,1080);
  r.getRenderTarget=()=>null;scene.fog=null;draw();
  assert.equal(m.uniforms.targetHeight.value,810);
  assert.equal(m.uniforms.mist.value,0);
  for(const [z,edge,side] of [[33-24*10,-D,1],[33-24*15,-D-90,-1]]){
    const leads=new WireBatch();
    for(const dx of [-1.4,-.92,.92,1.4])bridgeLead(leads,13.2,z,dx,edge,side);
    const cable=leads.build(group);
    finite(cable.geometry);
    const p=cable.geometry.attributes.position;
    for(let i=0;i<p.count;i++) {
      assert.ok(p.getX(i)>3.4);
      assert.ok((p.getZ(i)-edge)*side>1);
    }
  }
  console.log('PASS wires, shared knots, separate strands, render scale, fog and direct output');
}
{
  const s={mats:{warm:new T.MeshBasicMaterial()}}, station=new Builder(),yard=new Builder();
  dressJunction(s,station);dressYard(yard);
  assert.equal(s.mats.frosted.color,s.mats.warm.color);
  assert.deepEqual(labels,Array.from({length:16},(_,i)=>String(i+1).padStart(2,'0')));
  const glass=station.geometry('frosted');
  assert.equal(glass.attributes.position.count,18*6);
  assert.ok(glass.attributes.uv.array.every(v=>v>=0&&v<=1));
  for(const b of [station,yard]) for(const key of b.parts.keys())finite(b.geometry(key));
  console.log('PASS station rack, shared lighting, glazing atlas, yard geometry');
}
{
  for(const k of ['steel','pBridge','concrete','wood','dark','snow','rock'])M[k]=new T.MeshStandardMaterial();
  W.mat={cliff:M.rock,ice:new T.MeshStandardMaterial()};
  W.sunDir=new T.Vector3(1,1,1);W.fogColor=new T.Color(.55,.6,.82);W.fogDensity=.007;
  const {grp,mid}=makeGorge(D),old=[...mid.children];
  const base=grp.children.find(o=>o.material===M.concrete);
  const lamps=dressCrossing(grp,mid,D,railFloor);
  assert.ok(new T.Box3().setFromObject(base).max.y<-.03);
  const banks=grp.children.filter(o=>o.name.startsWith('Ravine'));
  assert.equal(banks.length,2);
  for(const [j,o] of banks.entries()) {
    finite(o.geometry);
    o.onBeforeRender();
    assert.equal(o.material.uniforms.mist.value,W.fogDensity);
    const p=o.geometry.attributes.position;
    // Every fifth-metre sample on the straight edge shares its altitude
    // with the snow mesh, never with the -34 m ice surface.
    let checked=0;
    for(let i=0;i<p.count&&Math.abs(p.getZ(i)+90*j)<.001;i++){
      const x=p.getX(i);
      if(Math.abs(Math.round(x*120/620)-x*120/620)>.001)continue;
      const z=-D-90*j+(j?-.01:.01);
      assert.ok(Math.abs(p.getY(i)-railFloor(x,z))<.0001);checked++;
    }
    assert.equal(checked,121);
  }
  assert.deepEqual(mid.children.slice(0,old.length),old);
  const moving=mid.children.filter(o=>!old.includes(o));
  assert.ok(moving.some(o=>o.material===lamps));
  assert.ok(grp.children.some(o=>o.material===lamps));
  for(const obj of moving) {
    finite(obj.geometry);
    obj.geometry.computeBoundingBox();
    assert.ok(obj.geometry.boundingBox.min.z>=-15&&obj.geometry.boundingBox.max.z<=15);
  }
  mid.position.y=-31;grp.updateMatrixWorld(true);
  for(const obj of moving)assert.equal(obj.matrixWorld.elements[13],-31);
  assert.equal(grp.children.find(o=>o.material===lamps).matrixWorld.elements[13],0);
  console.log('PASS both bank rims, anchored piers, moving feeder trough and lamps');
}
let wind;
for(const zone of ['rail','yard','ridge']){
  const source=new T.MeshStandardMaterial({roughness:.54});
  let oldHook=0;
  source.onBeforeCompile=()=>{oldHook++};
  const s={
    root:new T.Group(),ground:source,mats:{bed:source,ground:source},
    boxes:[[1,-.2,2,3,4,4,'wood']],beam:{uniforms:{gain:{value:.53}}}
  };
  const ground=new T.Mesh(new T.PlaneGeometry(),source);
  s.root.add(ground);
  northernSnow(s,zone,[[-4,8,1]]);
  assert.notEqual(ground.material,source);
  assert.equal(source.normalScale.x,1);
  assert.equal(source.roughness,.54);
  const sh={...T.ShaderLib.standard,uniforms:{}};
  ground.material.onBeforeCompile(sh);
  assert.equal(oldHook,zone==='ridge'?1:0);
  assert.ok(sh.vertexShader.includes('vSite=position.xz;'));
  assert.ok(sh.fragmentShader.includes('texture2D(siteMask'));
  assert.ok(sh.fragmentShader.includes('totalEmissiveRadiance+='));
  const u=sh.uniforms;
  wind??=u.driftPattern.value;
  assert.equal(wind,u.driftPattern.value);
  const {data,width,height}=u.siteMask.value.image,r=u.siteRect.value;
  const sample=(x,z,c)=>
    data[(Math.floor((z-r.y)*r.w*height)*width+Math.floor((x-r.x)*r.z*width))*4+c];
  assert.ok(sample(2,3,0)>190);
  if(zone!=='ridge'){
    assert.ok(sample(.77,1,0)>120);
    assert.ok(sample(1.33,1,2)>110);
    assert.ok((zone==='rail'?sample(14.4,23,1):sample(-2.35,8,1))>190);
    const gain=zone==='rail'?s.lightSpill:s.beam.uniforms.gain;
    gain.value=0;assert.equal(u.spillPower.value,0);
    gain.value=.84;assert.equal(u.spillPower.value,.84);
  }else assert.equal(u.spillPower.value,0);
  console.log('PASS',zone,'snow, static contact and live lighting',width,height);
}
assert.deepEqual(G.boxes,originalBoxes);
console.log('PASS world collision list unchanged');
