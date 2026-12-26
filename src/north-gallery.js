import { G, clamp, damp, smooth } from './core.js';
import { P } from './player.js';
import { HUD } from './hud.js';
import { key,hit } from './input.js';
import { play, musicMode, loop } from './audio.js';
import { PUMP as L, pumpGust } from './north-pump.js';
import { talk, prompt, near, dist, objective, hold, transition, remember, strike, code } from './north-action.js';
import { dial } from './north-ui.js';

const phases=['intake','bypass','relief'];
const names=['二号进水阀','一号旁通阀','三号泄压阀'];
const tasks=['跟着进水管走，关掉二号进水阀','去东侧开一号旁通阀，架高步道能绕开漏汽点','沿东侧通道往北，在尽头打开三号泄压阀'];
const labels=['进水 · 02','旁通 · 01','泄压 · 03'];
function wheel(n,i){
  n.pumpMask=(1<<i)-1;
  n.latched=false;n.needsLift=false;n.pressureT=i*.55;
  objective(phases[i],tasks[i],L[phases[i]],labels[i]);
}
export function startGallery(n,step){
  n.lockerVoice=L.locker;
  n.detour=true;n.light=true;n.lampLeft=false;n.clock='07:04';
  n.pumpMask=0;n.sting=0;n.knocks=0;n.knockIn=.41;
  n.ambient=loop('wind',{vol:.14,rate:.43});
  musicMode('p1dark');
  if(step==='locker'){
    n.pumpMask=7;n.flood=.1;n.clock='07:14';
    objective('locker','听敲击声，到格栅前确认科利亚的位置',L.locker,'格栅');
    talk('N_G01');
  }else{
    n.flood=.77;remember('intake');
    HUD.locCard(['检修廊','泵站地下二层　/　07:04','排水顺序　02　→　01　→　03']);
    talk('N_G02',
      'N_G03');
    wheel(n,0);
  }
}
function spray(n,dt){
  n.sting=Math.max(0,n.sting-dt);
  n.ambient?.setVol(.14+.06*n.flood);
  let warning=0;
  for(const [i,pos] of L.steam.entries()){
    const d=dist(pos);
    if(d>7.3)continue;
    const power=pumpGust(i,n);
    warning=Math.max(warning,power*(1-smooth((d-2)/5)));
    if(d<1.59&&power>.45&&P.pos.y<.36&&n.sting<=0){
      n.sting=.51;
      P.damage(29,pos);P.addShake(.21);
      HUD.toast('蒸汽灼伤　·　退开等雾散');
    }
  }
  n.move=(1-n.flood*(P.pos.y>.5?.016:.31))*(warning>.65?.86:1);
  if(warning>.36&&n.sting===0){
    dial('排气口　/　正在喷汽','蒸汽停歇时通过，或走架高的步道',warning);
  }else dial();
}
export function galleryStep(n,dt){
  const water=[1,.72,0,.38,0,0,0,.08][n.pumpMask]??1;
  n.flood=damp(n.flood,water,n.pumpMask?.31:.052,dt);
  spray(n,dt);
  const i=phases.indexOf(n.phase);
  if(i>=0){
    const pos=L[n.phase],at=near(pos,2.47);
    if(!at){
      if(n.latched||n.key){n.latched=false;n.key=null;n.hold=0;HUD.setHold(null);}
      const wrong=phases.find((p,j)=>j>i&&near(L[p],2.1));
      prompt(wrong?`管压过高　·　先去${names[i]}`:null);return;
    }
    n.pressureT+=dt;
    const swing=.5-.5*Math.cos(n.pressureT*(i===1?2.26:2.54));
    const safe=swing<.38;
    if(n.needsLift&&!key('KeyF'))n.needsLift=false;
    if(hit('KeyF')&&!n.needsLift&&!n.latched){
      if(safe){n.latched=true;strike(pos,.94);}
      else{
        n.needsLift=true;P.addShake(.058);play('clang',{vol:.27,rate:.77});
      }
    }
    if(!key('KeyF'))n.latched=false;
    const label=n.latched?'已咬合　·　继续按住 F':n.needsLift?'松开 F，等表压降下来':safe?'低压　·　现在按住 F':'等待低压区';
    dial(names[i]+'　 /　'+label,n.latched?'顺着手轮转到底':swing<.38?'表压低于 38%　●　可操作':'当前表压　'+Math.round(swing*100)+'%',n.latched?n.hold:swing);
    prompt(n.latched?null:'低压时按住 <kbd>F</kbd> 转动手轮');
    if(hold(dt,n.latched,'KeyF',[1.66,1.42,1.84][i])){
      n.pumpMask|=1<<i;strike(pos,1.04);P.addShake(.11);
      if(i===0){
        talk('N_G04',
          'N_G05');
        wheel(n,1);
      }else if(i===1){
        n.clock='07:09';talk('N_G06','N_G07');
        wheel(n,2);
      }else{
        n.clock='07:14';remember('locker');
        objective('locker','听敲击声，到格栅前确认科利亚的位置',L.locker,'格栅');
        talk('N_G08');
      }
    }
    return;
  }
  if(n.phase==='locker'){
    const at=near(L.locker,2.7);
    if((n.knockIn-=dt)<=0){
      play('knocks',{pos:L.locker,vol:.86,ref:8,rev:.49});n.knockIn=7.5;
    }
    prompt(at?`按 <kbd>B</kbd> 给格栅后的人回信　${code(n.knocks)}`:null);
    if(at&&hit('KeyB')){
      strike(L.locker,.86+n.knocks*.08);n.knocks++;n.knockIn=6.1;
      if(n.knocks===3){
        objective('rope','从格栅缝里递下绞车的安全索',L.locker,'科利亚');
        talk('N_G09','N_G10');
      }
    }
  }else if(n.phase==='rope'){
    const at=near(L.locker,2.7);
    prompt(at?'按住 <kbd>F</kbd> 把绳索穿过格栅':null);
    if(hold(dt,at,'KeyF',1.44)){
      play('rustle',{vol:.68});
      objective('exit','从左边的独立检修梯回地面，到井口接他',L.exit,'上行梯');
      talk('N_G11',
        'N_G12');
    }
  }else{
    const at=near(L.exit,2.74);
    prompt(at?'按 <kbd>F</kbd> 攀梯回到地面':null);
    if(at&&hit('KeyF'))transition('relay','07:19　/　井下的声音','三个人','地面上，三个人正顶着风雪往旧雷达站走。安雅守在井口，等钢索绷紧。','valve');
  }
}
