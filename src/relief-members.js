import {G,V3,clamp,angDiff,yawOf,rr} from './core.js';
import {J} from './humans.js';
import {los} from './physics.js';
import {shootAt} from './combat.js';
import {play} from './audio.js';

// Keep the numbered uniform identifier used by the shared character rig.
// Personnel and their service records survive a vacancy in that uniform.
const names=['林舟','周宁','沈川','罗铮','许望','陈野','季恒','陆峰','谢远','高松','余星','严冬'];
const regular=['rifle','medic','engineer','gunner','marksman','rifle'];
const titles={rifle:'步枪手',medic:'卫生兵',engineer:'工兵',gunner:'机枪手',marksman:'射手',
  assault:'突击盾',guard:'重盾兵',reserve:'留守兵'};
export function enlist(s,m,weapon,temporary){
  const log=s.rosterLog??=[];
  const role=temporary?'reserve':weapon==='mp5'?'assault':weapon==='pistol'?'guard':
    regular.find(r=>!s.squad.some(other=>other.role===r))||'rifle';
  let serial=log.length;
  while(s.squad.some(other=>other.callsign===names[serial%names.length]))serial++;
  m.callsign=names[serial%names.length];
  m.role=role;m.roleName=titles[role];m.temporary=temporary;
  m.record={name:m.callsign,role:m.roleName,kills:0,rescues:0,repairs:0,fallen:false,temporary};
  log.push(m.record);
  m.weapon=role==='gunner'?'pkm':role==='marksman'?'svd':weapon;
  if(role==='gunner'||role==='marksman'){
    m.h.gunKind=role==='gunner'?'pkm':'dmr';
    m.h.dropWeapon=m.weapon;
  }
  m.maxHp=m.h.hp=weapon==='pistol'?185:weapon==='mp5'?165:100;
}

// The existing cover and reload state machines call this only during an
// exposed firing interval. Both specialist weapons keep physical hit rays.
export function specialistFire(m){
  const h=m.h,mg=m.role==='gunner',capacity=mg?100:10,point=V3();
  m.mag=capacity;
  m.fireAt=(target,dt)=>{
    point.copy(target);point.y-=mg?.19:.15;
    h.aim.subVectors(point,h.j[J.Hc]).normalize();
    const turn=angDiff(h.yaw,yawOf(h.aim));
    h.yaw+=clamp(turn,-6*dt,6*dt);h.aimTarget=1;
    if((m.fireT-=dt)>0||Math.abs(turn)>.13||h.aimT<.66||dt<=0)return;
    const muzzle=h.j[J.W1];
    if(!los(h.j[J.Hc],target)||!los(muzzle,point))return;
    const range=muzzle.distanceTo(point),marked=m.mark&&m.mark===m.tgtE;
    if(!m.burst)m.burst=mg?6:1;
    shootAt(h,muzzle,point,{dmg:mg?29:68,hitChance:mg?.49:.74,skip:'us',by:m,
      snd:G.weaponDef?.(m.weapon)?.far??(mg?'ak_far':'svd_far'),vol:.83,tracer:mg?.6:.21,
      spread:clamp((mg?.48:.24)/Math.max(1,range),mg?.018:.008,.034)*(marked?.62:1)});
    h.recoil=1;
    m.fireT=--m.burst>0?.094:mg?rr(1.2,1.66):rr(1.58,2.1);
    if(--m.mag===0){
      m.mag=capacity;m.burst=0;m.reloadT=mg?4.65:2.42;
      play('magout',{pos:h.pos,vol:.45,ref:4});
    }
  };
}
