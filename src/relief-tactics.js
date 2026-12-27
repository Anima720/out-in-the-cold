import {G,V3,clamp,rr,angDiff,yawOf} from './core.js';
import {J} from './humans.js';
import {los,moveChar,groundY} from './physics.js';
import {mateMelee,mateYield,shootAt} from './combat.js';
import {mateCustom} from './raider.js';
import {canBuildCover,buildCover,liftedSack} from './relief-cover.js';
import {play} from './audio.js';
import {commandPost} from './relief-orders.js';
import {specialistFire} from './relief-members.js';
import {criticalWound,dispatchCare,performCare} from './relief-care.js';

const aim=V3(),test=V3();
const inHouse=p=>Math.abs(p.x)<7.5&&Math.abs(p.z)<4.45;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

// A half-metre grid derived once from the actual station colliders. A
// window is a firing angle, never a door. The open south door connects
// the two spaces, even when the nearest path goes round the east stairs.
const W=89;
const xAt=i=>(i%W-44)*.5;
const directions=[1,-1,W,-W,W+1,W-1,-W+1,-W-1];
function mapYard(s){
  // Extend the grid behind the station only for an emergency stop. The
  // route from the stopped vehicle must pass through the south gate.
  const parking=[...(s.parked||[]),...s.transports.filter(v=>v.arrived&&v.collider)];
  const north=35,south=Math.min(103,Math.max(16,...parking.map(v=>Math.ceil(5+v.pos.z)),
    ...s.squad.filter(m=>!m.h.sit).map(m=>Math.ceil(3+m.h.pos.z))));
  const N=W*(2*(north+south)+1);
  const index=(x,z)=>Math.round(x*2)+44+(Math.round(z*2)+north*2)*W;
  const zAt=i=>(Math.floor(i/W)-north*2)*.5;
  const blocked=new Uint8Array(N),posts=new Map();
  const queue=new Int16Array(N),parent=new Int16Array(N),cost=new Int16Array(N);
  for(let i=0;i<N;i++)if(i<W||i>=N-W||i%W===0||i%W===W-1)blocked[i]=1;
  const barriers=[];
  for(const b of [...G.boxes,...parking.map(v=>({enabled:true,min:v.collider.min,max:v.collider.max}))]){
    if(!b.enabled||b.inv)continue;
    const x0=Math.max(-21.5,b.min.x-.39),x1=Math.min(21.5,b.max.x+.39);
    const z0=Math.max(-north+.5,b.min.z-.39),z1=Math.min(south-.5,b.max.z+.39);
    if(x1<x0||z1<z0)continue;
    const y=groundY((x0+x1)/2,(z0+z1)/2);
    if(b.min.y>y+1.8||b.max.y<=y+.3)continue;
    for(let x=Math.ceil(x0*2)/2;x<=x1;x+=.5)
      for(let z=Math.ceil(z0*2)/2;z<=z1;z+=.5)blocked[index(x,z)]=1;
    if(b.tag!=='sentry'&&z1< -5.65&&b.max.y>=.72&&b.max.y<=1.53&&Math.max(x1-x0,z1-z0)<6)
      barriers.push(b);
  }
  function post(x,z,kind){
    if(Math.abs(x)>20||z< -22||z>13)return;
    const i=index(x,z);
    if(!blocked[i])posts.set(i,{i,x:xAt(i),z:zAt(i),kind});
  }
  // Open firing lanes remain available when every covered position is
  // occupied. Place covered positions on BOTH faces of the real barriers.
  for(let z=-9;z>=-18;z-=4.5)for(let x=-12;x<=12;x+=3)post(x,z,'open');
  for(const {min:a,max:b} of barriers){
    const x=(a.x+b.x)/2,z=(a.z+b.z)/2;
    for(const sign of [-1,1]){
      const edge=sign<0?a.z-.81:b.z+.81;
      post(x,edge,'cover');
      if(b.x-a.x>3)for(const s of [-1,1])post(x+s*1.24,edge,'cover');
      post(sign<0?a.x-.81:b.x+.81,z,'cover');
    }
  }
  for(const x of [-4.5,0,4.5])post(x,x===0?-4:-3,'window');
  for(const s of [-1,1]){
    post(s*7,0,'window');
    for(const [x,z] of [[1.5,-2],[3,0],[5.5,1.5],[1.5,2.5]])post(s*x,z,'shelter');
  }
  function flood(p){
    const origin=index(clamp(p.x,-21,21),clamp(p.z,1-north,south-1));
    let start=origin;
    if(blocked[origin]){
      start=directions.map(d=>origin+d).find(i=>!blocked[i]);
      if(start===undefined)return false;
    }
    parent.fill(-1);
    let head=0,end=1;
    queue[0]=start;parent[start]=start;cost[start]=0;
    while(head<end){
      const i=queue[head++];
      for(const d of directions){
        const j=i+d;
        if(blocked[j]||parent[j]>=0)continue;
        if(Math.abs(d)>1&&Math.abs(d)!==W){
          const row=d<0?-W:W;
          if(blocked[i+row]||blocked[j-row])continue;
        }
        parent[j]=i;cost[j]=cost[i]+1;queue[end++]=j;
      }
    }
    return true;
  }
  function path(goal){
    const points=[];
    let last=0;
    for(let i=goal.i;parent[i]!==i;i=parent[i]){
      const d=i-parent[i];
      if(last!==d)points.push({x:xAt(i),z:zAt(i)});
      last=d;
    }
    return points.reverse();
  }
  return {posts:[...posts.values()],parent,cost,flood,path,index,zAt,south};
}

