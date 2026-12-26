// Analyse the dry track once, before occlusion, panning, radio EQ or ducking.
// Articulation follows the AudioBufferSource clock, including scheduled starts,
// variable frame rates and AudioContext suspension. No microphone input.
const RATE=80;
const cache=new WeakMap(),speakers=new WeakMap();
const sat=x=>Math.min(1,Math.max(0,x));
export function analyseSpeech(buffer){
  if(cache.has(buffer))return cache.get(buffer);
  const input=buffer.getChannelData(0),rate=buffer.sampleRate;
  const hop=rate/RATE,frames=Math.ceil(input.length/hop);
  const bands=new Float32Array(frames*4),envelope=new Float32Array(frames);
  const k=f=>1-Math.exp(-2*Math.PI*f/rate);
  const k1=k(430),k2=k(1120),k3=k(3000);
  let a=0,b=0,c=0;
  for(let i=0;i<frames;i++){
    const start=Math.round(i*hop),end=Math.min(input.length,Math.round((i+1)*hop));
    let bass=0,low=0,mid=0,high=0;
    for(let j=start;j<end;j++){
      const x=input[j];
      a+=(x-a)*k1;b+=(x-b)*k2;c+=(x-c)*k3;
      bass+=a*a;low+=(b-a)*(b-a);mid+=(c-b)*(c-b);high+=(x-c)*(x-c);
    }
    const p=4*i;
    bands[p]=bass;bands[p+1]=low;bands[p+2]=mid;bands[p+3]=high;
    envelope[i]=Math.sqrt((.48*bass+1.6*low+mid+.26*high)/hop);
  }
  const sorted=envelope.slice().sort();
  const ceiling=Math.max(.009,sorted[Math.min(frames-1,Math.floor(.948*frames))]||0);
  const raw=new Float32Array(3*frames),samples=new Float32Array(raw.length);
  for(let i=0;i<frames;i++){
    const p=4*i,t=3*i;
    const bass=bands[p],lo=bands[p+1],mid=bands[p+2],hi=bands[p+3];
    const energy=sat((envelope[i]/ceiling-.028)*1.18);
    // Sibilants favour the corners and a smaller aperture. Lower resonances
    // favour protrusion. Strong, voiced vowels move the lower lip and chin.
    const voiced=sat((bass+lo*1.7)/(bass+lo*1.7+1.95*hi+.00001));
    const colour=(mid+hi*.38)/(lo+mid+hi*.38+.00001);
    const broad=sat((colour-.18)*2.34);
    raw[t]=Math.pow(energy,.63)*(.24+.76*voiced);
    raw[t+1]=Math.sqrt(energy)*voiced*sat((.46-colour)*2.61);
    raw[t+2]=Math.sqrt(energy)*(.37+.63*broad)*(1-.51*raw[t+1]);
  }
  // A small anticipatory movement and slower release avoid chatter between
  // contiguous syllables without bridging actual pauses in the recording.
  const weights=[1,2,3,4,5,4,3,2,1];
  for(let i=0;i<frames;i++)for(let k=0;k<weights.length;k++){
    const j=i+k-3;
    if(j<0||j>=frames)continue;
    for(let t=0;t<3;t++)samples[i*3+t]+=raw[j*3+t]*weights[k]/25;
  }
  const track={samples,frames};
  cache.set(buffer,track);return track;
}
export function startSpeechFace(actor,handle,buffer,ctx){
  if(!actor||typeof actor!=='object'||!buffer?.getChannelData)return;
  const record={ctx,handle,track:analyseSpeech(buffer),pose:{open:0,round:0,wide:0}};
  speakers.set(actor,record);
}
export function endSpeechFace(handle){
  const owner=handle?.performer;
  if(owner&&speakers.get(owner)?.handle===handle)speakers.delete(owner);
}
export function speechPose(actor){
  const active=speakers.get(actor);
  if(!active||actor.alive===false||actor.removed||actor.hidden)return null;
  const {ctx,handle,track,pose}=active,now=ctx.currentTime;
  if(now<handle.started||now>=handle.end)return null;
  const f=(now-handle.started)*RATE,i=Math.floor(f),a=i*3,b=a+3,d=f-i;
  const data=track.samples;
  if(i>=track.frames)return null;
  pose.open=data[a]*(1-d)+(data[b]||0)*d;
  pose.round=data[a+1]*(1-d)+(data[b+1]||0)*d;
  pose.wide=data[a+2]*(1-d)+(data[b+2]||0)*d;
  return pose;
}
