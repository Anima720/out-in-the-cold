  // Keep the original spine, fork origins, whorl schedule, wind weights
  // and per-branch random calls. Only change the surface wrapped around them.
  let sprays=0;
  // Trim only empty margins, scaling UVs and geometry by the same factor.
  // QA checks both bounds against every alpha-tested texel in the atlas.
  const hem=(panel,u)=>panel===0?.975-.166*u:.95-.34*u;
  function spray(start,a,len,width,pitch,sag,curl,roll,light,snow,age,segments=2){
    const dx=Math.cos(a),dz=Math.sin(a),side=Math.cos(roll),rise=Math.sin(roll);
    const id=sprays++,q=Math.sin(a*15.62+1.183*id+seed*1.33);
    const hanging=Math.abs(rise)>.814;
    const full=Math.abs(rise)<.421&&len>(pine?1.18:.65);
    const cols=full?3:2,rows=full?3:hanging||len<.59?2:3;
    const tile=(id+Math.round(37*age)+3*kind)%4;
    const tx=(tile&1)*.5,ty=(tile>>1)*.5;
    const base=P.length/3;
    // The far end of each twig tapers with the texture. Folding the upper
    // twin along its spine catches a broken ridge of snow. The undergrowth
    // twists off-axis and hangs in smaller, shaded fans.
    for(let j=0;j<rows;j++){
      const t=j/(rows-1),dist=len*t,tip=t*t*t;
      const y=dist*(pitch-sag*(2-t)+curl*tip);
      const dy=pitch-2*sag*(1-t)+4*curl*tip;
      const breadth=width*(.583+.476*Math.sin(t*2.54))*(hanging?.363:.505);
      const cork=.384*q*t,drift=.136*q*len*t*(1-t*.41);
      for(let k=0;k<cols;k++){
        const s=(2*k/(cols-1)-1)*hem(tile,t);
        const wing=s*breadth*(1+s*(.117*q+.04*t));
        const across=wing*(side-rise*cork)+drift;
        const fold=(full?Math.abs(s)*(.402+.142*s*q):0)*breadth;
        const along=dist+wing*.163*q*(1-.48*t);
        P.push(start.x+dx*along-dz*across,
          start.y+y+wing*(rise+cork*side)-fold,
          start.z+dz*along+dx*across);
        const outward=.36+.29*t-dy*.46+.35*Math.abs(rise);
        const tangent=-rise*.61+s*(full?.644:.24)-.42*cork;
        const nx=outward*dx-tangent*dz,ny=.79*side+.23-.076*Math.abs(s),nz=outward*dz+tangent*dx;
        const inv=1/Math.hypot(nx,ny,nz);
        N.push(nx*inv,ny*inv,nz*inv);
        // Two-by-two, with half-texel guards. A vertex shader recovers
        // branch U before evaluating motion; the vertical bend is unchanged.
        UV.push(tx+(.5+511*t)/1024,ty+(.5+127.5*(s+1))/512);
        C.push(light*(.466+.534*t)*(1+.047*s*q),
          snow*(.707+.288*t)*(1-.092*Math.abs(s)+.123*s*rise),age);
        if(j<rows-1&&k<cols-1){
          const b=base+j*cols+k;
          if((id+j+k)&1)I.push(b,b+1,b+cols,b+1,b+cols+1,b+cols);
          else I.push(b,b+1,b+cols+1,b,b+cols+1,b+cols);
        }
      }
    }
    // Short, independent pendant shoots interrupt the edge-on ribbon.
    // Their feet lie on the folded branch itself. They introduce neither
    // additional material slots nor a second set of placement matrices.
    if(!full||len<(pine?1.4:.92))return;
    const fans=!pine&&len>1.39?2:1;
    for(let fan=0;fan<fans;fan++){
      const o=P.length/3,d=(q>0?1:-1)*(fan?-1:1);
      const t=fan?.69+.091*q:.439+.101*q,mid=Math.min(1,2*t);
      const bridge=(s)=>{
        const k=base+(s?3:0)+1,off=3*k;
        return [P[off],P[off+1],P[off+2]];
      };
      const first=bridge(0),second=bridge(1);
      const p=(component)=>{
        const v=first[component]+(second[component]-first[component])*mid;
        return t<.5?v:v+(P[3*(base+7)+component]-v)*(2*t-1);
      };
      const bx=p(0),by=p(1),bz=p(2);
      const theta=a+d*(.43+.27*Math.abs(q)),cx=Math.cos(theta),cz=Math.sin(theta);
      const reach=len*(.423+.094*d*q)*(fan?.79:1);
      const tilt=(fan?.31:-.69)+.289*q;
      const index=(tile+1+fan)%4;
      for(const u of [0,1])for(const side of [-1,1]){
        const s=side*hem(index,u),span=reach*(u?.382:.152)*s;
        const lift=-(.318+.159*d*q)*reach*u;
        P.push(bx+cx*reach*u-cz*span,by+lift+tilt*span,bz+cz*reach*u+cx*span);
        const norm=1/Math.hypot(.7,.69,.22*s);
        N.push((cx*.7-cz*.22*s)*norm,.69*norm,(cz*.7+cx*.22*s)*norm);
        C.push(light*(.625+.341*u),snow*(.722+.208*u),age);
        UV.push(((index%2)*512+.5+511*u)/1024,((index>>1)*256+.5+127.5*(s+1))/512);
      }
      I.push(o,o+1,o+2,o+1,o+3,o+2);
    }
  }
