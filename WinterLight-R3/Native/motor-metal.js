// Indexed display-only metalwork, local to a suspended chassis, door or rail car.
// It never enters the obstacle or damage tables. No extra scene-wide pass.
import { THREE as T, G, mulberry32 } from '../Origin/src/core.js';
import { chips,stockMaterial } from './motor-sheet.js';

export const sides=[-1,1],TAU=2*Math.PI;
const pool=new Map(),ids=mulberry32(0x8ba93673);
const v=a=>new T.Vector3(...a);
const probe=new T.Vector3(),eye=new T.Vector3(),localEye=new T.Vector3(),inverse=new T.Matrix4();
const nativeVisit=T.Object3D.prototype.traverseVisible;
const look=()=>(__WINTER_QA__&&window.fieldLens)||G.camera;
// Three allocates four random values for each new UUID. Only synchronous
// decoration code runs here, so a cache hit or miss cannot alter the mission
// sequence. The simulation's separate seeded generator is never touched.
export function isolated(fn){
  const saved=Math.random;
  try{Math.random=ids;return fn();}
  finally{Math.random=saved;}
}
function distance(o,center){
  const c=look();
  if(!c)return 0;
  probe.copy(center).applyMatrix4(o.matrixWorld);
  eye.setFromMatrixPosition(c.matrixWorld);
  return eye.distanceToSquared(probe)/Math.max(.01,c.zoom*c.zoom);
}
function detailVisible(visit){
  if(!this.visible)return;
  const sphere=this.boundingSphere||this.geometry.boundingSphere;
  if(distance(this,sphere.center)>=this._workshopRange2)return;
  const c=look();
  if(c&&this._workshopRail){
    // No shadows on the trim. Reject rail pieces behind the current eye
    // before the bridge marshals them. The closed deck also hides both outer
    // channels from a passenger in the aisle. Use the tipping car's frame.
    if(probe.applyMatrix4(c.matrixWorldInverse).z>sphere.radius+.24)return;
    if(this._workshopRail==='side'){
      localEye.copy(eye).applyMatrix4(inverse.copy(this.matrixWorld).invert());
      if(Math.abs(localEye.x)<1.3)return;
    }
  }
  nativeVisit.call(this,visit);
}
const axis=new T.Vector3();
function levelVisible(visit){
  if(!this.visible)return;
  // The offscreen renderer walks traverseVisible directly; it does not run
  // WebGLRenderer's LOD.update. Test the authored switch point and hysteresis
  // without changing any game object's visibility or collision state.
  visit(this);
  const levels=this.levels,far=levels[1];
  const limit=far.distance*(this._workshopFar?1-far.hysteresis:1);
  this._workshopFar=distance(this,axis)>limit*limit;
  levels[this._workshopFar?1:0].object.traverseVisible(visit);
}
export function activateLevels(root){
  root.traverse(o=>{if(o.isLOD&&o.levels.length===2)o.traverseVisible=levelVisible;});
}

export function fitting(parent,key,range,draw,rolling=null){
  let geom=pool.get(key);
  if(!geom){
    let seed=5339;
    for(const ch of key)seed=Math.imul(seed,33)+ch.charCodeAt(0)|0;
    const b=new Stock(seed);draw(b);
    geom=b.finish();pool.set(key,geom);
  }
  const m=stockMaterial();
  const o=rolling?new T.InstancedMesh(geom,m,rolling.count):new T.Mesh(geom,m);
  if(rolling){
    o.instanceMatrix=rolling.instanceMatrix;
    o.boundingSphere=rolling.boundingSphere;
    rolling.addEventListener('dispose',()=>o.dispose());
  }
  o.name='Motorpool • '+key;
  o._workshopRange2=range*range;
  o.traverseVisible=detailVisible;
  o.raycast=()=>{};
  o.castShadow=false;o.receiveShadow=true;
  o.matrixAutoUpdate=false;
  parent.add(o);return o;
}

