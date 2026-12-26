import { startSpeechFace, endSpeechFace } from './articulation.js';
// All clips are dry mono recordings. The emitter stays in scene coordinates
// even on the train, where the listener and the cast move in the same frame.
import { G, THREE, clamp } from './core.js';
import { los } from './physics.js';
import { prefs } from './preferences.js';

const MAX_CLIPS=20;
const origin=new THREE.Vector3(), toListener=new THREE.Vector3();
const fileFor=id=>id==='N_L11'?'SAND_06':id;
const glide=(p,v,t,tau)=>p.setTargetAtTime(v,t,tau);

function tone(ctx,type,hz,q=.54,gain=0) {
  const node=ctx.createBiquadFilter();
  node.type=type; node.frequency.value=hz; node.Q.value=q; node.gain.value=gain;
  return node;
}
function level(ctx,to,v=1) {
  const node=ctx.createGain();node.gain.value=v;if(to)node.connect(to);return node;
}
function slide(param,target,t,tau) {
  param.cancelScheduledValues(t);
  glide(param,target,t,tau);
}
function duck(A,strength) {
  const t=A.ctx.currentTime,k=strength*clamp(prefs.speech/80,0,1);
  if(Math.abs(k-(A.dialogueDuck||0))<.02 && (k!==0 || !A.dialogueDuck))return;
  const release=k<(A.dialogueDuck||0);
  A.dialogueDuck=k;
  slide(A.voiceGap.gain,-5.4*k,t,release?.21:.022);
  slide(A.sfx.gain,1-.30*k,t,release?.24:.036);
  slide(A.music.gain,.42*(1-.52*k),t,release?.32:.065);
}

// Fixed taps, no feedback or processing in the render loop. They share the
// dialogue fader, so muted dialogue cannot leak into the effects return.
function reflections(A) {
  const c=A.ctx, wall=tone(c,'lowpass',3500);
  for(const [ms,pan,weight] of [[24,-.63,.63],[43,.71,.44],[81,-.43,.27],[132,.32,.15]]){
    const echo=c.createDelay(.2); echo.delayTime.value=ms/1000;
    wall.connect(echo);
    let out=echo;
    if(c.createStereoPanner){
      out=c.createStereoPanner();out.pan.value=pan;echo.connect(out);
    }
    out.connect(level(c,A.voBus,weight));
  }
  return wall;
}

export function installVoices(A) {
  const c=A.ctx;
  A.voLevel=level(c,A.master,prefs.speech/100);
  A.voComp=c.createDynamicsCompressor();
  A.voComp.threshold.value=-11; A.voComp.knee.value=5; A.voComp.ratio.value=2.3;
  A.voComp.attack.value=.004; A.voComp.release.value=.145;
  A.voBus=level(c,A.voComp);A.voOut=level(c,A.voLevel,1.48);
  A.voComp.connect(A.voOut);
  A.voWall=reflections(A);
  A.squelch=squelch(c);
  A.stopVoice=()=>{cancel(A,'speaking');cancel(A,'shout');};
  A.preloadVoice=id=>decode(A,fileFor(id));
  A.voFiles={};A.voTimes={};A.pendingVO=new Map();A.recentVO=new Set();
  A.testVoice=(id,radio,actor)=>speak(A,id,radio,actor);
}

// Compressed data is already in the HTML. Keep a bounded decoded working set,
// not an entire campaign worth of float buffers at the hardware sample rate.
export function voiceBank(A,files,durations) {
  if(!A.on||!files)return 0;
  A.voFiles=files;A.voTimes=durations||{};
  return Object.keys(files).length;
}
function decode(A,id){
  if(A.voBuf[id]){
    A.recentVO.delete(id);A.recentVO.add(id);
    return Promise.resolve(A.voBuf[id]);
  }
  if(A.pendingVO.has(id))return A.pendingVO.get(id);
  const b64=A.voFiles[id];
  if(!b64)return Promise.resolve(null);
  const promise=Promise.resolve().then(async()=>{
    const raw=atob(b64), buf=new Uint8Array(raw.length);
    for(let i=0;i<raw.length;i++)buf[i]=raw.charCodeAt(i);
    const audio=await A.ctx.decodeAudioData(buf.buffer);
    A.voBuf[id]=audio; A.recentVO.add(id);
    while(A.recentVO.size>MAX_CLIPS){
      const first=A.recentVO.values().next().value;
      A.recentVO.delete(first); delete A.voBuf[first];
    }
    return audio;
  }).catch(e=>{console.warn('VO decode failed',id,e);return null;})
    .finally(()=>A.pendingVO.delete(id));
  A.pendingVO.set(id,promise);
  return promise;
}
function cancel(A,slot) {
  const h=A[slot]; if(!h)return;
  A[slot]=null;
  endSpeechFace(h);
  if(h.src) {
    const t=A.ctx.currentTime;
    slide(h.fade.gain,0,t,.004);
    h.key?.stop(t+.022);
    try{h.src.stop(t+.022);}catch{}
  }
  if(slot==='speaking')duck(A,0);
}

