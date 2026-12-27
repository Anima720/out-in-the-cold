import { watchInstruments } from './watch-instruments.js';
import { FINAL_WAVE } from './survival-rules.js';

// Long Watch. Each digit of a hook starts a note in the tune's scale, starting
// at 0. A dot holds it for another sixteenth, a dash leaves a rest. Bass lines
// use the same notation relative to the current chord. Two bars of drums cycle
// underneath the phrases, with fills and breaks written by the arranger below.
const minor=[0,2,3,5,7,8,10], dorian=[0,2,3,5,7,9,10], major=[0,2,4,5,7,9,11];
function tune(id,bpm,key,scale,changes,kicks,bass,hooks){
  return {id:'WATCH_'+id,bpm,key,scale,changes,kicks,bass:bass.replace(/ /g,''),
    hooks:hooks.map(line=>line.replace(/ /g,''))};
}
const ready=[
  tune('PULSE',116,33,dorian,[0,3,5,4,0,3,6,4],[[0,10],[0,7,10]],'0... --0- 4..- -7.-',[
    '4... --2. --4. -67.', '5... .... 3..- --1-', '2..- 0..- --2. 4..-', '1... .... ---- 2-3-',
    '4..- 7... .6.. 4..-', '5... ..3. 1... ----', '6..- 4..- 3..- 1..-', '4... .... --1. 2..-',
  ]),
  tune('COAST',124,31,major,[3,4,5,2,3,4,0,0],[[0,6,12],[0,8,14]],'0..- --4. 7.-4 --0-',[
    '--0. 2..- 3..- 5..-', '4... .1.. ---- --4.', '5..- --7. ..5. --2.', '4... .... ---- --2.',
    '3... --5. --7. 5..-', '6..- 4..- --1. 2..-', '0... .... --2. 1..-', '0... .... ---- ----',
  ]),
];
const battles=[
  // Relay. A straight four-on-the-floor motor and octave bass.
  tune('RELAY',144,30,minor,[0,5,2,6,0,3,5,6],[[0,4,8,12],[0,4,8,12,15]],'0-7- 0-7- 0-4- 7-4-',[
    '4..- 4-67 ..9. 87..', '5... .-2. 5..- 7..-', '6..- 4..- -24. --6.', '8... .76. ..-- 3-6-',
    '7... --4. 2-4- 7..-', '8..- 5..- --3. -15.', '7..- 5..- 2..- -57.', '6... ..3. 1... 3-6-',
  ]),
  // Squall. Two-step breaks, wide held bass and a high answering figure.
  tune('SQUALL',172,31,dorian,[0,6,3,3,0,6,5,3],[[0,10],[0,7,10,15]],'0... ..0- --7. .-4-',[
    '7... ..4. --6. 7..-', '8... .... --6. 4..-', '5..- -3.. 1..- --3.', '5... ..8. 9..8 5..-',
    '7..- 4..- --2. 4..-', '6... ..3. --6. 8..-', '9... ..7. 5..- --2.', '3... .... --1. 3-5-',
  ]),
  // Breaker. Low, syncopated power fifths, and a high half-time refrain.
  tune('BREAKER',154,28,minor,[0,0,5,6,0,2,3,5],[[0,3,6,10,11],[0,2,7,9,14]],'0-00 --0- 4-00 --7-',[
    '0..- --0- -24. .-2-', '0... ---4 7..- -64.', '5..- --5- -27. .-5-', '6... ..3. 1... --3.',
    '4... 7..- --9. .87.', '6..- --4. 2..- -46.', '5... ..3. 1..- 3..-', '2... .... --5. 4-2-',
  ]),
  // Flight. Clipped upbeats and a rising major-key line.
  tune('FLIGHT',136,32,major,[3,4,0,5,3,4,5,0],[[0,4,8,12],[0,4,8,11,12]],'--0. --40 --7. --4-',[
    '--3. .-5. --7. 9..-', '--8. .-6. --4. 1..-', '--2. .-4. --7. 4..-', '5... .-2. 0..- --2.',
    '3..- 5..- 7..- --5.', '6..- 8..- --6. 4..-', '9... .... --7. 5..-', '4... .2.. 0... --2.',
  ]),
];
const titan=tune('TITAN',160,29,minor,[0,0,6,3,5,5,3,4],[[0,1,6,8,11,14],[0,3,6,10,13,14]],'00-- --70 0--0 --44',[
  '4..- --4- -7.. -64-', '2... ..0- -2.. 4..-', '3..- --3- -6.. -53-', '1... ..3. 5... ----',
  '7..- 7..- --5. 2..-', '0..- 2..- --5. 7..-', '8... ..5. 3..- 1..-', '4... .... 1..- 4-6-',
]);
// The last assault resolves into its relative major. The signal that opens the
// assault returns in the third and fourth bars of the victory lap.
const zenith=tune('ZENITH',178,36,minor,[0,5,6,2,3,5,0,6],[[0,3,6,10,14],[0,2,6,8,10,15]],'0-04 --70 -04- 0-47',[
  '0..2 4..- 7... --4.', '5... .27. .-5. 2..-', '3..- 6..- -8.. --6.', '9... ..6. -4.. 2..-',
  '3..5 8..- 5... --3.', '2..5 7..- --9. .-7.', '4..- 7..- 9..- --7.', '8... .-6. 3..- 1-3-',
]);
const daybreak=tune('DAYBREAK',128,39,major,[3,4,5,3,0,4,3,4,0],[[0,6,8,12],[0,4,8,14]],'0... --4. 7..- 4..-',[
  '7... ..5. --3. 5..-', '6..- 4..- 1... --4.', '5..7 9..- 5... --2.', '3... ..0. .-5. 7..-',
  '4..- 2..- --4. 7..-', '8... ..6. 4... --1.', '3..- 5..- 7..- 5..-', '6... ..4. 1..- 46..',
  '7... .... .... ....',
]);

