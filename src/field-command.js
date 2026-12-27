// The point man gives the order. A signal is never a targeting solution:
// the gunner still needs his own current sighting or a dated radio report.
import { G, V3, clamp, yawOf, angDiff } from './core.js';
import { signal } from './field-drill.js';
import { knownContact } from './contact.js';

const toward=V3();
const available=e=>e.active&&e.h?.alive&&e.h.watchRunner&&!e.h.firstPose&&
  !e.ride&&!e.downed&&!e.mel&&!e.dodge&&!e.rpg&&!e.hasTok&&!e.relieve&&!e.facilityOrder&&
  !e.h.grips&&!e.h.sit&&!e.h.removed&&!e.h.hidden&&!e.h.inTransport&&
  !e.h.stumble&&!e.h.vault&&!e.h.reaction&&!e.h.feed?.remaining&&
  !e.watch?.counter&&!e.watch?.order&&!(G.t<e.watch?.pinnedUntil)&&
  !(G.t<e.h.duckUntil||G.t<e.h.dazedUntil)&&
  (e.state==='cover'||e.state==='advance'||e.state==='move');

// Match only a previously seen sector. In particular we must not follow a
// soldier who has changed floors or crossed a doorway under concealment.
function lookout(e){
  const h=e.h;
  if(!h?.watchRunner)return;
  const c=e.contact;
  h.lookSweep=0;
  if(!c||e.seen||e.downed||h.hidden||e.mel||h.grips||e.relieve||h.stumble||
     h.aimTarget>.81||c.operator&&G.sortie||e.state==='supp')return;
  const age=G.t-c.at;
  if(age<.38||age>(c.shared?3.7:9))return;
  const bearing=angDiff(yawOf(h.aim),yawOf(toward.subVectors(c.point,h.pos)));
  const sweep=Math.sin((age-.38)*2.65)*(age>1.7?.56:.29);
  h.lookSweep=clamp(bearing+sweep,-.85,.85)*Math.min(1,(age-.38)*3);
}

function assign(C,lead,suppress){
  const contact=knownContact(lead);
  if(!contact||contact.shared||G.t-contact.at>1.6||
     lead.h.aimTarget>.78||G.t<lead.h.signalReady||
     lead.h.pos.distanceToSquared(contact.point)<7*7)return false;
  const o=lead.observation;
  const hot=o?.volleys>=2&&G.t-o.at<8&&o.point.distanceToSquared(contact.point)<3.1**2;
  let wing=null,gunner=null;
  for(const e of G.enemies){
    if(e===lead||!available(e)||e.h.pos.distanceToSquared(lead.h.pos)>22*22||
      (lead.watch?e.watch?.section!==lead.watch.section:e.watch||!!lead.kind!==!!e.kind))continue;
    const report=knownContact(e);
    if(!report||report.point.distanceToSquared(contact.point)>6*6)continue;
    const rifle=e.w.gk==='pkm'||e.w.gk==='rifle';
    if(rifle&&e.state==='cover'&&(!gunner||e.w.gk==='pkm')){
      if(gunner&&!wing)wing=gunner;
      gunner=e;
    }else if(!wing||e.watch?.duty==='flank')wing=e;
  }
  if(!wing&&!gunner)return false;
  if(!wing&&gunner&&lead.state==='cover'&&gunner.w.gk!=='pkm'){
    wing=gunner;gunner=null;
  }
  // Do not interrupt a burst. A crew-served gun stays in position and can
  // suppress the last window while the rifleman changes his firing angle.
  if(gunner){
    gunner.guardUntil=G.t+2.7;gunner.coverT=Math.max(2.7,gunner.coverT||0);
    if(gunner.seen)gunner.t=Math.min(gunner.t,.23);
    else if(suppress(gunner,true))C.suppressed++;
  }
  if(wing){
    if(wing.watch){
      const w=wing.watch;
      if(hot){
        w.crossUntil=G.t+6;
        w.crossSide=w.side;
        w.crossFrom=contact.point.clone();
      }
      if(wing.state==='advance'&&gunner)w.nextBound=Math.max(w.nextBound||0,G.t+.78);
      else if(hot&&wing.state==='cover'&&!w.bound)w.shiftAfter=G.t+.42;
    }else if(hot&&wing.state==='cover'){
      if(wing.kind)wing.wantMove=true;
      else wing.coverT=.36; // let the authored route own the destination
    }
  }
  const code=hot&&wing?'sweep':wing?'go':'wait';
  signal(lead.h,code,.86);
  if(lead.h.gesture)lead.h.gesture.side=wing?.watch?.side||wing?.side||1;
  lead.commandUntil=G.t+2.7;
  lead.commands=(lead.commands||0)+1;
  C.orders++;if(hot&&wing)C.crossings++;
  if(G.t>=(C.voiceAt||0)){
    C.voiceAt=G.t+8;
    G.bark?.(wing?'RU_06':'RU_04',lead.h.pos);
  }
  return true;
}

export function directSections(C,suppress){
  for(const e of G.enemies)lookout(e);
  if(G.t<C.due)return;
  C.due=G.t+.39;
  // The section's point man has priority. If he is down or reloading,
  // a witness in the same group can take over on the next check.
  for(let pass=0;pass<2;pass++)for(const e of G.enemies){
    if(!available(e)||(e.watch?.duty==='point')!==(pass===0))continue;
    if(!assign(C,e,suppress))continue;
    C.due=G.t+3.6;
    return;
  }
}
