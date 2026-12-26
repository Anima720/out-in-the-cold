// Rule contracts. These tests do not require WebGL, a DOM or audio.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { existsSync } from 'node:fs';
import { read, save } from '../src/preferences.js';
const path = new URL('../src/survival-rules.js', import.meta.url);
const rules = existsSync(path) ? await import(path) : {};
const { wavePlan, createRun, advance, resolveEnemy, survivalBest, saveRecord, shopStatus, purchase, SHOP, callSupport, bestTarget } = rules;

test('the radar defense has a rules module independent of campaign scripting', () => {
  assert.equal(typeof wavePlan, 'function');
});
test('formations change, pressure increases and a long run stays within actor limits', () => {
  const rounds = Array.from({length:120}, (_,i) => wavePlan(i+1));
  assert.deepEqual(rounds.slice(0,5).map(w=>w.units.length), [5,8,10,13,15]);
  assert.equal(new Set(rounds.slice(0,5).map(w=>w.name)).size, 5);
  assert.deepEqual([...new Set(rounds[0].units.map(u=>u.lane))], ['north']);
  assert.ok(rounds[1].units.some(u=>u.lane==='west') && rounds[1].units.some(u=>u.lane==='east'));
  assert.ok(rounds[2].units.some(u=>u.role==='svd'));
  assert.ok(rounds[3].units.some(u=>u.role==='rpg'));
  assert.ok(rounds[4].units.some(u=>u.role==='jugg'));
  for (const [i,w] of rounds.entries()) {
    assert.ok(w.cap<=16 && w.cap>=4);
    assert.ok(w.units.length<90 && w.units.length>=w.cap);
    assert.ok(w.units.every(u=>u.gap>=.2 && u.gap<8));
    assert.ok(w.units.filter(u=>u.role==='jugg').length<=3);
    if (i) assert.ok(w.tempo>rounds[i-1].tempo);
  }
  assert.ok(rounds[8].units.length>rounds[2].units.length);
  assert.ok(rounds[8].cap>rounds[1].cap);
  assert.ok(rounds[30].units[0].gap<rounds[0].units[0].gap);
});
test('first contact waits for prep or Enter, kills count once, clear is paid once', () => {
  const s=createRun(), ids=[];
  const spawn=(u,id)=>ids.push(id);
  const start=s.money;
  advance(s,1,false,spawn);
  assert.equal(s.phase,'prepare');
  assert.equal(ids.length,0);
  advance(s,.01,true,spawn);
  assert.equal(s.wave,1);
  assert.equal(s.phase,'combat');
  for(let i=0;i<200;i++)advance(s,.05,false,spawn);
  assert.equal(ids.length,5);
  assert.equal(s.money,start);
  const first=resolveEnemy(s,ids[0],'kill');
  assert.ok(first>0);
  assert.equal(resolveEnemy(s,ids[0],'kill'),0);
  assert.equal(s.kills,1);
  const assist=resolveEnemy(s,ids[1],'support');
  assert.ok(assist>0 && assist<first);
  const before=s.money;
  resolveEnemy(s,ids[2],'retreat');
  assert.equal(s.money,before);
  assert.equal(s.kills,2);
  assert.equal(s.supportKills,1);
  for(const id of ids.slice(3))resolveEnemy(s,id,'kill');
  const earned=s.money;
  advance(s,.05,false,spawn);
  assert.equal(s.phase,'prepare');
  assert.equal(s.cleared,1);
  assert.ok(s.money>earned);
  const cleared=s.money;
  advance(s,.05,false,spawn);
  assert.equal(s.money,cleared);
  advance(s,.05,true,spawn);
  assert.equal(s.wave,2);
  assert.equal(resolveEnemy(s,ids[4],'kill'),0);
  assert.equal(s.money-start,s.earned);
});
test('no passive income or record for waiting out an entire enemy wave', () => {
  const s=createRun(), money=s.money;
  for (let i=0;i<1300;i++) {
    advance(s,.05,false,()=>{});
    for (const id of s.live.keys()) resolveEnemy(s,id,'retreat');
    if(s.phase==='prepare')assert.ok(s.timer<=9,'reset the opening timer when a wave withdraws in full');
  }
  assert.equal(s.cleared,0);
  assert.equal(s.money,money);
  assert.ok(s.wave<=1);
});
test('the live cap holds while reinforcements queue, even over 100 waves', () => {
  const s=createRun();
  let high=0, withheld=0, total=0;
  for (let i=0;i<140000 && s.cleared<100;i++) {
    advance(s,.05,true,()=>{total++;});
    assert.ok(s.live.size<=s.plan.cap);
    high=Math.max(high,s.live.size);
    if (s.live.size===s.plan.cap && s.sent<s.plan.units.length) withheld++;
    if (s.live.size && i%10===0) resolveEnemy(s,s.live.keys().next().value,'kill');
  }
  assert.equal(s.cleared,100);
  assert.equal(total,s.kills);
  assert.ok(high>=12 && high<=16 && withheld>3);
  assert.equal(s.live.size,0);
});
test('armor absorbs 70%, runs out and never generates health', () => {
  const s=createRun(); s.armor=10;
  assert.equal(s.absorb(10),3);
  assert.equal(s.armor,3);
  assert.equal(s.absorb(10),7);
  assert.equal(s.armor,0);
  assert.equal(s.absorb(10),10);
});
test('records are best completed runs, survive corrupt storage, and never touch checkpoints', () => {
  save('ck',6);
  save('survival_best','{');
  assert.deepEqual(survivalBest(),{wave:0,kills:0,time:0});
  save('survival_best','{"wave":9000000,"kills":"bad","time":null}');
  assert.deepEqual(survivalBest(),{wave:0,kills:0,time:0});
  const s=createRun(); s.wave=6; s.cleared=5; s.kills=67; s.time=211.9;
  assert.ok(saveRecord(s));
  assert.deepEqual(survivalBest(),{wave:5,kills:67,time:211});
  s.cleared=4; s.kills=200; s.time=800;
  assert.equal(saveRecord(s),false);
  assert.deepEqual(survivalBest(),{wave:5,kills:67,time:211});
  assert.equal(read('ck'),'6');
});

