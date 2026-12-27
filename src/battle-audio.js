// An outdoor return is a separate path from a room's first reflections.
// Keep taps on the shared bus instead of creating more sources for every shot.
import { G,clamp } from './core.js';
import { los } from './physics.js';

const delays=[[.246,-.72,.135],[.381,.66,.091],[.663,-.2,.053]];
export function createFieldSound(A){
  const ctx=A.ctx;
  const ridge=ctx.createBiquadFilter(),out=ctx.createGain();
  ridge.type='lowpass';ridge.frequency.value=1510;ridge.Q.value=.55;
  out.gain.value=0;out.connect(A.sfx);
  for(const [delay,pan,amount] of delays){
    const d=ctx.createDelay(.7),g=ctx.createGain();
    d.delayTime.value=delay;g.gain.value=amount;
    ridge.connect(d);d.connect(g);
    if(ctx.createStereoPanner){
      const s=ctx.createStereoPanner();s.pan.value=pan;
      g.connect(s);s.connect(out);
    }else g.connect(out);
  }
  // Keep the scripted slow-motion and wounded filters independent.
  const hearing=ctx.createBiquadFilter();
  hearing.type='lowpass';hearing.Q.value=.44;hearing.frequency.value=21000;
  A.voiceGap.disconnect();A.voiceGap.connect(hearing);hearing.connect(A.fxLevel);
  A.acoustics={ridge,out,hearing,ring:null,shots:0,obstructed:0,lastDelay:0,lastShock:-Infinity};
}
export function changeSpace(A,space){
  const a=A.acoustics;
  if(a)a.out.gain.setTargetAtTime(space==='open'?1:space==='room'?.12:0,A.ctx.currentTime,.12);
}
export function propagate(A,pos,d){
  const a=A.acoustics;
  if(!a||!Number.isFinite(d))return 0;
  const delay=clamp((d-2)/338,0,.52);
  a.shots++;a.lastDelay=delay;
  return delay;
}
export function obstruction(A,pos,d){
  if(!A.acoustics||!A.lpos||!pos||d<2.4||d>110||G.sortie||!G.player)return false;
  const blocked=!los(pos,A.lpos);
  if(blocked)A.acoustics.obstructed++;
  return blocked;
}
export function pressureSound(A,amount,flash,play){
  const a=A.acoustics;
  if(!A.on||!a)return;
  const t=A.ctx.currentTime;
  if(t-a.lastShock<.28&&a.strength>=amount)return;
  a.strength=amount;a.lastShock=t;
  const f=a.hearing.frequency;
  f.cancelScheduledValues(t);
  f.setTargetAtTime(410+14500*(1-amount)**4,t+.036,.036);
  f.setTargetAtTime(21000,t+.10+.65*amount,.18+.63*amount);
  // Only one quiet tinnitus layer. Its onset follows the pressure transient.
  if(!a.ring&&(amount>.27||flash)){
    const source=play('ring',{vol:.105*amount,rate:flash?.95:.81,noSlow:true,
      rev:0,bus:A.fxLevel,prio:true,delay:.084});
    if(source){
      a.ring=source;
      source.addEventListener('ended',()=>{if(a.ring===source)a.ring=null;},{once:true});
    }
  }
}
export function resetPressure(A){
  const a=A.acoustics;
  if(!a)return;
  const t=A.ctx.currentTime;
  if(a.ring){a.ring.stop();a.ring=null;}
  a.hearing.frequency.cancelScheduledValues(t);
  a.hearing.frequency.setTargetAtTime(21000,t,.01);
  a.lastShock=-Infinity;
}

// A single free-time orchestral swell can crossfade over the existing score.
// It shares its fader, ducking and AudioContext clock, never the effects bus.
export function stopSwell(A){
  const f=A.field,b=f?.swell;
  if(!b)return;
  f.swell=null;
  const t=A.ctx.currentTime;
  b.trim.gain.setTargetAtTime(0,t,.055);b.source.stop(t+.29);
}
export function swell(A,part,gain=.58,force=false){
  const ctx=A.ctx,f=A.field,buffer=A.stings?.[part];
  if(!A.on||!f||!buffer||!A.musicCue||(!force&&(f.swell||ctx.currentTime<(f.nextSwell??0))))return;
  stopSwell(A);
  const source=ctx.createBufferSource(),trim=ctx.createGain();
  source.buffer=buffer;trim.gain.value=gain;
  source.connect(trim);trim.connect(A.musicCue);
  const s=f.swell={part,source,trim};
  f.nextSwell=ctx.currentTime+buffer.duration+7;
  f.layers=(f.layers||0)+1;
  source.onended=()=>{source.disconnect();trim.disconnect();if(f.swell===s)f.swell=null;};
  source.start(ctx.currentTime+.012);
}
export function fieldScore(A,action,P){
  const f=A.field,s=G.survival;
  if(!f||!action)return;
  const occupied=s?.phase==='combat'&&s.post?.occupied&&s.post.held>.3;
  const armor=s?.hostiles?.active?.some(v=>v.active&&(v.kind==='hind'||v.kind==='btr'))||
    f.mode==='p5jugg'||(G.hind?.visible&&!G.hind.crashing);
  const state=occupied?'ROLL':armor?'ARMOR':f.pressure>.81?'IMPACT':null;
  if(!state){if(f.pressure<.43)f.situation=null;return;}
  if(f.situation===state||P.health<20||G.sortie)return;
  f.situation=state;
  swell(A,state,s?.phase==='combat'?.68:.39);
}
