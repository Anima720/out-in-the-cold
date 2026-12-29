// R2 keeps a full set of independent shadow patches. Only a prefix is live,
// and no triangle spans two patches. Keep the index buffer resident. Stream
// the live vertices and erase any withdrawn patches with zero-area triangles.
// UV+UV2 occupy one uncompressed float4. The joint address is CUSTOM0 RGB32F.
export function footing(name,g,data,prev,send){
 const a=g.attributes,x=a.position,r=x.updateRanges[0],shade=a.shade||a.address;
 if(!r||r.start!==0||r.count%3||r.count>x.count*3||data.start!==0||!g.index||
    !((name==='Watch / ground contacts'&&a.shade?.itemSize===4)||
      (name==='Watch / cast silhouettes'&&a.address?.itemSize===3)))return 0;
 const n=data.footing=r.count/3;
 if(prev?.footing&&prev.pos===x&&prev.idx===data.idx){
   const end=Math.max(n,prev.footing)*3,attr=n*shade.itemSize;
   const p=new Float32Array(end+attr);
   p.set(x.array.subarray(0,n*3));
   p.set(shade.array.subarray(0,attr),end);
   send(6,{id:data.id,split:end*4,count:data.count},p);
   return -1;
 }
 return n;
}

