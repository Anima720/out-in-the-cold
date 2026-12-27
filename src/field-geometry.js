import {THREE as T} from './core.js';
import {inflateSync} from 'three/examples/jsm/libs/fflate.module.js';
import {fieldMeshes} from './field-meshes.js';
import {armBounds} from './arm-bounds.js';
import {makeMP5} from './relief-mp5.js';
import {Prop} from './field-prop.js';

// Rigid, compressed batches, baked from the same original parts as the
// first-person models. No arms, reticles, camera tricks or reload duplicates.
// Each part stores its data only once across all three detail levels.
const decoded=new Map(), library=new Map();
function part(key){
  let raw=decoded.get(key);
  if(raw)return raw;
  const {count:n,ranges,bytes}=fieldMeshes[key];
  const str=atob(bytes),packed=new Uint8Array(str.length);
  for(let j=0;j<str.length;j++)packed[j]=str.charCodeAt(j);
  const data=inflateSync(packed);
  const start=data.byteOffset,buffer=data.buffer;
  raw={key,n,ranges,
    p:new Int16Array(buffer,start,n*3),
    normal:new Int8Array(buffer,start+6*n,n*3),
    color:new Uint8Array(buffer,start+9*n,n*3),
    type:new Uint8Array(buffer,start+12*n,n),
    uv:new Uint16Array(buffer,start+14*n,n*2),
    indices:new Uint16Array(buffer,start+18*n,ranges[0]+ranges[1]+ranges[2])};
  decoded.set(key,raw);return raw;
}

function assemble(fit){
  if(fit.key==='mp5'){
    // The procedural model is small enough to share a single index
    // range for drawing, shadow passes and the dropped-weapon mask.
    const g=makeMP5(new Prop()),n=g.index.count;
    g.setDrawRange(0,n);
    return {views:[g,g,g],counts:[n,n,n],starts:[0,0,0]};
  }
  const {key,optic,bracket,under,railZ,opticY,opticZ,opticBase,riser}=fit;
  const pieces=[];
  function include(name,y=0,z=0,scale=1,fold=0){
    pieces.push({part:part(name),y,z,scale,fold});
  }
  include(key);
  if(key==='m4')include('aperture',0,0,1,optic?1.45:0);
  if(optic){
    if(bracket)include('bracket');
    include('riser_'+optic,opticBase-riser*.5,opticZ,riser);
    include(optic,opticY,opticZ);
  }
  if(under)include(under,-.03,railZ);
  const counts=[0,0,0];
  let size=0;
  for(const {part:q} of pieces){
    size+=q.n;
    for(let k=0;k<3;k++)counts[k]+=q.ranges[k];
  }
  const pos=new Float32Array(size*3),norm=new Int8Array(size*3),rgb=new Uint8Array(size*3);
  const typ=new Uint8Array(size),uv=new Float32Array(size*2);
  const tris=new Uint16Array(counts[0]+counts[1]+counts[2]);
  const starts=[0,counts[0],counts[0]+counts[1]],cursor=starts.slice();
  const {sx,sy,sz,pivot,oy,ox}=fit;
  let base=0;
  for(const {part:q,y:dy,z:dz,scale,fold} of pieces){
    let off=0;
    for(let k=0;k<3;k++){
      let j=cursor[k],end=off+q.ranges[k];
      while(off<end)tris[j++]=q.indices[off++]+base;
      cursor[k]=j;
    }
    const {n,p,normal,color,type}=q;
    const sn=Math.sin(fold),cs=Math.cos(fold);
    for(let j=0;j<n;j++){
      const i=j+base,ii=3*i;
      let x=p[j]/30000,y=dy+scale*p[j+n]/30000,z=dz+p[j+2*n]/30000;
      let nx=normal[j],ny=normal[j+n]/scale,nz=normal[j+2*n];
      if(fold){
        // Fold the M4 aperture about its hinge when an optic is fitted.
        const hy=y-.032,hz=z-.085,tmp=ny;
        y=.032+cs*hy-sn*hz;z=.085+sn*hy+cs*hz;
        ny=cs*tmp-sn*nz;nz=sn*tmp+cs*nz;
      }
      pos[ii]=(ox-x)*sx;pos[ii+1]=pivot-z*sz;pos[ii+2]=-oy-y*sy;
      nx/=sx;ny/=sy;nz/=sz;
      const r=-127/Math.sqrt(nx*nx+ny*ny+nz*nz||1);
      norm[ii]=Math.round(nx*r);norm[ii+1]=Math.round(nz*r);norm[ii+2]=Math.round(ny*r);
      rgb[ii]=color[j];rgb[ii+1]=color[j+n];rgb[ii+2]=color[j+2*n];
      const t=typ[i]=type[j];
      if(t===6||t===7){
        uv[i*2]=q.uv[j]/65535;uv[i*2+1]=q.uv[j+n]/65535;
      }else{
        // Tile in physical units so the finish runs along stock and handguard.
        const a=Math.abs(nx),b=Math.abs(ny),c=Math.abs(nz),s=t===2?4.8:7.3;
        uv[i*2]=s*(c>Math.max(a,b)?x:z);uv[i*2+1]=s*(b>a&&b>c?x:y);
      }
    }
    base+=n;
  }
  const attrs={
    position:new T.BufferAttribute(pos,3),normal:new T.BufferAttribute(norm,3,true),
    color:new T.BufferAttribute(rgb,3,true),part:new T.BufferAttribute(typ,1),
    uv:new T.BufferAttribute(uv,2)};
  const index=new T.BufferAttribute(tris,1);
  const views=counts.map((n,k)=>{
    const g=new T.BufferGeometry();
    g.name=fit.id+'/'+k;g.setIndex(index);
    for(const [attr,b] of Object.entries(attrs))g.setAttribute(attr,b);
    g.setDrawRange(starts[k],n);
    g.userData={fieldModel:fit.id,lod:k};
    return g;
  });
  return {views,counts,starts};
}
export function fieldGeometry(fit){
  const data=library.get(fit.id);
  if(data)return data;
  const rig=assemble(fit);library.set(fit.id,rig);return rig;
}

// Unpack one component at a time between menu frames. A player who skips
// the menu gets the same work during shader preparation, before play.
const queue=Object.keys(fieldMeshes);
const common=['ak','smg','pistol','svd','pkm','rpg','saiga','ak12','m4','mp5'];
const variants=[];
export function queueLoadouts(table){
  if(variants.length)return;
  const unique=new Map();
  for(const [key,[sights,rails]] of Object.entries(table)){
    for(const [optic] of sights)for(const [under] of rails){
      const fit=armBounds(key,{optic,under});
      if(!library.has(fit.id))unique.set(fit.id,fit);
    }
  }
  variants.push(...unique.values());
}
export function eachLoadout(visit){
  for(const {views} of library.values())visit(views[2]);
}
export function prepareFieldArm(){
  if(queue.length)part(queue.pop());
  else if(common.length){
    const key=common.pop();
    fieldGeometry(armBounds(key,key==='m4'||key==='ak12'?{optic:'reddot'}:null));
  }else if(variants.length)fieldGeometry(variants.pop());
  return queue.length+common.length+variants.length;
}
