// Long Watch. The director supplies the ordinary clock, AI, physics, player
// and HUD passes. No story checkpoint is loaded, saved or replayed here.
import { createStormYard } from './storm-yard.js';
import { beginFront, updateFront, workAtStation, bindAirBreak } from './storm-front.js';
import { G, THREE, reseed } from './core.js';
import { D, clearDialogue } from './director.js';
import { award } from './watch-ribbons.js';
import { prepareDawn,closingWave,standDown,daybreak,endDawn } from './watch-daybreak.js';
import { W } from './world.js';
import { P } from './player.js';
import { S, updateStation, ground5, setUplink } from './station.js';
import { previous } from './preferences.js';
import { WP, WDEF, giveWeapon } from './weapon.js';
import { HUD } from './hud.js';
import { play, musicMode, watchMusic, A } from './audio.js';
import { hit, input, releaseLock } from './input.js';
import { clearBlood } from './blood.js';
import { clearPickups } from './pickups.js';
import { batteries } from './watch-battery.js';
import { clear5, prepareSurvivalStation, updateSurvivalMines } from './part5.js';
import { updateIncoming } from './sortie-weapons.js';
import { invalidateStage } from './preflight.js';
import { airStage } from './sortie-stage.js';
import { battlefieldDamage } from './watch-damage.js';
import { engineers } from './watch-engineer.js';
import { createHostiles } from './watch-hostiles.js';
import { watchRadio } from './watch-radio.js';
import { createAirWing } from './wing.js';
import { advance, bestTarget, callSupport, createRun, saveRecord, SHOP, shopStatus, SQUAD_LIMIT } from './survival-rules.js';
import { clearSquad, deployEnemy, fireSupport, sendTeam, takeWatch, updateField } from './survival-field.js';
import { nearestSlot,canTake,rackChoice } from './rack-guide.js';
import { secureStation } from './watch-breach.js';
import { watchHUD, watchReport } from './survival-ui.js';

export const SURVIVAL=90;

// Keep the shared scene intact when the player immediately switches chapters.
function evening(){
  const {scene,renderer}=G;
  const sky=W.sky.material.uniforms;
  const fog=W.fogColor.clone(), fogColor=scene.fog.color.clone(), bg=scene.background.clone();
  const top=sky.top.value.clone(), bottom=sky.bot.value.clone(), night=sky.uNight.value;
  const sun=W.sun.color.clone(), hemi=W.hemi.color.clone(), ground=W.hemi.groundColor.clone();
  const dir=W.sunDir.clone(), wind=W.snowWind.clone();
  const target=W.fogTarget, density=W.fogDensity, sceneDensity=scene.fog.density;
  const intensity=W.sun.intensity, fill=W.hemi.intensity;
  const exposure=renderer.toneMappingExposure, env=scene.environmentIntensity;
  return ()=>{
    W.fogTarget=target; W.fogDensity=density; scene.fog.density=sceneDensity;
    W.fogColor.copy(fog); scene.fog.color.copy(fogColor); scene.background.copy(bg);
    sky.top.value.copy(top); sky.bot.value.copy(bottom); sky.uNight.value=night;
    W.sun.color.copy(sun); W.sun.intensity=intensity;
    W.hemi.color.copy(hemi); W.hemi.groundColor.copy(ground); W.hemi.intensity=fill;
    W.sunDir.copy(dir); sky.sunDir.value.copy(dir); W.snowWind.copy(wind);
    renderer.toneMappingExposure=exposure; scene.environmentIntensity=env;
  };
}
function lightStation(s) {
  const sky=W.sky.material.uniforms;
  s.night=.78;
  W.fogColor.set(0x385570);
  G.scene.fog.color.copy(W.fogColor); G.scene.background.copy(W.fogColor);
  W.fogTarget=W.fogDensity=G.scene.fog.density=.0123;
  sky.top.value.set(0x081c36); sky.bot.value.set(0x465e78); sky.uNight.value=s.night;
  W.sunDir.set(.395,.524,-.78).normalize(); sky.sunDir.value.copy(W.sunDir);
  W.sun.color.set(0xa6cfff); W.sun.intensity=1.04;
  W.hemi.color.set(0x93beec); W.hemi.groundColor.set(0x6e89ad); W.hemi.intensity=.51;
  G.renderer.toneMappingExposure=1.08; G.scene.environmentIntensity=.34;
  W.snowWind.set(2.55,-1.92,.34);
}

