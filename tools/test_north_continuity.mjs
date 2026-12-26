// Node 22.15+ / 24. Run the actual chapter, dispatch and dialogue modules
// against a silent clock. Substitute only hardware, scenery and input.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { G, THREE, V3 } from '../src/core.js';
import { LINES } from '../src/speech-script.js';
import { NORTH_LINES as lines } from '../src/north-script.js';
import { readVoicePack } from './voice_pack.mjs';

const {durations}=readVoicePack();
const original=new URL('../base/north-script.js',import.meta.url);
if(existsSync(original)){
  const {NORTH_LINES:base}=await import(original);
  assert.deepEqual(Object.keys(lines),Object.keys(base));
  for(const [id,[who,words,,radio]] of Object.entries(base)){
    assert.equal(lines[id][1],words,id);
    assert.equal(lines[id][3],radio,id);
    if(!['N_L07','N_L11'].includes(id))assert.equal(lines[id][0],who,id);
  }
}
for(const [id,[name,words,sub]] of Object.entries({...LINES,...lines}))
  assert(name.trim()&&words.trim()&&sub.trim(),id);
assert.equal(lines.N_L11[0],'睡魔');
assert.equal(lines.N_L11[2],LINES.SAND_06[2]);
assert.equal(lines.N_L11[1],LINES.SAND_06[1]);
assert.equal(lines.N_S21[2],lines.N_S22[2]);
const source=k=>readFileSync(new URL('../src/'+k+'.js',import.meta.url),'utf8');
assert(source('director').includes('06:12')&&source('north-line').includes('06:12'));
assert(source('voice-mix').includes("id==='N_L11'?'SAND_06':id"));
console.log('PASS cast, shared jump order, authentic takes, branch times');

const noop=()=>{},color=()=>new THREE.Color(), point=V3(0,1,0);
const prefs={ck:'5',dispatches:'15'}, pressed=new Set();
const logs=[],vo=[],slides=[];
let sub,menu,key='',silent=false,hz=60;
const mock={
  read:k=>prefs[k],save:(k,v)=>prefs[k]=String(v),
  key:k=>key===k,hit:k=>pressed.has(k),clearInput:()=>{pressed.clear();key=''},input:{pressed},
  G,HUD:{root:{classList:{remove:noop,add:noop}},say:(...a)=>{sub=a},
    show:noop,showMenu:(name,html)=>{menu=html},menu:{querySelector:noop},
    clearScene:()=>{sub=null},fade:noop,objective:noop,locCard:noop,setMarker:noop,
    setHold:noop,setUpload:noop,setPrompt:noop},
  P:{pos:V3(),vel:V3(),alive:true},resetPlayer:p=>{mock.P.enabled=true;mock.P.pos.copy(p)},
  A:{},WP:{equipWork:noop},D:{},T:{cars:[]},FX:{flash:noop},loop:()=>null,
  W:{sky:{material:{uniforms:{top:{value:color()},bot:{value:color()},uNight:{},sunDir:{value:V3()}}}},
    fogColor:color(),sun:{color:color()},hemi:{color:color(),groundColor:color()},sunDir:V3(),
    snow:{},snowWind:V3()},
  IN:{u:{uSnowCov:{}}},showNorth:()=>({door:{position:{}},gate:{}}),
  worker:()=>({h:{pos:V3()},path:[]}),RAIL:{start:point,shelter:point,wire:point,road:point},
  Human:class{pos=V3();vel=V3();aim=V3()},
  LAND:{door:V3(-10,1,-5.3),switch:point,wheel:point,fuse:point,truck:point},PUMP:{start:point,intake:point,locker:point,exit:point,steam:[]},
  RIDGE:{radio:point,start:point,mast:point,radio:point,surveyA:point,surveyB:point,dish:V3(1,1,-1)},
  floorRidge:()=>0,slide:(...args)=>{if(args.length)slides.push(args)},
  playVO:(id,radio,actor)=>{
    assert.equal(radio,lines[id][3]);
    vo.push(id);
    return silent?0:durations[id==='N_L11'?'SAND_06':id]+(radio?.085:.012);
  }
};
for(const k of ('play musicMode stopAllLoops playAccent stopAccent clearHumans clearFX clear5 setIndoor '+
  'snowHeight hideNorth animateNorth showRail hideRail railFloor animateRail finishPass '+
  'floorPump showPump hidePump animatePump pumpGust showRidge hideRidge animateRidge '+
  'startShift clearShift dial updateShift scrollJournal labelLine leaveWork setStill readPage writeRoute choiceProgress '+
  'walk poseCrew Builder canvasTex block face M').split(' '))mock[k]=noop;
