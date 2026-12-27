import { fireMap } from './watch-fire-map.js';
import { G } from './core.js';
import { needsStage } from './preflight.js';
import { HUD } from './hud.js';
import { input, key, clearInput, releaseLock, requestLock } from './input.js';
import { play, resumeAudio, suspendAudio } from './audio.js';
import { award,ribbons,serviceRecord } from './watch-ribbons.js';
import { SHOP, shopStatus, purchase, survivalBest, preparationSeconds, SQUAD_LIMIT, waitingSeats, fieldCount } from './survival-rules.js';

const pad=n=>String(n).padStart(2,'0');
const clock=t=>pad(Math.floor(t/60))+':'+pad(Math.floor(t%60));
const icons=[
  'M5 11h22v15H5zM8 11V8l2-3 2 3v3m2 0V8l2-3 2 3v3m2 0V8l2-3 2 3v3M5 16h22M9 20v3m14-3v3',
  'M4 10h24v16H4zM11 10V6h10v4M8 10v16m16-16v16M16 14v8m-4-4h8',
  'M16 4l10 4v9q-1 6-10 11Q7 23 6 17V8zM11 13l5-2 5 2v4l-5 4-5-4z',
  'M6 5h6q0 9 8 0h6l-2 7 3 3v12H5V15l3-3zM5 20h22M12 20v7m8-7v7M16 11v6m-3-3h6',
  'M16 3q2 1 2 5v4l10 6v2l-10-2v6l4 2v2l-6-1-6 1v-2l4-2v-6L4 20v-2l10-6V8q0-4 2-5Z',
  'M4 13a6 6 0 0 1 12 0H4zM6 13q1 9 8 3v-3M3 25l1-4 4-2 3 3 3-3 4 2 1 4H3zM18 8q8-4 10 5H18m2 3q6 3 6-3m-5 7 4-1 4 3v3h-7',
  'M9 7h18m-9 0v5m-5 0h9l6 5v4H13l-3-4-7-2V9l3 5h6zM3 15l-1 3m17-6v5h9M16 21v4m7-4v4m-10 0h12l3-1',
  'M16 5a11 11 0 1 1-.01 0M16 2v7m0 14v7M2 16h7m14 0h7M16 12a4 4 0 1 1-.01 0',
  'M16 2l3 10 10 9v3l-10-4v4l4 4-7-1-7 1 4-4v-4L3 24v-3l10-9zM16 9v8M7 17v-5m18 5v-5',
  'M3 15l4-4h16l4-6h2l-1 11-5 2H5zM14 11l4-6h4l-2 6M13 18l5 5h4l-3-5M9 18l-5 7m8-7-6 11m18-10-4 10',
  'M5 13h22v6H5zM3 19h26v6H3zM13 13v6m7-6v6m-4 0v6M6 13l5-7m-2 0l4 3m8 4 5-7m-3 0 4 3',
  'M4 12h11V8h9v6H4zM17 14v4h5v-4m-2 4 5 10m-5-10-1 10m0-10-7 9m8-19V4h4v4M4 10v6m1-6h6',
  'M6 6l10-3 10 3v12l-3 6-7 5-7-5-3-6zM10 9h12v5H10zM12 20l4 3 4-3',
  'M14 16L27 4l2 3-13 12M5 18h11v4H5zM8 22l-5 6m11-6 9 5M15 25a4 4 0 1 1-8 0 4 4 0 0 1 8 0z',
  'M2 19h28l-5 6H7zM7 19v-5h16v5m-13-5v-4h7v4M13 10V4m0 2h5m3 8 7-6m-3 7 5-4M3 28l5-1 5 1 6-1 5 1 5-1'
];
const icon=id=>'<svg class="watch-icon" viewBox="0 0 32 32" aria-hidden="true"><path d="'+icons[id-1]+'"/></svg>';
function set(el,text) {
  if(el.textContent!==text)el.textContent=text;
}
function meter(bar,fraction){
  const value=Math.round(100*fraction);
  if(bar._value!==value){bar.style.width=value+'%';bar._value=value;}
}
import { CAPTURE_SECONDS } from './watch-breach.js';
const typeNames=['空袭','步兵','武直','轰炸','驾机','炮艇','工事','哨戒','盾兵','野炮','舰炮'];
const hotkey=id=>SHOP[id-1]?.hotkey??(id%10);
const itemId=key=>SHOP.find(item=>String(hotkey(item.id))===key)?.id;
const duties={aid:'救助',repair:'抢修',awaitAid:'重伤',aboard:'机上',rope:'索降',landing:'落地',move:'机动',cover:'掩护',wounded:'回撤',shelter:'避险',riding:'乘车',dismount:'下车',recover:'休整',build:'构筑'};
function supportText(s,item){
  const n=item.id;
  if(item.team){
    if(s.squad.length===SQUAD_LIMIT)return '满编';
    if(waitingSeats(s,n))return '待命 '+waitingSeats(s,n);
    return String(shopStatus(s,n).price);
  }
  if(item.deploy){
    if(s.stock[n])return '按住部署';
    const count=fieldCount(s,n);
    if(n===12 && count)return count+'挺 '+Math.ceil(Math.min(...s.sentries.map(o=>o.hp/o.maxHp))*100)+'%';
    if(count)return count+' / '+item.limit;
  }
  if(s.stock[n])return '就绪';
  if(item.barrage){
    const m=s.battery.missions.find(o=>o.kind===item.barrage);
    if(m)return m.next?'着弹 '+m.next+'/'+m.shells.length:(m.spec.delay-m.t).toFixed(1)+' 秒';
  }
  if(n===5 && s.wing.jetActive)return '投弹';
  if(n===7 && s.wing.heloActive)return s.wing.helo?'机体 '+Math.ceil(100*s.wing.helo.hp/s.wing.helo.maxHp)+'%':'坠落中';
  if(s.cool[n]>0)return '冷却 '+Math.ceil(s.cool[n]);
  return String(item.price);
}

