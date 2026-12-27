import { G, THREE as T, clamp } from './core.js';
import { HUD } from './hud.js';
import { SYSTEMS, passTarget } from './sortie-weapons.js';
import { projectFootprint } from './sortie-footprint.js';
import { markable } from './sortie-intercept.js';

const amber='#ffb168', line='#9cf5d4',bright='#e7fff8',hostile='#ff8f67';
const label=['舰载机轰炸','舰载机　/　驾驶舱','空中炮艇'];
const captions={
  8:'鼠标选点　Q/E 调整航向　左键确认　右键放大　H 热成像',
  9:'鼠标转向　A/D 压坡　W/S 油门　1/2/3 切武器　左键开火　按住 R 回攻',
  10:'鼠标瞄准　1/2/3 切换口径　左键开火　右键放大　H 热成像',
};
const centre=new T.Vector3(0,0,-17);
function set(el,val){if(el.textContent!==val)el.textContent=val;}
function bars(c,x,y,r,n,style){
  c.beginPath();
  for(const s of [-1,1])for(const t of [-1,1]){
    c.moveTo(x+s*r,y+t*(r-n));c.lineTo(x+s*r,y+t*r);c.lineTo(x+s*(r-n),y+t*r);
  }
  c.strokeStyle=style;c.stroke();
}
function ring(c,x,y,r,style){
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.strokeStyle=style;c.stroke();
}
function segment(c,x,y,x2,y2,colour){
  c.strokeStyle=colour;c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.stroke();
}
export function sortiePanel(mode,f,s){
  const pilot=mode===9,guide=mode===8;
  const root=document.createElement('section');
  root.className='sortie-ui'+(pilot?' flying':'');
  root.innerHTML=`<canvas aria-hidden="true"></canvas>
    <div class="operator-mode"><small></small><b>${label[mode-8]}</b><span></span></div>
    <div class="operator-clock"><small>支援剩余</small><b></b><span></span></div>
    <div class="operator-load"></div>
    <div class="operator-alert"></div>
    <div class="operator-help">${captions[mode]}　·　长按 F 返回</div>`;
  HUD.root.append(root);
  const $=a=>root.querySelector(a);
  const timer=$('.operator-clock b'),counter=$('.operator-clock span'),wave=$('.operator-mode small'),
    detail=$('.operator-mode span'),status=$('.operator-load'),warning=$('.operator-alert'),cv=$('canvas');
  if(!pilot) $('.operator-mode').append(status);
  const c=cv.getContext('2d'),p=new T.Vector3(),rel=new T.Vector3();
  const systems=SYSTEMS[mode];
  let x=0,y=0,k=1,scale=1,refresh=-1,lw=0,lh=0;
  function xy(point){
    p.copy(point).project(G.camera);x=(p.x+1)*lw/2;y=(1-p.y)*lh/2;
    return p.z<1&&p.z>-1&&x>0&&x<lw&&y>0&&y<lh;
  }
  function rangeArrow(to){
    rel.copy(to).applyMatrix4(G.camera.matrixWorldInverse);
    const a=Math.atan2(-rel.y,rel.x);
    c.save();c.translate(lw/2+Math.cos(a)*lw*.213,lh/2+Math.sin(a)*lh*(a>0?.135:.24));c.rotate(a);
    c.beginPath();c.moveTo(9*k,0);c.lineTo(-5*k,6*k);c.lineTo(-5*k,-6*k);c.closePath();
    c.fillStyle=amber;c.fill();c.restore();
  }
  function contacts(){
    let onScreen=0;
    for(const e of s.targets()){
      if(!markable(mode,f.weapon,e))continue;
      const pos=rel.copy(e.h.pos);if(!e.vehicle)pos.y+=1.03;
      if(!xy(pos))continue;
      if(pilot&&(y>lh*.653||Math.abs(x-lw/2)>lw*.372))continue;
      onScreen++;
      const size=(e.vehicle?1.85:1)*clamp(lh*1.36/Math.max(18,G.camera.position.distanceTo(pos)),(pilot?4.6:6.5)*k,14*k);
      const shade=e.jugg||e.vehicle?amber:hostile;
      // Outlines stay visible against snow, shadows and white-hot IR returns.
      c.save();
      const compact=pilot&&size<5.1*k;
      c.shadowOffsetY=0;c.lineWidth=Math.max(2.5,k*3.1);
      if(compact){
        c.fillStyle='#391812e3';c.fillRect(x-3.1*k,y-3.1*k,6.2*k,6.2*k);
        c.fillStyle=shade;c.fillRect(x-1.92*k,y-1.92*k,3.84*k,3.84*k);
      }else{
        bars(c,x,y,size,size*.58,'#34120feb');
        c.lineWidth=Math.max(1.2,k*1.48);
        bars(c,x,y,size,size*.58,shade);
      }
      c.restore();
    }
    for(const mate of G.mates){
      const h=mate.h;
      if(!h?.alive||h.hidden||h.removed||!xy(h.pos))continue;
      if(!pilot||y<lh*.59){
        const a=k*4;
        segment(c,x-a,y-a,x,y,line);segment(c,x+a,y-a,x,y,line);
      }
    }
    if(!pilot)return;
    if(!xy(centre)||y>lh*.648||(!onScreen&&f.range>360))rangeArrow(centre);
    else if(f.range>362)ring(c,x,y,Math.max(13*k,lh*30/f.range),'#e4ce90ae');
  }
  function runMarks(){
    for(const slot of [-1,1]){
      if(!xy(passTarget(f,slot,rel)))continue;
      const dx=x-lw/2,dy=y-lh/2;
      const a=Math.atan2(dy,dx);
      const len=Math.hypot(dx,dy);
      if(len<16*k)continue;
      c.save();
      c.translate(lw/2,lh/2);c.rotate(a);
      const colour=f.recharge>0?'#ffe1a9c2':'#a3ffe1ee';
      if(len>32*k)segment(c,28*k,0,len-7*k,0,colour);
      ring(c,len,0,4.7*k,colour);
      if(slot>0){
        segment(c,len+8*k,-4.2*k,len+13*k,0,colour);
        segment(c,len+8*k,4.2*k,len+13*k,0,colour);
      }
      c.restore();
    }
  }
  function sensors(weapon){
    const midX=lw*.5,midY=lh*.5,m=Math.min(lw*.40,lh*.37);
    c.save();
    c.lineWidth=Math.max(1,1.28*k);
    bars(c,midX,midY,m,20*k,'#dcfff5af');
    c.textBaseline='middle';c.textAlign='left';
    c.font='bold '+Math.max(10,Math.round(k*13))+'px Consolas,monospace';
    c.fillStyle='#e0fff3e6';
    const step=18*k;
    if(lw>=570&&lw/lh>1.16){
      const left=lw*.046;
      c.fillText('ALT  '+Math.round(f.alt)+' M',left,midY-1.5*step);
      c.fillText('RNG  '+Math.round(f.range)+' M',left,midY-.5*step);
      c.fillText(f.infrared?'IR   WHOT':'EO   VIS',left,midY+.5*step);
      c.fillText('MAG  '+(1/f.zoom).toFixed(1)+'×',left,midY+1.5*step);
      const right=lw*.954;
      c.textAlign='right';
      if(guide){
        const hdg=Math.round(f.runAxis*180/Math.PI)%360;
        c.fillText('航向  '+String(hdg).padStart(3,'0')+'°',right,midY-step);
        c.fillText('每轮  3 枚',right,midY);
        c.fillText('到达  '+weapon.delay.toFixed(2)+' s',right,midY+step);
      }else{
        for(let i=0;i<systems.length;i++){
          const dy=midY+(i-1.5)*step;
          c.fillStyle=i===f.weapon?amber:'#e0fff3ca';
          c.fillText((i===f.weapon?'› ':'')+systems[i].label,right-42*k,dy);
          c.fillText(f.ammo[i],right,dy);
        }
        c.fillStyle=f.gunLock?hostile:line;
        c.fillRect(right-89*k,midY+step,89*k*f.heat,2*k);
      }
    }
    c.restore();
  }
  function crosshair(){
    const midX=lw*.5,midY=lh*.5;
    const weapon=systems[f.weapon],ready=f.ammo[f.weapon]>0&&f.recharge<.01&&(!f.gunLock||f.weapon!==0)&&(!pilot||f.inside);
    const tone=ready?(pilot?line:bright):amber;
    let x0=midX,y0=midY;
    if(pilot&&f.weapon===2){
      if(f.impactDelay<=0)return;
      if(!xy(f.sight)||y<lh*.185||y>lh*.635||x<lw*.235||x>lw*.765){
        // A computed point below the instrument panel is a direction, never
        // a shifted target. Only put the release circle at the real impact.
        rangeArrow(f.sight);
        return;
      }
      x0=x;y0=y;
      segment(c,midX,midY,x0,y0,ready?'#8fffc7a1':amber);
      if(!f.inside){
        segment(c,x0-k*5,y0-k*5,x0+k*5,y0+k*5,amber);
        segment(c,x0+k*5,y0-k*5,x0-k*5,y0+k*5,amber);
        return;
      }
    }
    const r=(guide?16:pilot?8:11)*k;
    ring(c,x0,y0,r,tone);
    c.fillStyle=tone;c.fillRect(x0-1.2*k,y0-1.2*k,2.4*k,2.4*k);
    for(const s of [-1,1]){
      segment(c,x0+s*r*.65,y0,x0+s*r*1.64,y0,tone);
      segment(c,x0,y0+s*r*.65,x0,y0+s*r*1.64,tone);
    }
    if(!pilot){
      if(!f.airAim){
        projectFootprint(c,G.camera,weapon,f,lw,lh);
        c.setLineDash([k*5,k*7]);
        c.strokeStyle=ready?'#dcfff5bb':'#ffc487b0';
        c.stroke();c.setLineDash([]);
      }
      if(guide)runMarks();
      if(f.recharge>0&&f.ammo[f.weapon]>0&&weapon.gap>.2){
        c.save();c.lineWidth=Math.max(1,2.3*k);c.strokeStyle=amber;
        c.beginPath();c.arc(midX,midY,r*1.96,-Math.PI/2,(1-f.recharge)*Math.PI*2-Math.PI/2);c.stroke();
        c.restore();
      }
      for(const shot of f.shots){
        if(shot.vehicleAim||!xy(shot.to))continue;
        const life=1-clamp(shot.t/shot.duration,0,1);
        ring(c,x,y,(4+life*16)*k,'#ffd193ce');
      }
      sensors(weapon);
    }
    if(f.time-f.lastHit<.16)for(const a of [-1,1])for(const b of [-1,1])
      segment(c,x0+7*k*a,y0+7*k*b,x0+13*k*a,y0+13*k*b,hostile);
  }
  function draw(){
    if(lw!==innerWidth||lh!==innerHeight){
      lw=innerWidth;lh=innerHeight;k=clamp(lh/858,.68,1.39);
      scale=clamp(devicePixelRatio,1,1.55);
      cv.width=Math.round(lw*scale);cv.height=Math.round(lh*scale);c.setTransform(scale,0,0,scale,0,0);refresh=-1;
    }
    if((f.time>=refresh||f.time===0)&&!G.paused){
      refresh=f.time+.051;
      set(timer,f.left.toFixed(1)+' s');timer.classList.toggle('urgent',f.left<5);
      set(counter,'本次击杀　'+f.kills);
      set(wave,'第 '+(s.phase==='prepare'?s.cleared+1:s.wave)+' 波　/　'+(s.phase==='prepare'?'整备':'敌军 '+s.live.size));
      set(detail,s.money+'　军费　·　友军 '+(s.squad?.length??G.mates.length)+'/6');
      const w=systems[f.weapon];
      set(status,w.label+'　'+f.ammo[f.weapon]+(guide?' 次':f.airAim?' · 对空':''));
      const guidance=pilot&&f.weapon===2&&!f.inside?'落点在防区外　·　暂缓投弹':
        pilot&&f.impactDelay<=0&&!f.extend&&!f.setting?'压低机头　·　按住 R 回攻':'';
      set(warning,s.phase==='prepare'&&s.plan.final&&!f.exit?'最终波待命　·　Enter 继续出击　/　长按 F 返场整备':f.exit?'正在返回地面  '+Math.round(100*f.exit/.68)+'%':
        !f.ammo[f.weapon]?guide?'轰炸编队返航中':'弹药耗尽　·　切换武器':
        f.gunLock&&!f.weapon?'炮管冷却':(f.guard||f.setting||f.pull?f.warning:'')||guidance||f.warning||(pilot&&f.range>830?'按住 R 转回战区':''));
    }
    if(G.paused)return;
    c.clearRect(0,0,lw,lh);c.lineWidth=Math.max(1,k*1.28);
    c.shadowColor='#001711cf';c.shadowBlur=0;c.shadowOffsetY=1;
    contacts();crosshair();
  }
  return {draw,show(on){root.style.display=on?'':'none';},dispose(){root.remove();cv.width=cv.height=1;}};
}
