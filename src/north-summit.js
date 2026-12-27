import { G, clamp, smooth, damp, V3 } from './core.js';
import { P } from './player.js';
import { HUD } from './hud.js';
import { A, play, musicMode } from './audio.js';
import { playAccent } from './fieldmix.js';
import { hit, key } from './input.js';
import { RIDGE as R } from './north-ridge.js';
import { objective, talk, near, prompt, lock, hold, strike, remember, transition, code } from './north-action.js';
import { dial } from './north-ui.js';

const deg=Math.PI/180;
const phases=['surveyA','surveyB'];
const steer=()=>Number(key('KeyD')||key('ArrowRight'))-Number(key('KeyA')||key('ArrowLeft'));
const bearing=p=>Math.atan2(R.dish.x-p.x,p.z-R.dish.z);
function reachMast(n){
  n.vision=0;n.clock='08:03';n.bearing=bearing(R.surveyB);
  objective('mast','上到中继塔，让矿区的电台够得到山外',R.mast,'中继塔');
  remember(n.detour?'mast2':'mast1');
}
function lights(n){
  n.mast=1;n.clock='08:09';
  const i=n.beacons;
  if(i<3){
    objective('beacon',`标出安全山口　·　点亮第 ${i+1} 盏引航灯`,R.beacons[i],`引航灯 ${i+1}`);
  }else{
    objective('radio','去山脊尽头，把北坡航线发给搜救机',R.radio,'山顶电台');
    n.clock='08:14';
    remember(n.detour?'radio2':'radio1');
  }
}
export function startSummit(n,step){
  n.clock='07:52';n.detour=step.endsWith('2');n.lampLeft=!n.detour;
  n.bearing=0;n.mast=0;n.beacons=0;n.transmit=0;n.pitch=.071;
  n.survey=0;n.tones=0;n.pulse=0;n.dialT=0;n.knocks=0;
  musicMode('p5calm');
  if(step.startsWith('radio')){
    n.beacons=3;lights(n);talk('N_S01');
  }else if(step.startsWith('mast')){
    reachMast(n);
    talk('N_S02');
  }else{
    remember(step);
    HUD.locCard(['山口','北坡旧航路　/　07:52','海拔 1 830 米']);
    talk('N_S04',
      'N_S03','N_S25',
      'N_S05',
      'N_S06');
    objective('surveyA','去山口的测向台，寻找雷达站的信号',R.surveyA,'一号测向台');
  }
}
function startSearch(n,i){
  n.dialT=0;n.tones=0;n.survey=i;
  n.bearing=(i?104:11)*deg;n.vision=39;lock(true);
  P.pitch=.14;P.yaw=-n.bearing;
  objective('scan',i?'从第二处山口确认交点':'找出信号最强的方向');
}
function scan(n,dt){
  const point=R[phases[n.survey]];
  const target=bearing(point);
  n.dialT+=dt;
  const before=Math.abs(target-n.bearing);
  const k=14+28*smooth((before/deg-3)/12);
  n.bearing=clamp(n.bearing+steer()*dt*k*deg,-10*deg,140*deg);
  const signal=Math.abs(target-n.bearing)/deg, strength=1-smooth(signal/39);
  const ok=signal<3.25||n.dialT>32&&signal<6;
  const heading=String(Math.round(n.bearing/deg));
  P.yaw=-n.bearing;
  P.pitch=damp(P.pitch,Math.atan2(R.dish.y-P.pos.y-1.62,Math.hypot(R.dish.x-P.pos.x,R.dish.z-P.pos.z)),4.3,dt);
  n.vision=damp(n.vision,42-17*strength,4,dt);
  if((n.tones-=dt)<=0){play('beacon',{vol:.13+.14*strength,rev:0,rate:.69+.77*strength});n.tones=1.21-strength*.97;}
  const hint=n.dialT>6?target>n.bearing?'　向右偏转 →':'　← 向左偏转':'';
  dial(`方位　${heading}°　　信号　${Math.round(strength*100)}%`,ok?'收到脉冲　·　按住 <kbd>F</kbd> 记录方位':`<kbd>A</kbd> <kbd>D</kbd> 转动天线${hint}`,strength);
  if(hold(dt,ok,'KeyF',.94)){
    lock(false);n.vision=0;
    n.bearing=target;play('knocks',{vol:.46});
    if(!n.survey){
      n.clock='08:02';
      if(n.guided){
        reachMast(n);
        playAccent(A,'DISPATCH');
        talk('N_S07',
          'N_S08',
          'N_S09');
      }else{
        objective('surveyB','一道方位线不够，去第二座测向台交叉定位',R.surveyB,'二号测向台');
        talk('N_S10');
      }
    }else{
      reachMast(n);
      talk('N_S11',
        'N_S12');
    }
  }
}
export function summitStep(n,dt){
  if(phases.includes(n.phase)){
    const i=phases.indexOf(n.phase),at=near(R[n.phase],2.53);
    prompt(at?'按 <kbd>F</kbd> 使用测向台':null);
    if(at&&hit('KeyF'))startSearch(n,i);
    return;
  }
  switch(n.phase){
    case 'scan':scan(n,dt);break;
    case 'mast':{
      const at=near(R.mast,2.8);
      if(!at){prompt();break;}
      if(n.detour){
        if(!n.backup){n.backup=true;talk('N_S13');}
        prompt('按住 <kbd>F</kbd> 接通科利亚送来的电，升起中继塔');
        const ok=hold(dt,at,'KeyF',2.73);
        n.mast=ok?1:n.hold;
        if(ok){strike(R.mast);lights(n);}
      }else{
        prompt('按 <kbd>F</kbd> 展开手摇柄');
        if(hit('KeyF')){
          lock(true);n.crank=0;n.lastDir='';n.using=true;
          objective('crank','交替按 A、D 手动升起中继塔');n.using=true;
          talk('N_S14');
        }
      }break;
    }
    case 'crank':{
      const want=n.crank%2?'KeyD':'KeyA';
      if(hit(want)){
        n.crank++;n.strike=.24;
        play('ratchet',{vol:.33,rate:1.19+n.crank*.03});
      }
      n.mast=damp(n.mast,n.crank/8,8,dt);
      dial(`手摇绞盘　${n.crank} / 8`,`交替按键　·　下一下 <kbd>${n.crank%2?'D':'A'}</kbd>`,n.mast);
      if(n.crank>=8&&n.mast>.981){lock(false);strike(R.mast);lights(n);}
      break;
    }
    case 'beacon':{
      const i=n.beacons,p=R.beacons[i],at=near(p,2.74);
      prompt(at?`按 <kbd>B</kbd> 点亮引航灯　${code(i)}`:null);
      if(at&&hit('KeyB')){
        strike(p);n.beacons++;play('breaker',{vol:.48,rate:.94+.07*n.beacons});
        if(i===0)talk('N_S15');
        if(i===1)talk(n.detour?'N_S21':'N_S22');
        if(i===2)talk('N_S16');
        lights(n);
      }break;
    }
    case 'radio':{
      const at=near(R.radio,2.65);
      prompt(at?'按 <kbd>F</kbd> 接入搜救频道':null);
      if(at&&hit('KeyF')){
        objective('reply','收到回音后，敲三下确认通信',R.radio,'电键');
        play('knocks',{vol:.75});talk('N_S17');
      }break;
    }
    case 'reply':{
      const at=near(R.radio,2.7);
      prompt(at?`按 <kbd>B</kbd> 回三声　${code(n.knocks)}`:null);
      if(at&&hit('KeyB')){
        play('tap',{vol:.49,rate:1.33});n.strike=.3;n.knocks++;
        if(n.knocks===3){
          objective('transmit','把东站方位和山口灯号发给搜救台',R.radio,'电键');
          talk('N_S18');
        }
      }break;
    }
    case 'transmit':{
      const at=near(R.radio,2.7);
      prompt(at?'按住 <kbd>F</kbd> 发送北坡航线':null);
      const sent=hold(dt,at,'KeyF',2.36);
      n.transmit=sent?1:n.hold;
      if(sent){
        objective('message','听取搜救台的回电',R.radio,'收报机');
        n.clock='08:17';playAccent(A,'DISPATCH');
        talk('N_S19',
          'N_S20',
          n.detour?'N_S23':'N_S24');
      }break;
    }
    case 'message':
      if((!n.lines.length&&n.subtitle<=.1)||hit('Space')){
        transition('lanterns','08:17　/　北坡旧航路','三盏灯',
          '维克托沿来路走回去。他把挡风板又钉紧了一点。雪会盖住脚印，灯得一直亮到晚上。',[
            'flight','断桥当夜　/　搜救航线','东站',
            '搜救机组看见了第三盏灯。\n机头越过山口，转向东站。','end',7.2
          ],6.7);
      }
      break;
  }
}
