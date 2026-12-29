// Stream state of the original particle pools. Godot billboards and clips them in world space.
// The last vec4 in a MultiMesh instance carries diameter/rotation/heat/age.
import {THREE as T} from './core.js';
import {sootBindings,smokeShadows} from './soot-shadow.js';
import {thermalActive} from './sortie-sensor.js';
let shade;
const v3=new T.Vector3();
function row(a,b,x,y,z,r,g,bv,alpha,s,rot,heat,age,dx=1,dy=0,dz=0){
 a[b]=dx;a[b+1]=0;a[b+2]=0;a[b+3]=x;
 a[b+4]=dy;a[b+5]=1;a[b+6]=0;a[b+7]=y;
 a[b+8]=dz;a[b+9]=0;a[b+10]=1;a[b+11]=z;
 a[b+12]=r;a[b+13]=g;a[b+14]=bv;a[b+15]=alpha;
 a[b+16]=s;a[b+17]=rot;a[b+18]=heat;a[b+19]=age;
}
export function effects(bank,v,fx,G,W,camera){
 if(!fx.alpha)return;
 const atlas=bank.texture(fx.alpha.mesh.material.uniforms.map.value);
 for(const pool of [fx.alpha,fx.add]){
  const n=pool.geo.instanceCount;
  if(!n||!Number.isFinite(n))continue;
  const fields=pool.iSR.array,p=pool.iPos.array,c=pool.iCol.array,f=pool.iFlow.array;
  const start=bank.alloc(n*20),a=bank.poses,u=pool.mesh.material.uniforms,amb=u.ambient.value;
  let dust=false;
  for(let i=0,b=start;i<n;i++,b+=20){
    const j=i*3,k=i*4;
    let r=c[k],g=c[k+1],blue=c[k+2],x=p[j],y=p[j+1],z=p[j+2],s=fields[k];
    const medium=pool.medium?.[i]||0;
    if(medium)dust=true;
    else if(!pool.hot){
     let amount=0;
     for(const lamp of u.source.value)amount+=lamp.w/(1+(x-lamp.x)**2+(y-lamp.y)**2+(z-lamp.z)**2);
     const spill=Math.min(.57,amount*.011)+fields[k+2]*Math.max(0,1-5*fields[k+3]);
     r=r*amb.x+spill;g=g*amb.y+.37*spill;blue=blue*amb.z+.098*spill;
    }
    const sweep=f[k+3];
    row(a,b,x,y,z,r,g,blue,c[k+3],s,fields[k+1],pool.hot?fields[k+2]:medium,fields[k+3],f[k]*sweep,f[k+1]*sweep,f[k+2]*sweep);
  }
  v.fx.push([pool.hot?'flare':dust?'dust':'vapor',start,n,atlas]);
 }
 // All local chips share one immutable cluster and one instance draw.
 if(fx.fragments?.n){
   const n=fx.fragments.n,start=bank.alloc(n*20);
   bank.poses.set(fx.fragments.rows.subarray(0,n*20),start);
   v.fx.push(['fragments',start,n,0]);
 }
 const lines=fx.streaks,count=lines.geo.instanceCount;
 if(count&&Number.isFinite(count)){
  const h=lines.head.array,t=lines.tail.array,c=lines.light.array;
  const start=bank.alloc(count*20),a=bank.poses;
  for(let i=0,b=start;i<count;i++,b+=20){
    const j=i*3,k=i*4;
    row(a,b,t[j],t[j+1],t[j+2],c[k],c[k+1],c[k+2],1,c[k+3],0,0,0,h[j]-t[j],h[j+1]-t[j+1],h[j+2]-t[j+2]);
  }
  v.fx.push(['streak',start,count,0]);
 }
 fx.clouds.collect((G.sunI??1.3)/1.95,W.sunDir);
 if(fx.clouds.pending.length){
  const quality=G.renderQuality||G.quality;
  shade??=sootBindings();
  smokeShadows(shade,fx.clouds,camera,quality==='high'&&G.lvl!==1&&!thermalActive()?Math.min(1,.26+W.sun.intensity*.314):0);
  if(shade.sootCount.value){
   v.soot={field:bank.texture(shade.sootField.value),sun:shade.sootDir.value.toArray(),count:shade.sootCount.value,
    shapes:shade.sootSphere.value.map(a=>a.toArray()),state:shade.sootState.value.map(a=>a.toArray())};
  }
  for(const light of fx.lights)fx.clouds.illuminate(light.l,camera);
  gasRows(bank,v,fx.clouds,camera,quality);
 }
}
export function gasRows(bank,v,clouds,camera,quality){
 const picked=clouds.gather(camera,quality);
 if(!picked||!picked.points.length)return;
 const {points,steps}=picked,u=clouds.u;
 const start=bank.alloc(points.length*20),a=bank.poses;
 for(let i=0;i<points.length;i++){
  const e=points[i],p=e.position;
  row(a,start+20*i,p.x,p.y,p.z,1,1,1,e.gain,e.r,e.seed,e.heat,e.age);
 }
 v.smoke={sun:u.keyDir.value.toArray(),lamps:u.gasLamp.value.map(x=>x.toArray()),day:u.day.value,steps,kind:u.gasKind.value};
 v.fx.push(['smoulder',start,points.length,bank.texture(u.smokeField.value)]);
}
export function plume(bank,v,o){
 const g=o.geometry,n=g.instanceCount,m=o.material;
 if(o.name==='Relay • floodlight lenses'){
   const p=g.attributes.position,slots=g.attributes.slot,U=m.uniforms;
   const start=bank.alloc(20*p.count),a=bank.poses;
   for(let i=0;i<p.count;i++){
    v3.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);
    const alpha=U.pools.value[slots.getX(i)].w*U.power.value;
    row(a,start+20*i,v3.x,v3.y,v3.z,1,.61,.25,alpha,3.76,0,0,0);
   }
   v.fx.push(['halo',start,p.count,0]);return;
 }
 if(!n||!Number.isFinite(n))return;
 const puff=g.attributes.centerSize,fire=g.attributes.anchor;
 if(!puff&&!fire)return;
 const kind=fire?'blast':m.blending===T.AdditiveBlending?'glow':'smoke';
 const p=(puff||fire).array,c=(fire?g.attributes.shape:g.attributes.rgba).array;
 const start=bank.alloc(n*20),a=bank.poses;
 for(let i=0,b=start;i<n;i++,b+=20){
  const k=i*4;
  v3.fromArray(p,k).applyMatrix4(o.matrixWorld);
  if(fire)row(a,b,v3.x,v3.y,v3.z,c[k+3],c[k+1],0,c[k+2],p[k+3],c[k+1],c[k],m.uniforms.seconds.value);
  else row(a,b,v3.x,v3.y,v3.z,c[k],c[k+1],c[k+2],c[k+3],p[k+3],0,0,0);
 }
 v.fx.push([kind,start,n,bank.texture((m.uniforms.map||m.uniforms.grainMap).value),o.id]);
}
export function flakes(bank,v,o,u){
 const g=o.geometry,pts=g.attributes.position,rnd=g.attributes.aRnd;
 if(!pts||!g.drawRange.count)return;
 const n=pts.count, id=-o.id, U=o.material.uniforms;
 bank.living.set(id,bank.seq);
 if(!bank.weatherBatches.has(id)){
  const mat=new Float32Array(n*16);
  for(let i=0,b=0;i<n;i++,b+=16){
    mat[b]=mat[b+5]=mat[b+10]=1;
    mat[b+3]=pts.getX(i);mat[b+7]=pts.getY(i);mat[b+11]=pts.getZ(i);
    mat[b+12]=rnd?rnd.getX(i):(Math.abs(mat[b+11]*4.17)%1);
  }
  bank.send(5,{id,n,color:false,custom:true},mat);bank.weatherBatches.set(id,true);
 }
 if(!U.uSway){
  v.ice={id,n,offset:[0,0,0],wind:[-5.7,-2.56,.65],t:U.time?.value||0,alpha:1,size:.06,night:0,storm:.61,boxes:[],intro:true};
  return;
 }
 const boxes=[];
 for(let i=0;i<u.uInN.value;i++)boxes.push([u.uInMin.value[i].toArray(),u.uInMax.value[i].toArray()]);
 v.ice={id,n:Math.min(n,g.drawRange.count),offset:U.uOffset.value.toArray(),wind:U.uVelocity.value.toArray(),
   t:U.uSway.value,alpha:U.uAlpha.value,size:U.uSize.value,night:U.uNight.value,storm:U.uStorm.value||0,boxes,intro:false};
}