const roadName={truck:'运兵车',suv:'越野车',btr:'BTR 装甲车',hind:'武装直升机'};
function briefing(s,wp){
  if(s.cleared===9)return '东侧车队集结　·　瞄准时按住 Shift 架枪';
  if(s.cleared===14)return '暴风雪逼近　·　按住 T 指挥队员守住侧翼';
  if(s.cleared===19)return '干扰器即将启动　·　寻找橙红信号源';
  if(s.cleared===5)return '设施可能遭袭　·　靠近按住 H 维修';
  if(s.plan.final)return '最终波　·　三线合围，备好反装甲火力';
  if(!s.cleared)return '每波须全歼敌军　·　守住一楼，留意后门';
  const vehicles=s.plan.units.filter(o=>o.vehicle).map(o=>o.role);
  if(!vehicles.length)return '离开火线恢复体力，按 T 指挥友军集火';
  const incoming=vehicles.map(kind=>roadName[kind]).join('、');
  if(vehicles.includes('btr')){
    if(wp.launch!=='rpg'&&!s.claimed.has('rpg'))return '装甲来袭　·　南墙取 RPG 或按 5 空袭';
    return vehicles.includes('hind')?'RPG 直击　·　BTR 四发，武装直升机两发':'BTR 来袭　·　满血需 RPG 直击四发';
  }
  if(vehicles.includes('hind'))return '武装直升机来袭　·　满血需 RPG 直击两发';
  if(s.cleared===1)return '发现敌方越野车　·　拦截驾驶员可迫使车辆失控';
  if(s.cleared===2)return '运兵车接近　·　长按 T 可命令小队守住一楼';
  return '侦察发现'+incoming+'　·　按 T 标记集火';
}

