// The driver's lane order and the gunner's actual sight are independent.
// Keep both in truck coordinates, even when the turret is looking astern.
import { G, THREE as T } from './core.js';
import { WINTER_END, TRACK } from './ice-course.js';

const LANES=[-1,0,1];
const names=['左道','中道','右道'];

export function laneOrder(h,lane,overheated=false,held=0,crossing=false){
  if(!h)return {key:'',action:'指挥换道',state:''};
  if(h.type==='barricade')return overheated?
    {key:'',action:'等待机枪冷却',state:'block'}:{key:'左键',action:'击爆油桶',state:'block'};
  const repair=h.type==='supply';
  const goal=repair?h.lanes[0]:LANES.find(l=>!h.lanes.includes(l));
  const delta=goal-lane;
  // Holding a direction repeats after 0.48 s. Warn as soon as the middle
  // lane is selected, before the truck has physically finished steering.
  if(!delta&&goal===0&&held)return {key:'',action:held>0?'松开 D 键':'松开 A 键',state:'turn'};
  if(!delta&&crossing)return {key:'',action:'正在驶入'+names[goal+1],state:'turn'};
  if(!delta)return {key:'',action:repair?'保持车道取补给':'保持'+names[lane+1],state:repair?'repair':'safe'};
  const key=delta>0?'D':'A';
  return {key,hold:Math.abs(delta)>1||Math.sign(delta)===held,action:'换至'+names[goal+1],state:repair?'repair':'turn'};
}

// Project after recoil and steering, using the current camera. Suppress
// targets behind the gun, beneath the receiver or beyond the side panels.
// Never clamp an off-screen barrel onto an unrelated enemy or the driver.
export function drumCue(point,camera,target,metres,required){
  if(metres>157||metres<(required?7:18))return false;
  point.copy(target).project(camera);
  if(!(point.z>=-1&&point.z<=1&&Math.abs(point.x)<.6&&point.y>-.48&&point.y<.55))return false;
  const x=point.x*.5,y=.5-point.y*.5;
  if(y<.55&&Math.abs(x)>(camera.aspect<1.25?.095:.162))return false;
  if(y<.44&&camera.aspect<.88)return false;
  if(y>.538&&Math.abs(x)<.17)return false;
  // Leave a clear ring around the centre of the iron sight. Aim at the
  // actual barrels below the chevron, not at lettering painted over them.
  point.x=.5+x;
  point.y=Math.abs(x)*camera.aspect<.098?Math.min(.424,y-.037):y-.038;
  return true;
}

function flankAlert(){
  for(const v of G.sleds){
    if(!v.event||v.dead||v.retreat||v.pos.z< -2||v.pos.z>21)continue;
    return (v.side===1?'右后方　':'左后方　')+(v.kind==='suv'?'越野车　·　瞄准车轮':'雪地摩托逼近');
  }
  return '';
}

