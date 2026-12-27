import { G, THREE as T, clamp, smooth, rr } from './core.js';
import { input, key, hit, clearInput } from './input.js';
import { P, resetPlayer } from './player.js';
import { WP } from './weapon.js';
import { HUD } from './hud.js';
import { D, say } from './director.js';
import { loop, play, musicMode } from './audio.js';
import { Raider, placeMate, goMate } from './raider.js';
import { addBox } from './physics.js';
import { explodeAt } from './vehicles.js';
import { southGround, buildSouthBank, ROAD_NOTE, ROAD_SWITCH, ROAD_TRUCK } from './south-bank.js';

const v=(x,y,z)=>new T.Vector3(x,y,z);
const distance=([x,z])=>Math.hypot(P.pos.x-x,P.pos.z-z);
const target=([x,z],h=1.38)=>v(x,southGround(x,z)+h,z);
const feet=(x,z)=>v(x,southGround(x,z)+.03,z);
const cover=rows=>rows.flatMap((row,tier)=>row.map(([x,z])=>({x,z,tier,used:null})));
const live=e=>e.h.alive&&!e.h.hidden;
const initialPosts=[
  [[-6.4,13.88],[-2.7,6.17],[1.85,4.16],[6.41,14.8],[6.78,.01],[-9.84,15.21],[.12,9.6]],
  [[-5.4,18.99],[-.37,23.29],[-1.23,12.23],[4.98,13.3],[7.7,20.81],[-8.78,20.16]],
];
const winchPosts=[
  [[-4.93,-7.11],[.95,-10.11],[-4.66,-16.12],[2.62,-13.1],[-6.65,-14.1],[7.61,-18.5]],
  [[-4.52,-.45],[5.79,.05],[-1.64,-6.12],[.23,-7.43],[3.12,-2.6],[9.75,-2.88]],
];
const rearPosts=[
  [[-2.69,6.06],[1.08,3.89],[7.2,3.55],[3.81,1.8],[-5.24,3.27]],
  [[.17,-6.86],[4.22,-7.23],[8.24,-3.65],[2.35,-10.91],[3.71,-14.17]],
];
function send(group,spots) {
  const c=cover(spots);
  return group.map(([x,z,wk='ak'])=>new Raider(x,z,{cover:c,maxTier:spots.length-1,wk,noDown:true}));
}
function order(text,p,label){
  HUD.objective(text);
  HUD.setMarker(p?target(p):null,label);
}
const winchOrder=()=>order('靠近黄柄，按住 F 打开南闸',ROAD_SWITCH,'黄柄');
function camera(eye,focus,fov){
  const cam=G.camera;
  cam.position.copy(eye);cam.lookAt(focus);cam.fov=fov;cam.updateProjectionMatrix();
}
function letterbox(on){
  P.enabled=!on;P.lockLook=WP.hidden=on;P.shield=on;
  HUD.show(!on);HUD.root.classList.toggle('letterbox',on);
  clearInput();
}
function cinematic(r){
  if(r.phase==='arrival'){
    const u=smooth(r.elapsed/4.8);
    const eye=v(-1.1,7.3,51.88).lerp(v(-7.78,10.3,43.45),u);
    const look=target([-1.74,48.6],1.88).lerp(v(-25.88,8.4,27.8),smooth((u-.12)/.67));
    camera(eye,look,45+u*22);
  }else if(r.phase==='escape'){
    const u=smooth(r.elapsed/4.54);
    if(r.elapsed<2.2){
      const eye=v(2.36,2.89,-38.95).lerp(v(3.78,2.66,-38.64),u*1.8);
      camera(eye,v(-.27,2.37,-36.64),48);
    }else{
      const z=r.truck.group.position.z;
      camera(v(-3.75,1.21+2*u,-42.41-u*5.6),v(.15,1.76,z-1),61);
    }
  }
}
function damageLoad(){
  const p=v(-2.1,.44,11);
  play('crash',{pos:p,vol:1,ref:14});G.fx.splash(p,.59);
  P.addShake(.36);
  if(Math.abs(P.pos.x+2.1)<2.94&&Math.abs(P.pos.z-11)<1.39){
    P.pos.z=P.pos.z<11?9.52:12.48;P.damage(31,p);
  }
  for(const e of G.enemies){
    const pos=e.h.pos;
    if(live(e)&&Math.abs(pos.x+2.1)<3.6&&Math.abs(pos.z-11)<2.35)
      e.h.hurt(230,v(.14,-.61,-.77),'torso',null,{force:9});
  }
}
export function startBank(r,k){
  const set=buildSouthBank(r.root);
  const [a,b]=r.crew,ck=k===31, truck=r.truck;
  truck.group.position.set(0,0,-34.08);truck.group.rotation.set(0,0,0);
  r.moveGun();
  addBox(-1.37,.02,-38.49,1.37,2.68,-35.44,'metal');
  addBox(-1.36,.03,-35.44,1.36,3.53,-30.35,'metal');
  resetPlayer(ck?feet(8.21,-6.43):feet(.8,55.2),ck?.15:-.037);
  P.pitch=ck?-.07:-.15;
  placeMate(a,ck?3.61:-1.73,ck?-6.19:51.72);
  placeMate(b,ck?4.42:3.11,ck?-1.82:53.11);
  if(ck){a.p5=b.p5='defend';a.yaw0=-.35;b.yaw0=1.6;}
  r.lever=0;r.open=0;r.hold=0;
  r.ui.innerHTML=`<section class="bank-slip" hidden><small>十四号道岔　/　夜班交接　06:19</small>
    <strong>南闸，留给最后一班车</strong>
    <p>马卡洛夫的人封了桥，在闸外停了辆带机枪的卡车。我们把机房西门撬开了。</p>
    <p>扳下黄柄，别松手。沿冰面认三闪灯，过峡口就是北岸雷达站。</p>
    <em>别交出值班表。让这场仗停下吧。　—— 维修班</em>
    <span><kbd>F</kbd> 收起</span></section>
    <div class="bank-status" hidden><span></span><b></b><i></i></div>
    <div class="road-skip" hidden><kbd>空格</kbd> 跳过</div>`;
  const slip=r.ui.querySelector('.bank-slip'),status=r.ui.querySelector('.bank-status');
  const skip=r.ui.querySelector('.road-skip');
  const note=r.ui.querySelector('.bank-status span'),num=status.querySelector('b'),bar=status.querySelector('i');
  const motor=loop('hoist',{vol:0,pos:v(10,1,-10),ref:8,rate:.83});
  const diesel=loop('train',{vol:0,pos:v(0,1,-36),ref:10,rate:.74});
  const fire=v(-18.61,2.55,34.51),fire2=v(-17.64,2.76,33.6);
  const wreckFire=loop('blaze',{vol:.74,pos:fire,ref:11,rate:.94});
  r.dispose=()=>{motor.stop();diesel.stop();wreckFire.stop();set.dispose();};
  r.placeCamera=()=>cinematic(r);
  let latch=-1,smokeAt=0,lastNumber=-1,defenders=[];
  const truckGuard=()=>defenders.find(e=>live(e)&&distanceToTruck(e)<9.3);
  const load=set.cable;
  load.hit.roadTarget=()=>{
    if(latch>=0)return false;
    latch=0;load.hit.enabled=false;load.pin.visible=false;
    G.fx.flash(v(-2.1,5.3,11),0xffbf68,11,7,.18);
    play('metal',{vol:.9,pos:v(-2.1,5.3,11),ref:12});
    return true;
  };
  for(const t of set.tanks){
    t.body.roadTarget=()=>{
      if(!t.body.enabled)return false;
      t.body.enabled=t.group.visible=false;
      explodeAt(t.pos,1,7.75,82);return true;
    };
  }
  function enterRoad(){
    r.step('locate');letterbox(false);
    say('BANK_PAPER',.64,()=>r.phase==='locate');
    skip.hidden=true;HUD.fade(0,.46);
    HUD.locCard(['桥下余火','南岸抢修道　/　06:27','“睡魔” 军士长　·　Metal 0-1','“弃于寒冬” · 第四部分']);
    order('顺着三闪灯，查看维修班的交接单',ROAD_NOTE,'值班夹');
    goMate(a,[[-3.62,42.2],[-3.14,32.13]],'idle',4.07);
    goMate(b,[[3.87,41.2],[1.03,32.51]],'idle',4.18);
  }
  function assault(){
    slip.hidden=true;P.lockLook=P.shield=false;WP.hidden=false;P.enabled=true;clearInput();
    r.step('approach');
    order('突破封锁，进入右侧的南闸机房',ROAD_SWITCH,'卷扬机');
    send([[-3.12,10.87],[-.83,11.38,'ak12'],[6.76,9.5,'smg'],[-10.2,9.31],[3.03,2.38,'ak12'],[1.54,3.21,'svd']],initialPosts);
    goMate(a,[[-3.88,25.63],[-3.46,21.99]],'defend',5.1);
    goMate(b,[[3.68,24.46],[4.57,20.42]],'defend',4.9);
    if(!r.readNote)say('BANK_ROUTE',.04,()=>r.phase==='approach');
    say('P1_SAND_03',.3,()=>r.phase==='approach'&&G.enemies.some(live));musicMode('p2fight');
  }
  function activate(){
    r.step('winch');r.hold=0;
    say('BANK_HANDLE',.16,()=>r.phase==='winch'&&!r.hold);
    D.ck=31;G.saveCk?.(31);
    winchOrder();
    goMate(a,[[-2.38,-3.86],[2.88,-6.3]],'defend',4.6);
    goMate(b,[[4.01,-2.55]],'defend',4.31);
  }
  function hold(label,need,dt,fn){
    r.hold=key('KeyF')?r.hold+dt:0;
    HUD.setHold(r.hold/need);
    if(r.hold<need)return '按住 <kbd>F</kbd> '+label;
    // Finishing the lever must not also pick up a rifle at the player's feet.
    input.down.delete('KeyF');HUD.setHold(null);r.hold=0;fn();
    return null;
  }
  function startWinch(){
    r.step('lift');r.lever=1;
    say('BANK_LIFT',.15,()=>r.phase==='lift'&&r.elapsed<3);
    status.hidden=false;note.textContent='南闸　/　起升中';
    HUD.setMarker(null);HUD.objective('掩护南闸，挡住沿抢修道追来的敌人');
    motor.setVol(.29);musicMode('fight');
    play('breaker',{pos:target(ROAD_SWITCH),vol:.79});
    a.yaw0=b.yaw0=Math.PI;
    goMate(a,[[2.65,-6.29],[1.11,-10.44]],'defend',4.7);
    goMate(b,[[4.36,-3.46],[3.56,-.34]],'defend',4.64);
    send([[1.39,22.41,'smg'],[-2.58,19.22],[5.22,20.41],[-7.46,19.21,'ak12']],rearPosts);
  }
  function through(){
    r.step('board');say('BANK_GONE',.11,()=>r.phase==='board');motor.setVol(.063);status.hidden=true;
    order('夺取闸外的武装卡车，沿冰面去雷达站',ROAD_TRUCK,'车尾');
    if(r.guard)HUD.setMarker(r.guard.h.pos,'守卫');
    a.yaw0=b.yaw0=0;
    goMate(a,[[-1.68,-16.3],[-1.77,-24.41],[-2.53,-30.72],[-2.17,-35.17]],'defend',5.57);
    goMate(b,[[3.63,-13.5],[.32,-17.26],[2.71,-23.61],[2.61,-29.53],[2.32,-35.51]],'defend',5.2);
    diesel.setVol(.12);
  }
  function leaveBank(){
    r.step('escape');letterbox(true);skip.hidden=false;
    say('BANK_START',.13,()=>r.phase==='escape');
    HUD.objective(null);HUD.setMarker(null);
    musicMode('bridge');diesel.setVol(.48);
    for(const [i,m] of r.crew.entries()){
      m.noCrowd=true;m.custom=()=>truck.seat(m.h,!i);
    }
    for(const e of G.enemies)e.active=false;
  }
  if(ck){
    r.step('winch');say('BANK_HANDLE',.38,()=>r.phase==='winch');winchOrder();
    musicMode('p5calm');
  }else{
    r.step('arrival');letterbox(true);skip.hidden=false;musicMode('p5calm');
  }
  r.update=dt=>{
    const t=r.elapsed;
    let prompt=null;
    if(P.pos.z>-13)G.fx.embers?.feed(fire,1.46,false);
    if(smokeAt<=r.time&&P.pos.z>-13){
      smokeAt=r.time+.07;
      const loc=Math.random()<.7?fire:fire2;
      G.fx.smoke(loc,{size:rr(1.85,3.14),grow:5,life:rr(3,4.6),color:0x302a28,alpha:.39,vy:rr(3.3,5.33)});
      G.fx.add.spawn(loc.x+rr(-1.04,1.16),loc.y-.49,loc.z+rr(-.6,.51),.6,rr(1.65,3.62),.38,{life:.48,size:rr(.74,2.28),c:[1,.37,.057],alpha:.94});
    }
    if(latch>=0&&latch<.63){
      latch+=dt;load.lower(clamp((latch/.63)**2,0,1));
      if(latch>=.63)damageLoad();
    }
    if(r.phase==='arrival'){
      if(!r.blast&&t>2.58){
        r.blast=true;explodeAt(fire.clone(),1.78,9,0);
      }
      if(t>=4.82||hit('Space'))enterRoad();
    }else if(r.phase==='locate'){
      const near=distance(ROAD_NOTE)<=2.44;
      if(near)prompt='<kbd>F</kbd> 查看交接单';
      if(near&&hit('KeyF')){
        r.step('read');r.readNote=true;
        say('BANK_ROUTE',.1,()=>r.phase==='read'||r.phase==='approach');
        say('BANK_TRUST',.42,()=>r.phase==='read');
        HUD.objective(null);HUD.setMarker(null);
        slip.hidden=false;P.enabled=false;P.lockLook=P.shield=WP.hidden=true;
        P.vel.set(0,0,0);play('rustle',{vol:.52});
      }else if(P.pos.z<25.4){
        HUD.toast('维修班的路标指向南闸机房　·　冰道通往雷达站');assault();
      }
    }else if(r.phase==='read'){
      if(t>.19&&(hit('KeyF')||hit('Space')||hit('Enter')))assault();
    }else if(r.phase==='approach'){
      if(!r.pinTip&&t>2.4&&P.pos.z>13&&latch<0){
        r.pinTip=true;say('BANK_PIN',.1,()=>r.phase==='approach'&&latch<0&&P.pos.z>14);HUD.toast('击中吊架的橙色锁销，可放下钢管封路');
      }
      if(P.pos.z<14.9||!G.enemies.some(live)){
        r.step('cross');
        send([[-5.6,-13.5,'ak12'],[.33,-13.5],[4.16,-14.4,'smg'],[-3.91,-4.36],[.86,-3.16,'pkm']],winchPosts);
        goMate(a,[[-3.41,16.72],[-6.2,10],[-5.44,4.16]],'defend',4.4);
        goMate(b,[[3.02,10.42],[4.15,4.41]],'defend',4.4);
      }
    }else if(r.phase==='cross'){
      if(P.pos.z<1.4||distance(ROAD_SWITCH)<9.7)activate();
    }else if(r.phase==='winch'){
      if(distance(ROAD_SWITCH)<2.06&&P.pos.z>-10.22){
        prompt=hold('扳下黄柄',1.15,dt,startWinch);
        r.lever=r.phase==='winch'?r.hold/1.15:1;
      }else{
        r.hold=r.lever=0;HUD.setHold(null);
      }
    }else if(r.phase==='lift'){
      const seconds=26;
      r.open=clamp(t/seconds,0,1);set.raise(r.open);
      if(!r.flank&&t>7){
        r.flank=true;
        say('BANK_REAR',.1,()=>r.phase==='lift'&&r.elapsed<11);
        send([[-11.8,19,'svd'],[6.29,19.43,'ak12'],[1.29,17,'smg']],rearPosts);
      }
      if(!r.urge&&t>16.5){
        r.urge=true;say('BANK_STALL',.1,()=>r.phase==='lift'&&r.elapsed<22);
      }
      if(!r.front&&t>10.2){
        r.front=true;
        defenders=send([[-4.02,-39.2,'ak12'],[3.09,-40.42,'smg'],[-2.63,-34.71]],[
          [[-2.67,-28.24],[1.45,-28.52],[4.42,-30.02],[-5.15,-28.24]],
          [[-3.22,-23.62],[1.12,-25.89],[3.22,-23.51]]]);
        HUD.toast('闸外有守卫　·　注意正面');
      }
      const value=Math.floor(r.open*100);
      if(lastNumber!==value){lastNumber=value;num.textContent=value+'%';bar.style.transform=`scaleX(${r.open})`;}
      // A soldier fits under the rising shutter well before the truck does.
      if(!r.outside&&P.pos.z<-22.31){
        r.outside=true;note.textContent='南闸全开后上车';
      }
      if(r.outside){
        const guard=truckGuard();
        if(guard!==r.guard){r.guard=guard;HUD.setMarker(guard?.h.pos,'守卫');}
      }
      if(r.open>=1)through();
    }else if(r.phase==='board'){
      const near=distance(ROAD_TRUCK)<3.15;
      const guard=truckGuard();
      if(guard&&(r.outside||near||t>16))HUD.setMarker(guard.h.pos,'守卫');
      else HUD.setMarker(target(ROAD_TRUCK),'车尾');
      if(near&&!guard)prompt=hold('攀上车斗，接管重机枪',.78,dt,leaveBank);
      else{
        if(near)prompt='先解决卡车旁的守卫';
        r.hold=0;HUD.setHold(null);
      }
    }else if(r.phase==='escape'){
      const d=Math.max(0,t-2.12);
      truck.drive(0,d*d*1.15,0,t);
      truck.group.position.z=-34.08-d*d*1.15;r.moveGun();
      diesel.setRate(.72+.24*d);
      if(t>=3.97&&!r.cut){r.cut=true;HUD.fade(1,.54);}
      if(t>=4.58||hit('Space')){r.advance();return;}
    }
    // Decide after transitions so closing the slip releases F on this frame.
    const blocked=r.phase==='arrival'||r.phase==='read'||r.phase==='escape';
    G.otherPrompt=blocked||!!prompt;
    HUD.setPrompt(blocked?null:prompt||G.pickPrompt||null);
    set.refresh(P.pos,r.time,r.lever);
  };
  set.refresh(P.pos,0,0);
}
function distanceToTruck(e){
  return Math.hypot(e.h.pos.x,e.h.pos.z+34);
}