class Stock {
  constructor(seed){
    this.r=mulberry32(seed);
    this.p=[];this.n=[];this.c=[];this.uv=[];this.idx=[];
    this.tint=new T.Color();
  }
  finish(){
    const g=new T.BufferGeometry();
    for(const [key,data,n] of [['position',this.p,3],['normal',this.n,3],['color',this.c,3],['uv',this.uv,2]]){
      g.setAttribute(key,new T.Float32BufferAttribute(data,n));
    }
    g.setIndex(this.idx);g.computeBoundingSphere();return g;
  }
  swatch(name){
    if(name==='rolled'){
      const l=517+108*this.r(),r=897+121*this.r(),flip=this.r()>.5;
      return [flip?r:l,5+17*this.r(),flip?l:r,348+28*this.r()];
    }
    if(name)return chips[name];
    const x=9+this.r()*335,y=9+this.r()*208;
    return [x,y,x+152,y+152];
  }
  vertex(p,n,light,x,y){
    this.p.push(p[0],p[1],p[2]);this.n.push(n.x,n.y,n.z);
    this.c.push(this.tint.r*light,this.tint.g*light,this.tint.b*light);
    this.uv.push(x/1024,1-y/1024);
  }
  quad(a,b,c,d,col,tex,base=.81,edge=1){
    const n=v(b).sub(v(a)).cross(v(d).sub(v(a))).normalize();
    if(n.lengthSq()<.5)return;
    const [l,t,r,u]=this.swatch(tex),k=this.p.length/3;
    this.tint.setHex(col);
    this.vertex(a,n,base,l,u);this.vertex(b,n,base,r,u);
    this.vertex(c,n,edge,r,t);this.vertex(d,n,edge,l,t);
    this.idx.push(k,k+1,k+2,k,k+2,k+3);
  }
  side(s,x,y,z,w,h,col,tex){
    const r=w*s*.5,v=h*.5;
    this.quad([x,y-v,z+r],[x,y-v,z-r],[x,y+v,z-r],[x,y+v,z+r],col,tex);
  }
  end(s,x,y,z,w,h,col,tex){
    const r=w*s*.5,v=h*.5;
    this.quad([x-r,y-v,z],[x+r,y-v,z],[x+r,y+v,z],[x-r,y+v,z],col,tex);
  }
  top(x,y,z,w,d,col,tex,slope=0){
    const l=x-w*.5,r=x+w*.5,t=z-d*.5,u=z+d*.5,h=d*.5*slope;
    this.quad([l,y+h,u],[r,y+h,u],[r,y-h,t],[l,y-h,t],col,tex);
  }
  box(x,y,z,w,h,d,col,rx=0,ry=0,rz=0,tex){
    const a=w*.5,b=h*.5,c=d*.5;
    const rot=rx||ry||rz?new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)):null;
    const pt=(i,j,k)=>{
      if(!rot)return [x+i,y+j,z+k];
      const p=new T.Vector3(i,j,k).applyQuaternion(rot);
      return [x+p.x,y+p.y,z+p.z];
    };
    const l=pt(-a,-b,-c),r=pt(a,-b,-c),f=pt(a,-b,c),q=pt(-a,-b,c);
    const L=pt(-a,b,-c),R=pt(a,b,-c),F=pt(a,b,c),Q=pt(-a,b,c);
    this.quad(l,q,Q,L,col,tex);this.quad(f,r,R,F,col,tex);
    this.quad(r,l,L,R,col,tex);this.quad(q,f,F,Q,col,tex);
    this.quad(l,r,f,q,col,null,.49,.59);this.quad(Q,F,R,L,col,null,.95,1.08);
  }
  // A single continuous tube through each run. Reproject the previous
  // cross section onto the bisector so there are no cracks at elbows.
  tube(points,r,col,n=6,cap=false){
    const path=points.map(v),last=path.length-1;
    if(last<1)return;
    const loop=last>2&&path[0].distanceToSquared(path[last])<1e-15;
    let u;
    const base=this.p.length/3,[x0,y0,x1,y1]=this.swatch();
    this.tint.setHex(col);
    for(let i=0;i<=last;i++){
      const p=path[i],next=i===last?(loop?1:last):i+1,prev=i===0?(loop?last-1:0):i-1;
      const dir=path[next].clone().sub(path[prev]).normalize();
      if(!u)u=Math.abs(dir.y)<.86?new T.Vector3(0,1,0):new T.Vector3(1,0,0);
      u.addScaledVector(dir,-u.dot(dir));
      if(u.lengthSq()<.001)u.crossVectors(dir,Math.abs(dir.y)<.86?new T.Vector3(0,1,0):new T.Vector3(1,0,0));
      u.normalize();const side=dir.clone().cross(u);
      for(let j=0;j<n;j++){
        const t=j*TAU/n,normal=u.clone().multiplyScalar(Math.cos(t)).addScaledVector(side,Math.sin(t));
        const a=p.clone().addScaledVector(normal,Array.isArray(r)?r[i]:r);
        this.vertex(a.toArray(),normal,.87+.15*normal.y,x0+(x1-x0)*j/n,y0+(y1-y0)*i/last);
        if(i){
          const k=base+i*n+j,h=base+i*n+(j+1)%n;
          this.idx.push(k-n,h-n,h,k-n,h,k);
        }
      }
      if(cap&&!loop&&(i===0||i===last)){
        const k=base+i*n;
        for(let j=1;j<n-1;j++)if(i===0)this.idx.push(k,k+j+1,k+j);else this.idx.push(k,k+j,k+j+1);
      }
    }
  }
  link(a,b,r,col,n=6){this.tube([a,b],r,col,n,true);}
  sag(a,b,drop,r,col,steps=7){
    const p=[];
    for(let i=0;i<=steps;i++){
      const t=i/steps;
      p.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-4*drop*t*(1-t),a[2]+(b[2]-a[2])*t]);
    }
    this.tube(p,r,col,5);
  }
  ring(ax,x,y,z,r,w,col,steps=16,n=5){
    const p=[];
    for(let i=0;i<=steps;i++){
      const a=Math.cos(i*TAU/steps)*r,b=Math.sin(i*TAU/steps)*r;
      p.push(ax==='x'?[x,y+a,z+b]:ax==='z'?[x+a,y+b,z]:[x+a,y,z+b]);
    }
    this.tube(p,w,col,n);
  }
  // End-facing hex heads use a flat cap instead of six tiny cylinders.
  stud(ax,s,x,y,z,r,col){
    const p=[],n=new T.Vector3(ax==='x'?s:0,ax==='y'?s:0,ax==='z'?s:0);
    const k=this.p.length/3;
    this.tint.setHex(col);
    for(let j=0;j<6;j++){
      const t=j*TAU/6,a=Math.cos(t),b=Math.sin(t)*s;
      p.push(ax==='x'?[x,y+r*a,z+r*b]:ax==='z'?[x+r*a,y+r*b,z]:[x+r*b,y,z+r*a]);
      this.vertex(p[j],n,.85+.35*(ax==='x'?a:b),225+62*a,231+62*b);
    }
    for(let j=1;j<5;j++)this.idx.push(k,k+j,k+j+1);
  }
  // Irregular, piecewise tapered snow banks. Keep the outer crust broken
  // and the high point off centre rather than laying a box over the paint.
  drift(ax,x,y,z,length,depth,height,steps=12,slope=0){
    let prev;
    for(let i=0;i<=steps;i++){
      const t=i/steps,w=.04+.96*Math.pow(Math.sin(Math.PI*t),.39);
      const a=(t-.5)*length,b=depth*w*(.69+.37*this.r()),h=height*w*(.68+.53*this.r());
      const point=(u,v)=>ax==='z'?[x+u,y+v+a*slope,z+a]:[x+a,y+v+u*slope,z-u];
      const row=[point(-b*.57,-height*.15),point(-b*.33,h*.69),point(b*.12,h),point(b*.54,-height*.12)];
      if(prev)for(let j=0;j<3;j++)this.quad(prev[j],row[j],row[j+1],prev[j+1],j===0?0xc2d2df:0xeff5f7,'snow',.88,1);
      prev=row;
    }
  }
}
