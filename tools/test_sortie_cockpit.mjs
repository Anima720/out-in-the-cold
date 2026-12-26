// Geometry and instrument regression checks, independent of a WebGL context.
// The browser review covers actual text antialiasing, lighting and materials.
import assert from 'node:assert/strict';
import { THREE as T, G } from '../src/core.js';
import { createCockpit } from '../src/sortie-cockpit.js';
import { HSTATS } from '../src/hands.js';

function surface(){
  const text=[],ops=[];
  const gradient={addColorStop(){}};
  const c=new Proxy({
    text,ops,
    fillText(s,x,y){assert.ok(Number.isFinite(x)&&Number.isFinite(y));text.push(String(s));},
    measureText(s){return {width:s.length*24};},
    drawImage(img){text.push(...img.getContext('2d').text);},
    clearRect(){text.length=0;ops.length=0;},
    createLinearGradient(){return gradient;},
    createRadialGradient(){return gradient;},
    rotate(a){assert.ok(Number.isFinite(a));ops.push(['rotate',a]);},
    moveTo(x,y){assert.ok(Number.isFinite(x)&&Number.isFinite(y));ops.push(['move',x,y]);},
    arc(x,y,r){assert.ok([x,y,r].every(Number.isFinite));ops.push(['arc',x,y,r]);},
    fillRect(...args){assert.ok(args.every(Number.isFinite));ops.push(['fill',...args]);}
  },{
    get(target,key){return target[key]??(()=>{});}
  });
  return {getContext:()=>c};
}
globalThis.document={createElement:type=>{assert.equal(type,'canvas');return surface();}};
const game={...G},v=()=>new T.Vector3();
const cockpit=createCockpit();
const gripStats=HSTATS.filter(h=>h.tag.startsWith('carrier cockpit '));
assert.equal(gripStats.length,2);
// The gloves deform slightly against the grip. The trigger finger should
// land on the paddle and the thumb should sit outside its switch housing.
for(const h of gripStats)assert.ok(h.pen<=5,h.tag+' compression '+h.pen);
assert.ok(gripStats.find(h=>h.tag.endsWith('right grip')).aimD<1.5);
let scene,camera,draws=0,clears=0,ratio=16/9,throwFrame=false;
const renderer={
  autoClear:true,toneMapping:T.LinearToneMapping,toneMappingExposure:.91,
  getSize(out){return out.set(ratio*720,720);},
  clearDepth(){clears++;},
  render(s,c){
    assert.equal(this.autoClear,false);
    assert.equal(c.fov,78);assert.equal(c.aspect,ratio);
    assert.ok(c.position.lengthSq()===0&&c.getWorldDirection(v()).z===-1);
    scene=s;camera=c;
    scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);
    draws++;
    if(throwFrame)throw new Error('simulated renderer interruption');
  }
};
function restored(){
  assert.equal(renderer.autoClear,true);
  assert.equal(renderer.toneMapping,T.LinearToneMapping);
  assert.equal(renderer.toneMappingExposure,.91);
  assert.equal(draws,clears);
}
const data={
  time:0,dt:1/60,left:70,speed:80,alt:150,heading:360,pitch:-.231,bank:.62,
  throttle:.34,g:1,stickX:0,stickY:0,gun:560,rockets:18,bombs:6,weapon:0,
  targetX:.21,targetY:.37,hits:3,heat:.2,contacts:[{x:.476,y:.58},{x:-.66,y:-.137}]
};
const unchanged=structuredClone(data);
cockpit.render(renderer,data);restored();
assert.deepEqual(data,unchanged);assert.notEqual(scene,G.scene);assert.notEqual(camera,G.camera);
const find=name=>{const node=scene.getObjectByName(name);assert.ok(node,name);return node;};
const opaque=[],items=new Map();
const watch=obj=>{
  if(!obj||items.has(obj))return;
  items.set(obj,0);obj.addEventListener('dispose',()=>items.set(obj,items.get(obj)+1));
};
let meshes=0,triangles=0;
scene.traverse(o=>{
  if(o.isSprite){watch(o.material);watch(o.material.map);return;}
  if(!o.isMesh)return;
  meshes++;
  const g=o.geometry,m=o.material;
  for(const key of Object.keys(g.attributes))assert.ok(g.attributes[key].array.every(Number.isFinite),o.name+' '+key);
  triangles+=(g.index?.count??g.attributes.position.count)/3;
  if(!m.transparent)opaque.push(o);
  watch(g);watch(m);watch(m.map);
});
assert.ok(meshes<=55&&triangles<100000);
const hud=find('combiner symbology').material.map;
const shader={fragmentShader:T.ShaderLib.basic.fragmentShader};
find('combiner symbology').material.onBeforeCompile(shader);
assert.match(shader.fragmentShader,/vec2 px=vec2\(1\.32\/768\.0,1\.32\/512\.0\)/);
const mfd=find('mission displays').material.map;
const adi=find('attitude').material.map;
const hv=hud.image.getContext('2d'),mv=mfd.image.getContext('2d');
for(const s of ['000','80','150','M/S','M','1.0 G','34 %'])assert.ok(hv.text.includes(s),s);
assert.ok(hv.ops.some(o=>o[0]==='rotate'&&o[1]===-.62));
for(const s of ['1450 M','TRK 02','H 000','HIT 03','560','18','6','20%'])assert.ok(mv.text.includes(s),s);
function alignedHorizon(zoom){
  const focal=.707*(768/.804)*Math.tan(39*Math.PI/180)/Math.tan(zoom*39*Math.PI/180);
  const y=focal*Math.tan(data.pitch);
  assert.ok(hv.ops.some(([op,x,v])=>op==='move'&&x===37&&Math.abs(v-y)<1e-5));
}
alignedHorizon(1);
data.time+=.1;data.zoom=.69;data.weapon=2;
cockpit.render(renderer,data);
alignedHorizon(.69);
assert.ok(hv.ops.some(o=>o[0]==='arc'&&o[3]===29),'clearance around the bomb sight');
const control=find('stick gimbal'),lever=find('left grip');
const stickStart=control.rotation.z,leverStart=lever.position.z;
const rpm0=find('servo 0').rotation.z;
const radar=scene.getObjectByName('left radar repeater').getObjectByName('mission displays');
const stores=scene.getObjectByName('right stores management').getObjectByName('mission displays');
assert.equal(stores.material,radar.material);

