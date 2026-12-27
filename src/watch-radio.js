// Exercise net. A spotting call may expire before the channel is free, and a
// real casualty or a change of air control can interrupt routine chatter.
import { G } from './core.js';
import { HUD } from './hud.js';
import { LINES } from './speech-script.js';
import { playVO, A } from './audio.js';

const labels={WATCH:'守望',ARC:'弧光一号',FALCON:'雪隼'};
const deckCues=[
  [.56,'W_DECK'],[6.74,'W_CHECK'],[11.72,'W_GO'],[19.69,'W_FLY']
];
function channel(){
  const root=document.createElement('div');
  root.className='watch-radio';root.hidden=true;
  root.innerHTML='<strong></strong><i></i><span></span>';
  const who=root.querySelector('strong'),via=root.querySelector('i'),words=root.querySelector('span');
  HUD.root.append(root);
  let current=null;
  function speak(id,t,priority=1,h=null){
    const line=LINES[id];
    if(!line || h?.alive===false || h?.removed)return;
    const radio=!h;
    const duration=playVO(id,radio,h)||A.voTimes?.[id]||2;
    root.hidden=false;root.dataset.source=line[0];
    who.textContent=labels[line[0]];words.textContent=line[2];via.textContent=radio?'无线电':'近旁';
    current={id,t,priority,h,until:t+Math.max(duration+.26,1.34)};
  }
  function clear(){
    if(current&&A.speaking?.id===current.id)A.stopVoice?.();
    root.hidden=true;current=null;
  }
  function update(t){
    if(current&&(t>current.until||current.h?.alive===false||current.h?.removed))clear();
  }
  function dispose(){clear();root.remove();}
  return {speak,clear,update,dispose,get current(){return current;}};
}
export function deckRadio(){
  const net=channel();
  let next=0;
  for(const [,cue] of deckCues)A.preloadVoice?.(cue);
  return {
    update(t){
      net.update(t);
      while(next<deckCues.length&&t>=deckCues[next][0]){
        const [at,id]=deckCues[next++];
        if(t<at+.6)net.speak(id,t);
      }
    },
    dispose:net.dispose
  };
}

// Priority, useful lifetime in seconds, minimum repetition interval.
const calls={
  'hostile-truck':['W_TRUCK',5,3.1,15],
  'hostile-suv':['W_SUV',5,3.6,16],
  'hostile-btr':['W_BTR',7,4.4,13],
  'hostile-hind':['W_HIND',7,4.4,14],
  'landed':['W_LAND',2,2.25,13],
  'wounded':['W_HIT',4,2.1,15],
  'recover':['W_HEAL',2,2.5,16],
  'build':['W_BAGS',1,1.4,23],
  'fallen':['W_LOSS',6,2.5,8],
  'sentry':['W_POST',3,2.3,4],
  'sentry-lost':['W_GONE',4,3,4],
  'fortify':['W_COVER',2,2,7],
  'helo-on':['W_ESCORT',4,4.6,12],
  'helo-hit':['W_RED',6,2.9,8],
  'field':['W_FIELD',6,1.6,5],
  'naval':['W_NAVAL',6,2.5,5],
  'breach':['W_BREACH',8,2.6,12],
  'retaken':['W_TAKEN',5,2.6,16],
  'ridge':['W_RIDGE',8,4,0],
  'blackout':['W_DARK',8,3,0],
  'last-push':['W_DASH',7,3,0],
  'first-light':['W_SUN',9,5,0],
  'victory':['W_WIN',10,6,0],
  'strike':['W_STRIKE',6,1.8,8],
  'air-hit':['W_SHACK',2,2.4,14],
  'air-final':['W_FINAL',6,1.5,14],
  'air-down':['W_HOME',7,3.45,0]
};
const local=new Set(['landed','wounded','recover','build']);
function resolve(s,event,info){
  switch(event){
    case 'ready':return ['W_BRIEF',2,4,30];
    case 'wave':{
      if(s.plan.final)return ['W_LAST',9,4.2,0];
      if(s.wave===1)return ['W_NORTH',4,2.9,15];
      if(s.plan.units.some(u=>u.role==='jugg'))return ['W_ELITE',4,4.6,18];
      const lanes=new Set(s.plan.units.slice(0,8).map(u=>u.lane));
      const both=lanes.has('west')&&lanes.has('east');
      return [both&&s.wave%3?'W_SIDES':s.wave%2?'W_PUSH':'W_WAVE',3,3.4,14];
    }
    case 'clear':return s.wave%4===1?['W_SWEEP',5,4,8]:[['W_CLEAR_C','W_CLEAR','W_CLEAR_B'][s.wave%3],3,3.6,8];
    case 'arrival':return [{heli:'W_AIR',bike:'W_BIKE',suv:'W_CAR'}[info.type],4,3.6,6];
    case 'vehicle-down':return info.kind==='hind'?['W_HDOWN',4,3,8]:null;
    case 'air-up':return ['W_TRANSFER',6,2.1,0];
    case 'air-control':return [['W_PICK','W_FIGHT','W_GUN'][info.mode-8],7,2.7,0];
    default:return calls[event];
  }
}

