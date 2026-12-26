// The tripod and turntable have separate bearings. Test against cover at
// acquisition AND at the muzzle, otherwise a burst can follow someone indoors.
import { THREE as T, G, V3, clamp, angDiff, damp, dirFromYawPitch } from './core.js';
import { Panels, pivot, H } from './motor-kit.js';
import { addBox, los, rayGround } from './physics.js';
import { J } from './humans.js';
import { play } from './audio.js';
import { invalidateYard } from './relief-cover.js';

const gunmetal=0x364346, frame=0x70807c, oxide=0x262d30, khaki=0x7c8366;
const gold=0xd6a455, rubber=0x161b20, snow=0xc2d1d7;
const pivotH=1.055, maxRange=53;
function sentryRig(){
  const root=new T.Group(), b=new Panels();root.name='Watch • sentry gun';
  for(let i=0;i<3;i++){
    const a=i*Math.PI*2/3, c=Math.cos(a),sn=Math.sin(a);
    const foot=[c*.465,.063,sn*.465],high=[c*.098,.61,sn*.098],lock=[c*.30,.31,sn*.30];
    b.link(foot,high,.034,frame,9);
    b.link(lock,high,.054,gunmetal,10);
    b.link(lock,[0,.19,0],.022,khaki);
    b.rod(...foot,.087,.074,rubber,0,0,12,.75);
    b.rod(...lock,.054,.068,oxide);
    b.block(c*.28,.34,sn*.28,.079,.056,.089,khaki,0,-a);
  }
  b.rod(0,.434,0,.056,.59,oxide,0,0,14);
  b.rod(0,.619,0,.16,.124,khaki,0,0,16,.84);
  b.rod(0,.697,0,.135,.057,rubber,0,0,20);
  b.rod(0,.729,0,.14,.038,frame,0,0,20);
  b.build(root,'stabilizers');
  const yaw=pivot(root,'sentry azimuth',0,.75,0);
  b.rod(0,.037,0,.169,.067,gunmetal,0,0,20);
  b.block(0,.09,0,.32,.092,.22,khaki,0,0,0,.015);
  for(const sign of [-1,1]){
    b.block(sign*.128,.198,.008,.046,.251,.156,frame,.07,0,0,.014);
    b.rod(sign*.13,.305,0,.074,.099,oxide,0,H,14);
    b.rod(sign*.18,.305,0,.037,.009,gold,0,H,10);
  }
  // Power pack, antenna, flexible feed housing and visible belt.
  b.block(.219,.134,.156,.161,.24,.207,gunmetal,0,0,0,.025);
  b.rod(.238,.421,.203,.006,.367,rubber);
  b.rod(.238,.256,.203,.018,.069,oxide);
  b.block(-.235,.157,.018,.15,.253,.283,khaki,0,0,0,.018);
  b.block(-.235,.284,.018,.159,.021,.294,oxide);
  for(let i=0;i<=9;i++){
    const u=i/9,x=-.235+.143*u,y=.307+.077*Math.sin(u*2.53);
    b.rod(x,y,-.004,.009,.094,gold,H,0,7);
    b.rod(x,y,-.063,.008,.028,oxide,H,0,7,.35);
  }
  b.block(.221,.143,.265,.086,.024,.012,0x59ffe3,0,0,0,0,'light');
  b.build(yaw,'feed');
  const elev=pivot(yaw,'sentry elevation',0,pivotH-.75,0);
  b.block(0,0,.038,.149,.154,.459,gunmetal,0,0,0,.012);
  b.block(0,.085,.026,.162,.039,.429,frame,0,0,0,.012);
  b.block(0,.113,.023,.122,.014,.371,snow);
  b.block(0,-.019,.248,.172,.117,.055,oxide,0,0,0,.013);
  b.block(0,.181,-.021,.113,.107,.18,oxide,0,0,0,.019);
  b.rod(0,.178,-.123,.043,.054,frame,H,0,14);
  b.rod(0,.178,-.15,.031,.007,0x23424b,H,0,14);
  b.rod(-.01,.19,-.154,.009,.003,0x47e4ec,H,0,8,1,'light');
  b.rod(0,.178,.075,.032,.017,0x65ffe3,H,0,10,1,'light');
  for(let i=0;i<10;i++)b.block(0,.121,-.103+i*.029,.127,.009,.009,oxide);
  b.rod(0,.002,-.319,.044,.296,oxide,H,0,14);
  for(let i=0;i<10;i++)b.hoop(0,.002,-.187-i*.027,.045,.006,frame,0,0,12);
  b.rod(0,0,-.56,.021,.26,gunmetal,H,0,12);
  b.rod(0,0,-.697,.034,.104,oxide,H,0,12);
  b.hoop(0,0,-.745,.032,.003,frame,0,0,12);
  b.build(elev,'receiver');
  return {root,yaw,elev};
}
const eye=V3(),dir=V3(),focus=V3(),muzzle=V3();
function targetPoint(e){
  if(e.vehicle)return focus.copy(e.h.pos);
  focus.copy(e.h.j[J.Ne]);focus.y-=.097;return focus;
}
function valid(e){
  return !!e?.h.alive && !e.h.removed&&!e.h.hidden&&!e.h.sit&&!e.ride&&
    (e.vehicle?e.vehicle.active&&!e.vehicle.air:!!e.watch&&!e.h.firstPose);
}
function sight(from,to,vehicle){
  if(!los(from,to,vehicle||null))return false;
  dir.subVectors(to,from);const len=dir.length();
  return len>.01&&!rayGround(from,dir.multiplyScalar(1/len),len-.12);
}
function choose(s,post){
  let selected=null,score=Infinity;
  for(const e of s.targets()){
    if(!valid(e))continue;
    targetPoint(e);const ds=eye.distanceToSquared(focus);
    if(ds>maxRange*maxRange || ds<.68)continue;
    const cost=ds*(e===post.lock?.68:1)*(e.vehicle?1.6:1)*(G.order?.enemy===e?.24:1);
    if(cost>=score||!sight(eye,focus,e.vehicle))continue;
    score=cost;selected=e;
  }
  return selected;
}

