// Outline of the union of one blast or three overlapping equal-radius
// blasts. Points are in metres down the run and across it. Project the
// outline on the relief instead of drawing a circle on the camera glass.
import { THREE as T } from './core.js';
import { ground5 } from './station.js';

const profiles=new WeakMap();
export function footprint(weapon){
  let trace=profiles.get(weapon);
  if(trace)return trace;
  const radius=weapon.radius,d=weapon.spacing||0,n=d?1:0;
  const theta=Math.acos(d*.5/radius),front=[];
  for(let slot=-n;slot<=n;slot++){
    const start=slot===-n?Math.PI:Math.PI-theta;
    const end=slot===n?0:theta;
    const steps=Math.ceil((start-end)*10.5);
    for(let j=slot===-n?0:1;j<=steps;j++){
      const a=start+(end-start)*j/steps;
      front.push([slot*d+Math.cos(a)*radius,Math.sin(a)*radius]);
    }
  }
  trace=front.concat(front.slice(1,-1).reverse().map(([a,b])=>[a,-b]));
  profiles.set(weapon,trace);
  return trace;
}

const point=new T.Vector3();
export function projectFootprint(ctx,camera,weapon,f,width,height){
  const axis=f.runAxis,s=Math.sin(axis),c=Math.cos(axis);
  const {x,z}=f.sight;
  const vertices=footprint(weapon);
  ctx.beginPath();
  for(let i=0;i<vertices.length;i++){
    const pair=vertices[i];
    const u=x+pair[0]*s+pair[1]*c,v=z-pair[0]*c+pair[1]*s;
    point.set(u,ground5(u,v)+.16,v).project(camera);
    const px=(point.x+1)*width/2,py=(1-point.y)*height/2;
    if(!i)ctx.moveTo(px,py);
    else ctx.lineTo(px,py);
  }
  ctx.closePath();
}
