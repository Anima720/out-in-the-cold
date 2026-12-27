import { combatLog } from './watch-ribbons.js';
import { read, save } from './preferences.js';

// A file or offline build can still keep a session record through preferences.js.
const RECORD = 'survival_best';
export const SQUAD_LIMIT=6;
export const FINAL_WAVE=25;
export const waitingSeats=(s,id=6)=>s.stock[id]===true?2:s.stock[id]||0;
export const reservedSeats=s=>waitingSeats(s)+waitingSeats(s,13);
// The legacy slot remains the overall archive, with no guessed difficulty.
export function survivalBest(difficulty) {
  try {
    const { wave, kills, time } = JSON.parse(read(difficulty?RECORD+'_'+difficulty:RECORD));
    if ([wave,kills,time].every(n=>Number.isSafeInteger(n)&&n>=0)) return { wave, kills, time };
  } catch {}
  return { wave:0, kills:0, time:0 };
}
export function saveRecord(s) {
  if(s.difficulty){
    const archive=survivalBest();
    if (s.cleared>archive.wave || s.cleared===archive.wave && (s.kills>archive.kills ||
        s.cleared===FINAL_WAVE&&s.kills===archive.kills&&Math.floor(s.time)<archive.time))
      save(RECORD,JSON.stringify({wave:s.cleared,kills:s.kills,time:Math.floor(s.time)}));
  }
  const r=survivalBest(s.difficulty);
  const faster=s.cleared===FINAL_WAVE&&s.kills===r.kills&&Math.floor(s.time)<r.time;
  if (s.cleared<r.wave || s.cleared===r.wave && s.kills<=r.kills&&!faster) return false;
  save(s.difficulty?RECORD+'_'+s.difficulty:RECORD, JSON.stringify({wave:s.cleared, kills:s.kills, time:Math.floor(s.time)}));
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
const operations={
  10:['钢铁洪流',['east','north','east','west'],['jugg','pkm','ak12','rpg','ak','ak12','smg','pkm','saiga'],5],
  11:['雪幕初临',['west','east','east','north'],['svd','ak','smg','pkm','ak12','jugg'],3],
  13:['林线伏兵',['east','west','north','west'],['ak12','svd','smg','ak','saiga','ak12'],3],
  15:['白色风暴',['west','east','west','north','east'],['smg','saiga','ak12','jugg','smg','rpg','ak','pkm'],3],
  17:['暗哨',['north','east','north','west'],['svd','ak12','pkm','ak','rpg','jugg','smg'],4],
  19:['侧门危机',['east','west','west','east','north'],['saiga','pkm','ak12','smg','rpg','ak12'],3],
  20:['无线电静默',['north','east','west','east'],['pkm','svd','ak12','rpg','jugg','ak12','ak','smg','saiga'],4],
  21:['黎明之前',['west','north','east'],['jugg','ak12','smg','pkm','ak','svd'],3],
  23:['前沿告急',['east','west','north','west'],['rpg','ak12','smg','svd','jugg','pkm','saiga'],4],
  24:['雷霆前夜',['north','east','west','east','north'],['pkm','smg','ak12','rpg','saiga','jugg','ak12','svd'],4],
};
export function wavePlan(n) {
  const final=n===FINAL_WAVE;
  const pattern=n<=5 ? n-1 : n%5===0 ? 7 : [5,6,3,1,2,4][(n-6)%6];
  const [name,lanes,roles,size]=operations[n]||FORMATIONS[pattern];
  const tempo=Math.log2(1+(n-1)/5);
  const total=final?78:[0,5,8,10,13,15][n] ?? Math.min(74, 16+Math.floor(10*(tempo-1)+.16*n)) + (n%5===0 ? 4 : pattern===5 ? 2 : 0);
  const cap=Math.min(16,4+n);
  const gap=final?.205:Math.max(.23, .72/(1+.62*tempo));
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
    const teamGap=final?(team%5===4?1.6:.38):Math.max(.6,3.4-.84*tempo);
    const rest=(i+1)%size===0?teamGap:0;
    units.push({role,lane,bounty,gap:gap+rest,slot:i%size,team});
  }
  // Reserve tickets for the driver and dismounts in the dispatch queue.
  // Splitting up armor and aircraft gives a lone defender a fair first look.
  if(n>=2){
    const wave=n<6?['','','suv','truck','btr','hind'][n]:['suv','truck','btr','hind','btr','truck'][(n-6)%6];
    const attach=(role,offset,lane)=>{
      const light=role==='suv'||role==='truck';
      const i=light?offset:Math.min(units.length,offset+2);
      if(light){
        // A marksman stays in the ridge team even on a truck wave.
        for(let j=i;j<i+2;j++){
          if(['ak','ak12','saiga','smg'].includes(units[j].role))continue;
          const k=units.findIndex((u,k)=>k>=i+2&&['ak','ak12','saiga','smg'].includes(u.role));
          if(k>=0){
            const a=units[j],b=units[k];
            [a.role,b.role]=[b.role,a.role]; [a.bounty,b.bounty]=[b.bounty,a.bounty];
          }
        }
      }
      const bounty={suv:75,truck:90,btr:230,hind:260}[role];
      units.splice(i,0,{role,vehicle:true,lane,bounty,gap:light?1.6:1.3,slot:0,team:Math.floor(i/size)});
    };
    if(final){
      // Leave time for dismounts, then overlap armour with a helicopter.
      attach('truck',0,'west');
      attach('btr',12,'east');
      attach('hind',23,'west');
      attach('suv',40,'north');
      attach('btr',53,'west');
      attach('hind',66,'east');
    } else attach(wave,0,['west','east','north'][n%3]);
    if(!final && n>=8 && (n%2===0||n%5===0)){
      const follow=wave==='hind'||wave==='btr'?(n%3?'suv':'truck'):n%3===0?'btr':'hind';
      attach(follow,Math.floor(units.length*.56),['east','north','west'][n%3]);
    }
  }
  return {name:final?'最后防线':name,final,units,cap,tempo,bonus:final?1000:Math.min(240,110+10*n)};
}

