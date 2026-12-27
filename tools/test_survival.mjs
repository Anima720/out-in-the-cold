// Rule contracts. These tests do not require WebGL, a DOM or audio.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { existsSync } from 'node:fs';
import { read, save } from '../src/preferences.js';
const path = new URL('../src/survival-rules.js', import.meta.url);
const rules = existsSync(path) ? await import(path) : {};
const { wavePlan, createRun, advance, resolveEnemy, survivalBest, saveRecord, shopStatus, purchase, SHOP, callSupport, bestTarget, fieldCount } = rules;

test('the radar defense has a rules module independent of campaign scripting', () => {
  assert.equal(typeof wavePlan, 'function');
});
test('formations change, pressure increases and a long run stays within actor limits', () => {
  const rounds = Array.from({length:120}, (_,i) => wavePlan(i+1));
  assert.deepEqual(rounds.slice(0,5).map(w=>w.units.filter(u=>!u.vehicle).length), [5,8,10,13,15]);
  assert.deepEqual(rounds.slice(0,5).map(w=>w.units.length), [5,9,11,14,16]);
  assert.deepEqual(rounds.slice(0,5).map(w=>w.units.filter(u=>u.vehicle).map(u=>u.role)),
    [[],['suv'],['truck'],['btr'],['hind']]);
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
    const vehicles=w.units.filter(u=>u.vehicle);
    const n=i+1;
    assert.equal(vehicles.length,n===25?6:n===1?0:n>=8&&(n%2===0||n%5===0)?2:1);
    for(const v of vehicles){
      assert.equal(v.bounty,{suv:75,truck:90,btr:230,hind:260}[v.role]);
      if(v.role==='truck'||v.role==='suv'){
        const at=w.units.indexOf(v);
        const crew=w.units.slice(at+1,at+3);
        assert.equal(crew.length,2);
        assert.ok(crew.every(u=>!u.vehicle&&['smg','ak','ak12','saiga'].includes(u.role)),
          'light transport lacks dismounts in wave '+n);
      }
    }
    if (i) assert.ok(w.tempo>rounds[i-1].tempo);
  }
  assert.ok(rounds[8].units.length>rounds[2].units.length);
  assert.ok(rounds[8].cap>rounds[1].cap);
  assert.ok(rounds[30].units.find(u=>!u.vehicle).gap<rounds[0].units[0].gap);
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
  // The previous 80% rule accepted four out of five. No remaining
  // contact can time out or disappear on the Enter shortcut.
  for(let i=0;i<150;i++)advance(s,1,true,spawn);
  assert.equal(s.cleared,0);assert.equal(s.phase,'combat');
  assert.equal(s.live.size,1);assert.ok(s.live.has(ids[2]));assert.equal(s.bonus,0);
  resolveEnemy(s,ids[2],'kill');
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
    if(s.phase==='prepare')assert.equal(s.wave,0);
  }
  assert.equal(s.cleared,0);
  assert.equal(s.money,money);
  assert.equal(s.wave,1);assert.equal(s.live.size,5);assert.equal(s.phase,'combat');
});
test('neither a stale removal nor a long delay may end the 25th wave at 83/84',()=>{
  const s=createRun();s.cleared=24;s.plan=wavePlan(25);
  const goal=s.plan.units.length;
  assert.equal(goal,84);
  for(let i=0;i<goal;i++){
    advance(s,5,true,(_,id)=>{if(id<goal)resolveEnemy(s,id,'kill');});
  }
  const cost=s.money,last=s.live.get(goal);
  assert.ok(last);assert.equal(s.waveKills,83);
  for(const cause of ['retreat','removed','expired',undefined]){
    assert.equal(resolveEnemy(s,goal,cause),0);
    advance(s,150,true,()=>assert.fail('extra dispatch'));
    assert.equal(s.live.size,1);assert.equal(s.cleared,24);
  }
  s.live.clear();
  advance(s,1,true,()=>assert.fail('extra dispatch'));
  assert.equal(s.phase,'combat');assert.equal(s.money,cost);
  s.live.set(goal,last);resolveEnemy(s,goal,'support');
  advance(s,.1,false,()=>{});
  assert.equal(s.phase,'victory');assert.equal(s.waveKills,84);
  assert.equal(s.supportKills,1);assert.equal(s.cleared,25);
});
test('vehicle and driver share one bounty, including half credit for an assisted SUV kill',()=>{
  const s=createRun();
  let expected=s.money;
  for(let n=1;n<=5;n++){
    const plan=s.plan;
    assert.equal(s.cleared,n-1);
    for(let i=0;i<1000&&s.cleared<n;i++){
      advance(s,.05,true,(unit,id)=>{
        const cash=unit.bounty*(unit.vehicle ? .5 : 1);
        assert.equal(resolveEnemy(s,id,unit.vehicle?'support':'kill'),cash);
        assert.equal(resolveEnemy(s,id,'kill'),0);
        expected+=cash;
      });
    }
    expected+=plan.bonus;
    assert.equal(s.cleared,n);
    assert.equal(s.supportKills,n-1);
    assert.equal(s.serial,s.kills);
    assert.equal(s.money,expected);
    if(n===2)assert.equal(s.money%1,.5);
  }
});
test('the live cap holds through a double-strength finale and no wave 26 can start', () => {
  const s=createRun();
  let high=0, withheld=0, total=0;
  for (let i=0;i<140000 && s.cleared<25;i++) {
    advance(s,.05,true,()=>{total++;});
    assert.ok(s.live.size<=s.plan.cap);
    high=Math.max(high,s.live.size);
    if (s.live.size===s.plan.cap && s.sent<s.plan.units.length) withheld++;
    if (s.live.size && i%19===0) resolveEnemy(s,s.live.keys().next().value,'kill');
  }
  assert.equal(s.cleared,25);
  assert.equal(s.phase,'victory');
  assert.equal(s.plan.units.length,84);
  assert.ok(s.plan.units.length>2*wavePlan(24).units.length);
  const t=s.time;
  advance(s,100,true,()=>assert.fail('post-victory dispatch'));
  assert.equal(s.time,t);assert.equal(s.phase,'victory');
  assert.equal(purchase(s,6,stock()),false);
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
  assert.equal(SHOP.length,15);
  assert.deepEqual(SHOP.map(o=>o.id),[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15]);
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
test('airstrikes are stocked once, consumed only on dispatch and cannot be spammed', () => {
  const s=createRun(), kit=stock();
  s.money=10000;
  assert.ok(purchase(s,5,kit));
  assert.equal(purchase(s,5,kit),false);
  assert.equal(callSupport(s,5,()=>true),false);
  advance(s,.1,true,()=>{});
  assert.equal(callSupport(s,5,()=>false),false);
  assert.ok(callSupport(s,5,()=>true));
  assert.equal(s.cool[5],30);
  assert.equal(callSupport(s,5,()=>true),false);
  assert.equal(purchase(s,5,kit),false);
  const before=s.money;
  for (let i=0;i<1400;i++)advance(s,.05,false,()=>{});
  assert.equal(s.money,before);
  assert.ok(purchase(s,5,kit));
  s.phase='dead';
  assert.equal(callSupport(s,5,()=>true),false);
  assert.equal(purchase(s,5,kit),false);
});
test('an escort can launch during preparation and reserves its slot until the wreck is clear',()=>{
  const kit=stock(),s=createRun(),item=SHOP[6];
  assert.equal(item.price,900);assert.equal(item.duration,undefined);assert.equal(item.cooldown,0);
  s.money=2700;s.wing={heloActive:false,helo:null};
  assert.ok(purchase(s,7,kit));assert.equal(purchase(s,7,kit),false);
  const time=s.timer;
  assert.equal(callSupport(s,7,()=>false),false);assert.ok(s.stock[7]);
  const launch=()=>{s.wing.heloActive=true;s.wing.helo={hp:1600};return true;};
  assert.ok(callSupport(s,7,launch));
  assert.equal(s.timer,time);assert.equal(s.phase,'prepare');
  assert.ok(!s.stock[7]&&!s.cool[7]);
  for(let i=0;i<1400;i++)advance(s,.05,false,()=>{});
  assert.equal(s.money,1800);assert.equal(shopStatus(s,7,kit).reason,'在空中');
  assert.equal(purchase(s,7,kit),false);
  s.wing.helo=null;
  assert.equal(shopStatus(s,7,kit).reason,'坠落中');assert.equal(purchase(s,7,kit),false);
  s.wing.heloActive=false;assert.ok(purchase(s,7,kit));
  s.wing.heloActive=true;
  assert.equal(callSupport(s,7,launch),false);assert.ok(s.stock[7]);
  s.wing.heloActive=false;assert.ok(callSupport(s,7,launch));
  s.phase='dead';s.wing.heloActive=false;
  assert.equal(purchase(s,7,kit),false);s.stock[7]=true;assert.equal(callSupport(s,7,launch),false);
});
test('J and K charge exactly once, preserve a cancelled placement and count only standing player assets',()=>{
  const kit=stock();
  for(const [id,key,price,limit] of [[11,'J',120,3],[12,'K',640,2]]){
    const s=createRun(),item=SHOP[id-1];
    assert.deepEqual([item.hotkey,item.price,item.limit,item.deploy],[key,price,limit,true]);
    assert.ok(item.duration>1&&item.duration<3);
    s.covers=[{owner:'squad'},{owner:'player',dead:true}];s.sentries=[];
    const assets=id===11?s.covers:s.sentries;
    const start=s.timer;
    assert.equal(fieldCount(s,id),0);
    s.money=price-1;assert.equal(purchase(s,id,kit),false);
    s.money=(limit+1)*price;
    for(let i=0;i<limit;i++){
      if(i===1)advance(s,.05,true,()=>{});
      assert.ok(purchase(s,id,kit));
      const spent=s.spent;
      assert.equal(purchase(s,id,kit),false);
      assert.equal(callSupport(s,id,()=>false),false);
      assert.equal(s.spent,spent);assert.ok(s.stock[id]);
      if(i===limit-1){
        assets.push({owner:'player'});
        assert.equal(callSupport(s,id,()=>true),false,'capacity changed during construction');
        assert.ok(s.stock[id]);assets.pop();
      }
      assert.ok(callSupport(s,id,order=>{assets.push({owner:'player'});return order.id===id;}));
      assert.equal(fieldCount(s,id),i+1);assert.ok(!s.stock[id]&&!s.cool[id]);
      if(!i)assert.equal(s.timer,start);
    }
    assert.equal(s.money,price);assert.equal(s.spent,price*limit);
    assert.equal(purchase(s,id,kit),false);
    assets.pop();assert.ok(purchase(s,id,kit));assert.equal(s.money,0);
    s.phase='dead';assert.equal(callSupport(s,id,()=>true),false);
  }
});
test('six seats include inbound teams, one casualty buys one replacement and a full squad still permits a sortie',()=>{
  const s=createRun(),kit=stock();
  s.money=4000;
  for(let i=0;i<3;i++)assert.ok(purchase(s,6,kit));
  assert.equal(purchase(s,6,kit),false);
  assert.equal(s.stock[6],6);assert.equal(s.money,4000-3*540);
  assert.equal(callSupport(s,6,()=>false),false);
  assert.equal(s.stock[6],6);
  const launch=order=>{
    for(let i=0;i<order.count;i++)s.squad.push({duty:'aboard'});
    return true;
  };
  for(let i=0;i<3;i++)assert.ok(callSupport(s,6,launch));
  assert.equal(s.squad.length,6);assert.ok(!s.stock[6]);
  assert.equal(purchase(s,6,kit),false);
  assert.ok(purchase(s,8,kit));assert.ok(callSupport(s,8,()=>true));
  s.squad.pop();s.money=270;
  assert.equal(shopStatus(s,6,kit).price,270);assert.ok(purchase(s,6,kit));
  assert.equal(s.money,0);assert.equal(s.stock[6],1);
  assert.ok(callSupport(s,6,launch));assert.equal(s.squad.length,6);
});
test('manual air support has three prices, distinct timers and consumes only on a successful handoff', () => {
  const kit=stock();
  for(const [id,price,duration] of [[8,600,20],[9,1200,45],[10,1800,40]]){
    const s=createRun(),item=SHOP[id-1];
    assert.equal(item.price,price);assert.equal(item.duration,duration);
    assert.ok(item.cooldown>=duration);
    s.money=price-1;
    assert.equal(purchase(s,id,kit),false);
    s.money++;
    assert.equal(purchase(s,id,kit),true);
    assert.equal(s.money,0);assert.equal(s.spent,price);
    const remaining=s.timer;
    assert.equal(callSupport(s,id,()=>false),false);
    assert.equal(s.timer,remaining,'a rejected handoff must not start the wave');
    assert.equal(s.stock[id],true);assert.equal(s.cool[id],undefined);
    assert.equal(callSupport(s,id,order=>order.id===id),true);
    assert.equal(s.timer,0,'no paid flying time is lost waiting for the first enemy');
    assert.equal(s.stock[id],false);
    assert.equal(s.cool[id],item.cooldown);
    assert.equal(callSupport(s,id,()=>true),false);
    s.money=price;
    assert.equal(purchase(s,id,kit),false);
    advance(s,item.cooldown+.1,false,()=>{});
    assert.equal(purchase(s,id,kit),true);
    assert.equal(callSupport(s,id,()=>true),true);
  }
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
test('a marked aircraft, hidden unit or passenger never redirects an air-to-ground strike',()=>{
  const unit=()=>({h:{alive:true,pos:{x:2,y:1,z:-14}}});
  const truck=unit();truck.vehicle={air:false};
  const crew=unit();crew.h.sit={};
  const boarding=unit();boarding.ride={};
  const hidden=unit();hidden.h.hidden=true;
  const gone=unit();gone.h.removed=true;
  const aircraft=unit();aircraft.vehicle={air:true};
  const excluded=[crew,boarding,hidden,gone,aircraft];
  for(const mark of excluded)assert.equal(bestTarget([...excluded,truck],mark),truck);
  assert.equal(bestTarget(excluded,aircraft),null);
});
