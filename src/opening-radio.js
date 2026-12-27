import { smooth } from './core.js';
import { A, bytes64, parkScore } from './audio.js';
import { HUD } from './hud.js';

const messages=[
  ['中断的和谈','俄总统沃尔舍夫斯基启程赴汉堡，准备与美国谈判停火。\n飞行途中，马卡洛夫的人劫持了总统专机。',
    '总统在坠机中幸存，却落入马卡洛夫手中。\n马卡洛夫要他交出俄罗斯的核武器发射密码。'],
  ['柏林　·　迟来一步','总统拒绝交出密码。普莱斯和尤里潜入敌方据点，\n得知马卡洛夫要抓总统的女儿阿廖娜，逼她父亲就范。',
    '普莱斯立刻通知了三角洲部队的合金小队。\n队员们穿过柏林的交火区，眼看着阿廖娜被押上直升机。'],
  ['西伯利亚　·　钻石矿区','直升机的航迹指向西伯利亚东部的一座钻石矿。\n合金小队与普莱斯、尤里会合，突入矿区。',
    '队员们破门而入，先救出了阿廖娜。\n她告诉队员们，父亲被带到了矿井更深处。'],
  ['撤离频道　·　合金 0-1','突击队在井下救出了总统。撤离时，尤里被爆炸掀翻。\n普莱斯把他拖向直升机，追兵已经逼近。',
    '睡魔让直升机先走。他和特拉克、格林奇留下断后。\n三个人还在开火。头顶的岩层开始崩裂。']
];
const pageTime=12;
export const BULLETIN=pageTime*messages.length;

// Decode only when the player requests the prologue. A cached buffer may
// survive a replay, but no source node survives leaving the film.
let tape,loading=false;
function decode(){
  if(tape||loading||!window.__BULLETIN||!A.on)return;
  loading=true;
  A.ctx.decodeAudioData(bytes64(window.__BULLETIN))
    .then(buf=>{tape=buf;})
    .catch(()=>console.warn('Bulletin decode failed'))
    .finally(()=>{loading=false;});
}
export function broadcast(){
  parkScore();decode();
  const overlay=document.createElement('section');
  overlay.id='opening';
  overlay.hidden=true;
  overlay.innerHTML=`<div class="bulletin">
    <article><header><i></i><b></b><em></em></header><p></p><p></p>
    <canvas width="1000" height="88" aria-hidden="true"></canvas></article>
  </div>
  <div class="mine-location"><small>西伯利亚东部</small>钻石矿区</div>
  <span><label><kbd>回车</kbd> 跳至动画</label><kbd>空格</kbd> 跳过序章</span>`;
  HUD.root.append(overlay);
  const [sheet,location,prompt]=overlay.children;
  const body=sheet.firstElementChild,station=body.querySelector('b');
  const counter=body.querySelector('em'),jump=prompt.querySelector('label');
  const lines=body.querySelectorAll('p');
  const ctx=body.querySelector('canvas').getContext('2d');
  let index=-1,source,bus,lastFrame=-1;
  function signal(t){
    // Read the downlink itself, not microphone input. Use the camera's
    // clock so the oscilloscope stays still while the menu is open.
    const j=Math.floor(t*30);
    if(lastFrame===j)return;
    lastFrame=j;
    const data=tape?.getChannelData(0);
    const step=tape?tape.sampleRate/220:0;
    const head=tape?Math.round(t*tape.sampleRate):0;
    ctx.clearRect(0,0,1000,88);
    ctx.fillStyle=index===3?'#e2b47a':'#a9c8d5';
    for(let i=0;i<250;i++){
      const start=Math.floor(head-(250-i)*step);
      let peak=0;
      if(data)for(let k=0;k<step;k+=5)peak=Math.max(peak,Math.abs(data[start+k]||0));
      const v=Math.min(42,1+peak*67);
      ctx.globalAlpha=.25+.59*Math.min(1,v/8);
      ctx.fillRect(4*i,44-v,2,2*v);
    }
  }
  function play(t){
    if(source||!tape||t>=tape.duration||!A.on)return;
    const c=A.ctx;
    source=c.createBufferSource();
    bus=c.createGain();bus.gain.value=.97;
    source.buffer=tape;source.connect(bus);bus.connect(A.voLevel);
    source.start(0,t);
  }
  function update(t){
    play(t);
    const f=t-BULLETIN;
    if(f<0){
      const n=Math.floor(t/pageTime);
      if(index!==n){
        index=n;
        const [label,a,b]=messages[n];
        station.textContent=label;
        counter.textContent='0'+(n+1)+'　/　0'+messages.length;
        lines[0].textContent=a;lines[1].textContent=b;
        body.classList.toggle('field',n===3);
      }
      const at=t%pageTime;
      body.style.opacity=String(smooth(at/.56)*smooth((pageTime-at)/.59));
      lines[1].style.opacity=String(smooth((at-.72)/.69));
      signal(t);
    }else if(!sheet.hidden){sheet.hidden=jump.hidden=true;}
    location.style.opacity=String(smooth((f-.51)/.95)*smooth((4.09-f)/.73));
    prompt.style.opacity=String(smooth((14.2-f)/1.1));
    overlay.style.setProperty('--black',String(smooth((f-13.47)/.37)));
  }
  function fade(hard=false){
    if(!source)return;
    const c=A.ctx,t=c.currentTime,end=t+(!hard&&c.state==='running'?.048:0);
    bus.gain.setValueAtTime(bus.gain.value,t);
    bus.gain.linearRampToValueAtTime(0,end);
    const old=source,out=bus;
    old.onended=()=>{old.disconnect();out.disconnect();};
    old.stop(end);
    if(hard)out.disconnect();
    source=bus=null;
  }
  return {
    update,
    reveal(){overlay.hidden=false;},
    cut(){fade();update(BULLETIN);},
    stop(){overlay.remove();fade(true);},
    hide(){overlay.hidden=true;}
  };
}
