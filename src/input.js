import { G } from './core.js';

export const input = {
  down: new Set(), pressed: new Set(), epoch: 0,
  mdx: 0, mdy: 0, lmb: false, rmb: false, lmbPressed: false, wheel: 0,
  locked: false, lockFailed: false, waiting: false, keyLook: false, fsT: 0,
  mx: 0.5, my: 0.5, sens: 1, enabled: false,
};

let CV, ticket=0, timeout=0, switching=0, eventOnly=false;
const playing=()=>G.state==='play'&&!G.paused;
const held=()=>document.pointerLockElement===CV;

export function clearInput() {
  input.epoch++;
  input.down.clear(); input.lmb = input.rmb = false; input.mx = input.my = 0.5; endFrame();
}
function cancelPending(){
  ++ticket;
  clearTimeout(timeout);timeout=0;
  input.waiting=false;
}
export function releaseLock(){
  cancelPending();switching=0;
  input.locked=false;
  clearInput();
  if(held())document.exitPointerLock();
}
function acquired(){
  cancelPending();switching=0;
  input.locked=true;input.lockFailed=false;input.keyLook=false;
  input.mdx=input.mdy=input.wheel=0;
  G.onLockChange?.(true);
}
function rejected(id) {
  if(id!==ticket||!input.waiting)return;
  if(held()){syncLock();return;}
  cancelPending();input.locked=false;
  if(!playing()||input.keyLook)return;
  input.lockFailed=true;
  clearInput();G.onLockChange?.(false);
}
function syncLock() {
  if(held()){
    // A delayed permission response must never lock the cursor on a menu.
    if(!playing()||input.keyLook){releaseLock();return;}
    acquired();return;
  }
  const wasLocked=input.locked;
  input.locked=false;
  if(!wasLocked||!playing()||input.keyLook)return;
  clearInput();
  if(switching>performance.now()&&document.hasFocus()&&!document.hidden){
    // An explicit F11 transition may briefly drop capture. Only try once.
    switching=0;
    requestLock(CV);
    return;
  }
  G.onLockChange?.(false);
}

// Keep one request per gesture. A native lock uses relative mouse movement
// even when the OS pointer would have crossed a screen edge. Never silently
// substitute page coordinates, which would leave the desktop cursor live.
export function requestLock(canvas=CV) {
  if(input.waiting)return;
  input.keyLook=false;input.lockFailed=false;
  if(held()){acquired();return;}
  input.locked=false;
  const id=++ticket;
  input.waiting=true;eventOnly=false;
  const fail=()=>rejected(id);
  const check=()=>{if(id===ticket&&input.waiting&&held())syncLock();};
  try {
    canvas.focus({preventScroll:true});
    const result=canvas.requestPointerLock();
    if(result?.then)result.then(check,fail);else eventOnly=true;
    // Older engines only dispatch pointerlockchange / pointerlockerror.
    timeout=setTimeout(()=>{check();fail();},4500);
  } catch {queueMicrotask(fail);}
}

function toggleFullscreen() {
  const d=document,el=d.documentElement;
  input.fsT=performance.now();
  if(playing()&&input.locked)switching=input.fsT+1200;
  try {
    const p=(d.fullscreenElement||d.webkitFullscreenElement)
      ?(d.exitFullscreen||d.webkitExitFullscreen)?.call(d)
      :(el.requestFullscreen||el.webkitRequestFullscreen)?.call(el,{navigationUI:'hide'});
    p?.catch?.(()=>{switching=0;});
  } catch {switching=0;}
}

export function initInput(canvas) {
  CV=canvas;
  addEventListener('keydown',e=>{
    if(e.code==='Escape'){switching=0;if(G.state!=='cine')return;}
    if(e.code==='F11'){e.preventDefault();if(!e.repeat)toggleFullscreen();return;}
    if(G.paused||(G.state!=='play'&&G.state!=='cine'))return;
    if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Tab'].includes(e.code))e.preventDefault();
    if(e.repeat||input.waiting)return;
    input.down.add(e.code);input.pressed.add(e.code);
  });
  addEventListener('keyup',e=>input.down.delete(e.code));
  addEventListener('blur',()=>{
    clearInput();switching=0;
    if(playing()&&!input.waiting)G.onLockChange?.(false);
  });
  addEventListener('mousemove',e=>{
    if(!playing()||!input.locked||!held())return;
    input.mdx+=e.movementX||0;input.mdy+=e.movementY||0;
  });
  canvas.addEventListener('mousedown',e=>{
    if(!playing())return;
    e.preventDefault();
    if(!input.keyLook&&(!input.locked||!held())){
      // Capture clicks are never a shot, an ADS action or a lantern flash.
      if(e.button===0)requestLock();
      return;
    }
    if(e.button===0){input.lmb=true;input.lmbPressed=true;}
    if(e.button===2)input.rmb=true;
  });
  addEventListener('mouseup',e=>{
    if(e.button===0)input.lmb=false;
    if(e.button===2)input.rmb=false;
  });
  canvas.addEventListener('contextmenu',e=>e.preventDefault());
  canvas.addEventListener('dragstart',e=>e.preventDefault());
  canvas.addEventListener('wheel',e=>{
    if(!playing()||(!input.locked&&!input.keyLook))return;
    e.preventDefault();input.wheel+=Math.sign(e.deltaY);
  },{passive:false});
  document.addEventListener('pointerlockchange',syncLock);
  document.addEventListener('pointerlockerror',()=>{
    // A rejected promise may be followed by a late error notification.
    // Do not let it poison a new or already successful request.
    if(!eventOnly||!input.waiting||held())return;
    const id=ticket;
    setTimeout(()=>rejected(id),45);
  });
  for(const name of ['fullscreenchange','webkitfullscreenchange']){
    document.addEventListener(name,()=>{
      const id=ticket;
      setTimeout(()=>{
        if(id!==ticket)return;
        if(playing()&&input.locked&&!held())syncLock();
        switching=0;
      },100);
    });
  }
}

export const key = c=>input.down.has(c);
export const hit = c=>input.pressed.has(c);
export function endFrame() { input.pressed.clear(); input.mdx = input.mdy = 0; input.lmbPressed = false; input.wheel = 0; }