const ray=new T.Raycaster(),point=new T.Vector3();
function visibleAt(o,x,y,z){
  const p=point.set(x,y,z).applyMatrix4(o.matrixWorld).project(camera);
  assert.ok(Math.abs(p.x)<1&&Math.abs(p.y)<1,'panel clipped at aspect '+ratio);
  ray.setFromCamera(p,camera);
  return ray.intersectObjects(opaque,false)[0];
}
const adiFace=find('attitude'),tempLamp=find('temperature caution'),altLamp=find('terrain caution');
const glows=altLamp.parent.children.filter(o=>o.isSprite);
assert.equal(glows.length,2);
assert.ok(glows.every(o=>o.visible&&o.material.opacity>0&&o.material.opacity<.1));
for(const x of [-.01,0,.01]){
  const hit=visibleAt(adiFace,x,.03,.033);
  assert.ok(hit?.object.name==='panel coat'&&hit.distance>point.unproject(camera).length(),
    'attitude indicator obscured at neutral');
}
const centreClear=()=>{
  for(const x of [-.19,0,.19])for(const y of [-.31,-.19,0,.16]){
    ray.setFromCamera({x,y},camera);
    const hit=ray.intersectObjects(opaque,false)[0];
    assert.ok(!hit,'blocked reticle '+hit?.object.name);
  }
};
function screenClear(screen){
  let passed=0;
  // Include the small labels near the four edges of each display.
  const values=[-.938,-.62,-.33,0,.33,.62,.938];
  for(const u of values)for(const v of values){
    const p=point.set(u*.122,v*.122,.0184).applyMatrix4(screen.matrixWorld).project(camera);
    assert.ok(Math.abs(p.x)<1&&Math.abs(p.y)<1,'display clipped at aspect '+ratio);
    ray.setFromCamera(p,camera);
    const hit=ray.intersectObjects(opaque,false)[0];
    assert.ok(hit?.object===screen,'display occluded at '+[ratio,u,v]+' by '+hit?.object.name);
    passed++;
  }
  return passed;
}
let probes=0;
for(const aspect of [16/9,4/3,1,9/16,390/844,21/9]){
  ratio=aspect;
  for(const sign of [-1,1]){
    data.time+=.12;
    Object.assign(data,{stickX:sign,stickY:sign,throttle:sign>0?1:0,bank:sign*1.07,
      pitch:sign*.89,g:5.3,alt:53,heat:.995,weapon:2,hits:12});
    cockpit.render(renderer,data);restored();
    centreClear();
    for(const lamp of [tempLamp,altLamp]){
      assert.equal(visibleAt(lamp,0,0,0)?.object,lamp,'master warning hidden by coaming');
    }
    probes+=screenClear(radar)+screenClear(stores);
    assert.ok(Math.sign(control.rotation.z)===-sign);
    assert.ok(Math.sign(control.rotation.x)===sign);
  }
}
assert.equal(probes,1176);
assert.notEqual(lever.position.z,leverStart);assert.notEqual(control.rotation.z,stickStart);
assert.notEqual(rpm0,find('servo 0').rotation.z);
assert.equal(find('temperature caution').material.color.getHex(),0xc24414);
assert.equal(find('terrain caution').material.color.getHex(),0xbc461c);
assert.ok(glows.every(o=>o.visible&&o.material.opacity>.18));
assert.ok(hv.text.includes('HOT')&&hv.text.includes('LOW ALT'));assert.ok(mv.text.includes('HIT 12'));

