// node tools/bake_actor_shade.mjs [--refresh]
// Short-range, cosine-weighted hemispherical visibility. Bake once, outside
// the browser. Accessories include the body as a blocker. Bare skin does
// not include removable accessories, so LOD changes cannot leave an imprint.
import { writeFileSync } from 'node:fs';
import { actorSamples } from './actor_samples.mjs';
import { actorVisibility } from '../src/actor-shade-data.js';

function build(geos){
  const tris=[];
  for(const g of geos){
    const points=g.attributes.position.array,ix=g.index.array;
    for(let i=0;i<ix.length;i+=3){
      const a=ix[i]*3,b=ix[i+1]*3,c=ix[i+2]*3;
      const ax=points[a],ay=points[a+1],az=points[a+2];
      const bx=points[b],by=points[b+1],bz=points[b+2];
      const cx=points[c],cy=points[c+1],cz=points[c+2];
      tris.push([ax,ay,az,bx-ax,by-ay,bz-az,cx-ax,cy-ay,cz-az,
        Math.min(ax,bx,cx),Math.min(ay,by,cy),Math.min(az,bz,cz),
        Math.max(ax,bx,cx),Math.max(ay,by,cy),Math.max(az,bz,cz)]);
    }
  }
  // Flat depth-first tree. Nodes remember the escape index so traversal
  // needs neither a stack nor any allocation per sample.
  const nodes=[],storage=[];
  function split(arr){
    const box=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity,0,0,0];
    for(const t of arr)for(let i=0;i<3;i++){
      box[i]=Math.min(box[i],t[9+i]);
      box[i+3]=Math.max(box[i+3],t[12+i]);
    }
    const start=nodes.length;
    nodes.push(...box);
    if(arr.length<=7){
      nodes[start+7]=storage.length;
      for(const t of arr)for(let i=0;i<9;i++)storage.push(t[i]);
      nodes[start+8]=storage.length;
    }else{
      const e=box[3]-box[0],f=box[4]-box[1],z=box[5]-box[2];
      const j=9+(f>e&&f>z?1:z>e?2:0),k=j+3;
      arr.sort((a,b)=>(a[j]+a[k])-(b[j]+b[k]));
      const mid=arr.length>>1;
      split(arr.slice(0,mid));split(arr.slice(mid));
    }
    nodes[start+6]=nodes.length;
  }
  split(tris);
  const t=Float64Array.from(storage),b=Float64Array.from(nodes);
  return (x,y,z,u,v,w,max)=>{
    const ix=1/(u||1e-12),iy=1/(v||1e-12),iz=1/(w||1e-12);
    const a=ix>0?0:3,c=iy>0?1:4,d=iz>0?2:5;
    for(let k=0;k<b.length;){
      if(Math.max(0,(b[k+a]-x)*ix,(b[k+c]-y)*iy,(b[k+d]-z)*iz)>
         Math.min(max,(b[k+3-a]-x)*ix,(b[k+5-c]-y)*iy,(b[k+7-d]-z)*iz)){
        k=b[k+6];continue;
      }
      for(let i=b[k+7],end=b[k+8];i<end;i+=9){
        const q=v*t[i+8]-w*t[i+7],r=w*t[i+6]-u*t[i+8],s=u*t[i+7]-v*t[i+6];
        const det=q*t[i+3]+r*t[i+4]+s*t[i+5];
        if(Math.abs(det)<1e-13)continue;
        const ox=x-t[i],oy=y-t[i+1],oz=z-t[i+2];
        const l=(ox*q+oy*r+oz*s)/det;
        if(l<0||l>1)continue;
        const e=oy*t[i+5]-oz*t[i+4],f=oz*t[i+3]-ox*t[i+5],g=ox*t[i+4]-oy*t[i+3];
        const h=(u*e+v*f+w*g)/det;
        if(h<0||h+l>1)continue;
        const dist=(t[i+6]*e+t[i+7]*f+t[i+8]*g)/det;
        if(dist>.00043&&dist<max)max=dist;
      }
      k+=9;
    }
    return max;
  };
}

