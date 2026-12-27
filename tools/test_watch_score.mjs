// No wall clock needed. Playback itself is checked by test_watch_music.py.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { A, watchMusic, musicMode, loadMusic, parkScore } from '../src/audio.js';
import { watchTrack, watchBank } from '../src/watch-score.js';
import { FINAL_WAVE } from '../src/survival-rules.js';

const ids=new Set(),plan=[];
for(let n=1;n<=FINAL_WAVE;n++){
  for(const phase of ['prep','combat'])plan.push(watchTrack(phase,n));
}
plan.push(watchTrack('victory',FINAL_WAVE));
for(const [i,s] of plan.entries()){
  assert.equal(s.next,plan[i+1]?.id??null);
  assert.equal(s.once,i===plan.length-1);
  assert.ok(Number.isFinite(s.offset)&&s.offset>=0);
  ids.add(s.id);
}
assert.equal(ids.size,9);
assert.equal(watchTrack('combat',5).id,'WATCH_TITAN');
assert.equal(watchTrack('combat',FINAL_WAVE).id,'WATCH_ZENITH');
assert.equal(plan.at(-1).id,'WATCH_DAYBREAK');
const packed={M_TRAIN:'AA=='};
for(const [i,id] of [...ids].entries()){
  const file=readFileSync(new URL('../assets/music/'+id+'.mp3',import.meta.url));
  assert.ok(file.length>100000&&file.subarray(0,3).toString()==='ID3');
  packed[id]=Buffer.from([i+1]).toString('base64');
}

const clocks=new Set(),tails=new Set(),starts=[],decodes=[];
globalThis.setInterval=f=>{clocks.add(f);return f;};
globalThis.setTimeout=f=>{tails.add(f);return f;};
globalThis.clearInterval=f=>clocks.delete(f);
globalThis.clearTimeout=f=>tails.delete(f);
const drain=async()=>{await new Promise(done=>setImmediate(done));};
function node(){
  const gain={setTargetAtTime(){},setValueAtTime(){},cancelScheduledValues(){},linearRampToValueAtTime(){}};
  return {gain,connect(){},disconnect(){},stop(){this.stopped=true;},
    start(t,offset){assert.ok(this.buffer);starts.push({t,offset,source:this});}};
}
const ctx={state:'suspended',currentTime:0,createGain:node,createBufferSource:node,
  async decodeAudioData(data){
    const k=new Uint8Array(data)[0];decodes.push(k);return {duration:53,k};
  }};
Object.assign(A,{on:true,ctx,musicCue:node()});
const loading=loadMusic(packed);
assert.deepEqual(decodes,[0],'campaign startup should not decode the watch library');
watchMusic('prep',1);
watchMusic('prep',1);
await loading;await drain();
assert.equal(A.scoreName,'WATCH_PULSE','a late campaign decode must not take the opening');
assert.equal(starts.length,1);
assert.equal(decodes.length,3);
ctx.state='running';
watchMusic('combat',1);
assert.equal(starts.length,2,'the first wave was prefetched');
assert.equal(starts.at(-1).source.loop,true);
assert.equal(starts.at(-1).source.buffer,A.cues.WATCH_RELAY);
for(let wave=2;wave<=FINAL_WAVE;wave++){
  for(const phase of ['prep','combat']){
    watchMusic(phase,wave);
    await drain();
    const song=watchTrack(phase,wave);
    assert.equal(A.scoreName,song.id);
    assert.equal(starts.at(-1).offset,song.offset);
    assert.equal(starts.at(-1).source.buffer,A.cues[song.id]);
    assert.ok(starts.at(-1).source.loop);
    assert.deepEqual(Object.keys(A.cues).filter(k=>ids.has(k)).sort(),[song.id,song.next].sort());
  }
}
watchMusic('victory',FINAL_WAVE);
assert.equal(starts.at(-1).source.loop,false);
const count=starts.length;
watchMusic('victory',FINAL_WAVE);
assert.equal(starts.length,count);
musicMode('fight');
assert.equal(A.scoreName,'M_TRAIN');
assert.equal(clocks.size,1);
assert.deepEqual(Object.keys(A.cues),['M_TRAIN']);
parkScore();
assert.equal(clocks.size+tails.size,0);
assert.ok(starts.every(p=>p.source.stopped));

// Suspend one decode across three commands. A stale completion may neither
// restart the old wave nor keep decoded PCM after the title has returned.
let release;
const stale=new Promise(done=>{release=done;});
const cache={};
const bank=watchBank({...ctx,decodeAudioData:()=>stale},cache,packed,x=>x);
const before=starts.length;
for(const stage of [plan[0],plan[1],plan[49]]){
  const pending=bank.start(stage,1,node());
  await drain();
  pending.unschedule();pending.stop();
}
bank.clear();release({duration:40});await drain();
assert.deepEqual(cache,{});
assert.equal(starts.length,before);
console.log('PASS nine orchestral cues, 25 waves, phrase offsets, bounded cache, native loops, victory and stale decode cancellation');
