import assert from 'node:assert/strict';
import {G,V3} from '../src/core.js';
import {secureStation,CAPTURE_SECONDS} from '../src/watch-breach.js';
import {advance,resolveEnemy,createRun} from '../src/survival-rules.js';
import {aimCondition,pace,issueMagazine,discharge,changingMag} from '../src/field-drill.js';
import {WDEF} from '../src/weapon.js';

let s=createRun();
advance(s,.1,true,()=>{});
for(let i=0;i<60;i++)advance(s,.2,false,()=>{});
assert.equal(s.live.size,5);
for(const n of s.live.keys())resolveEnemy(s,n,n===1?'kill':'retreat');
advance(s,.05,false,()=>{});
assert.equal(s.cleared,0);
assert.equal(s.money,240);assert.equal(s.bonus,0);
assert.equal(s.phase,'combat');assert.equal(s.live.size,4);
console.log('PASS the single-kill withdrawal cannot bank a wave or unlock a new formation');
const actor=(x,y,z)=>({pos:V3(x,y,z),vel:V3(),alive:true,meleeT:-1});
const p=actor(0,4.3,0),invader=actor(0,.15,0);
G.enemies=[{watch:{},active:true,h:invader}];
s=createRun();s.phase='combat';s.wave=3;s.post={clock:0,wave:3,held:0,due:1e6};
function go(n){
  let lost=false;
  for(let i=0;i<n*20;i++){
    s.time+=.05;G.t+=.05;if(secureStation(s,.05,p)){lost=true;break;}
  }
  return lost;
}
assert.ok(!go(5));assert.ok(s.post.held>4.9);
p.pos.y=.15;
assert.ok(!go(6));assert.equal(s.post.held,0);
p.pos.y=4.3;
s.squad.push({h:actor(0,.15,2)});
assert.ok(!go(17));assert.ok(s.post.contested);
s.squad[0].h.sit={};
G.sortie={};assert.ok(!go(40));assert.equal(s.post.held,0);
G.sortie=null;assert.ok(!go(2));assert.equal(s.post.held,0);
assert.ok(!go(6));invader.downed=true;go(4);assert.equal(s.post.held,0);
invader.downed=false;assert.ok(!go(CAPTURE_SECONDS-1));
assert.ok(go(2)&&s.overrun);
console.log('PASS room occupation, recapture, grounded defenders, downed exclusion, air handoff and loss');
const support={active:true,state:'cover',seen:true,h:actor(0,0,5),t:2};
issueMagazine(support.h,WDEF.ak);
for(const id of ['svd','smg','ak12','saiga','pkm']){
  const h=actor(0,0,0);issueMagazine(h,WDEF[id]);
  const e={active:true,h,state:'fire',hasTok:true};G.enemies=[e,support];
  support.t=2;
  for(let i=0;i<WDEF[id].mag;i++)assert.ok(discharge(h));
  assert.equal(h.feed.left,0);assert.ok(!discharge(h));
  let span=0;
  for(let i=0;i<400;i++){
    if(!changingMag(e,1/60,a=>a.hasTok=false))break;
    span+=1/60;
    if(h.feed.remaining>0)assert.ok(!discharge(h));
  }
  assert.ok(Math.abs(span-WDEF[id].reload[1])<.02);
  assert.equal(h.feed.left,WDEF[id].mag);assert.equal(e.hasTok,false);
  assert.ok(support.t<.2&&support.guardUntil>G.t);
  h.wound={leg:G.t+4,arm:G.t+4,gut:-99,side:1};
  assert.ok(aimCondition(h)<.6&&pace(h)<.65);
  G.t+=5;assert.equal(aimCondition(h),1);assert.equal(pace(h),1);
}
console.log('PASS one count per discharge, five reload clocks and partner release, time-limited injuries');
