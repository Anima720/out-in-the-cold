import { G, clamp } from './core.js';
import { HUD } from './hud.js';
import { setStill } from './reel.js';

let status,board,still,gauge,title,detail,bar;
function element(name){
  const panel=document.createElement('div');
  panel.className='north-'+name;panel.hidden=true;HUD.root.append(panel);return panel;
}
export function startShift(){
  if(!status){
    status=element('status');board=element('board');still=element('still');gauge=element('gauge');
    gauge.innerHTML='<strong></strong><i><b></b></i><small></small>';
    title=gauge.querySelector('strong');bar=gauge.querySelector('b');detail=gauge.querySelector('small');
  }
  HUD.root.classList.add('crew');
  status.hidden=false;status.dataset.id='';
}
export function clearShift(){
  HUD.root.classList.remove('crew','letterbox');
  if(!status)return;
  for(const o of [status,board,still,gauge])o.hidden=true;
  still.replaceChildren();board.replaceChildren();
  G.stillFrame=false;
}
export function updateShift(n){
  const item=n.lampLeft?'17 号灯　/　留在窗前':n.light?'矿灯亮　·　右键聚光':'矿灯灭　·　左键开灯';
  const goal=n.zone==='pump'?'泵房水位　'+Math.round(.9+n.flood*48)+' cm':n.zone==='ridge'?'引航灯　'+n.beacons+' / 3':item;
  const state=n.clock+'|'+n.location+'|'+goal;
  if(status.dataset.id===state)return;
  status.dataset.id=state;
  status.innerHTML=`<strong>${n.clock}　${n.location}</strong><span>${goal}</span><small>按住 Tab　查阅记录</small>`;
}
export function dial(head,caption,progress){
  if(!head){gauge.hidden=true;return;}
  gauge.hidden=false;
  if(title.textContent!==head)title.textContent=head;
  if(detail.dataset.line!==caption){detail.dataset.line=caption;detail.innerHTML=caption;}
  bar.style.transform=`scaleX(${clamp(progress,0,1).toFixed(3)})`;
}
export function slide(image,tag,h,body){
  if(!image){still.hidden=true;still.replaceChildren();G.stillFrame=false;return;}
  still.hidden=false;
  still.innerHTML=`<figure></figure><article><small>${tag}</small><h3>${h}</h3><p>${body}</p></article><span>空格　继续</span>`;
  still.dataset.art=image;setStill(still.firstElementChild,image);G.stillFrame=true;
}
function page(tag,h,body,footer){
  board.hidden=false;
  board.innerHTML=`<article><small>${tag}</small><h3>${h}</h3>${body}<footer>${footer}</footer></article>`;
}
export function readPage(n,type){
  if(!type){board.hidden=true;board.replaceChildren();return;}
  if(type==='ledger')page('06:07　/　交班簿　·　十四号道岔','少了一盏灯',`
    <p>夜班名册上十七人里，十六人已经交灯，跟车去了东岗。十七号灯的领用人是信号工安雅。</p>
    <section class="north-ledger">${Array.from({length:17},(_,i)=>`<span>${String(i+1).padStart(2,'0')}</span>`).join('')}</section>
    <blockquote>爸，主井那三个人还没上来。我去泵房。你去十四号替我放车。你的灯坏了，先拿我的。<br>—— 安雅</blockquote>
    <p><em>调度来电</em>　矿车要出发了。岔线塌方，把检修车推远一点，给正线让路。</p>`,
    '<span>夜班长　维克托</span><span><kbd>F</kbd> 收起交班簿</span>');
  if(type==='route'){
    page('06:12　/　联锁台　·　手动','列车出站',`<div class="north-track">
    <svg viewBox="0 0 206 205" aria-label="左边的岔道已塌方，右边通往大桥">
      <path d="M148 191V24M148 135L39 23" stroke="#577175" stroke-width="14" fill="none"/>
      <path d="M148 191V24M148 135L39 23" stroke="#17282b" stroke-width="8" stroke-dasharray="3 6" fill="none"/>
      <path class="route-blade" stroke-width="5" fill="none"/>
      <path d="M20 14L61 56M61 14L20 56" stroke="#f36d45" stroke-width="7"/>
      <path d="M128 37L148 15L168 37" fill="none" stroke="#9bd7c1" stroke-width="6"/>
      <circle cx="148" cy="134" r="9" fill="#e9ca97"/><circle cx="148" cy="134" r="4" fill="#171d21"/>
    </svg><div><p>司机报过来一条消息。有人追上了最后一节车厢。<br>那三个从矿井里爬出来的人就在车上。</p><section class="route-read"><b></b><p></p></section></div></div>`,
      '<span><kbd>A</kbd> 岔线　 <kbd>D</kbd> 正线</span><span><kbd>F</kbd> 锁定道岔</span>');
    writeRoute(n.route);
  }
  if(type==='choice')page('06:54　/　北线泵站','一组电瓶，两条出路',`
    <p>救援车只剩一组能用的电瓶。接上电台，就能通知南井的救援队。接上绞车，就得有人下去关阀。</p>
    <div class="north-choice">
      <section><b><kbd>F</kbd> 先带安雅撤离</b><p>把灯留在窗前，修通南井的救援频道。把检修廊的位置报给南井队，让他们接应科利亚。</p><i></i></section>
      <section><b><kbd>B</kbd> 下井接科利亚</b><p>安雅守住绞车。你得穿过积水的检修廊，让他从泄压井出来。救援车会等你们。</p><i></i></section>
    </div>`,'<span>按住对应按键做出决定</span><span>松开取消</span>');
  if(type==='book'){
    const log=n.history.slice(-6).map(([a,b])=>`<p><em>${a}</em>　${b}</p>`).join('');
    page(n.clock+'　/　'+n.location,'值班记录',`<blockquote>${n.task}</blockquote>${log||'<p>交接刚刚开始。</p>'}`,
      '<span>左键切灯　·　右键聚光　·　B 回应</span><span>松开 Tab 继续</span>');
  }
}
export function writeRoute(main){
  const r=board.querySelector('.route-read'),p=board.querySelector('.route-blade');
  if(!r)return;
  r.classList.toggle('valid',!!main);
  r.firstElementChild.textContent=main?'正线　北桥':'岔线　封闭';
  r.lastElementChild.textContent=main?'检修车已离开限界，可以放行。':'前方塌方，不能放行。';
  p.setAttribute('d',main?'M148 191V24':'M148 191V134L39 23');
  p.setAttribute('stroke',main?'#91e6c3':'#ffc273');
}
export function choiceProgress(n){
  let j=0;
  for(const s of board.querySelectorAll('.north-choice i')){
    const code=(j++===0?'KeyF':'KeyB');
    s.style.transform=`scaleX(${n.key===code?n.hold:0})`;
  }
}
