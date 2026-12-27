import { G, THREE as T, smooth, damp } from './core.js';
import { W } from './world.js';
import { S } from './station.js';
import { input, key } from './input.js';
import { HUD } from './hud.js';
import { play } from './audio.js';
import { useSupply, SHOP } from './survival-rules.js';

const phases=['雪夜初袭','钢铁洪流','白色风暴','孤立无援','黎明之前'];
const parts=['gen','radar','comms','med','ammo','spot'];
const ink=[0x385570,0x081c36,0x465e78,0xa6cfff,0x93beec,0x6e89ad].map(c=>new T.Color(c));
const violet=[0x675e79,0x262747,0xb28087,0xe3c0b6,0xcfbacc,0x927886].map(c=>new T.Color(c));

export function beginFront(s,player,weapon,defs){
  s.front={phase:1,title:phases[0],visibility:1,kit:{player,weapon,defs},
    wave:0,down:'',blocked:false,samples:new Map(),scan:0,warning:0,forecast:0};
  s.facilityThreat=id=>{
    if(s.time<s.front.warning||G.sortie||s.post?.occupied)return;
    s.front.warning=s.time+10;
    HUD.toast(s.facility.units[id].name+'遭到瞄准　·　掩护设备');
  };
}

// Reserve the complete assembly scene until the pilot returns. Enter is
// still the pilot's explicit choice to continue into the final assault.
export function bindAirBreak(s,flying){
  if(flying&&s.phase==='prepare')s.timer=s.plan.final?20:Math.min(s.timer,3);
}

export function updateFront(s,dt){
  const f=s.front,facility=s.facility;
  const preparing=s.phase==='prepare',n=preparing?s.cleared+1:s.wave;
  if(n!==f.wave||preparing!==f.prep){
    f.phase=Math.min(5,Math.ceil(n/5));f.title=phases[f.phase-1];
    f.wave=n;f.prep=preparing;
    if(n===20&&!preparing){
      facility.setJammer(true);
      HUD.toast('东侧林线发现干扰器　·　击毁天线恢复通讯');
      play('breaker',{vol:.54,rate:.68});
    }else if(facility.units.jammer.active)facility.setJammer(false);
    if(n===10&&!preparing)play('dshk_far',{vol:.34,rate:.66,pos:S.genPos,ref:14});
  }
  // The armoured column on the ridge is a staging scene. It leaves before
  // the live vehicles enter, and is not a second set of killable targets.
  if(n===10){
    const t=preparing?Math.max(0,12-s.timer):12+s.waveTime;
    S.column.update(smooth(t/11),smooth(t/3)*smooth((16-t)/4));
    f.column=true;
  }else if(f.column){S.column.update(0,0);f.column=false;}

  const j=facility.units.jammer;
  f.jammed=!!(j.active&&!j.broken&&n===20&&!preparing);
  f.silence=f.jammed||!facility.online('comms');
  f.blocked=f.silence&&s.time%10<6;
  f.scanPeriod=f.jammed?4.8:!facility.online('radar')||!S.powered?2.9:f.phase===3?1.1:.44;
  if(s.time>=f.scan||!f.scanned||f.scan>s.time+f.scanPeriod){
    f.scanned=true;f.scan=s.time+f.scanPeriod;
    for(const [e] of f.samples)if(!e.h?.alive||e.h.removed||e.h.hidden||e.ride)f.samples.delete(e);
    for(const e of G.enemies){
      if(!e.h?.alive||e.h.hidden||e.ride||e.h.sit)continue;
      let p=f.samples.get(e);
      if(!p){p=new T.Vector3();f.samples.set(e,p);}
      p.copy(e.h.pos);
    }
  }
  if(s.time>=f.forecast){
    f.forecast=s.time+.2;
    const down=parts.filter(id=>facility.units[id].broken).map(id=>facility.units[id].name).join(' · ');
    if(down!==f.down&&down&&!G.sortie&&!s.post?.occupied)HUD.toast('设备损坏　'+down+'　·　靠近按住 H 维修');
    f.down=down;
  }
  if(!G.sortie&&f.kit.player.health<=32&&s.time>=(f.pulse||0)){
    f.pulse=s.time+.67;
    play('heart2',{vol:.49,rev:0,noSlow:true});
    if(s.time>=(f.breath||0)){f.breath=s.time+1.77;play('breath',{vol:.22,rev:.03});}
  }
  const k=G.storm||0;
  f.visibility=1-k*(n===15?.63:.34);
  const dusk=f.dusk=smooth((n-19+(preparing?0:Math.min(1,s.waveTime/38)))/8);
  const cloud=.5+.5*Math.sin(s.time*.11+Math.sin(.34*s.time));
  const sky=W.sky.material.uniforms;
  s.night=.78-.19*dusk;
  const tint=(dest,i)=>dest.lerpColors(ink[i],violet[i],dusk);
  tint(W.fogColor,0);tint(sky.top.value,1);tint(sky.bot.value,2);
  tint(W.sun.color,3);tint(W.hemi.color,4);tint(W.hemi.groundColor,5);
  W.sun.intensity=1.045-.15*cloud-.25*k+dusk*.16;
  W.hemi.intensity=.52+.1*k+.085*dusk;
  W.fogTarget=(preparing?.0128:.0128+Math.min(.0045,s.plan.tempo*.0013))+
    (f.phase===3?k*(n===15?.017:.006):0);
  W.snowWind.x=damp(W.snowWind.x,2.55+(f.phase===3?2.8*k:0),.8,dt);
  G.scene.fog.color.copy(W.fogColor);G.scene.background.copy(W.fogColor);
}