export function startSurvival() {
  leaveSurvival();
  G.leaveCave?.(); G.resetCombat?.();
  const s=G.survival=createRun(G.diffKey);
  s.stats=G.stats; s.death=G.onPlayerDeath; s.detach=detachRun;
  s.restoreLight=evening();
  reseed(90571);
  s.restoreStation=prepareSurvivalStation();
  D.ck=SURVIVAL; D.phase='survival'; D.t=D.rt=0;
  D.p5=D.sand=D.truck=D.grinch=null;
  G.levelUpdate=updateSurvival;
  G.stats={kills:0,hits:0,shots:0,deaths:0,t0:G.real};
  G.state='play'; G.paused=false; input.enabled=true;
  G.onPlayerDeath=()=>endRun(s);
  s.outside=0; s.claimed=new Set(); s.crateAt=0;
  invalidateStage();s.flightRig=airStage();
  s.engineer=engineers(s);
  s.battlefield=battlefieldDamage(s);
  s.facility=createStormYard(s);
  s.hostiles=createHostiles(s);
  s.battery=batteries(s,ground5);
  s.targets=()=>G.enemies.filter(e=>!e.ride&&!e.h.sit).concat(s.hostiles.targets);
  s.spawn=(unit,id)=>unit.vehicle?s.hostiles.spawn(unit,id):deployEnemy(s,unit,id);
  // A late impact or a recalled detachment belongs to exactly one defense.
  s.strike=(pos,radius,damage,payload)=>{
    if(G.survival!==s)return;
    fireSupport(s,pos,radius,damage);
    s.hostiles.strike(pos,radius,damage,true,payload);
  };
  s.takeWatch=seconds=>G.survival===s && takeWatch(s,seconds);
  s.wing=createAirWing({
    scene:G.scene, camera:G.camera, groundY:ground5,
    center:new THREE.Vector3(0,0,-20),
    getTargets:s.targets,
    radio:(code,info)=>s.radio?.(code,info),
    strike:(p,r,d,payload)=>{
      // The autonomous wing draws its own burst. Player ordnance goes
      // through FX.explosion instead, including rounds still in flight.
      if(payload==='bomb')s.battlefield.impact(p,1.11);
      s.strike(p,r,d,payload);
    },
  });
  s.net=watchRadio(s);s.radio=s.net.announce;prepareDawn(s);
  lightStation(s);
  beginFront(s,P,WP,WDEF);
  HUD.hideMenu(); HUD.root.classList.remove('letterbox');
  HUD.show(true); HUD.fade(0,0);
  s.ui=watchHUD(s,{player:P,weapon:WP,defs:WDEF}); s.ui.render();
  watchMusic('prep',s.cleared+1);
}
export function leaveSurvival(){
  if(G.survival) G.leavePart5();
}
// Both menu navigation and direct level handoffs retire the challenge here,
// after the station has released its actors and shared physics objects.
function detachRun(){
  const s=G.survival;
  if(!s)return;
  G.sortie?.stop();
  s.net.dispose();
  s.incoming=null;
  endDawn(s);s.flightRig.dispose();
  s.battery.dispose();
  s.facility?.dispose();s.battlefield?.dispose();s.engineer.dispose();
  s.hostiles.dispose();
  clearSquad(s);
  award(s);saveRecord(s);
  s.ui.dispose(); s.wing.dispose();
  if(HUD.menu.classList.contains('watch-overlay'))HUD.hideMenu();
  s.live.clear();
  s.approaches=null;
  for(const c of S.cover)c.used=null;
  for(const pane of S.panes)pane.mesh.visible=true;
  setUplink('off');
  G.onPlayerDeath=s.death;
  s.restoreStation(); s.restoreLight();
  G.stats=s.stats;
  G.survival=null; G.levelUpdate=null; G.groundFn=null; G.lvl=0;
  if(D.ck===SURVIVAL)D.ck=previous()??0;
  D.phase=''; D.p5=null;
}
function endRun(s){
  if(s.phase==='dead' || s.phase==='victory'|| G.survival!==s)return;
  s.hands=s.repair=null;
  s.phase='dead'; s.deathTime=0; s.record=saveRecord(s)||s.record;
  G.sortie?.stop();
  s.net.dispose();
  s.incoming=null;
  s.engineer.cancel();
  s.hostiles.pause();
  s.relief?.finish();
  for(const flight of s.transports)flight.snd?.setVol(0);
  s.wing.pause(true); musicMode('silence'); clearDialogue();
  HUD.setThreat(null); HUD.setPrompt(null);
  if(A.genLoop){ A.genLoop.stop(); A.genLoop=null; }
  HUD.show(false);
}
// Leave pickups available during the break. Sweep before dispatching the
// next column, including when Enter or a sortie skips the countdown.
function sweep(s){
  s.hostiles.sweep();
  for(const h of [...G.humans])if(!h.alive&&!h.removed)h.remove();
  clearPickups();clearBlood();
  s.sweepAt=null;
}
function victory(s){
  s.hands=s.repair=null;
  G.sortie?.stop();
  s.record=saveRecord(s)||s.record;
  s.incoming=null;s.battery.clear();s.engineer.cancel();s.relief?.finish();
  s.debrief=0;standDown(s);
  input.enabled=false;
  clearDialogue();HUD.setThreat(null);HUD.setPrompt(null);HUD.show(false);
  s.radio('victory');s.net.update(.001);
  watchMusic('victory',s.wave);
}
function endScreen(s){
  endDawn(s);
  G.state=s.phase==='victory'?'end':'fail'; input.enabled=false;
  releaseLock();
  s.net.dispose();s.battery.dispose();s.wing.dispose();
  s.hostiles.dispose();s.facility?.dispose();s.battlefield?.dispose();s.engineer.dispose();clearSquad(s);
  clearPickups();clear5();s.live.clear();
  watchReport(s);
}

