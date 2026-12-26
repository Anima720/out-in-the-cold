// Run with node tools/check_script.mjs. Check the source cues as well as their lifetime.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {LINES,CALL} from '../src/speech-script.js';
import {eligible,queueLine,nextLine} from '../src/dialogue-cues.js';
const sources='cave director part5 finale cine combat ai raider grenade south-mission ice-run ice-pursuit road-radio watch-radio'.split(' ').map(
  name=>readFileSync(new URL('../src/'+name+'.js',import.meta.url),'utf8')).join('\n');
const literal=/['"]((?:P[125]_)?(?:SAND|TRUCK|GRIN|KRAS|E_NIKO|E_PRICE|E_SAND|MC|BANK|ICE|W)_[A-Z0-9_]+)['"]/g;
const used=new Set([...sources.matchAll(literal)].map(m=>m[1]));
for(const id of used)assert.ok(id in LINES || id in CALL,'Missing '+id);
for(const [id,row] of Object.entries(LINES)){
  const key=id.startsWith('MC_')?id.replace(/_(TRUCK|GRINCH)$/,''):id;
  assert.ok(used.has(key),'Orphan cue '+id);
  assert.ok(row.length>=3 && row.slice(0,3).every(x=>x.trim().length),'Incomplete '+id);
  assert.match(row[2],/\p{Script=Han}/u,id);
  assert.equal(/\p{Script=Cyrillic}/u.test(row[1]),row[0]==='克拉辛',id);
}
const d={q:[],rt:0,phase:'p5',p5:{ph:'defend',up:56,dishDone:true,heloIn:true}};
const can=id=>eligible(d,{id,until:Infinity,scene:d.phase});
assert.throws(()=>queueLine(d,'P5_GRIN_16'),/Unknown/);
assert.equal(can('P5_GRIN_HIP'),true);
assert.equal(can('P5_GRIN_REFUSE'),false);
assert.equal(can('P5_GRIN_06'),true);
assert.doesNotMatch(LINES.P5_GRIN_06[1],/seventy|75/i);
queueLine(d,'P5_GRIN_HIP'); queueLine(d,'P5_GRIN_HIP');
assert.equal(d.q.length,1);
d.rt=3;
assert.equal(nextLine(d),undefined);
d.p5.heloActive=false;
assert.equal(can('P5_SAND_10'),false);
Object.assign(d.p5,{juggSpawned:true,juggDone:true,hindIn:true,hindDown:true,truckDead:true,up:92});
assert.equal(can('P5_GRIN_HIP'),false);
assert.equal(can('P5_GRIN_11'),false);
assert.equal(can('P5_GRIN_12'),false);
assert.equal(can('MC_RELOAD_TRUCK'),false);
d.p5.up=95; assert.ok(can('P5_GRIN_12'));
queueLine(d,'P5_GRIN_12');queueLine(d,'MC_DOWN_GRINCH');
d.p5.ph='finale';d.p5.up=99;
queueLine(d,'P5_GRIN_15',2);queueLine(d,'P5_KRAS_02');queueLine(d,'P5_GRIN_REFUSE');
assert.equal(nextLine(d),undefined);
d.rt=6;
assert.equal(nextLine(d).id,'P5_GRIN_15');
assert.equal(nextLine(d).id,'P5_KRAS_02');
assert.equal(nextLine(d).id,'P5_GRIN_REFUSE');
d.grinch={h:{alive:false}};
assert.equal(can('P5_GRIN_REFUSE'),false);
d.phase='bridge';
assert.equal(can('MC_CONTACT_TRUCK'),false);
assert.equal(can('TRUCK_08'),false);
assert.equal(can('SAND_06'),true);
const route={phase:'iceRoad',q:[],rt:22};
for(const id of ['GRIN_02','TRUCK_02','TRUCK_07','GRIN_06','TRUCK_03']){
  queueLine(route,id);
  assert.equal(nextLine(route).id,id);
}
let blocked=true;
queueLine(route,'ICE_BLOCK',.2,()=>blocked);
blocked=false;route.rt+=.3;
assert.equal(nextLine(route),undefined,'already destroyed');
queueLine(route,'ICE_WARN');
route.rt+=1.65;
assert.equal(nextLine(route),undefined,'passed the junction');
queueLine(route,'ICE_WALK');
route.phase='p5';
assert.equal(nextLine(route),undefined,'late call leaking into the station');
route.phase='southBank';
queueLine(route,'BANK_REAR',.15,()=>false);
queueLine(route,'BANK_GONE',.17);
route.rt+=.22;
assert.equal(nextLine(route).id,'BANK_GONE','lifted before the reminder');
console.log('PASS',Object.keys(LINES).length,'dialogue IDs, speaker, timing, interruptions and story gates');

import { NORTH_LINES } from '../src/north-script.js';
import { FIELD_LINES } from '../src/field-lines.js';
import { readVoicePack } from './voice_pack.mjs';
const northFiles='yard line summit gallery action'.split(' ').map(k=>
  readFileSync(new URL('../src/north-'+k+'.js',import.meta.url),'utf8')).join('\n');
const mentions=new Set([...northFiles.matchAll(/['"](N_[A-Z]\d\d)['"]/g)].map(m=>m[1]));
assert.deepEqual([...mentions].sort(),Object.keys(NORTH_LINES).sort(),'North dialogue call sites');
const field=new Set([...sources.matchAll(/['"](RU_\d\d)['"]/g)].map(m=>m[1]));
assert.deepEqual([...field].sort(),Object.keys(FIELD_LINES).sort(),'Combat shouts');
if(process.env.WITH_VO!=='0'){
  const pack=readVoicePack(),seconds=Object.values(pack.durations).reduce((t,x)=>t+x,0);
  console.log('PASS',Object.keys(pack.vo).length,'recordings plus one shared transmission,',seconds.toFixed(2),'seconds');
}