function stock() {
  return {
    player:{health:100}, weapon:{prim:'m4',launch:'rpg',st:{m4:{reserve:270},pistol:{reserve:56},rpg:{reserve:3}},nades:4,clay:3,ub:{reserve:3,def:{reserve:3}}},
    defs:{m4:{reserve:270},pistol:{reserve:56},rpg:{reserve:3}}
  };
}
test('store validates affordability and stock, preserves overfill and counts exact debits', () => {
  const s=createRun(), kit=stock(), w=kit.weapon, p=kit.player;
  const start=s.money;
  assert.equal(SHOP.length,7);
  assert.equal(purchase(s,0,kit),false);
  assert.equal(purchase(s,1,kit),false);
  assert.equal(purchase(s,2,kit),false);
  assert.equal(purchase(s,7,kit),false);
  assert.equal(s.money,start);
  s.money=20000;
  w.st.m4.reserve=299; w.st.pistol.reserve=15; w.st.rpg.reserve=0; w.ub.reserve=0;
  assert.ok(purchase(s,1,kit));
  assert.deepEqual([w.st.m4.reserve,w.st.pistol.reserve,w.st.rpg.reserve,w.ub.reserve],[299,56,3,3]);
  p.health=41; w.nades=1; w.clay=0;
  assert.ok(purchase(s,2,kit));
  assert.deepEqual([p.health,w.nades,w.clay],[100,4,3]);
  assert.ok(purchase(s,3,kit));
  assert.equal(s.armor,s.maxArmor);
  assert.equal(purchase(s,3,kit),false);
  const old=s.maxArmor;
  assert.ok(purchase(s,4,kit));
  assert.ok(s.maxArmor>old && s.armor===s.maxArmor);
  assert.ok(purchase(s,4,kit));
  assert.equal(purchase(s,4,kit),false);
  assert.equal(s.spent,20000-s.money);
  assert.equal(shopStatus(s,4,kit).ok,false);
});
test('support is stocked once, consumed only on dispatch and cannot be spammed', () => {
  const s=createRun(), kit=stock();
  s.money=10000;
  for(const n of [5,6,7]){
    assert.ok(purchase(s,n,kit));
    assert.equal(purchase(s,n,kit),false);
    assert.equal(callSupport(s,n,()=>true),false);
  }
  advance(s,.1,true,()=>{});
  for(const n of [5,6,7]){
    assert.equal(callSupport(s,n,()=>false),false);
    assert.ok(callSupport(s,n,()=>true));
    assert.ok(s.cool[n]>0);
    assert.equal(callSupport(s,n,()=>true),false);
    assert.equal(purchase(s,n,kit),false);
  }
  const before=s.money;
  for (let i=0;i<1400;i++)advance(s,.05,false,()=>{});
  assert.equal(s.money,before);
  assert.ok(purchase(s,7,kit));
  s.phase='dead';
  assert.equal(callSupport(s,7,()=>true),false);
  assert.equal(purchase(s,5,kit),false);
});
test('strike prefers a live marked contact, then the densest formation, ignoring the fallen', () => {
  const target=(x,z)=>({h:{alive:true,pos:{x,y:0,z}}});
  const a=target(2,-39),b=target(4,-42),c=target(2,-42),d=target(-32,-12);
  const group=[d,c,b,a];
  assert.equal(bestTarget(group,d),d);
  d.h.alive=false;
  assert.equal(bestTarget(group,d),c);
  for (const e of group)e.h.alive=false;
  assert.equal(bestTarget(group,null),null);
});