export function updateDetails(s,dt){
  dispatchCare(s,dt,()=>s.yard??=mapYard(s));
}

// Only enemies from this defense call this hook. Use a current visible
// defender, with a preference for close or recently firing opponents.
import { screened } from './field-screen.js';
export function findDefender(e,eye,range,playerSeen){
  if(!G.survival||e.rpg)return null;
  let best=null,score=playerSeen&&!G.sortie?eye.distanceTo(playerSeen)*.9:range;
  for(const m of G.survival.squad){
    const h=m.h;
    if(!h.alive||h.removed||h.hidden||h.firstPose||m.duty==='aboard')continue;
    const p=h.j[J.Ne],d=eye.distanceTo(p);
    if(d>range)continue;
    const priority=d-(m===e.watch.focus?3:0)-(h.recoil>.1?4:0)+(h.downed?9:0);
    if(priority>=score||screened(eye,p)||!los(eye,p))continue;
    best=m;score=priority;
  }
  e.watch.focus=best;
  return best?.h||null;
}

// A gun holds its fire for a soldier crossing the barrel. Do not let a
// preferred fighting post keep it locked out indefinitely. A roof gun can
// safely fire over men below it, so test the vertical component as well.
function reserved(s,p){
  const task=s.building?.pos;
  if(task&&Math.abs(task.y-(p.y??0))<1.75&&distance(p,task)<2.06)return true;
  if(!s.sentries?.length)return false;
  for(const gun of s.sentries){
    const h=gun.lock?.h;
    if(gun.dead||!h?.alive||h.hidden||h.removed)continue;
    const dx=h.pos.x-gun.pos.x,dz=h.pos.z-gun.pos.z;
    const x=p.x-gun.pos.x,z=p.z-gun.pos.z,dist2=dx*dx+dz*dz;
    const along=x*dx+z*dz;
    if(along<=0||along>=dist2||(x*dz-z*dx)**2>.56**2*dist2)continue;
    const y=gun.pos.y+1.055,targetY=h.j?h.j[J.Ne].y-.097:h.pos.y;
    const above=y+(targetY-y)*along/dist2-(p.y??groundY(p.x,p.z));
    if(above>-.08&&above<1.89)return true;
  }
  return false;
}
function destination(s,m,mark){
  const nav=s.yard??=mapYard(s),h=m.h,p=h.pos;
  if(!nav.flood(p))return;
  let target=mark?.h,near=Infinity;
  if(!target)for(const e of G.enemies){
    if(!e.h.alive||e.h.hidden||e.h.removed||e.h.firstPose)continue;
    const d=distance(p,e.h.pos);
    if(d<near&&los(h.j[J.Hc],e.h.j[J.Ne])){target=e.h;near=d;}
  }
  if(target)aim.copy(target.j[J.Ne]);
  else{
    const lane=s.plan.units[Math.min(s.sent,s.plan.units.length-1)].lane;
    aim.set(lane==='north'?0:lane==='east'?35:-35,1.46,lane==='north'?-37:-14);
  }
  const ordered=commandPost(s,m,nav,reserved,aim);
  const choices=[],guarded=!!h.shield,point=m.weapon==='pistol';
  if(!ordered)for(const post of nav.posts){
    if(nav.parent[post.i]===-1)continue;
    if(m.wounded?post.kind!=='shelter':post.kind==='shelter')continue;
    if(s.squad.some(o=>o!==m&&o.goal&&distance(post,o.goal)<1.23))continue;
    let score=nav.cost[post.i]*.21;
    if(post.kind==='open')score+=guarded?-1:6;
    if(post.kind==='window'&&!m.wounded)score+=h.hp<60?-3:2;
    if(distance(post,G.player.pos)<1.4)score+=36;
    if(!m.wounded&&reserved(s,post))score+=47;
    for(const o of s.squad)if(o!==m&&distance(post,o.h.pos)<1.55)score+=11;
    if(post===m.goal)score+=m.hitUntil>G.t?10:-2;
    if(post===m.blockedPost)score+=19;
    if(!m.wounded){
      const d=distance(post,aim);
      score+=Math.max(0,7-d)*2+Math.max(0,d-31)*.43;
      score+=Math.abs((post.x-aim.x)*.1)+rr(0,.6);
      if(guarded){
        // The point man screens the station, the automatic weapon holds
        // an offset lane behind him. Both can fight away from sandbags.
        score+=Math.abs(d-(point?13:23))*(point?.8:.54);
        if(post.kind==='window')score+=12;
        for(const peer of s.squad){
          if(peer===m||peer.kind!=='elite'||!peer.goal||peer.wounded)continue;
          const x=peer.goal.x-aim.x,z=peer.goal.z-aim.z;
          const width=Math.abs((post.x-aim.x)*z-(post.z-aim.z)*x)/Math.max(1,d);
          score+=Math.max(0,3-width)*2.5;
        }
      }
    }
    choices.push({post,score});
  }
  choices.sort((a,b)=>a.score-b.score);
  let best=Infinity,goal=ordered;
  for(const {post,score} of choices.slice(0,m.wounded?8:13)){
    const y=inHouse(post)?.15:groundY(post.x,post.z);
    let value=score;
    test.set(post.x,y+1.58,post.z);
    if(!m.wounded&&!los(test,aim))value+=mark?34:14;
    if(!los(test.setY(y+.88),aim))value-=m.wounded?8:guarded?1:5;
    for(const e of G.enemies){
      if(!e.h.alive||e.h.hidden||e.h.firstPose||distance(e.h.pos,post)>24)continue;
      if(distance(e.h.pos,post)<4)value+=14;
      if(los(test,e.h.j[J.Ne]))value+=m.wounded?9:guarded?.4:1.4;
    }
    if(value<best){best=value;goal=post;}
  }
  if(!goal)return;
  m.goal=goal;m.route=nav.path(goal);m.mark=mark;m.blockedPost=null;
  // mateYield walks a sidestepping rifleman back to his current post.
  // Never let that fallback point him through a wall at a previous post.
  m.home=null;
  m.yaw0=yawOf(test.set(aim.x-goal.x,0,aim.z-goal.z));
  m.lastStep=p.clone();m.checkStep=G.t+.93;
}