export function watchTrack(phase,wave){
  if(phase==='victory')return daybreak;
  if(phase==='prep')return ready[(wave-1)%2];
  if(wave===FINAL_WAVE)return zenith;
  if(wave%5===0)return titan;
  return battles[(wave-1)%4];
}

function phrase(pattern,play){
  for(let i=0;i<pattern.length;i++){
    if(pattern[i]==='-')continue;
    const start=i, degree=Number(pattern[i]);
    while(pattern[i+1]==='.')i++;
    play(start,degree,i-start+1);
  }
}

const kits=new WeakMap();
export function startWatchCue(ctx,destination,song,wave){
  if(!kits.has(ctx))kits.set(ctx,watchInstruments(ctx));
  const kit=kits.get(ctx), step=15/song.bpm, barTime=16*step;
  const sources=new Set(), once=song===daybreak;
  const gain=(to,level=1)=>{
    const g=ctx.createGain();
    g.gain.value=level; g.connect(to);
    return g;
  };
  const g=gain(destination,0), bed=gain(g), melody=gain(g), air=gain(g);
  // Keep the stereo returns entirely on the music fader. A dotted eighth
  // answers on the right, then a darker answer on the left.
  const echo=ctx.createBiquadFilter();
  echo.type='lowpass'; echo.frequency.value=3400; melody.connect(echo);
  for(const [input,time,pan,vol] of [[air,.027,.74,.23],[air,.061,-.83,.14],
    [echo,.021,-.92,.37],[echo,step*3,.86,.32],[echo,step*6,-.84,.16]]){
    const tap=ctx.createDelay(1); tap.delayTime.value=time; input.connect(tap);
    const target=gain(g,vol);
    if(ctx.createStereoPanner){
      const p=ctx.createStereoPanner();p.pan.value=pan;
      tap.connect(p);p.connect(target);
    }else tap.connect(target);
  }

  function scheduleBar(bar,start,now){
    watchBar(song,wave,bar,(name,i,key,length,vol)=>{
      const t=start+i*step;
      if(t<now)return; // Do not pile up notes after a stalled frame.
      const {buffer,key:base}=kit[name];
      const src=ctx.createBufferSource();
      src.buffer=buffer;
      src.playbackRate.value=name==='lift'?1/barTime:2**((key-base)/12);
      const rhythm=name==='pad'||name==='chug'||name==='bass';
      const bus=length?(rhythm?bed:melody):(name==='kick'?g:air);
      const amp=gain(bus,vol);
      if(length){
        const end=t+length*step;
        const release=name==='pad' ? .14 : rhythm ? .021 : .061;
        amp.gain.setValueAtTime(vol,end-Math.min(step*.26,release/2));
        amp.gain.linearRampToValueAtTime(0,end+release);
      }
      if(name==='kick'){
        bed.gain.setTargetAtTime(.42,t,.004);
        bed.gain.setTargetAtTime(1,t+.032,.045);
      }
      src.connect(amp);sources.add(src);
      src.onended=()=>{sources.delete(src);amp.disconnect();};
      src.start(t);
      if(length)src.stop(t+length*step+.15);
    });
  }
  const start=ctx.currentTime+.036;
  const level=ready.includes(song) ? .55 : song===zenith||song===titan ? .66 : .72;
  g.gain.setTargetAtTime(level,start-.027,.020);
  // The shared AudioContext stops during pause, the shop and tab changes.
  // Schedule complete bars against that clock, independently of simulation FPS.
  let bar=0;
  const schedule=()=>{
    if(bar&&(ctx.state!=='running'||globalThis.document?.hidden))return;
    const now=ctx.currentTime;
    bar=Math.max(bar,Math.floor((now-start)/barTime));
    while(start+bar*barTime<now+.85){
      if(once&&bar>=song.changes.length){clearInterval(timer);return;}
      scheduleBar(bar,start+bar*barTime,now);
      bar++;
    }
  };
  const timer=setInterval(schedule,120);
  schedule();
  return {
    id:song.id,wave,g,
    unschedule(){clearInterval(timer);},
    stop(){
      clearInterval(timer);
      for(const s of sources)s.stop();
      g.disconnect();
    }
  };
}