G.scene={background:color(),fog:{color:color()}};
G.renderer={};G.onLine=id=>logs.push(id);
globalThis.document={};globalThis.northFixture=mock;
const actual=new Set(['core','signals','north','north-action','north-yard','north-gallery','north-line','north-summit','north-script']);
const hooks=registerHooks({
  load(url,ctx,next){
    if(url.startsWith(new URL('../src/',import.meta.url).href)&&!actual.has(url.split('/').at(-1).split('.')[0]))
      return {shortCircuit:true,format:'module',source:'export const {' + Object.keys(mock).join(',') + '}=globalThis.northFixture'};
    return next(url,ctx);
  }
});
const {startNorth,leaveNorth}=await import('../src/north.js');
const {journal,sendCoordinates}=await import('../src/signals.js');
// A stale rescue flag or an incomplete collection cannot unlock bearings.
for(let mask=0;mask<16;mask++)for(const sent of ['0','1']){
  prefs.dispatches=String(mask);prefs.rescue=sent;
  const alt=await import('../src/signals.js?mask='+mask+'&sent='+sent);
  assert.equal(alt.journal().includes('北线回电'),mask===15&&sent==='1');
  alt.sendCoordinates();
  assert.equal(alt.journal().includes('北线回电'),mask===15);
  assert.equal(prefs.rescue,mask===15?'1':sent);
}
prefs.rescue='0';
hooks.deregister();

function start(step){
  leaveNorth();logs.length=vo.length=slides.length=0;
  startNorth(step);return G.north;
}
function tick(sec,code=''){
  key=code;
  if(code)pressed.add(code);
  for(let i=0;i<Math.max(1,Math.round(sec*hz));i++){
    if(G.state==='play')G.levelUpdate(1/hz);
    pressed.clear();
  }
  key='';assert.deepEqual(logs,vo);
}
const tap=(k='KeyF')=>tick(.05,k), knock=()=>{for(let j=0;j<3;j++)tap('KeyB')};
function atGoal(){mock.P.pos.copy(G.north.goal);mock.P.pos.y=0}
function phase(want){assert.equal(G.north.phase,want,JSON.stringify([logs,G.north.phase,want]))}
function cross(seconds,skip=false){
  phase('crossing');assert.equal(G.north.transition.seconds,seconds);
  if(skip){tick(.5);tap('Space');}
  else tick(seconds+.05);
  assert(!G.north.transition&&mock.P.enabled);
}


