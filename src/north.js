// The keeper. A civilian's parallel account of the campaign, in four physical
// locations with its own checkpoints. No combat encounter is created here.
import { G, reseed, V3, clamp } from './core.js';
import { read, save } from './preferences.js';
import { A, play, musicMode, stopAllLoops } from './audio.js';
import { playAccent } from './fieldmix.js';
import { clearHumans } from './humans.js';
import { clearFX } from './fx.js';
import { HUD } from './hud.js';
import { P, resetPlayer } from './player.js';
import { W } from './world.js';
import { T } from './train.js';
import { WP } from './weapon.js';
import { input, hit, key, clearInput } from './input.js';
import { clear5 } from './part5.js';
import { D } from './director.js';
import { IN, setIndoor } from './indoor.js';
import { snowHeight, showNorth, hideNorth, animateNorth } from './north-set.js';
import { RAIL, showRail, hideRail, railFloor, animateRail } from './north-rail.js';
import { PUMP, floorPump, showPump, hidePump, animatePump } from './north-pump.js';
import { RIDGE, showRidge, hideRidge, floorRidge, animateRidge } from './north-ridge.js';
import { startLine,lineStep } from './north-line.js';
import { startYard,yardStep } from './north-yard.js';
import { startGallery,galleryStep } from './north-gallery.js';
import { startSummit,summitStep } from './north-summit.js';
import { dialogue, hush, panel, prompt, remember, transition } from './north-action.js';
import { startShift,clearShift,slide,dial,updateShift, scrollJournal } from './north-ui.js';
import { leaveWork } from './north-tools.js';
import { countSignals } from './signals.js';
import { setStill } from './reel.js';

export const NORTH=8;
let run, look;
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


