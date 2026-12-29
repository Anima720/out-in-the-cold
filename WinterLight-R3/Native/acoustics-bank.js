// Additional dry components only. One small cached mono take per articulation,
// two independent stereo beds. No files, game RNG, playback clocks or workers.
const bank=new Map(), rate=24000, tau=2*Math.PI;
function random(key) {
  let s=22573;
  for(let i=0;i<key.length;i++)s=Math.imul(s^key.charCodeAt(i),16777619);
  return ()=>{s=Math.imul(s,1664525)+1013904223|0;return (s>>>0)/2147483648-1;};
}
function sample(seconds,channels=1){
  return new AudioBuffer({numberOfChannels:channels,length:Math.round(seconds*rate),sampleRate:rate});
}
// A damped impact and an independently tuned second mode. The integral of
// an exponential pitch glide keeps the phase continuous at the attack.
function knock(x,at,hz,fall,decay,level){
  const start=Math.round(at*rate),n=Math.min(x.length-start,Math.ceil(rate*decay*6.8));
  const a=Math.exp(-1/(rate*decay)),b=Math.exp(-1/(rate*.011));
  let w=tau*fall/rate,p=0,env=level;
  for(let i=0;i<n;i++){
    p+=tau*hz/rate+w;w*=b;
    x[i+start]+=env*Math.min(1,i/22)*(Math.sin(p)+.19*Math.sin(p*1.83));
    env*=a;
  }
}
// Smooth, band-limited friction. A random gate adds grain to shear and
// granular contacts, while the underlying bed keeps them from sounding tonal.
function rub(x,rng,at,seconds,lo,hi,level,grain=0){
  const start=Math.round(at*rate),n=Math.min(x.length-start,Math.round(seconds*rate));
  const a=1-Math.exp(-tau*lo/rate),b=1-Math.exp(-tau*hi/rate);
  let l=0,h=0,g=0;
  for(let i=0;i<n;i++){
    const r=rng();
    h+=b*(r-h);l+=a*(h-l);
    if(grain&&rng()>1-2*grain/rate)g=1.2+.8*rng();
    g*=.986;
    const u=i/n;
    x[start+i]+=level*(h-l)*(grain?.23+g:1)*16*u*u*(1-u)*(1-u);
  }
}
// [low resonance, pressure drop, release, body, receiver contact, metal]
// The recordings carry the actual reports and the original mechanics remain
// sample-synchronous. This dry layer ends before the distant returns arrive.
const shots={
  ak:    [77,97,.032,.249,.045,372],
  ak12:  [85,82,.026,.221,.039,462],
  m4:    [91,71,.024,.221,.033,530],
  pistol:[124,96,.016,.157,.025,716],
  smg:   [113,75,.018,.159,.028,596],
  svd:   [68,93,.043,.32,.052,311],
  pkm:   [72,80,.037,.291,.047,284],
  saiga: [60,74,.047,.321,.059,325],
  ubsg:  [66,70,.04,.275,0,0],
  gl:    [57,62,.051,.26,0,0],
  dshk:  [56,66,.042,.226,.057,267]
};
function report(x,rng,key){
  const [hz,fall,decay,body,at,steel]=shots[key];
  knock(x,.004,hz,fall,decay,body);
  rub(x,rng,.001,.015,1200,7900,body*.64);
  rub(x,rng,.007,decay*2.85,220,1430,body*.83);
  if(at){
    knock(x,at,steel,48,.0085,.062);
    rub(x,rng,at-.002,.023,1160,6090,.103,1470);
    if(key==='pkm'||key==='dshk')rub(x,rng,at+.009,.057,2170,7500,.092,264);
  }
}
const steps={
  snow:[83,41,.026,.27],gravel:[99,42,.021,.238],concrete:[126,59,.017,.23],
  wood:[154,46,.022,.219],metal:[104,71,.03,.211]
};
function sole(x,rng,key){
  const [hz,fall,len,amp]=steps[key];
  knock(x,.007,hz,fall,len,amp);
  if(key==='snow'){
    rub(x,rng,.015,.086,1100,6250,.55,304);
    rub(x,rng,.067,.114,1760,7100,.39,248);
  }else if(key==='gravel'){
    rub(x,rng,.017,.102,980,4200,.42,190);
    rub(x,rng,.069,.072,710,5100,.38,214);
  }else if(key==='metal'){
    knock(x,.018,378,31,.048,.112);
    knock(x,.058,787,27,.021,.062);
  }else if(key==='wood'){
    knock(x,.016,236,46,.033,.113);
    rub(x,rng,.037,.097,281,2200,.35,496);
  }else rub(x,rng,.041,.06,930,6500,.24,362);
  // The coat follows the transfer of weight. The foot panner and low-pass
  // are shared, including the softer crouched step and the landing event.
  rub(x,rng,.066,.161,520,4700,.141,970);
}
const foley={
  // Real contact, including the original lead-in of untrimmed lift takes.
  magout:[.012,237,85,.012,.105],magin:[.006,161,92,.018,.159],
  bolt:[.01,295,137,.014,.128],rack:[.011,256,119,.016,.126],
  gatebolt:[.051,131,123,.033,.188],taut:[.101,70,74,.064,.254],
  roller:[.063,109,56,.037,.273],ratchet:[.051,165,68,.023,.193],
  brake:[.342,63,55,.055,.218]
};
function contact(x,rng,key){
  const [at,hz,fall,decay,level]=foley[key];
  knock(x,at,hz,fall,decay,level);
  if(key==='magin'||key==='magout'){
    rub(x,rng,0,key==='magin'?.065:.112,440,2600,.153,1140);
    knock(x,at+.019,543,77,.007,.043);
  }else if(key==='bolt'||key==='rack'){
    rub(x,rng,.009,.062,426,2130,.135,662);
    knock(x,.039,453,86,.008,.05);
  }else{
    knock(x,at+.026,hz*2.72,13,.035,level*.3);
    rub(x,rng,at,.132,273,1510,level*.49,372);
  }
}
// Overlap a real continuation across the wrap, fading only inside the loop.
// Independent, uneven modulation periods avoid a conspicuous four-beat pulse.
function* bed(key,rng){
  const wind=key==='air',buf=sample(wind?5.37:3.71,2),n=buf.length,lap=rate>>2;
  for(let c=0;c<2;c++){
    const x=buf.getChannelData(c);
    let bottom=0,low=0,mid=0,high=0,grain=0,phase=0;
    for(let i=0;i<n+lap;i++){
      if((i&16383)===16383)yield;
      const t=i/rate,r=rng();
      bottom+=.021*(r-bottom);low+=.105*(r-low);mid+=.41*(r-mid);high+=.81*(r-high);
      const arc=Math.sin(2.75*t+c*.93),breath=Math.sin(5.26*t+2.3*c);
      let y;
      if(wind){
        if(rng()>.989)grain=.55+.45*rng();
        grain*=.986;
        // Soft turbulent low end, fine airborne grains and occasional spray.
        const swell=.79+.217*arc+.124*breath;
        y=swell*(.523*(mid-low)+.53*(low-bottom)+(.055+.32*grain)*(high-mid));
      }else{
        // Rope friction, a slow pulley beat and the closely spaced wire
        // partials. Their pitch follows the actual cage drive, even braking.
        phase+=tau*(172.5+1.7*arc+.49*breath)/rate;
        const beat=.74+.17*Math.sin(20.6*t+c)+.12*arc;
        y=(.228*(mid-low)+.129*(high-mid)+.051*Math.sin(phase)
          +.027*Math.sin(phase*1.986+c)+.016*Math.sin(phase*5.135+c))*beat;
      }
      if(i<n)x[i]=y;
      else {
        const j=i-n,u=j/(lap-1),k=u*u*(3-2*u);
        x[j]=y*(1-k)+x[j]*k;
      }
    }
  }
  return buf;
}
// A cold first play can finish a partially prepared loop without restarting it.
const pending=new Map();
function build(key,incremental){
  if(bank.has(key))return bank.get(key);
  const rng=random(key);
  let out;
  if(key==='air'||key==='rope'){
    if(!pending.has(key))pending.set(key,bed(key,rng));
    const task=pending.get(key);
    let part=task.next();
    if(!part.done&&incremental)return null;
    while(!part.done)part=task.next();
    out=part.value;
    pending.delete(key);
  }else{
    const group=Object.hasOwn(shots,key)?report:Object.hasOwn(steps,key)?sole:Object.hasOwn(foley,key)?contact:null;
    if(!group)return null;
    out=sample(group===report?.201:group===sole?.24:key==='brake'?.7:key==='taut'?.54:.32);
    const x=out.getChannelData(0);
    group(x,rng,key);
    for(let i=0;i<122;i++)x[x.length-i-1]*=i/122;
  }
  bank.set(key,out);return out;
}
export function take(key){return build(key,false);}
export function warmTakes(){
  // AudioBuffer allocation alone never starts playback or an AudioContext.
  if(!window.requestIdleCallback||!window.AudioBuffer)return;
  const queue=['air','rope',...Object.keys(shots),...Object.keys(steps),...Object.keys(foley)];
  function next(deadline){
    const start=performance.now();
    do{
      if(build(queue[0],true))queue.shift();
    }while(queue.length&&deadline.timeRemaining()>3&&performance.now()-start<2.35);
    if(queue.length)requestIdleCallback(next);
  }
  requestIdleCallback(next);
}
