import { G } from './core.js';
import { HUD } from './hud.js';
import { input, clearInput, releaseLock, requestLock } from './input.js';
import { play, resumeAudio, suspendAudio } from './audio.js';
import { SHOP, shopStatus, purchase, survivalBest, preparationSeconds } from './survival-rules.js';

const pad=n=>String(n).padStart(2,'0');
const clock=t=>pad(Math.floor(t/60))+':'+pad(Math.floor(t%60));
const icons=[
  'M5 11h22v15H5zM8 11V8l2-3 2 3v3m2 0V8l2-3 2 3v3m2 0V8l2-3 2 3v3M5 16h22M9 20v3m14-3v3',
  'M4 10h24v16H4zM11 10V6h10v4M8 10v16m16-16v16M16 14v8m-4-4h8',
  'M16 4l10 4v9q-1 6-10 11Q7 23 6 17V8zM11 13l5-2 5 2v4l-5 4-5-4z',
  'M6 5h6q0 9 8 0h6l-2 7 3 3v12H5V15l3-3zM5 20h22M12 20v7m8-7v7M16 11v6m-3-3h6',
  'M16 3q2 1 2 5v4l10 6v2l-10-2v6l4 2v2l-6-1-6 1v-2l4-2v-6L4 20v-2l10-6V8q0-4 2-5Z',
  'M4 13a6 6 0 0 1 12 0H4zM6 13q1 9 8 3v-3M3 25l1-4 4-2 3 3 3-3 4 2 1 4H3zM18 8q8-4 10 5H18m2 3q6 3 6-3m-5 7 4-1 4 3v3h-7',
  'M9 7h18m-9 0v5m-5 0h9l6 5v4H13l-3-4-7-2V9l3 5h6zM3 15l-1 3m17-6v5h9M16 21v4m7-4v4m-10 0h12l3-1'
];
const icon=id=>'<svg class="watch-icon" viewBox="0 0 32 32" aria-hidden="true"><path d="'+icons[id-1]+'"/></svg>';
function set(el,text) {
  if(el.textContent!==text)el.textContent=text;
}
function meter(bar,fraction){
  const value=Math.round(100*fraction);
  if(bar._value!==value){bar.style.width=value+'%';bar._value=value;}
}
const typeNames=['空袭','步兵','武直'];
function supportText(s,item){
  const n=item.id;
  if(s.stock[n])return '就绪';
  if(n===5 && s.wing.jetActive)return '投弹';
  if(n===6 && s.teamLeft>0)return Math.ceil(s.teamLeft)+'″';
  if(n===7 && s.wing.heloActive)return Math.max(1,Math.ceil(s.cool[7]-item.cooldown+item.duration))+'″';
  if(s.cool[n]>0)return '冷却 '+Math.ceil(s.cool[n]);
  return String(item.price);
}

