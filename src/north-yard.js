import { G, V3, clamp, smooth } from './core.js';
import { P } from './player.js';
import { HUD } from './hud.js';
import { key,hit } from './input.js';
import { A, play, musicMode } from './audio.js';
import { playAccent } from './fieldmix.js';
import { LAND as L } from './north-set.js';
import { FX } from './fx.js';
import { worker, walk, poseCrew } from './north-crew.js';
import { talk, prompt, near, objective, hold, panel, transition, hush, remember, strike, code, dist } from './north-action.js';
import { choiceProgress, dial } from './north-ui.js';

const road=[[-2.96,-4.3],[-2.95,-12.4],[-2.98,-15.3],[-3.26,-21.1],[-1,-26.3],[.26,-33.8]];
const window17=V3(-6.88,1.63,-5.13);
const shaft=V3(9.29,.63,-17.7);
export function startYard(n,step,set) {
  n.clock='06:38';
  n.anya=worker('ANYA',-10,-6.74);
  n.kolya=worker('KOLYA',9.29,-17.71);
  // Stand in front of the open right door, clear of all three treads,
  // both escort destinations and the approach to the rear radio.
  n.driver=worker('RESCUER',L.truck.x+1.39,L.truck.z+.28);
  n.arrived=false;
  n.power=step!=='power';n.open=n.power&&step!=='knock';
  n.anya.h.hidden=!n.open;n.kolya.h.hidden=true;
  n.turn=n.reel=n.knocks=0;
  n.knockIn=.66;n.met=false;n.released=n.fused=false;
  n.aux=false;
  if(n.open){
    set.door.position.y=2.96;set.gate.enabled=false;
    n.anya.h.pos.set(-10,0,-4.91);n.anya.h.crouchT=0;
  }
  if(step==='knock')beginKnocks(n);
  else if(step==='choice')found(n,true);
  else if(step==='window')outbound(n);
  else if(step==='fuse')divert(n,true);
  else if(step==='valve'){
    n.anya.h.pos.set(10.36,0,-17.02);
    n.detour=true;n.fused=true;n.clock='07:21';
    objective('valve','和安雅一起绞起井里的安全索',L.wheel,'手轮');
    talk('N_Y01');
    musicMode('p5calm');
  }else if(step==='escort1'||step==='escort2')evacuate(n,step==='escort2',true);
  else{
    remember('power');
    musicMode('p1dark');
    HUD.locCard(['三声','北线泵站　/　06:38','信号房与泵房共用一条暖气管']);
    talk('N_Y02','N_Y03',
      'N_Y04');
    objective('power','接上应急照明，沿暖气管找安雅',L.switch,'照明电箱');
  }
}
function beginKnocks(n){
  n.power=true;remember('knock');n.clock='06:44';n.knockIn=.1;
  n.knocks=0;
  play('clink',{vol:.61});FX.flash(L.switch,0xffbc76,9,6,.14);
  talk('N_Y05');
  objective('knock','听三声敲击，找左侧绿房子，再用扳手回敲',L.door,'信号房');
}
function found(n,retry=false){
  n.open=true;n.power=true;n.met=retry;n.clock='06:49';n.choiceTip=false;
  const a=n.anya;
  a.h.hidden=false;a.h.crouchT=0;
  hush();
  if(!retry){
    play('doorkick',{pos:L.door,ref:5,vol:.46});playAccent(A,'DISPATCH');
    talk('N_Y06',
      'N_Y07',
      'N_Y08',
      'N_Y09',
      'N_Y10',
      'N_Y11',
      'N_Y12','N_Y29');
  }else talk('N_Y13');
  remember('choice');
  objective('choice','到安雅身边，听她讲清井下的情况',L.door,'安雅');
  musicMode('p5calm');
}
function outbound(n){
  n.detour=false;n.clock='06:54';remember('window');
  objective('window','把十七号灯放在信号房窗前，给南井救援队留记号',window17,'窗台');
  talk('N_Y14');
}
function divert(n,retry=false){
  n.detour=true;n.clock='06:55';remember('fuse');
  n.anya.h.crouchT=0;
  if(!retry){
    walk(n.anya,[[-5.75,-3.35],[-2.93,-4.27],[-2.91,-11],[2,-13.56],[8.62,-13.39],[10.36,-17.02]],3.29);
    talk('N_Y15',
      'N_Y16');
  }else n.anya.h.pos.set(10.36,0,-17.02);
  objective('fuse','去泵房后面的黄箱，把电瓶接到绞车上',L.fuse,'备用电箱');
  musicMode('p2ride');
}
function release(n){
  n.released=true;n.turn=1;
  play('clang',{pos:L.wheel,vol:.65,ref:7});FX.flash(L.wheel,0xffd5a5,11,5,.3);
  n.kolya.h.hidden=false;n.kolya.h.pos.set(9.29,-1.78,-17.71);
  talk('N_Y17','N_Y18');
  objective('rise','扶科利亚出检修井',shaft,'检修井');
}
function evacuate(n,both,retry=false){
  n.detour=both;n.turn=both?1:0;n.fused=n.released=both;n.clock=both?'07:26':'07:03';
  n.lampLeft=!both;remember(both?'escort2':'escort1');
  const a=n.anya,k=n.kolya;
  k.h.hidden=!both;k.h.crouchT=a.h.crouchT=0;
  if(both) {
    if(retry){a.h.pos.set(10.36,0,-17.02);k.h.pos.set(9.29,0,-16.57);}
    walk(a,[[9.8,-16.48],[7.69,-16.5],[5,-18.6],[1.73,-21.31],[1.55,-29.27],[2.56,-35.3],[2.9,-40.52]],2.68);
    walk(k,[[7.62,-16.68],[4.88,-19.52],[.46,-22.31],[.13,-29.55],[-1.36,-37.2],[-1.32,-41]],2.08);
    talk('N_Y19');
  }else{
    walk(a,[[-5.77,-3.14],...road,[-1.1,-41.42]],2.82);
    talk('N_Y20',
      'N_Y21');
  }
  objective('escort',both?'陪两人走到北门的救援车':'陪安雅到救援车，联络南井救援队',L.truck,'救援车');
  musicMode('p5calm');
}
export function yardStep(n,dt){
  poseCrew(n,dt);
  switch(n.phase){
    case 'power':case 'fuse':{
      const main=n.phase==='power',at=near(main?L.switch:L.fuse);
      prompt(at?`按住 <kbd>F</kbd> ${main?'接上照明':'接上绞车电瓶'}`:null);
      if(hold(dt,at,'KeyF',1.06)){
        if(main)beginKnocks(n);
        else{
          n.fused=true;strike(L.fuse);FX.flash(L.fuse,0x8dcaff,13,5,.17);
          talk('N_Y22');
          objective('hatch','沿备用电箱旁的检修梯下井',L.fuse,'检修梯');
        }
      }break;
    }
    case 'hatch':{
      const at=near(L.fuse,2.9);
      prompt(at?'按 <kbd>F</kbd> 下到检修廊':null);
      if(at&&n.elapsed>.28&&hit('KeyF'))transition('descent','07:00　/　北线泵房','水线','绞车只能把人拉上来。得先放低水位，科利亚才能走到井口。','intake');
      break;
    }
    case 'knock':{
      if((n.knockIn-=dt)<=0){
        play('knocks',{pos:L.door,vol:.97,ref:8,rev:.21});n.knockIn=7.84;
        if(n.elapsed>7&&!n.knocks&&!n.reminded){
          n.reminded=true;talk('N_Y23');
        }
      }
      const at=near(L.door,2.73)&&P.pos.z>-5.8;
      prompt(at?`按 <kbd>B</kbd> 回敲暖气管　${code(n.knocks)}`:null);
      if(at&&hit('KeyB')){
        strike(L.door,1.47-.1*n.knocks);n.knocks++;n.knockIn=6;
        if(n.knocks===3)found(n);
      }break;
    }
    case 'choice':{
      if(n.elapsed>.62&&!n.met){walk(n.anya,[[-10,-5.51],[-10,-4.91]],1.33);n.met=true;}
      const at=near(L.door,3.73);
      // The projected marker belongs to navigation, not to Anya's face.
      if(at&&HUD.mk)HUD.setMarker(null);
      if(!at&&!HUD.mk)HUD.setMarker(n.goal,n.label);
      if(!at||!n.met||n.lines.length||n.speaking){prompt();break;}
      prompt('<kbd>F</kbd> 和安雅商量救援方案');
      if(hit('KeyF')){
        hush();n.clock='06:54';panel('choice');
        objective('decide',null);
      }break;
    }
    case 'decide':{
      const k=key('KeyB')?'KeyB':'KeyF';
      const selected=hold(dt,true,k,.87,false);
      choiceProgress(n);
      if(selected){
        panel();hush();
        if(k==='KeyB')divert(n);else outbound(n);
      }break;
    }
    case 'window':{
      const at=near(window17,2.68)&&P.pos.z>-5.7;
      prompt(at?'按住 <kbd>F</kbd> 把十七号灯挂上窗台':null);
      if(hold(dt,at,'KeyF',.95)){
        play('clink',{vol:.47});evacuate(n,false);
      }break;
    }
    case 'valve':{
      const at=near(L.wheel,2.48)&&P.pos.z>-20;
      prompt(at?'按住 <kbd>F</kbd> 转动手轮，绷紧钢索':null);
      if(hold(dt,at,'KeyF',2.39))release(n);
      else n.turn=n.hold;
      break;
    }
    case 'rise':{
      if(n.elapsed>4.35)evacuate(n,true);
      break;
    }
    case 'escort':{
      const waiting=n.anya.path.length||n.kolya.path.length;
      const at=near(L.truck,3.68);
      if(!waiting&&!n.arrived){
        n.arrived=true;
        talk(n.detour?'N_Y27':'N_Y28');
      }
      prompt(at?(waiting?'等同伴抵达救援车':n.detour?'按住 <kbd>F</kbd> 扶两人上车':'按住 <kbd>F</kbd> 接上车载电台'):null);
      if(hold(dt,at&&!waiting,'KeyF',1.11)){
        if(n.detour){
          transition('extract','07:32　/　北门','车票背面','名册写满了。科利亚在车票背面签下第十八个名字。司机把绞车的电瓶接回车上，趁上山这段路给它充电。','ridge2',7.5);
        }else{
          n.freq=34;
          objective('radioVan','沿短波刻度找到南井救援队',L.truck,'车载电台');
          talk('N_Y24');
        }
      }break;
    }
    case 'radioVan':{
      n.tuning=near(L.truck,4.2);
      if(!n.tuning){hold(dt,false,'KeyF',1.41);prompt();dial();break;}
      const delta=(key('ArrowRight')-key('ArrowLeft'));
      n.freq=clamp(n.freq+delta*27*dt,0,100);
      const s=1-smooth((Math.abs(n.freq-81)-1.91)/21),ok=Math.abs(n.freq-81)<=3.1;
      dial(`救援频道　${String(Math.round(n.freq)).padStart(2,'0')}　 /　 81`,
        ok?'南井已应答　·　按住 <kbd>F</kbd> 报告科利亚的位置':'<kbd>←</kbd> <kbd>→</kbd> 调谐　·　对准 81',s);
      if(hold(dt,ok,'KeyF',1.41)){
        n.tuning=false;n.clock='07:18';objective('accepted','南井救援队正在确认位置',L.truck,'车载电台');
        // A quick tune can beat Anya's spoken directions. Keep the last
        // line and let her call over the radio as soon as she finishes it.
        talk('N_Y25',
          'N_Y26');
      }break;
    }
    case 'accepted':
      if(hit('Space'))hush();
      else if(n.elapsed<7.5||n.speaking||n.lines.length)break;
      transition('vigil','07:24　/　北门','窗前的灯','救援车拐上山路。安雅一直守在后窗，直到再也看不见信号房的灯。','ridge1');
      break;
  }
}
