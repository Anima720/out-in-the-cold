import {orders} from './relief-orders.js';

// One SVG ring keeps the pointer, text and sectors aligned at every HUD scale.
let wheel,segments,title,caption,pointer,roster,action,lastRoster;
const angle=Math.PI/4;
function polar(a,r){return [Math.sin(a)*r,-Math.cos(a)*r];}
function sector(a){
  const from=a-angle/2+.013,to=a+angle/2-.013;
  return 'M'+polar(from,199)+' A199 199 0 0 1 '+polar(to,199)+
    ' L'+polar(to,105)+' A105 105 0 0 0 '+polar(from,105)+'Z';
}
function mount(){
  wheel=document.createElement('div');wheel.className='squad-wheel';
  wheel.setAttribute('aria-label','雪隼小队指挥轮盘');
  wheel.innerHTML=`<style>
    #ui .squad-wheel{z-index:7;inset:0;display:grid;place-items:center;pointer-events:none;
      --diameter:min(79vh,54vw,550px);background:radial-gradient(ellipse at center,#07121a22,transparent 63%)}
    #ui .squad-wheel[hidden],#ui:not(.hud-on) .squad-wheel,#ui:has(.menu.on) .squad-wheel{display:none}
    .squad-wheel svg{width:var(--diameter);font:600 16px var(--f);text-anchor:middle;
      filter:drop-shadow(0 5px 14px #02080bb3);overflow:visible}
    .squad-wheel .sector{fill:#061521e8;stroke:#82adb579;stroke-width:1}
    .squad-wheel .spoke{color:#dfecf0}.squad-wheel text{fill:currentColor}
    .squad-wheel .active{color:#8edecf}.squad-wheel .active .sector{stroke:#8edecf;stroke-width:2}
    .squad-wheel .selected{color:#061b25}.squad-wheel .selected .sector{fill:#9bebd9;stroke:white}
    .squad-wheel .note{font-size:13px;color:#adcad2}
    .squad-wheel .title{font-size:23px;color:#e7f5f8}
    .squad-wheel aside{position:absolute;left:calc(50% + var(--diameter)/2);width:min(22vw,282px);
      background:#05141ff5;color:#e5f5fa;border:1px solid #82adb579;padding:.64em;box-sizing:border-box;
      font:500 clamp(10px,1.14vw,15px)/1.5 var(--f);font-variant-numeric:tabular-nums}
    .squad-wheel aside div{display:grid;grid-template-columns:6.7em repeat(3,1fr);align-items:center;
      text-align:center;padding:.36em 0;border-bottom:1px solid #97c6cf30}
    .squad-wheel aside div:first-child{color:#8edecf;font-size:.96em}
    .squad-wheel aside div:last-child{border:0}
    .squad-wheel aside span{text-align:left}.squad-wheel aside small{margin-left:.4em;color:#abc2cf}
    .squad-wheel aside .injured,.squad-wheel aside .injured small{color:#ffbd85}
    .squad-wheel aside p{margin:.38em 0;text-align:center;line-height:1.7}
    #ui:has(.squad-wheel:not([hidden])) .watch-wallet,
    #ui:has(.squad-wheel:not([hidden])) .watch-quick{opacity:.17}
    #ui:has(.squad-wheel:not([hidden])) .watch-break{visibility:hidden}
    @media(max-width:780px),(max-aspect-ratio:1/1){
      #ui .squad-wheel{--diameter:min(58vh,81vw);align-content:center;gap:.6em}
      .squad-wheel aside{position:static;width:min(94vw,540px);padding:.4em .7em;
        font-size:clamp(10px,2.25vh,13px);display:grid;grid-template-columns:1fr 1fr;gap:0 1em}
      .squad-wheel aside div{padding:.12em 0}
      .squad-wheel aside div:first-child,.squad-wheel aside p{grid-column:1/-1;display:block}
      .squad-wheel aside div:first-child b{margin-left:1em}
    }
  </style><svg viewBox="-218 -221 436 442">
    <circle r="100" fill="#04121df5" stroke="#648591"/>
    <circle r="204" fill="none" stroke="#adcad2" stroke-dasharray="1.2 8.815"/>
    ${orders.map((o,i)=>{
      const [x,y]=polar(i*angle,150);
      return `<g class="spoke">
        <path class="sector" d="${sector(i*angle)}"/>
        <path d="${o.icon}" transform="translate(${x-12} ${y-26})" stroke="currentColor"
          stroke-width="2" stroke-linejoin="round" stroke-linecap="round" fill="none"/>
        <text x="${x}" y="${y+21}">${o.label}</text></g>`;
    }).join('')}
    <text class="note" y="-39">雪 隼　／　指 挥</text>
    <text class="title" y="-4"></text><text class="note hint" y="22"></text>
    <text class="note action" y="55"></text>
    <path class="pointer" fill="#ffd392" d="M0 -101L-7 -87H7Z"/>
  </svg><aside aria-label="在队战绩"></aside>`;
  document.getElementById('ui').append(wheel);
  segments=wheel.querySelectorAll('.spoke');
  title=wheel.querySelector('.title');caption=wheel.querySelector('.hint');
  pointer=wheel.querySelector('.pointer');
  action=wheel.querySelector('.action');
  roster=wheel.querySelector('aside');
}
function refreshRoster(s){
  const header='<div><span>在队战绩</span><b>击杀</b><b>救助</b><b>维修</b></div>';
  const rows=s.squad.map(m=>{
    const role=m.bleed>0?'救援 '+Math.ceil(m.bleed)+'″':m.roleName;
    const r=m.record;
    return `<div class="${m.wounded?'injured':''}"><span>${m.callsign}<small>${role}</small></span>
      <b>${r.kills}</b><b>${r.rescues}</b><b>${r.repairs}</b></div>`;
  }).join('');
  const content=rows?header+rows:'<p>暂无队员<br>按 B 购买小队<br>6 或 L 呼叫增援</p>';
  if(lastRoster!==content){roster.innerHTML=content;lastRoster=content;}
}
export function wheelIndex(x,y){
  return Math.hypot(x,y)<12?-1:(Math.round(Math.atan2(x,-y)/angle)+8)%8;
}
export function showWheel(s,index){
  if(typeof document==='undefined'||!document.getElementById?.('ui'))return;
  if(!wheel)mount();
  wheel.hidden=false;
  refreshRoster(s);
  const current=s.command?.id;
  for(let i=0;i<orders.length;i++){
    segments[i].classList.toggle('selected',i===index);
    segments[i].classList.toggle('active',orders[i].id===current);
  }
  const item=orders[index];
  pointer.style.display=item?'':'none';
  pointer.setAttribute('transform','rotate('+(index*45)+')');
  title.textContent=item?.label??s.command?.label??'自主防守';
  action.textContent=item?'松开 T 确认':'松开 T 取消';
  caption.textContent=!item?'滑动鼠标或按方向键':item.id===current?'再次选择恢复自主防守':item.hint;
}
export function hideWheel(){if(wheel)wheel.hidden=true;}
