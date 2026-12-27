// Fire missions follow the simulation clock. Orders are fixed in world space
// once the player confirms the chosen coordinates, even if the convoy moves.
import { G, V3 } from './core.js';
import { batteryFilm } from './watch-battery-film.js';
import { A,play } from './audio.js';
import { concuss } from './field-screen.js';

const tubes={
  field:{fire:.75,cut:3.72,delay:2.15, interval:.52, radius:8.2, damage:480,
    pattern:[[0,0],[4,-2],[4,3],[9,0],[14,-3],[14,3]]},
  naval:{fire:.95,cut:3.24,delay:3.35, interval:.32, radius:14.6, damage:1480,
    pattern:[[0,0],[2,-10],[2,10]]}
};

export function fireMission(kind,target,ground){
  const spec=tubes[kind],p=target;
  if(!spec||!p||!Number.isFinite(p.x+p.z)||Math.abs(p.x)>90||p.z< -105||p.z>55)return;
  const axis=V3(-p.x,0,-p.z);
  if(axis.lengthSq()<.01)axis.z=-1;
  axis.normalize();
  const shells=spec.pattern.map(([along,cross],i)=>{
    const x=p.x+axis.x*along-axis.z*cross,z=p.z+axis.z*along+axis.x*cross;
    const pos=V3(x,ground(x,z)+.24,z);
    return {pos,at:spec.delay+spec.interval*i};
  });
  if(shells.some(o=>!Number.isFinite(o.pos.lengthSq())))return;
  return {kind,spec,shells,t:0,next:0};
}

export function batteries(s,ground){
  const missions=[];
  // Both camera units belong to the exercise. Reuse them between orders
  // so confirming a mark never builds a ship or links an ocean shader.
  const films=new Map(),queue=Object.keys(tubes),shared={};
  let quality=G.renderQuality||G.quality;
  let film=null,live=null;
  function stage(kind){
    if(!kind||!tubes[kind])return;
    if(!films.has(kind))films.set(kind,batteryFilm(kind,tubes[kind],shared));
    return films.get(kind);
  }
  function prepare(r){
    const q=G.renderQuality||G.quality;
    if(q!==quality){
      quality=q;
      queue.splice(0,queue.length,...Object.keys(tubes));
    }
    if(!queue.length)return '';
    const kind=queue.shift();
    stage(kind)?.prime(r);
    return kind==='naval'?'准备舰炮阵位':'准备野战炮阵地';
  }
  function closeFilm(){film?.hide();film=null;live=null;}
  function clear(){missions.length=0;closeFilm();}
  function dispose(){
    clear();queue.length=0;
    for(const unit of films.values())unit?.dispose();
    films.clear();shared.view?.dispose();shared.view=null;
  }
  function call(kind,target){
    if(s.phase!=='combat'||missions.some(m=>m.kind===kind))return false;
    const order=fireMission(kind,target,ground);
    if(!order)return false;
    missions.push(order);
    s.radio?.(kind);
    closeFilm();
    live=order;
    film=stage(kind);
    film?.start();
    order.origin=V3(kind==='naval'?131:-82,18,63);
    return true;
  }
  function update(dt){
    if(s.phase!=='combat')return clear();
    if(dt<=0)return;
    for(let j=missions.length-1;j>=0;j--){
      const m=missions[j],{spec,shells}=m,naval=m.kind==='naval';
      m.t+=dt;
      if(m===live&&m.t>=spec.cut)closeFilm();
      for(let i=m.next;i<shells.length;i++){
        const shell=shells[i],{pos,at}=shell,eta=at-m.t;
        if(!shell.launched&&m.t>=spec.fire+i*spec.interval){
          shell.launched=true;
          play('explosion',{pos:m.origin,ref:68,vol:naval?1.22:.82,rate:naval?.51:.73,rev:.85,delay:m===live?0:undefined});
        }
        if(eta<=1.3&&!shell.air&&i===0){
          shell.air=true;
          play('flypast',{pos,ref:32,vol:naval?.69:.4,vary:0,rev:.24});
        }
        if(eta>.82)continue;
        if(!shell.warned){
          shell.warned=true;
          if(i!==0||!A.b.flypast)play('rocket',{pos,vol:naval?.65:.31,rate:naval?.67:1.28,ref:24,rev:.41});
        }
        if(eta<.46&&!shell.traced&&eta>0){
          shell.traced=true;
          const from=pos.clone().addScaledVector(naval?V3(112,59,42):V3(-31,72,14),eta/.46);
          G.fx.tracer(from,pos,{speed:from.distanceTo(pos)/eta,start:0,len:naval?13:8,width:naval?.14:.078});
        }
        if(eta>0)continue;
        m.next++;
        G.fx.explosion(pos,naval?2.45:1.18);
        G.fx.smoke(pos,{size:naval?3:1.8,life:2.7,vy:4.8,grow:6.4,color:0xb0c5ce,alpha:.62,wind:.64});
        const dist=G.camera.position.distanceTo(pos);
        concuss(pos,naval?1.6:.82);
        play('explosion',{pos,vol:naval?1.46:1.08,rate:naval?.66:.94,vary:.1,ref:naval?44:25,
          rev:.65,delay:Math.min(.35,dist/343)});
        if(!G.sortie&&dist<60)G.player.addShake((naval?.72:.33)*(1-dist/60));
        s.strike(pos,spec.radius,spec.damage,naval?'shell':'field');
      }
      if(m.next===shells.length)missions.splice(j,1);
    }
  }
  function render(renderer){if(film)film.render(renderer,live.t);}
  return {call,stage,prepare,update,missions,clear,dispose,render,get filming(){return !!film;}};
}
