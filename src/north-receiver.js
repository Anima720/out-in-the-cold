// Detachable tuning head carried at the radio truck and both mountain receivers.
// A fixed bail supports the case. The other grip turns and depresses the dial shaft.
import { THREE, clamp, smooth, damp } from './core.js';
import { Builder, canvasTex } from './geom.js';
import { face } from './industry.js';
import { prefs } from './preferences.js';

const H=Math.PI/2, alloy=0x9b9c90, boot=0x171e20, olive=0x526258, brass=0xbb7031;
const span=1.08;
const phases=new Set(['escort','surveyA','surveyB','scan','radioVan','accepted','radio','reply','transmit','message']);
const azimuthReading=bearing=>clamp((bearing*180/Math.PI+10)/150,0,1);
export const surveyTurn=bearing=>.62*(1-2*azimuthReading(bearing));
// The last reply can advance straight into 'transmit' during the downstroke.
export function replyStroke(n){
  if(n.phase!=='reply'&&n.phase!=='transmit')return 0;
  return smooth((.3-n.strike)/.038)*smooth((n.strike-.096)/.07);
}
function scalePlate(bearing,tx=false){
  return canvasTex(768,352,(c,w,h,rng)=>{
    const shade=c.createLinearGradient(0,0,0,h);
    shade.addColorStop(0,'#a19269');shade.addColorStop(.18,'#f3e5ac');shade.addColorStop(.92,'#d7c38c');shade.addColorStop(1,'#a28e62');
    c.fillStyle=shade;c.fillRect(0,0,w,h);
    for(let i=0;i<980;i++){c.fillStyle='#5b41261a';c.fillRect(w*rng(),h*rng(),rng()*3+1,rng()*2+1);}
    const pivot=h-29;
    c.textAlign='center';c.textBaseline='middle';c.font='bold 34px Consolas, monospace';
    c.translate(w/2,pivot);
    const count=bearing?30:20;
    for(let i=0;i<=count;i++){
      const a=span*(2*i/count-1), v=bearing?i*5-10:i*5;
      const major=v%20===0;
      c.fillStyle='#242623';
      c.save();c.rotate(a);c.fillRect(major?-4:-2,-294,major?8:4,major?35:20);c.restore();
      if(major)c.fillText(v,Math.sin(a)*225,-Math.cos(a)*225);
    }
    if(!bearing&&!tx){
      // The painted tuning mark falls just past 80, on channel 81.
      c.save();c.rotate(span*(2*.81-1));c.fillStyle='#b5441e';
      c.beginPath();c.moveTo(-12,-317);c.lineTo(12,-317);c.lineTo(0,-289);c.fill();c.restore();
    }
    c.fillStyle='#3e3c33'; c.font='bold 31px Arial';
    c.fillText(bearing?'АЗИМУТ °':tx?'ПЕРЕДАЧА %':'КАНАЛ',0,-97);
    c.strokeStyle='#755132';c.lineWidth=3;c.beginPath();c.arc(0,0,307,-H-span,-H+span);c.stroke();
  },{repeat:false});
}
function group(parent,name){
  const g=new THREE.Group();g.name=name;parent.add(g);return g;
}

