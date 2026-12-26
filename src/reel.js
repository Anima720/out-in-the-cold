// The credits run on the same clock as the existing epilogue soundtrack.
// Decode the plates at boot. They never enter the gameplay texture pool.
import { G, clamp, smooth } from './core.js';
import { HUD } from './hud.js';
import { read } from './preferences.js';
import { A } from './audio.js';

const images=new Map();
export const picture=k=>'data:image/webp;base64,'+window.__STILLS[k];
function preload(k){
  if(images.has(k))return images.get(k);
  const im=new Image(); im.decoding='async';im.alt='';
  im.src=picture(k);images.set(k,im);
  return im;
}
// Keep the decoded plates alive across chapter jumps and alternate endings.
export async function prepareReel(){
  await Promise.all(Object.keys(window.__STILLS).map(async k=>{
    const im=preload(k);
    if(im.decode)await im.decode().catch(()=>{}); // A browser may fall back to decoding at paint.
    if(!im.complete)await new Promise(done=>{im.onload=im.onerror=done;});
  }));
}
export function setStill(el,k) {
  const im=preload(k);if(im.parentElement!==el)el.replaceChildren(im);
}
const pages=[
  // start, photographic plate, secondary caption, main title, details
  [0,'relay','ANIMA720　　PRESENTS','弃于寒冬',['OUT IN THE COLD','《使命召唤：现代战争 3》非官方同人战役']],
  [10,'span','DELTA FORCE　 /　METAL','金属小队',['睡魔　　Metal 0-1','特拉克　Metal 0-2','格林奇　Metal 0-3']],
  [20,'gulf','THREE MONTHS LATER','迪拜',['约翰·普莱斯　上尉','尤里']],
  [29.8,'flight','SIBERIA　 /　AFTERMATH','断桥当夜',['尼科莱　搜救飞行员','克拉辛　俄军高级将领']],
  [39.5,'vigil','THE KEEPER　 /　14','留灯人',['维克托　机电维修班长','安雅　　信号检修工','科利亚　泵站检修工']],
  [50.1,'desk','STORY　 /　LEVEL DESIGN','Anima720',['出品　·　剧本　·　关卡构思']],
  [60.4,'relay','CODE　 /　ART　 /　SOUND','制作',['程序、模型、特效和声音　　Claude · Anthropic','支线、场景、动作和渲染　　Codex · OpenAI','尾声与支线静帧　　OpenAI 图像生成']],
  [71,'span','SCORE　 /　FIELD RECORDINGS','音乐与声音',['Beneath the White Sky　　Gemini','矿区电报与救援动机　　OpenAI','枪械与环境实录　　CC0']],
  [81.3,'gulf','END TITLE THEME','Opening Credits',['Hans Zimmer　 /　Lorne Balfe','《使命召唤：现代战争 2》原声']],
  [91.7,'desk','CRAFT　 /　TECHNOLOGY','技术与素材',['three.js　　wquguru / fable52-fps-repro','Microsoft Rocketbox　　WebXR Hand Input','Poly Haven　　ambientCG']],
  [101.8,'lanterns','SPECIAL THANKS','特别感谢',['Infinity Ward　　Sledgehammer Games','Raven Software','以及所有在 2011 年冬天打通','「Down the Rabbit Hole」的玩家']],
  [112.9,'lamps','END OF TRANSMISSION','致谢',['本作为粉丝自制、非商业、非官方作品。','《使命召唤》及相关角色版权归 Activision 所有。']],
  [122.2,'vigil','METAL 0-1','完毕。',[]],
];
const captions=[
  [0,4.6,'desk','西伯利亚 · 旧雷达站','发送完成'],
  [4.75,10.6,'gulf','三个月后','阿拉伯联合酋长国'],
  [39.9,45.92,'flight','此前 · 断桥当夜','西伯利亚　/　搜救航线'],
];
let page=-1,wrap,pane,scene,body,seek,tip,signal,caption,bar,elements;
const still=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
function create(){
  const root=HUD.credits;
  root.innerHTML=`<section class="reel">
    <div class="reel-art"></div><div class="reel-shade"></div><div class="reel-grain"></div>
    <div class="reel-print"></div>
    <div class="reel-type"><div class="reel-top"><span>◢</span><small></small><i></i></div>
      <strong></strong><div class="reel-list"></div>
    </div>
    <div class="reel-index"><b></b><i></i><small>O U T　　 I N　　 T H E　　 C O L D</small></div>
    <div class="reel-signal"></div>
    <div class="reel-time"><span></span></div>
  </section>`;
  wrap=root.firstElementChild;pane=wrap.querySelector('.reel-art');body=wrap.querySelector('.reel-type');
  seek=wrap.querySelector('.reel-time span');caption=wrap.querySelector('.reel-index b');
  signal=wrap.querySelector('.reel-signal');scene=wrap.querySelector('.reel-print');
  signal.innerHTML=Array.from({length:52},()=>'<i></i>').join('');
  elements=Array.from(signal.children);bar=wrap.querySelector('.reel-grain');
  tip=document.createElement('div');tip.className='reel-key';HUD.root.append(tip);
}
export function startReel(){
  if(!wrap)create();
  page=-1;tip.hidden=false;tip.replaceChildren();
}
export function endReel(){
  HUD.credits.classList.remove('on');
  if(tip)tip.hidden=true;
  if(pane)pane.replaceChildren();
  page=-1;G.stillFrame=false;
}
function show(row,id,total,roll){
  if(page===id)return;
  const [,art,meta,title,lines]=row;
  page=id;setStill(pane,art);
  wrap.className='reel '+(roll?'reel-roll':'reel-insert')+' art-'+art+(id===0?' reel-cover':'');
  body.querySelector('small').textContent=meta;
  body.querySelector('strong').textContent=roll?title:meta;
  body.querySelector('.reel-list').innerHTML=(roll?lines:[title]).map((s,k)=>`<div style="--n:${k}">${s}</div>`).join('');
  caption.textContent=roll?String(id+1).padStart(2,'0')+'  /  '+total:'';
  scene.textContent=roll&&art==='desk'?'01':''; // a faint offset print behind the client title
}
export function updateReel(t,start,length,replay){
  const elapsed=t-start,roll=elapsed>=0&&elapsed<length;
  const i=roll?pages.findLastIndex(row=>row[0]<=elapsed):captions.findIndex(r=>t>=r[0]&&t<r[1]);
  const visible=i>=0;
  HUD.credits.classList.toggle('on',visible);
  const label=t<39.9?'直达搜救彩蛋':t<start?'演职员表':t<start+length?'跳过名单':'结束';
  if(tip.dataset.text!==label||!tip.children.length){
    tip.dataset.text=label;
    tip.innerHTML=`<kbd>空格</kbd>${label}${replay?'<kbd>Esc</kbd>返回标题':''}`;
  }
  if(!visible){G.stillFrame=false;return;}
  let row,u,d,id;
  if(roll){
    row=pages[i];u=elapsed-row[0];d=(pages[i+1]?.[0]??length)-row[0];id=i;
    // The pump gallery and Kolya's ticket belong only to a completed rescue.
    const last=read('northLast');
    if(i===6&&last==='2')row=[row[0],'descent',...row.slice(2)];
    if(i===11&&last==='1')row=[row[0],'vigil',...row.slice(2)];
    if(i===11&&last==='2')row=[row[0],'extract',...row.slice(2)];
    if(i===12&&last!=='1')row=[row[0],'relay',...row.slice(2)];
  }else{
    const [a,z,key,title,line]=captions[i];
    row=[a,key,title,line,[]];u=t-a;d=z-a;id=-i-2;
  }
  show(row,id,pages.length,roll);
  const opacity=smooth(u/(roll?.67:.65))*smooth((d-u)/(roll?.7:.8));
  wrap.style.opacity=opacity.toFixed(3);
  const entrance=still?1:smooth((u-.18)/1.04),exit=still?0:smooth((u-d+1.13)/1.1);
  body.style.opacity=(entrance*(1-exit)).toFixed(3);
  body.style.transform=`translate3d(${(entrance-1)*3-exit*1.1}vw,0,0)`;
  if(!still) {
    bar.style.transform=`translate3d(${Math.sin(t*.24)*3}%,${Math.cos(t*.17)*4}%,0)`;
    body.style.setProperty('--enter',entrance.toFixed(3));
  }
  if(roll){
    seek.style.transform=`scaleX(${clamp(elapsed/length,0,1)})`;
    if(!still){
      // A small meter uses the decoded score, so long silences stay quiet.
      const buf=A.cues?.END_CREDITS;
      const data=buf?.getChannelData(0),pos=buf?Math.floor(t*buf.sampleRate):0;
      for(let j=0;j<elements.length;j++){
        const n=Math.abs(data?.[pos+j*112]||0);
        const h=clamp(.04+n*2.1,.04,1);
        elements[j].style.transform=`scaleY(${h.toFixed(2)})`;
      }
    }
  }
  G.stillFrame=roll||(opacity>.998&&pane.firstChild?.complete);
}
