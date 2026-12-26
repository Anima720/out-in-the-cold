// Keep the dialogue, battle variants and MP3s in sync. The two chapters
// share one physical transmission and therefore one file for the train jump.
import { strict as assert } from 'node:assert';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { LINES } from '../src/speech-script.js';
import { NORTH_LINES } from '../src/north-script.js';
import { FIELD_LINES } from '../src/field-lines.js';

const root=new URL('../assets/speech/',import.meta.url);
const get=file=>readFileSync(new URL(file,root));
function script(){
  const all=new Map();
  function add(id,words){
    assert.match(id,/^[a-zA-Z0-9_]+$/);
    assert(!all.has(id),'Duplicate line '+id);
    assert(words.trim(),'Missing speech '+id);
    all.set(id,words);
  }
  for(const [id,row] of Object.entries(LINES))add(id,row[1]);
  for(const [id,row] of Object.entries(NORTH_LINES)){
    assert.match(row[2],/\p{Script=Han}/u,id);
    assert.equal(typeof row[3],'boolean',id);
    if(id==='N_L11')assert.equal(row[1],LINES.SAND_06[1]);
    else add(id,row[1]);
  }
  for(const [cue,takes] of Object.entries(FIELD_LINES)){
    assert.equal(takes.length,3,cue);
    takes.forEach((words,j)=>{
      assert.match(words,/\p{Script=Cyrillic}/u,cue);
      add(cue+'_'+'abc'[j],words);
    });
  }
  return all;
}
export function readVoicePack(){
  const bank=script(), files=JSON.parse(get('manifest.json')).clips;
  const expected=[...bank.keys()].sort();
  assert.deepEqual(Object.keys(files).sort(),expected,'Incomplete or stale dialogue manifest');
  assert.deepEqual(readdirSync(root).filter(f=>f.endsWith('.mp3')).map(f=>f.slice(0,-4)).sort(),expected,
    'Incomplete or obsolete recordings');
  const vo={},durations={};
  for(const [id,clip] of Object.entries(files)){
    const words=bank.get(id);
    assert.equal(clip.text,createHash('sha256').update(words).digest('hex').slice(0,16),'Outdated take '+id);
    assert.equal(clip.lang,/\p{Script=Cyrillic}/u.test(words)?'ru':'en','Language mismatch '+id);
    const audio=get(id+'.mp3');
    // Masters are mono 24 kHz 64 kb/s MPEG-2 Layer III without tag padding.
    const frames=audio.length/192;
    assert(Number.isInteger(frames)&&frames>0&&Number.isFinite(clip.seconds),id);
    assert(Math.abs(clip.seconds-frames*.024)<.001,'Incorrect duration '+id);
    for(let i=0;i<audio.length;i+=192)
      assert(audio[i]===255 && (audio[i+1]&254)===242 && (audio[i+2]&252)===132 &&
        (audio[i+3]&192)===192,'Damaged frame '+id+' at '+i);
    vo[id]=audio.toString('base64');durations[id]=clip.seconds;
  }
  return {vo,durations};
}
