// A cab hit leaves a small bull's-eye and radial fractures on the actual
// moving glass. Called only when damage is committed, never by visibility,
// aim or projectile prediction queries.
import { THREE as T, G, V3, clamp, mulberry32 } from './core.js';
import { play } from './audio.js';

const ray=new T.Raycaster(),back=V3(),panes=[];
const marks=new T.MeshBasicMaterial({
  vertexColors:true,side:T.DoubleSide,transparent:true,forceSinglePass:true,
  opacity:.84,depthWrite:false,toneMapped:false
});
marks.name='vehicle glass'; // the same burnout rule as the base pane
function fissures(hit,seed) {
  const mesh=hit.object,n=hit.face.normal.clone();
  const axis=V3(0,1,0).cross(n).normalize(),up=n.clone().cross(axis);
  const centre=mesh.worldToLocal(hit.point.clone()), vert=V3();
  // Both triangles of a rectangular pane span its full local width/height.
  // Derive the edge stops from the pane instead of the collision proxy.
  let l=0,r=0,b=0,t=0;
  for(const i of [hit.face.a,hit.face.b,hit.face.c]) {
    vert.fromBufferAttribute(mesh.geometry.attributes.position,i).sub(centre);
    const x=vert.dot(axis),y=vert.dot(up);
    l=Math.min(l,x);r=Math.max(r,x);b=Math.min(b,y);t=Math.max(t,y);
  }
  const pos=[],col=[],rnd=mulberry32(seed);
  function point(x,y,c) {
    vert.copy(centre).addScaledVector(axis,clamp(x,l,r)).addScaledVector(up,clamp(y,b,t));
    pos.push(vert.x,vert.y,vert.z);col.push(.83*c,.956*c,c);
  }
  function strip(x,y,i,j,w,c) {
    const a=Math.atan2(j-y,i-x),dx=w*Math.sin(a),dy=-w*Math.cos(a);
    point(x+dx,y+dy,c);point(x-dx,y-dy,c);point(i+dx,j+dy,c);
    point(i+dx,j+dy,c);point(i-dx,j-dy,c);point(x-dx,y-dy,c);
  }
  const nodes=[];
  for(let i=0;i<13;i++) {
    const a=(i+rnd()*.46)*Math.PI*2/13;
    const vx=Math.cos(a),vy=Math.sin(a),len=.043+rnd()*.124;
    let x=vx*.008,y=vy*.008;
    nodes.push([x,y]);
    for(let j=1;j<=4;j++) {
      const d=j===1?.021:len*(j-1)/3+.012,k=(rnd()-.5)*d*.27;
      const tx=d*vx+vy*k,ty=d*vy-vx*k;
      strip(x,y,tx,ty,.0031/j,.48+rnd()*.52);
      if(j===2&&rnd()>.31)strip(x,y,tx*.77+vy*.026,ty*.77-vx*.026,.00075,.64);
      x=tx;y=ty;
    }
  }
  for(let i=0;i<nodes.length;i++){
    const [x,y]=nodes[i],[a,d]=nodes[(i+1)%nodes.length];
    point(0,0,.023);point(x,y,.026);point(a,d,.025);
    strip(x,y,a,d,.002,.98);
    if(rnd()>.27)strip(x*2,y*2,a*2.33,d*2.33,.0009,.31+rnd()*.55);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(col,3));
  const crack=new T.Mesh(geo,marks);
  crack.name='cab impact';crack.renderOrder=2;crack.raycast=()=>{};
  mesh.add(crack);
  return crack;
}

export function chipWindow(v,point,dir,inside) {
  if(!point||!dir||!v.rig||v.dead||v.removed)return;
  const scars=v.rig.fractures??=[];
  if(scars.length>=5)return;
  panes.length=0;
  v.group.traverse(o=>{if(o.isMesh&&o.material.name==='vehicle glass'&&o.material!==marks)panes.push(o);});
  back.copy(dir).normalize();
  if(inside) {
    ray.set(point,back.negate());ray.far=3.2;
  }else{
    ray.set(point.clone().addScaledVector(back,-.38),back);ray.far=1.28;
  }
  const hit=ray.intersectObjects(panes,false)[0];
  panes.length=0;
  if(!hit)return;
  scars.push(fissures(hit,767+scars.length*31));
  const n=hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
  if(n.dot(dir)>0)n.negate();
  if(inside)G.fx.impact(hit.point,n,'glass');
  play('glass',{pos:hit.point,ref:5,vol:.37,rate:1.36});
}

export function watchCab(v,r) {
  const h=r.h,prior=h.onHurt;
  h.onHurt=(dmg,dir,part,opts)=>{
    prior?.(dmg,dir,part,opts);
    if(h.sit)chipWindow(v,opts?.point,dir,true);
  };
  r.ride.clearCab=()=>{h.onHurt=prior;};
}
