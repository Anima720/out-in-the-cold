// Exercise the arrangement and the shared score transport without wall-clock
// sleeps. The browser's AudioContext owns the clock in the game.
import assert from 'node:assert/strict';
import { A, watchMusic, musicMode, loadMusic, parkScore } from '../src/audio.js';
import { watchTrack, watchBar } from '../src/watch-score.js';
import { FINAL_WAVE } from '../src/survival-rules.js';

const tracks=new Set();
const notes=(song,wave,bar)=>{
  const events=[];
  watchBar(song,wave,bar,(name,i,key,dur,vol)=>{
    assert.ok([i,key,dur,vol].every(Number.isFinite));
    assert.ok(i>=0&&i<16&&dur>=0&&vol>0&&vol<1);
    events.push([name,i,key,dur,vol]);
  });
  return events;
};
for(let wave=1;wave<=FINAL_WAVE;wave++){
  for(const stage of ['prep','combat']){
    const song=watchTrack(stage,wave);
    tracks.add(song.id);
    assert.equal(song.hooks.length,song.changes.length);
    for(const pattern of [song.bass,...song.hooks])assert.match(pattern,/^[0-9-][0-9.-]{15}$/);
    for(let bar=0;bar<32;bar++){
      const a=notes(song,wave,bar);
      assert.deepEqual(a,notes(song,wave,bar+32));
      assert.ok(a.length<64&&a.some(([k])=>k==='bass'));
    }
  }
}
assert.equal(tracks.size,8);
assert.equal(watchTrack('combat',5).id,'WATCH_TITAN');
assert.equal(watchTrack('combat',FINAL_WAVE).id,'WATCH_ZENITH');
assert.ok(!tracks.has(watchTrack('victory',FINAL_WAVE).id));

const clocks=new Set(),tails=new Set(),starts=[];
globalThis.setInterval=f=>{clocks.add(f);return f;};
globalThis.setTimeout=f=>{tails.add(f);return f;};
globalThis.clearInterval=f=>clocks.delete(f);
globalThis.clearTimeout=f=>tails.delete(f);
const tick=()=>{for(const f of clocks)f();};
function node(){
  const gain={setTargetAtTime(){},setValueAtTime(){},cancelScheduledValues(){},linearRampToValueAtTime(){}};
  return {gain,playbackRate:{},pan:{},delayTime:{},frequency:{},connect(){},disconnect(){},
    start(t){assert.ok(this.buffer);starts.push(t);},stop(){}};
}
const ctx={
  state:'suspended',currentTime:0,
  createBuffer(channels,length){return {getChannelData:()=>new Float32Array(length)};},
  createBiquadFilter:node,createDelay:node,createStereoPanner:node,createGain:node,createBufferSource:node,
  async decodeAudioData(){return {duration:12};},
};
Object.assign(A,{on:true,ctx,musicCue:node()});
watchMusic('prep',1);
const opening=starts.length;
assert.ok(opening>0);
watchMusic('prep',1);
tick();
assert.equal(starts.length,opening);
assert.equal(clocks.size,1);
musicMode('silence');
assert.equal(clocks.size,0);
watchMusic('combat',1);
ctx.state='running';
await loadMusic({M_TRAIN:'AA=='});
assert.equal(A.scoreName,'WATCH_RELAY','late campaign decode must not replace a cue');
const before=starts.length;
ctx.currentTime=81;tick();
assert.ok(starts.length>before&&starts.length<before+100);
assert.ok(starts.slice(before).every(t=>t>=81),'do not replay stale beats');
for(let wave=2;wave<=FINAL_WAVE;wave++){
  watchMusic('prep',wave);watchMusic('combat',wave);
  assert.equal(clocks.size,1);
}
watchMusic('victory',FINAL_WAVE);
for(let n=0;n<200;n++){ctx.currentTime+=.12;tick();}
assert.equal(clocks.size,0,'victory resolves once');
watchMusic('victory',FINAL_WAVE);
assert.equal(clocks.size,0);
musicMode('fight');
assert.equal(A.scoreName,'M_TRAIN');
assert.equal(clocks.size,1);
parkScore();
assert.equal(clocks.size+tails.size,0);
console.log('PASS nine challenge cues, 25 waves, 32-bar loops, pause, belated decode, victory and campaign return');
