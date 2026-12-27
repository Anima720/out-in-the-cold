// Three trees sharing one needle atlas. The branch spine descends under
// retained snow, then the newest growth curls back up into the light.
// Coordinates are local to the trunk so wind and tint stay fixed to each
// planting even when the whole railway scrolls past the viewer.
import { THREE as T,mulberry32 } from './core.js';
const pi=Math.PI,tau=2*pi;

function bark(seed,height,radius,centre,limbs){
  const rng=mulberry32(seed+48665);
  const P=[],UV=[],I=[];
  // Each ring has a seam. Repeat the seam vertex's deformation exactly.
  const ring=(origin,n,r,y,t)=>{
    for(let k=0;k<=n;k++){
      const a=tau*k/n,b=r*(1+.052*Math.sin(a*3+seed)+.029*Math.sin(a*5+.75*y));
      P.push(origin.x+Math.sin(a)*b,y,origin.z+Math.cos(a)*b);
      UV.push(k/n*t,y/1.57);
    }
  };
  const join=(base,n)=>{
    for(let j=0;j<n;j++){
      const k=base+j;
      I.push(k,k+1,k+n+1,k+1,k+n+2,k+n+1);
    }
  };
  let previous=-1;
  for(const y of [-.59,0,.22,.59,1.27,height*.32,height*.52,height*.73,height*.884,height]){
    const u=Math.max(0,y/height);
    const r=radius*(1.006-.96*u)*(1+.724*Math.exp(-3.37*Math.abs(y)));
    if(previous>=0)join(previous,9);
    previous=P.length/3;
    ring(centre(y),9,r,y,2);
  }
  // Bare broken stubs and partially exposed limbs between the skirts.
  // Foliage farther up conceals the finer twigs.
  const axis=new T.Vector3(),v=new T.Vector3(),w=new T.Vector3(),p=new T.Vector3();
  for(const [start,end,r] of limbs){
    const base=P.length/3;
    axis.subVectors(end,start).normalize();
    v.set(-axis.z,0,axis.x).normalize();w.crossVectors(axis,v);
    const len=end.distanceTo(start),offset=rng();
    for(const k of [0,1]){
      const thick=r*(k ? .105 : 1);
      for(let i=0;i<=4;i++){
        const a=i*pi*.5;
        p.copy(k?end:start).addScaledVector(v,Math.cos(a)*thick).addScaledVector(w,Math.sin(a)*thick);
        P.push(p.x,p.y,p.z);UV.push(i*.085+offset,k*len*.93);
      }
    }
    join(base,4);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(P,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(UV,2));
  g.setIndex(I);g.computeVertexNormals();g.computeBoundingSphere();
  return g;
}

export function boreal(seed,H,R,kind){
  const r=mulberry32(seed),pine=kind===1,fir=kind===2;
  const waist=pine ? .228 : fir ? .151 : .203;
  const limbs=[],P=[],N=[],C=[],UV=[],I=[];
  const bend=pine ? .382 : fir ? .165 : -.219;
  const centre=y=>{
    const u=Math.max(0,y/H);
    return new T.Vector3(u*(bend*u+.058*Math.sin(seed+u*8)),y,u*(.085*Math.sin(u*11)+.061*u));
  };
  // Each strip carries AO, a snow retention coefficient and a slight
  // variation in foliage age. Where the two strips meet, their spines
  // agree exactly. This avoids the stacked decks of a radial cone.
  function spray(start,a,len,width,pitch,sag,curl,roll,light,snow,age,segments=2){
    const dx=Math.cos(a),dz=Math.sin(a),side=Math.cos(roll),rise=Math.sin(roll);
    const base=P.length/3;
    for(let j=0;j<=segments;j++){
      const t=j/segments,dist=len*t;
      const y=dist*(pitch-sag*(2-t)+curl*t*t*t);
      const dy=pitch-2*sag*(1-t)+4*curl*t*t*t;
      const breadth=width*(.548+.452*Math.sin(t*1.77))*.5;
      // Gently round the normals out from the spine for diffuse foliage.
      for(const s of [-1,1]){
        const along=s*breadth*side;
        P.push(start.x+dx*dist-dz*along,start.y+y+s*breadth*rise,start.z+dz*dist+dx*along);
        const outward=.32+.238*t-dy*.46+.37*Math.abs(rise);
        const tangent=-rise*.5+s*.185;
        const nx=outward*dx-tangent*dz,ny=.848*side+.18,nz=outward*dz+tangent*dx;
        const inv=1/Math.hypot(nx,ny,nz);
        N.push(nx*inv,ny*inv,nz*inv);UV.push(t,s===-1?0:1);
        C.push(light*(.395+.605*t),snow*(.722+.29*t),age);
      }
      if(j<segments){
        const b=base+j*2;
        I.push(b,b+1,b+2,b+1,b+3,b+2);
      }
    }
  }
  const bottom=pine?2.54 : fir ? .622 : 1.117;
  const gap=pine ? .428 : fir ? .306 : .351;
  for(let i=0;i<(pine?25:fir?5:11);i++){
    const y=.26+r()*(bottom+H*.223),a=r()*tau,start=centre(y);
    const len=(.236+.586*r())*(pine?1.045 : .742);
    limbs.push([start,start.clone().add(new T.Vector3(Math.cos(a)*len,len*(r()*.524-.23),Math.sin(a)*len)),.017+r()*.033]);
  }
  let phase=r()*tau;
  for(let y=bottom;y<H-.187;y+=gap*(.76+.58*r())){
    const u=(y-bottom)/(H-bottom),n=u>.876?4:pine?7:fir?7:6;
    phase+=1.356+.942*r();
    const shape=pine
      ? Math.pow(1-u,.467)*(.47+.62*Math.sin(pi*(.015+u*.86)))
      : Math.pow(1-u,fir ? .935 : .771)*(1-.137*Math.cos(8*u));
    const span=(R*shape+.17)*(.834+.378*r());
    const snowLoad=(.69+.379*r())*(fir?1.18 : pine ? .758 : 1);
    for(let i=0;i<n;i++){
      const a=phase+tau*(i+r()*.71)/n;
      if(r()<(pine ? .19 : fir ? .075 : .144)*(1-.65*u))continue;
      const origin=centre(y+(r()-.5)*gap*.81);
      const len=span*(.786+.289*r()+.082*Math.sin(2.18*a+.39*y));
      const sag=(pine ? .176 : .298)*(1-u*.83)*(.769+.522*r());
      const pitch=(pine ? .08 : -.143)+u*.304+(r()-.5)*.234;
      const curl=(.039+.104*r())*(1-.4*u);
      const width=len*(pine ? .841 : fir ? .764 : .681)+.157;
      const tint=(.74+.403*r())*(.774+.242*u),load=snowLoad*(.65+.657*r()),age=.326+r()*.629;
      spray(origin,a,len,width,pitch,sag,curl,(r()-.5)*.85,tint,load,age);
      const sign=r()<.5?1:-1;
      spray(origin,a,len*.926,width*.614,pitch-.085,sag,curl,sign*(1.093+r()*.469),tint*.87,load*.37,age);
      if(r()<.319&&u<.766){
        const link=.55*len;
        limbs.push([origin,origin.clone().add(new T.Vector3(link*Math.cos(a),link*(pitch-1.5*sag),link*Math.sin(a))),.026+len*.012]);
      }
      if(u<.8&&r()<(pine ? .79 : .583)){
        // A fork breaks the continuous profile. Lower branchlets hang
        // from the shaded side, with less snow than their parent.
        const t=.361+.22*r(),q=t*len;
        const fork=origin.clone().add(new T.Vector3(q*Math.cos(a),q*(pitch-sag*(2-t)+curl*t**3),q*Math.sin(a)));
        spray(fork,a+sign*(.32+r()*.7),len*(.417+r()*.309),width*.72,pitch-.162*r(),sag*.86,curl*.84,sign*(.41+r()*.468),tint*.919,load*.749,age);
      }
    }
  }
  for(let i=0;i<5;i++){
    const a=tau*i/5;
    spray(centre(H-.556),a,.274,.317,1.92,.03,.208,.12,1.06,1.145,.9);
  }
  const g=new T.BufferGeometry();
  for(const [name,array,n] of [['position',P,3],['normal',N,3],['color',C,3],['uv',UV,2]])
    g.setAttribute(name,new T.Float32BufferAttribute(array,n));
  g.setIndex(I);g.computeBoundingSphere();
  return {trunk:bark(seed,H,waist,centre,limbs),crown:g};
}
