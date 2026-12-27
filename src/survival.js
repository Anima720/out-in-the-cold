// Long Watch. The director supplies the ordinary clock, AI, physics, player
// and HUD passes. No story checkpoint is loaded, saved or replayed here.
import { G, THREE, reseed } from './core.js';
import { D, clearDialogue } from './director.js';
import { W } from './world.js';
import { P } from './player.js';
import { S, updateStation, ground5, setUplink } from './station.js';
import { previous } from './preferences.js';
import { GUN_PIVOT } from './train.js';
import { WP, WDEF, giveWeapon } from './weapon.js';
import { HUD } from './hud.js';
import { play, musicMode, A } from './audio.js';
import { hit, input, releaseLock } from './input.js';
import { prepareSurvivalStation, updateSurvivalMines } from './part5.js';
import { updateIncoming } from './sortie-weapons.js';
import { invalidateStage } from './preflight.js';
import { airStage } from './sortie-stage.js';
import { engineers } from './watch-engineer.js';
import { createHostiles } from './watch-hostiles.js';
import { watchRadio } from './watch-radio.js';
import { createAirWing } from './wing.js';
import { advance, bestTarget, callSupport, createRun, saveRecord, SHOP, shopStatus, SQUAD_LIMIT } from './survival-rules.js';
import { clearSquad, deployEnemy, fireSupport, sendTeam, takeWatch, updateField } from './survival-field.js';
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
  W.fogColor.set(0x425d74);
  G.scene.fog.color.copy(W.fogColor); G.scene.background.copy(W.fogColor);
  W.fogTarget=W.fogDensity=G.scene.fog.density=.0128;
  sky.top.value.set(0x0b1e34); sky.bot.value.set(0x50667c); sky.uNight.value=s.night;
  W.sunDir.set(.38,.46,-.78).normalize(); sky.sunDir.value.copy(W.sunDir);
  W.sun.color.set(0xa3d1ff); W.sun.intensity=.84;
  W.hemi.color.set(0xadd3ff); W.hemi.groundColor.set(0x59749a); W.hemi.intensity=.57;
  G.renderer.toneMappingExposure=1.05; G.scene.environmentIntensity=.39;
  W.snowWind.set(2.55,-1.92,.34);
}

export function startSurvival() {
  leaveSurvival();
  G.leaveCave?.(); G.resetCombat?.();
  const s=G.survival=createRun();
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
  s.hostiles=createHostiles(s);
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
    strike:s.strike,
  });
  s.net=watchRadio(s);s.radio=s.net.announce;
  lightStation(s);
  HUD.hideMenu(); HUD.root.classList.remove('letterbox');
  HUD.show(true); HUD.fade(0,0);
  s.ui=watchHUD(s,{player:P,weapon:WP,defs:WDEF}); s.ui.render();
  musicMode('p5calm');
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
  s.flightRig.dispose();
  s.engineer.dispose();
  s.hostiles.dispose();
  clearSquad(s);
  saveRecord(s);
  s.ui.dispose(); s.wing.dispose();
  if(HUD.menu.classList.contains('watch-overlay'))HUD.hideMenu();
  s.live.clear();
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
  if(s.phase==='dead' || G.survival!==s)return;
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
function endScreen(s){
  G.state='fail'; input.enabled=false;
  releaseLock(); HUD.clearScene(); watchReport(s);
}

