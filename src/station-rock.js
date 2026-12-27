// The base ring extends below the snow. Every other face either slopes up
// to the crown or is vertical. The same planes define the mesh, footing,
// projectile impacts and the clearance around passing vehicles.
import { ConvexGeometry } from 'three/examples/jsm/geometries/ConvexGeometry.js';
import { V3, mulberry32 } from './core.js';
import { triUV } from './geom.js';

function rockSurface(g) {
  const {position,normal}=g.attributes, planes=[];
  for(let i=0;i<position.count;i+=3){
    const n=V3().fromBufferAttribute(normal,i);
    const d=n.dot(V3().fromBufferAttribute(position,i));
    if(!planes.some(p=>p.n.dot(n)>.9999999&&Math.abs(p.d-d)<1e-4))
      planes.push({n,d,side:Math.hypot(n.x,n.z)});
  }

  // Vertical line clipped against the upper facets. A missing footprint
  // gives no support, even inside a corner of the broad-phase rectangle.
  function height(x,z,r=0){
    let top=Infinity;
    for(const {n,d,side} of planes){
      if(n.y< -1e-6)continue;
      const h=d-x*n.x-z*n.z+r*side;
      if(n.y>1e-6)top=Math.min(top,h/n.y);
      else if(h<0)return -Infinity;
    }
    return top;
  }
  function ray(o,dir,max,out){
    let enter=0,exit=max,face=null;
    for(const {n,d} of planes){
      const v=n.dot(dir),gap=d-n.dot(o);
      if(Math.abs(v)<1e-9){if(gap<0)return -1;continue;}
      const t=gap/v;
      if(v<0){if(t>=enter){enter=t;face=n;}}
      else exit=Math.min(exit,t);
      if(enter>exit)return -1;
    }
    if(!face)return -1;
    out?.copy(face);
    return enter;
  }
  // Clip one axis of a walking cylinder at its step height. Let an actor
  // already on a slope descend it, including the first frame of a jump.
  function slide(x,z,dx,dz,r,low){
    const end=height(x+dx,z+dz,r);
    if(end<=low||end<=height(x,z,r))return 1;
    let enter=0;
    for(const {n,d,side} of planes){
      const v=n.x*dx+n.z*dz;
      if(v< -1e-9)enter=Math.max(enter,(d+r*side-x*n.x-z*n.z-low*n.y)/v);
    }
    return Math.max(0,enter-.001);
  }
  // Clip the moving part's centre against the planes expanded by the
  // part's projected half extents. The broad phase has tested world axes.
  function swept(p,m){
    let enter=-Infinity,exit=Infinity;
    for(const {n,d} of planes){
      let gap=d-n.dot(p.center);
      for(let j=0;j<3;j++)gap+=Math.abs(n.dot(p.axes[j]))*p.h[j];
      const v=n.dot(m);
      if(Math.abs(v)<1e-9){if(gap<=0)return false;continue;}
      const t=1+gap/v;
      if(v<0)enter=Math.max(enter,t);
      else exit=Math.min(exit,t);
      if(enter>=exit||enter>1||exit<=0)return false;
    }
    return enter>=0||exit>1;
  }
  return {height,ray,slide,swept};
}

export function stationRock(b,cols,x,y,z,s){
  const rng=mulberry32(1769+x*173+z),pts=[],angle=rng()*6.28;
  for(let i=0;i<16;i++){
    const a=angle+(i+rng()*.35)*Math.PI/8;
    const u=Math.cos(a)*s*(.84+rng()*.11),v=Math.sin(a)*s*(.73+rng()*.12);
    const edge=.832+rng()*.142;
    pts.push(V3(x+u,y-1.55,z+v), V3(x+u,y-s*rng()*.08,z+v));
    pts.push(V3(x+u*edge,y+s*(.17+rng()*.19),z+v*edge));
    const k=.41+rng()*.28;
    pts.push(V3(x+u*k,y+s*(.31+rng()*.25),z+v*k));
  }
  pts.push(V3(x+s*(rng()-.5)*.35,y+s*(.58+rng()*.11),z+s*(rng()-.5)*.35));
  const g=new ConvexGeometry(pts);
  g.computeBoundingBox();
  const {min,max}=g.boundingBox;
  cols.push([...min.toArray(),...max.toArray(),'rock','',rockSurface(g)]);
  // Project the stone grain per face, then soften its normal across
  // the shoulder. Keep broken edges visible under the windblown snow.
  triUV(g,.67);
  const {position,normal}=g.attributes,vertices=new Map(),n=V3();
  for(let i=0;i<position.count;i++){
    const key=V3().fromBufferAttribute(position,i).toArray().join(',');
    if(!vertices.has(key))vertices.set(key,{sum:V3(),indices:[]});
    const v=vertices.get(key);
    v.sum.add(n.fromBufferAttribute(normal,i));v.indices.push(i);
  }
  for(const {sum,indices} of vertices.values()){
    sum.normalize();
    for(const i of indices){
      n.fromBufferAttribute(normal,i).lerp(sum,.71).normalize();
      normal.setXYZ(i,n.x,n.y,n.z);
    }
  }
  b.add(g,'rock',0xd2d5d6,null,0);
}