// A short keyed receiver transient, with no looping noise under speech.
// Reuse a mono buffer and a local seed so audio never changes game RNG.
function squelch(c) {
  const b=c.createBuffer(1,Math.ceil(c.sampleRate*.062),c.sampleRate);
  const y=b.getChannelData(0);
  let seed=572, lp=0;
  for(let i=0;i<y.length;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const t=i/c.sampleRate;
    lp+=.52*(seed/2147483648-1-lp);
    y[i]=Math.min(1,t*1250)*Math.exp(-78*t)*(.078*lp+.023*Math.sin(6400*t));
  }
  return b;
}

// A narrow compressor/saturation stage for the handset. No attenuation,
// room send or shared distance filter on a received transmission.
function receiver(ctx,source) {
  const hi=tone(ctx,'highpass',277), presence=tone(ctx,'peaking',1800,.88,2.25);
  const clip=ctx.createWaveShaper(),curve=new Float32Array(513);
  for(let i=0;i<curve.length;i++)curve[i]=Math.tanh((i/256-1)*1.82);
  clip.curve=curve;
  const lo=tone(ctx,'lowpass',4140,.73);
  source.connect(hi);hi.connect(presence);presence.connect(clip);clip.connect(lo);
  return lo;
}
function setLocation(node,p,t) {
  if(!node.positionX){node.setPosition(p.x,p.y,p.z);return;}
  node.positionX.setValueAtTime(p.x,t);
  node.positionY.setValueAtTime(p.y,t);
  node.positionZ.setValueAtTime(p.z,t);
}
function point(h) {
  const emitter=h.emitter;
  if(emitter.isVector3)return emitter;
  const base=emitter.pos,head=emitter.j?.[0];
  if(!base)return head;
  // The first simulation tick can precede the skeleton's first pose.
  if(!head||head.distanceToSquared(base)>5 || head.distanceToSquared(base)<.012){
    origin.copy(base);origin.y+=1.58-(emitter.crouch||0)*.52;return origin;
  }
  return origin.copy(head).addScaledVector(emitter.aim||h.forward,.074);
}

function follow(A,h,initial=false){
  const now=A.ctx.currentTime;
  if(!h?.src||h.radio)return;
  const from=A.lpos||G.camera?.position;
  const p=h.emitter&&point(h);
  const d=from&&p?p.distanceTo(from):0;
  if(h.pan&&p) setLocation(h.pan,p,now);
  if(!initial&&now<h.next)return;
  h.next=now+.055;
  if(now>=h.nextWall){
    h.nextWall=now+.143;
    h.blocked=!!(from&&p&&d>1.4&&G.state==='play'&&!los(from,p));
  }
  const space=G.lvl===1||G.north?.zone==='pump'?'tunnel':A.space;
  const room=G.state==='cine'?.082:space==='tunnel'?.31:space==='room'?.17:.038;
  // Unity through arm's length. At 6, 12 and 24 m the unobstructed direct
  // path is about -4, -8 and -13 dB. Real walls darken and damp the voice.
  const near=1/(1+.15*Math.max(0,d-2));
  const attenuation=near*(h.blocked?.56:1);
  // A caller facing away loses consonant brightness, not intelligibility.
  // Positions with no actor (e.g. a rescue intercom) have no facing vector.
  const aim=h.emitter?.aim;
  const facing=p&&from&&aim&&d>.25 ? clamp(toListener.subVectors(from,p).dot(aim)/d,-1,1) : 1;
  const top=h.blocked?2250:17100-3300*(1-facing);
  const cutoff=clamp(top/(1+.052*Math.max(0,d-1)),1250,17500);
  const vol=h.bark ? (A.speaking?.src ? .46 : .82) : 1;
  const wet=room*(h.blocked?1.32:1)*(p?1:.64);
  h.distance=d;h.attenuation=attenuation;
  const change=(param,value)=>{if(initial)param.value=value;else glide(param,value,now,.055);};
  change(h.filter.frequency,cutoff);
  change(h.direct.gain,vol*attenuation);
  change(h.wet.gain,wet*vol*Math.pow(near,.79));
  if(!h.bark)duck(A,clamp(attenuation*1.4,.16,1));
}