export function watchHUD(s,kit) {
  const root=document.createElement('aside');
  root.className='watch-status';
  root.innerHTML=`
    <section class="watch-wave">
      <div class="watch-id">长夜守望 <time></time></div>
      <div class="watch-count"><strong></strong><b></b></div>
      <div class="watch-line"><i></i></div>
      <div class="watch-next"></div>
    </section>
    <section class="watch-wallet">
      <div class="watch-money"><span>军费</span><b></b></div>
      <div class="watch-armor"><span>护甲</span><b></b></div>
      <div class="watch-line"><i></i></div>
      <div class="watch-command"><kbd>B</kbd> 战地整备</div>
      <div class="watch-receipt"></div>
    </section>
    <section class="watch-quick">${SHOP.slice(4).map(item=>`
      <div><kbd>${item.id}</kbd> ${typeNames[item.id-5]}<span></span></div>`).join('')}</section>
    <section class="watch-break"><b></b><span></span></section>
    <section class="watch-border" hidden></section>`;
  HUD.root.append(root);
  const el=q=>root.querySelector(q);
  const clockEl=el('time'), count=el('.watch-count strong'), total=el('.watch-count b');
  const waveBar=el('.watch-wave i'), detail=el('.watch-next'), money=el('.watch-money b');
  const armor=el('.watch-armor b'), armorBar=el('.watch-wallet i'), receipt=el('.watch-receipt');
  const quick=[...root.querySelectorAll('.watch-quick div')];
  const notice=el('.watch-break'), title=el('.watch-break b'), instruction=el('.watch-break span');
  const border=el('.watch-border');
  function render() {
    const prep=s.phase==='prepare';
    const left=s.plan.units.length-s.sent+s.live.size;
    set(clockEl,clock(s.time));
    set(count,'第 '+pad(prep?s.cleared+1:s.wave)+' 波');
    set(total,prep?'整备 '+Math.ceil(s.timer)+'″':'剩余 '+left);
    set(detail,s.plan.name+'　·　'+(prep?'来袭 '+s.plan.units.length+' 人':'击杀 '+s.kills));
    meter(waveBar,prep?s.timer/preparationSeconds(s.cleared):1-left/s.plan.units.length);
    set(money,String(s.money));
    set(armor,Math.ceil(s.armor)+' / '+s.maxArmor);
    meter(armorBar,s.armor/s.maxArmor);
    const paid=s.receipt;
    set(receipt,paid && s.time<paid.until?paid.label+' +'+paid.cash:'');
    for(let i=0;i<quick.length;i++){
      const row=quick[i],item=SHOP[i+4];
      set(row.lastElementChild,supportText(s,item));
      row.classList.toggle('ready',!!s.stock[item.id]);
      row.classList.toggle('active',item.id===5?s.wing.jetActive:item.id===6?s.teamLeft>0:s.wing.heloActive);
    }
    notice.hidden=!prep || s.outside>0;
    if(prep){
      set(title,s.bonus?'守住第 '+s.cleared+' 波　军费 +'+s.bonus:'守住雷达站');
      const help=s.cleared?'支援先购买，战斗中按 5 / 6 / 7 呼叫':'北窗迎敌，东侧外梯通往楼顶机枪';
      const html=help+'<br><kbd>B</kbd> 整备　<kbd>Enter</kbd> 提前开始';
      if(instruction._text!==html){instruction.innerHTML=html;instruction._text=html;}
    }
    border.hidden=!(s.outside>0);
    if(!border.hidden)set(border,'返回雷达站　'+Math.max(0,Math.ceil(10-s.outside))+' 秒');
  }

  function buy(id) {
    if(!s.shopping)return;
    const status=shopStatus(s,id,kit);
    const item=SHOP[id-1];
    const note=HUD.menu.querySelector('.watch-note');
    if (status.ok && purchase(s,id,kit)) {
      note.textContent=item.name+'　−'+item.price+(id>=5?'　战斗中按 '+id+' 呼叫':'　已补给');
      note.classList.remove('refused');
      refreshStore();
      render();
    } else {
      note.textContent=item.name+'　'+status.reason;
      note.classList.add('refused');
    }
  }
  function refreshStore(){
    const menu=HUD.menu;
    set(menu.querySelector('.watch-funds b'),String(s.money));
    set(menu.querySelector('.watch-kit'),'生命 '+Math.ceil(kit.player.health)+'　护甲 '+Math.ceil(s.armor)+' / '+s.maxArmor);
    for(const button of menu.querySelectorAll('[data-watch-key]')){
      const id=Number(button.dataset.watchKey), {ok,reason}=shopStatus(s,id,kit);
      button.setAttribute('aria-disabled',String(!ok));
      button.classList.toggle('stocked',!!s.stock[id]);
      set(button.querySelector('small'),reason || '购买');
    }
  }
  function closeShop(){
    if(!s.shopping)return;
    s.shopping=false; clearInput(); HUD.hideMenu();
    G.paused=false;
    input.keyLook=s.keyLook;
    if(s.capture && !s.keyLook)requestLock();
    resumeAudio(); s.wing.pause(false);
    play('ui',{rate:1.16,vol:.32,rev:0});
  }
  function openShop(){
    if(s.shopping || G.paused || input.waiting || !kit.player.alive || G.state!=='play')return;
    s.shopping=true; s.keyLook=input.keyLook; s.capture=input.locked;
    G.paused=true; releaseLock(); s.wing.pause(true); suspendAudio();
    const line=item=>`
      <button type="button" data-watch-key="${item.id}" aria-keyshortcuts="${item.id}">
        <kbd>${item.id}</kbd>${icon(item.id)}
        <span><b>${item.name}</b><em>${item.text}</em></span>
        <span class="watch-cost"><b>${item.price}</b><small></small></span>
      </button>`;
    HUD.showMenu('watch-overlay',`
      <article class="watch-shop" role="dialog" aria-modal="true" aria-labelledby="watch-store-title">
        <header><div><small>长夜守望　 /　行动暂停</small><h2 id="watch-store-title">战地整备</h2></div>
          <div class="watch-funds">可用军费 <b></b><span class="watch-kit"></span></div></header>
        <div class="watch-items">
          <section><h3>单兵装备 <span>购买后立即生效</span></h3>${SHOP.slice(0,4).map(line).join('')}</section>
          <section><h3>火力支援 <span>购买后战斗中按对应数字呼叫</span></h3>${SHOP.slice(4).map(line).join('')}
            <p>每项可备 1 次，冷却结束后可再购。<br>支援击杀计入战绩，获得一半赏金。</p>
          </section>
        </div>
        <footer><div class="watch-note" role="status">点击或按数字键购买　·　方向键选择</div>
          <button data-a="resume" type="button"><kbd>B</kbd> 返回阵地</button></footer>
      </article>`,{
      '[data-watch-key]':e=>buy(Number(e.currentTarget.dataset.watchKey)),
      '[data-a=resume]':closeShop,
    });
    refreshStore();
    HUD.menu.querySelector('[data-a=resume]').focus({preventScroll:true});
  }
  // B is an explicit modal action. Normal prep never steals pointer lock.
  // Capturing Escape here avoids toggling the game's own pause dialog too.
  function keydown(e){
    if(e.ctrlKey || e.altKey || e.metaKey || G.state!=='play')return;
    if(e.code==='KeyB' && !G.paused && !e.repeat){
      e.preventDefault();e.stopImmediatePropagation();openShop();return;
    }
    if(!s.shopping)return;
    if(e.code==='KeyB'||e.code==='Escape'){
      e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)closeShop();return;
    }
    if(/^(Digit|Numpad)[1-7]$/.test(e.code)){
      e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)buy(Number(e.code.slice(-1)));
      return;
    }
    if(e.code.startsWith('Arrow')||e.code==='Tab'){
      e.preventDefault();e.stopImmediatePropagation();
      const list=[...HUD.menu.querySelectorAll('button')];
      const i=list.indexOf(document.activeElement);
      const next=e.code==='ArrowLeft' || e.code==='ArrowRight' ? (i+4)%8 :
        (i+(e.code==='ArrowUp'||e.shiftKey?-1:1)+list.length)%list.length;
      list[next].focus({preventScroll:true}); list[next].scrollIntoView({block:'nearest'});
    }
  }
  addEventListener('keydown',keydown,true);
  return { render, openShop, dispose(){
    removeEventListener('keydown',keydown,true);
    if(s.shopping){HUD.hideMenu();G.paused=false;}
    root.remove();
  }};
}