const areas={
  rail:{floor:railFloor,open:showRail,hide:hideRail,animate:animateRail,step:lineStep,start:startLine,title:'十四号道岔',
    env:[0x8397aa,0x2e4765,.0105,0xffd198,1.52,0xb9d5ef,0x8593aa,.76,1.06,.52,.52,.38]},
  yard:{floor:snowHeight,open:showNorth,hide:hideNorth,animate:animateNorth,step:yardStep,start:startYard,title:'北线泵站',
    env:[0x586f83,0x1a304a,.019,0x9dcbff,.71,0xaccdff,0x586c92,.57,1.06,.33,.66,.44]},
  pump:{floor:floorPump,open:showPump,hide:hidePump,animate:animatePump,step:galleryStep,start:startGallery,title:'地下检修廊',
    env:[0x203641,0x0a1d22,.031,0x90d3f4,.18,0x9dcee2,0x537c92,.5,1.05,.24,1,0]},
  ridge:{floor:floorRidge,open:showRidge,hide:hideRidge,animate:animateRidge,step:summitStep,start:startSummit,title:'北坡旧航路',
    env:[0x96acbe,0x475e79,.0059,0xffd4ae,1.74,0xb8d5f9,0x7789a6,.9,.97,.63,.17,.47]}
};
function weather(n){
  const outside=n.zone!=='pump',high=n.zone==='ridge';
  const [fog,sky,dist,sun,lum,hemi,base,fill,ex,env,night,cover]=areas[n.zone].env;
  n.night=night;IN.u.uSnowCov.value=cover;
  const u=W.sky.material.uniforms;
  W.fogColor.set(fog);W.fogDensity=W.fogTarget=G.scene.fog.density=dist;
  G.scene.fog.color.set(fog);G.scene.background.set(fog);
  u.top.value.set(sky);u.bot.value.set(fog);u.uNight.value=night;
  W.sun.color.set(sun);W.sun.intensity=lum;
  W.sunDir.set(high?.71:.48,high?.39:.44,high?-.57:-.83).normalize();
  u.sunDir.value.copy(W.sunDir); W.hemi.color.set(hemi); W.hemi.groundColor.set(base);W.hemi.intensity=fill;
  G.renderer.toneMappingExposure=ex;G.scene.environmentIntensity=env;
  W.snowWind.set(high?5.4:2.44,high?-2.3:-1.97,.38);
  W.snow.visible=W.sky.visible=outside;
  if(W.mtn)W.mtn.visible=outside&&!high;
  for(const d of W.drift||[])d.visible=outside&&!high;
}
function spawn(step){
  if(step==='cart')return ['rail',V3(11.9,0,19.44),.76];
  if(step==='signal')return ['rail',V3(3.54,0,11.53),-.21];
  if(step==='wire')return ['rail',V3(9.31,0,-5.98),-.15];
  if(step==='knock')return ['yard',V3(2.63,0,4.93),1];
  if(step==='power')return ['yard',V3(2.85,0,15.4),0];
  if(['choice','window','escort1','fuse'].includes(step))return ['yard',V3(-9.92,0,-2.87),0];
  if(['escort2','valve'].includes(step))return ['yard',V3(9.25,0,-14.31),-.4];
  if(step==='intake')return ['pump',PUMP.start,0];
  if(step==='locker')return ['pump',V3(12,0,-34),1.83];
  if(/^(ridge|mast|radio)[12]$/.test(step)){
    const h=step.startsWith('mast')?RIDGE.mast:step.startsWith('radio')?RIDGE.radio:null;
    if(h)return ['ridge',V3(h.x,floorRidge(h.x,h.z+3.38),h.z+3.38),0];
    return ['ridge',RIDGE.start,-.113];
  }
  return ['rail',RAIL.start,.111];
}
function releaseArea(n,carry=false){
  if(!n.zone)return;
  n.ambient?.stop();n.ambient=null;
  areas[n.zone].hide();n.zone='';
  clearHumans();clearFX();G.boxes.length=0;
  setIndoor([]);IN.u.uSnowCov.value=0;leaveWork();
  n.anya=n.kolya=n.driver=null;
  n.shot=null;n.jumpers=null;n.transition=null;n.panel='';n.vision=0;
  HUD.root.classList.remove('letterbox');
  slide();dial();if(!carry)hush();
}
function enter(step,carry=false){
  const n=run;
  releaseArea(n,carry);
  const [zone,pos,yaw]=spawn(step),part=areas[zone];
  n.signed=zone!=='rail';
  n.zone=zone;n.location=part.title;n.strike=n.flash=n.pulse=n.tones=0;
  n.move=1;n.light=true;n.rattle=0;n.using=false;n.key=null;n.hold=0;
  n.lampLeft=false;n.pitch=0;
  G.groundFn=part.floor;
  weather(n);
  if(zone==='yard')setIndoor([[-15.6,-.5,-12,-4.4,4.52,-5.6]],[[-10,1.4,-5.6,2.25]]);
  if(zone==='rail')setIndoor([[9.77,-.05,15.26,19.03,3.8,22.79]],[[14.4,1.6,22.74,2.46],[9.76,1.53,19,4]]);
  const set=part.open();
  resetPlayer(pos,yaw);
  WP.clay=WP.nades=0;
  clearInput();HUD.clearScene();HUD.show(true);HUD.fade(0,.59);
  // clearScene hides the subtitle. Restore its display only, without
  // replaying the clip, logging it twice or restarting its timer.
  if(carry&&n.speaking)HUD.say(...n.history[n.history.length-1]);
  remember(step);
  part.start(n,step,set);
  P.pitch=n.pitch;
  WP.equipWork();
  part.animate(0,n);updateShift(n);
}
export function leaveNorth(){
  if(!run)return;
  releaseArea(run);clearShift();
  G.otherPrompt=false;G.north=null;
  clear5();winter(false);
  W.sky.visible=W.snow.visible=true;
  if(W.mtn)W.mtn.visible=true;
  for(const d of W.drift||[])d.visible=true;
  if(T.dshk)T.dshk.yaw.visible=true;
  G.stats=run.stats;G.lvl=0;G.groundFn=null;G.levelUpdate=null;
  run=null;
}
export function startNorth(step=read('northStep')||'start'){
  G.leavePart5?.();G.leaveCave?.();G.resetCombat?.();clear5();reseed(1417);
  for(const c of T.cars)c.group.visible=false;
  if(T.wheels)T.wheels.visible=false;
  if(T.dshk)T.dshk.yaw.visible=false;
  G.mg5=false;G.lvl=NORTH;G.v=G.vTarget=G.s=0;
  D.ck=NORTH;D.phase='north';D.t=D.rt=0;
  G.paused=false;G.state='play';G.levelUpdate=updateNorth;
  winter(true);startShift();
  run=G.north={
    stats:G.stats,world:W,phase:'',zone:'',panel:'',task:'',shot:null,transition:null,elapsed:0,hold:0,turn:0,
    lines:[],history:[],subtitle:0,beacons:0,flood:0,detour:false,guided:read('rescue')==='1'&&countSignals()===4
  };
  G.stats={shots:0,hits:0,kills:0,deaths:0,t0:G.real};
  enter(step);
}
function updateNorth(dt){
  const n=run;if(!n||!P.alive)return;
  if(n.panel==='book'){
    if(key('ArrowUp')||key('ArrowDown'))scrollJournal((key('ArrowDown')?1:-1)*dt*420);
    if(!key('Tab')){
      panel();HUD.objective(n.task);HUD.setMarker(n.goal,n.label);
    }
    return;
  }
  if(!n.panel&&!n.shot&&!n.transition&&P.enabled&&!P.mantle&&hit('Tab')){
    panel('book');input.down.add('Tab');return;
  }
  n.elapsed+=dt;
  if(n.transition){
    const {next,seconds,travel}=n.transition;
    const skip=n.elapsed>.38&&hit('Space');
    if(travel&&!skip)dialogue(dt);
    if(n.elapsed>=seconds||skip){
      if(Array.isArray(next))transition(...next);
      else if(next==='end')ending(n);
      else enter(next,travel&&!skip);
    }
    return;
  }
  // This runs before player movement. Consume a conversation press here,
  // even on the final syllable, so the same press cannot jump or mantle.
  if(n.phase==='choice'&&(n.speaking||n.lines.length)&&hit('Space')){
    input.pressed.delete('Space');
    if(n.speaking)n.subtitle=0;
  }
  if(!n.panel)dialogue(dt);
  else if(n.speaking)n.subtitle=Math.max(0,n.subtitle-dt);
  n.strike=Math.max(0,n.strike-dt);n.pulse=Math.max(0,n.pulse-dt);n.flash=n.pulse>0;
  if(input.lmbPressed&&P.enabled&&!n.lampLeft&&n.phase!=='signal'){
    n.light=!n.light;play('push',{vol:.34,rate:n.light?1.09:.84});
  }
  const part=areas[n.zone],locked=!P.enabled;
  part.step(n,dt);
  // A film, panel or the third knock can hand control back on this frame.
  if(locked||n.phase==='choice'&&n.lines.length)input.pressed.delete('Space');
  if(n.transition)return;
  part.animate(dt,n);updateShift(n);
}
function ending(n){
  if(G.state!=='play')return;
  const both=n.detour,key=both?2:1,prior=Number(read('northEndings'))&3;
  save('northEndings',prior|key);save('northLast',key);save('northStep','');
  slide();clearShift();leaveWork();
  G.state='end';G.paused=false;clearInput();input.enabled=false;G.otherPrompt=false;
  if(document.pointerLockElement)document.exitPointerLock();
  musicMode('off');stopAllLoops();playAccent(A,both?'ALLHOME':'DISPATCH');
  HUD.show(false);HUD.say(null);prompt();HUD.setMarker(null);HUD.setHold(null);
  const title=both?'第十八个人':'窗前的灯';
  const text=both?
    '救援车开进东岗。安雅把十七号灯交回去，灯房的人说，人齐了。她没让他关窗。科利亚还站在台阶下面，手里攥着那张写了名字的车票。':
    '东岗的名册签满了。安雅把最后一杯茶留在车上。入夜以后，南井救援队循着窗前的灯找到了检修梯。';
  const last=both?'安雅　「爸，别数灯，数人。」':'南井救援记录　格栅后面传来三下敲击。';
  HUD.showMenu('end',`<div class="winter-picture"></div><div class="m-card wide winter-end">
    <div class="m-eyebrow">留灯人　 /　 北线救援记录</div><div class="m-h">${title}</div>
    <p>${text}</p><blockquote>${last}</blockquote>
    <div class="m-eyebrow">已撤离　${both?18:17} 人　　结局　${(prior|key)===3?'2 / 2':'1 / 2'}</div>
    <div class="m-actions"><button class="btn primary" data-n="choice">回到抉择</button>
    <button class="btn" data-n="new">重玩支线</button><button class="btn" data-a="menu">返回标题</button></div></div>`,{
    '[data-n=choice]':()=>G.onRetry(NORTH,'choice'),
    '[data-n=new]':()=>G.onRetry(NORTH,'start'),
    '[data-a=menu]':()=>G.showTitle(),
  });
  setStill(HUD.menu.querySelector('.winter-picture'),both?'lamps':'vigil');
}