export function deploySentry(s,point,yaw0){
  const {root,yaw,elev}=sentryRig();
  root.position.copy(point);yaw.rotation.y=yaw0;
  G.scene.add(root);
  const {x,y,z}=point,box=addBox(x-.315,y-.024,z-.315,x+.315,y+.851,z+.315,'metal','sentry');
  const post={pos:root.position,group:root,box,hp:365,maxHp:365,lock:null,dead:false,
    fired:0,lastShot:-Infinity,update,hurt,dispose};
  box.watchPost=post;
  let elapsed=0,acquire=0,cool=.62,burst=0,heat=0,recoil=0;
  function update(dt){
    if(post.dead || dt<=0)return;
    elapsed+=dt;cool-=dt;acquire-=dt;heat=Math.max(0,heat-dt*.19);
    recoil=damp(recoil,0,38,dt);elev.position.z=recoil;
    eye.copy(post.pos);eye.y+=pivotH;
    if(acquire<=0){
      post.lock=s.phase==='combat'?choose(s,post):null;
      acquire=post.lock?.112:.205;
    }
    const t=valid(post.lock)?post.lock:null;
    let desired=yaw0+Math.sin(elapsed*.69)*1.09,up=-.052;
    if(t){
      dir.subVectors(targetPoint(t),eye);
      desired=Math.atan2(-dir.x,-dir.z);
      up=Math.atan2(dir.y,Math.hypot(dir.x,dir.z));
    }
    const turn=angDiff(yaw.rotation.y,desired);
    yaw.rotation.y+=clamp(turn,-4*dt,4*dt);
    elev.rotation.x=damp(elev.rotation.x,clamp(up,-.59,.72),16,dt);
    if(!t||Math.abs(turn)>.05||Math.abs(elev.rotation.x-up)>.054||cool>0)return;
    dirFromYawPitch(yaw.rotation.y,elev.rotation.x,dir);
    muzzle.copy(eye).addScaledVector(dir,.77-recoil);
    if(!sight(eye,focus,t.vehicle)||!sight(muzzle,focus,t.vehicle)){
      post.lock=null;acquire=.047;return;
    }
    if(!burst)burst=4+(post.fired%3);
    dir.subVectors(focus,muzzle).normalize();
    // No friendly damage or shooting through allies crossing the barrel.
    for(let i=-1;i<s.squad.length;i++){
      const h=i<0?G.player:s.squad[i].h;
      if(!h?.alive||h.hidden)continue;
      const p=h.pos,dx=p.x-muzzle.x,dz=p.z-muzzle.z;
      const l=dx*dir.x+dz*dir.z;
      if(l>0&&l*l<muzzle.distanceToSquared(focus)&&Math.abs(dx*dir.z-dz*dir.x)<.31&&
        Math.abs(muzzle.y+l*dir.y-p.y-.85)<.94)return;
    }
    post.fired++;post.lastShot=G.t;heat+=.072;recoil=.041;
    cool=--burst?.112:.67;
    if(heat>=1){cool=1.87;heat=.47;burst=0;play('clink',{pos:post.pos,vol:.31,ref:6});}
    G.fx.tracer(muzzle,focus,{start:.024,width:.026,len:3.3,speed:537});
    G.fx.flash(muzzle,0xffb369,4.5,3.2,.043);
    play('dshk_far',{pos:muzzle,ref:8,rate:1.32+(post.fired%3)*.02,vol:.52,rev:.23});
    const credit=s.supporting;s.supporting=true;
    try{
      if(t.vehicle)t.vehicle.hurt(t.role==='btr'?11:29,dir,'body',0,{support:true,heavy:true});
      else t.h.hurt(24,dir,'torso',J.P,{bullet:true,force:2.9});
    }finally{s.supporting=credit;}
  }
  function hurt(dmg){
    if(post.dead||!(dmg>0))return false;
    post.hp=Math.max(0,post.hp-dmg);
    if(post.hp>0)return false;
    const p=post.pos.clone();p.y+=.67;
    G.fx.smoke?.(p,{life:1.5,grow:1.9,color:0x545555,size:1.14,alpha:.58,vy:1.8});
    G.fx.flash(p,0xff995b,6.2,4.6,.16);play('metal',{pos:p,vol:.68,ref:11});
    s.radio?.('sentry-lost');dispose();return true;
  }
  function dispose(){
    if(post.dead)return;
    post.dead=true;post.lock=null;box.enabled=false;box.watchPost=null;
    // Cancel outstanding bursts before the next shot. A replacement at
    // exactly the same coordinates is a new target, not the old tripod.
    for(const e of G.enemies){
      if(e.watch?.counter?.target!==post)continue;
      e.watch.counter=null;e.watch.probeAt=0;e.losT=0;
    }
    for(const [list,obj] of [[s.sentries,post],[G.boxes,box]]){
      const i=list.indexOf(obj);if(i>=0)list.splice(i,1);
    }
    root.removeFromParent();root.traverse(child=>child.geometry?.dispose());invalidateYard(s);
  }
  s.sentries.push(post);invalidateYard(s);
  return post;
}
