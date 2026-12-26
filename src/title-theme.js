// One lightweight cover source. Gameplay can keep its much larger graph
// suspended (or entirely uninitialised) while the menu is visible.
import { bytes64 } from './audio.js';
import { prefs } from './preferences.js';

const period=96, release=.30;
let wanted=false, listening=false, away=false, current=null, retiring=null, invalid=false;

// The master has a one-second tail beyond the downbeat. Fold part of it
// into the opening, then let the audio thread loop at the exact sample.
// JS timers cannot keep up with browser throttling in background tabs.
function loopPoints(buffer){
  const rate=buffer.sampleRate;
  let frames=Math.round(period*rate);
  let blend=Math.min(buffer.length-frames,Math.round(.65*rate));
  if(blend<rate*.04){
    // Short development clips may not include a tail.
    blend=Math.min(buffer.length>>2,Math.round(.03*rate));
    frames=buffer.length-blend;
  }
  for(let ch=0;ch<buffer.numberOfChannels;ch++){
    const data=buffer.getChannelData(ch);
    for(let i=0;i<blend;i++){
      const a=.5-.5*Math.cos(Math.PI*i/Math.max(1,blend-1));
      data[frames+i]+=a*(data[i]-data[frames+i]);
    }
  }
  return [blend/rate,(frames+blend)/rate];
}
function dispose(s){
  if(current===s)current=null;
  if(retiring===s)retiring=null;
  s.ctx.onstatechange=null;
  if(s.source){s.source.onended=null;s.source.disconnect();}
  s.gain.disconnect();
  if(s.ctx.state!=='closed')s.ctx.close().catch(()=>{});
}
function volume(s,fadeIn=false){
  const target=.52*prefs.music/100;
  if(target===s.volume)return;
  s.volume=target;
  s.gain.gain.setTargetAtTime(target,s.ctx.currentTime,fadeIn?.29:.02);
}
async function start(s){
  if(s!==current||s.loading||s.source||s.ctx.state!=='running'||away||document.hidden||!prefs.music)return;
  s.loading=true;
  try{
    const buffer=await s.ctx.decodeAudioData(bytes64(window.__TITLE_THEME));
    if(s!==current)return;
    const src=s.source=s.ctx.createBufferSource();
    [src.loopStart,src.loopEnd]=loopPoints(buffer);
    src.buffer=buffer;src.loop=true;src.connect(s.gain);
    volume(s,true);src.start();
  }catch{
    // Changing chapters during decoding can close the context first.
    if(current===s){invalid=true;dispose(s);}
  }
}
function refresh(){
  if(!wanted||invalid||!window.__TITLE_THEME)return;
  if(document.hidden||away){
    const s=current;
    if(s&&s.ctx.state==='running'&&!s.pausing){
      s.pausing=true;
      s.ctx.suspend().catch(()=>{}).then(()=>{
        s.pausing=false;
        if(current===s&&!document.hidden&&!away)refresh();
      });
    }
    return;
  }
  if(!current){
    const AC=window.AudioContext||window.webkitAudioContext;
    if(!AC||!prefs.music)return;
    let ctx;
    try{ctx=new AC({latencyHint:'interactive'});}catch{return;}
    const gain=ctx.createGain();gain.gain.value=0;gain.connect(ctx.destination);
    const s=current={ctx,gain};
    ctx.onstatechange=()=>{
      if(current!==s||ctx.state!=='running')return;
      if(away||document.hidden)refresh();else start(s);
    };
  }
  const s=current;
  if(s.source)volume(s);
  if(s.ctx.state!=='running')s.ctx.resume().then(()=>start(s)).catch(()=>{});
  else start(s);
}

export function showTitleTheme(){
  if(!window.__TITLE_THEME||invalid)return;
  wanted=true;
  if(retiring)dispose(retiring);
  if(!listening){
    listening=true;
    const wake=e=>{
      if(!wanted||!e.isTrusted||e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;
      away=false;refresh();
    };
    // Observe gestures in capture phase without handling the underlying key
    // or click. Menu navigation, pointer lock and accessibility stay native.
    for(const event of ['pointerdown','pointerup','keydown','click'])addEventListener(event,wake,true);
    for(const event of ['blur','pagehide'])addEventListener(event,()=>{away=true;refresh();});
    for(const event of ['focus','pageshow'])addEventListener(event,()=>{away=false;refresh();});
    document.addEventListener('visibilitychange',refresh);
  }
  requestAnimationFrame(refresh);
}
export function updateTitleVolume(){if(wanted)refresh();}
export function leaveTitleTheme(){
  wanted=false;
  const s=current;
  if(!s)return 0;
  current=null;s.ctx.onstatechange=null;
  if(!s.source||s.ctx.state!=='running'||s.pausing){dispose(s);return 0;}
  const t=s.ctx.currentTime,p=s.gain.gain;
  p.cancelScheduledValues(t);p.setValueAtTime(p.value,t);
  p.linearRampToValueAtTime(0,t+release);
  retiring=s;
  s.source.onended=()=>dispose(s);
  s.source.stop(t+release+.01);
  return prefs.music?release:0;
}
