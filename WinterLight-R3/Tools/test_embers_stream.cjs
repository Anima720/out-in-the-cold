// R2 lifecycle parity without a GPU. Execute the real pool / effect classes
// against a stationary test floor. The shot and camera QA is test_embers.py.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'../Origin'),T=require(path.join(root,'node_modules/three'));
const read=name=>fs.readFileSync(path.join(root,'src',name+'.js'),'utf8').replace(/\r/g,'');
const edits={};require('./embers.cjs')(edits);
const scrub=s=>s.replace(/^import .*?;$/gm,'').replace(/^export /gm,'');
function setup(patched){
 let text=read('fx');
 if(patched)for(const [a,b] of edits['fx.js']){
  assert.equal(text.split(a).length,2,a);text=text.replace(a,()=>b);
 }
 const body=scrub(text);
 const streak=scrub(read('streaks'));
 const core=scrub(read('core'));
 const random=core.slice(core.indexOf('function mulberry32('),core.indexOf('let _r ='));
 const G={scene:{},sunI:1,camera:new T.PerspectiveCamera(),renderer:{domElement:{height:1080}},
   groundFn:()=>0,crosswind:.28,v:0,lvl:5,quality:'medium'};
 const init=new Function('THREE','G','frostView',random+
 'const Streaks=(()=>{'+streak+';return Streaks;})();\n'+
 'const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),groundY=()=>0,indoorAt=()=>0,updateBlood=()=>{},clearBlood=()=>{};\n'+body+
 '\nreturn {FX,Pool,Streaks,updateFX,clearFX,field:typeof impactClusters==="function"?impactClusters():null};');
 const r=init(T,G,{steady:true}),F=r.FX;
 F.fragments=r.field;
 F.streaks=new r.Streaks();F.alpha=new r.Pool(2400,T.NormalBlending,null);F.add=new r.Pool(1800,T.AdditiveBlending,null);
 F.wave={age:1};F.decalMesh=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshStandardMaterial(),320);
 F.decalCell=new T.InstancedBufferAttribute(new Float32Array(320),1);
 F.debrisMesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial(),220);
 F.debrisMesh.setColorAt(0,new T.Color());F.debris=[];
 F.lights=Array.from({length:3},()=>({l:new T.PointLight(),t:1,max:.05,I:0,wind:0}));
 r.clearFX();
 return {G,...r};
}
function compare(a,b){
 const eq=(x,y)=>assert.deepEqual(x,y);
 eq(a.decalN,b.decalN);eq(a.decalCount,b.decalCount);eq(a.decalCell.array,b.decalCell.array);
 eq(a.decalMesh.instanceMatrix.array,b.decalMesh.instanceMatrix.array);
 eq(a.debrisMesh.count,b.debrisMesh.count);
 eq(a.debrisMesh.instanceMatrix.array,b.debrisMesh.instanceMatrix.array);
 eq(a.debrisMesh.instanceColor.array,b.debrisMesh.instanceColor.array);
 for(const k of ['add','alpha','streaks']){
  eq(a[k].geo.instanceCount,b[k].geo.instanceCount);
  for(let i=0;i<a[k].upload.length;i++)eq(a[k].upload[i].array,b[k].upload[i].array);
 }
 for(let j=0;j<3;j++){
  eq(a.lights[j].l.intensity,b.lights[j].l.intensity);
  eq(a.lights[j].l.position,b.lights[j].l.position);
 }
}
const a=setup(false),b=setup(true),kinds=['snow','metal','rock','wood','gravel','concrete','ore','ice','soft','webbing'];
const up=new T.Vector3(0,1,0),wall=new T.Vector3(0,0,1),point=new T.Vector3();
const random=Math.random;
try{
 Math.random=()=>{throw Error('Main random stream used by the impact fixture')};
 for(const [quality,limit] of [['low',8],['medium',16],['high',24]]){
  for(const e of [a,b]){e.clearFX();e.G.quality=quality;}
  for(let i=0;i<545;i++){
   const mat=kinds[i%kinds.length],n=['snow','ice','gravel'].includes(mat)?up:wall;
   point.set(.34*Math.cos(i),n===up?0:.7,-2);
   for(const e of [a,b]){
    e.FX.impact(point,n,mat);
    if(n===wall&&mat!=='soft'&&mat!=='webbing')e.FX.decal(point,n,.09,mat);
    if(i%7===0)e.updateFX(1/90);
   }
   if(i%37===0)compare(a.FX,b.FX);
  }
  compare(a.FX,b.FX);
  assert.equal(b.field.n,limit);
  assert.ok(b.field.rows.every(Number.isFinite));
  for(let i=0;i<235;i++){a.updateFX(.02);b.updateFX(.02)}
  compare(a.FX,b.FX);
  assert.equal(b.field.n,0);
  assert.equal(b.FX.alpha.n,0);
  assert.equal(b.FX.decalMesh.count,320);
  console.log('PASS',quality,limit,'clusters; full and retired R2 pools match');
 }
}finally{Math.random=random}

// Exercise the actual radio rack block declarations. This is a read-only
// display adjustment: the input point and scene builder arguments must
// remain identical, including nearby controls which occlude the mark.
const rack=read('relay');
function radioFixture(patched){
 let source=rack;
 if(patched)for(const [old,patch] of edits['relay.js']){
   assert.equal(source.split(old).length,2,old);source=source.replace(old,()=>patch);
 }
 const start=source.indexOf(patched?'const rackPanel=':'for(const z of [1.4,2.2,3.0])');
 const end=source.indexOf('const plan=canvasTex(',start);
 assert.ok(start>0&&end>start);
 const captured=[],root={visible:true};
 new Function('G','root','b','block','cable',source.slice(start,end))(
   {fx:b.FX},root,null,(...args)=>captured.push(args),()=>{});
 return {root,captured};
}
const oldRack=radioFixture(false),newRack=radioFixture(true);
assert.deepEqual(oldRack.captured,newRack.captured);
const n=new T.Vector3(1,0,0);
for(const [y,z,plane] of [[1.505,2.06765,-6.728],[1.63,2.2,-6.8055],[.95,2.54,-6.723],[1.5,4,-6.841]]){
 const p=new T.Vector3(-6.85,y,z),copy=p.clone();
 const expected=()=>assert.ok(Math.abs(p.x+.009+b.field.relief(p,n,'metal')-plane)<1e-6);
 expected();
 for(const mat of ['wood','rock','ice'])assert.equal(b.field.relief(p,n,mat),0);
 assert.equal(b.field.relief(p,wall,'metal'),0);
 assert.equal(b.field.relief(p.clone().addScaledVector(n,.32),n,'metal'),0);
 newRack.root.visible=false;assert.equal(b.field.relief(p,n,'metal'),0);newRack.root.visible=true;
 b.G.coldRoad={riding:true};assert.equal(b.field.relief(p,n,'metal'),0);b.G.coldRoad=null;
 const slot=b.FX.decalN;
 b.FX.decal(p,n,.09,'metal');
 assert.ok(Math.abs(b.FX.decalMesh.instanceMatrix.array[slot*16+12]-plane)<1e-6);
 assert.deepEqual(p,copy);
}
console.log('PASS radio cabinet meshes identical, front, rail, rear, distractors, scene changes and original contact point');

