// Resolve the nearest visible fire once per frame. A muzzle flash can
// always borrow this light. Never add/remove PointLights in the hot path.
import { G,V3,clamp } from './core.js';
import { loop } from './audio.js';
import { indoorAt } from './indoor.js';

export function firelight(lights){
  const next=V3(),point=V3();
  let weight=0,power=0,time=0,gain=0,burning=null,sound=null,noisy=false;
  function feed(p,k,crackle=true){
    const d2=G.camera?.position.distanceToSquared(p);
    if(!(d2<53*53))return;
    const score=k/(12+d2);
    if(score<=weight)return;
    next.copy(p);weight=score;noisy=crackle;power=k;
  }
  function reset(){
    if(burning&&burning.t>=burning.max)burning.l.intensity=0;
    burning=null;gain=weight=power=0;
    sound?.stop();sound=null;
  }
  function resolve(dt){
    if(!(dt>0))return;
    if(!weight){reset();return;}
    if(burning&&burning.t>=burning.max)burning.l.intensity=0;
    const gap=next.distanceToSquared(point);
    if(gap>1||!gain)point.copy(next);
    else point.lerp(next,1-Math.exp(-5*dt));
    weight=0;time+=dt;
    const d=point.distanceTo(G.camera.position);
    const flicker=.91+.103*Math.sin(time*8.19)+.09*Math.sin(time*15.36)+.071*Math.cos(time*29.4);
    gain=power*flicker*(1-clamp((d-36)/17,0,1));
    // A lit section of the hull reflects orange into the surrounding
    // snow. Use a higher anchor for the rear deck of an armoured vehicle.
    burning=null;
    for(let i=lights.length-1;i>=0;i--){
      const slot=lights[i];
      if(slot.t<slot.max)continue;
      burning=slot;
      const l=slot.l;
      l.color.set(0xff7527);l.distance=11.5;
      l.intensity=34*gain;
      l.position.copy(point);
      l.position.x+=.23*Math.cos(time*6.31);
      l.position.y+=.21*Math.sin(time*10.1);
      break;
    }
    if(noisy&&d<36){
      if(!sound)sound=loop('blaze',{pos:point,vol:0,rate:1.03,ref:4.34});
      sound.setPos(point);
      sound.setVol(.67*power*(1-clamp((d-22)/14,0,1))*(1-.79*indoorAt(G.camera.position)));
    }else if(sound){sound.stop();sound=null;}
  }
  return {reset,resolve,feed,point,get gain(){return gain;}};
}