function handle(parent,mats,grasp,right){
  const g=group(parent,right?'receiver-tuner':'receiver-bail');
  const b=new Builder(),sign=right?1:-1;
  const x=right?.052:0,z=right?.078:0;
  const cylinder=(y,r,len,name,color)=>b.cyl(x,y,z,r,r,len,name,color,0,0,0,16);
  cylinder(0,.0147,.123,'grip',boot);
  for(let i=-8;i<=8;i++)cylinder(i*.0064,.01535,.0034,'grip',0x343532);
  for(const s of [-1,1]){
    cylinder(.062*s,.017,.008,'anodized',brass);
    cylinder(.068*s,.016,.005,'chrome',alloy);
    if(right){
      // A fork fastened to the rim, proud enough to clear the fingertips.
      b.cyl(x,.064*s,.049,.007,.007,.058,'anodized',alloy,H,0,0,12);
      b.boxC(.038,.046*s,.019,.016,.063,.011,'anodized',olive,0,0,-.65*s,.002);
    }else{
      b.boxC(.029,.063*s,0,.067,.012,.018,'anodized',olive,0,0,0,.003);
    }
  }
  const grip=[{cyl:[[x,0,z],.01535,.058,[0,0,0]]},
    ...[-1,1].map(s=>({cyl:[[x,.064*s,z],.0166,.0055,[0,0,0]]}))];
  grasp(g,b,mats,{side:right?'R':'L',tag:right?'receiverR':'receiverL',
    palm:[x+sign*.02475,.006,z+.0015],fwd:[-.632*sign,.26,-.803],up:[.803*sign,-.03,-.632],
    grip,curl:Array(4).fill([1.7,1.84,1.08]),spread:-.39,thumb:{dir:[-.70,-.88,-.63],bend:[.05,1.03,.80]}});
  if(right){
    b.cyl(0,0,.006,.045,.045,.019,'grip',boot,H,0,0,36);
    for(let i=0;i<28;i++){
      const a=i*Math.PI/14;
      b.boxC(Math.sin(a)*.045,Math.cos(a)*.045,.006,.004,.004,.018,'grip',0x343431,0,0,-a);
    }
    b.cyl(0,0,.017,.032,.032,.005,'anodized',alloy,H,0,0,28);
    b.cyl(0,0,.02,.028,.028,.004,'grip',boot,H,0,0,28);
    b.boxC(0,.027,.023,.004,.031,.002,'anodized',0xffd787);
  }
  b.build(mats,g,{cast:false});return g;
}

function makeReceiver(parent,mats,grasp){
  const root=group(parent,'field-receiver'),b=new Builder();
  const left=handle(root,mats,grasp,false),right=handle(root,mats,grasp,true);
  left.position.set(-.179,0,.019);
  right.position.set(.077,0,.059);
  b.boxC(0,0,0,.258,.146,.082,'anodized',olive,0,0,0,.01);
  b.boxC(0,0,.038,.25,.14,.012,'grip',boot,0,0,0,.006);
  b.boxC(0,0,.043,.245,.136,.011,'anodized',0x576465,0,0,0,.005);
  b.boxC(-.043,.019,.052,.146,.073,.012,'grip',boot,0,0,0,.005);
  const scale=face(root,[-.043,.019,.0588],.134,.0614,scalePlate(true),0,0,.88);
  const azimuth=scale.material.map,channel=scalePlate(false),tx=scalePlate(false,true);
  const pointer=group(root,'receiver-needle'),needle=new Builder();
  pointer.position.set(-.043,-.00664,.06);
  needle.boxC(0,.022,0,.0024,.045,.001,'grip',0x7d2109);
  b.cyl(-.043,-.00664,.0601,.004,.004,.0024,'chrome',alloy,H,0,0,12);
  needle.build(mats,pointer,{cast:false});
  // The rotary control rides on a short spring-loaded press-to-key switch.
  b.cyl(.077,0,.052,.049,.049,.008,'chrome',alloy,H,0,0,36);
  b.cyl(.077,0,.059,.024,.024,.016,'anodized',olive,H,0,0,22);
  for(const x of [-.113,.112])for(const y of [-.06,.06]){
    b.cyl(x,y,.049,.0038,.0038,.004,'chrome',alloy,H,0,0,8);
    b.boxC(x,y,.0513,.005,.001,.001,'grip',boot,0,0,-.45);
  }
  for(let i=0;i<6;i++)b.boxC(-.058,-.024-.0057*i,.049,.065,.003,.004,'grip',boot,0,0,0,.001);
  for(const x of [-.102,-.012,.008]){
    b.cyl(x,-.038,.052,.008,.008,.006,'chrome',alloy,H,0,0,14);
    b.cyl(x,-.038,.057,.006,.006,.007,'grip',boot,H,0,0,14);
  }
  const led=new THREE.Mesh(new THREE.CircleGeometry(.005,14),new THREE.MeshBasicMaterial());
  led.position.set(.008,-.038,.061);root.add(led);
  b.build(mats,root,{cast:false});
  root.visible=false;
  return {root,left,right,pointer,scale,azimuth,channel,tx,led};
}

