// The Long Watch's pocket sampler. Render one strike per instrument when
// entering the challenge, then transpose it on the audio thread. All sources
// are original, including the drums. No gameplay RNG or external soundfont.
const RATE=24000, TAU=2*Math.PI;
const {sin,exp,tanh,min}=Math;
const hz=n=>440*2**((n-69)/12);

export function watchInstruments(ctx){
  const kit={};
  let seed=431;
  const noise=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2147483648-1);
  function sample(name,key,duration,render){
    const length=Math.ceil(RATE*duration), buffer=ctx.createBuffer(1,length,RATE);
    const data=buffer.getChannelData(0), step=TAU*hz(key)/RATE;
    for(let i=0;i<length;i++){
      data[i]=render(i/RATE,i*step)*min(1,i/18,(length-1-i)/180);
    }
    kit[name]={buffer,key};
  }
  // Bass drum with two separate pitch falls, a short beater, and a soft
  // saturated tail. The pitched body of the snare sits under two wire hits.
  sample('kick',0,.46,t=>{
    const p=TAU*(49*t-2.65*exp(-39*t)-.31*exp(-420*t));
    return tanh(1.97*sin(p)*exp(-13*t)+.74*noise()*exp(-175*t));
  });
  let low=0;
  sample('snare',0,.34,t=>{
    const p=TAU*(188*t-.65*exp(-92*t)), n=noise();
    low+=.59*(n-low);
    const wires=(n*.38+low*.62)*(exp(-16*t)+(t>.014 ? .62*exp(-26*(t-.014)):0));
    return tanh(wires+(.95*sin(p)+.35*sin(1.83*p))*exp(-19*t));
  });
  sample('tom',0,.38,t=>tanh(1.4*sin(TAU*(110*t-.8*exp(-62*t)))+.25*noise()*exp(-61*t))*exp(-11*t));
  let last=0;
  const metal=t=>{
    const n=noise(), edge=n-last;
    last=n;
    return .49*edge+.16*sin(TAU*4630*t+2.4*sin(TAU*957*t));
  };
  sample('hat',0,.12,t=>metal(t)*exp(-51*t));
  sample('open',0,.45,t=>metal(t)*exp(-11*t));
  sample('crash',0,1.85,t=>(metal(t)+.28*noise())*exp(-2.5*t));
  sample('lift',0,1,t=>metal(t)*t*t);

  // A rounded sub beneath a moving pair of midrange partials. The separate
  // distorted fifth is played an octave up, like a palm-muted power chord.
  sample('bass',34,1.75,(t,p)=>{
    const bite=.39+.98*exp(-24*t)+.13*sin(24*t);
    return .52*sin(p)+.48*tanh(1.64*sin(2.006*p+bite*sin(3*p))+.81*sin(3*p));
  });
  let cabinet=0;
  sample('chug',45,.88,(t,p)=>{
    const pick=.39*noise()*exp(-165*t);
    const chord=sin(p)+.71*sin(1.5*p)+.55*sin(2.01*p)+.28*sin(4*p)+pick;
    const driven=tanh(3.2*chord);
    cabinet+=.19*(driven-cabinet);
    return (driven-.76*cabinet)*exp(-2.9*t);
  });
  sample('keys',64,1.7,(t,p)=>
    sin(p+(.24+1.8*exp(-20*t))*sin(2.003*p))*exp(-3.4*t));
  sample('pluck',69,.9,(t,p)=>
    (.72*sin(p+1.1*exp(-25*t)*sin(3*p))+.28*sin(2.008*p))*exp(-6.9*t));
  sample('pad',56,3.2,(t,p)=>
    (.31*sin(p)+.3*sin(.994*p)+.29*sin(1.005*p)+.22*sin(2.006*p)+.11*sin(3*p))*min(1,10*t));
  // A smoothly band-limited saw, with the high partials fading as the
  // denominator opens. Sum detuned ranks into a moving stereo image below.
  const saw=v=>sin(v)/(1.37+.97*Math.cos(v));
  sample('lead',67,1.3,(t,p)=>{
    // A slightly scooped attack and delayed vibrato keep the held notes alive.
    const v=p+.34*exp(-82*t)+.16*sin(31*t)*min(1,t*4);
    return min(1,t*78)*tanh(1.26*saw(v)+.73*saw(v*1.009)+.63*saw(v*.993)-.53*saw(v*2.003));
  });
  sample('horn',67,1.25,(t,p)=>{
    const v=p+.74*exp(-50*t)+.37*sin(30*t)*min(1,t*4);
    return min(1,54*t)*tanh(1.65*sin(v+.52*sin(2*v))+.95*sin(2.007*v)+.43*sin(3.01*v));
  });
  sample('wire',67,1.15,(t,p)=>{
    const v=p-.69*exp(-92*t)+.34*sin(36*t)*min(1,t*5);
    return tanh(1.9*sin(v+.63*sin(2*v))+.77*saw(2.006*v)+.46*sin(3.01*v))*exp(-1.9*t);
  });
  return kit;
}
