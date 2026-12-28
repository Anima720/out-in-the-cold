import { filmStrip, bindAlbum, hasPortraits } from './front-album.js';
import { DYN, setAdaptive } from './pacing.js';
import { countSignals, journal } from './signals.js';
import { G, DIFF, mulberry32 } from './core.js';
import { HUD } from './hud.js';
import { input } from './input.js';
import { CHECKPOINT, previous, prefs, sliders, formatted, setMotion, setPref } from './preferences.js';
import { recordCount,ribbons } from './watch-ribbons.js';
import { survivalBest } from './survival-rules.js';
import { setMix } from './audio.js';
import { showTitleTheme, updateTitleVolume } from './title-theme.js';

const CHAPTERS = [
  [10, '01', '坍塌', '地下 430 米。矿灯还亮着，有人比你们更急着离开。'],
  [20, '02', '升井', '暴雪封住了矿区。货场里，最后一列运矿车即将出发。'],
  [0,  '03', '铁马', '沿车厢向前，夺回车头。北去的铁路穿过一座孤桥。'],
  [30, '04', '桥下余火', '断桥下，三短闪。顺着维修班留下的路标，打开通往冰面的南闸。'],
  [40, '05', '冰河急行', '一辆缴获的卡车，一条正在解冻的冬季便道。别让追兵封住峡口。'],
  [4,  '06', '最后阵地', '把情报送出去。只要信号还在，就有人能听见。'],
];
const NOTES = {
  recruit: '敌人命中率较低，受到的伤害减半，恢复快。适合初次行动。',
  veteran: '标准伤害和恢复速度。利用掩体，和队友交替推进。',
  hardcore: '敌人射击精准，伤害高，脱战后恢复更慢。',
};
const KEYS = [
  ['W A S D', '移动'], ['Shift', '冲刺'], ['C', '蹲伏'], ['空格', '跳跃 / 攀爬'],
  ['Q / E', '左右探身'], ['左 / 右键', '射击 / 瞄准'], ['R', '换弹'], ['F', '互动 / 近战'],
  ['1 / 2 / 3', '切换武器'], ['X', '下挂武器'], ['轻按 G', '快速投掷手雷'], ['按住 G', '蓄力，松开投掷'],
  ['来雷时按 G', '捡起回投'], ['4', '阔剑地雷'],
  ['T', '点按集火 · 按住指挥小队'], ['瞄准 + Shift','依托窗台、沙袋架枪'], ['H','长按维修设备'], ['Tab','展开支援栏'], ['冲刺 + C', '滑铲'], ['B', '战地商店 / 收录电报'], ['V', '近战'], ['I', '检视武器'], ['P', '战地摄影 · 左键对焦，S 保存'], ['F3', '帧率和分辨率'], ['F11', '全屏'], ['Esc', '暂停 / 返回'],
];
const group = (title, tag, values, active) => `<div class="option"><span>${title}</span><div class="seg">${values.map(([k, label]) =>
  `<button data-${tag}="${k}" aria-pressed="${active === k}">${label}</button>`).join('')}</div></div>`;
const motionHint = () => prefs.steady
  ? '冲刺不变焦，横移不侧倾，减轻落地和载具颠簸。'
  : '保留冲刺变焦、镜头侧倾和落地起伏。';
