import { A, parkScore } from './audio.js';

// All cue boundaries live on the camera clock. Web Audio only interpolates
// controls between frames and shapes the short transients within each cue.
const tau=2*Math.PI;
function rise(t,a,b){
  const u=Math.max(0,Math.min(1,(t-a)/(b-a)));
  return u*u*(3-2*u);
}
const arch=(t,a,b,c,d)=>rise(t,a,b)*(1-rise(t,c,d));

// A few hundred irregular grains per collapse. Each impact has a noisy leading
// edge and two short, inharmonic resonances; progressively smaller chips arrive
// later and from either wall. The arc flash uses the same process in bursts.
function fragments(ctx,electric){
  const rate=24000,len=electric?.48:1.27;
  const buf=ctx.createBuffer(2,Math.ceil(rate*len),rate);
  const l=buf.getChannelData(0),r=buf.getChannelData(1);
  let seed=72613;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  for(let n=0;n<(electric?55:165);n++){
    const t=electric?[0,.068,.172,.31][n%4]+random()**3*.047:random()**1.6*1.13;
    const pitch=electric?1650+random()*3200:190+random()**2*2400+t*470;
    const omega=tau*pitch/rate,damp=Math.exp(-1/(rate*(electric?.0015:.007+random()*.009)));
    const pan=random(),start=Math.floor(t*rate);
    // Recurrences keep the two oscillators out of the trigonometric hot path.
    const f=2*Math.cos(omega),g=2*Math.cos(omega*1.71);
    let a=(.065+random()*.23)*(1-t/len),x=0,y=-Math.sin(omega),u=0,v=-Math.sin(omega*1.71);
    for(let i=start;i<l.length&&a>.0006;i++,a*=damp){
      const sample=a*(x+.5*u+(random()-.5)*(electric?4:1.5));
      l[i]+=sample*(1-pan);r[i]+=sample*pan;
      const next=f*x-y,other=g*u-v;y=x;x=next;v=u;u=other;
    }
  }
  return buf;
}

function debris(ctx){
  return {arc:fragments(ctx,true),stone:fragments(ctx,false)};
}