function sendSupport(s,n) {
  const item=SHOP[n-1];
  if(G.sortie)return;
  if(s.building)return HUD.toast('先完成构筑 · 支援已保留');
  if(item.manual && (WP.throwT>=0||WP.tb?.held))return HUD.toast('先完成投掷　·　空中支援已保留');
  if(n===6){
    if(s.squad.length>=SQUAD_LIMIT)return HUD.toast('雪隼小队已满编 · 6 人');
    if(!s.stock[6])return HUD.toast('按 B 购买步兵增援 · '+shopStatus(s,6).price+' 军费');
  }
  if(n===7&&s.wing.heloActive)return HUD.toast(s.wing.helo?'武装直升机正在掩护':'等待坠机现场清空');
  if(s.cool[n]>0)return HUD.toast(item.name+' · 冷却 '+Math.ceil(s.cool[n])+' 秒');
  if(!s.stock[n])return HUD.toast('按 B 购买'+item.name+' · '+item.price+' 军费');
  if(s.phase!=='combat' && !item.manual && n!==6 && n!==7)return HUD.toast('已备妥 · 交战时按 '+n+' 呼叫');
  const roster=n===6?new Set(s.squad):null;
  let count=0;
  const dispatched=callSupport(s,n,order=>{
    if(order.manual)return G.launchSortie?.(s,n)===true;
    if(n===6){count=order.count;return sendTeam(s,count);}
    if(n===7)return s.wing.callHelo();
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
    play('ui',{vol:.5,rev:0,rate:1.35});
    if(item.manual){
      G.otherPrompt=false; s.marked=null;
      HUD.setThreat(null); HUD.setPrompt(null);
      return;
    }
    const ride={heli:'直升机',bike:'摩托车',suv:'越野车'}[roster&&s.squad.find(a=>!roster.has(a))?.transport]||'运输队';
    if(n===5){s.radio?.('strike');return;}
    HUD.toast(n===6?ride+'在途 · 增援 '+count+' 人，按 T 集火':'武装直升机出动 · 持续掩护');
  }else HUD.toast('暂时无法呼叫 · 支援次数已保留');
}

function stationEquipment(s) {
  let prompt=null;
  if(!P.mounted && WP.throwT<0){
    const near=(pos,r)=>P.pos.distanceToSquared(pos)<r*r;
    if(near(GUN_PIVOT,2.6))prompt='按 <kbd>F</kbd> 操作楼顶重机枪';
    else if(near(S.ammoPos,1.25)){
      const def=WDEF[WP.prim], gun=WP.st[WP.prim];
      if(s.cleared<s.crateAt)prompt='补给箱 · 再守住 '+(s.crateAt-s.cleared)+' 波后补充';
      else if(gun.reserve>=def.reserve)prompt='补给箱 · 主武器备弹已满';
      else {
        prompt='按 <kbd>F</kbd> 领取一个主武器弹匣';
        if(hit('KeyF')){
          gun.reserve=Math.min(def.reserve,gun.reserve+def.mag);
          s.crateAt=s.cleared+2;
          play('magin',{vol:.55,rev:0});
        }
      }
    }else{
      let rack=null, d=.91;
      for(const r of S.rack){
        const distance=P.pos.distanceTo(r.pos);
        if(distance<d){ d=distance; rack=r; }
      }
      // An empty slot must not silently grant the weapon beside it.
      if(rack&&rack.id!==WP.prim&&rack.id!==WP.launch&&!s.claimed.has(rack.id)){
        prompt='按 <kbd>F</kbd> 领取 '+WDEF[rack.id].name+' · 本局限一次';
        if(hit('KeyF')){
          s.claimed.add(rack.id); giveWeapon(rack.id);
          play('magin',{vol:.55,rev:0});
        }
      }
    }
  }
  G.otherPrompt=!!prompt;
  HUD.setPrompt(prompt || G.pickPrompt || null);
}

function identifyThreat(s) {
  // The last contact gets a rim arrow, including beyond the minimap range.
  const last=s.phase==='combat' && s.sent===s.plan.units.length && s.live.size<=2;
  const marked=s.hostiles.targets.find(e=>e.vehicle.air||e.role==='btr') ??
    G.enemies.find(e=>e.h.alive && e.jugg) ??
    (last ? s.targets().find(e=>e.h.alive&&!e.h.hidden) : null);
  if(s.marked===marked)return;
  s.marked=marked;
  HUD.setThreat(marked?.h.pos || null,marked?.label||(marked?.jugg?'重装兵':'残敌'));
}

export function updateSurvival(dt,rdt){
  const s=G.survival;
  if(!s)return;
  if(s.phase==='dead'){
    s.deathTime+=rdt;
    if(s.deathTime>=1.45)endScreen(s);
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
  if(!s.engineer.update(dt)&&!G.sortie)stationEquipment(s);
  updateIncoming(s,dt);
  s.hostiles.update(dt);
  if(s.phase==='dead')return;
  updateField(s,dt);
  const was=s.phase;
  advance(s,dt,hit('Enter')||hit('NumpadEnter'),s.spawn);
  if(G.sortie && s.phase==='prepare')s.timer=Math.min(s.timer,3);
  if(s.phase!==was){
    if(s.phase==='prepare'){
      s.radio('clear');
      s.record=saveRecord(s)||s.record;
      musicMode('p5calm'); play('ui',{vol:.45,rate:1.34,rev:0});
      W.fogTarget=.0128;
    } else {
      s.radio('wave');
      musicMode(s.wave%5===0?'p5final':'p5defend');
      play('lock',{vol:.4,rate:.8,rev:0});
      W.fogTarget=.0128+Math.min(.0045,s.plan.tempo*.0013);
    }
  }
  for(let n=5;n<=10 && !G.sortie;n++){
    const key=n%10;
    if(hit('Digit'+key)||hit('Numpad'+key))sendSupport(s,n);
  }
  s.wing.update(dt);
  s.net.update(dt);
  if(!G.sortie)identifyThreat(s);
  s.ui.render();
}
