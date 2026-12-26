import { A } from './audio.js';
import { clamp, smooth, mulberry32 } from './core.js';

// Filtered stereo air, with a shared bass buffeting component. The small
// crossfade at the buffer seam lets playback rate track apparent velocity.
const buffers=new WeakMap();
function air(ctx){
  if(buffers.has(ctx))return buffers.get(ctx);
  const rate=18000,count=rate*3,lap=rate/8,rnd=mulberry32(7152);
  const buffer=ctx.createBuffer(2,count,rate);
  const left=buffer.getChannelData(0),right=buffer.getChannelData(1);
  let bass=0,lo=0,lm=0,lh=0,ro=0,rm=0,rh=0;
  for(let i=0;i<count+lap;i++){
    const l=rnd()*2-1,r=rnd()*2-1;
    bass+=.014*(l+r-bass);
    lo+=.046*(l-lo);lm+=.237*(l-lm);lh+=.715*(l-lh);
    ro+=.046*(r-ro);rm+=.237*(r-rm);rh+=.715*(r-rh);
    const t=2*Math.PI*i/rate;
    const pulse=1+.134*Math.sin(2*t)+.087*Math.sin(7*t)+.058*Math.sin(11*t);
    const shared=(bass*1.731+.027*Math.sin(51*t)+.012*Math.sin(94*t))*pulse;
    const a=shared+.539*lo+.389*(lm-lo)+.137*(lh-lm);
    const b=shared+.539*ro+.389*(rm-ro)+.137*(rh-rm);
    if(i<count){left[i]=a;right[i]=b;}
    else{
      const j=i-count,k=j/lap;
      left[j]=a+(left[j]-a)*k;right[j]=b+(right[j]-b)*k;
    }
  }
  buffers.set(ctx,buffer);return buffer;
}

export function prepareWind(){if(A.ctx)air(A.ctx);}
export function passageWind(mode){
  let voice=null,paused=false,volume=0;
  function start(){
    const ctx=A.ctx,src=ctx.createBufferSource(),filter=ctx.createBiquadFilter();
    const gain=ctx.createGain(),pan=ctx.createStereoPanner?.();
    src.buffer=air(ctx);src.loop=true;src.connect(filter);
    filter.type='lowpass';filter.Q.value=.55;filter.frequency.value=786;
    filter.connect(gain);gain.gain.value=0;
    if(pan){gain.connect(pan);pan.connect(A.sfx);}else gain.connect(A.sfx);
    src.start();
    let dead=false,covered=false;
    const h={
      name:'support • through cloud',
      cover(on){covered=!!on;},
      set(rate,cutoff,position,lag){
        if(dead)return;
        const t=ctx.currentTime;
        src.playbackRate.setTargetAtTime(rate,t,lag);
        filter.frequency.setTargetAtTime(covered?1230:cutoff,t,lag);
        pan?.pan.setTargetAtTime(position,t,lag);
        gain.gain.setTargetAtTime(paused?0:volume,t,lag);
      },
      pause(on){if(!dead)gain.gain.setTargetAtTime(on?0:volume,ctx.currentTime,.016);},
      stop(){
        if(dead)return;
        dead=true;A.loops.delete(h);
        gain.gain.setTargetAtTime(0,ctx.currentTime,.018);
        src.stop(ctx.currentTime+.124);
      }
    };
    A.loops.add(h);return h;
  }
  function update(u,returning,dt,weight,gust){
    if(u<=0||u>=1){
      volume=0;voice?.stop();voice=null;return;
    }
    if(!voice&&A.on&&A.ctx&&A.sfx)voice=start();
    if(!voice)return;
    const rush=smooth((u-.018)/.438)*smooth((.987-u)/.433);
    const swell=smooth(u/.329)*smooth((1-u)/.392);
    const jet=mode===9;
    volume=(.137*swell+.448*rush)*(jet?1:mode===10 ? .913 : .811)+.226*weight;
    const pitch=.661+.457*rush+(jet ? .193 : 0)+(returning ? .11 : 0)-.27*smooth((u-.43)/.226);
    const pressure=632+5396*swell-2207*rush+1831*weight;
    const pan=(returning?-1:1)*Math.sin((u-.45)*4.376)*(mode===10 ? .391 : .248)+.91*weight*gust;
    voice.set(pitch,pressure,pan,clamp(.028+dt*.596,.034,.081));
  }
  return {update,pause(on){paused=on;voice?.pause(on);},dispose(){voice?.stop();voice=null;}};
}