function sendSupport(s,n,point) {
  const item=SHOP[n-1];
  if(G.sortie)return;
  if(s.treat||s.repair)return HUD.toast('请先完成整备');
  if(s.front?.blocked&&n!==11&&n!==12)return HUD.toast('电台静默　·　支援保留，等待通讯窗口');
  if(s.building)return HUD.toast('先完成构筑 · 支援已保留');
  if(item.manual && (WP.throwT>=0||WP.tb?.held))return HUD.toast('先完成投掷　·　空中支援已保留');
  if(item.team){
    if(s.squad.length>=SQUAD_LIMIT)return HUD.toast('雪隼小队已满编 · 6 人');
    if(!s.stock[n])return HUD.toast('按 B 购买'+item.name+' · '+shopStatus(s,n).price+' 军费');
  }
  if(n===7&&s.wing.heloActive)return HUD.toast(s.wing.helo?'武装直升机正在掩护':'等待坠机现场清空');
  if(s.cool[n]>0)return HUD.toast(item.name+' · 冷却 '+Math.ceil(s.cool[n])+' 秒');
  if(!s.stock[n])return HUD.toast('按 B 购买'+item.name+' · '+item.price+' 军费');
  if(s.phase!=='combat' && !item.manual && !item.team && n!==7)return HUD.toast('已备妥 · 交战时按 '+(item.hotkey||n)+' 呼叫');
  if(item.barrage&&!point)return s.ui.designate(item,p=>sendSupport(s,n,p));
  const roster=item.team?new Set(s.squad):null;
  let count=0;
  const dispatched=callSupport(s,n,order=>{
    if(order.manual)return G.launchSortie?.(s,n)===true;
    if(order.team){count=order.count;return sendTeam(s,count,undefined,order.team);}
    if(n===7)return s.wing.callHelo();
    if(order.barrage)return s.battery.call(order.barrage,point);
    const target=bestTarget(s.targets(),G.order?.visible && G.order.enemy);
    if(!target)return false;
    // Lead advancing runners, but keep a marked shooter at the exact post.
    const p=target.h.pos.clone(), v=target.h.vel;
    if(target.state==='advance' && target.path?.length){
      const goal=target.path[0], distance=Math.hypot(goal.x-p.x,goal.z-p.z);
      const step=Math.min(distance,Math.hypot(v.x,v.z)*3.7);
      if(distance>.05){
        p.x+=(goal.x-p.x)*step/distance;
        p.z+=(goal.z-p.z)*step/distance;
      }
    }
    const armor=target.vehicle?.kind==='btr'?target.vehicle:null;
    return s.wing.callStrike(p,armor);
  });
  if(dispatched){
    play('push',{vol:.43,rev:.05,rate:1.12});
    if(item.manual){
      G.otherPrompt=false; s.marked=null;
      HUD.setThreat(null); HUD.setPrompt(null);
      return;
    }
    const ride={heli:'直升机',bike:'摩托车',suv:'越野车'}[roster&&s.squad.find(a=>!roster.has(a))?.transport]||'运输队';
    if(n===5){s.radio?.('strike');return;}
    if(item.barrage)return HUD.toast(item.name+(n===14?' · 6 发徐进弹幕':' · 3 发重炮齐射'));
    HUD.toast(item.team?item.name+' · '+ride+'在途，增援 '+count+' 人':'武装直升机出动 · 持续掩护');
  }else HUD.toast('暂时无法呼叫 · 支援次数已保留');
}