// Four eight-bar sections: hook, response, half-time break and full reprise.
// Each new group of five waves starts on a different phrase or orchestration.
export function watchBar(song,wave,bar,emit){
  const prep=ready.includes(song), win=song===daybreak;
  const heavy=song===titan||song===battles[2], finale=song===zenith;
  const set=Math.floor((wave-1)/5), section=(bar>>3)%4, pos=bar%8;
  const breakbeat=!prep&&!win&&section===2;
  const big=!prep&&!win&&(finale||section===3||set>=3)&&!breakbeat;
  const swap=(section===1)!==(!finale&&set%2===1);
  const index=win?bar:(pos+(swap?4:0))%8;
  const {key,scale,changes,kicks,bass,hooks}=song;
  const pitch=d=>key+scale[d%7]+Math.floor(d/7)*12;
  const chord=changes[index], root=pitch(chord);
  const sub=root>40?root-12:root;
  const hit=(name,step,level,semi=0)=>emit(name,step,semi,0,level);
  if(win&&bar===8){
    // One held major add9 and a last glint from the keys, then let it decay.
    hit('kick',0,.52); hit('crash',0,.31);
    emit('bass',0,sub,9,.25);
    for(const i of [0,2,4,8]){
      emit('pad',0,pitch(i)+12,16,.12);
      emit('keys',i/3,pitch(i)+24,12,.21);
    }
    return;
  }

  const fill=pos===7;
  const half=breakbeat||prep||(heavy&&pos<4);
  const beats=breakbeat?[0,10]:kicks[bar%2];
  for(const i of beats)if(!fill||i<12)hit('kick',i,i===0 ? .56 : .48);
  for(const i of (half?[8]:[4,12]))hit('snare',i,prep ? .21 : .34,heavy?-2:0);
  for(let i=0;i<16;i+=2){
    if(fill&&i>=12)break;
    const accent=i%4===2;
    const open=accent&&!prep&&!breakbeat&&(big||i===6||i===14);
    hit(open?'open':'hat',i,accent ? .16 : .094,accent?0:-1);
    if((big||song===battles[1])&&i%4===0)hit('hat',i+1,.071,2);
  }
  if(!prep){
    if(!pos)hit('crash',0,.26);
    if(pos===3||pos===7)hit('snare',7,.14,1);
    if(fill){
      hit('lift',0,.20);
      for(const i of [12,13,14,15])hit(breakbeat?'snare':'tom',i,.22+.04*(i-12),3-3*(i-12));
    }
  }
  phrase(breakbeat?'0.......--4...--':bass,(i,d,len)=>{
    const note=sub+pitch(chord+d)-root;
    emit('bass',i,note,len,prep ? .21 : .29);
    if((heavy||finale)&&!breakbeat)emit('chug',i,note+12,len,.23);
  });
  // Fold the chords into a steady mid register. Leave the center to the
  // bass, the lead line and radio speech.
  for(const d of [0,2,4]){
    const note=pitch(chord+d);
    emit('pad',0,note+(note<35?24:12),16,breakbeat ? .125 : .103);
  }
  const keys=prep||breakbeat&&pos<4;
  const voice=keys?'keys':heavy||song===battles[3]?'wire':win||song===battles[1]?'horn':'lead';
  phrase(hooks[index],(i,d,len)=>{
    const note=pitch(d)+24;
    emit(voice,i,note,len,keys ? .245 : .217);
    if((big||win)&&len>=3)emit('lead',i,note-12,len,.083);
  });
  if(!heavy||section>0||set>=2){
    const pattern=section%2?[0,4,7,2,4,0,7,4]:[7,2,4,7,0,4,2,4];
    for(let i=0;i<8;i++){
      if((prep||section===0&&!big)&&i%2===0)continue;
      const d=chord+pattern[i];
      emit('pluck',i*2+(section===1 ? .98 : 0),pitch(d)+24,2,prep ? .095 : .127);
    }
  }
}