const sites=[
  // Preserve separate firing lanes around the two rope exits. Positions
  // are work areas; a soldier checks reachability and safety before use.
  [7.5,-10.5,0,-1],[-8,-10.5,0,-1],[6.5,-19,0,-1],[-7.5,-20,0,-1],
  [10,-15,1,0],[-9,-18,-1,0],[13.5,-9,1,0],[-14.5,-8,-1,0],
];
const nearby=(m,range)=>G.enemies.some(e=>e.h.alive&&!e.h.hidden&&!e.downed&&!e.h.removed&&
  distance(e.h.pos,m.h.pos)<range&&los(m.h.j[J.Hc],e.h.j[J.Ne]));
function report(s,m,event){
  s.radio?.(event,{type:m.transport,speaker:m,pos:m.h.pos});
}
function chooseWork(s,m){
  if(m.wounded||m.h.hp<68||m.mark||s.builder||G.t<(m.workAt??0)||G.t<(s.nextWork??0)||
     (s.covers?.filter(c=>c.owner==='squad').length??0)>=3)return;
  m.workAt=G.t+3;
  if(nearby(m,35)||G.t<m.hitUntil)return;
  const nav=s.yard??=mapYard(s),{index,zAt}=nav;
  if(!nav.flood(m.h.pos))return;
  let best=null,score=Infinity;
  for(const [x,z,dx,dz] of sites){
    const at=V3(x,0,z),dir=V3(dx,0,dz),i=index(x-dx,z-dz);
    if(nav.parent[i]===-1||reserved(s,at)||!canBuildCover(s,at,dir))continue;
    const goal={i,x:xAt(i),z:zAt(i),kind:'work'};
    if(s.squad.some(o=>o!==m&&o.goal&&distance(o.goal,goal)<1.5))continue;
    let cost=nav.cost[i]+rr(0,1.6);
    const lane=s.plan.units[Math.min(s.sent,s.plan.units.length-1)].lane;
    if(dx===(lane==='east'?1:lane==='west'?-1:0))cost-=7;
    if(cost<score){best={at,dir,goal,t:0,row:0};score=cost;}
  }
  if(!best)return;
  s.builder=m;m.work=best;m.goal=best.goal;m.route=nav.path(best.goal);
  m.home=null;m.lastStep=m.h.pos.clone();m.checkStep=G.t+.95;
}
function work(s,m,dt){
  const w=m.work,h=m.h;
  if(!w.cover){
    w.cover=buildCover(s,w.at,w.dir,{owner:'squad',progress:0});
    if(!w.cover){m.cancelWork();return;}
    w.sack=liftedSack();G.scene.add(w.sack);
    report(s,m,'build');
  }
  if(w.cover.dead){m.cancelWork();return;}
  w.t+=dt;
  const k=clamp(w.t/(m.role==='engineer'?1.85:2.52),0,1),phase=(k*4)%1,lift=Math.sin(phase*Math.PI)**2;
  w.cover.progress(k);
  m.duty='build';h.noWeapon=true;h.aimTarget=0;h.vel.setScalar(0);
  h.crouchT=1-.39*lift;h.aim.copy(w.dir).setY(-.41).normalize();
  h.yaw+=clamp(angDiff(h.yaw,yawOf(h.aim)),-dt*7,dt*7);
  h.grips??={L:V3(),R:V3()};
  for(const sign of [-1,1]){
    const hand=sign<0?h.grips.L:h.grips.R;
    hand.copy(h.pos).addScaledVector(w.dir,.33+.26*lift);
    hand.x-=sign*.235*w.dir.z;hand.z+=sign*.235*w.dir.x;hand.y+=.55+lift*(.23+.31*k);
  }
  w.sack.visible=phase>.04&&phase<.63;
  w.sack.position.lerpVectors(h.grips.L,h.grips.R,.5);
  w.sack.rotation.set(.19-.36*lift,yawOf(w.dir),.089*Math.sin(phase*Math.PI*2));
  if(Math.ceil(k*4-.58)>w.row){
    w.row++;
    play('step_snow',{pos:w.at,vol:.42,ref:4});
    G.fx.smoke?.(test.copy(w.at).setY(.27*w.row),{size:.45,life:.44,alpha:.3,
      color:0xd9edf1,vy:.62,grow:1.6});
  }
  if(k===1)m.cancelWork(true);
}
function rest(s,m,dt){
  const h=m.h;
  if(!m.wounded||!inHouse(h.pos))return false;
  m.shelteredAt??=G.t;
  if(G.t-m.shelteredAt<1.26||G.t<m.hitUntil+2.5||G.t<(m.lastTgtT??0)+2||nearby(m,13))return false;
  const breath=.5+.5*Math.sin((G.t-m.shelteredAt)*4.72);
  m.duty='recover';h.vel.setScalar(0);h.crouchT=1-.092*breath;h.aimTarget=0;
  h.aim.set(-Math.sin(h.yaw),-.59+.157*breath,-Math.cos(h.yaw)).normalize();
  h.hp=Math.min(m.maxHp,h.hp+dt*8.2);
  if(h.hp>=.82*m.maxHp){
    m.wounded=false;m.shelteredAt=null;m.goal=null;m.route=null;m.home=null;
    m.nextChoice=0;m.workAt=G.t+9;m.duty='cover';
    report(s,m,'recover');
  }
  return true;
}

