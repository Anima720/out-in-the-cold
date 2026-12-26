import { G } from './core.js';
import { read, save } from './preferences.js';

// Measure real presented-frame intervals, independent of slow motion and the
// simulation's 50 ms safety clamp. CSS UI stays at native resolution.
export const DYN = { s:1, enabled:true, cool:0, ms:0, frames:0, late:0 };
const ring = new Float32Array(180);
let gauge, drawScale, ptr=0, count=0, elapsed=0, samples=0;
let worst=0, pressure=0, sustained=0, steady=0, settle=0, trial=0;
function clearWindow() {
  DYN.ms=DYN.frames=DYN.late=worst=0;
}
function clearSamples() {
  ptr=count=elapsed=samples=0;
  pressure=sustained=steady=0;
  clearWindow();
}
export function stagePacing() {
  // A different scene has a different GPU cost. Retain the current image
  // scale while discarding the old timing window and any failed-upscale hold.
  clearSamples();
  DYN.cool=Math.min(3,DYN.cool);
  trial=0;
  settle=4;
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
  DYN.s=1; DYN.cool=0; stagePacing();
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
  if(settle){settle--;return;}
  // One late frame per window (compilation, resize, garbage collection)
  // is excluded from quality decisions but always included in the F3 meter.
  const cost=Math.min(50,ms);
  DYN.ms+=cost; DYN.frames++; worst=Math.max(worst,cost);
  DYN.cool-=raw; trial-=raw;
  if (ms>20.5) DYN.late++;
  if (DYN.ms<700) return;
  const mean=(DYN.ms-worst)/(DYN.frames-1), late=Math.max(0,DYN.late-1)/(DYN.frames-1);
  clearWindow();
  // A fast display alternating 8/16/25 ms frames can have many individual
  // late frames while remaining comfortably above the 60 Hz target.
  pressure=mean>17.36 ? pressure+1 : 0;
  // Catch sustained 57–58 FPS plateaus after three trimmed windows.
  // A single missed refresh or a brief burst still retains full detail.
  sustained=mean>17 ? sustained+1 : 0;
  steady=mean<16.86 && late<.035 ? steady+1 : 0;
  let s=DYN.s;
  if (mean>19 || pressure>=2 || sustained>=3) {
    const fit=Math.floor(s*Math.sqrt(15.8/mean)*25)*.04;
    s=Math.max(.6,s-.20,Math.min(s-.08,fit));
    // If the last recovery immediately missed its budget, hold the proven
    // scale longer. This prevents an oscillating edge pattern at the limit.
    DYN.cool=trial>0 ? 24 : Math.max(DYN.cool,7);
    trial=0;
  } else if (DYN.cool<=0 && steady>=4 && s<1) {
    s=Math.min(1,s+(mean<14.2?.08:.04));
    DYN.cool=5;
    trial=3.5;
  }
  if (Math.abs(s-DYN.s)>.001) {
    DYN.s=Number(s.toFixed(2));
    pressure=sustained=steady=0;settle=2;
    drawScale();
  }
}
