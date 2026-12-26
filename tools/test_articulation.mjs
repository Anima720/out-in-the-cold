import assert from 'node:assert/strict';
import {analyseSpeech,startSpeechFace,endSpeechFace,speechPose} from '../src/articulation.js';

function signal(rate,seconds,parts=[]){
  const samples=new Float32Array(Math.ceil(rate*seconds));
  for(const [a,b,freq,volume] of parts)
    for(let i=Math.round(a*rate);i<Math.round(b*rate);i++)
      samples[i]=volume*Math.sin(i*freq*2*Math.PI/rate);
  return {sampleRate:rate,duration:seconds,getChannelData:()=>samples};
}
for(const rate of [16000,24000,44100,48000]){
  const c={currentTime:0},anna={alive:true},other={},h={started:1,end:2.25,performer:anna};
  const buf=signal(rate,1.25,[[.14,.32,300,.36],[.5,.67,1880,.25],[.78,.93,430,.48]]);
  const graph=analyseSpeech(buf);
  assert.equal(graph,analyseSpeech(buf));
  assert.ok(graph.samples.every(x=>Number.isFinite(x)&&x>=0&&x<=1.0001));
  assert.equal(Math.max(...analyseSpeech(signal(rate,.103)).samples),0);
  startSpeechFace(anna,h,buf,c);
  assert.equal(speechPose(anna),null);
  c.currentTime=1.215;
  const first={...speechPose(anna)};
  assert.ok(first.open>.5&&first.round>.4);
  assert.equal(speechPose(other),null);
  assert.deepEqual(speechPose(anna),first);
  c.currentTime=1.4;assert.equal(speechPose(anna).open,0);
  c.currentTime=1.56;assert.ok(speechPose(anna).wide>first.wide);
  c.currentTime=1.865;assert.ok(speechPose(anna).open>.7);
  const next={...h};startSpeechFace(anna,next,buf,c);endSpeechFace(h);
  assert.ok(speechPose(anna).open>.7,'old onended must not clear new performance');
  anna.alive=false;assert.equal(speechPose(anna),null);
  anna.alive=true;c.currentTime=2.26;assert.equal(speechPose(anna),null);
  c.currentTime=1.215;endSpeechFace(next);assert.equal(speechPose(anna),null);
  console.log('PASS',rate,'Hz: dry voice, articulation, pauses, source ownership and interruptions');
}