// The director owns the station and its clocks. A dormant receiver never advances
// or changes an objective, even while moving away, pausing or reloading a chapter.
export function resetReceiver(kit){
  kit.raise=kit.stow=kit.press=kit.reserve=0;
  if(kit.receiver)kit.receiver.root.visible=false;
}
export function useReceiver(kit,n,p,dt,grasp,support,width){
  const phase=n.phase, goal=n.goal;
  // Build with the new area's other viewmodels while the loading screen is up.
  if(!kit.receiver&&(n.zone==='ridge'||n.zone==='yard'))kit.receiver=makeReceiver(kit.root,kit.mats,grasp);
  if(!kit.receiver||(!kit.stow&&!phases.has(phase)))return 0;
  const distance=goal && Math.abs(p.pos.y+1-goal.y)<1.8?Math.hypot(p.pos.x-goal.x,p.pos.z-goal.z):Infinity;
  const scan=phase==='scan';
  const channelUse=phase==='radioVan'||phase==='accepted';
  const keyUse=phase==='reply'||phase==='transmit'||phase==='message';
  const tune=channelUse&&(phase==='radioVan'?n.tuning:distance<=4.2);
  const keyer=keyUse&&distance<=2.7;
  const active=scan||tune||keyer;
  // Start pocketing the spanner on approach. At the very first control input
  // both hands are free, even if the station was reached in a single frame.
  const ready=((phase==='surveyA'||phase==='surveyB'||phase==='radio'||keyUse)&&distance<=3.2)
    || (channelUse&&distance<=4.9) || (phase==='escort'&&!n.detour&&n.hold>.64);
  if(!active&&!ready&&!kit.stow)return 0;
  const {root,left,right,pointer,scale,azimuth,channel,tx,led}=kit.receiver;
  kit.raise=clamp(kit.raise+(active?4.2:-5.4)*dt,0,1);
  kit.stow=active||kit.raise>0?1:clamp(kit.stow+(ready?6.5:-5.6)*dt,0,1);
  root.visible=kit.raise>0;
  if(!root.visible)return smooth(kit.stow);
  if(active){
    // Reserve the bottom rows for captions, plus a prompt at the summit.
    // Keep this offset through the lowering motion so the case never snaps.
    const height=Math.max(270,globalThis.innerHeight||630);
    const largerType=Math.max(0,prefs.captions-110)*.48;
    const shift=clamp(((keyer?125:97)/height-.21)*.59,0,keyer?.114:.071);
    kit.reserve=shift+largerType*.59/height;
    const amount=scan?azimuthReading(n.bearing):tune?n.freq/100:n.transmit;
    const reading=clamp(amount,0,1);
    const plate=scan?azimuth:tune?channel:tx;
    if(scale.material.map!==plate)scale.material.map=scale.material.emissiveMap=plate;
    pointer.rotation.z=span*(1-2*reading);
    right.rotation.z=scan?surveyTurn(n.bearing):keyer?-.12:.62*(1-2*reading);
    const press=keyer?Math.max(replyStroke(n),Number(n.transmit>0&&phase==='transmit')):Number(!!n.key);
    kit.press=damp(kit.press,press,28,dt);
    right.position.z=.066-.009*kit.press;
    led.material.color.setHex(press>.1?0xffa03e:0x324044);
  }
  const drop=1-smooth(kit.raise),step=p.bobAmt*Math.sin(p.bobPhase*4*Math.PI);
  root.position.set(.004,-.158+kit.reserve-.343*drop-.004*kit.press+.003*step,-.685-.29*(1-width)+.054*drop);
  root.rotation.set(-.23-.38*drop,-.039,.017-.085*drop+.01*step);
  // These elbows are in the case's local frame. The moving wrist stays fixed
  // to the shaft through its arc while its sleeve points back at the player.
  support(left,-.314,-.235-kit.reserve,.538);
  support(right,.325,-.241-kit.reserve,.536);
  return smooth(kit.stow);
}
