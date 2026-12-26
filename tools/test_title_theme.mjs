// Run with node tools/test_title_theme.mjs. Models a restricted context,
// visibility, delayed decoding and a real sample seam, without starting a game.
import assert from 'node:assert/strict';
import { prefs } from '../src/preferences.js';
import { A, enterScore, resumeAudio, suspendAudio } from '../src/audio.js';
import { showTitleTheme, leaveTitleTheme, updateTitleVolume } from '../src/title-theme.js';

const handlers=new Map(), contexts=[];
let permitted=false,decodes=0,seconds=97,delay=false,release;
globalThis.addEventListener=(type,fn)=>{assert(!handlers.has(type)); handlers.set(type,fn)};
globalThis.document={hidden:false,addEventListener};
globalThis.requestAnimationFrame=queueMicrotask;
const trigger=(type,args={})=>handlers.get(type)({isTrusted:true,...args});
const flush=()=>new Promise(ok=>setImmediate(ok));

class Param {
  value=0;
  events=[];
  cancelScheduledValues(){}
  setTargetAtTime(v,t,d){this.events.push([v,t,d]);this.value=v}
  setValueAtTime(v,t){this.events.push([v,t]);this.value=v}
  linearRampToValueAtTime(v,t){this.events.push([v,t]);this.value=v}
}
class Node {
  gain=new Param();
  connect(n){this.to=n}
  disconnect(){this.to=null}
  start(){assert(!this.started);this.started=true}
  stop(t){this.stopAt=t}
}
class Context{
  state='suspended';sources=[];destination=new Node();currentTime=0;
  constructor(){contexts.push(this)}
  createGain(){return this.level=new Node()}
  createBufferSource(){const src=new Node();this.sources.push(src);return src}
  async resume(){
    if(!permitted)throw Error('gesture required');
    await Promise.resolve();
    this.state='running';this.onstatechange?.();
  }
  async suspend(){await Promise.resolve();this.state='suspended';this.onstatechange?.()}
  async close(){this.state='closed'}
  async decodeAudioData(){
    decodes++;
    if(delay)await new Promise(ok=>{release=ok});
    const samples=new Float32Array(seconds*1000);
    for(let i=0;i<samples.length;i++)samples[i]=Math.sin(i*.17);
    return {length:samples.length,sampleRate:1000,numberOfChannels:1,getChannelData:()=>samples};
  }
}
globalThis.window={AudioContext:Context};
showTitleTheme();
await flush();
assert.equal(contexts.length,0);
window.__TITLE_THEME='AA==';prefs.music=0;
showTitleTheme();await flush();
assert.equal(contexts.length,0);
prefs.music=80;updateTitleVolume();await flush();
assert.equal(decodes,0);
permitted=true;
trigger('keydown',{repeat:true});await flush();assert.equal(decodes,0);
trigger('keydown');trigger('click');trigger('pointerup');await flush();
const ctx=contexts[0],src=ctx.sources[0];
assert.equal(A.ctx,null);
assert.equal(contexts.length,1);assert.equal(decodes,1);assert.equal(ctx.sources.length,1);
assert(src.started&&src.loop);
assert.equal(src.loopEnd-src.loopStart,96);assert.equal(src.loopStart,.65);
const data=src.buffer.getChannelData(0);
assert(Math.abs(data[96649]-data[649])<1e-6);
assert.equal(data[96000],Math.fround(Math.sin(96000*.17)));
assert(Math.abs(ctx.level.gain.value-.416)<1e-6);
prefs.music=0;updateTitleVolume();assert.equal(ctx.level.gain.value,0);
prefs.music=100;updateTitleVolume();assert.equal(ctx.level.gain.value,.52);
ctx.currentTime=90;
document.hidden=true;trigger('visibilitychange');await flush();assert.equal(ctx.state,'suspended');
document.hidden=false;trigger('visibilitychange');await flush();assert.equal(ctx.state,'running');
trigger('blur');trigger('focus');await flush();assert.equal(ctx.state,'running');
assert.equal(ctx.currentTime,90);assert.equal(ctx.sources.length,1);
console.log('PASS dev fallback, gated autoplay, single decode, 96s loop seam, volume and visibility');
const gap=leaveTitleTheme();assert.equal(gap,.30);
assert.equal(ctx.level.gain.value,0);assert.equal(src.stopAt,90.31);
assert.equal(leaveTitleTheme(),0);
trigger('keydown');trigger('focus');await flush();
assert.equal(contexts.length,1);src.onended();assert.equal(ctx.state,'closed');
seconds=8;showTitleTheme();await flush();
assert(contexts[1].sources[0].loopStart>0);
leaveTitleTheme();showTitleTheme();await flush();
assert.equal(contexts[1].state,'closed');assert.equal(contexts[2].state,'running');
leaveTitleTheme();delay=true;showTitleTheme();await flush();
assert.equal(leaveTitleTheme(),0);release();await flush();
assert(contexts.every(c=>c.state==='closed'));
assert.equal(contexts.at(-1).sources.length,0);
console.log('PASS late decode cancellation, quick title reentry, no duplicate playback');
A.ctx=new Context();A.on=true;A.scoreGate=new Node();
enterScore(gap);
assert.deepEqual(A.scoreGate.gain.events,[[0,0],[0,.3],[1,.54]]);
resumeAudio();await flush();
suspendAudio();resumeAudio();await flush();assert.equal(A.ctx.state,'running');
suspendAudio();await flush();resumeAudio();suspendAudio();await flush();assert.equal(A.ctx.state,'suspended');
console.log('PASS game score gate and latest pause state');
