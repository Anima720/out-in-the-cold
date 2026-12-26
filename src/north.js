// The night shift. A stand-alone mission shares the campaign's evidence, never its checkpoint.
import { G, reseed, clamp, V3, angDiff, fwdYaw, smooth } from './core.js';
import { read, save } from './preferences.js';
import { A, play, musicMode, stopAllLoops } from './audio.js';
import { playAccent } from './fieldmix.js';
import { Human } from './humans.js';
import { HUD } from './hud.js';
import { P, resetPlayer } from './player.js';
import { W } from './world.js';
import { T } from './train.js';
import { WP } from './weapon.js';
import { input, key, hit, clearInput } from './input.js';
import { clear5 } from './part5.js';
import { Raider } from './raider.js';
import { D } from './director.js';
import { IN, setIndoor } from './indoor.js';
import { LAND, snowHeight, showNorth, hideNorth, animateNorth } from './north-set.js';
import { FX } from './fx.js';
import { countSignals } from './signals.js';

export const NORTH=8;
let run, look;
const dist=p=>Math.hypot(P.pos.x-p.x,P.pos.z-p.z);
const near=(p,r=2.25)=>dist(p)<=r && Math.abs(P.pos.y+.95-p.y)<1.6;
const bright=()=>read('rescue')==='1'&&countSignals()===4;
const road=[[-2.96,-4.3],[-2.95,-12.4],[-2.98,-15.3],[-3.26,-21.1],[-1,-26.3],[.26,-33.8]];
function winter(on) {
  const u=W.sky.material.uniforms;
  if(on){
    look={fog:W.fogColor.clone(),f:W.fogDensity,t:W.fogTarget,sky:u.top.value.clone(),skyLo:u.bot.value.clone(),
      sun:W.sun.color.clone(),intensity:W.sun.intensity,hemi:W.hemi.color.clone(),ground:W.hemi.groundColor.clone(),
      fill:W.hemi.intensity,env:G.scene.environmentIntensity,ex:G.renderer.toneMappingExposure,
      wind:W.snowWind.clone(),sunD:W.sunDir.clone(),bg:G.scene.background.clone()};
    W.fogColor.set(0x405569); W.fogTarget=W.fogDensity=.022;
    u.top.value.set(0x101d32);u.bot.value.set(0x506a80);
    W.sun.color.set(0x9bc8ff); W.sun.intensity=.58;
    W.sunDir.set(.41,.51,-.79).normalize();
    W.hemi.color.set(0xaccdff); W.hemi.groundColor.set(0x586c92); W.hemi.intensity=.47;
    G.renderer.toneMappingExposure=1.05;G.scene.environmentIntensity=.26;
    W.snowWind.set(2.44,-1.97,.36);
    W.snow.visible=W.sky.visible=true;
    if(W.mtn)W.mtn.visible=true;
    for(const d of W.drift||[])d.visible=true;
  } else if(look) {
    const l=look;
    W.fogColor.copy(l.fog); W.fogTarget=l.t; W.fogDensity=l.f;
    u.top.value.copy(l.sky);u.bot.value.copy(l.skyLo);
    W.sun.color.copy(l.sun);W.sun.intensity=l.intensity;W.sunDir.copy(l.sunD);
    W.hemi.color.copy(l.hemi);W.hemi.groundColor.copy(l.ground); W.hemi.intensity=l.fill;
    G.scene.environmentIntensity=l.env;G.renderer.toneMappingExposure=l.ex;
    W.snowWind.copy(l.wind);
  }
  u.sunDir.value.copy(W.sunDir);
  G.scene.background.copy(on?W.fogColor:look.bg);
  G.scene.fog.color.copy(W.fogColor);G.scene.fog.density=W.fogDensity;
  if(!on)look=null;
}

