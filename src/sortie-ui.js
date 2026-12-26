import { G, THREE as T, clamp } from './core.js';
import { HUD } from './hud.js';
import { SYSTEMS } from './sortie-weapons.js';

const amber='#ffb168', line='#9cf5d4',bright='#e7fff8',hostile='#ff8f67';
const label=['舰载机轰炸','舰载机　/　驾驶舱','空中炮艇'];
const captions={
  8:'鼠标选点　左键确认　右键放大　H 热成像',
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
  const systems=SYSTEMS[mode],screen=G.renderer.domElement;
  let image=null,x=0,y=0,k=1,scale=1,refresh=-1,lw=0,lh=0;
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
      if(!e.watch||!e.h.alive||e.h.hidden||e.h.removed)continue;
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
        if(f.infrared){
          c.shadowColor='#fff';c.shadowBlur=k*4;c.fillStyle='#fffffe';
          const h=Math.max(3*k,size*.42);
          c.beginPath();c.ellipse(x,y,2.05*k,h,0,0,Math.PI*2);c.fill();
          c.shadowBlur=0;
        }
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
  function crosshair(){
    const midX=lw*.5,midY=lh*.5;
    const weapon=systems[f.weapon],ready=f.recharge<.12&&(!f.gunLock||f.weapon!==0)&&(!pilot||f.inside);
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
      const radius=lh*weapon.radius/(2*f.range*Math.tan(G.camera.fov*Math.PI/360));
      c.setLineDash([k*4,k*7]);ring(c,x0,y0,Math.max(r*1.42,radius),'#dcfff598');c.setLineDash([]);
      for(const shot of f.shots){
        if(!xy(shot.to))continue;
        const life=1-clamp(shot.t/shot.duration,0,1);
        ring(c,x,y,(4+life*16)*k,'#ffd193ce');
      }
      const m=lh*.37;
      c.fillStyle='#dbfff1c2';c.font='bold '+Math.round(k*12)+'px Consolas,monospace';
      c.fillText('ALT '+Math.round(f.alt)+' M',lw*.05,lh*.47);
      c.fillText('RNG '+Math.round(f.range)+' M',lw*.05,lh*.5);
      c.fillText(f.infrared?'IR   WHOT':'EO   VIS',lw*.05,lh*.53);
      bars(c,midX,midY,m,21*k,'#cefff694');
    }
    if(f.time-f.lastHit<.16)for(const a of [-1,1])for(const b of [-1,1])
      segment(c,x0+7*k*a,y0+7*k*b,x0+13*k*a,y0+13*k*b,hostile);
  }
  function draw(){
    if(image!==f.infrared){
      image=f.infrared;
      screen.style.filter=image?'grayscale(1) contrast(1.37) brightness(1.16)':'';
    }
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
      set(detail,Math.round(s.money)+'　军费　·　友军 '+(s.squad?.length??G.mates.length)+'/6');
      const w=systems[f.weapon];
      set(status,w.label+'　'+f.ammo[f.weapon]+(guide?' 次':''));
      const guidance=pilot&&f.weapon===2&&!f.inside?'落点在防区外　·　暂缓投弹':
        pilot&&f.impactDelay<=0&&!f.extend&&!f.setting?'压低机头　·　按住 R 回攻':'';
      set(warning,f.exit?'正在返回地面  '+Math.round(100*f.exit/.68)+'%':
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
