// Real snow-filled sacks. Collision uses the same cardinal orientation as
// the model, so a clear shot over the top is also a clear physics ray.
import {G,THREE,V3,clamp} from './core.js';
import {addBox,groundY} from './physics.js';
import {insideBody} from './mobile-collision.js';
import {Panels} from './motor-kit.js';
import {M} from './mats.js';
import {indoor} from './indoor.js';
import {S,ground5} from './station.js';
import {excavate} from './relief-earth.js';

const half=1.17,depth=.34,height=1.12;
const rect=(p,x,z,hx,hz)=>Math.abs(p.x-x)<hx&&Math.abs(p.z-z)<hz;
export function invalidateYard(s){
  s.yard=null;
  for(const m of s.squad||[]){
    // Once kneeling at the site the worker no longer needs a route.
    // Parking a vehicle nearby should not cancel a half-built barricade.
    if(!m.goal||m.work?.cover)continue;
    m.goal=null;m.route=null;m.nextChoice=0;
  }
}
function footprint(s,p,d){
  if(!s||!p||!d||!Number.isFinite(p.x+p.z+(p.y??0)+d.x+d.z))return null;
  const {x,z}=p,across=Math.abs(d.x)>Math.abs(d.z);
  const hx=across?depth:half,hz=across?half:depth;
  const roof=(p.y??0)>3;
  if(roof){
    if(Math.abs(p.y-4.3)>.36||Math.abs(x)+hx>7.7||Math.abs(z)+hz>4.7||
       rect(p,1.5,-3.1,2.1+hx,1.5+hz)||rect(p,-3.5,-.5,hx+1.55,hz+1.55))return null;
  }else{
    // Keep the south doorway, stairs, west passage, supply road, parking
    // bays and rope landing clear even while those vehicles are absent.
    if(Math.hypot(x,z)>45||rect(p,0,0,10.75+hx,6.05+hz)||
       z+hz>4.6&&Math.abs(x)<3.1+hx||rect(p,0,-11.05,5.22+hx,1.88+hz)||
       z-hz< -12.6&&Math.abs(x)<4.25+hx)return null;
  }
  const y=roof?4.3:groundY(x,z),lo=y+.08,hi=y+1.8;
  if(!roof&&Math.abs((p.y??y)-y)>.42)return null;
  for(const u of [-hx,0,hx])for(const v of [-hz,0,hz]){
    if(!roof&&Math.abs(groundY(x+u,z+v)-y)>.22)return null;
    if(insideBody(x+u,z+v,.34,lo,hi))return null;
  }
  for(const b of G.boxes){
    if(!b.enabled||b.inv||b.max.y<=lo||b.min.y>=hi)continue;
    if(x+hx+.28>b.min.x&&x-hx-.28<b.max.x&&z+hz+.28>b.min.z&&z-hz-.28<b.max.z)return null;
  }
  for(const list of [s.sentries,s.covers])for(const o of list||[]){
    if(!o.dead&&Math.abs(o.pos.y-y)<2&&rect(o.pos,x,z,hx+1.36,hz+1.36))return null;
  }
  const near=o=>o?.alive&&!o.hidden&&!o.removed&&Math.abs(o.pos.y-y)<1.8&&rect(o.pos,x,z,hx+.42,hz+.42);
  if(near(G.player)||G.humans.some(near))return null;
  return {x,y,z,hx,hz,across};
}
export const canBuildCover=(s,p,d)=>!!footprint(s,p,d);