function bake(g,body){
  const cast=build(body?[g].concat(body):[g]);
  const {position:pos,normal:n}=g.attributes,count=pos.count;
  const data=new Float32Array(count);
  const samples=80;
  const disc=Array.from({length:samples},(_,i)=>{
    const s=(i+.5)/samples,r=Math.sqrt(s),angle=i*2.399963229728653;
    return [r*Math.sin(angle),r*Math.cos(angle),Math.sqrt(1-s)];
  });
  for(let i=0;i<count;i++){
    const nx=n.getX(i),ny=n.getY(i),nz=n.getZ(i);
    const norm=Math.sqrt(nx*nx+ny*ny+nz*nz);
    if(norm<.001){data[i]=1;continue;}
    const x=nx/norm,y=ny/norm,z=nz/norm;
    const sign=z<0?-1:1,inv=-1/(sign+z),b=x*y*inv;
    const tx=1+sign*x*x*inv,ty=sign*b,tz=-sign*x;
    const bx=b,by=sign+y*y*inv,bz=-y;
    const radius=pos.getY(i)>1.527?.074:.119;
    const bias=body?.00124:.00176;
    // Sewn cloth is double-sided. A panel mirrored across the body may
    // have inward winding. Sample its outer face too, stopping early once
    // the accumulated occlusion cannot improve the first hemisphere.
    let blocked=samples;
    for(let face=1;face>=(body?-1:1);face-=2){
      const px=pos.getX(i)+x*bias*face,py=pos.getY(i)+y*bias*face,pz=pos.getZ(i)+z*bias*face;
      let ambient=0;
      for(const [u,v,w] of disc){
        const a=w*face;
        const dist=cast(px,py,pz,x*a+tx*u+bx*v,y*a+ty*u+by*v,z*a+tz*u+bz*v,radius);
        const r=dist/radius;
        ambient+=(1-r*r)/(1+3.21*r*r);
        if(ambient>=blocked)break;
      }
      blocked=Math.min(ambient,blocked);
    }
    data[i]=Math.max(body?.369:.412,1-blocked/samples*.948);
  }
  const ix=g.index.array,smooth=new Float32Array(count),weight=new Float32Array(count);
  for(let i=0;i<ix.length;i+=3)for(let k=0;k<3;k++){
    const a=ix[i+k],b=ix[i+(k+1)%3];
    const gain=1/(1+36*Math.hypot(pos.getX(a)-pos.getX(b),pos.getY(a)-pos.getY(b),pos.getZ(a)-pos.getZ(b)));
    smooth[a]+=data[b]*gain;weight[a]+=gain;
    smooth[b]+=data[a]*gain;weight[b]+=gain;
  }
  const out=Buffer.alloc(count);
  for(let i=0;i<count;i++){
    const v=weight[i]>0?.786*data[i]+.214*smooth[i]/weight[i]:data[i];
    out[i]=Math.round(255*Math.min(1,v));
  }
  return out.toString('base64');
}

const results={},reset=process.argv.includes('--refresh');
for(const {id,g,body} of actorSamples().values()){
  if(!reset&&actorVisibility[id]){results[id]=actorVisibility[id];continue;}
  const t=performance.now();
  results[id]=bake(g,body);
  const b=Buffer.from(results[id],'base64');
  const mu=b.reduce((a,v)=>a+v,0)/b.length/255;
  console.log(id,'visibility',mu.toFixed(3),Math.round(performance.now()-t)+'ms');
}
const header='// Generated by node tools/bake_actor_shade.mjs. One byte per vertex.\n';
writeFileSync(new URL('../src/actor-shade-data.js',import.meta.url),header+'export const actorVisibility='+JSON.stringify(results,null,2)+';\n');
