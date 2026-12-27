// Keep the score and effects faders independent, including wet tails and diegetic radio sounds.
import { changeSpace,fieldScore,stopSwell } from './battle-audio.js';
import { G, clamp } from './core.js';

const battles = new Set(['p1fight','p2fight','fight','turret','p5defend','p5jugg','p5final']);
const calm = new Set(['p1dark','p2ride','p5calm']);

export function installMix(A) {
  const ctx=A.ctx;
  const gain=(value,to)=>{
    const g=ctx.createGain();g.gain.value=value;g.connect(to);return g;
  };
  const lowpass=(freq,to)=>{
    const f=ctx.createBiquadFilter();f.type='lowpass';f.Q.value=.52;
    f.frequency.value=freq;f.connect(to);return f;
  };
  // Early lateral reflections. No feedback paths. Only sources with a reverb send enter here.
  const wet=gain(0,A.fxLevel);
  const wall=lowpass(2400,wet);
  for(const [time,pan,level] of [[.026,-.77,.41],[.043,.72,.32],[.096,-.26,.24],[.128,.45,.15]]) {
    const echo=ctx.createDelay(.2); echo.delayTime.value=time;
    let out=echo;
    if(ctx.createStereoPanner) {
      out=ctx.createStereoPanner();out.pan.value=pan;echo.connect(out);
    }
    A.revSend.connect(echo);
    out.connect(gain(level,wall));
  }
  const duck=gain(1,A.music);
  const level=gain(1,duck), cutoff=lowpass(19500,level);
  A.musicCue=gain(1.25,cutoff);
  A.field={wet,wall,duck,level,cutoff,mode:'',space:'',pressure:0,refresh:0,accent:null};
}

function glide(param,value,ctx,duration) {
  param.setTargetAtTime(value,ctx.currentTime,duration);
}

export function mixMode(A,mode) {
  const f=A.field;
  if(!f) return;
  const changing=f.mode!==mode;
  if(changing||mode==='watch'){
    stopSwell(A);
    f.situation=null;f.nextSwell=0;
  }
  f.mode=mode; f.refresh=0;
  if(!battles.has(mode)&&!calm.has(mode)) {
    f.pressure=0;
    glide(f.level.gain,1,A.ctx,.14);
    glide(f.cutoff.frequency,19500,A.ctx,.12);
  }
  if(mode==='off'||mode==='credits') {
    stopAccent(A);
    f.space=''; glide(f.wet.gain,0,A.ctx,.08); glide(A.revOut.gain,.28,A.ctx,.1);
  }
}

export function mixScene(A,dt,P) {
  const f=A.field;
  if(!f||(f.refresh-=dt)>0) return;
  f.refresh=.12;
  const ctx=A.ctx;
  const space=G.lvl===1?'tunnel':A.space||'open';
  if(f.space!==space) {
    f.space=space;changeSpace(A,space);
    const tunnel=space==='tunnel', room=space==='room';
    glide(f.wet.gain,tunnel ? .74:room ? .34:0,ctx,.16);
    glide(f.wall.frequency,tunnel?2850:4350,ctx,.18);
    glide(A.revOut.gain,tunnel ? .46:room ? .19:.25,ctx,.22);
  }
  // A metal roof rolls off the wind, wheels and rotor wash. Devices in the room remain clear.
  const enclosed=space!=='open';
  for(const h of A.loops) h.cover?.(enclosed);
  const watch=f.mode==='watch'&&G.survival?.phase==='combat';
  if(!watch&&!battles.has(f.mode)&&!calm.has(f.mode)) return;
  let pressure=0;
  for(const e of G.enemies){
    if(!e.h?.alive||e.h.hidden||e.h.removed||e.h.sit) continue;
    const d=e.h.pos.distanceToSquared(P.pos);
    pressure+=.37*clamp(1-d/1300,0,1);
    if(pressure>=1) break;
  }
  const wounded=clamp((70-P.health)/60,0,1);
  pressure=clamp(pressure+(G.t-P.lastHit<1.5 ? .36:0),0,1);
  // Fast attack, longer release. During a fight keep the mix open long enough between waves.
  f.pressure+=(pressure-f.pressure)*(pressure>f.pressure ? .33:.045);
  const action=watch||battles.has(f.mode);
  fieldScore(A,action,P);
  const level=(action ? .80:.71)+(action ? .32:.14)*f.pressure-(watch?.46:.24)*wounded;
  const cutoff=(action?7200:5100)+10500*f.pressure-2600*wounded;
  glide(f.level.gain,level,ctx,.21);
  glide(f.cutoff.frequency,cutoff,ctx,.26);
}

// A field note should cut through a firefight without stealing the score clock or the pause state.
export function playAccent(A,id) {
  const f=A.field, buf=A.cues[id];
  if(!f||!buf||!A.on) return;
  stopAccent(A);
  const ctx=A.ctx, t=ctx.currentTime;
  const s=ctx.createBufferSource(), g=ctx.createGain();
  s.buffer=buf; g.gain.value=1.58; s.connect(g);g.connect(A.music);
  f.duck.gain.setTargetAtTime(.32,t,.09);
  f.duck.gain.setTargetAtTime(1,t+buf.duration*.7,.68);
  s.onended=()=>{s.disconnect();g.disconnect();if(f.accent?.s===s) f.accent=null;};
  f.accent={id,s,g}; s.start(t+.025);
}
export function stopAccent(A) {
  const f=A.field;
  if(!f) return;
  const t=A.ctx.currentTime;
  if(f.accent){
    f.accent.g.gain.setTargetAtTime(0,t,.028);
    f.accent.s.stop(t+.18);
    f.accent=null;
  }
  f.duck.gain.cancelScheduledValues(t);
  f.duck.gain.setTargetAtTime(1,t,.12);
}
