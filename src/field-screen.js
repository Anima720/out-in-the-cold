// Transient battle volumes. Projectiles keep their original trajectories;
// the volume affects observation, not the geometry or blast queries.
import { G,V3,clamp,smooth } from './core.js';
import { los } from './physics.js';
import { A,play } from './audio.js';
import { pressureSound,resetPressure } from './battle-audio.js';

const screens=[],to=V3(),p=V3();
export function clearScreens(){
  resetPressure(A);
  screens.length=0;G.concussion=null;G.screenAt=G.stunAt=G.volleyAt=0;
  G.lastBreachAid=0;
}
export function screened(a,b){
  if(!screens.length||!a||!b)return false;
  const d=to.subVectors(b,a),l=d.lengthSq();
  if(l<3.24)return false;
  for(const v of screens){
    if(v.r<.65)continue;
    const t=clamp(p.subVectors(v.center,a).dot(d)/l,0,1);
    if(p.addScaledVector(d,-t).lengthSq()<v.r*v.r)return true;
  }
  return false;
}
export function screenAt(pos,wind=1){
  if(screens.length>=4)screens.shift();
  const center=pos.clone();center.y+=1.14;
  screens.push({center,t:0,emit:0,r:0,a:0,wind});
  play('soft',{pos,rate:.55,vol:.7,ref:8});
  play('rustle',{pos,rate:.46,vol:.7,ref:10});
}
export function updateScreens(dt){
  if(!(dt>0))return;
  for(let i=screens.length-1;i>=0;i--){
    const v=screens[i];v.t+=dt;
    if(v.t>8.6){screens.splice(i,1);continue;}
    v.center.x+=dt*(G.crosswind??3.4)*.034*v.wind;
    v.r=2.58*smooth(v.t/1.5)*(1-smooth((v.t-5.15)/3.1));
    if((v.emit-=dt)>0||v.t>7.65)continue;
    v.emit=.09;v.a+=2.4;
    const k=1-smooth((v.t-5.1)/2.8);
    for(const angle of [v.a,v.a+Math.PI]){
      const sx=Math.cos(angle),sz=Math.sin(angle);
      p.copy(v.center);p.x+=sx*v.r*.47;p.z+=sz*v.r*.47;
      p.y+=.53*Math.cos(angle*1.74)-.53;
      G.fx?.smoke?.(p,{size:.91+v.r*.32,grow:2.15,alpha:.72*k,life:1.96,vy:.46,
        vx:.33*sx,vz:.33*sz,wind:.13*v.wind,color:i%2?0xb4bfca:0x9fa9af});
    }
  }
}
export function concuss(pos,strength,flash=false){
  const player=G.player;
  if(!player?.alive||G.sortie||G.north||G.state!=='play'||!player.eye)return;
  const delta=to.subVectors(pos,player.eye),dist=delta.length();
  const reach=flash?9:Math.min(25,10+strength*4.5);
  if(dist>=reach||!los(player.eye,pos))return;
  const facing=dist>.1?clamp((-Math.sin(player.yaw)*delta.x-Math.cos(player.yaw)*delta.z)/dist,0,1):1;
  const amount=clamp((1-dist/reach)*(flash?.31+.99*facing:strength*.64),0,1);
  if(amount<.08)return;
  const current=G.concussion;
  if(current&&current.start<=G.t&&G.t-current.start<.48&&current.amount>=amount)return;
  G.concussion={start:G.t,amount,flash,span:.8+amount*1.85};
  if(flash)player.addShake?.(.4*amount);
  pressureSound(A,amount,flash,play);
}
export function stunAt(pos){
  play('explosion',{pos,rate:1.76,vol:.65,ref:7,rev:.26});
  G.fx?.flash?.(pos,0xfff6db,9,5,.08);
  concuss(pos,1,true);
  for(const e of G.enemies){
    const h=e.h;
    if(!h?.alive||h.hidden||h.sit||!h.j||h.pos.distanceToSquared(pos)>36||
       !los(h.j[0],pos))continue;
    h.dazedUntil=G.t+(e.jugg?.31:1.12);
  }
}