ratio=16/9;data.alt=290;data.heat=.21;
const baseline=[hud.version,mfd.version,adi.version];
let clashes=0;
for(let i=0;i<360;i++){
  data.time+=1/120;data.heading+=.31;data.stickY=Math.cos(i*.41);
  const h=hud.version,m=mfd.version;
  cockpit.render(renderer,data);
  if(hud.version!==h&&mfd.version!==m)clashes++;
}
const uploads=[hud.version,mfd.version,adi.version].map((n,i)=>n-baseline[i]);
assert.ok(uploads[0]>=80&&uploads[0]<107&&uploads[1]>35&&uploads[1]<53);
assert.equal(uploads[2],0,'steady attitude should stay resident');
assert.equal(clashes,0,'stagger HUD and radar refreshes at 120 Hz');
data.bank-=.04;data.time+=.05;
cockpit.render(renderer,data);assert.equal(adi.version,baseline[2]+1);
const moving=[hud.version,mfd.version,adi.version];
for(let j=0;j<30;j++){
  data.dt=1/30;data.time+=data.dt;data.bank-=.012;
  cockpit.render(renderer,data);
}
const at30=[hud.version,mfd.version,adi.version].map((v,i)=>v-moving[i]);
assert.deepEqual(at30,[30,15,30],'do not starve moving gauges at 30 fps');
data.time=0;data.heading=-2;data.weapon=1;
cockpit.render(renderer,data);
assert.ok(hv.text.includes('358'));assert.ok(!hv.text.includes('HOT'));
throwFrame=true;assert.throws(()=>cockpit.render(renderer,data),/interruption/);restored();
cockpit.dispose();cockpit.dispose();
assert.equal(scene.children.length,0);
for(const [obj,n] of items)assert.equal(n,1,'resource release '+obj.name);
const last=draws;cockpit.render(renderer,data);assert.equal(draws,last);
assert.deepEqual(G,game);
console.log('cockpit: optics, inputs, warnings, refresh cadence, state restoration and cleanup passed',
  {meshes,triangles,probes,uploads,at30});
