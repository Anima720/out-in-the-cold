// Snow-mature stems use the supplied PBR bark, with a fluted lower trunk,
// cold moss on the ridges and a darker pocket under each split. The original
// radius at breast height, centreline and every broken limb are retained.
function bark(seed,height,radius,centre,limbs){
  const rng=mulberry32(seed+48665);
  const P=[],UV=[],I=[],C=[],seams=[];
  const join=(base,n)=>{
    for(let j=0;j<n;j++){
      const k=base+j;
      I.push(k,k+1,k+n+1,k+1,k+n+2,k+n+1);
    }
  };
  const ring=(origin,n,r,y,t)=>{
    const start=P.length/3;
    const rise=Math.max(0,y),root=Math.exp(-3.9*rise);
    for(let k=0;k<=n;k++){
      const a=tau*(k%n)/n;
      const grain=Math.sin(a*5+.65*y+seed)+.47*Math.sin(a*9-.81*y);
      const flute=Math.max(0,Math.sin(a*5+seed+rise*.27))**2;
      const b=r*(1+.042*Math.sin(a*3+seed)+.027*grain+root*(.241*flute-.111));
      P.push(origin.x+Math.sin(a)*b,y,origin.z+Math.cos(a)*b);
      UV.push(k/n*t+.012*Math.sin(y*.83+seed),y/1.36);
      const value=(.949+.048*grain+.04*Math.cos(a*3.0+rise*.91))*(1-.175*root);
      C.push(value*.996,value*(.944+.046*flute),value*(.921+.067*root));
    }
    seams.push([start,start+n]);
  };
  let previous=-1;
  for(const y of [-.59,-.028,.108,.28,.59,1.27,height*.32,height*.52,height*.73,height*.884,height]){
    const u=Math.max(0,y/height);
    const r=radius*(1.006-.96*u)*(1+.724*Math.exp(-3.37*Math.abs(y)));
    if(previous>=0)join(previous,12);
    previous=P.length/3;ring(centre(y),12,r,y,2);
  }
  const axis=new T.Vector3(),v=new T.Vector3(),w=new T.Vector3(),p=new T.Vector3();
  let index=0;
  for(const [start,end,r] of limbs){
    const base=P.length/3,len=end.distanceTo(start),offset=rng();
    axis.subVectors(end,start).normalize();
    v.set(-axis.z,0,axis.x).normalize();w.crossVectors(axis,v);
    const hooked=(index++%4===0&&start.y<height*.41);
    const count=3;
    const nodes=hooked?[0,.72,1]:[0,1];
    for(const t of nodes){
      const thick=r*(1-.865*t);
      const k=P.length/3;
      if(k>base)join(k-count-1,count);
      for(let i=0;i<=count;i++){
        const a=(i%count)*tau/count;
        p.lerpVectors(start,end,t).addScaledVector(v,Math.cos(a)*thick).addScaledVector(w,Math.sin(a)*thick);
        if(hooked&&t===.72)p.y-=len*.064;
        P.push(p.x,p.y,p.z);UV.push(i*.054+offset,t*len*.93);
        const occlusion=.59+.29*t+.078*Math.sin(a);
        C.push(occlusion,occlusion*.917,occlusion*.824);
      }
      seams.push([k,k+count]);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(P,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(UV,2));
  g.setAttribute('color',new T.Float32BufferAttribute(C,3));
  g.setIndex(I);g.computeVertexNormals();
  // Weld normals, not UVs, along bark seams.
  const n=g.attributes.normal;
  for(const [a,b] of seams){
    v.fromBufferAttribute(n,a).add(w.fromBufferAttribute(n,b)).normalize();
    n.setXYZ(a,v.x,v.y,v.z);n.setXYZ(b,v.x,v.y,v.z);
  }
  g.computeBoundingSphere();
  return g;
}