function finishWork(s){
  s.repair=null;s.hands=null;G.otherPrompt=false;
  HUD.setHold(null);HUD.setPrompt(null);
}
function task(s,a,name,u){
  s.hands=a;a.valid=true;a.u=u;
  G.otherPrompt=true;HUD.setPrompt(name);HUD.setHold(u);
  const step=Math.floor(u*4);
  if(step!==a.beat){
    a.beat=step;
    play(a.id===12?'tap':a.id===2?'rustle':'clasp',{rate:.8+step*.12,vol:.48,rev:.12});
  }
}
export function workAtStation(s,dt){
  const {kit}=s.front,{player:p,weapon:w}=kit;
  const busy=w.sw||w.throwT>=0||w.reloadT>=0||w.meleeT>=0||p.mantle||w.hidden;
  if(s.treat){
    const a=s.treat;
    const result=useSupply(s,kit,busy?0:dt,input.lmb||p.sprinting);
    if(result==='using'){
      if(!busy)task(s,a,SHOP[a.id-1].name+'　·　开火或冲刺取消',a.t/a.duration);
      return true;
    }
    finishWork(s);
    HUD.toast(result==='done'?SHOP[a.id-1].name+'已就绪':'整备中断　·　已退回 '+a.price+' 军费');
    return false;
  }
  const nearby=s.facility.nearest(p.pos);
  const can=nearby&&!busy&&key('KeyH')&&!input.lmb&&!p.sprinting&&!s.building;
  if(s.repair&&(!can||nearby.id!==s.repair.part||s.repair.serial!==s.damageSerial)){
    finishWork(s);return false;
  }
  if(!can){
    s.front.near=nearby?.name||'';
    return false;
  }
  const a=s.repair??={part:nearby.id,id:12,serial:s.damageSerial,t:0};
  a.t+=dt;
  const u=Math.min(1,a.t/(s.phase==='prepare'?1.15:2.25));
  task(s,a,'维修'+nearby.name+'　·　松开 H 取消',u);
  if(u>=1){
    s.facility.repair(nearby.id);
    play('gatebolt',{vol:.58,rate:.83});
    HUD.toast(nearby.name+'已恢复');
    finishWork(s);
  }
  return true;
}
