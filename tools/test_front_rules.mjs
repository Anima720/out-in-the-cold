import assert from 'node:assert/strict';
import { createRun, wavePlan, advance, resolveEnemy, saveRecord, survivalBest, shopStatus,
  purchase, useSupply, callSupport } from '../src/survival-rules.js';
import { bindAirBreak } from '../src/storm-front.js';

const kit={player:{health:39},weapon:{prim:'m4',st:{m4:{reserve:0}},clay:0,nades:0},defs:{m4:{reserve:90}}};
const waves=Array.from({length:25},(_,i)=>wavePlan(i+1));
assert.equal(waves.reduce((n,w)=>n+w.units.length,0),691);
assert.deepEqual([10,15,20,25].map(i=>waves[i-1].name),['钢铁洪流','白色风暴','无线电静默','最后防线']);
assert.equal(waves.at(-1).units.length,84);
const run=createRun('veteran');
Object.assign(run,{wave:24,cleared:24,plan:waves.at(-1),timer:20});
run.stock[9]=true;
assert.ok(callSupport(run,9,()=>true));
for(let t=0;t<320;t++){
  advance(run,.1,false,()=>assert.fail('premature assault'));
  bindAirBreak(run,true);
}
assert.equal(run.timer,20);
advance(run,1,false,()=>assert.fail('no return grace'));
bindAirBreak(run,false);
assert.equal(run.timer,19);
let last;
advance(run,.05,true,(unit,id)=>last=id);
assert.equal(run.phase,'combat');
assert.equal(run.wave,25);
assert.equal(resolveEnemy(run,last,'retreat'),0);
assert.equal(run.live.size,1);

for(const [diff,cool] of [['recruit',1.5],['veteran',4],['hardcore',7]]){
  const s=createRun(diff);
  s.money=1800;
  assert.ok(purchase(s,3,kit));
  assert.equal(s.armor,80);
  advance(s,.1,true,()=>{});
  const before=[s.money,s.spent];
  kit.player.health=39;
  assert.ok(purchase(s,2,kit));
  assert.ok(!purchase(s,2,kit));
  assert.equal(useSupply(s,kit,.7),'using');
  assert.equal(kit.player.health,39);
  s.absorb(1);
  assert.equal(useSupply(s,kit,1),'interrupted');
  assert.equal(useSupply(s,kit,.1),undefined);
  assert.deepEqual([s.money,s.spent],before);
  assert.ok(purchase(s,2,kit));
  assert.equal(useSupply(s,kit,.2,true),'interrupted');
  assert.deepEqual([s.money,s.spent],before);
  s.facility={online:part=>part!=='med'};
  assert.ok(purchase(s,2,kit));
  assert.equal(useSupply(s,kit,1.6),'using');
  assert.equal(useSupply(s,kit,1),'done');
  assert.equal(kit.player.health,100);
  assert.equal(s.treatUntil,s.time+cool);
  assert.ok(!shopStatus(s,3,kit).ok);
  s.time+=cool;
  assert.ok(shopStatus(s,3,kit).ok);
}

const record=(difficulty,cleared,kills,time)=>saveRecord({difficulty,cleared,kills,time});
assert.ok(record(undefined,16,400,200));
assert.equal(survivalBest('recruit').wave,0);
assert.ok(record('recruit',12,250,180));
assert.equal(survivalBest().wave,16);
assert.ok(record('veteran',25,691,922));
assert.ok(!record('veteran',25,691,930));
assert.ok(record('veteran',25,691,901));
assert.equal(survivalBest('veteran').time,901);
assert.equal(survivalBest().time,901);
assert.equal(survivalBest('recruit').wave,12);
console.log('PASS front operations, final assembly, interrupted purchases and difficulty records');