export const preparationSeconds=cleared=>cleared===FINAL_WAVE-1?20:cleared?Math.max(9,15-Math.floor(cleared/3)):9;
export function createRun(difficulty) {
  return {
    difficulty,phase:'prepare', time:0, timer:preparationSeconds(0), wave:0, cleared:0, plan:wavePlan(1),
    feats:combatLog(),serial:0, sent:0, live:new Map(), waveTime:0, waveKills:0, kills:0, supportKills:0,
    money:200, earned:0, spent:0, armor:0, maxArmor:80, bonus:0, stock:{}, cool:{}, squad:[], transports:[],
    damageSerial:0,
    absorb(amount) {
      if(amount>0)this.damageSerial++;
      if(amount>0&&this.phase==='combat')this.feats.hurt=true;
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
  if(cause!=='kill'&&cause!=='support')return 0;
  const unit=s.live.get(id);
  s.live.delete(id);
  if(unit.role==='hind')s.feats.air++;
  if(unit.role==='btr')s.feats.armor++;
  s.kills++; s.waveKills++;
  if (cause==='support') s.supportKills++;
  return pay(s,unit.bounty*(cause==='support'?.5:1));
}
export function advance(s,dt,skip,spawn) {
  if (s.phase==='dead' || s.phase==='victory' || dt<=0) return;
  s.time+=dt; s.timer-=dt;
  for(const key in s.cool) s.cool[key]=Math.max(0,s.cool[key]-dt);
  if (s.phase==='prepare') {
    if (!skip && s.timer>0) return;
    s.wave=s.cleared+1; s.phase='combat'; s.sent=0;s.feats.hurt=false;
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
  // An absent actor, a late callback and an empty world are all distinct
  // from a confirmed elimination. Require the complete dispatch ledger.
  if(s.sent!==units.length||s.live.size||s.waveKills!==units.length)return;
  const f=s.feats;
  if(f.hurt)f.run=0;
  else {f.clean++;f.run++;f.streak=Math.max(f.streak,f.run);}
  s.cleared=s.wave;
  s.bonus=pay(s,bonus);
  if(s.cleared===FINAL_WAVE){
    s.phase='victory';s.timer=0;
    return;
  }
  s.plan=wavePlan(s.cleared+1);
  s.phase='prepare';s.timer=preparationSeconds(s.cleared);
}

export const SHOP = [
  {id:1, name:'弹药箱', price:80, text:'补足所有备弹，含发射器和下挂'},
  {id:2, name:'战地补给', price:130, text:'回满生命，补至 4 手雷、3 阔剑'},
  {id:3, name:'防弹插板', price:160, text:'补满护甲，可吸收 70% 伤害'},
  {id:4, name:'加固背心', price:440, text:'护甲上限 +40 并补满，限两次'},
  {id:5, name:'空对地打击', price:340, text:'优先轰炸 T 标记，削弱装甲目标', cooldown:30},
  {id:6, name:'普通小队', team:'regular', price:540, text:'机降、摩托或越野车，按 T 集火'},
  {id:7, name:'武装直升机', price:900, text:'自动掩护直至被击落，限一架', cooldown:0},
  {id:8, name:'舰载机轰炸', price:600, text:'俯视选点，20 秒内引导 3 轮轰炸', duration:20, cooldown:45, manual:true},
  {id:9, name:'驾驶舰载机', price:1200, text:'飞行 45 秒，机炮、火箭弹和炸弹', duration:45, cooldown:75, manual:true},
  {id:10, name:'空中炮艇', price:1800, text:'操炮 40 秒，自由切换火炮口径', duration:40, cooldown:90, manual:true},
  {id:11, hotkey:'J', name:'野战工事', price:120, text:'按住 J 挖筑雪垒，最多 3 处', deploy:true, limit:3, duration:1.38, cooldown:0},
  {id:12, hotkey:'K', name:'哨戒机枪', price:640, text:'按住 K 架设，自动索敌，限 2 挺', deploy:true, limit:2, duration:1.74, cooldown:0},
  {id:13, hotkey:'L', name:'特种小队', team:'elite', price:960, text:'MP5 与手枪，防爆盾破碎后无法恢复'},
  {id:14, hotkey:'U', name:'陆军野战炮', price:420, text:'手动标点，6 发徐进弹幕', barrage:'field', cooldown:32},
  {id:15, hotkey:'O', name:'战列舰炮击', price:850, text:'手动标点，3 发重炮齐射', barrage:'naval', cooldown:55},
];

export const fieldCount=(s,id)=>id===11?(s.covers?.filter(c=>c.owner==='player'&&!c.dead).length||0):(s.sentries?.length||0);

function reserves({weapon:w,defs}) {
  const slots=[w.prim,'pistol',w.launch].filter(id=>id && w.st[id] && defs[id]).map(id=>[w.st[id],defs[id].reserve]);
  if(w.ub) slots.push([w.ub,w.ub.def.reserve]);
  return slots;
}
export function shopStatus(s,id,kit) {
  const item=SHOP[id-1];
  const count=item?.team?Math.max(0,Math.min(2,SQUAD_LIMIT-s.squad.length-reservedSeats(s))):1;
  const price=item?.team&&count===1?item.price/2:item?.price;
  let reason='';
  if (!item || s.phase==='dead'||s.phase==='victory') reason='不可用';
  else if(id<=4&&s.treat) reason='整备中';
  else if(id<=4&&s.phase==='combat'&&s.treatUntil>s.time) reason=Math.ceil(s.treatUntil-s.time)+' 秒';
  else if (item.team&&!count) reason=s.squad.length===SQUAD_LIMIT?'已满编':'备妥 '+reservedSeats(s)+' 人';
  else if (id===7&&s.wing?.heloActive) reason=s.wing.helo?'在空中':'坠落中';
  else if (item.deploy && fieldCount(s,id)>=item.limit) reason='已达上限';
  else if (!item.team&&s.stock[id]) reason='已备妥';
  else if (s.cool[id]>0) reason=Math.ceil(s.cool[id])+' 秒';
  else if (id===1 && reserves(kit).every(([slot,limit])=>slot.reserve>=limit)) reason='备弹已满';
  else if (id===2 && kit.player.health>=100 && kit.weapon.nades>=4 && kit.weapon.clay>=3) reason='补给已满';
  else if (id===3 && s.armor>=s.maxArmor) reason='护甲已满';
  else if (id===4 && s.maxArmor>=160) reason='已满级';
  else if (s.money<price) reason='差 '+(price-s.money);
  return {ok:!reason,reason,price,count};
}
export function purchase(s,id,kit) {
  const {ok,price,count}=shopStatus(s,id,kit);
  if (!ok) return false;
  if(id<=4&&s.phase==='combat'){
    const damaged=s.facility?.online(id===1?'ammo':'med')===false;
    const duration=[0,1.05,1.55,1.9,2.25][id]*(damaged?1.55:1);
    s.treat={id,price,duration,t:0,serial:s.damageSerial};
  }else applyItem(s,id,kit,count);
  s.money-=price;s.spent+=price;
  return true;
}
export function useSupply(s,kit,dt,interrupt=false){
  const a=s.treat;
  if(!a)return;
  if(interrupt||a.serial!==s.damageSerial){
    s.money+=a.price;s.spent-=a.price;s.treat=null;
    return 'interrupted';
  }
  a.t+=dt;
  if(a.t<a.duration&&s.phase==='combat')return 'using';
  applyItem(s,a.id,kit,1);s.treat=null;
  s.treatUntil=s.time+(s.difficulty==='hardcore'?7:s.difficulty==='recruit'?1.5:4);
  return 'done';
}
function applyItem(s,id,kit,count){
  const {weapon:w,player:p}=kit;
  if(id===1) {
    for(const [slot,limit] of reserves(kit)) slot.reserve=Math.max(slot.reserve,limit);
  } else if(id===2) {
    p.health=100; w.nades=Math.max(w.nades,4); w.clay=Math.max(w.clay,3);
  } else if(id===3 || id===4) {
    if (id===4) s.maxArmor+=40;
    s.armor=s.maxArmor;
  } else if(SHOP[id-1].team)s.stock[id]=waitingSeats(s,id)+count;
  else s.stock[id]=true;
}
export function callSupport(s,id,dispatch) {
  const item=SHOP[id-1];
  if (!item || !s.stock[id] || s.cool[id]>0) return false;
  if(item.team){
    if(s.phase!=='prepare'&&s.phase!=='combat')return false;
    const seats=waitingSeats(s,id),count=Math.min(2,seats,SQUAD_LIMIT-s.squad.length);
    if(count<=0||!dispatch({...item,count}))return false;
    s.stock[id]=seats-count;
    return true;
  }
  if (s.phase!=='combat' && !(s.phase==='prepare' && (item.manual||item.deploy||id===7))) return false;
  if (id===7&&s.wing?.heloActive || item.deploy&&fieldCount(s,id)>=item.limit) return false;
  if (!dispatch(item)) return false;
  s.stock[id]=false; s.cool[id]=item.cooldown;
  if(item.manual && s.phase==='prepare'&&!s.plan.final)s.timer=0;
  return true;
}

export function bestTarget(enemies,focus) {
  const candidates=enemies.filter(e=>e.h.alive && !e.h.hidden && !e.h.removed && !e.h.sit && !e.ride && !e.vehicle?.air);
  if (candidates.includes(focus)) return focus;
  const armor=candidates.find(e=>e.vehicle?.kind==='btr');
  if(armor)return armor;
  let best=null, score=-1;
  for (const e of candidates) {
    const p=e.h.pos;
    let value=e.vehicle?1.3:0;
    for (const {h} of candidates) {
      const d2=(h.pos.x-p.x)**2+(h.pos.z-p.z)**2;
      value+=Math.max(0,1-d2/100);
    }
    if(value>score){ best=e; score=value; }
  }
  return best;
}