// A living heavy cannot time out. If its last pursuer is broke and out
// of reserve ammunition, keep the run winnable at the indoor crate.
function drySupply(s){
  if(s.phase!=='combat'||s.money>=SHOP[0].price)return;
  const rpg=WP.st.rpg,gun=WP.st[WP.prim],pistol=WP.st.pistol;
  if(WP.launch==='rpg'&&!rpg.ammo&&!rpg.reserve&&s.hostiles.active.some(v=>v.air||v.kind==='btr'))return 'rpg';
  if(!gun.ammo&&!gun.reserve&&!pistol.ammo&&!pistol.reserve&&s.cleared<s.crateAt)return WP.prim;
}
function stationEquipment(s) {
  let prompt=null;
  if(!P.mounted && WP.throwT<0){
    const near=(pos,r)=>P.pos.distanceToSquared(pos)<r*r;
    if(near(S.ammoPos,1.25)){
      const def=WDEF[WP.prim], gun=WP.st[WP.prim];
      const last=drySupply(s);
      if(last){
        const wait=Math.ceil((s.spareAt||0)-s.time);
        prompt=wait>0?'应急补给　·　'+wait+' 秒后可领':
          '按 <kbd>F</kbd> 领取应急'+(last==='rpg'?'火箭弹一发':'主武器弹匣一个');
        if(wait<=0&&hit('KeyF')){
          WP.st[last].reserve=WDEF[last].mag;s.spareAt=s.time+18;
          play('ammo',{vol:.68,rev:.14,rate:.89});
          HUD.toast('已领取应急弹药　·　按 R 装填');
        }
      }else if(s.cleared<s.crateAt)prompt='补给箱 · 再守住 '+(s.crateAt-s.cleared)+' 波后补充';
      else if(gun.reserve>=def.reserve)prompt='补给箱 · 主武器备弹已满';
      else {
        prompt='按 <kbd>F</kbd> 领取一个主武器弹匣';
        if(hit('KeyF')){
          gun.reserve=Math.min(def.reserve,gun.reserve+def.mag);
          s.crateAt=s.cleared+(s.facility.online('ammo')?2:3);
          play('ammo',{vol:.68,rev:.13,rate:1.2});
        }
      }
    }else{
      const rack=nearestSlot(S.rack,P.pos);
      if(rack&&canTake(rack.id,WP,s.claimed)){
        prompt=rackChoice(WDEF[rack.id].name,true);
        if(hit('KeyF')){
          s.claimed.add(rack.id); giveWeapon(rack.id);
          HUD.toast('已领取 '+WDEF[rack.id].name);
          play('stock',{vol:.68,rev:.13});
        }
      }
    }
  }
  if(s.front?.near)prompt=(prompt?prompt+'　/　':'')+'按住 <kbd>H</kbd> 维修'+s.front.near;
  G.otherPrompt=!!prompt;
  HUD.setPrompt(prompt || G.pickPrompt || null);
}