for(hz of [30,60,120])for(const mode of [false,true]){
  silent=mode;
  let n=start('signal');atGoal();knock();tick(14.2);
  assert.equal(logs.at(-1),'N_L11');assert.equal(n.clock,'06:23');
  tick(5.6);phase('wire');assert.equal(n.clock,'06:26');
  atGoal();tick(1.3,'KeyF');tap();cross(7.4);tick(20);
  assert.deepEqual(logs.slice(-8),['N_L12','N_L13','N_L14','N_L18','N_L19','N_Y02','N_Y03','N_Y04']);
  n=start('window');assert.equal(n.clock,'06:54');
  n=start('fuse');atGoal();tick(1.42,'KeyF');tap();
  assert.equal(logs.at(-1),'N_Y22');
  assert.equal(sub[0],'安雅');cross(6.2);phase('intake');assert.equal(n.clock,'07:04');
  n=start('locker');atGoal();tick(5);knock();tick(1.5,'KeyF');phase('exit');tap();
  const before=n.history.length;cross(6.2);phase('valve');
  assert(n.history.length>before&&n.speaking);
  assert.deepEqual(sub,n.history.at(-1));
  assert.equal(n.clock,'07:21');tick(16);
  assert.deepEqual(logs,['N_G01','N_G09','N_G10','N_G11','N_G12','N_Y01']);
  assert.equal(n.history.length,logs.length);
  n=start('locker');atGoal();tick(5);knock();tick(1.5,'KeyF');tap();cross(6.2,true);
  phase('valve');tick(10);assert.deepEqual(logs,['N_G01','N_G09','N_Y01']);
  n=start('escort2');atGoal();tick(1.16,'KeyF');cross(7.5);phase('surveyA');
  assert.equal(n.clock,'07:52');assert(logs.includes('N_Y27'));
  n=start('escort1');atGoal();tick(1.16,'KeyF');phase('radioVan');
  tick(1.74,'ArrowRight');tick(1.55,'KeyF');phase('accepted');
  for(let i=0;i<32*hz&&n.phase==='accepted';i++)tick(1/hz);
  assert(!n.speaking&&!n.lines.length);
  assert.deepEqual(logs.slice(-4),['N_Y28','N_Y24','N_Y25','N_Y26']);
  cross(6.2);
  phase('surveyA');assert(logs.includes('N_Y25')&&logs.includes('N_Y26'));
  assert.equal(n.clock,'07:52');
  n=start('escort1');atGoal();tick(1.16,'KeyF');tick(1.74,'ArrowRight');tick(1.55,'KeyF');
  phase('accepted');tap('Space');phase('crossing');assert(!n.speaking&&!n.lines.length);
  cross(6.2,true);phase('surveyA');assert(!logs.includes('N_Y26'));
  console.log('PASS '+hz+'Hz normal travel, rapid exits, skip, ordering, resume, both rescues, silent='+mode);
}
// The player samples the same edge after the director. Check the edge
// itself in addition to the visible progression of the conversation.
function spaceEdge(){
  pressed.add('Space');
  G.levelUpdate(1/60);
  const reachesPlayer=pressed.has('Space');
  pressed.clear();
  return reachesPlayer;
}
for(const voiceOff of [false,true]){
  hz=60;silent=voiceOff;
  const a=start('knock');atGoal();mock.P.pos.z=-3.1;knock();tick(.8);phase('choice');
  for(const id of ['N_Y06','N_Y07','N_Y08','N_Y09','N_Y10','N_Y11','N_Y12','N_Y29']){
    assert.equal(logs.at(-1),id);
    if(id==='N_Y29')tick(a.subtitle-.04);
    assert.equal(spaceEdge(),false,id+' should own Space');
  }
  assert(!a.speaking&&!a.lines.length);
  assert.equal(spaceEdge(),true,'a fresh jump should still work');
  tap();phase('decide');assert.equal(spaceEdge(),false);
  tick(1,'KeyB');phase('fuse');
  start('signal');atGoal();knock();tick(1);phase('passing');
  assert.equal(spaceEdge(),false);phase('wire');
}
console.log('PASS skip owns its Space edge, post-conversation movement and cutscene skip');
hz=60;silent=false;
assert(!journal().includes('北线回电'));
for(const guided of [false,true]){
  if(guided)sendCoordinates();
  for(const which of ['1','2']){
    let n=start('ridge'+which);
    assert.equal(n.guided,guided);
    atGoal();tap();phase('scan');
    n.bearing=Math.PI/4;tick(1,'KeyF');
    if(guided)assert(n.lines.includes('N_S07'));
    else{
      phase('surveyB');assert(n.lines.includes('N_S10'));atGoal();tap();n.bearing=Math.PI/4;tick(1,'KeyF');
      assert(n.lines.includes('N_S11'));
    }
    phase('mast');assert.equal(n.clock,'08:03');assert.equal(n.detour,which==='2');
  }
}
assert.match(journal(),/08:17　北线回电.*十七个人.*东站的方位/);
for(const which of ['1','2']){
  const n=start('radio'+which);atGoal();tap();knock();tick(2.5,'KeyF');
  phase('message');assert.equal(n.clock,'08:17');
  for(let i=0;i<30&&n.phase!=='crossing';i++)tick(1);
  phase('crossing');assert.deepEqual(logs.slice(-3),['N_S19','N_S20',which==='1'?'N_S24':'N_S23']);
  assert.equal(slides.at(-1)[0],'lanterns');tick(.7);tap('Space');
  assert.equal(slides.at(-1)[0],'flight');
  assert.match(slides.at(-1)[3],/搜救机组/);assert.doesNotMatch(slides.at(-1)[3],/信号|呼号|生还|尼科莱/);
  tick(.5);tap('Space');assert.equal(G.state,'end');
  assert.equal(prefs.northLast,which);assert.equal(prefs.ck,'5');assert.equal(prefs.northStep,'');
  const answer=journal().split('08:17　北线回电')[1];
  if(which==='1'){
    assert.match(answer,/准备下井/);assert.doesNotMatch(answer,/格栅|回了三下/);
    assert.match(menu,/入夜以后.*格栅.*三下/s);assert.match(menu,/17 人/);
  }else{
    assert.match(answer,/十八个人/);assert.match(menu,/安雅　「爸/);assert.match(menu,/18 人/);
  }
}
assert.equal(prefs.northEndings,'3');
let n=start('radio1');atGoal();tap();knock();tick(2.5,'KeyF');phase('message');
tap('Space');phase('crossing');assert(!n.speaking&&!n.lines.length);
tick(.45);tap('Space');assert.equal(slides.at(-1)[0],'flight');
assert.equal(prefs.northLast,'2');
leaveNorth();assert.equal(G.north,null);assert.equal(prefs.ck,'5');
console.log('PASS both bearing paths, both dispatches at 08:17, night rescue, campaign save');
