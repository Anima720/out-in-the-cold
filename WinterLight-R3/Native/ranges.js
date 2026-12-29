// An R2 field weapon has three connectivity ranges over the same source.
// Each Godot ArrayMesh stores one range. Pack only referenced vertices,
// preserving every triangle, per-part UV and normalized channel exactly.
export function fieldRange(g,start,count,attr){
 const a=g.attributes,ix=g.index.array;
 const remap=new Int32Array(a.position.count);
 const ids=new Int32Array(count),src=new Int32Array(Math.min(count,a.position.count));
 let n=0;
 for(let k=0,i=start;k<count;k+=3,i+=3){
  // Convert winding once (the engine considers clockwise triangles front-facing).
  for(let c=0;c<3;c++){
   const j=ix[i+(c===1?2:c===2?1:0)];
   if(!remap[j]){src[n]=j;remap[j]=++n}
   ids[k+c]=remap[j]-1;
  }
 }
 const p=new Float32Array(3*n),normal=new Float32Array(3*n);
 const colors=new Float32Array(4*n),uv=new Float32Array(2*n),roles=new Float32Array(2*n);
 const x=a.position.array,u=a.uv.array;
 for(let i=0;i<n;i++){
  const k=src[i],a3=3*i,b3=3*k;
  p[a3]=x[b3];p[a3+1]=x[b3+1];p[a3+2]=x[b3+2];
  normal[a3]=a.normal.getX(k);normal[a3+1]=a.normal.getY(k);normal[a3+2]=a.normal.getZ(k);
  colors[4*i]=a.color.getX(k);colors[4*i+1]=a.color.getY(k);colors[4*i+2]=a.color.getZ(k);colors[4*i+3]=1;
  uv[2*i]=u[2*k];uv[2*i+1]=u[2*k+1];roles[2*i]=a.part.getX(k);
 }
 attr(0,p);attr(1,normal);attr(3,colors);attr(4,uv);attr(5,roles);attr(12,ids);
 return n;
}

