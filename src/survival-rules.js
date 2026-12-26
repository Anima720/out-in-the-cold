import { read, save } from './preferences.js';

// A file or offline build can still keep a session record through preferences.js.
const RECORD = 'survival_best';
export function survivalBest() {
  try {
    const { wave, kills, time } = JSON.parse(read(RECORD));
    if ([wave,kills,time].every(n=>Number.isSafeInteger(n)&&n>=0)) return { wave, kills, time };
  } catch {}
  return { wave:0, kills:0, time:0 };
}
export function saveRecord(s) {
  const r=survivalBest();
  if (s.cleared<r.wave || s.cleared===r.wave && s.kills<=r.kills) return false;
  save(RECORD, JSON.stringify({wave:s.cleared, kills:s.kills, time:Math.floor(s.time)}));
  return true;
}

// Each row defines successive fire teams, not just a weighted draw of guns.
// Lanes use the station's north gate and the breaks in its east and west fences.
const FORMATIONS = [
  ['北坡前哨', ['north'], ['ak','ak','smg','ak','ak12'], 3],
  ['双翼夹击', ['west','east','north'], ['smg','ak','ak12','ak','saiga','smg'], 3],
  ['远距压制', ['north','east','north','west'], ['svd','ak','ak','pkm','ak12','smg'], 4],
  ['破门突击', ['north','west','east'], ['rpg','smg','ak12','saiga','smg','ak','pkm'], 4],
  ['重装纵队', ['north','east','west','north'], ['jugg','ak12','pkm','ak','rpg','smg','ak'], 5],
  ['雪线奔袭', ['east','west','north','east'], ['smg','saiga','ak12','smg','pkm','ak12'], 5],
  ['交叉火力', ['west','north','east'], ['pkm','ak12','svd','ak','rpg','ak12','smg'], 3],
  ['铁幕合围', ['north','west','east','north'], ['jugg','ak12','rpg','pkm','smg','svd','ak12'], 4],
];
export function wavePlan(n) {
  const pattern=n<=5 ? n-1 : n%5===0 ? 7 : [5,6,3,1,2,4][(n-6)%6];
  const [name,lanes,roles,size]=FORMATIONS[pattern];
  const tempo=Math.log2(1+(n-1)/5);
  const total=[0,5,8,10,13,15][n] ?? Math.min(74, 16+Math.floor(10*(tempo-1)+.16*n)) + (n%5===0 ? 4 : pattern===5 ? 2 : 0);
  const cap=Math.min(16,4+n);
  const gap=Math.max(.23, .72/(1+.62*tempo));
  const maxHeavy=n<10?1:n<20?2:3;
  const units=[];
  let heavy=0;
  for (let i=0;i<total;i++) {
    const team=Math.floor(i/size);
    let role=roles[i%roles.length];
    if (role==='jugg' && ++heavy>maxHeavy) role='ak12';
    if (n>8 && i%9===7 && role==='ak') role='svd';
    const lane=lanes[(team+(n>5?Math.floor(n/5):0))%lanes.length];
    const bounty=role==='jugg'?140:['pkm','svd','rpg'].includes(role)?60:40;
    // The rest after a team is tied to actual dispatch time. A blocked queue
    // never empties in a single frame after the player breaks a formation.
    const rest=(i+1)%size===0 ? Math.max(.6,3.4-.84*tempo) : 0;
    units.push({role,lane,bounty,gap:gap+rest,slot:i%size,team});
  }
  return {name,units,cap,tempo,bonus:Math.min(240,110+10*n)};
}