export function watchHUD(s,kit) {
  const root=document.createElement('aside');
  root.className='watch-status';
  root.innerHTML=`
    <section class="watch-wave">
      <div class="watch-id"><span>长夜守望</span> <time></time></div>
      <div class="watch-count"><strong></strong><b></b></div>
      <div class="watch-line"><i></i></div>
      <div class="watch-next"></div>
      <div class="front-link" hidden></div>
    </section>
    <section class="watch-wallet">
      <div class="watch-money"><span>军费</span><b></b></div>
      <div class="watch-armor"><span>护甲</span><b></b></div>
      <div class="watch-line"><i></i></div>
      <div class="watch-command"><kbd>B</kbd> 整备　<kbd>Tab</kbd> 支援</div>
      <div class="watch-squad" hidden>
        <div class="watch-strength"><span>雪隼小队</span><b></b></div>
        <div class="watch-troops">${Array.from({length:SQUAD_LIMIT},(_,i)=>`
          <div class="watch-soldier" hidden><b>${i+1}</b><span></span><div class="watch-line"><i></i><i class="watch-plate"></i></div><strong></strong></div>
        `).join('')}</div>
      </div>
      <div class="watch-receipt"></div>
    </section>
    <section class="watch-quick">${SHOP.slice(4).map(item=>`
      <div><kbd>${hotkey(item.id)}</kbd> ${typeNames[item.id-5]}<span></span></div>`).join('')}</section>
    <section class="watch-break"><b></b><span></span></section>
    <section class="watch-border" hidden></section>`;
  HUD.root.append(root);
  // The first raster of the ribbons, lettering and overlay can compile
  // browser paint shaders. Submit those while the stage holds gameplay.
  let preview=document.createElement('div');
  preview.className='menu watch-overlay watch-warm';
  preview.inert=true;preview.setAttribute('aria-hidden','true');
  preview.innerHTML=reportContent(s,serviceRecord());
  HUD.root.append(preview);
  function ready(){preview?.remove();preview=null;}
  const el=q=>root.querySelector(q);
  // Cache corner bounds on layout changes. The aiming pass must never
  // force a synchronous reflow when a contact crosses a panel.
  const wallet=el('.watch-wallet'),wave=el('.watch-wave'),keys=el('.watch-quick');
  const corners={left:0,topL:0,right:0,topR:0};
  const sizes=typeof ResizeObserver!=='undefined'?new ResizeObserver(()=>{
    const a=wallet.getBoundingClientRect(),b=wave.getBoundingClientRect(),c=keys.getBoundingClientRect();
    if(!a.width||!b.width)return;
    corners.left=a.right;corners.topL=a.bottom;
    corners.right=innerWidth-Math.min(b.left,c.width?c.left:b.left);
    corners.topR=Math.max(b.bottom,c.bottom);
  }):null;
  for(const box of [wallet,wave,keys,root])sizes?.observe(box);
  const clockEl=el('time'), count=el('.watch-count strong'), total=el('.watch-count b');
  const waveBar=el('.watch-wave i'), detail=el('.watch-next'), money=el('.watch-money b');
  const armor=el('.watch-armor b'), armorBar=el('.watch-wallet i'), receipt=el('.watch-receipt');
  const quick=[...root.querySelectorAll('.watch-quick div')];
  const operation=el('.watch-id span'),link=el('.front-link');
  const notice=el('.watch-break'), title=el('.watch-break b'), instruction=el('.watch-break span');
  const border=el('.watch-border');
  const squad=el('.watch-squad'),strength=el('.watch-strength b');
  const bars=[...root.querySelectorAll('.watch-soldier')].map(row=>({
    row,hp:row.querySelector('strong'),bar:row.querySelector('i'),plate:row.querySelector('.watch-plate'),duty:row.querySelector('span')
  }));
  function squadHealth(){
    squad.hidden=!s.squad.length;
    if(squad.hidden)return;
    set(strength,s.squad.length+' / '+SQUAD_LIMIT);
    for(const [i,{row,hp,bar,plate,duty}] of bars.entries()){
      const m=s.squad.find(a=>a.squadId===i+1);
      row.hidden=!m;
      if(!m)continue;
      set(hp,String(Math.ceil(m.h.hp)));
      const elite=m.kind==='elite',shield=m.h.shield;
      row.classList.toggle('elite',elite);
      row.classList.toggle('broken',elite&&!shield);
      row.classList.toggle('plated',!!shield);
      row.classList.toggle('fragile',!!shield&&shield.hp<=shield.maxHp*.25);
      set(row.firstElementChild,elite?(shield?'盾':'破'):String(i+1));
      meter(plate,shield?Math.max(.01,shield.hp/shield.maxHp):0);
      const info=(m.callsign||'雪隼 '+(i+1)+' 号')+'　'+(m.roleName||'')+'　击杀 '+(m.record?.kills||0)+(shield?'　盾牌 '+Math.ceil(shield.hp)+' / '+shield.maxHp:elite?'　盾牌已毁':'');
      if(row.title!==info)row.title=info;
      set(duty,m.bleed>0?Math.ceil(m.bleed)+'秒':duties[m.duty]||'待命');
      meter(bar,m.h.hp/m.maxHp);
      row.classList.toggle('wounded',!!m.wounded);
      row.classList.toggle('struck',m.hitUntil>G.t+2.24);
    }
  }
  let briefingKey,help;
  function render() {
    root.hidden=!!G.sortie;
    if(root.hidden)return;
    const prep=s.phase==='prepare';
    const f=s.front,compact=!prep&&!key('Tab');
    root.classList.toggle('front-compact',compact);
    set(operation,f?.title||'长夜守望');
    let msg=f?.blocked?'静默 '+Math.ceil(6-s.time%10)+'″  ·  '+(f.jammed?'击毁干扰器':'抢修电台'):
      f?.silence?'通讯窗口 '+Math.ceil(10-s.time%10)+'″':f?.down?'故障　'+f.down:s.command?.label?'指令　'+s.command.label:'';
    if(f?.jammed&&!f.blocked)msg+='　·　干扰中';
    set(link,msg);link.hidden=!msg;
    const left=s.plan.units.length-s.sent+s.live.size;
    set(clockEl,clock(s.time));
    set(count,s.plan.final?'终局 25':'第 '+pad(prep?s.cleared+1:s.wave)+' 波');
    root.classList.toggle('last-wave',!!s.plan.final);
    set(total,prep?'整备 '+Math.ceil(s.timer)+'″':'剩余 '+left);
    const stage=s.plan.final&&!prep?(s.close?.push?'最后突击':s.close?.gridAt?'备用电源 '+Math.ceil(s.close.gridAt-s.waveTime)+'″':s.close?.failed?'装甲合围':s.close?.smoke?'烟幕掩护':'三线总攻'):s.plan.name;
    const cleanup=!prep&&s.sent===s.plan.units.length&&left<=3;
    set(detail,cleanup?'全歼目标　·　已消灭 '+s.waveKills+' / '+s.plan.units.length:
      stage+'　·　'+(prep?'来袭 '+s.plan.units.length+' 个目标':'击杀 '+s.kills));
    meter(waveBar,prep?s.timer/preparationSeconds(s.cleared):1-left/s.plan.units.length);
    set(money,String(s.money));
    set(armor,Math.ceil(s.armor)+' / '+s.maxArmor);
    meter(armorBar,s.armor/s.maxArmor);
    squadHealth();
    const paid=s.receipt;
    set(receipt,s.time<s.casualty?.until?'雪隼 '+s.casualty.id+' 号阵亡':
      s.time<s.shieldBreak?.until?'雪隼 '+s.shieldBreak.id+' 号破盾':
      s.time<s.damageNotice?.until?s.damageNotice.text:paid && s.time<paid.until?paid.label+' +'+paid.cash:'');
    for(let i=0;i<quick.length;i++){
      const row=quick[i],item=SHOP[i+4];
      set(row.lastElementChild,supportText(s,item));
      row.classList.toggle('ready',!!s.stock[item.id]);
      row.classList.toggle('active',item.id===5?s.wing.jetActive:item.team?s.squad.length===SQUAD_LIMIT:item.id===7?s.wing.heloActive:
        item.barrage?s.battery.missions.some(o=>o.kind===item.barrage):!!item.deploy&&fieldCount(s,item.id)>0);
      row.classList.toggle('critical',item.id===7&&s.wing.helo?.hp<s.wing.helo?.maxHp*.33);
    }
    notice.hidden=!prep || s.outside>0 || !!s.building;
    if(prep){
      set(title,s.plan.final?'第 25 波　·　最终防御':s.bonus?'守住第 '+s.cleared+' 波　军费 +'+s.bonus:'守住雷达站');
      const key=s.cleared+'/'+kit.weapon.launch;
      if(briefingKey!==key){briefingKey=key;help=briefing(s,kit.weapon);}
      const html=help+'<br><kbd>B</kbd> 整备　<kbd>Enter</kbd> 提前开始';
      if(instruction._text!==html){instruction.innerHTML=html;instruction._text=html;}
    }
    const post=s.post;
    border.hidden=!(s.outside>0||post?.occupied);
    if(s.outside>0)set(border,'返回雷达站　'+Math.max(0,Math.ceil(10-s.outside))+' 秒');
    else if(post?.occupied)set(border,post.contested?'站内交火　·　清除入侵者':
      '敌军占领中　·　返回一楼　'+Math.ceil(CAPTURE_SECONDS-post.held)+' 秒');
  }

  function buy(id) {
    if(!s.shopping)return;
    const status=shopStatus(s,id,kit);
    const item=SHOP[id-1];
    const note=HUD.menu.querySelector('.watch-note');
    if (status.ok && purchase(s,id,kit)) {
      note.textContent=item.name+'　−'+status.price+(s.treat?.id===id?'　返回后使用 '+s.treat.duration.toFixed(1)+' 秒，受击中断退款':item.team?'　待命 '+waitingSeats(s,id)+' 人，返回后按 '+hotkey(id)+' 呼叫':
        item.barrage?'　交战时按 '+hotkey(id)+' 标点，再按 Enter 开火':item.deploy?'　对准地面，按住 '+item.hotkey+' 部署，松开取消':item.manual?'　返回后按 '+hotkey(id)+' 出击':id===7?'　返回后按 7 呼叫':id>=5?'　战斗中按 '+hotkey(id)+' 呼叫':'　已补给');
      note.classList.remove('refused');
      s.kitSound=['','ammo','medic','clasp','stock'][id]||'push';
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
    set(menu.querySelector('.watch-kit'),'生命 '+Math.ceil(kit.player.health)+'　护甲 '+Math.ceil(s.armor)+' / '+s.maxArmor+'　接防 '+Math.max(2,s.squad.length)+' 人');
    for(const button of menu.querySelectorAll('[data-watch-key]')){
      const id=itemId(button.dataset.watchKey), {ok,reason,count,price}=shopStatus(s,id,kit);
      if(id<=4&&s.phase==='combat'){
        const t=[0,1.05,1.55,1.9,2.25][id]*(s.facility?.online(id===1?'ammo':'med')===false?1.55:1);
        set(button.querySelector('em'),['','补满备弹','补生命与投掷物','补满护甲','护甲上限 +40'][id]+' · '+t.toFixed(1)+' 秒');
      }
      if(SHOP[id-1].team){
        set(button.querySelector('.watch-cost b'),String(price));
        set(button.querySelector('em'),(count===1?'补员 1 人':waitingSeats(s,id)?'待命 '+waitingSeats(s,id)+' 人':id===13?'MP5 / 手枪，破盾不补':'机降、摩托或越野车')+' · 在场 '+s.squad.length+'/6');
      }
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
    play(s.kitSound||'push',{rate:1.16,vol:s.kitSound?.51:.32,rev:.04});s.kitSound=null;
  }
  let mapKeys;
  function designate(item,launch){
    if(G.paused||s.shopping||G.sortie||input.waiting)return;
    s.shopping=true; s.keyLook=input.keyLook; s.capture=input.locked;
    G.paused=true;releaseLock();s.wing.pause(true);suspendAudio();
    s.battery.stage(item.barrage);
    mapKeys=fireMap(s,item,point=>{
      mapKeys=null;closeShop();
      if(point)launch(point);
      else {s.battery.stage(null);HUD.toast('已取消标点 · 炮击次数保留');}
    });
  }
  function openShop(){
    if(s.phase==='victory'||G.sortie || s.shopping || G.paused || needsStage() || input.waiting || !kit.player.alive || G.state!=='play')return;
    s.engineer?.cancel();
    s.shopping=true; s.keyLook=input.keyLook; s.capture=input.locked;
    G.paused=true; releaseLock(); s.wing.pause(true); suspendAudio();
    const line=item=>`
      <button type="button" data-watch-key="${hotkey(item.id)}" aria-keyshortcuts="${hotkey(item.id)}">
        <kbd>${hotkey(item.id)}</kbd>${icon(item.id)}
        <span><b>${item.name}</b><em>${item.text}</em></span>
        <span class="watch-cost"><b>${item.price}</b><small></small></span>
      </button>`;
    HUD.showMenu('watch-overlay',`
      <article class="watch-shop" role="dialog" aria-modal="true" aria-labelledby="watch-store-title">
        <header><div><small>长夜守望　 /　行动暂停</small><h2 id="watch-store-title">战地整备</h2></div>
          <div class="watch-funds">可用军费 <b></b><span class="watch-kit"></span></div></header>
        <div class="watch-items">
          <section><h3>单兵整备 <span>按住 J 构筑掩体</span></h3>${[1,2,3,4,11].map(n=>line(SHOP[n-1])).join('')}</section>
          <section><h3>地面支援 <span>炮击需手动标点</span></h3>${[6,13,12,14,15].map(n=>line(SHOP[n-1])).join('')}</section>
          <section><h3>空中作战 <span>出击时由友军接防</span></h3>${[5,7,8,9,10].map(n=>line(SHOP[n-1])).join('')}</section>
        </div>
        <footer><div class="watch-note" role="status">按对应键购买　·　支援击杀获半额赏金</div>
          <button data-a="resume" type="button"><kbd>B</kbd> 返回阵地</button></footer>
      </article>`,{
      '[data-watch-key]':e=>buy(itemId(e.currentTarget.dataset.watchKey)),
      '[data-a=resume]':closeShop,
    });
    refreshStore();
    HUD.menu.querySelector('[data-a=resume]').focus({preventScroll:true});
  }
  // B is an explicit modal action. Normal prep never steals pointer lock.
  // Capturing Escape here avoids toggling the game's own pause dialog too.
  function keydown(e){
    if(mapKeys)return mapKeys(e);
    if(s.phase==='victory'||G.sortie || e.ctrlKey || e.altKey || e.metaKey || G.state!=='play')return;
    if(e.code==='KeyB' && !G.paused && !e.repeat){
      e.preventDefault();e.stopImmediatePropagation();openShop();return;
    }
    if(!s.shopping)return;
    if(e.code==='KeyB'||e.code==='Escape'){
      e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)closeShop();return;
    }
    if(/^(?:(?:Digit|Numpad)[0-9]|Key[JKLUO])$/.test(e.code)){
      e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)buy(itemId(e.code.slice(-1)));
      return;
    }
    if(e.code.startsWith('Arrow')||e.code==='Tab'){
      e.preventDefault();e.stopImmediatePropagation();
      const list=[...HUD.menu.querySelectorAll('button')];
      const i=list.indexOf(document.activeElement);
      let next=(i+(e.code==='ArrowUp'||e.shiftKey?-1:1)+list.length)%list.length;
      if(e.code==='ArrowLeft'||e.code==='ArrowRight'){
        // Use the live grid: three departments, two compact columns, or a
        // single narrow list. Prefer the nearest row in the adjacent column.
        const cur=list[i]?.getBoundingClientRect(),dir=e.code==='ArrowLeft'?-1:1;
        next=i>=0&&i<list.length-1?i:0;
        let best=Infinity;
        if(cur&&i!==list.length-1)list.slice(0,-1).forEach((b,j)=>{
          const rect=b.getBoundingClientRect(),dx=(rect.left-cur.left)*dir;
          if(dx<1)return;
          const rank=dx+Math.abs(rect.top-cur.top);
          if(rank<best){next=j;best=rank;}
        });
      }
      list[next].focus({preventScroll:true}); list[next].scrollIntoView({block:'nearest'});
    }
  }
  addEventListener('keydown',keydown,true);
  return { render, openShop, designate, corners, ready, dispose(){
    ready();sizes?.disconnect();
    removeEventListener('keydown',keydown,true);
    if(s.shopping){HUD.hideMenu();G.paused=false;}
    root.remove();
  }};
}