export function settings(q) {
  return `<div class="pref-list">
    ${group('镜头模式','motion',[['steady','舒适'],['classic','原版']],prefs.steady?'steady':'classic')}
    <div class="motion-hint" aria-live="polite">${motionHint()}</div>
    ${group('中心参考点','dot',[['1','开'],['0','关']],String(prefs.dot))}
    ${G.survival?'<div class="option"><span>演习难度</span><b>'+G.diff.name+'　·　本轮已锁定</b></div>':group('难度', 'd', Object.entries(DIFF).map(([k,d]) => [k,d.name]), G.diffKey)}
    ${group('画质', 'q', [['low','低'],['medium','中'],['high','高']], q)}
    ${group('渲染分辨率','rate',[['1','动态 · 60 帧'],['0','固定']],DYN.enabled?'1':'0')}
    ${Object.entries(sliders).map(([k,[name,min,max,step]]) =>
    `<label class="option"><span>${name}</span><input type="range" min="${min}" max="${max}" step="${step}" value="${prefs[k]}" data-pref="${k}"><output>${formatted(k)}</output></label>`).join('')}
  </div><details class="keys"><summary>操作说明</summary><div>${KEYS.map(([key,action])=>`<b>${key}</b><span>${action}</span>`).join('')}</div></details>`;
}
export function applyPrefs() {
  input.sens = prefs.sens;
  document.documentElement.style.setProperty('--caption-scale', prefs.captions / 100);
  setMix();updateTitleVolume();
}
export function bindSettings(setQuality) {
  function optics(q) {
    for(const el of HUD.menu.querySelectorAll('[data-pref=focus],[data-pref=occlusion]')){
      const off=q==='low';
      el.disabled=off;
      el.nextElementSibling.textContent=off?'中 / 高':formatted(el.dataset.pref);
      el.parentElement.title=off?'切换到中或高画质后启用':el.dataset.pref==='focus'?
        '过场跟焦、武器检视和举镜近景。设为 0 可关闭。':'调节物体交界处的阴影。高画质还会处理第一人称武器和手套。';
    }
  }
  optics(G.renderQuality);
  for (const tag of ['q', 'd', 'rate', 'motion', 'dot']) {
    const buttons = HUD.menu.querySelectorAll(`[data-${tag}]`);
    for (const b of buttons) b.addEventListener('click', e => {
      e.stopPropagation();
      if (tag === 'q') {setQuality(b.dataset.q);optics(b.dataset.q);}
      else if (tag === 'rate') setAdaptive(b.dataset.rate==='1');
      else if (tag === 'dot') setPref('dot',+b.dataset.dot);
      else if (tag === 'motion') {
        setMotion(b.dataset.motion==='steady');
        HUD.menu.querySelector('.motion-hint').textContent=motionHint();
        for (const el of HUD.menu.querySelectorAll('[data-dot]'))
          el.setAttribute('aria-pressed',+el.dataset.dot===prefs.dot);
        for (const el of HUD.menu.querySelectorAll('[data-pref=shake],[data-pref=focus]')) {
          el.value=prefs[el.dataset.pref];
          el.nextElementSibling.textContent=formatted(el.dataset.pref);
        }
        optics(G.renderQuality);
      }
      else {
        G.setDiff(b.dataset.d);
        const el = HUD.menu.querySelector('[data-panel=chap] .chap-diff'); if (el) el.textContent = G.diff.name;
        HUD.menu.querySelectorAll('[data-go]').forEach(x => x.setAttribute('aria-pressed', x.dataset.go === G.diffKey));
      }
      buttons.forEach(x => x.setAttribute('aria-pressed', x === b));
    });
  }
  for (const r of HUD.menu.querySelectorAll('[data-pref]')) r.addEventListener('input', () => {
    const k = r.dataset.pref;
    setPref(k,+r.value); applyPrefs();
    r.nextElementSibling.textContent = formatted(k);
  });
}

function panel(id, title, body, sub='') {
  return `<section class="m-side" data-panel="${id}" inert aria-label="${title}">
    <header><h2>${title}</h2>${sub}<button data-close aria-label="关闭">×</button></header>${body}</section>`;
}
function select(id) {
  const target = id && HUD.menu.querySelector(`[data-panel="${id}"]`);
  const open = target && !target.classList.contains('on') ? target : null;
  HUD.menu.querySelectorAll('.m-side').forEach(el => {
    el.inert = el !== open; el.classList.toggle('on', el === open);
  });
  HUD.menu.querySelectorAll('.nav[data-p]').forEach(el => {
    const active = !!open && el.dataset.p === id;
    el.classList.toggle('sel', active); el.setAttribute('aria-expanded', active);
  });
  if (open) {
    open.scrollTop = 0;
    (id==='watch'?open.querySelector('[data-a=survival]'):open.querySelector('[aria-pressed=true], .chap, [data-record]'))?.focus({ preventScroll: true });
  }
}
export function closePanel() {
  const returnTo = HUD.menu.querySelector('.nav.sel');
  select(null); returnTo?.focus({ preventScroll: true });
}

