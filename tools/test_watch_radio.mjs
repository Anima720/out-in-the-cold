// Run with node tools/test_watch_radio.mjs. The ordinary dispatch clock drives
// the real net. Silent playback uses the duration of each packed radio take.
import '../src/combat.js';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { A } from '../src/audio.js';
import { HUD } from '../src/hud.js';
import { LINES } from '../src/speech-script.js';
import { createRun, wavePlan, advance } from '../src/survival-rules.js';
import { watchRadio } from '../src/watch-radio.js';

const {clips}=JSON.parse(readFileSync(new URL('../assets/speech/manifest.json',import.meta.url)));
// voice-mix.js starts radio recordings 85 ms after keying the receiver.
A.voTimes=Object.fromEntries(Object.entries(clips).map(([id,c])=>[id,c.seconds+.085]));
globalThis.document={createElement:()=>({dataset:{},querySelector(k){return this[k]??={};},remove(){}})};
let caption;
HUD.root={append(node){caption=node;}};
const opening=[
  null,['W_NORTH'],['W_SUV','W_SIDES'],['W_TRUCK','W_PUSH'],
  ['W_BTR','W_SIDES'],['W_HIND','W_ELITE'],['W_SUV','W_WAVE'],
];
function exercise(n,hz){
  const s=createRun(),dt=1/hz;
  s.cleared=n-1;s.plan=wavePlan(n);s.timer=0;
  s.hostiles={active:[]};
  const net=watchRadio(s),calls=[];
  function spawn(unit,id){
    if(!unit.vehicle)return;
    s.hostiles.active.push({id,active:true});
    net.announce('hostile-'+unit.role,{kind:unit.role,id});
  }
  let freeAt=0;
  // Seven seconds cover both dispatches and their captions. Keep the first
  // team alive so reserves cannot enter ahead of their ordinary turn.
  for(let i=0;i<hz*(n===25?11:7);i++){
    const prev=s.phase;
    advance(s,dt,false,spawn);
    if(s.phase!==prev)net.announce('wave');
    net.update(dt);
    if(net.count===calls.length)continue;
    assert.ok(s.time>=freeAt,`Wave ${n}: ${net.last} interrupted ${calls.at(-1)} by ${(freeAt-s.time).toFixed(3)} s`);
    const id=net.last;
    assert.equal(caption.span.textContent,LINES[id][2]);
    assert.equal(caption.dataset.source,LINES[id][0]);
    calls.push(id);freeAt=s.time+A.voTimes[id];
  }
  if(opening[n])assert.deepEqual(calls,opening[n],'Wave '+n);
  const first=s.plan.units.slice(0,3).find(u=>u.vehicle);
  if(n===25)assert.equal(calls[0],'W_LAST');
  else if(first)assert.equal(calls[0],'W_'+first.role.toUpperCase(),'Wave '+n);
  assert.ok(calls.some(id=>['W_NORTH','W_SIDES','W_PUSH','W_WAVE','W_ELITE','W_LAST'].includes(id)), 'Missing wave order '+n);
  assert.ok(caption.hidden,'Wave end '+n);
  net.dispose();
}
for(const hz of [24,60,144])for(let n=1;n<=26;n++)exercise(n,hz);
console.log('PASS watch radio openings, vehicle warnings and complete wave orders at 24/60/144 Hz');