function identifyThreat(s) {
  // The last contact gets a rim arrow, including beyond the minimap range.
  const last=s.phase==='combat' && s.sent===s.plan.units.length && s.live.size<=2;
  const marked=s.hostiles.targets.find(e=>e.vehicle.air||e.role==='btr') ??
    G.enemies.find(e=>e.h.alive && e.jugg) ??
    (last ? s.targets().find(e=>e.h.alive&&!e.h.hidden) ??
      G.enemies.find(e=>e.ride&&e.h.alive&&!e.h.removed&&s.live.has(e.watch?.id)) : null);
  if(s.phase==='combat'&&!s.treat&&!s.post?.occupied){
    const primary=WP.st?.[WP.prim];
    if(primary&&!primary.ammo&&!primary.reserve&&s.money>=SHOP[0].price&&s.ammoWarning!==s.wave){
      s.ammoWarning=s.wave;
      HUD.toast('主武器已打空　·　按 B 再按 1 补弹，或按 2 换手枪');
    }
  }
  if(last&&s.live.size){
    const supply=drySupply(s);
    if(supply&&s.spareNotice!==s.wave){
      s.spareNotice=s.wave;
      HUD.toast('弹药耗尽　·　室内补给箱可领应急弹药');
    }
  }
  // A passenger can be the final survivor after a driver is killed. The
  // actor keeps its ticket and position reference when it reaches the road.
  const only=last&&s.live.size===1;
  const name=marked?.ride?'车上乘员':marked?.h.downed?'倒地敌兵':
    only&&marked?.role==='btr'?'BTR':only&&marked?.role==='hind'?'米-24':
    marked?.label||(marked?.jugg?'重装兵':'残敌');
  if(s.marked===marked&&s.only===only&&s.markedName===name)return;
  s.marked=marked;s.only=only;s.markedName=name;
  HUD.setThreat(marked?.h.pos||null,only?'最后目标 · '+name:name);
}

export function updateSurvival(dt,rdt){
  const s=G.survival;
  if(!s)return;
  if(s.phase==='dead'){
    s.deathTime+=rdt;
    if(s.deathTime>=1.45)endScreen(s);
    return;
  }
  if(s.phase==='victory'){
    s.debrief+=rdt;
    const done=daybreak(s);
    s.net.update(dt);s.hostiles.update(dt);s.wing.update(dt);updateStation(dt);
    if(done)endScreen(s);
    return;
  }
  updateStation(dt);
  if(dt<=0)return;
  // Mines already in the snow stay on the battle clock during a sortie.
  updateSurvivalMines(dt);
  if(!P.alive)return;
  if(!G.sortie){
    s.outside=Math.hypot(P.pos.x,P.pos.z)>48?s.outside+dt:0;
    if(s.outside>=10){
      P.alive=false; P.deadT=0; endRun(s); return;
    }
  }
  if(s.front)updateFront(s,dt);
  s.facility?.update(dt);
  const working=s.front&&!G.sortie&&workAtStation(s,dt);
  if(!s.engineer.update(dt)&&!working&&!G.sortie)stationEquipment(s);
  s.battery.update(dt);
  s.battlefield?.update(dt);
  updateIncoming(s,dt);
  s.hostiles.update(dt);
  if(s.phase==='dead')return;
  updateField(s,dt);
  if(secureStation(s,dt,P)){endRun(s);return;}
  const was=s.phase;
  const skip=hit('Enter')||hit('NumpadEnter');
  if(s.sweepAt!=null&&(skip||s.timer<=dt||s.time>=s.sweepAt))sweep(s);
  advance(s,dt,skip,s.spawn);
  if(s.phase==='victory'){victory(s);return;}
  closingWave(s);
  bindAirBreak(s,!!G.sortie);
  if(s.phase!==was){
    if(s.phase==='prepare'){
      s.battery.clear();
      s.sweepAt=s.time+Math.max(2,s.timer-2);
      s.post=null;
      if(s.bonus)s.radio('clear');
      award(s);s.record=saveRecord(s)||s.record;
      watchMusic('prep',s.cleared+1); play('ui',{vol:.45,rate:1.34,rev:0});
      W.fogTarget=.0128;
    } else {
      if(s.plan.final){A.preloadVoice?.('W_WIN');A.preloadVoice?.('W_SUN');}
      s.radio('wave');
      watchMusic('combat',s.wave);
      play('snap',{vol:.37,rate:.92,rev:.13});
      W.fogTarget=.0128+Math.min(.0045,s.plan.tempo*.0013);
    }
  }
  for(let n=5;n<=SHOP.length&&!G.sortie&&!G.paused;n++){
    const item=SHOP[n-1],key=n%10;
    if(item.deploy)continue;
    if(item.hotkey?hit('Key'+item.hotkey):hit('Digit'+key)||hit('Numpad'+key))sendSupport(s,n);
  }
  s.wing.update(dt);
  s.net.update(dt);
  if(!G.sortie)identifyThreat(s);
  s.ui.render();
}
