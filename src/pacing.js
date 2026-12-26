import { G } from './core.js';
import { read, save } from './preferences.js';

// Measure real presented-frame intervals, independent of slow motion and the
// simulation's 50 ms safety clamp. CSS UI stays at native resolution.
export const DYN = { s:1, enabled:true, cool:0, ms:0, frames:0, late:0 };
const ring = new Float32Array(180);
let gauge, drawScale, ptr=0, count=0, elapsed=0, samples=0;
function clearSamples() {
  ptr=count=elapsed=samples=0;
  DYN.ms=DYN.frames=DYN.late=0;
}
function visible(on) {
  gauge.hidden=!on;
  if (on) gauge.textContent='测量帧率…';
  clearSamples();
}
export function initPacing(params, resize) {
  drawScale=resize;
  window.__dyn=DYN;
  DYN.enabled = (params.adaptive ?? read('adaptive')) !== '0';
  gauge=document.createElement('div');
  gauge.className='frame-meter';
  document.body.append(gauge);
  visible(params.fps==='1');
  addEventListener('keydown',e=>{
    if(e.code!=='F3')return;
    e.preventDefault();
    if (!e.repeat) visible(gauge.hidden);
  });
}
export function setAdaptive(on) {
  save('adaptive',on?'1':'0'); DYN.enabled=on;
  resetScale(); drawScale();
}
export function resetScale() {
  DYN.s=1; DYN.cool=0; clearSamples();
}
// Resizing the browser's drawing buffer can block on the compositor. Keep the
// display surface stable during adaptive changes and scale only the HDR passes.
export function fitDisplay(renderer,q) {
  const w=Math.max(1,innerWidth),h=Math.max(1,innerHeight);
  const dpr=Math.min(devicePixelRatio||1,q.dpr);
  const pixels=q.name==='high'?5e6:q.name==='medium'?2.65e6:1.4e6;
  const display=DYN.enabled ? Math.min(Math.sqrt(pixels/(w*h)),dpr) : dpr;
  const c=renderer.domElement;
  if(renderer.getPixelRatio()!==display || c.width!==Math.floor(w*display) || c.height!==Math.floor(h*display)){
    renderer.setDrawingBufferSize(w,h,display);
  }
  return display*(DYN.enabled?DYN.s:1);
}
export function frameTime(raw) {
  const play=G.state==='play'||G.state==='cine';
  if(window.__freeze || !play || G.paused || document.hidden || raw>1 || raw<=0) {
    if (!gauge.hidden && !play && gauge.textContent!=='等待进入游戏') gauge.textContent='等待进入游戏';
    clearSamples(); return;
  }
  const ms=raw*1000;
  if(!gauge.hidden) {
    ring[ptr]=ms; ptr=(ptr+1)%ring.length; count=Math.min(count+1,ring.length);
    elapsed+=ms; samples++;
    if(elapsed>=500) {
      const data=ring.slice(0,count).sort(), p=data[Math.floor((count-1)*.95)];
      const c=G.sceneTarget||G.renderer.domElement;
      gauge.textContent=`${Math.round(samples*1000/elapsed)} FPS   P95 ${p.toFixed(1)} ms   ${c.width}×${c.height}`;
      elapsed=samples=0;
    }
  }
  if (!DYN.enabled) return;
  // A single compilation / GC stall should not trigger a resize. Respect a
  // 60 Hz display's normal 16.67 ms intervals, and recover only after stability.
  DYN.ms+=Math.min(50,ms); DYN.frames++; DYN.cool-=raw;
  if (ms>20.5) DYN.late++;
  if (DYN.ms<1100) return;
  const mean=DYN.ms/DYN.frames, late=DYN.late/DYN.frames;
  DYN.ms=DYN.frames=DYN.late=0;
  let s=DYN.s;
  if (mean>17.45 || late>.16) {
    s=Math.max(.6,s-(mean>23?.16:.08)); DYN.cool=9;
  } else if (DYN.cool<=0 && mean<16.92 && late<.025 && s<1) {
    s=Math.min(1,s+.04); DYN.cool=5;
  }
  if (Math.abs(s-DYN.s)>.001) { DYN.s=Number(s.toFixed(2)); drawScale(); }
}