function challengeBrief() {
  const {wave,kills,time}=survivalBest(G.diffKey);
  const clock=Math.floor(time/60)+'′ '+String(time%60).padStart(2,'0')+'″';
  return `<div class="watch-brief">
    <div class="watch-map"><img alt=""><div class="watch-scope" aria-hidden="true"><i></i><i></i><i></i></div>
      <small>北岸雷达站　 /　 防区 07</small><strong>风暴前线</strong>
      <span>夜间防御　·　25 波演练　 /　勋章 ${recordCount()} / ${ribbons.length}</span></div>
    <div class="front-diff"><span>演习难度</span>${Object.entries(DIFF).map(([k,d])=>'<button data-mode="'+k+'" aria-pressed="'+(G.diffKey===k)+'">'+d.name+'</button>').join('')}</div>
    <div class="watch-best"><div><small>最佳守住</small><b>${wave} 波</b></div>
      <div><small>击杀</small><b>${kills}</b></div><div><small>坚守时间</small><b>${clock}</b></div></div>
    <p>守住一楼，全歼每波敌军。敌军独占一楼 14 秒、离开 48 米防区达 10 秒或阵亡，演练即告失败。南墙枪架按 F 取枪。</p>
    <div class="watch-keys">
      <div><kbd>B</kbd>战地商店　<kbd>J</kbd>挖掩体　<kbd>K</kbd>架哨戒机枪</div>
      <div><kbd>5</kbd>空袭　<kbd>6</kbd>普通小队　<kbd>L</kbd>特种小队</div>
      <div><kbd>U</kbd>野炮　<kbd>O</kbd>舰炮（手动标点）　<kbd>7</kbd>武直</div>
      <div><kbd>8</kbd>选点轰炸　<kbd>9</kbd>驾驶舰载机　<kbd>0</kbd>炮艇</div>
      <div><kbd>T</kbd>按住指挥　<kbd>H</kbd>维修　<kbd>Enter</kbd>迎敌</div>
    </div>
    <button class="btn primary" data-a="survival">进入挑战 <span>›</span></button>
  </div>`;
}

