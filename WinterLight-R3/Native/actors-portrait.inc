// One curvature-preserving subdivision pass limited to head, shoulders and
  // exposed sleeves. A split is shared by both incident triangles. Open UV
  // borders, sharp mechanical corners and the inside of the mouth stay fixed.
  function sculpt(g,name,reglove){
    const a=g.attributes,ii=g.index.array,p=a.position,n=a.normal,uv=a.uv,
      role=a.region,si=a.skinIndex,sw=a.skinWeight,count=p.count;
    const cap=!role&&(name==='price'||name==='yuri');
    // These two sealed atlases end in one disconnected 266-vertex military
    // cap. Both characters also wear a full knit hat. Omit the old cap only.
    const capStart=cap?count-266:count;
    const depth=new Float32Array(count),omit=new Uint8Array(count);
    for(let i=0;i<count;i++){
      const x=abs(p.getX(i)),h=p.getY(i),z=p.getZ(i),part=si.getX(i);
      if((reglove&&(part===9||part===13))||(i>=capStart&&h>1.68&&part===5))omit[i]=1;
      const u=uv.getX(i),v=uv.getY(i);
      const head=h>1.536&&h<1.866;
      const face=role?role.getX(i)===2:head&&u>.5&&v>.697;
      const eye=role?role.getX(i)===3:head&&u>.601&&u<.661&&v>.5&&v<.565;
      if(face)depth[i]=.0018;
      else if(eye)depth[i]=.00035;
      else if(head&&h>1.673&&z<.174)depth[i]=.0024;
      else if(!role&&h>.86&&h<1.538&&x>.181&&x<.552)depth[i]=.004;
    }
    const edge=(a,b)=>a<b?a*count+b:b*count+a;
    const ports=new Map(),source=[];
    for(let i=0;i<ii.length;i+=3){
      const a=ii[i],b=ii[i+1],c=ii[i+2];
      if(omit[a]+omit[b]+omit[c]>=2)continue;
      source.push(a,b,c);
      if(!depth[a]&&!depth[b]&&!depth[c])continue;
      mark(a,b);mark(b,c);mark(c,a);
    }
    function mark(a,b){
      if(!depth[a]||!depth[b])return;
      const k=edge(a,b);
      ports.set(k,(ports.get(k)||0)+1);
    }
    const splits=new Map(),corners=[];
    for(const [key,times] of ports){
      if(times!==2)continue;
      const i=Math.floor(key/count),j=key-i*count;
      if(role&&role.getX(i)!==role.getX(j))continue;
      const nx=n.getX(i),ny=n.getY(i),nz=n.getZ(i);
      const ex=n.getX(j),ey=n.getY(j),ez=n.getZ(j);
      const d=nx*ex+ny*ey+nz*ez;
      if(d<.382)continue;
      const dx=p.getX(j)-p.getX(i),dy=p.getY(j)-p.getY(i),dz=p.getZ(j)-p.getZ(i);
      const l2=dx*dx+dy*dy+dz*dz;
      if(l2<.0000022||l2>.0225)continue;
      const depthLimit=min(depth[i],depth[j]);
      const lift=clamp((dx*(ex-nx)+dy*(ey-ny)+dz*(ez-nz))*.118,-depthLimit,depthLimit);
      if(abs(lift)<.000028&&l2<.000336)continue;
      splits.set(key,count+corners.length);
      corners.push({i,j,lift});
    }
    const out=[],view=new T.BufferGeometry();
    for(let t=0;t<source.length;t+=3){
      const a=source[t],b=source[t+1],c=source[t+2];
      const u=splits.get(edge(a,b)),v=splits.get(edge(b,c)),w=splits.get(edge(c,a));
      if(u&&v&&w)out.push(a,u,w,u,b,v,w,v,c,u,v,w);
      else if(u&&v)out.push(a,u,c,u,b,v,u,v,c);
      else if(v&&w)out.push(b,v,a,v,c,w,v,w,a);
      else if(w&&u)out.push(c,w,b,w,a,u,w,u,b);
      else if(u)out.push(a,u,c,u,b,c);
      else if(v)out.push(b,v,a,v,c,a);
      else if(w)out.push(c,w,b,w,a,b);
      else out.push(a,b,c);
    }
    const N=count+corners.length;
    function interpolate(attr){
      const s=attr.itemSize,src=attr.array,dst=new src.constructor(N*s);
      dst.set(src);
      if(attr!==si&&attr!==sw){
        const round=!(src instanceof Float32Array);
        for(let k=0;k<corners.length;k++){
          const {i,j}=corners[k];
          for(let b=0;b<s;b++){
            const value=(src[i*s+b]+src[j*s+b])*.5;
            dst[(k+count)*s+b]=round?Math.round(value):value;
          }
        }
      }
      return new T.BufferAttribute(dst,s,attr.normalized);
    }
    for(const [key,value] of Object.entries(a))view.setAttribute(key,interpolate(value));
    const target=view.attributes,ti=target.skinIndex.array,tw=target.skinWeight.array,
      norm=vec(),wts=new Uint16Array(32);
    // Original byte channels are rounded independently. A residual unit
    // can pull a vertex towards the origin on a world-space skeleton.
    // Quantize the rendered copy only, retaining the gameplay bind data.
    for(let i=0;i<count*4;i+=4){
      const diff=255-tw[i]-tw[i+1]-tw[i+2]-tw[i+3];
      if(diff!==0){
        let j=i;
        for(let n=i+1;n<=i+3;n++)if(tw[n]>tw[j])j=n;
        tw[j]+=diff;
      }
    }
    for(let k=0;k<corners.length;k++){
      const {i,j,lift}=corners[k],idx=k+count;
      norm.fromBufferAttribute(target.normal,idx).normalize();
      target.normal.setXYZ(idx,norm.x,norm.y,norm.z);
      const dest=target.position.array;
      dest[idx*3]+=norm.x*lift;dest[idx*3+1]+=norm.y*lift;dest[idx*3+2]+=norm.z*lift;
      // Average by joint identity, then quantize once. Preserve a weight
      // sum of 255 even where speech and eyelids share adjacent vertices.
      wts.fill(0);
      for(let b=0;b<4;b++){
        wts[si.array[4*i+b]]+=tw[4*i+b];
        wts[si.array[4*j+b]]+=tw[4*j+b];
      }
      let total=0;
      for(let b=0;b<4;b++){
        let id=0;
        for(let l=1;l<wts.length;l++)if(wts[l]>wts[id])id=l;
        if(!wts[id])break;
        const weight=wts[id]>>1;
        ti[4*idx+b]=id;tw[4*idx+b]=weight;
        wts[id]=0;total+=weight;
      }
      tw[4*idx]+=255-total;
    }
    if(g.morphAttributes.position){
      view.morphTargetsRelative=g.morphTargetsRelative;
      view.morphAttributes.position=g.morphAttributes.position.map(interpolate);
    }
    view.setIndex(out);view.boundingSphere=g.boundingSphere;
    view.name='R3 close portrait '+name;
    return view;
  }
