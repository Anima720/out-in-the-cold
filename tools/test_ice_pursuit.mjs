// Run with node tools/test_ice_pursuit.mjs. Exercise the real mobile
// colliders, riders, attack tokens and helicopter in a headless convoy.
import '../src/combat.js';
import assert from 'node:assert/strict';
import { G, THREE as T, V3, mulberry32, reseed } from '../src/core.js';
import { DYN } from '../src/pacing.js';
import { TX, M } from '../src/mats.js';
import { P } from '../src/player.js';
import { initHumans, clearHumans } from '../src/humans.js';
import { HUD } from '../src/hud.js';
import { indoorScene } from '../src/indoor.js';
import { travelBlocked } from '../src/mobile-collision.js';
import { updateVehicles, clearVehicles, explodeAt } from '../src/vehicles.js';
import { TOK } from '../src/combat.js';
import { PURSUIT,IceSled,pace } from '../src/ice-pursuit.js';
import { spawnInterceptor } from '../src/ice-interceptor.js';
import { flyHind,hindAttack } from '../src/ice-pursuit-air.js';
import { COURSE,WINTER_END,winterRide,steerRide,crossHazard } from '../src/ice-course.js';
const ctx=new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)})},
  {get:(o,key)=>o[key]??(()=>({addColorStop(){}}))});
globalThis.document={createElement:()=>({getContext:()=>ctx})};
globalThis.window={};
G.scene=new T.Scene();G.camera=new T.PerspectiveCamera();
G.state='play';G.lvl=40;G.groundFn=()=>0;G.coldRoad={riding:true};
const noop=()=>{};
let blasts=0,bullets=0;
G.fx=new Proxy({alpha:{spawn:noop},add:{spawn:noop},explosion:()=>blasts++,tracer:()=>bullets++},
  {get:(o,key)=>o[key]??noop});
TX.camoRU=TX.camoUS={map:null,normalMap:null,orm:null};
M.pWhite=new T.MeshStandardMaterial();
initHumans();
HUD.toast=noop;
P.pos.set(0,3,1);P.eye.set(0,4.72,1);P.chest.set(0,4.26,1);P.alive=true;


const tower=COURSE.find(h=>h.type==='pylon').at;
assert.deepEqual(PURSUIT.filter(e=>e.line).map(e=>[e.at,e.side,e.line]),[
  [92,-1,'GRIN_02'],[288,1,'TRUCK_02'],[900,-1,'TRUCK_07'],
  [1551,-1,'GRIN_06'],[1905,undefined,'TRUCK_03'],
]);
assert.ok(PURSUIT.every((e,i)=>!i||e.at>=PURSUIT[i-1].at));
assert.equal(PURSUIT.filter(e=>e.kind==='sled').length,24);
assert.equal(PURSUIT.filter(e=>e.kind==='suv').length,4);

// Ensure distant rider details return while the same crew is live.
{
  const event=PURSUIT.find(e=>e.entry==='front'&&!e.outer);
  const rider=()=>({av:{detail:new T.Object3D()}});
  const v={event,side:event.side,pos:V3(),vel:V3(),driver:rider(),gunner:rider()};
  for(const [scale,age,visible] of [[.84,0,false],[1,0,true],[.84,0,false],[.84,121,true]]){
    DYN.s=scale;
    pace(v,event.at+age,.033);
    for(const h of [v.driver,v.gunner])assert.equal(h.av.detail.layers.isEnabled(0),visible);
  }
  DYN.s=1;
}

