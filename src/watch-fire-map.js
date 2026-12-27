// A paused, north-up snapshot from the current station. Nothing is sent
// to the battery until a second, explicit confirmation by the player.
import { G, clamp } from './core.js';
import { RACK,drawRackPin } from './rack-guide.js';
import { HUD } from './hud.js';
import { fireMission } from './watch-battery.js';

const width=900,height=800;
const east=x=>(x+90)*5,north=z=>(z+105)*5;
const directions={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
export function fireMap(s,item,exit){
  const naval=item.barrage==='naval';
  HUD.showMenu('watch-overlay',`
    <article class="watch-map-panel" role="dialog" aria-modal="true" aria-label="指定炮击坐标">
      <header><div><small>火力指挥　/　行动暂停</small><h2>${item.name}</h2></div>
        <div class="watch-funds">${naval?'重炮齐射　× 3':'徐进弹幕　× 6'}<span class="watch-kit"></span></div></header>
      <canvas width="${width}" height="${height}" aria-label="点击地图标记，方向键微调"></canvas>
      <div class="watch-legend">▲ 我方　 <b>◆ 敌兵　■ 车辆</b>　 ◎ 预计落区</div>
      <footer><button data-a="cancel"><kbd>Esc</kbd> 取消</button>
        <button data-a="fire" disabled><kbd>Enter</kbd> 确认炮击</button></footer>
    </article>`,{'[data-a=cancel]':()=>exit(), '[data-a=fire]':()=>confirm()});
  const root=HUD.menu,canvas=root.querySelector('canvas'),ctx=canvas.getContext('2d');
  const fire=root.querySelector('[data-a=fire]'),status=root.querySelector('.watch-kit');
  let pin=null;
  function confirm(){if(pin)exit(pin);}
  function draw(){
    const c=ctx;
    c.fillStyle='#0a202a';c.fillRect(0,0,width,height);
    c.strokeStyle='#31505a';c.lineWidth=1;
    for(let x=0;x<=width;x+=50){c.beginPath();c.moveTo(x,0);c.lineTo(x,height);c.stroke();}
    for(let z=25;z<=height;z+=50){c.beginPath();c.moveTo(0,z);c.lineTo(width,z);c.stroke();}
    c.strokeStyle='#7397a5';c.lineWidth=2;c.setLineDash([8,9]);
    c.beginPath();c.arc(east(0),north(0),48*5,0,Math.PI*2);c.stroke();c.setLineDash([]);
    for(const b of G.boxes){
      if(!b.enabled||b.inv||b.max.y<.3)continue;
      c.fillStyle=b.max.y>3?'#607d89':'#425f68';
      c.fillRect(east(b.min.x),north(b.min.z),Math.max(3,(b.max.x-b.min.x)*5),Math.max(3,(b.max.z-b.min.z)*5));
    }
    c.font='bold 24px "Microsoft YaHei",sans-serif';c.fillStyle='#bbdae1';
    c.fillText('↑ 北',26,47);c.fillText('10 m',width-111,height-32);
    c.fillRect(width-103,height-22,50,3);
    c.textAlign='center';c.fillText('雷达站',east(0),north(0)+9);c.textAlign='left';
    drawRackPin(c,east(RACK.x),north(RACK.z),1.49,east(0),north(0),
      s.claimed?.size===4?'已领完':'枪架',s.claimed?.size===4);
    function mark(p,type,color){
      c.save();c.translate(east(p.x),north(p.z));c.fillStyle=color;c.strokeStyle='#07151c';c.lineWidth=3;
      c.beginPath();
      if(type==='unit'){c.moveTo(0,-11);c.lineTo(10,9);c.lineTo(-10,9);}
      else {if(type==='infantry')c.rotate(.7854);const r=type==='infantry'?7:12;c.rect(-r,-r,2*r,2*r);}
      c.closePath();c.fill();c.stroke();c.restore();
    }
    for(const m of s.squad)if(!m.h.hidden&&!m.h.sit)mark(m.h.pos,'unit','#7de6d7');
    mark(G.player.pos,'unit','#fff');
    for(const e of s.targets()){
      if(e.h.alive&&!e.h.hidden&&!e.vehicle?.air)mark(e.h.pos,e.vehicle?'truck':'infantry','#ff7453');
    }
    if(!pin){status.textContent='点击标点，或用方向键';return;}
    const {shells,spec}=fireMission(item.barrage,pin,()=>0);
    c.lineWidth=2;
    for(const {pos} of shells){
      const x=east(pos.x),y=north(pos.z);
      c.beginPath();c.arc(x,y,5*spec.radius,0,Math.PI*2);c.strokeStyle='#ffd888a8';
      c.fillStyle='#ffb43b16';c.fill();c.stroke();c.fillStyle='#ffda86';c.fillRect(x-3,y-3,6,6);
    }
    c.translate(east(pin.x),north(pin.z));
    c.strokeStyle='#fff4bc';c.lineWidth=3;
    c.beginPath();c.arc(0,0,17,0,2*Math.PI);c.stroke();
    for(let i=0;i<4;i++){c.rotate(Math.PI/2);c.fillRect(9,-2,23,4);}
    c.resetTransform();
    status.textContent=(pin.x<0?'西':'东')+Math.abs(pin.x)+' m　'+(pin.z<0?'北':'南')+Math.abs(pin.z)+' m　·　'+spec.delay+' 秒着弹';
    fire.disabled=false;
  }
  function select(x,z){
    pin={x:clamp(Math.round(x),-90,90),z:clamp(Math.round(z),-105,55)};
    draw();
  }
  canvas.addEventListener('click',e=>{
    const box=canvas.getBoundingClientRect();
    select((e.clientX-box.left)/box.width*180-90,(e.clientY-box.top)/box.height*160-105);
  });
  draw();
  return e=>{
    e.preventDefault();e.stopImmediatePropagation();
    const d=directions[e.code];
    if(d){
      const step=e.shiftKey?5:2;
      select((pin?.x??0)+step*d[0],(pin?.z??-35)+step*d[1]);
    }else if(!e.repeat){
      if(e.code==='Escape'||e.code==='KeyB')exit();
      if(e.code==='Enter'||e.code==='NumpadEnter')confirm();
    }
  };
}