function stage(ctx,{arc,stone}){
  // Shared score/effect sliders and limiter, but private reflection paths so
  // skipping the reel cannot leave a reverb tail in the first line of dialogue.
  const nodes=[],voices=new Set(),moving=[];
  function gain(to,value=1){
    const g=ctx.createGain();g.gain.value=value;g.connect(to);nodes.push(g);return g;
  }
  const fx=gain(A.sfx),score=gain(A.music),yard=gain(fx),pit=gain(fx),strings=gain(score);
  const surface=gain(yard),ridge=gain(yard);
  function reflections(from,to,seconds,level,cut,pan){
    const delay=ctx.createDelay(.4),lp=ctx.createBiquadFilter();
    delay.delayTime.value=seconds;lp.frequency.value=cut;lp.Q.value=-3;
    from.connect(delay);delay.connect(lp);nodes.push(delay,lp);
    let out=lp;
    if(ctx.createStereoPanner){
      out=ctx.createStereoPanner();out.pan.value=pan;lp.connect(out);nodes.push(out);
    }
    out.connect(gain(to,level));
  }
  reflections(yard,fx,.17,.16,1150,.65);
  reflections(pit,fx,.036,.31,2600,-.72);
  reflections(pit,fx,.081,.21,1720,.65);
  reflections(pit,fx,.194,.15,960,-.2);
  reflections(strings,score,.109,.26,1780,-.84);
  reflections(strings,score,.192,.21,1330,.82);
  reflections(strings,score,.339,.14,970,-.26);

  let closed=false;
  function clean(){
    ctx.removeEventListener('statechange',silenceSuspended);
    for(const n of nodes)n.disconnect();
    nodes.length=0;
  }
  // Go Home can suspend audio before the stop ramp completes. In that case
  // disconnect the tails now rather than waking them on the next checkpoint.
  function silenceSuspended(){
    if(closed&&ctx.state!=='running')clean();
  }
  function play(source,bus,level,pan,cut,rate=1,loop=false,take=0){
    const oscillator=typeof source==='number';
    // The procedural stand-in has about 4 dB more sustained low end.
    if(source==='explosion'&&!Array.isArray(A.b.explosion))level*=.63;
    if(typeof source==='string')source=A.b[source];
    if(Array.isArray(source))source=source[take%source.length];
    if(!source)return null;
    const src=oscillator?ctx.createOscillator():ctx.createBufferSource();
    if(oscillator)src.frequency.value=source;
    else{
      src.buffer=source;src.playbackRate.value=rate;src.loop=loop;
      if(loop&&source._loop)[src.loopStart,src.loopEnd]=source._loop;
    }
    const lp=ctx.createBiquadFilter(),g=ctx.createGain(),p=ctx.createStereoPanner?.();
    lp.frequency.value=cut;lp.Q.value=-2;g.gain.value=level;
    src.connect(lp);
    if(p){p.pan.value=pan;lp.connect(p);p.connect(g);}
    else lp.connect(g);
    g.connect(bus);
    const voice={src,g:g.gain,pan:p?.pan,cut:lp.frequency,rate:src.playbackRate};
    voices.add(voice);
    src.onended=()=>{
      src.disconnect();lp.disconnect();p?.disconnect();g.disconnect();voices.delete(voice);
      if(closed&&!voices.size)clean();
    };
    src.start();
    return voice;
  }
  const glide=(param,x,tc=.035)=>param?.setTargetAtTime(x,ctx.currentTime,tc);
  function layer(a,b,make,change){
    moving.push({a,b,make,change});
  }
  const bed=(a,b,name,bus,rate,pan,cut,change)=>layer(a,b,
    ()=>play(name,bus,0,pan,cut,rate,true),change);

  // A muted string section over open fifths. Pitch drift and bow changes are
  // independent per desk, with a softer upper register on the descending line.
  const waves=[1,-1].map(side=>{
    const real=new Float32Array(19),imag=new Float32Array(19);
    for(let h=1;h<real.length;h++){
      const amp=(1+.27*Math.cos(h*1.6+side))/h**1.14;
      real[h]=amp*Math.cos(h*h*side);imag[h]=amp*Math.sin(h*h*side);
    }
    return ctx.createPeriodicWave(real,imag);
  });
  function bow(a,b,hz,volume,width=.45){
    for(let j=0;j<2;j++){
      const side=j*2-1,phase=hz*.23+j*3.4;
      layer(a,b,()=>{
        const v=play(hz,strings,0,side*width,780);
        v.src.setPeriodicWave(waves[j]);
        return v;
      },(v,t)=>{
        const u=t-a,swell=arch(t,a+j*.11,a+Math.min(.87,(b-a)*.44),b-.86,b);
        glide(v.g,volume*swell*(.91+.09*Math.sin(3*u+phase)),.055);
        glide(v.cut,410+swell*(hz>140?1130:650),.09);
        glide(v.src.detune,side*4-15*Math.exp(-7*u)+
          4*Math.sin(u*2.1+phase)+6*swell*Math.sin(u*28.7+phase),.019);
      });
    }
  }
  bow(.05,5.75,73.416,.097);
  bow(.43,4.75,110,.056,.66);
  bow(.8,3.14,220,.066);
  bow(2.34,4.52,261.626,.056);
  bow(3.75,6.34,196,.043);
  bow(5.21,9.1,58.27,.098);
  bow(5.52,8.81,174.614,.067);
  bow(6.48,9.65,146.832,.058,.71);
  bow(7.74,10.3,110,.066);
  bow(8.34,11.82,55,.089);
  bow(9.13,11.73,164.814,.036);

  bed(0,10.65,'wind',yard,.92,0,2600,(v,t)=>{
    const gust=.19+.038*Math.sin(t*2.8)+.09*rise(t,8.85,10.42);
    glide(v.g,gust*arch(t,0,.38,10.36,10.6));
    glide(v.pan,.24*Math.sin(t*1.68));glide(v.cut,2150+850*Math.cos(t*2)+1700*rise(t,9,10.42));
  });
  // A passing source has maximum angular velocity at closest approach.
  bed(.32,6.84,'heli',yard,1.1,0,720,(v,t)=>{
    const x=(t-4.86)/.43,d=Math.hypot(1,x),near=1/d;
    glide(v.pan,-.9*near);
    glide(v.rate,1-.135*x/d,.024);
    glide(v.cut,780+8600*near**2);
    glide(v.g,arch(t,.32,2.24,5.33,6.79)*(.046+.68*near**1.23));
  });
  bed(3.7,6.3,'wind',yard,1.53,-.8,1500,(v,t)=>{
    glide(v.g,.38*arch(t,3.7,4.96,5.11,6.26));glide(v.pan,-.78+rise(t,4.9,6.23));
  });
  // The fire broadens across the yard as the second fuel pocket ignites.
  // The pre-decode blaze fallback is a louder wind bed.
  bed(5.26,6.86,'blaze',surface,1.18,-.58,5100,(v,t)=>{
    const second=rise(t,5.77,6.11);
    glide(v.g,(v.src.buffer._loop ? .94 : .17)*arch(t,5.26,5.56,6.42,6.81)*(1+.23*second));
    glide(v.pan,-.58+.64*second);glide(v.cut,4800-2550*rise(t,6.21,6.64));
  });
  bed(6.48,10.65,'hoist',yard,.76,.37,3700,(v,t)=>{
    glide(v.g,.33*arch(t,6.48,6.72,9.85,10.59));glide(v.rate,.75-.31*rise(t,7.71,9.05));
  });
  bed(7.53,9.4,'screech',yard,.48,.22,2300,(v,t)=>{
    glide(v.g,.26*arch(t,7.53,7.99,8.65,9.39));
    glide(v.rate,.41+.18*rise(t,7.5,8.21)-.27*rise(t,8.26,9.2)+.008*Math.sin(t*44));
  });
  bed(7.88,13.8,'wind',pit,.48,0,135,(v,t)=>{
    glide(v.g,(.52+.48*rise(t,11.68,12.47))*arch(t,7.88,8.83,13.39,13.74));
    glide(v.cut,112+58*Math.sin(6*t)+135*rise(t,12.4,12.7));
  });
  // Transformer hum dips out twice before the lamp finally shorts.
  for(const [f,amp] of [[100,.024],[199.6,.009],[300,.005]]){
    layer(10.48,12.23,()=>play(f,pit,0,.51,620),(v,t)=>{
      const current=1-arch(t,11.66,11.7,11.79,11.84)-arch(t,11.89,11.94,12.02,12.07);
      glide(v.g,amp*current*arch(t,10.48,10.59,11.78,12.22),.012);
    });
  }
  layer(13.66,15.49,()=>play(2460,fx,0,0,5400),(v,t)=>{
    glide(v.g,.009*arch(t,13.66,13.9,13.94,15.43));
    glide(v.src.frequency,2460-35*rise(t,13.68,15.4));
  });

  const cues=[
    // Pressure front, flying chips, a short ground return and a wider tail.
    // Resolve the bank at impact so the recorded takes can finish decoding.
    [5.18,'explosion',surface,.74,-.64,7900,.91],
    [5.21,'thud',surface,.42,-.29,580,.78],
    [5.26,stone,surface,.58,-.38,7200,1.23],
    [5.39,'grating',surface,.13,-.77,5200,.91],
    [5.54,'thud',surface,.26,.11,350,.63],
    [5.72,'explosion',surface,.65,.43,6450,1.08,false,2],
    [5.81,stone,surface,.49,.61,5700,.91],
    [5.89,'crash',surface,.18,.35,1600,.79,false,1],
    [6.09,arc,surface,.095,-.44,4700,.78],
    [6.26,'thud',surface,.19,-.09,270,.57],
    [6.64,'roller',yard,.23,.36,4500,.92],
    // A more distant string of reports below the headframe.
    [6.9,'explosion',ridge,.23,-.47,1380,1.14,false,1],
    [7.16,'explosion',ridge,.19,.26,940,1.01],
    [7.44,'explosion',ridge,.15,.58,790,1.27,false,2],
    [7.7,'taut',yard,.46,-.22,6200,.76],
    [7.88,'brake',yard,.23,.63,3700,.69],
    [8.8,'tear',yard,.52,.13,5400,.83],
    [8.84,'thud',yard,.62,0,780,.75],
    [9.14,'grating',yard,.32,-.46,3800,.64],
    [9.52,'gatebolt',yard,.26,.57,2700,.75],
    [10.21,'thud',pit,.26,0,370,.61],
    [11.7,'breaker',pit,.28,.41,5800,1.16],
    [11.7,arc,pit,.35,.44,9800,1],
    [12.5,'crash_big',pit,.78,-.18,6200,.92],
    [12.51,'thud',pit,.79,0,550,.74],
    [12.59,stone,pit,.64,.12,6100,1],
    [12.76,'crash',pit,.44,.44,3700,.71],
    [13.13,'thud',pit,.56,-.32,850,.65]
  ];
  let next=0;
  function update(t){
    while(next<cues.length&&cues[next][0]<=t){
      const [at,...args]=cues[next++];
      if(t-at<.35)play(...args);
    }
    for(let i=moving.length-1;i>=0;i--){
      const m=moving[i];
      if(t<m.a)continue;
      if(t>=m.b){
        if(m.v){
          glide(m.v.g,0,.016);
          m.v.src.stop(ctx.currentTime+.11);
        }
        moving.splice(i,1);
      }else{
        m.v??=m.make();
        if(m.v)m.change(m.v,t);
      }
    }
    // Cut away from the surface blasts, then leave the cable creak exposed.
    glide(surface.gain,1-rise(t,6.28,6.78),.035);
    glide(ridge.gain,1-rise(t,7.49,7.64),.018);
    // Collapse drops to subjective silence. The ringing bypasses this cut.
    glide(yard.gain,1-rise(t,10.37,10.56),.021);
    glide(pit.gain,1-rise(t,13.47,13.74),.022);
  }
  function stop(){
    closed=true;
    moving.length=cues.length=0;
    const now=ctx.currentTime,fade=ctx.state==='running'?.085:0;
    for(const bus of [fx,score]){
      bus.gain.setValueAtTime(1,now);
      bus.gain.linearRampToValueAtTime(0,now+fade);
    }
    for(const v of voices)v.src.stop(now+fade);
    if(!fade||!voices.size)clean();
    else ctx.addEventListener('statechange',silenceSuspended);
  }
  return {update,stop};
}

export function openingSound(){
  let reel,last=-1,done=false;
  // Build short grains during scene preparation. This does not start any nodes.
  let grains=A.on&&A.ctx&&A.ctx.state!=='closed'?debris(A.ctx):null;
  function stop(){
    if(done)return;
    done=true;reel?.stop();reel=null;grains=null;
  }
  function update(t){
    if(done||t<=last||!Number.isFinite(t))return;
    if(t>=15.6)return stop();
    last=t;
    if(!A.on||!A.ctx||A.ctx.state==='closed')return;
    if(!reel){
      parkScore();
      reel=stage(A.ctx,grains||debris(A.ctx));grains=null;
    }
    reel.update(t);
  }
  return {update,stop};
}