export const preparationSeconds=cleared=>cleared?Math.max(9,15-Math.floor(cleared/3)):9;
export function createRun() {
  return {
    phase:'prepare', time:0, timer:preparationSeconds(0), wave:0, cleared:0, plan:wavePlan(1),
    serial:0, sent:0, live:new Map(), waveTime:0, waveKills:0, kills:0, supportKills:0,
    money:200, earned:0, spent:0, armor:0, maxArmor:80, bonus:0, stock:{}, cool:{},
    absorb(amount) {
      const stopped=Math.min(this.armor,amount*.7);
      this.armor-=stopped;
      return amount-stopped;
    }
  };
}
function pay(s,amount) {
  s.money+=amount; s.earned+=amount;
  return amount;
}
export function resolveEnemy(s,id,cause) {
  if (s.phase!=='combat' || !s.live.has(id)) return 0;
  const unit=s.live.get(id);
  s.live.delete(id);
  if (cause==='retreat') return 0;
  s.kills++; s.waveKills++;
  if (cause==='support') s.supportKills++;
  return pay(s,unit.bounty*(cause==='support'?.5:1));
}
export function advance(s,dt,skip,spawn) {
  if (s.phase==='dead' || dt<=0) return;
  s.time+=dt; s.timer-=dt;
  for(const key in s.cool) s.cool[key]=Math.max(0,s.cool[key]-dt);
  if (s.phase==='prepare') {
    if (!skip && s.timer>0) return;
    s.wave=s.cleared+1; s.phase='combat'; s.sent=0;
    s.timer=0; s.waveTime=0; s.waveKills=0; s.bonus=0;
  }
  s.waveTime+=dt;
  const {units,cap,bonus}=s.plan;
  if (s.sent<units.length) {
    if (s.live.size>=cap || s.timer>0) return;
    const unit=units[s.sent++], id=++s.serial;
    s.live.set(id,unit); s.timer=unit.gap;
    spawn(unit,id);
    return;
  }
  if (s.live.size) return;
  // An inaccessible actor can withdraw without yielding money. A completely
  // unattended wave neither pays, advances the record, nor builds up a queue.
  if (s.waveKills) {
    s.cleared=s.wave;
    s.bonus=pay(s, Math.round(bonus*s.waveKills/units.length));
    s.plan=wavePlan(s.cleared+1);
  }
  s.phase='prepare';
  s.timer=preparationSeconds(s.cleared);
}

export const SHOP = [
  {id:1, name:'弹药箱', price:80, text:'补足所有备弹，含发射器和下挂'},
  {id:2, name:'战地补给', price:130, text:'回满生命，补至 4 手雷、3 阔剑'},
  {id:3, name:'防弹插板', price:160, text:'补满护甲，可吸收 70% 伤害'},
  {id:4, name:'加固背心', price:440, text:'护甲上限 +40 并补满，限两次'},
  {id:5, name:'空对地打击', price:340, text:'投弹 5 枚，优先打击 T 标记目标', cooldown:30},
  {id:6, name:'步兵增援', price:540, text:'两人协防 50 秒，按 T 指挥集火', duration:50, cooldown:60},
  {id:7, name:'武装直升机', price:900, text:'留空 40 秒，自动追击地面目标', duration:40, cooldown:65},
];

function reserves({weapon:w,defs}) {
  const slots=[w.prim,'pistol',w.launch].filter(id=>id && w.st[id] && defs[id]).map(id=>[w.st[id],defs[id].reserve]);
  if(w.ub) slots.push([w.ub,w.ub.def.reserve]);
  return slots;
}
export function shopStatus(s,id,kit) {
  const item=SHOP[id-1];
  let reason='';
  if (!item || s.phase==='dead') reason='不可用';
  else if (s.stock[id]) reason='已备妥';
  else if (s.cool[id]>0) reason=Math.ceil(s.cool[id])+' 秒';
  else if (id===1 && reserves(kit).every(([slot,limit])=>slot.reserve>=limit)) reason='备弹已满';
  else if (id===2 && kit.player.health>=100 && kit.weapon.nades>=4 && kit.weapon.clay>=3) reason='补给已满';
  else if (id===3 && s.armor>=s.maxArmor) reason='护甲已满';
  else if (id===4 && s.maxArmor>=160) reason='已满级';
  else if (s.money<item.price) reason='差 '+(item.price-s.money);
  return {ok:!reason,reason};
}
export function purchase(s,id,kit) {
  if (!shopStatus(s,id,kit).ok) return false;
  const {weapon:w,player:p}=kit;
  if(id===1) {
    for(const [slot,limit] of reserves(kit)) slot.reserve=Math.max(slot.reserve,limit);
  } else if(id===2) {
    p.health=100; w.nades=Math.max(w.nades,4); w.clay=Math.max(w.clay,3);
  } else if(id===3 || id===4) {
    if (id===4) s.maxArmor+=40;
    s.armor=s.maxArmor;
  } else s.stock[id]=true;
  const price=SHOP[id-1].price;
  s.money-=price; s.spent+=price;
  return true;
}
export function callSupport(s,id,dispatch) {
  if (s.phase!=='combat' || !s.stock[id] || s.cool[id]>0) return false;
  const item=SHOP[id-1];
  if (!dispatch(item)) return false;
  s.stock[id]=false; s.cool[id]=item.cooldown;
  return true;
}

export function bestTarget(enemies,focus) {
  const candidates=enemies.filter(e=>e.h.alive && !e.h.hidden && !e.h.removed);
  if (candidates.includes(focus)) return focus;
  let best=null, score=-1;
  for (const e of candidates) {
    const p=e.h.pos;
    let value=0;
    for (const {h} of candidates) {
      const d2=(h.pos.x-p.x)**2+(h.pos.z-p.z)**2;
      value+=Math.max(0,1-d2/100);
    }
    if(value>score){ best=e; score=value; }
  }
  return best;
}