function worker(name,x,z) {
  const h=new Human('us',{name,head:name==='ANYA'?'head_grinch':name==='KOLYA'?'head_helmet':'head_truck',invuln:true});
  h.noWeapon=true; h.noCrowd=true; h.pos.set(x,0,z); h.yaw=Math.PI; h.aim.set(0,0,1);
  h.grounded=true; h.onGround=true;
  return {h,path:[],speed:2.6,grips:{L:V3(),R:V3()},breath:name==="ANYA"?.61:1.22};
}
function walk(actor,path,speed=2.6){
  actor.path=path.map(([x,z])=>[x,z]);
  actor.speed=speed;
}
function actorStep(a,dt) {
  const h=a.h;if(h.hidden)return;
  const p=h.pos, next=a.path[0];
  const dx=(next?next[0]:P.pos.x)-p.x,dz=(next?next[1]:P.pos.z)-p.z;
  const r=Math.hypot(dx,dz);
  if(h.name!=='ANYA'||!['guard','valve','rise'].includes(run.phase)||next)
    h.yaw+=angDiff(h.yaw,Math.atan2(-dx,-dz))*Math.min(1,dt*7);
  fwdYaw(h.yaw,h.aim);
  h.vel.set(0,0,0);
  if(next){
    const limp=h.name==='KOLYA' ? .87+.13*Math.sin(G.real*9.2) : 1;
    const speed=Math.min(a.speed*limp,r/Math.max(.001,dt));
    if(r<.08)a.path.shift();
    else {
      h.vel.set(dx*speed/r,0,dz*speed/r);
      p.addScaledVector(h.vel,dt);
    }
  }
}
function poseCrew(n,dt) {
  const a=n.anya,k=n.kolya,h=a.h,c=k.h;
  for(const actor of [a,k]){
    const body=actor.h;
    body.grips=null;
    if(!body.hidden&&(actor.breath-=dt)<0){
      actor.breath=actor.path.length?1.05:actor===a?2.34:1.76;
      const nose=V3().copy(body.pos).addScaledVector(body.aim,.217);
      nose.y+=1.59-.47*body.crouch;
      FX.smoke(nose,{vx:body.aim.x*.49,vy:.245,vz:body.aim.z*.49,alpha:.16,size:.13,
        grow:2.1,life:.82,wind:.06,color:0xe7e8ea});
    }
  }
  if(n.phase==='choice'&&n.met&&!a.path.length){
    const b=h.grips=a.grips, f=h.aim,p=h.pos;
    const t=n.elapsed;
    const hand=(pt,forw,side,y)=>pt.set(p.x+f.x*forw-side*f.z,p.y+y,p.z+f.z*forw+side*f.x);
    const m=Math.sin(t*3.7)*.019;
    const radio=smooth((t-1.6)/.5)*(1-smooth((t-4.2)/.7));
    const gesture=smooth((t-6)/.7)*(1-smooth((t-9.6)/.66));
    hand(b.R,.23+gesture*.16,.112+.17*gesture,1.17+gesture*.184+m);
    hand(b.L,.24+.02*radio,-.095-.041*radio,1.015+radio*.54-m);
    h.aim.y=.042*Math.sin(4.1*t)-.16*radio;
    if(gesture)h.aim.lerp(V3(.9,.04,-.435),.68*gesture).normalize();
  }
  if(['guard','valve','rise'].includes(n.phase)&&!a.path.length){
    n.reel=(n.reel||0)+(n.phase==='guard'&&dist(LAND.wheel)>=11.5?0:
      n.phase==='valve'?0:n.phase==='rise'?8.04:4.58)*dt;
    h.yaw+=angDiff(h.yaw,.61)*Math.min(1,dt*13);
    h.aim.set(-.57,-.46,-.69).normalize();
    h.crouchT=.97+.03*Math.sin(n.reel);
    h.grips=a.grips;
    h.grips.R.set(10.259,.778+.205*Math.cos(n.reel),-17.46+.205*Math.sin(n.reel));
    h.grips.L.set(9.983,.833,-17.32);
  }
  if(n.phase==='rise'){
    const t=n.elapsed,u=smooth((t-.16)/2.99),exit=smooth((t-2.44)/1.01);
    const step=u*6.283*3.5,pull=Math.sin(step);
    c.yaw=Math.PI+.05; c.aim.set(.024,.24-.51*exit,1).normalize();
    c.pos.set(9.29,-1.79*(1-u)+Math.sin(2*step)*.03*(1-exit),-17.577+exit*.99);
    c.crouchT=.29+.58*smooth((t-1.97)/.67)-.87*smooth((t-3.3)/.79);
    c.climbLift=.31*pull*(1-exit);
    if(t<3.31){
      c.grips=k.grips;
      for(const s of [-1,1]){
        const side=s<0?c.grips.R:c.grips.L;
        side.set(c.pos.x+.261*s,Math.min(.355,c.pos.y+1.465+s*pull*.236),-17.151+exit*.55);
      }
    }
  }else c.climbLift=0;
}
function talk(...lines) {
  run.lines.push(...lines);
}
function dialogue(dt) {
  if((run.subtitle-=dt)>0)return;
  const line=run.lines.shift();
  if(!line) {if(run.speaking)HUD.say(null);run.speaking=false;return;}
  const [who,words,radio=false]=line;
  HUD.say(who,words,radio);run.speaking=true;
  run.subtitle=clamp(1.28+[...words].length*.105,2.35,5.2);
  if(radio)play('radio',{vol:.19,rev:0});
}
function objective(phase,text,pos,label='') {
  run.phase=phase;run.elapsed=run.hold=0;run.key=null;
  HUD.setHold(null);HUD.objective(text);HUD.setMarker(pos,label);HUD.setPrompt(null);
  G.otherPrompt=false;
}
function prompt(html=null) {HUD.setPrompt(html);G.otherPrompt=!!html;}
function hold(dt,allowed,code,duration) {
  if(!allowed||!key(code)){
    run.hold=0;run.key=null;HUD.setHold(null);return false;
  }
  if(run.key!==code){run.key=code;run.hold=0;}
  run.hold+=dt;
  HUD.setHold(run.hold/duration);
  if(run.hold<duration)return false;
  HUD.setHold(null);run.hold=0;run.key=null;return true;
}
function remember(step){save('northStep',step);}
function wave(rows){
  for(const [x,z,tx,tz,weapon] of rows){
    new Raider(x,z,{wk:weapon,cover:[{x:tx,z:tz,tier:0,used:null}],maxTier:0,noDown:true});
  }
}
function beginKnocks(retry=false) {
  run.power=true;
  remember('knock');
  objective('knock','循着敲击声，找到十四号信号房',LAND.door,'暖气管');
  if(retry)talk(['夜班长','敲三下。她从小就认得这个声音。',true]);
  else {
    play('clink',{vol:.76});
    FX.flash(LAND.switch,0xffaa65,8,4,.15);
    talk(['夜班长','十四号的灯亮了！我在道口。听见暖气管了吗？',true]);
  }
  if(!run.guided)wave([[-6,-11,-3,-7,'smg'],[7,-9,4,-5,'ak']]);
  run.knockIn=.36;musicMode('p1fight');
}
function found(retry=false){
  run.open=true;run.power=true;
  const a=run.anya;
  a.h.hidden=false;a.h.crouchT=0;
  if(!retry){
    play('doorkick',{pos:LAND.door,ref:5,vol:.46});playAccent(A,'DISPATCH');
    run.subtitle=0;run.lines=[];
    talk(['安雅','爸？别开大门，雪会灌进来！'],['夜班长','把十七号灯带给你了，就放在窗边。快往车灯这边跑！',true],
      ['安雅','先等等。泵房下面还有科利亚。他一直扳着泄水闸，手都冻在上面了。'],
      ['夜班长','名单上只有十七个人。科利亚今天没排班。',true],
      ['安雅','他替我下去的。你带我走，我就把灯留下。你肯回去，我给你照路。']);
  }else talk(['安雅','泵房还有个替我下井的人。我们还有时间带他走。']);
  remember('choice');
  objective('choice','到门前听安雅说完，再决定撤离路线',LAND.door,'安雅');
  run.choiceDelay=retry?2.3:12.5;
  musicMode('p5calm');
}
function divert(retry=false){
  run.detour=true;
  remember('fuse');
  run.anya.h.crouchT=0;
  if(!retry){
    walk(run.anya,[[-5.75,-3.35],[-2.93,-4.27],[-2.91,-11],[2,-13.56],[8.62,-13.39],[10.36,-17.02]],3.35);
    talk(['安雅','我去接应他。你去泵房背后，把备用电接上。'],['夜班长','小心道口。刚才那一声，绝不是火车。',true]);
  }else run.anya.h.pos.set(10.36,0,-17.02);
  objective('fuse','绕到泵房背后，接通备用供电',LAND.fuse,'备用电箱');
  musicMode('p5defend');
  wave([[12,-37,10,-30,'smg'],[1,-26,5,-24,'ak']]);
}
function defend() {
  run.fused=true;
  run.guard=0;run.duration=run.guided?12:19;
  play('clink',{vol:.66});FX.flash(LAND.fuse,0x8dcaff,13,5,.17);
  talk(['安雅','接上了！我得先把钢索绷紧。别让他们靠近井盖。',true]);
  objective('guard','掩护安雅绷紧钢索，留在泵站附近',LAND.wheel,'回到泵站');
  wave([[-2,-19,4,-15,'smg'],[15,0,13,-12,'ak']]);
}
function release() {
  run.released=true;run.turn=1;
  play('clang',{pos:LAND.wheel,vol:.65,ref:7});FX.flash(LAND.wheel,0xffd5a5,11,5,.3);
  run.kolya.h.hidden=false;run.kolya.h.pos.set(9.29,-1.78,-17.71);
  talk(['科利亚','我一直数你们的脚步。刚才都往外走了。'],['安雅','现在往回走了。手给我。']);
  objective('rise','等科利亚爬出检修井',V3(9.29,.63,-17.7),'检修井');
}
function evacuate(both,retry=false) {
  run.detour=both; run.turn=both?1:0; run.fused=run.released=both;
  remember(both?'escort2':'escort1');
  const a=run.anya,k=run.kolya;
  k.h.hidden=!both; k.h.crouchT=a.h.crouchT=0;
  if(both) {
    if(retry){a.h.pos.set(10.36,0,-17.02);k.h.pos.set(9.29,0,-16.57);}
    walk(a,[[9.8,-16.48],[7.69,-16.5],[5,-18.6],[1.73,-21.31],[1.55,-29.27],[2.56,-35.3],[2.9,-40.52]],2.86);
    walk(k,[[7.62,-16.68],[4.88,-19.52],[.46,-22.31],[.13,-29.55],[-1.36,-37.2],[-1.32,-41]],2.21);
    talk(['夜班长','司机，别关门。名单上再添一个名字。',true]);
  }else{
    walk(a,[[-5.77,-3.14],...road,[-1.1,-41.42]],3.23);
    talk(['安雅','我跟你走。把这盏灯留在窗前，他上来就能看见。'],['夜班长','我会守着频道。你先上车。',true]);
  }
  objective('escort',both?'护送安雅和科利亚到救援车':'护送安雅到救援车',LAND.truck,'救援车');
  wave([[-11,-41,-4,-33,'ak'],[13,-40,6.3,-34.6,'smg']]);
  if(!both&&!run.guided)wave([[14,-8,6.5,-8,'ak']]);
  musicMode('p2fight');
}
function ending() {
  if(!run||G.state!=='play')return;
  const both=run.detour;
  const key=both?2:1;
  const prior=Number(read('northEndings'))||0;
  save('northEndings',(prior|key)&3);save('northLast',key);save('northStep','');
  G.state='end';G.paused=false;clearInput();input.enabled=false;G.otherPrompt=false;
  if(document.pointerLockElement)document.exitPointerLock();
  musicMode('off');stopAllLoops();playAccent(A,both?'ALLHOME':'DISPATCH');
  HUD.show(false);HUD.say(null);HUD.setPrompt(null);HUD.setMarker(null);HUD.setHold(null);
  const title=both?'第十八个人':'窗前的灯';
  const text=both?
    '车门关上前，安雅把十七号灯交给父亲。他把灯挂到了科利亚胸前。司机在点名簿最下面找不到空格，撕下车票，写了第十八个名字。':
    '十七个人都到了。安雅没上最后一级踏板。她望着信号房窗口，直到车拐过弯。八点十七分，那盏灯灭了。夜班长把耳机又往耳朵上按了按。';
  const last=both?'「爸，别数灯，数人。」':'「这里是十四号。科利亚，你听得见吗？」';
  HUD.showMenu('end',`<div class="m-card wide winter-end">
    <div class="m-eyebrow">留灯人　/　北线　08:17</div><div class="m-h">${title}</div>
    <p>${text}</p><blockquote>${last}</blockquote>
    <div class="m-eyebrow">撤离名册　${both?18:17} 人　　结局　${(prior|key)===3?'2 / 2':'1 / 2'}</div>
    <div class="m-actions"><button class="btn primary" data-n="choice">回到抉择</button>
    <button class="btn" data-n="new">重玩支线</button><button class="btn" data-a="menu">返回标题</button></div></div>`,{
      '[data-n=choice]':()=>G.onRetry(NORTH,'choice'),
      '[data-n=new]':()=>G.onRetry(NORTH,'start'),
      '[data-a=menu]':()=>G.showTitle(),
    });
}
export function leaveNorth(){
  if(!run)return;
  G.otherPrompt=false; G.north=null;
  clear5();hideNorth();winter(false);
  setIndoor([]);IN.u.uSnowCov.value=0;
  if(T.dshk)T.dshk.yaw.visible=true;
  G.stats=run.stats;G.lvl=0;G.groundFn=null; G.levelUpdate=null; run=null;
}
export function startNorth(step=read('northStep')||'start'){
  G.leavePart5?.();G.leaveCave?.();G.resetCombat?.();clear5();reseed(1417);
  for(const c of T.cars)c.group.visible=false;
  if(T.wheels)T.wheels.visible=false;
  if(T.dshk)T.dshk.yaw.visible=false;
  G.mg5=false;G.lvl=NORTH; G.groundFn=snowHeight;G.v=G.vTarget=G.s=0;
  D.ck=NORTH;D.phase='north';D.t=D.rt=0;
  G.paused=false;G.state='play'; G.levelUpdate=updateNorth;
  winter(true);
  setIndoor([[-15.6,-.5,-12,-4.4,4.52,-5.6]], [[-10,1.4,-5.6,2.25]]);
  IN.u.uSnowCov.value=.44;
  const set=showNorth();
  const checkpoint=['choice','fuse','escort2','escort1'].includes(step);
  const pump=step==='escort2'||step==='fuse';
  const start=pump?V3(8.38,0,-14.3):checkpoint?V3(-9.92,0,-2.99):step==='knock'?V3(2.63,0,4.93):V3(2.85,0,15.4);
  resetPlayer(start,step==='knock'?1:pump?-.4:0);
  WP.clay=0;
  run=G.north={phase:'',elapsed:0,hold:0,power:checkpoint,open:checkpoint,turn:0,
    fused:false,released:false,lines:[],subtitle:0,stats:G.stats,knocks:0,knockIn:0,
    anya:worker('ANYA',-10,-6.74),kolya:worker('KOLYA',9.29,-17.71), guided:bright()};
  run.anya.h.hidden=!checkpoint;run.kolya.h.hidden=true;
  if(checkpoint){set.door.position.y=2.96;set.gate.enabled=false;}
  G.stats={shots:0,hits:0,kills:0,deaths:0,t0:G.real};
  HUD.show(true);HUD.fade(0,.5);
  if(step==='knock')beginKnocks(true);
  else if(step==='choice')found(true);
  else if(step==='fuse')divert(true);
  else if(step==='escort1'||step==='escort2')evacuate(step==='escort2',true);
  else {
    remember('start');
    musicMode('p1dark');
    HUD.locCard(['留灯人','北线 · 十四号道岔　07:46','矿山救援队　/　护送员']);
    talk(['夜班长',run.guided?'坐标收到了。维修队帮你清出了信号房的路。':'听得见吗？车上十六个人，灯房却发出去十七盏灯。',true],
      ['夜班长','我女儿叫安雅。她说北线的路摸黑也能走，可她最怕黑。',true],
      ['司机','道口没电。我把车停在北边，用蓝灯给你带路。',true]);
    objective('power','接通道岔电源，点亮路灯',LAND.switch,'道岔电箱');
  }
  animateNorth(0,run);
}
function updateNorth(dt) {
  const n=run;if(!n)return;
  n.elapsed+=dt;
  if (!P.alive)return;
  dialogue(dt);
  actorStep(n.anya,dt);actorStep(n.kolya,dt);
  poseCrew(n,dt);animateNorth(dt,n);
  switch(n.phase){
    case 'power':case 'fuse': {
      const main=n.phase==='power',at=near(main?LAND.switch:LAND.fuse);
      prompt(at?`长按 <kbd>F</kbd> ${main?'合上道岔电闸':'接通备用电源'}`:null);
      if(hold(dt,at,'KeyF',.86)) { if(main) beginKnocks();else defend(); }
      break;
    }
    case 'knock': {
      if((n.knockIn-=dt)<=0){
        play('knocks',{pos:LAND.door,vol:.87,ref:8,rev:.21});n.knockIn=8.8;
        if(n.elapsed>7&&!n.knocks&&!n.reminded){n.reminded=true;talk(['夜班长','敲门。三下，像我下夜班回来那样。',true]);}
      }
      const at=near(LAND.door,2.8)&&P.pos.z>-5.8;
      prompt(at?`按 <kbd>B</kbd> 回敲暖气管　${'●'.repeat(n.knocks)}${'○'.repeat(3-n.knocks)}`:null);
      if(at&&hit('KeyB')){
        play('clang',{pos:LAND.door,ref:3,rate:1.47-.1*n.knocks,vol:.39,rev:.38});
        n.knocks++; n.knockIn=6;
        if(n.knocks===3)found();
      }
      break;
    }
    case 'choice':{
      if(n.elapsed>.62&&!n.met){walk(n.anya,[[-10,-5.51],[-10,-4.91]],1.33);n.met=true;}
      if(n.elapsed<n.choiceDelay||n.lines.length||n.subtitle>1.65)break;
      if(!n.deciding){
        n.deciding=true;
        HUD.objective('选择撤离路线，或折返泵房救人');
      }
      const at=near(LAND.door,3.52);
      prompt(at?'长按 <kbd>F</kbd> 先送安雅上车　 /　 长按 <kbd>B</kbd> 折返泵房救人':null);
      const k=key('KeyB')?'KeyB':'KeyF';
      if(hold(dt,at,k,1.02)){
        n.lines=[];n.subtitle=0;
        if(k==='KeyB')divert();else evacuate(false);
      }
      break;
    }
    case 'guard':{
      const ok=dist(LAND.wheel)<11.5&&n.anya.path.length===0;
      n.anya.h.crouchT=n.anya.path.length?0:1;
      if(ok)n.guard+=dt;
      const pct=n.guard/n.duration;
      HUD.setUpload(100*pct,!ok,ok?Math.floor(100*pct)+'%':n.anya.path.length?'等安雅到达泵房':'回到泵房附近','绷紧钢索');
      if(pct>.47&&!n.wave2){
        n.wave2=true;wave([[16,-38,11,-30,'smg'],[-7,-25,-1,-18,'ak']]);
        talk(['安雅','听见了。他在敲钢索。还活着！']);
      }
      if(pct>=1){
        HUD.setUpload(null);talk(['安雅','现在！转红色手轮，我拉他上来。']);
        objective('valve','转动红色手轮，打开检修井',LAND.wheel,'泄水阀');
      }
      break;
    }
    case 'valve': {
      const at=near(LAND.wheel,2.45)&&P.pos.z>-20;
      prompt(at?'长按 <kbd>F</kbd> 转动手轮':null);
      if(hold(dt,at,'KeyF',1.85))release();
      else n.turn=n.hold/1.85;
      break;
    }
    case 'rise':{
      if(n.elapsed>4.35)evacuate(true);
      break;
    }
    case 'escort':{
      const waiting=n.anya.path.length||n.kolya.path.length;
      const at=near(LAND.truck,3.62);
      prompt(at?(waiting?'等同伴抵达救援车':'长按 <kbd>F</kbd> 上车撤离'):null);
      if(!waiting&&!n.arrived){
        n.arrived=true;
        talk(['司机',n.detour?'十六，加上这两个……老头，你不是说十七吗？':'人到齐了。那边那盏灯怎么还亮着？',true]);
      }
      if(hold(dt,at&&!waiting,'KeyF',1.12))ending();
      break;
    }
  }
}