// Retain the campaign rifle, magazine and collision ray. A reserve
// soldier fires a shorter burst and has to range the next one again.
// Ranging error holds for the burst, rather than jittering the pose.
function fireDiscipline(m){
  const fire=m.fireAt.bind(m),offset=V3(),point=V3();
  m.fireAt=(target,dt)=>{
    if(!m.burst){
      const range=target.distanceTo(m.h.j[J.Hc]);
      const marked=m.mark&&m.tgtE===m.mark;
      const specialist=m.role==='medic'||m.role==='engineer';
      // Support personnel conserve ammunition on distant contacts.
      const error=clamp((range-8)*(specialist?.022:.014),.03,.85)*(marked?.38:1);
      offset.set(rr(-error,error),rr(-error,error)*.72,rr(-error,error));
      m.burst=range<18||marked?3:specialist?1:2;
    }
    return fire(point.copy(target).add(offset),dt);
  };
}

const stepAside=(h,dt)=>moveChar(h,dt,false);
function shieldTeam(m){
  const h=m.h,auto=m.weapon==='mp5',capacity=auto?30:8;
  const target=V3(),ray=V3(),muzzle=V3();
  m.mag=capacity;m.fireT=.16;m.reloadT=0;
  // Check both the eye and the actual muzzle. A cached contact across a
  // corner, or a partner stepping across the bore, must interrupt a burst.
  m.fireAt=(neck,dt,moving=false)=>{
    target.copy(neck);target.y-=.121;
    h.aim.subVectors(target,h.j[J.SR]).normalize();
    const turn=angDiff(h.yaw,yawOf(h.aim));
    h.yaw+=clamp(turn,-8*dt,8*dt);
    h.aimTarget=m.reloadT>0?.28:1;
    if(dt<=0||m.reloadT>0||m.fireT>0||Math.abs(turn)>.15||h.aimT<.76)return;
    // The service pistol's bore sits above the palm axis. MP5 W1 is
    // already at the tip of the three-lug muzzle.
    muzzle.copy(h.j[J.W1]);
    if(!auto)muzzle.addScaledVector(h.weaponUp,.058+.0212*.95);
    ray.subVectors(target,muzzle);
    const range=ray.length();
    if(range<.35||range>(auto?42:32))return;
    ray.divideScalar(range);
    const blocked=screened(muzzle,target)||!los(muzzle,target)||G.mates.some(({h:ally})=>ally!==h&&ally.alive&&!ally.hidden&&
      !ally.firstPose&&(ally.rayTest(muzzle,ray,range)||ally.shield?.covers(target,muzzle)));
    if(blocked){
      m.fireT=.12;
      if(!moving){m.blockedPost=m.goal;m.nextChoice=0;}
      return;
    }
    const marked=m.mark&&m.tgtE===m.mark;
    // Short weapons dominate the yard. Riflemen retain a distinct role
    // against distant marksmen on the ridge beyond the forward fence.
    const falloff=clamp((range-(auto?17:13))/(auto?25:19),0,1);
    const spread=(clamp((moving?.25:.173)/range,.004,.024)+.009*falloff)*(marked?.68:1);
    if(!m.burst)m.burst=auto?(range<19||marked?5:3):1;
    shootAt(h,muzzle,target,{dmg:(auto?30:46)*(1-.35*falloff),skip:'us',spread,hitChance:(auto?.78:.86)-.12*falloff,
      snd:auto?'smg_far':'pistol_far',rate:auto?1.04:.96,vol:auto?.68:.73,
      tracer:auto?.51:.28,flash:auto?.71:.93,by:m});
    h.recoil=1;
    m.fireT=--m.burst>0?.075:auto?rr(.42,.72):rr(.28,.43);
    if(--m.mag===0){
      m.burst=0;m.reloadT=auto?1.91:1.46;
      play('magout',{pos:h.pos,vol:.47,ref:4});
    }
  };
  return (dt,moving)=>{
    if(!moving){
      h.vel.x=h.vel.z=0;
      if(!mateYield(m,dt,stepAside))moveChar(h,dt,false);
    }
    if(m.reloadT>0){
      m.reloadT=Math.max(0,m.reloadT-dt);
      if(!m.reloadT){m.mag=capacity;play('magin',{pos:h.pos,vol:.47,ref:4});}
    }
    m.fireT=Math.max(0,m.fireT-dt);
    const neck=m.pickTarget();
    if(neck&&m.tgtE&&!m.tgtE.h.hidden&&!m.tgtE.h.firstPose&&los(h.j[J.Hc],neck)){
      h.crouchT=m.reloadT>0?.96:moving?.29:.42;
      m.fireAt(neck,dt,moving);
    }else{
      m.burst=0;
      const yaw=moving?yawOf(h.vel):m.yaw0;
      h.aim.set(-Math.sin(yaw),-.12,-Math.cos(yaw)).normalize();
      h.yaw+=clamp(angDiff(h.yaw,yaw),-7*dt,7*dt);
      h.crouchT=moving?.22:.6;h.aimTarget=.5;
    }
  };
}

