import { THREE as T, clamp, mulberry32 } from './core.js';
import { A, loop, play } from './audio.js';

// Two independent noise bands, a low rotating rumble and the compressor
// harmonics. Use periodic phases and overlap the ends of the noise bed.
const turbines=new WeakMap();
function engineNoise(ctx){
  if(turbines.has(ctx))return turbines.get(ctx);
  const rate=24000,n=rate*2,overlap=Math.round(rate*.125);
  const buffer=ctx.createBuffer(1,n,rate),d=buffer.getChannelData(0);
  const rand=mulberry32(19274),tau=Math.PI*2;
  let rumble=0,turbulence=0,wash=0;
  for(let i=0;i<n+overlap;i++){
    const t=i/rate,white=rand()*2-1;
    rumble+=.026*(white-rumble);
    turbulence+=.124*(white-turbulence);
    wash+=.57*(white-wash);
    const flutter=1+.21*Math.sin(tau*6*t)+.075*Math.sin(tau*15.5*t);
    const ph=tau*428*t+.84*Math.sin(tau*2.5*t);
    const x=(rumble*1.98+turbulence*.59+wash*.18)*flutter+
      .034*Math.sin(ph)+.013*Math.sin(2*ph)+.019*Math.sin(tau*118*t)+.036*Math.sin(tau*56*t);
    d[i%n]=i<n?x:x+(d[i%n]-x)*(i-n)/overlap;
  }
  turbines.set(ctx,buffer);return buffer;
}

// Broad, uncorrelated spray above a phase-locked hull rumble. The paired
// gear tones slowly beat against each other below the wind and radio.
const ships=new WeakMap();
function shipNoise(ctx){
  if(ships.has(ctx))return ships.get(ctx);
  const rate=18000,n=rate*4,buffer=ctx.createBuffer(2,n,rate);
  const rnd=mulberry32(5221),tau=Math.PI*2;
  for(let ear=0;ear<2;ear++){
    const out=buffer.getChannelData(ear);
    let low=0,mid=0,hiss=0;
    for(let i=0;i<n+2913;i++){
      const t=tau*i/rate,x=rnd()*2-1;
      low+=.012*(x-low);mid+=.093*(x-mid);hiss+=.63*(x-hiss);
      const pulse=.68+.19*Math.sin(.25*t+ear)+.13*Math.cos(.75*t+ear*.632);
      const core=.069*Math.sin(37*t)+.042*Math.sin(74.25*t)+.008*Math.sin(186*t+.16*ear);
      const v=core+(1.18*low+.65*mid+.167*hiss)*pulse;
      out[i%n]=i<n?v:v+(out[i%n]-v)*(i-n)/2913;
    }
  }
  ships.set(ctx,buffer);return buffer;
}

// A private fader keeps scene-local one-shots, loops and turbine voices on
// the normal effects bus. No listener or master changes during the movie.
export function flightSound(){
  const ctx=A.on?A.ctx:null,shots=new Set(),loops=new Set();
  const gate=ctx?.createGain();
  if(gate)gate.connect(A.sfx);
  let disposed=false;
  function cue(name,options={}){
    if(!ctx||disposed)return;
    const src=play(name,{...options,rev:0,bus:gate,noSlow:true});
    if(!src)return;
    shots.add(src);
    src.addEventListener('ended',()=>shots.delete(src),{once:true});
  }
  function bed(name,options={}){
    if(!ctx||disposed)return;
    const h=loop(name,{...options,vol:0,bus:gate,rev:0});
    loops.add(h);
    return {
      set(vol,rate,pos){ if(pos)h.setPos(pos);h.setVol(vol);h.setRate(rate); },
      stop(){if(loops.delete(h))h.stop();}
    };
  }
  function turbine(){
    if(!ctx||disposed)return;
    const src=ctx.createBufferSource(),level=ctx.createGain(),filter=ctx.createBiquadFilter();
    const pan=ctx.createStereoPanner?.();
    src.loop=true;src.buffer=engineNoise(ctx);src.connect(filter);filter.connect(level);
    if(pan){level.connect(pan);pan.connect(gate);}else level.connect(gate);
    filter.type='lowpass';filter.Q.value=.64;
    level.gain.value=0;src.start();
    const delta=new T.Vector3(),right=new T.Vector3();
    let covered=false;
    const h={
      name:'air-group turbine',
      cover(on){covered=on;},
      set(camera,pos,vol,pitch,ref=36){
        const time=ctx.currentTime,dist=delta.subVectors(pos,camera.position).length();
        right.set(1,0,0).applyQuaternion(camera.quaternion);
        const side=clamp(delta.dot(right)/Math.max(dist,1),-1,1);
        const proximity=ref/Math.hypot(ref,dist);
        pan?.pan.setTargetAtTime(side*.9,time,.045);
        level.gain.setTargetAtTime(vol*proximity,time,.073);
        src.playbackRate.setTargetAtTime(pitch,time,.065);
        filter.frequency.setTargetAtTime(covered?1230:680+proximity*8250,time,.067);
      },
      stop(){
        if(!loops.delete(h))return;
        A.loops.delete(h);
        level.gain.setTargetAtTime(0,ctx.currentTime,.027);
        src.stop(ctx.currentTime+.16);
      }
    };
    loops.add(h);A.loops.add(h);
    return h;
  }
  function sea(){
    if(!ctx||disposed)return;
    const src=ctx.createBufferSource(),level=ctx.createGain();
    level.gain.value=0;src.buffer=shipNoise(ctx);src.loop=true;
    src.connect(level);level.connect(gate);src.start();
    const h={
      name:'carrier • hull and spray',
      set(vol,rate){
        level.gain.setTargetAtTime(vol,ctx.currentTime,.095);
        src.playbackRate.setTargetAtTime(rate,ctx.currentTime,.154);
      },
      stop(){
        if(!loops.delete(h))return;
        A.loops.delete(h);src.stop();
      }
    };
    loops.add(h);A.loops.add(h);return h;
  }
  function pause(on=true){
    if(!gate||disposed)return;
    gate.gain.setTargetAtTime(on?0:1,ctx.currentTime,.019);
  }
  function dispose(){
    if(disposed)return;
    disposed=true;
    for(const h of loops)h.stop();
    loops.clear();
    for(const src of shots)src.stop();
    shots.clear();
    gate?.disconnect();
  }
  function prepare(){if(ctx&&!disposed)engineNoise(ctx);}
  return {cue,bed,turbine,sea,pause,dispose,prepare};
}
