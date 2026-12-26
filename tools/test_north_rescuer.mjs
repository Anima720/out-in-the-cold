// Test both arrival paths and the actual skinned clothing without a GPU.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
import { G, THREE, V3 } from '../src/core.js';
import { AV, initAvatars } from '../src/avatars.js';
import { rescueGear } from '../src/rescue-gear.js';
import { workLayer, workerExpression } from '../src/worker-face.js';

globalThis.Image=class {};
globalThis.window={__AV:{}};
for (const name of ['mm01','mm03','mm04']) {
  const mesh=readFileSync(new URL('../assets/avatars/'+name+'.json',import.meta.url),'utf8');
  window.__AV[name]={mesh};
}
assert.ok(initAvatars());
const {mm01,mm03,mm04}=AV.models;
const work=workLayer(mm01,false), face=new THREE.SkinnedMesh(work);
const coat=rescueGear(mm01,false,true);
assert.notEqual(coat,rescueGear(mm03,false));
assert.notEqual(coat,rescueGear(mm04,true));
assert.equal(coat,rescueGear(mm01,false,true));
for (const geo of [work,coat]) {
  for(const attr of Object.values(geo.attributes)) assert.ok(attr.array.every(Number.isFinite));
  for(const i of geo.index.array) assert.ok(i<geo.attributes.position.count);
}
const jaw=work.morphAttributes.position[1];
let down=0,up=0;
for(let i=0;i<jaw.count;i++) {
  down=Math.min(down,jaw.getY(i));up=Math.max(up,jaw.getY(i));
}
assert.ok(down<-.011 && up>.001);
for(const actor of [mm01,mm03,mm04]) {
  const g=workLayer(actor,actor===mm04);
  const {region,uv}=g.attributes;
  const [blink,mandible,look,round,wide]=g.morphAttributes.position;
  const shells=[0,0,0];
  // Probe tooth edges and the tongue across the centre of each island.
  // A tip below the lip line must still be rigidly attached to its arch.
  for(let i=0;i<region.count;i++) {
    if(region.getX(i)!==4)continue;
    const u=uv.getX(i)*2048, v=(1-uv.getY(i))*2048;
    if(v<811 || v>851)continue;
    const k=u>1134&&u<1166?0:u>1026&&u<1059?1:u>1066&&u<1122?2:-1;
    if(k<0)continue;
    const w=[0,1,.65][k];
    assert.ok(Math.abs(mandible.getY(i)+.0124*w)<1e-8);
    assert.ok(Math.abs(mandible.getZ(i)+.0032*w)<1e-8);
    // Rounded vowels close the lower arch slightly as a rigid unit.
    assert.ok(Math.abs(round.getY(i)-.0011*w)<1e-8);
    assert.ok(Math.abs(round.getX(i))+Math.abs(round.getZ(i))<1e-8);
    for(const m of [blink,look,wide])
      assert.ok(Math.abs(m.getX(i))+Math.abs(m.getY(i))+Math.abs(m.getZ(i))<1e-8);
    shells[k]++;
  }
  assert.ok(shells.every(n=>n>3),actor.name);
  console.log('PASS',actor.name,'upper, lower, tongue samples',shells);
}
workerExpression(face,false,{open:.71,wide:.2,round:.52},true);
assert.equal(face.morphTargetInfluences[1],.71);
workerExpression(face,false,null,true);
assert.equal(face.morphTargetInfluences[1],0);
console.log('PASS rescue uniform',coat.index.count/3,'triangles, facial travel',((up-down)*1000).toFixed(2),'mm');

const nop=()=>{}, P={pos:V3(.79,0,-39.28)}, calls=[];
globalThis.gateFixture={
  P,HUD:new Proxy({},{get:()=>nop}),LAND:{truck:V3(.8,1.2,-41.8)},
  FX:{smoke:nop},A:{},WP:{},key:()=>false,hit:()=>false,playVO:(id,radio,actor)=>{calls.push({id,radio,actor});return 1},
  Human:class {
    pos=V3();vel=V3();aim=V3();crouch=0;
    constructor(f,opts){Object.assign(this,opts)}
  }
};
for(const k of 'play musicMode playAccent choiceProgress dial labelLine slide readPage clearInput save'.split(' '))gateFixture[k]=nop;
const real=new Set(['core','north-crew','north-yard','north-action','north-script']);
const hooks=registerHooks({load(url,ctx,next){
  if(url.startsWith(new URL('../src/',import.meta.url).href)&&!real.has(url.split('/').at(-1).split('.')[0]))
    return {shortCircuit:true,format:'module',source:'export const {'+Object.keys(gateFixture).join(',')+'}=globalThis.gateFixture'};
  return next(url,ctx);
}});
const {startYard,yardStep}=await import('../src/north-yard.js');
const {dialogue}=await import('../src/north-action.js');
hooks.deregister();
for(const hz of [30,60,120]) for(const step of ['escort1','escort2']) {
  const n=G.north={zone:'yard',lines:[],history:[],subtitle:0};
  startYard(n,step,{door:{position:{}},gate:{}});
  calls.length=0;
  const d=n.driver.h, p=d.pos;
  assert.equal(d.name,'RESCUER'); assert.equal(d.head,'head_truck');
  assert.ok(d.invuln&&d.noCrowd&&d.noWeapon);
  let gap=100, height=0,reach=0,turn=0;
  const dt=1/hz;
  for(let i=0;i<26*hz;i++) {
    G.t+=dt;n.elapsed+=dt;
    dialogue(dt); yardStep(n,dt);
    for(const a of [n.anya,n.kolya])if(!a.h.hidden)gap=Math.min(gap,p.distanceTo(a.h.pos));
    assert.ok(Math.hypot(p.x-1.9,p.z+41.955)>.48);
    assert.ok(p.z+42.13>.52);
    assert.ok(d.grips.L.distanceTo(p)<1.9&&d.grips.R.distanceTo(p)<1.9);
    height=Math.max(height,d.grips.L.y);
    if(n.arrived) {
      reach=Math.max(reach,p.distanceTo(d.grips.R));
      turn=Math.max(turn,d.aim.x*-1);
    }
  }
  const local=calls.filter(c=>c.actor===d);
  assert.equal(local.length,1);
  assert.equal(local[0].id,step==='escort1'?'N_Y28':'N_Y27');
  assert.equal(local[0].radio,false);
  assert.ok(gap>.9 && height>1.52 && reach>1.2 && turn>.48);
  assert.equal(n.phase,'escort');assert.ok(n.arrived);
  console.log('PASS',hz,step,'min spacing',gap.toFixed(3),'wave height',height.toFixed(3));
}