function drive(half,dt,mode,seed,difficulty='veteran'){
  G.setDiff(difficulty);
  DYN.s=difficulty==='recruit'?.84:1;
  Math.random=mulberry32(seed);reseed(seed);
  clearVehicles();clearHumans();G.resetCombat();
  const ride=winterRide(half);
  let i=PURSUIT.findIndex(e=>e.at>ride.start),hind,peak=0,lowest=100,gap=99;
  let passed=0,towerAt=0,airZ=-Infinity,airMin=Infinity,vehicles=0;
  const active=[];
  let peakX=0,peakZ=0;
  P.alive=true;P.health=100;P.lastHit=-100;G.s=ride.start;G.t=0;blasts=bullets=0;
  const lanes=[-1,1,0,0,-1,0,-1,1,1,-1,1,0];
  while(G.s<WINTER_END){
    // Slow on two stretches to exercise the same pass at different speeds.
    G.v=(G.s>1250&&G.s<1310||G.s>2232&&G.s<2307)?15:G.s>2670?21:G.s>1880?26:23.2;
    G.frame++;G.t+=dt;G.dt=dt;G.s+=G.v*dt;
    const lane=lanes[ride.next]??0;
    steerRide(ride,Math.sign(lane-ride.lane),dt);
    P.eye.x=P.pos.x=P.chest.x=ride.x;
    G.camera.position.copy(P.eye);
    while(i<PURSUIT.length&&PURSUIT[i].at<=G.s){
      const e=PURSUIT[i++];
      if(e.kind==='sled')new IceSled(e);
      if(e.kind==='suv'){
        const car=spawnInterceptor(e.side,n=>ride.hp-=n,e);
        indoorScene(car.group);
        active.push(car);
      }
      if(e.kind==='hind'){
        hind=flyHind();assert.equal(hind.hp,hind.maxHp,'damaged engine on entry');
      }
      if(e.kind==='blast')explodeAt(V3(e.side*12.2,1.62,-45),1.51,8,0,{wind:1});
      if(e.entry)vehicles++;
    }
    for(const v of active){
      v.update(dt,G.s,ride.x);
      if(v.towerHit&&!towerAt){
        towerAt=G.s;
        assert.ok(v.rig.burnt.size);
        for(const [paint,burnt] of v.rig.burnt){
          assert.equal(burnt.customProgramCacheKey(),paint.customProgramCacheKey());
          assert.equal(burnt.onBeforeCompile,paint.onBeforeCompile);
        }
      }
    }
    hindAttack(hind,ride,G.s,dt);
    if(P.alive&&G.t-P.lastHit>G.diff.regenDelay)P.health=Math.min(100,P.health+G.diff.regen*dt);
    const h=COURSE[ride.next];
    if(h&&G.s-h.at>=-4.41){
      const hit=crossHazard(ride,h,h.type==='barricade');
      if(hit==='impact')ride.hp-=h.cost;
      ride.next++;
    }
    updateVehicles(dt);
    for(const h of G.humans)h.update(dt);
    lowest=Math.min(lowest,P.health);
    peak=Math.max(peak,G.sleds.length);
    if(hind?.visible&&!hind.disengaged){
      airZ=Math.max(airZ,hind.pos.z);airMin=Math.min(airMin,hind.pos.y);
      assert.ok(hind.inside.length,'missing helicopter interior');
      if(G.s<1940)assert.ok(hind.inside.every(o=>o.visible===(DYN.s===1)));
      if(hind.pos.lengthSq()<70**2)assert.ok(hind.inside.every(o=>o.visible));
      if(mode==='drivers'&&G.s>2120)hind.hurt(110);
    }
    for(const v of G.sleds){
      const age=G.s-v.event.at;
      if(!v.dead){peakX=Math.max(peakX,Math.abs(v.vel.x));peakZ=Math.max(peakZ,v.vel.z/G.v);}
      if(mode==='wrecks'&&age>(v.event.at*seed%157)+34&&!v.dead)v.hurt(600);
      if(mode==='drivers'&&age>86&&v.side===-1&&!v.dead)v.driver.hurt(800,V3(0,.2,-1),'torso',0);
      if(v.passed&&!v.counted){v.counted=true;passed++;}
      assert.ok(!travelBlocked(v),'contact at '+G.s+' for '+v.event.at);
      assert.ok(v.dead||Math.abs(v.pos.x)>=8&&Math.abs(v.pos.x)<12.65);
      if(v.side===1)assert.ok(Math.abs(G.s-v.pos.z-tower)>=3,'crossed the fallen pylon');
      for(const o of G.sleds)if(o!==v&&o.side===v.side&&Math.abs(o.pos.z-v.pos.z)<4){
        gap=Math.min(gap,Math.abs(o.pos.x-v.pos.x));
      }
    }
  }
  assert.equal(vehicles,half?13:28);
  assert.ok(peak<=5&&peak>=3);
  assert.ok(lowest>0&&ride.hp>0&&bullets>40&&blasts>=4);
  assert.equal(ride.missed,0);
  assert.ok(peakX<3.61&&peakZ<1,'lateral teleport or reversed direction');
  assert.ok(gap>3,'insufficient room during an overtake');
  assert.ok(G.humans.every(h=>!h.alive),'orphaned crew');
  assert.ok(!G.sleds.length&&!G.hind&&!G.rockets.length&&!TOK.n);
  if(mode==='drivers'){
    assert.ok(hind.disengaged&&airZ<0,'damaged gunship should break off early');
  }else{
    assert.ok(airZ>13&&airMin>11&&airMin<16,'missed the low pass');
    assert.equal(hind.pass,6);
  }
  if(mode==='convoy'){
    assert.equal(passed,half?8:16);
    assert.ok(towerAt>1617&&towerAt<1631,'pylon impact timing');
    assert.ok(ride.hp>=84&&ride.hp<100);
  }
  console.log('PASS',difficulty,half?'checkpoint':'full run',mode,'passes',passed,
    'peak vehicles',peak,'closest pair',gap.toFixed(2),'minimum health',lowest.toFixed(1));
}

drive(false,.05,'convoy',546);
drive(true,.029,'convoy',155,'recruit');
drive(false,.035,'wrecks',35);
drive(false,.055,'wrecks',41);
drive(true,.047,'drivers',10);
clearVehicles();clearHumans();
assert.equal(G.humans.length,0);