export function defenderAI(s,m){
  const h=m.h,elite=m.kind==='elite',defend=elite?shieldTeam(m):mateCustom(m);
  if(m.role==='gunner'||m.role==='marksman')specialistFire(m);
  else if(!elite)fireDiscipline(m);
  m.p5='defend';m.cs='crouch';m.ct=.17;m.yaw0=0;m.nextChoice=0;
  m.cancelWork=(finished=false)=>{
    if(!m.work)return;
    const w=m.work;m.work=null;s.builder=null;
    w.sack?.removeFromParent();
    if(!finished)w.cover?.dispose();
    s.nextWork=G.t+(finished?7:2);m.workAt=G.t+11;
    m.goal=null;m.route=null;h.grips=null;h.noWeapon=false;m.nextChoice=0;
    if(h.alive)m.duty='cover';
  };
  h.onHurt=(_dmg,dir)=>{
    m.cancelWork();
    m.cancelTask?.();m.helper?.cancelTask?.();
    m.hitUntil=G.t+2.7;
    m.nextChoice=Math.min(m.nextChoice,G.t+.14);
    if(!m.wounded&&h.hp>0&&h.hp<=.38*m.maxHp)report(s,m,'wounded');
    // A second hit interrupts treatment, but cannot clear the evacuation
    // order just because the first aid has already restored some health.
    m.wounded=!!m.wounded||h.hp<=.38*m.maxHp;
    m.shelteredAt=null;
    criticalWound(s,m,dir);
  };
  return dt=>{
    if(!h.alive||h.removed||s.phase==='dead'||s.phase==='victory'||m.duty==='aboard'||m.duty==='rope'||
       m.duty==='riding'||m.duty==='dismount')return;
    if(m.duty==='landing'&&(m.landTime-=dt)>0)return;
    if(performCare(s,m,dt))return;
    m.workAt??=G.t+2.4;
    h.noWeapon=false;
    const focus=G.order?.visible&&G.order.enemy?.h;
    const marked=focus?.alive&&focus.j&&!focus.sit&&!focus.hidden?G.order.enemy:null;
    if(m.work&&(marked||m.wounded||!m.goal||m.blockedPost||nearby(m,22)||
      !m.work.cover&&reserved(s,m.work.at)))m.cancelWork();
    if(!m.wounded&&h.hp<m.maxHp&&G.t>m.hitUntil+4&&G.t>(m.lastTgtT??0)+4&&
       !m.route?.length&&!nearby(m,22))h.hp=Math.min(m.maxHp,h.hp+dt*4.2);
    const advancing=m.route?.length;
    if(!m.work&&!m.wounded&&!advancing&&m.goal&&G.t>=(m.yieldAt??0)){
      m.yieldAt=G.t+.36;
      if(reserved(s,h.pos)){m.nextChoice=0;m.workAt=G.t+1.8;}
    }
    if(!elite&&!m.temporary&&!s.command&&!m.work&&!marked&&!advancing&&m.goal)chooseWork(s,m);
    const follow=!s.relief&&s.command?.id==='follow'&&!m.wounded;
    const moved=follow&&m.followFrom&&distance(m.followFrom,G.player.pos)>1.3&&G.t>=m.nextChoice;
    if(!m.work&&(!m.goal||moved||m.mark!==marked||m.wounded&&m.goal.kind!=='shelter'||
      G.t>=m.nextChoice&&(!advancing||m.hitUntil>G.t||m.blockedPost))){
      destination(s,m,marked);
      m.nextChoice=G.t+(follow?.62:elite?rr(1.35,2.25):rr(2.1,3.75));
    }
    const p=h.pos;
    while(m.route?.length&&distance(p,m.route[0])<.125)m.route.shift();
    const wp=m.route?.[0];
    if(!wp){
      if(m.work){work(s,m,dt);return;}
      if(rest(s,m,dt))return;
      m.duty=m.wounded&&inHouse(p)?'shelter':'cover';
      defend(dt);return;
    }
    m.duty=m.wounded?'wounded':'move';
    if(!elite&&!m.wounded&&mateMelee(m,dt)){moveChar(h,dt,false);return;}
    if(G.t>m.checkStep){
      if(distance(p,m.lastStep)<.45){m.blockedPost=m.goal;m.nextChoice=0;}
      m.lastStep.copy(p);m.checkStep=G.t+.93;
    }
    const d=distance(p,wp);
    const speed=Math.min(m.wounded?3.35:elite&&m.tgtE?3.16:4.52,d/Math.max(.001,dt));
    h.vel.x=(wp.x-p.x)*speed/d;h.vel.z=(wp.z-p.z)*speed/d;
    if(elite){defend(dt,true);moveChar(h,dt,false);return;}
    h.crouchT=m.wounded?.87:.24;h.aimTarget=.31;
    h.aim.set(h.vel.x,-.27,h.vel.z).normalize();
    h.yaw+=clamp(angDiff(h.yaw,yawOf(h.aim)),-dt*7,dt*7);
    moveChar(h,dt,false);
  };
}