// The station's outdoor canvas collects snow on upward-facing surfaces.
// Use it on the top row only. The courses below it are compressed and dry.
let bag,seam,canvas,design,standing=0;
function dryCloth(){
  if(!canvas&&M.burlap){
    canvas=M.burlap.clone();
    canvas.userData.indoor=canvas.userData.snowCov=false;
    indoor(canvas);
  }
  return canvas;
}
function canvasBag(){
  if(bag)return bag;
  const around=20,rows=10;
  bag=new THREE.SphereGeometry(1,around,rows);
  const p=bag.attributes.position;
  const soft=x=>Math.sign(x)*Math.abs(x)**.66;
  for(let i=0;i<p.count;i++){
    const x=soft(p.getX(i)),y=soft(p.getY(i)),z=soft(p.getZ(i));
    const crease=Math.sin(x*14+.93*y-2.2*z)*.041;
    const fold=1-.238*x**8+crease;
    p.setXYZ(i,x+.027*z*y,y*fold+.039*Math.sin(6*x)+.074*x**8,
      z*(fold+.041*Math.cos(12*x)+.045*Math.abs(y)));
  }
  bag.computeVertexNormals();
  const path=[];
  for(let i=0;i<around;i++){
    const q=V3().fromBufferAttribute(p,(around+1)*rows/2+i);
    q.y+=.047*Math.sin(i*2.12);
    path.push(q);
  }
  seam=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path,true),30,.022,4,true);
  return bag;
}
let lifted;
export function liftedSack(){
  if(!lifted){
    const b=new Panels();
    lifted=new THREE.Group();lifted.name='Sack in hands';
    b.add(canvasBag(),0,0,0,.283,.118,.178,0xe3dac2,.04,.03,-.03,'cloth');
    b.link([.24,.039,.103],[.261,-.023,.077],.012,0x615942,6,'cloth');
    b.build(lifted);
    if(dryCloth())lifted.children[0].material=canvas;
  }
  return lifted.clone();
}
function sandbags(){
  standing++;
  if(design)return design.clone();
  const group=new THREE.Group();group.name='Watch sandbags';
  const earth=[0xd5c9ac,0xf6ebd3,0xe7dfca,0xe8d7ab,0xe1e1d2];
  for(let row=0;row<4;row++){
    const b=new Panels(),pieces=[[.76,.79,.77],[.43,.74,.73,.42],[.81,.73,.78],[.45,.78,.67,.42]][row];
    let edge=-1.16;
    for(let i=0;i<pieces.length;i++){
      const span=pieces[i],x=edge+span*.5,z=.018*Math.sin(5*i+row);
      const dy=.012*Math.cos(3*i+row),a=.065*Math.sin(i*4-row),y=.117+.27*row+dy;
      const dims=[x,y,z,span*.557,.187,.323],angles=[a*.55,a,dy*2];
      b.add(canvasBag(),...dims,earth[(i*3+row)%5],...angles,'cloth');
      b.add(seam,...dims,0xa18d69,...angles,'cloth');
      // Short lengths of loose twine, tied over the folded seam.
      for(const side of [-1,1]){
        const X=x+span*(i%2?-.23:.26),Z=z+side*.311-a*(X-x);
        for(const turn of [-1,1]){
          b.link([X+.023*turn,y+.023,Z-side*.019],[X,y-.005,Z+side*.009],.01,0x978662,5,'cloth');
          b.link([X,y-.005,Z+side*.009],[X+.027*turn,y-.053+dy*turn,Z+side*.014],.007,0xe5d0a2,5,'cloth');
        }
      }
      edge+=span;
    }
    const first=group.children.length;
    b.build(group,'sack '+row);
    for(const mesh of group.children.slice(first)){
      mesh.userData.row=row;
      if(M.burlap)mesh.material=row===3?M.burlap:dryCloth();
    }
  }
  design=group;
  return design.clone();
}

export function buildCover(s,p,d,options={}){
  const rect=footprint(s,p,d);
  if(!rect)return null;
  const {x,y,z,hx,hz,across}=rect;
  const pit=options.dig&&G.groundFn===ground5?excavate(s,S.ground,rect,d):null;
  const top=pit?1.02:height;
  const group=sandbags();
  group.position.set(x,y,z);group.rotation.y=across?Math.PI/2:0;
  group.scale.y=top/height;
  G.scene.add(group);
  const box=addBox(x-hx,y-.03,z-hz,x+hx,y+top,z+hz,'soft','barricade');
  const maxHp=options.hp??380;
  const cover={box,group,pit,pos:group.position,owner:options.owner??'player',hp:maxHp,maxHp,dead:false,
    progress(value){
      if(this.dead)return;
      this.amount=clamp(value,0,1);
      const layers=this.amount*4;
      group.children.forEach(mesh=>{
        const t=clamp((layers-mesh.userData.row-.58)/.42,0,1);
        mesh.visible=t>0;
        mesh.position.y=(1-t)*.096;
        mesh.scale.setScalar(.92+.08*t);
      });
      box.max.y=y+top*Math.ceil(layers-.58)/4;
      if(this.amount===1)invalidateYard(s);
    },
    hurt(damage){
      if(this.dead||!(damage>0))return false;
      this.hp=Math.max(0,this.hp-damage);
      if(this.hp>0)return false;
      G.fx.smoke?.(this.pos,{color:0xe2ebef,life:.7,size:1.19,grow:2.2,vy:1.6,alpha:.6});
      this.dispose();return true;
    },
    dispose(){
      if(this.dead)return;
      this.dead=true;box.enabled=false;
      for(const [list,object] of [[s.covers,this],[G.boxes,box]]){
        const i=list.indexOf(object);if(i!==-1)list.splice(i,1);
      }
      group.removeFromParent();
      standing--;
      if(!standing){
        design.traverse(o=>o.geometry?.dispose());
        design=null;
      }
      invalidateYard(s);
    }};
  (s.covers??=[]).push(cover);
  cover.progress(options.progress??1);
  return cover;
}
export function clearCovers(s){
  for(const c of [...(s.covers||[])])c.dispose();
  s.earth?.dispose();s.earth=null;
}