export function followVoices(A) {
  for(const slot of ['speaking','shout']){
    const h=A[slot];if(!h)continue;
    if(h.emitter?.alive===false||h.emitter?.removed){cancel(A,slot);continue;}
    if(h.radio)duck(A,.95);else follow(A,h);
  }
}
function begin(A,h,buf) {
  if(A[h.slot]!==h)return;
  const c=A.ctx,t=c.currentTime;
  if(!buf || (h.emitter?.alive===false)||h.emitter?.removed){cancel(A,h.slot);return;}
  const src=h.src=c.createBufferSource();
  src.buffer=buf;
  const fade=h.fade=level(c,null,0);
  src.connect(fade);
  const at=t+(h.radio?.085:.012);
  fade.gain.setValueAtTime(0,at);fade.gain.linearRampToValueAtTime(1,at+.006);
  if(h.radio){
    const channel=level(c,null);
    fade.connect(channel);
    const key=h.key=c.createBufferSource();key.buffer=A.squelch;
    key.connect(channel);key.start(t+.003);
    key.onended=()=>{key.disconnect();h.key=null;};
    const out=receiver(c,channel);
    h.direct=level(c,A.voBus,.54);
    out.connect(h.direct);
    h.attenuation=1; h.distance=0;
    duck(A,.95);
  }else{
    const filter=h.filter=tone(c,'lowpass',17500,.57);
    fade.connect(filter);
    h.direct=level(c,null); h.wet=level(c,A.voWall);
    filter.connect(h.wet); filter.connect(h.direct);
    if(h.emitter){
      const pan=h.pan=c.createPanner();
      pan.panningModel='equalpower';pan.distanceModel='inverse';
      pan.rolloffFactor=0; // attenuation is applied only once, by follow()
      h.direct.connect(pan); pan.connect(A.voBus);
    }else h.direct.connect(A.voBus);
    follow(A,h,true);
  }
  h.started=at; h.end=at+buf.duration;
  startSpeechFace(h.performer,h,buf,c);
  src.onended=()=>{
    endSpeechFace(h);
    for(const node of [src,fade,h.filter,h.pan,h.direct,h.wet])node?.disconnect();
    if(A[h.slot]===h){
      A[h.slot]=null;
      if(!h.bark)duck(A,0);
    }
  };
  src.start(at);
}

export function speak(A,id,radio=false,emitter=null,bark=false){
  if(!A.on)return 0;
  const file=fileFor(id),cached=A.voBuf[file];
  if(!cached&&!A.voFiles[file])return 0;
  const slot=bark?'shout':'speaking';
  if(bark && A.shout)return 0;
  cancel(A,slot);
  const h=A[slot]={id,slot,bark,radio,performer:emitter,emitter:radio?null:emitter,next:0,nextWall:0,
    forward:new THREE.Vector3(0,0,-1),blocked:false};
  if(cached)begin(A,h,cached);
  else decode(A,file).then(buf=>begin(A,h,buf));
  return (cached?.duration||A.voTimes[file]||0)+(radio?.085:.012);
}

export function fieldCall(A,id,pos){
  if(!A.on||A.shout)return;
  // A soldier keeps the same voice when calling two different warnings.
  const voices=A.fieldVoices??=new WeakMap();
  const actor=G.humans.find(h=>h.pos===pos);
  const source=actor||pos?.clone();
  if(!source)return;
  let variant=voices.get(actor||pos);
  if(!variant){
    A.fieldCast=((A.fieldCast??-1)+1)%3;
    variant='abc'[A.fieldCast]; voices.set(actor||pos,variant);
  }
  speak(A,id+'_'+variant,false,source,true);
}
