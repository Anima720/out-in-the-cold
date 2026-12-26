// Winter road traffic lives in the truck's frame. Distances keep a pass,
// a roadside hazard and the spoken direction in sync after a collision.
import { G, clamp, damp, lerp, smooth } from './core.js';
import { Sled } from './vehicles.js';
import { rideSled, sledSpray } from './snowmobile.js';
import { J } from './humans.js';
import { scanContact } from './contact.js';
import { syncBody } from './mobile-collision.js';
import { requestToken, releaseToken, shootAtPlayer } from './combat.js';
import { play } from './audio.js';
import { DYN } from './pacing.js';

const sled=(at,side,entry,outer=false,line)=>({at,side,entry,outer,kind:'sled',line});
const car=(at,side,outer=false)=>({at,side,entry:'rear',outer,kind:'suv'});
export const PURSUIT=[
  sled(92,-1,'front',false,'GRIN_02'),sled(180,-1,'rear',true),
  sled(288,1,'rear',false,'TRUCK_02'),sled(368,1,'front',true),
  car(466,-1),sled(611,1,'rear'),sled(692,-1,'front',true),
  {at:778,kind:'blast',side:1},sled(792,1,'rear',true),
  sled(900,-1,'front',false,'TRUCK_07'),sled(900,1,'rear'),
  car(1006,-1,true),sled(1114,1,'front',true),sled(1140,-1,'front'),
  sled(1314,-1,'rear',true),sled(1355,1,'front'),
  // The right lane ends at the falling pylon. The left pair thread the gap.
  car(1485,1,true),sled(1551,-1,'rear',false,'GRIN_06'),sled(1584,-1,'front',true),
  {at:1638,kind:'steam'},sled(1704,1,'rear'),
  sled(1789,1,'front',true),sled(1789,-1,'front'),
  {at:1905,kind:'hind',line:'TRUCK_03'},sled(1958,-1,'rear',true),
  sled(2066,1,'rear'),sled(2183,-1,'front'),
  car(2302,1,true),sled(2370,-1,'rear',true),
  sled(2440,1,'front'),sled(2490,-1,'rear'),
  {at:2613,kind:'blast',side:1},
];

export const ingress=e=>e.entry==='front'?(e.outer?-91:-74):e.kind==='suv'?32:36;
const rail=e=>e.kind==='suv'?(e.outer?11.99:8.84):(e.outer?12.52:8.37);

// The normal human renderer drops close-up webbing at 31 m. When the
// scene already runs below display resolution move that boundary inward.
// Preserve the skinned body, weapons, seating transforms and all hit zones.
function riderDetail(v){
  const limit=v.simpleKit?17:21;
  const simple=DYN.enabled&&DYN.s<.97&&v.pos.distanceToSquared(G.camera.position)>limit*limit;
  if(!!v.simpleKit===simple)return;
  v.simpleKit=simple;
  for(const h of [v.driver,v.gunner]){
    const mesh=h?.av?.detail;
    if(mesh){if(simple)mesh.layers.disable(0);else mesh.layers.enable(0);}
  }
}