export function watchRadio(s){
  const net=channel(),cool=new Map(),pending=[];
  let stopped=false,clock=0,latest=null,playing=null,count=0,warning=null,warningUntil=0;
  function warn(text){
    if(!warning){
      warning=document.createElement('div');warning.className='watch-warning';
      HUD.root.append(warning);
    }
    warning.textContent=text;warningUntil=clock+3.8;
  }
  function valid(c,started=false){
    if(s.phase==='victory')return c.event==='victory'||c.event==='first-light';
    if((c.event==='field'||c.event==='naval')&&s.phase!=='combat')return false;
    if(stopped||s.phase==='dead'||(!started&&c.expires<clock))return false;
    if(c.h&&(!c.h.alive||c.h.removed||c.h.hidden||c.h.sit||G.sortie))return false;
    if(c.event.startsWith('hostile-'))return s.hostiles.active.some(v=>v.id===c.info.id&&v.active);
    switch(c.event){
      case 'breach':return s.phase==='combat'&&s.post?.occupied>0&&s.post.held>0&&!s.post.contested&&!G.sortie;
      case 'retaken':return s.phase==='combat'&&!s.post?.occupied&&!G.sortie&&s.wave===c.wave;
      case 'ridge':return s.phase==='prepare'&&s.cleared===24;
      case 'blackout':case 'last-push':return s.phase==='combat'&&s.wave===25;
      case 'ready': case 'clear':return s.phase==='prepare';
      case 'wave':return s.phase==='combat'&&s.wave===c.wave;
      case 'air-up':return G.sortie?.f.phase==='enter';
      case 'air-control':case 'air-hit':case 'air-final':
        return G.sortie?.f.phase==='active'&&G.sortie.mode===c.info.mode;
      case 'air-down':return !G.sortie||G.sortie.f.phase==='return';
      case 'helo-on':case 'helo-hit':return s.wing.helo?.alive;
      case 'build':return c.info.speaker?.duty==='build';
      case 'wounded':return c.info.speaker?.wounded;
      case 'sentry':return s.sentries.length>0;
    }
    return true;
  }
  function announce(event,info={}){
    if(stopped||s.phase==='dead')return;
    if(event==='victory'){
      pending.length=0;playing=null;net.clear();warning?.remove();warning=null;
    }else if(s.phase==='victory'&&event!=='first-light')return;
    if(event==='helo-down')return warn('我方武装直升机坠落　·　空中掩护中断');
    const cue=resolve(s,event,info);if(!cue)return;
    const [id,priority,life,gap]=cue;
    if(!id||clock<(cool.get(id)||0)||pending.some(a=>a.id===id))return;
    if(event==='arrival'&&(G.sortie||pending.some(a=>a.event==='arrival')))return;
    const h=local.has(event)?info.speaker?.h:null;
    if(h&&h.pos.distanceToSquared(G.player.pos)>36*36)return;
    const c={id,priority,gap,event,h,info,expires:clock+life,at:clock+(event==='ready'?.58:0),wave:s.wave};
    // An opening BTR or Hind follows two infantrymen in under 1.1 s.
    // Let its dispatch warning play first, then give the regular order
    // only if it still applies. Later reinforcements never hold up a wave.
    if(event==='wave'&&!s.plan.final)c.opening=s.plan.units.slice(0,3).findIndex(u=>u.vehicle&&(u.role==='btr'||u.role==='hind'))+1;
    A.preloadVoice?.(id);
    pending.push(c);pending.sort((a,b)=>b.priority-a.priority||a.at-b.at);
    if(pending.length>4)pending.length=4;
  }
  function update(dt){
    if(stopped||dt<=0)return;
    clock+=dt;net.update(clock);
    // A skipped ascent, immediate recall or a destroyed escort invalidates
    // its previous instructions even while that line is playing. Other
    // warnings can finish their sentence after their queue lifetime ends.
    if(net.current && playing && (playing.h||['breach','retaken','ridge'].includes(playing.event)||playing.event.startsWith('air-')||
       playing.event.startsWith('helo-')) && !valid(playing,true))net.clear();
    if(!net.current)playing=null;
    if(warning&&clock>=warningUntil){warning.remove();warning=null;}
    for(let i=pending.length-1;i>=0;i--)if(!valid(pending[i]))pending.splice(i,1);
    const cue=pending[0];
    if(!cue||clock<cue.at)return;
    if(cue.event==='wave'&&s.sent<cue.opening)return;
    const prev=net.current;
    if(prev){
      // Avoid cutting off the last syllable to save a fraction of a second.
      if(cue.priority<6||prev.priority>=cue.priority||prev.until-clock<.47)return;
    }
    pending.shift();
    net.speak(cue.id,clock,cue.priority,cue.h);
    playing=cue;cool.set(cue.id,clock+cue.gap);latest=cue.id;count++;
  }
  function dispose(){
    if(stopped)return;
    stopped=true;net.dispose();warning?.remove();pending.length=0;cool.clear();
  }
  announce('ready');
  return {announce,update,dispose,get last(){return latest;},get count(){return count;}};
}
