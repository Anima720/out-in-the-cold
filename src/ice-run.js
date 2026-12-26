import { G, THREE as T, clamp, smooth, damp } from './core.js';
import { input, key, hit, clearInput } from './input.js';
import { P, mount } from './player.js';
import { HUD } from './hud.js';
import { roadRadio } from './road-radio.js';
import { D, say } from './director.js';
import { loop, play, musicMode } from './audio.js';
import { spawnInterceptor } from './ice-interceptor.js';
import { explodeAt, hindMesh } from './vehicles.js';
import { roadRig } from './motor-vehicles.js';
import { releaseRig } from './motor-kit.js';
import { HR } from './humans.js';
import { makeAvatar } from './avatars.js';
import { WP } from './weapon.js';
import { PURSUIT, IceSled } from './ice-pursuit.js';
import { flyHind, hindAttack } from './ice-pursuit-air.js';
import { buildIceValley } from './ice-valley.js';
import { stageIceRoad } from './ice-obstacles.js';
import { COURSE, WINTER_END, NARROWS, winterRide, steerRide, guide, crossHazard } from './ice-course.js';

const vec=(x,y,z)=>new T.Vector3(x,y,z);
const LANES=[-1,0,1];
function gunHint(event,d){
  if(WP.overheated)return '重机枪过热　·　松开扳机冷却';
  const ahead=Math.cos(P.yaw);
  if(ahead<.57&&event&&!event.blown&&event.h.at-d<119)return '按 R 转回车头　·　'+guide(event.h);
  if(ahead<.65)return '';
  if(event?.h.type==='barricade'&&!event.blown&&event.h.at-d<128)return '';
  for(const v of G.sleds){
    if(!v.event||v.dead||v.retreat||v.pos.z< -2||v.pos.z>21)continue;
    return (v.side===1?'右后方　':'左后方　')+(v.kind==='suv'?'越野车　·　瞄准车轮':'雪地摩托逼近');
  }
  return '';
}
function iceDash(r){
  const ui=r.ui;
  ui.innerHTML=`<div class="ice-run" hidden>
    <section class="ice-gauge"><div><b>卡车</b><em></em><small>耐久</small></div><i><u></u></i>
    <div><small>北岸</small><span></span><small class="ice-speed"></small></div></section>
    <section class="ice-nav"><div><b></b><span></span></div>
      <div class="ice-lanes"><i></i><i></i><i></i></div>
      <div><kbd>A</kbd><strong></strong><kbd>D</kbd></div></section>
    <div class="ice-tutorial"><kbd>A</kbd><kbd>D</kbd> 指挥换道　　<kbd>左键</kbd> 点射　　<kbd>R</kbd> 转回车头</div>
  </div><div class="road-skip"><kbd>空格</kbd> 跳过</div>`;
  const panel=ui.querySelector('.ice-run'),skip=ui.querySelector('.road-skip');
  const text=q=>ui.querySelector(q);
  const health=text('.ice-gauge em'),bar=text('.ice-gauge u'),range=text('.ice-gauge span'),speed=text('.ice-speed'),
    name=text('.ice-nav b'),road=text('.ice-nav span'),action=text('.ice-nav strong'),tutorial=text('.ice-tutorial');
  const lines=[...ui.querySelectorAll('.ice-lanes i')];
  let stamp='',time=0;
  function render(ride,d,event,dt){
    time+=dt;
    if(stamp&&time<.047)return;
    time=0;
    const h=event?.h,show=h&&h.at-d<=157&&!event.blown;
    const hp=Math.ceil(ride.hp);
    health.textContent=hp;bar.style.transform='scaleX('+ride.hp/100+')';
    panel.classList.toggle('critical',hp<35);
    range.textContent=Math.ceil(Math.max(0,WINTER_END-d))+' m';speed.textContent=Math.round(G.v*3.6)+' km/h';
    name.textContent=show?h.name:'冬季便道';
    road.textContent=show?Math.max(0,Math.ceil(h.at-d))+' m':ride.lane===0?'中线':ride.lane<0?'左线':'右线';
    action.textContent=show?guide(h):event?.blown?'通行':'指挥换道';
    if(r.elapsed>10.4){
      const hint=gunHint(event,d);
      tutorial.hidden=!hint;
      if(hint&&tutorial.textContent!==hint)tutorial.textContent=hint;
    }
    const id=(show?h.at:0)+'_'+ride.lane;
    if(id===stamp)return;
    stamp=id;
    for(const l of LANES){
      const cell=lines[l+1];
      cell.className=show&&h.lanes.includes(l)?h.type==='supply'?'repair':'unsafe':'';
      cell.classList.toggle('chosen',l===ride.lane);
    }
  }
  return {render,show(on){panel.hidden=!on;skip.hidden=on;}};
}

