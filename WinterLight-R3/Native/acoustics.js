// Web Audio in the existing hidden renderer. All effects (including returns)
// still use the game's faders, pressure filter, listener and pause clock.
import {take} from './acoustics-bank.js';
export {warmTakes} from './acoustics-bank.js';

const saturate=x=>Math.max(0,Math.min(1,x));
const glide=(param,v,t,d=.115)=>param.setTargetAtTime(v,t,d);
function gain(c,level,dst){
  const g=c.createGain();g.gain.value=level;
  if(dst)g.connect(dst);
  return g;
}
function eq(c,type,hz,q=.67,db=0){
  const f=c.createBiquadFilter();
  f.type=type;f.frequency.value=hz;f.Q.value=q;f.gain.value=db;
  return f;
}
function pan(c,side,dst){
  const p=c.createStereoPanner();
  p.pan.value=side;p.connect(dst);return p;
}
function finish(A){
  const c=A.ctx;
  // Prevent several simultaneous explosions from driving the master with
  // infrasonic energy. All music and speech clocks and source gains are intact.
  const dc=eq(c,'highpass',24,.45);
  A.sfx.disconnect(A.voiceGap);A.sfx.connect(dc);dc.connect(A.voiceGap);
  // Smooth overload only. An input pad allows peaks well over unity into
  // the WaveShaper. The centre is linear, and exactly zero stays zero.
  const scale=2.5,edge=.598,span=.194,curve=new Float32Array(4097);
  for(let i=0;i<curve.length;i++){
    const x=(i/2048-1)*scale,a=Math.abs(x);
    curve[i]=a<=edge?x:Math.sign(x)*(edge+span*Math.tanh((a-edge)/span));
  }
  const peak=c.createWaveShaper();peak.curve=curve;peak.oversample='2x';
  A.comp.connect(gain(c,1/scale,peak));peak.connect(c.destination);

  // Receiver filtering and face analysis stay on their original dry paths.
  // Trim boxiness before voice compression, with a small consonant lift.
  const low=eq(c,'peaking',315,.72,-1.74),clarity=eq(c,'peaking',2350,.86,1.38);
  A.voBus.disconnect(A.voComp);A.voBus.connect(low);low.connect(clarity);clarity.connect(A.voComp);
  A.voiceGap.frequency.value=1790;
  // Internal heart/breath/tinnitus must bypass scripted muffling like R2.
  // Mirror the effects slider before the master on this one path.
  A.fxInternal=gain(c,A.fxLevel.gain.value,A.master);
  return peak;
}
// A small, shared lateral field for nearby hard surfaces. Two fixed-delay
// paths per side are crossfaded instead of sliding a delay line during a burst.
// Existing room, shaft and distant terrain tails handle later reflections.
function sideWall(A,side){
  const c=A.ctx,colour=eq(c,'lowpass',4250,.56),bottom=eq(c,'highpass',134);
  const dst=pan(c,side*.74,A.sfx);
  colour.connect(bottom);bottom.connect(dst);
  const taps=[];
  for(const seconds of (side<0?[.0082,.0358]:[.0131,.0507])){
    const wait=c.createDelay(.075),trim=gain(c,0,colour);
    wait.delayTime.value=seconds;
    wait.connect(trim);taps.push({wait,trim});
  }
  return {
    attach(input){for(const tap of taps)input.connect(tap.wait);},
    reflect(hit,space,t){
      const tunnel=space==='tunnel',room=space==='room';
      const d=hit?.t??(tunnel?4.2:room?6.9:24);
      const metal=hit?.mat==='metal',hard=metal||['rock','concrete','ore','ice'].includes(hit?.mat);
      const amount=(tunnel?.315:room?.256:.211)*(hard?1.05:hit?.mat==='wood'?.73:.89)*saturate(1-d/22);
      const u=saturate((d-.8)/6.6);
      glide(taps[0].trim.gain,amount*Math.sqrt(1-u),t);
      glide(taps[1].trim.gain,amount*Math.sqrt(u),t);
      glide(colour.frequency,(metal?6500:hard?4450:2980)/(1+.083*d),t,.14);
    }
  };
}
function earlyField(A,G,trace){
  const c=A.ctx,input=gain(c,1);
  const left=sideWall(A,-1),right=sideWall(A,1);
  left.attach(input);right.attach(input);
  let last=-Infinity,x=0,y=0,z=0,dx=0,dz=0,space='',direction;
  function refresh(kind){
    const p=A.lpos||G.camera?.position,cam=G.camera;
    if(!p||!cam)return;
    const t=c.currentTime;
    direction??=p.clone();
    cam.getWorldDirection(direction);
    const len=Math.hypot(direction.x,direction.z);
    const rx=len>.055?-direction.z/len:1,rz=len>.055?direction.x/len:0;
    const interval=t-last;
    if(space===kind&&interval<.64&&
       (interval<.11||Math.hypot(x-p.x,y-p.y,z-p.z)<.56&&rx*dx+rz*dz>.978))return;
    last=t;x=p.x;y=p.y;z=p.z;dx=rx;dz=rz;space=kind;
    const sample=sign=>G.sortie?null:trace(p,direction.set(rx*sign,0,rz*sign),19,true,true);
    left.reflect(sample(-1),kind,t);right.reflect(sample(1),kind,t);
    const ridge=A.acoustics.ridge;
    glide(ridge.frequency,kind==='open'?1990-690*saturate(G.storm||0):1260,t,.22);
  }
  // Project the incoming air onto the camera's right vector, including
  // train motion, mounted cameras and a change of view while standing still.
  return {input,refresh,wind:(cross,speed)=>-(dx*cross+dz*speed)/Math.max(4,Math.hypot(cross,speed))};
}
// Extra voices never consume R2's gameplay voice quota. Only dry first-person
// contacts and the local lift can allocate them. Stress bursts have a hard cap.
const handling=/^(magout|magin|rack|bolt)(?:_(ar|ak|pistol))?$/;
const machinery=new Set(['roller','ratchet','taut','brake','gatebolt']);
const reports=new Set(['explosion','crash_big','tear','dshk','dshk_far','dshk_rec']);
export function createAcoustics(A,G,trace){
  const c=A.ctx,layers=new Map(),peak=finish(A),sides=earlyField(A,G,trace);
  function one(key,dest,when,rate,level=1){
    if(layers.size>=12||!level)return;
    const b=take(key);if(!b)return;
    const s=c.createBufferSource(),g=gain(c,level,dest);
    s.buffer=b;s.playbackRate.value=Math.max(.15,rate);s.connect(g);
    layers.set(s,g);
    s.onended=()=>{layers.delete(s);s.disconnect();g.disconnect();};
    s.start(when);
  }
  function release(){
    const t=c.currentTime;
    for(const [s,g] of layers){
      glide(g.gain,0,t,.004);
      s.stop(t+.03);
    }
    layers.clear();
  }
  function fire(cls,out,pk,o,t,rate,vol){
    if(o.rev!==0)out.connect(sides.input);
    if(o.self&&vol>0)one(cls,pk,t,rate,vol);
  }
  // Sweep the existing near-miss take along the shot axis. The crack
  // starts at closest approach. For the longer whiz, its envelope reaches
  // the authored pass point at the crest. Schedule now, before AI reuses
  // its scratch vector. No new shot, impact or timer is emitted here.
  function passage(name,out,o,t,rate){
    const slow=1/Math.max(.25,rate),swish=name==='whiz';
    for(const k of ['x','y','z']){
      const param=out['position'+k.toUpperCase()],base=o.pos[k],d=o.passAxis[k];
      if(swish){
        param.setValueAtTime(base-1.69*d,t);
        param.linearRampToValueAtTime(base,t+.097*slow);
      }else param.setValueAtTime(base,t+.0015*slow);
      param.linearRampToValueAtTime(base+1.89*d,t+(swish?.2:.026)*slow);
    }
  }
  function action(name,src,node,out,o,t){
    if(reports.has(name)&&o.rev!==0&&!o.bus)out.connect(sides.input);
    if(o.bus||o.vol===0)return;
    const speed=src.playbackRate.value;
    if(o.passAxis&&o.pos&&out.positionX)passage(name,out,o,t,speed);
    if(machinery.has(name)){
      if(G.lvl===3&&(!o.pos||!A.lpos||o.pos.distanceToSquared(A.lpos)<64))one(name,node,t,speed);
    }else if(!o.pos){
      if(name==='dshk')one(name,node,t,speed);
      else{
        const family=handling.exec(name);
        if(family)one(family[1],node,t,speed*(family[2]==='pistol'?1.21:family[2]==='ak'?.9:1));
      }
    }
  }
  function sole(surf,o,source,filter,t){
    if(o.pos||o.vol===0)return;
    one(surf,filter,t,source.playbackRate.value);
  }
  function bed(name,o,level,rate){
    const wind=name==='wind'&&o.sky;
    if(!wind&&name!=='hoist')return null;
    // A single companion per original loop. Its signal goes through the
    // original level, spatializer, roof filter, send and fade together.
    const src=c.createBufferSource(),trim=gain(c,wind?.22:.63);
    src.buffer=take(wind?'air':'rope');src.loop=true;
    const place=wind?pan(c,0,level):null;
    trim.connect(place||level);src.connect(trim);
    src.playbackRate.value=wind?.88+.23*rate:rate;
    let prev=rate,dead=false;
    src.onended=()=>{src.disconnect();trim.disconnect();place?.disconnect();};
    src.start(c.currentTime);
    return {
      rate(value){
        if(dead||Math.abs(value-prev)<.006)return;
        prev=value;glide(src.playbackRate,wind?.88+.23*value:value,c.currentTime,.063);
      },
      weather(pm){
        if(!wind||dead)return;
        const t=c.currentTime,cross=G.crosswind||0,speed=G.v||0;
        const strength=saturate(.54*(G.storm||0)+.45*Math.abs(cross)/8+.22*Math.abs(speed)/23);
        const side=sides.wind(cross,speed);
        const exposure=A.space==='tunnel'?.015:A.space==='room'?.14:G.sortie?.03:1;
        glide(trim.gain,(.228+.468*strength+(pm?.sprinting?.055:0))*exposure,t,.18);
        glide(place.pan,side*.38,t,.21);
      },
      stop(){
        if(dead)return;
        dead=true;src.stop(c.currentTime+.54);
      }
    };
  }
  function weather(space,player){
    sides.refresh(space);A.windLoop?.atmosphere?.weather(player);
  }
  function tail(self,space,d,o,blocked){
    // Distance and occlusion apply to diffuse returns as well as the direct
    // report. Preserve the original pick/trigger sequence and random stream.
    if(o.rev===0)return 0;
    const tone=space==='open'?.72:space==='room'?.76:.65;
    if(self)return tone;
    const ref=o.ref||6;
    const attenuation=ref/(ref+(o.roll??1)*Math.max(0,d-ref));
    return tone*Math.sqrt(attenuation)*(blocked?.45:.92);
  }
  function tint(node){
    const f=eq(c,'peaking',760,.72,-3.35);
    node.connect(f);return f;
  }
  return {peak,layers,fire,action,sole,bed,weather,tail,tint,release};
}
