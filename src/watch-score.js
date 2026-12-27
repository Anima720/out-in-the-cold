import { FINAL_WAVE } from './survival-rules.js';

// The audio edits have their loop crossfades baked into the PCM. A source
// loops on the audio clock, even during a long render frame. On later waves
// enter the same piece at a different orchestral phrase, without retuning it.
const ready=['PULSE','COAST'];
const combat=['RELAY','SQUALL','BREAKER','FLIGHT'];
const entrances={
  RELAY:[0,5,15,10,20], SQUALL:[0,8.87,17.78,30.8],
  BREAKER:[0,7.82,13.95], FLIGHT:[0,9.41,18.82,4.7],
  TITAN:[0,14.87,4.85,19.74],
};
function name(phase,wave){
  if(phase==='victory')return 'DAYBREAK';
  if(phase==='prep')return ready[(wave-1)%ready.length];
  if(wave===FINAL_WAVE)return 'ZENITH';
  if(wave%5===0)return 'TITAN';
  return combat[(wave-1)%combat.length];
}
export function watchTrack(phase,wave){
  const part=name(phase,wave),once=phase==='victory';
  const next=phase==='prep'?name('combat',wave):
    wave===FINAL_WAVE?'DAYBREAK':name('prep',wave+1);
  const starts=entrances[part]||[0];
  const turn=part==='TITAN'?wave/5-1:Math.floor((wave-1)/4);
  return {id:'WATCH_'+part,next:once?null:'WATCH_'+next,
    offset:starts[turn%starts.length],once,attack:phase==='prep'?.29:.036};
}

// Retain the current and upcoming cue only. Campaign playback never has to
// decode the defense score. The compressed data stays in the offline page.
export function watchBank(ctx,cues,packed,bytes){
  const pending=new Map();
  let wanted=new Set();
  function select(song){
    const keep=new Set(song?[song.id,song.next].filter(Boolean):[]);
    for(const id of wanted)if(!keep.has(id))delete cues[id];
    wanted=keep;
  }
  function get(id){
    if(cues[id])return Promise.resolve(cues[id]);
    if(pending.has(id))return pending.get(id);
    // Coalesce quick wave transitions before starting another large decode.
    const task=Promise.resolve().then(async()=>{
      if(!wanted.has(id))return;
      try{
        if(!packed[id])throw new Error('missing cue');
        const buffer=await ctx.decodeAudioData(bytes(packed[id]));
        if(wanted.has(id))return cues[id]=buffer;
      }catch(e){console.warn('music decode failed',id,e.message);}
    }).finally(()=>pending.delete(id));
    pending.set(id,task);
    return task;
  }
  function start(song,wave,destination){
    select(song);
    const g=ctx.createGain();
    g.gain.value=0;g.connect(destination);
    let retired=false,src=null;
    function play(buffer){
      if(retired)return;
      if(buffer){
        src=ctx.createBufferSource();
        src.buffer=buffer;src.loop=!song.once;
        src.connect(g);
        const t=ctx.currentTime+.018+(song.once?1.15:0);
        g.gain.setTargetAtTime(1,t,song.attack);
        src.start(t,song.offset%buffer.duration);
      }
      if(song.next)get(song.next);
    }
    if(cues[song.id])play(cues[song.id]);
    else get(song.id).then(play);
    return {
      id:song.id,wave,g,
      unschedule(){retired=true;},
      stop(){
        retired=true;
        if(src){src.stop();src.disconnect();src=null;}
        g.disconnect();
      }
    };
  }
  return {start,clear:()=>select(null)};
}