function movie(r){
  const cam=G.camera;
  const shot=(eye,target,fov)=>{cam.position.copy(eye);cam.lookAt(target);
    cam.fov=cam.aspect<.95?Math.min(100,360/Math.PI*Math.atan(Math.tan(fov*Math.PI/360)*.95/cam.aspect)):fov;
    cam.updateProjectionMatrix();
  };
  if(r.phase==='rollout'){
    const u=smooth(r.elapsed/4.31);
    if(u<.59)shot(vec(-5.1-u*7,1.08+u*3,-7.72+u*12.58),vec(.54,1.72,.05),57);
    else {
      const zoom=smooth((u-.59)/.41);
      shot(vec(1.96-zoom*1.29,6.1-zoom*.59,4.37-zoom*1.03),vec(.14,4.21,-2.76-zoom*6),63);
    }
  }else if(r.phase==='ridge'){
    // Approach behind the braking truck, follow its tyre tracks to the
    // broken ramp, then find the relay above the footpath.
    const u=smooth(r.elapsed/2.47),v=smooth((r.elapsed-2.28)/2.54);
    const x=r.ride.x;
    const eye=vec(x+5.72,3.51,6.93).lerp(vec(10.8,9.2,3.5),u).lerp(vec(4.8,7.6,3.3),v);
    const target=vec(x-3.21,2.51,-7).lerp(vec(-29,2.5,-40),u).lerp(vec(-43,23.4,-57),v);
    shot(eye,target,57-u*15+v*5);
  }
}
export function startIce(r,k){
  const half=k===41,ride=r.ride=winterRide(half);
  const [a,b]=r.crew,truck=r.truck,radio=roadRadio(r,half);
  G.s=ride.start;G.v=G.vTarget=half?22:17;G.vRate=4.8;
  const valley=buildIceValley(r.root),obstacles=stageIceRoad(r.root,G.s),dash=iceDash(r);
  const idle=loop('train',{vol:.34,rate:.81}),wind=loop('wind',{vol:.12,rate:1.51});
  let action=PURSUIT.findIndex(e=>e.at>G.s),slow=0,damper=0,notice='',hind=null;
  let spray=0,burst=0,steam=false,brokenTower=false;
  const cars=[];
  // Bake both high-poly templates and their GPU programs behind the stage
  // banner. Do not create actors, engine sounds or collision until the cue.
  let reserve=null;
  r.warmPursuit=visit=>{
    hindMesh().traverse(visit);
    reserve??=roadRig('suv');
    reserve.group.traverse(visit);
    // At checkpoint 41 the first visible passenger is 35 m away. Include
    // the dormant instanced weapon and the enemy's close-range clothing.
    for(const mesh of HR.f.ru.weapons)visit(mesh);
    const sample=makeAvatar(0,'ru','');
    if(sample){sample.mesh.traverse(visit);sample.dispose();}
  };
  r.dispose=()=>{
    idle.stop();wind.stop();for(const c of cars)c.dispose();
    if(reserve)releaseRig(reserve);
    obstacles.dispose();valley.dispose();
  };
  function position(){
    truck.drive(ride.x,G.s,clamp(ride.vx/9,-1,1),r.time);
    r.moveGun();
  }
  function damage(amt){
    if(r.phase!=='chase'||!P.alive)return;
    ride.hp=Math.max(0,ride.hp-amt);damper=.25;
    if(ride.hp<=0&&!P.god){
      play('explosion',{vol:1,rev:.41});G.stats.deaths++;
      D.fail('卡车失去了动力。','点按 A 或 D 换一道。瞄准橙色油桶能提前清掉路障，绿色抢修箱恢复 18 点耐久。');
    }
  }
  function start(){
    r.step('chase');G.vTarget=23;dash.show(true);
    P.enabled=true;P.lockLook=P.shield=false;
    HUD.root.classList.remove('letterbox');HUD.show(true);clearInput();
    HUD.objective(half?'冲出峡口，沿三闪灯突围':'越过冰河，抵达北岸');
    if(!half)HUD.locCard(['冰河急行','冬季便道　/　07:16','“睡魔” 军士长　·　Metal 0-1','“弃于寒冬” · 第五部分']);
    musicMode('turret');
  }
  function cut(on){
    P.enabled=false;P.lockLook=P.shield=true;dash.show(false);
    HUD.setMarker(null);HUD.objective(null);HUD.setPrompt(null);
    HUD.show(false);HUD.root.classList.add('letterbox');clearInput();r.step(on);
  }
  r.placeCamera=()=>movie(r);
  a.noCrowd=b.noCrowd=true;
  a.custom=()=>truck.seat(a.h,true);b.custom=()=>truck.seat(b.h,false);
  position();a.custom();b.custom();
  P.canMount=false;mount();P.canDismount=false;
  P.pitch=-.079;P.yaw=0;
  HUD.root.classList.add('on-ice');
  if(half)start();else{cut('rollout');musicMode('bridge');}
  function encounter(e){
    const {kind,side,line}=e;
    if(line)say(line,.27,()=>r.phase==='chase'&&G.s<e.at+67);
    switch(kind){
      case 'sled':new IceSled(e);break;
      case 'hind':hind=flyHind();break;
      case 'blast':explodeAt(vec(side*12.2,1.62,-45),1.51,8,0,{wind:1});break;
      case 'steam':steam=true;break;
      case 'suv':cars.push(spawnInterceptor(side,damage,e,reserve));reserve=null;break;
    }
  }
  r.update=dt=>{
    const d=G.s+G.v*dt;
    if(r.phase==='rollout'&&(r.elapsed>=4.24||hit('Space')))start();
    if(r.phase==='chase'){
      // Capture taps even if the key went up between two rendered frames.
      const axis=Number(key('KeyD')||hit('KeyD'))-Number(key('KeyA')||hit('KeyA'));
      steerRide(ride,axis,dt);
      if(hit('KeyR')){P.yaw=0;P.pitch=-.069;input.mdx=input.mdy=0;}
      if(d>=NARROWS&&D.ck===40){
        D.ck=41;G.saveCk?.(41);musicMode('fight');
        HUD.toast('峡口　·　已保存检查点');
        HUD.objective('突破最后的封锁线');
      }
      while(action>=0&&action<PURSUIT.length&&PURSUIT[action].at<=d)encounter(PURSUIT[action++]);
      for(let i=cars.length-1;i>=0;i--){
        const c=cars[i];c.update(dt,d,ride.x);
        if(c.finished){c.dispose();cars.splice(i,1);}
      }
      hindAttack(hind,ride,d,dt);
      slow=Math.max(0,slow-dt);
      G.vTarget=slow>0?13.4:d>2670?21:d>1880?26:23.2;
      G.vRate=slow>0?12.2:4.41;
      const event=obstacles.at(COURSE[ride.next]);
      radio.chase(d,event);
      dash.render(ride,d,event,dt);
      if(event){
        const h=event.h,z=d-h.at;
        if(z>=-152&&!event.blown&&event.box){
          HUD.setMarker(event.marker,'油桶');
          if(notice!==h.name){
            notice=h.name;
            if(h.type==='barricade')HUD.toast('全线封路　·　朝橙色油桶连续射击');
          }
        }else HUD.setMarker(null);
        if(h.type==='pylon'&&z>=-91&&!brokenTower){
          brokenTower=true;
          explodeAt(vec(12,.51,z+2),1.5,6,0,{wind:1});
          play('crash_big',{vol:.99,ref:32,pos:vec(5,1.1,z)});
        }
        if(z>=-4.41){
          const result=crossHazard(ride,h,event.blown);
          if(result==='impact'){
            obstacles.collision(event);
            slow=1.21;P.addShake(.97);play('crash',{vol:1,rev:.37});
            damage(h.cost);radio.accident();HUD.toast('车体受损　−'+h.cost);
          }else if(h.at===1300&&event.blown){
            radio.clear();
          }else if(result==='repair'){
            event.body.visible=false;
            play('ui',{vol:.58,rate:1.41});
            HUD.toast('抢修箱　·　耐久已恢复');
          }
          HUD.setMarker(null);ride.next++;
        }
      }
      if(d>=WINTER_END&&G.state==='play'){
        cut('ridge');G.vTarget=0;G.vRate=10.83;
        musicMode('p5calm');
        play('screech',{vol:.34,rate:.86});
      }
    }else if(r.phase==='ridge'){
      const t=r.elapsed;
      P.yaw=damp(Math.atan2(Math.sin(P.yaw),Math.cos(P.yaw)),0,3.8,dt);
      P.pitch=damp(P.pitch,-.057,5,dt);
      if(t>=.42&&!r.stop){
        r.stop=true;
        say('ICE_WALK',.81,()=>r.phase==='ridge');
        HUD.locCard(['冰路尽头','北岸林线　/　07:19','前方坡道已断　·　转入林间小径']);
      }
      if(t>=4.49&&!r.blend){r.blend=true;HUD.fade(1,.72);}
      if(t>5.35||hit('Space')){r.advance();return;}
    }
    position();
    valley.update(d,dt);obstacles.update(d,r.time,dt);
    damper=Math.max(0,damper-dt);
    idle.setRate(.51+G.v*.02);idle.setVol(.18+G.v*.007);wind.setVol(G.v*.006);
    spray-=dt;
    if(spray<0&&G.v>2){
      spray=.051;
      for(const side of [-1,1])G.fx.smoke(vec(ride.x+side*1.33,.16,2.42),{size:.61,grow:1.08,life:.63,color:0xcbe3ef,alpha:.39,vy:.52,wind:1});
    }
    burst-=dt;
    if(burst<=0){
      burst=.065;
      if(steam&&d>1710&&d<1842)G.fx.smoke(vec(-3,10.7,d-1810),{size:1.84,grow:5.9,life:2.24,color:0xdbecf1,alpha:.45,vy:-2.55,wind:1});
      if(ride.hp<45||r.phase==='ridge')G.fx.smoke(vec(ride.x-1.15,2.31,-3.17),{size:.65,grow:1.82,life:1.34,color:0x423a32,alpha:.4,vy:1.7,wind:1});
    }
    if(P.mounted&&r.phase==='chase')P.roll=damp(P.roll,-ride.vx*.0034+damper*.05,14,dt);
  };
}
