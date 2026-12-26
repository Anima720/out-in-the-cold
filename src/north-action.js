// Small shared verbs. All time runs on the paused simulation clock.
import { G, clamp } from './core.js';
import { HUD } from './hud.js';
import { P } from './player.js';
import { WP } from './weapon.js';
import { play, playVO, A } from './audio.js';
import { NORTH_LINES } from './north-script.js';
import { key, clearInput } from './input.js';
import { save } from './preferences.js';
import { dial, readPage, slide, labelLine } from './north-ui.js';

export const dist=p=>Math.hypot(P.pos.x-p.x,P.pos.z-p.z);
export const near=(p,r=2.25)=>dist(p)<=r&&Math.abs(P.pos.y+1-p.y)<1.8;
export function remember(step){save('northStep',step);}
export function talk(...lines){
  for(const id of lines){
    if(!NORTH_LINES[id])throw new Error('Unknown northern cue '+id);
    A.preloadVoice?.(id);
  }
  G.north.lines.push(...lines);
}
function emitter(n,who,radio){
  if(who==='安雅')return n.anya?.h;
  if(who==='科利亚')return n.zone==='pump'?n.lockerVoice:n.kolya?.h;
  if(who==='司机'&&!radio&&n.zone==='yard'&&n.driver){
    n.driver.speakingTime=0;
    return n.driver.h;
  }
  return null;
}
export function hush(){
  const n=G.north;
  n.lines.length=n.subtitle=0;n.speaking=false;HUD.say(null);A.stopVoice?.();
}
export function dialogue(dt) {
  const n=G.north;
  if((n.subtitle-=dt)>0)return;
  const cue=n.lines.shift();
  if(n.speaking)A.stopVoice?.();
  if(!cue){if(n.speaking)HUD.say(null);n.speaking=false;return;}
  const [who,,words,radio]=NORTH_LINES[cue];
  HUD.say(who,words,radio);labelLine(n,who);
  n.history.push([who,words,radio]);if(n.history.length>40)n.history.shift();
  n.speaking=true;
  // Over a travel still there is no listener walking through the old room.
  const length=playVO(cue,radio,n.transition?null:emitter(n,who,radio));
  G.onLine?.(cue);
  n.subtitle=Math.max(length+.2,clamp(1.03+[...words].length*.115,2.3,5.7));
}
export function prompt(html=null){HUD.setPrompt(html);G.otherPrompt=!!html;}
export function objective(phase,text,pos=null,label=''){
  const n=G.north;
  n.phase=phase;n.task=text;n.elapsed=n.hold=0;n.key=null;n.using=false;
  n.goal=pos;n.label=label;
  HUD.setHold(null);HUD.setUpload(null);HUD.objective(text);HUD.setMarker(pos,label);
  prompt();dial();
}
export function hold(dt,enabled,code,duration,visible=true){
  const n=G.north;
  if(!enabled||!key(code)){
    n.hold=0;n.key=null;HUD.setHold(null);return false;
  }
  if(n.key!==code){n.key=code;n.hold=0;}
  n.hold=clamp(n.hold+dt/duration,0,1);
  if(visible)HUD.setHold(n.hold);
  if(n.hold<.99999)return false;
  HUD.setHold(null);n.hold=0;n.key=null;return true;
}
export function lock(on){
  P.enabled=!on;P.lockLook=on;P.vel.set(0,0,0);
  P.sprinting=false;P.kneeT=0;P.autoLook=null;
  if(on){P.crouched=false;P.mantle=null;}
}
export function panel(mode=''){
  const n=G.north;
  n.panel=mode;lock(!!mode);HUD.show(!mode);
  prompt();dial();readPage(n,mode);clearInput();
}
export function transition(art,label,title,body,next,seconds=6.2){
  // Keep dialogue moving on journeys between areas. The two ending cards
  // also support an explicit skip out of the summit conversation.
  const n=G.north,travel=typeof next==='string'&&next!=='end';
  if(!travel)hush();
  objective('crossing',null);lock(true);HUD.show(false);
  HUD.root.classList.remove('letterbox');
  n.transition={next,seconds,travel};n.shot=null;n.panel='';n.vision=0;WP.hidden=true;
  slide(art,label,title,body);clearInput();
}
export function strike(pos,rate=1.21){
  const n=G.north;
  n.strike=.36;
  play('clang',{pos,ref:4,rate,vol:.39,rev:.38});
}
export const code=k=>'●'.repeat(k)+'○'.repeat(Math.max(0,3-k));