function reportContent(s,archive) {
  const best=survivalBest(s.difficulty),f=s.feats;
  const earned=ribbons.map(([name,rule],i)=>{
    const bit=1<<i,won=f.medals&bit,active=archive.medals&bit;
    const state=f.first&bit?'首次获得':won?'本轮获得':active?'已获得':'尚未获得';
    return `<div class="${won?'won':active?'held':'locked'}" title="${state} · ${rule}">
      <i aria-hidden="true"></i><div><b>${name}</b>${f.first&bit?'<em>新</em>':''}<span>${rule}</span></div></div>`;
  }).join('');
  const total=ribbons.filter((_,i)=>archive.medals&(1<<i)).length;
  const metric=(name,n)=>'<div><span>'+name+'</span><b>'+n+'</b></div>';
  return `
    <article class="watch-report" role="dialog" aria-labelledby="watch-report-title" aria-modal="true">
      <header><div><small>长夜守望　 /　雷达站</small>
        <h2 id="watch-report-title">${s.phase==='victory'?'演练胜利':s.overrun?'雷达站被攻占':s.outside>=10?'阵地失守':'守望结束'}</h2></div>
        <div class="watch-funds">${s.record?'刷新纪录':'最佳纪录'} <b>${pad(best.wave)}</b> 波</div></header>
      <div class="watch-stats">
        ${metric('守住波次',pad(s.cleared))}${metric('坚守时间',clock(s.time))}
        ${metric('累计击杀',s.kills)}${metric('支援击杀',s.supportKills)}
      </div>
      <div class="watch-log">
        ${metric('击落武直',f.air)}${metric('摧毁 BTR',f.armor)}${metric('个人爆头',f.heads)}
        ${metric('夺回一楼',f.retakes)}${metric('连续无伤',f.streak+' 波')}${metric('友军阵亡',f.lost)}
      </div>
      <div class="watch-awards">
        <h3>演练勋章　${total} / ${ribbons.length}
          <small>${f.personal.length?'刷新个人纪录　'+f.personal.join('、'):'金色标记本轮获得的勋章'}</small>
        </h3>
        <div>${earned}</div>
      </div>
      ${s.rosterLog?.length?'<details class="front-roster"><summary>雪隼小队　/　参战记录</summary>'+s.rosterLog.map(m=>'<div><b>'+m.name+'</b>　'+m.role+'　·　击杀 '+m.kills+'　救助 '+m.rescues+'　维修 '+m.repairs+(m.fallen?'　阵亡':'')+'</div>').join('')+'</details>':''}
      <p>${s.phase==='victory'?'25 波全数守住　 /　 ':''}获得军费 ${s.earned}　 /　 消耗 ${s.spent}　 /　 ${G.diff.name}</p>
      <footer><button data-a="home">返回标题</button>
        <button data-a="retry">重新挑战</button></footer>
    </article>`;
}

export function watchReport(s){
  s.ui.ready();
  HUD.showMenu('watch-overlay',reportContent(s,award(s)),{
    '[data-a=home]':()=>G.showTitle(),
    '[data-a=retry]':()=>G.onRetry(90),
  });
  HUD.menu.querySelector('[data-a=retry]').focus({preventScroll:true});
}