// The two ribbons on each bank are passable even at the narrowest gap.
// Ease out of a weave *before* drawing level with a car on the other ribbon.
// Same-ribbon relays run in disjoint distance intervals (see route tests).
export function pace(v,distance,dt){
  const e=v.event,u=Math.max(0,distance-e.at),phase=e.at*.093;
  const car=e.kind==='suv',front=e.entry==='front';
  const enter=front?119:car?109:114,release=car?178:164;
  const retreat=clamp((u-release)/126,0,1);
  const approach=smooth(u/enter);
  const lead=-(e.outer?27:17.3)+(front&&!car?2.8:0)+Math.sin(phase+u*.057)*2.15;
  const z=lerp(lerp(ingress(e),lead,approach),53,retreat*retreat*(2-retreat));
  // Form up again on departure. An incoming vehicle can appear astern
  // during the handover without pulling the outgoing rider sideways.
  let free=1-smooth((u-release)/54),inner=8.1,outer=12.5;
  for(const o of G.sleds){
    if(o===v||o.removed||o.side!==e.side)continue;
    const gap=Math.abs(o.pos.z-z);
    free=Math.min(free,smooth((gap-11)/24));
    // An off-schedule rider or a sliding wreck may be between ribbons.
    if(gap<31&&(!o.event||o.dead)){
      const lateral=e.side*o.pos.x;
      const room=(car?1.15:.64)+(o.kind==='suv'?(o.dead?2.66:1.14):.79);
      const blend=smooth((31-gap)/19);
      // A rolling wreck can cross the midpoint. Don't change the chosen
      // passing side while already committed to avoiding it.
      const outside=o.event?o.event.outer:lateral>=10.22;
      if(outside)outer=Math.min(outer,lerp(12.5,lateral-room,blend));
      else inner=Math.max(inner,lerp(8.1,lateral+room,blend));
    }
  }
  const drift=(Math.sin(u*.049+phase)*.5+.5)*free;
  const weave=rail(e)+(e.outer?-1:1)*(drift*1.91+.115*Math.sin(u*.108+phase));
  const target=e.side*clamp(clamp(weave,inner,outer),8.08,12.55);
  const x=dt>0?v.pos.x+clamp(target-v.pos.x,-dt*3.6,dt*3.6):target;
  if(dt>0)v.vel.set((x-v.pos.x)/dt,0,(z-v.pos.z)/dt);
  else v.vel.set(0,0,0);
  if(!v.passed&&!front&&z<1){
    v.passed=true;
    play('screech',{pos:v.pos,ref:9,vol:car?.49:.26,rate:car?1.11:1.38,rev:.29});
  }
  v.retreat=u>release+16;v.pos.set(x,0,z);
  if(dt>0)riderDetail(v);
  return u;
}

export class IceSled extends Sled {
  constructor(e){
    super(e.side,ingress(e),{lane:rail(e)});
    this.driver.looted=this.gunner.looted=true;
    this.event=e;this.hp=315;this.fireT=.57+(e.at%5)*.075;
    this.rounds=0;
    pace(this,e.at,0);
    this.position(0,true);
  }
  position(dt,reset){
    const speed=Math.hypot(this.vel.x,G.v-this.vel.z);
    this.yaw=damp(this.yaw,Math.atan2(-this.vel.x,Math.max(G.v-this.vel.z,4)),7,dt);
    rideSled(this,dt,speed);
    this.group.position.copy(this.pos);
    this.group.rotation.set(this.pitch,this.yaw,this.roll,'YXZ');
    syncBody(this,reset);
    this.syncRiders(dt);
    sledSpray(this,dt,speed,1);
    this.snd.setPos(this.pos);
    this.snd.setRate(clamp(.73+speed*.015,.8,1.35));
    this.snd.setVol(this.retreat?.57:1);
  }
  gun(dt){
    const g=this.gunner,z=this.pos.z;
    const track=g.alive&&!g.firstPose&&scanContact(this,dt,g.j[J.Hc],55,this);
    // Let the player hear the sled catch up first. Give the gun time to
    // cool during the two mandatory fuel-drum shots.
    const drum=G.s>1207&&G.s<1300||G.s>2612&&G.s<2710;
    if(!track||!this.seen||this.retreat||z>3||z< -35||drum||this.rounds>=2&&!this.burst){
      if(this.hasTok){this.burst=0;releaseToken(this);}
      return;
    }
    if((this.fireT-=dt)>0)return;
    if(!this.burst){
      if(!requestToken(this)){this.fireT=.21;return;}
      this.rounds++;this.burst=this.rounds===1?4:5;this.fireT=.27;
      return;
    }
    const shot=shootAtPlayer(g.j[J.W1],{ignore:this,shooter:g,dmg:7,acc:.56,
      tracer:.81,width:.033,vol:.94});
    if(shot!==null){g.recoil=1;this.burst--;}
    if(shot===null||this.burst===0){
      this.burst=0;releaseToken(this);this.fireT=1.49+(this.event.at%4)*.11;
    }else this.fireT=.123;
  }
  update(dt){
    if(this.removed||!(dt>0))return;
    if(this.dead){
      // A wreck can tumble, but must not roll into the second passing file.
      const edge=this.side*(this.event.outer?12.46:8.41);
      this.vel.x=clamp((edge-this.pos.x)*2.1,-2.7,2.7);
      super.update(dt);
      if(this.pos.z>59)this.remove();
      return;
    }
    this.t+=dt;
    pace(this,G.s,dt);
    if(this.retreat&&this.pos.z>48){this.remove();return;}
    this.position(dt,false);
    this.gun(dt);
  }
  remove(){
    if(this.removed)return;
    super.remove();
    for(const h of [this.driver,this.gunner])if(h.alive&&!h.removed)h.remove();
  }
}