export function iceDash(r,P,WP){
  const ui=r.ui;
  ui.innerHTML=`<div class="ice-run" hidden>
    <section class="ice-gauge"><div><b>卡车</b><em></em><small>耐久</small></div><i><u></u></i>
      <div><small>北岸</small><span></span><small class="ice-speed"></small></div></section>
    <section class="ice-gun"><div><b>DShK 12.7 mm</b><em>∞</em></div><i><u></u></i>
      <div><strong>枪管温度</strong><span></span></div></section>
    <section class="ice-nav"><div><b></b><span></span></div>
      <div class="ice-lanes"><i></i><i></i><i></i></div>
      <div class="ice-order"><small></small><kbd>A</kbd><strong></strong><kbd>D</kbd></div></section>
    <div class="ice-drum" hidden><b>油桶</b><i></i></div>
    <div class="ice-tutorial" hidden></div>
  </div><div class="road-skip"><kbd>空格</kbd> 跳过</div>`;
  const text=q=>ui.querySelector(q),panel=text('.ice-run'),skip=text('.road-skip');
  const health=text('.ice-gauge em'),bar=text('.ice-gauge u'),range=text('.ice-gauge span'),speed=text('.ice-speed'),
    nav=text('.ice-nav'),name=text('.ice-nav b'),road=text('.ice-nav span'),action=text('.ice-nav strong'),
    gun=text('.ice-gun'),temp=text('.ice-gun strong'),heat=text('.ice-gun u'),pct=text('.ice-gun span'),
    tutorial=text('.ice-tutorial'),cue=text('.ice-drum'),point=new T.Vector3();
  const [left,right]=nav.querySelectorAll('kbd'),lines=nav.querySelectorAll('.ice-lanes i'),
    verb=nav.querySelector('small'),aim=new T.Ray();
  let stamp='',hint='',time=0,hot=false;
  function updateLabel(el,value){
    if(el.textContent!==value)el.textContent=value;
  }
  function render(ride,d,event,dt){
    const h=event?.h,metres=h?h.at-d:Infinity;
    const show=metres<=157&&!event.blown;
    const required=show&&h.type==='barricade';
    const shot=show&&event.box&&(required||h.lanes.includes(ride.lane));
    let mark=false;
    if(shot){
      G.camera.updateMatrixWorld();
      mark=drumCue(point,G.camera,event.marker,metres,required);
    }
    if(mark){
      cue.style.transform='translate('+Math.round(point.x*innerWidth)+'px,'+Math.round(point.y*innerHeight)+'px) translate(-50%,-100%)';
      cue.classList.toggle('mandatory',required);
      aim.origin.copy(G.camera.position);
      aim.direction.set(0,0,-1).applyQuaternion(G.camera.quaternion);
      cue.classList.toggle('aimed',!WP.overheated&&aim.intersectsBox(event.box));
      if(required)cue.style.setProperty('--integrity',String(event.hp/event.maxHp));
    }
    if(cue.hidden===mark)cue.hidden=!mark;
    // The odometer can cross a metre between UI refreshes at 94 km/h.
    updateLabel(range,Math.ceil(Math.max(0,WINTER_END-d))+' m');
    updateLabel(road,show?Math.ceil(metres)+' m':names[ride.lane+1]);
    const crossing=Math.abs(ride.x-ride.lane*TRACK)>.46*TRACK;
    const id=(show?h.at:event?.blown?'open':'road')+'_'+ride.lane+'_'+(required&&WP.overheated)+'_'+ride.last+'_'+crossing;
    const change=stamp!==id;
    const high=WP.overheated||WP.heat>=(hot?.65:.78);
    time+=dt;
    if(!change&&time<.045&&high===hot&&WP.overheated===gun.classList.contains('locked'))return;
    time=0;hot=high;
    const hp=Math.ceil(ride.hp);
    updateLabel(health,String(hp));bar.style.transform='scaleX('+ride.hp/100+')';
    panel.classList.toggle('critical',hp<35);
    updateLabel(speed,Math.round(G.v*3.6)+' km/h');
    gun.classList.toggle('high',hot);
    gun.classList.toggle('locked',WP.overheated);
    heat.style.transform='scaleX('+WP.heat+')';
    updateLabel(temp,WP.overheated?'过热冷却中':hot?'松开左键散热':'枪管温度');
    updateLabel(pct,WP.overheated?Math.max(.1,(WP.heat-.35)/.32).toFixed(1)+' s':Math.round(100*WP.heat)+'%');

    const away=Math.cos(P.yaw)<.72||Math.abs(P.pitch)>.39||shot&&!mark&&metres>29;
    const urgent=show&&metres<124&&!event.blown;
    let next='';
    if(away&&urgent)next='<kbd>R</kbd> 转回车头';
    else if(WP.overheated)next='机枪过热　·　松开左键冷却';
    else if(hot)next='改用短点射　·　避免过热';
    else if(r.elapsed<6.8)next='<kbd>A</kbd><kbd>D</kbd> 换道　<kbd>左键</kbd> 射击　<kbd>R</kbd> 回正';
    else if(away)next='<kbd>R</kbd> 转回车头';
    else if(!urgent)next=flankAlert();
    if(hint!==next){
      tutorial.innerHTML=hint=next;tutorial.hidden=!next;
    }
    if(!change)return;
    stamp=id;
    const order=laneOrder(show?h:null,ride.lane,WP.overheated,ride.last,crossing);
    nav.dataset.state=event?.blown?'safe':order.state;
    updateLabel(name,show?h.name:'冬季便道');
    updateLabel(action,event?.blown?'全线通行':order.action);
    verb.hidden=order.hold===undefined;
    if(!verb.hidden)updateLabel(verb,order.hold?'按住':'点按');
    left.hidden=!!event?.blown||show&&!order.key;
    right.hidden=!!event?.blown||show;
    updateLabel(left,order.key||'A');
    for(const l of LANES){
      const cell=lines[l+1];
      cell.className=show&&h.lanes.includes(l)?h.type==='supply'?'repair':'unsafe':'';
      cell.classList.toggle('chosen',l===ride.lane);
    }
  }
  return {render,show(on){panel.hidden=!on;skip.hidden=on;}};
}