export function showTitle(q, setQuality, begin) {
  const last = previous();
  const nav = (attr, label, small = '') => `<button class="nav" ${attr}><i></i>${label}${small ? `<small>${small}</small>` : ''}</button>`;
  const diff = `<div class="diffs">${Object.entries(DIFF).map(([k,d],i) =>
    `<button class="diff" data-go="${k}" aria-pressed="${G.diffKey===k}"><b>${d.name}<i>${'▰'.repeat(i+1)}</i></b><span>${NOTES[k]}</span></button>`).join('')}</div>`;
  const chapters = `<div class="chapters">${CHAPTERS.map(([k,n,t,d]) =>
    `<button class="chap" data-k="${k}"><img alt=""><small>${n}</small><b>${t}</b><span>${d}</span></button>`).join('')}</div>
    <div class="archive-film"><button data-film="full">重看尾声　›</button>
    <button data-film="flight">搜救彩蛋　›</button><button data-film="credits">演职员表　›</button></div>`;
  HUD.showMenu('title', `<figure class="title-frame"><img alt=""><figcaption></figcaption></figure><canvas class="flurries" aria-hidden="true"></canvas><div class="m-title">
    <div class="m-eyebrow"><i></i>西伯利亚　/　钻石矿区</div>
    <h1 class="m-word">弃于寒冬<span class="m-subtitle">OUT IN THE COLD</span></h1>
    <p class="m-premise">撤离名单上，三个人的名字已被划去。<br>地下 430 米，一盏矿灯还亮着。</p>
    <nav class="m-nav" aria-label="战役菜单">
      ${last === null ? '' : nav('data-a="cont"', '继续行动', CHECKPOINT.get(last))}
      ${nav('data-p="new"', last === null ? '开始战役' : '新战役')}
      ${nav('data-p="chap"', '章节选择')}
      ${nav('data-p="log"', '留灯人', '支线任务')}
      ${nav('data-p="watch"', '长夜守望', '生存挑战')}
      ${hasPortraits()?nav('data-p="album"', '随队底片', '小队留影'):''}
      ${nav('data-p="set"', '设置与按键')}
    </nav>
    <div class="m-note">MW3 非官方同人战役　 /　 中文字幕${window.__VOICE_SECONDS?.E_NIKO_01 ? ' · 英语 / 俄语配音' : ''}</div>
  </div>
  ${panel('new','选择难度','<img class="team-photo" alt="">'+diff)}
  ${hasPortraits()?panel('album','随队底片',filmStrip(),'<span class="chap-diff">小队留影</span>'):''}
  ${panel('chap','章节选择',chapters,`<span class="chap-diff">${G.diff.name}</span>`)}
  ${panel('log','留灯人',journal(),`<span class="chap-diff">夜班电报　${countSignals()} / 4</span>`)}
  ${panel('watch','长夜守望',challengeBrief(),'<span class="chap-diff">生存挑战</span>')}
  ${panel('set','设置与按键',settings(q),'<span class="chap-diff">雪线之光 R2</span>')}`, {
    '[data-a=survival]': () => begin(90,'sortie'),
    '[data-film]': e=>G.replayFilm(e.currentTarget.dataset.film),
    '[data-north]': e => begin(8,e.currentTarget.dataset.north),
    '[data-p]': e => select(e.currentTarget.dataset.p), '[data-close]': closePanel,
    '[data-go]': e => { G.setDiff(e.currentTarget.dataset.go); begin(10,'opening'); },
    '[data-a=cont]': () => begin(last), '.chap': e => { const k=+e.currentTarget.dataset.k; begin(k,k===10?'opening':undefined); },
  });
  bindSettings(setQuality);
  bindAlbum(HUD.menu);
  const brief=HUD.menu.querySelector('.watch-brief');
  function refreshBest(){
    const r=survivalBest(G.diffKey),n=brief.querySelectorAll('.watch-best b');
    n[0].textContent=r.wave+' 波';n[1].textContent=r.kills;
    n[2].textContent=Math.floor(r.time/60)+'′ '+String(r.time%60).padStart(2,'0')+'″';
    for(const b of brief.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mode===G.diffKey));
  }
  for(const b of brief.querySelectorAll('[data-mode]'))b.onclick=()=>HUD.menu.querySelector('[data-d="'+b.dataset.mode+'"]').click();
  for(const b of HUD.menu.querySelectorAll('[data-d]'))b.addEventListener('click',refreshBest);
  HUD.menu.querySelector('.nav').focus({ preventScroll: true });
  snow = HUD.menu.querySelector('canvas').getContext('2d');
  flakeTime = 0;
  showTitleTheme();
}

// Independent wind-borne snow and flare sparks on the title. No WebGL work behind the opaque cover.
let snow, flakeTime = 0;
const seed = mulberry32(1259);
const flakes = Array.from({length: 170}, (_,i) => ({
  x: seed(), y: seed(), z: .18 + seed() ** 2, ember: i < 28,
}));
const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)');
export function updateTitle(dt) {
  if (!snow || still.matches || document.hidden) return;
  flakeTime += dt;
  if (flakeTime < 1/32) return;
  const c = snow.canvas, w = innerWidth, h = innerHeight;
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  snow.clearRect(0, 0, w, h);
  const sw = Math.max(w, h*1672/941), sh = sw*941/1672;
  const ox = (w-sw)*.66 + sw*.763, oy = (h-sh)*.5 + sh*.653;
  for (const f of flakes) {
    f.x = (f.x + flakeTime * (.095 + .15*f.z)) % 1;
    const x = f.ember ? ox - f.x*w*.26*f.z : (1-f.x)*w;
    const y = f.ember ? oy - f.x*h*(.07+f.y*.19) + Math.sin(f.y*55+8*f.x)*6 : ((f.y+f.x*.7)%1)*h;
    snow.fillStyle = f.ember ? '#ffb581' : '#e3f4ff';
    snow.globalAlpha = (f.ember ? .94 : .34*f.z) * Math.sin(f.x*Math.PI);
    snow.beginPath(); snow.ellipse(x, y, 2.6*f.z, .8*f.z, f.ember ? .45 : -.56, 0, 6.284); snow.fill();
    if (!f.ember && f.x < flakeTime*(.095+.15*f.z)) f.y = (f.y+.7)%1;
  }
  flakeTime = 0;
}
