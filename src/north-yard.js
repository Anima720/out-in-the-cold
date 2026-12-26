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
    talk(['安雅','钢索绷紧了。爸，你稳住那边，我拉他上来。']);
    musicMode('p5calm');
  }else if(step==='escort1'||step==='escort2')evacuate(n,step==='escort2',true);
  else{
    remember('power');
    musicMode('p1dark');
    HUD.locCard(['三声','北线泵站　/　06:38','信号房与泵房共用一条暖气管']);
    talk(['司机','就在北门，你看得见车灯吗？',true],['维克托','看得见。先别按喇叭。'],
      ['维克托','管子里有声音。']);
    objective('power','接上应急照明，沿暖气管找安雅',L.switch,'照明电箱');
  }
}
function beginKnocks(n){
  n.power=true;remember('knock');n.clock='06:44';n.knockIn=.1;
  n.knocks=0;
  play('clink',{vol:.61});FX.flash(L.switch,0xffbc76,9,6,.14);
  talk(['维克托','一、二……三。小时候我下夜班，总是这样敲门。']);
  objective('knock','听三声敲击，找左侧绿房子，再用扳手回敲',L.door,'信号房');
}
function found(n,retry=false){
  n.open=true;n.power=true;n.met=retry;n.clock='06:49';
  const a=n.anya;
  a.h.hidden=false;a.h.crouchT=0;
  hush();
  if(!retry){
    play('doorkick',{pos:L.door,ref:5,vol:.46});playAccent(A,'DISPATCH');
    talk(['安雅','爸！我还以为你也在桥上。'],
      ['维克托','你的灯还亮着。咱们走。'],
      ['安雅','等一下。科利亚还在下面。'],
      ['维克托','他昨晚就下班了。我划掉的名字。'],
      ['安雅','那会儿有三个人在等罐笼。科利亚听见他们喊，折回来替我守排水闸。'],
      ['维克托','车上那三个……是他放上来的？'],
      ['安雅','嗯。桥一断，水就把他堵在检修廊了。']);
  }else talk(['安雅','科利亚为了救出罐笼里的三个人，折回来替我守闸。现在换我们了。']);
  remember('choice');
  objective('choice','到安雅身边，听她讲清井下的情况',L.door,'安雅');
  musicMode('p5calm');
}
function outbound(n){
  n.detour=false;remember('window');
  objective('window','把十七号灯放在信号房窗前，给南井救援队留记号',window17,'窗台');
  talk(['安雅','我在这儿等你。灯就挂窗台上，隔着风雪也认得出。']);
}
function divert(n,retry=false){
  n.detour=true;n.clock='06:55';remember('fuse');
  n.anya.h.crouchT=0;
  if(!retry){
    walk(n.anya,[[-5.75,-3.35],[-2.93,-4.27],[-2.91,-11],[2,-13.56],[8.62,-13.39],[10.36,-17.02]],3.29);
    talk(['维克托','安雅，去绞车那儿接我。电瓶接上之前，别碰井盖。'],
      ['安雅','检修廊的梯子在泵房背后，开关旁边。爸，我在上头等你。']);
  }else n.anya.h.pos.set(10.36,0,-17.02);
  objective('fuse','去泵房后面的黄箱，把电瓶接到绞车上',L.fuse,'备用电箱');
  musicMode('p2ride');
}
function release(n){
  n.released=true;n.turn=1;
  play('clang',{pos:L.wheel,vol:.65,ref:7});FX.flash(L.wheel,0xffd5a5,11,5,.3);
  n.kolya.h.hidden=false;n.kolya.h.pos.set(9.29,-1.78,-17.71);
  talk(['科利亚','你俩敲管子，整条巷子都听见了。'],['安雅','谁让你连盏灯都没带。手给我。']);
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
    talk(['维克托','司机，别关门。名单上得再添一个名字。',true]);
  }else{
    walk(a,[[-5.77,-3.14],...road,[-1.1,-41.42]],2.82);
    talk(['维克托','拿上车载台，我们替他叫南井的人。'],
      ['安雅','我上车就把他的位置报给他们。']);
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
          talk(['安雅','听见绞车了。进去以后跟着管道走，先找二号阀。',true]);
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
          n.reminded=true;talk(['维克托','是信号房那头。门口那根管子……']);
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
      if(!at||!n.met)break;
      if(n.lines.length||n.subtitle>1.54){
        prompt('按 <kbd>空格</kbd> 下一句');
        if(hit('Space'))n.subtitle=0;
        break;
      }
      prompt('按 <kbd>F</kbd> 和安雅商量救援方案');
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
        talk(['司机',n.detour?'科利亚？你怎么还在这儿？':'车载台在后边。快，接南井。']);
      }
      prompt(at?(waiting?'等同伴抵达救援车':n.detour?'按住 <kbd>F</kbd> 扶两人上车':'按住 <kbd>F</kbd> 接上车载电台'):null);
      if(hold(dt,at&&!waiting,'KeyF',1.11)){
        if(n.detour){
          transition('extract','07:32　/　北门','车票背面','司机在名单上找不到空格，撕下一张车票，写上第十八个名字。司机发动了车。电瓶重新充上电，安雅从杂音里听出了主井的呼号。','ridge2',7.5);
        }else{
          n.freq=34;
          objective('radioVan','沿短波刻度找到南井救援队',L.truck,'车载电台');
          talk(['安雅','南井留给我们的是八十一。爸，慢一点转，别让信号滑过去。']);
        }
      }break;
    }
    case 'radioVan':{
      if(!near(L.truck,4.2)){prompt();dial();break;}
      const delta=(key('ArrowRight')-key('ArrowLeft'));
      n.freq=clamp(n.freq+delta*27*dt,0,100);
      const s=1-smooth((Math.abs(n.freq-81)-1.91)/21),ok=Math.abs(n.freq-81)<=3.1;
      dial(`救援频道　${String(Math.round(n.freq)).padStart(2,'0')}　 /　 81`,
        ok?'南井已应答　·　按住 <kbd>F</kbd> 报告科利亚的位置':'<kbd>←</kbd> <kbd>→</kbd> 调谐　·　对准 81',s);
      if(hold(dt,ok,'KeyF',1.41)){
        n.clock='07:18';objective('accepted','南井救援队正在确认位置',L.truck,'车载电台');
        hush();talk(['安雅','南井，泵房检修廊有一名被困工人。叫科利亚。窗前有一盏灯。',true],
          ['南井救援队','记下了。我们从排水井过去。',true]);
      }break;
    }
    case 'accepted':
      if(n.elapsed>=7.5||hit('Space'))transition('vigil','07:24　/　北门','窗前的灯','南井救援队记下了科利亚的位置。车子拐弯时，安雅还站在后窗。上山途中，电台里有人在呼叫矿区。','ridge1');
      break;
  }
}
