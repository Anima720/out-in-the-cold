'use strict';
const $=s=>document.getElementById(s);
const data=JSON.parse($('records').textContent);
$('records').remove();
const tabs=[...document.querySelectorAll('[data-tab]')];
let current=0,indices=[0,0,0,0],mix=1;
function pressed(b,value){b.setAttribute('aria-pressed',String(value))}
function text(id,value){$(id).textContent=value}
function pad(x){return String(x).padStart(2,'0')}
function showSplit(value){
 const v=Math.max(0,Math.min(100,Number(value)));
 $('slide').value=v;
 $('photo').style.setProperty('--split',v+'%');
 document.querySelector('.before').hidden=v<30;
 document.querySelector('.after').hidden=v>70;
 $('divider').hidden=v<.1||v>99.9;
 for(const pair of [['left',100],['right',0],['split',50]])pressed($(pair[0]),v===pair[1]);
}
function marker(parent,name,content){
 const part=document.createElement('span');
 part.className=name;
 part.textContent=content;
 parent.append(part);
 return part;
}
function change(i){
 halt(true);
 current=i;
 tabs.forEach((b,j)=>pressed(b,i===j));
 const sound=current===3;
 $('audio').hidden=!sound;
 $('visual').hidden=sound;
 text('section',['环境镜头','人物特写','装备特写','对照录音'][i]);
 const side=$('choices');
 side.replaceChildren();
 data[i].forEach((o,k)=>{
  const button=document.createElement('button');
  if(sound){
   button.dataset.take=o.id;marker(button,'number',pad(k+1));
  }else{
   button.dataset.frame=o.id;
   const thumb=new Image();
   thumb.decoding='async';thumb.alt='';thumb.src=o.new;
   button.append(thumb);
  }
  let label=marker(button,'label','');
  marker(label,'section',o.area);
  marker(label,'',o.title);
  button.onclick=()=>{
   choose(k);
   if(window.innerWidth<=800&&$('choices').getBoundingClientRect().top<120)tabs[0].scrollIntoView({block:'start'});
  };
  side.append(button);
 });
 choose(indices[i]);
}
function choose(index){
 const rows=data[current];
 const key=(rows.length+index)%rows.length;
 indices[current]=key;
 const obj=rows[key],choices=$('choices');
 [...choices.children].forEach((b,j)=>pressed(b,key===j));
 text('count',pad(key+1)+'  /  '+pad(rows.length));
 if(current===3){track(obj);return}
 $('oldView').src=obj.old;
 $('newView').src=obj.new;
 text('frameTitle',obj.title);
 text('caption',obj.copy);
 text('source',obj.notes);
 text('resolution',obj.size+'  ·  '+obj.kind);
 showSplit(50);
 const picked=choices.children[key];
 if(window.innerWidth>800){
  const a=choices.getBoundingClientRect(),b=picked.getBoundingClientRect();
  if(b.bottom>a.bottom)choices.scrollTop+=b.bottom-a.bottom+3;
  else if(b.top<a.top)choices.scrollTop+=b.top-a.top-3;
 }
}
$('slide').oninput=e=>showSplit(e.target.value);
$('left').onclick=()=>showSplit(100);
$('right').onclick=()=>showSplit(0);
$('split').onclick=()=>showSplit(50);
$('prev').onclick=()=>choose(indices[current]-1);
$('next').onclick=()=>choose(indices[current]+1);
$('fullscreen').onclick=async()=>{
 try{if(document.fullscreenElement)await document.exitFullscreen();else await $('visual').requestFullscreen()}catch{}
};
tabs.forEach((el,i)=>el.onclick=()=>change(i));
document.addEventListener('keydown',e=>{
 if(e.altKey||e.ctrlKey||e.metaKey||e.isComposing)return;
 if(e.target.tagName==='INPUT'&&e.target.type!=='range')return;
 if(e.target.tagName!=='INPUT'&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){
  e.preventDefault();
  choose(indices[current]+(e.key==='ArrowLeft'?-1:1));
 }
 if(e.key==='1'||e.key==='2'){
  e.preventDefault();
  if(current===3)selectMix(e.key==='1'?0:1);
  else showSplit(e.key==='1'?100:0);
 }
});
const timeline=$('timeLine');
const canvas=$('canvas');
let ctx=null,loaded=null,loading=null,take=null;
let playing=false,start=0,at=0,raf=0,active=[],nonce=0;
const seconds=x=>x.toFixed(1).padStart(4,'0')+' s';
function paint(){
 if(!take||!canvas.clientWidth)return;
 const ratio=Math.min(window.devicePixelRatio||1,2);
 const w=canvas.clientWidth,h=canvas.clientHeight;
 if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
  canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
 }
 const g=canvas.getContext('2d');
 g.setTransform(ratio,0,0,ratio,0,0);
 g.clearRect(0,0,w,h);
 const playhead=at/take.duration*w;
 for(let row=0;row<2;row++){
  const y=(row+.512)*h/2;
  const color=row===0?'#9ed4e5':'#efb56d';
  const points=take.peaks[row];
  g.font='bold 12px Consolas,monospace';
  g.fillStyle=color;g.globalAlpha=row===mix?1:.51;
  g.fillText(row?'R3':'R2',1,y-h*.17);
  for(let x=0;x<w;x+=2.45){
   const amp=Math.max(1,points[Math.floor(x/w*points.length)]/255*h*.183);
   g.globalAlpha=(x<=playhead?1:.64)*(row===mix?1:.51);
   g.fillRect(x,y-amp,1.7,2*amp);
  }
 }
 g.globalAlpha=1;g.fillStyle='#f8f4e9';g.fillRect(Math.min(w-1,playhead),2,1.5,h-4);
}
function selectMix(i){
 mix=i;pressed($('oldMix'),i===0);pressed($('newMix'),i===1);
 text('nowMix',i===0?'R2 · 旧版录音':'R3 · 新版录音');
 for(const [j,ch] of active.entries()){
  ch.gain.gain.cancelScheduledValues(ctx.currentTime);
  ch.gain.gain.setTargetAtTime(j===i?1:0,ctx.currentTime,.005);
 }
 paint();
}
function reflect(){
 timeline.value=at;text('elapsed',seconds(at));paint();
 pressed($('listen'),playing);
 text('listen',playing?'暂停':at>0&&at<take.duration?'继续':'播放');
}
function halt(reset=false){
 nonce++;
 if(playing&&ctx)at=Math.max(0,Math.min(take.duration,ctx.currentTime-start));
 playing=false;
 cancelAnimationFrame(raf);
 for(const ch of active){
  try{ch.src.stop();ch.src.disconnect();ch.gain.disconnect()}catch{}
 }
 active=[];
 if(reset)at=0;
 if(take)reflect();
}
function track(o){
 halt(true);loaded=null;loading=null;take=o;
 text('audioTitle',o.title);
 text('soundCopy',o.copy);
 text('status','播放中可切换版本，进度保持同步。');
 $('ambience').src=data.flat().find(e=>e.id===o.photo).new;
 timeline.max=o.duration;
 text('length',seconds(o.duration));
 selectMix(mix);reflect();
}
async function decode(file){
 const binary=atob(file);
 const bytes=new Uint8Array(binary.length);
 for(let q=0;q<binary.length;q++)bytes[q]=binary.charCodeAt(q);
 return ctx.decodeAudioData(bytes.buffer);
}
async function listen(){
 if(playing){halt();return}
 if(at>=take.duration-.013)at=0;
 const ref=++nonce;
 try{
  if(!ctx)ctx=new AudioContext({latencyHint:'interactive'});
  await ctx.resume();
  if(ref!==nonce)return;
  if(!loaded){
   text('status','正在读取本机录音…');
   if(!loading)loading=Promise.all(take.audio.map(decode));
   const pair=await loading;
   if(ref!==nonce)return;
   loaded=pair;
  }
  const when=ctx.currentTime+.021;
  start=when-at;
  active=loaded.map((buffer,i)=>{
   const src=ctx.createBufferSource(),gain=ctx.createGain();
   gain.gain.value=mix===i?1:0;
   src.buffer=buffer;src.connect(gain).connect(ctx.destination);
   src.start(when,at);return {src,gain};
  });
  text('status','按 1 或 2 切换版本，播放进度不变。');
  playing=true;reflect();tick(ref);
 }catch{
  if(ref!==nonce)return;
  halt();text('status','无法播放这段录音，请检查本机音频设备。');
 }
}
function tick(ref){
 if(!playing||ref!==nonce)return;
 at=Math.min(take.duration,Math.max(at,ctx.currentTime-start));
 if(at>=take.duration){halt(true);return}
 timeline.value=at;text('elapsed',seconds(at));paint();
 raf=requestAnimationFrame(()=>tick(ref));
}
let resume=false;
timeline.oninput=()=>{
 resume=resume||playing;
 const to=+timeline.value;
 halt();at=to;reflect();
};
timeline.onchange=()=>{if(resume)listen();resume=false};
$('oldMix').onclick=()=>selectMix(0);
$('newMix').onclick=()=>selectMix(1);
$('listen').onclick=listen;
window.addEventListener('resize',paint);
window.addEventListener('pagehide',()=>halt());
change(0);