export function watchReport(s) {
  const best=survivalBest();
  const metric=(name,n)=>'<div><span>'+name+'</span><b>'+n+'</b></div>';
  HUD.showMenu('watch-overlay',`
    <article class="watch-report" role="dialog" aria-labelledby="watch-report-title" aria-modal="true">
      <header><div><small>长夜守望　 /　雷达站</small>
        <h2 id="watch-report-title">${s.outside>=10?'阵地失守':'守望结束'}</h2></div>
        <div class="watch-funds">${s.record?'刷新纪录':'最佳纪录'} <b>${pad(best.wave)}</b> 波</div></header>
      <div class="watch-stats">
        ${metric('守住波次',pad(s.cleared))}${metric('坚守时间',clock(s.time))}
        ${metric('累计击杀',s.kills)}${metric('支援击杀',s.supportKills)}
      </div>
      <p>获得军费 ${s.earned}　 /　 消耗 ${s.spent}　 /　 ${G.diff.name}</p>
      <footer><button data-a="home">返回标题</button>
        <button data-a="retry">重新挑战</button></footer>
    </article>`,{
    '[data-a=home]':()=>G.showTitle(),
    '[data-a=retry]':()=>G.onRetry(90),
  });
  HUD.menu.querySelector('[data-a=retry]').focus({preventScroll:true});
}
