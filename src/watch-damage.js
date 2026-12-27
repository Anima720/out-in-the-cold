// Physical surface damage belongs to a single defense. The station mesh
// survives a restart. Its craters, splinters and missing cover do not.
import { G, THREE as T, V3, clamp, mulberry32 } from './core.js';
import { S, ground5 } from './station.js';
import { snowBlocks, snowCellCount, stampSnow } from './relief-earth.js';
import { invalidateYard } from './relief-cover.js';
import { rayBoxes } from './physics.js';
import { M } from './mats.js';

const smooth=(a,b,x)=>{const k=clamp((x-a)/(b-a),0,1);return k*k*(3-2*k);};
const MAX_MARKS=18,MAX_CELLS=96,MAX_PIECES=56;

function shellHole(x,y,z,size,random){
  const radius=clamp(1.13*size,.48,2.89),depth=.31*radius;
  const reach=1.58*radius,angle=random()*6.28,sn=Math.sin(angle),cs=Math.cos(angle);
  // Feather the earth back to grade under the foundations, parapets and
  // intact field equipment. Never suspend a building above a new cavity.
  const blocks=G.boxes.filter(b=>b.enabled&&!b.inv&&
    b.min.y<=y+.31&&b.max.y>=y-.12&&b.min.x<x+reach&&b.max.x>x-reach&&
    b.min.z<z+reach&&b.max.z>z-reach);
  function exposure(u,v){
    let k=1;
    for(const b of blocks){
      const d=Math.max(b.min.x-u,u-b.max.x,b.min.z-v,v-b.max.z);
      if(d<.43)k=Math.min(k,smooth(.015,.43,d));
    }
    return k;
  }
  if(!exposure(x,z))return null;
  return {x,y,z,rx:reach,rz:reach,ry:1.7+reach*.83,radius,
    imprint(out,u,v){
      const a=(u-x)/radius,b=(v-z)/radius;
      if(a*a+b*b>2.49)return;
      const w=exposure(u,v);
      if(w<=0)return;
      const dx=a*cs-b*sn,dz=(b*cs+a*sn)*1.09;
      const r=Math.sqrt(dx*dx+dz*dz),az=Math.atan2(dx,dz);
      // Wind and frozen plates break the lip into nonconcentric lobes.
      const rip=.5*Math.sin(az*5+.64)+.29*Math.sin(az*11)+.21*Math.sin(az*17-1.3);
      const rough=.42*Math.sin(22*u+7*v)+.31*Math.sin(18*v-11*u)+.27*Math.sin(7*u-9*v);
      const t=r*(1+.071*rip+.034*rough);
      const cut=(1-smooth(.052,.913,t))*(1+.091*rough);
      const berm=smooth(.69,.897,t)*(1-smooth(.906,1.264,t));
      const spray=smooth(.42,.86,t)*(1-smooth(.93,1.39,t))*(.7+.29*rip);
      out.pit=Math.max(out.pit,w*depth*cut);
      out.lip=Math.max(out.lip,w*depth*(berm*(.24+.071*rip+.093*rough)+spray*.037));
      out.char=Math.max(out.char,w*(1-smooth(.39,.986,t+.053*rough)));
      out.ice=Math.max(out.ice,w*berm*(.82+.18*rough));
      out.shards=Math.max(out.shards,w*spray);
    }
  };
}

// A plank's changing vertical extent determines its first bounce. The
// mesh is shared, while position, angular velocity and life are individual.
function splinters(random){
  const g=new T.BoxGeometry(1,1,1);
  const vertices=g.attributes.position;
  for(let i=0;i<vertices.count;i++){
    const x=vertices.getX(i),y=vertices.getY(i),z=vertices.getZ(i);
    vertices.setX(i,x+y*.163-z*.111);
  }
  g.computeVertexNormals();
  const wood=new T.MeshStandardMaterial({color:0xd9be99,roughness:.92,map:M.wood?.map});
  const mesh=new T.InstancedMesh(g,wood,MAX_PIECES);
  mesh.name='Watch splinters';mesh.count=0;mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const bits=[],m=new T.Matrix4(),q=new T.Quaternion(),delta=V3(),scale=V3(),axis=V3();
  function spawn(stack,p,size){
    if(!mesh.parent)G.scene.add(mesh);
    for(let i=0;i<MAX_PIECES/2;i++){
      const big=i<16,r=big?.53:.36,a=i%4*Math.PI*.5,off=(random()-.5)*r*1.66;
      const at=V3(stack.x+r*Math.cos(a)-off*Math.sin(a),.12+random()*(big?1.01:.71)+(big?0:1.14),
        stack.z+r*Math.sin(a)+off*Math.cos(a));
      const dir=at.clone().sub(p);
      dir.y=.37+random()*1.35;
      const vel=dir.normalize().multiplyScalar((2.51+random()*4.4)*Math.sqrt(size));
      vel.y+=1.4+random()*3.11;
      const rot=new T.Quaternion().setFromAxisAngle(V3(0,1,0),-a+Math.PI/2);
      const spin=V3(random()-.5,random()-.5,random()-.5).normalize();
      const dims=V3(.22+random()**2*(big?.68:.41),.045+random()*.123,.026+random()*.028);
      bits.push({at,rot,spin,dims,vel,rate:4+random()*17,life:6+random()*6,rest:false});
    }
    tick(0);
  }
  function tick(dt){
    let count=0;
    for(let i=bits.length-1;i>=0;i--){
      const b=bits[i],{at,rot,vel,dims}=b;
      if((b.life-=dt)<=0){bits.splice(i,1);continue;}
      if(dt>0&&!b.rest){
        vel.y-=17.8*dt;
        const distance=vel.length()*dt;
        delta.copy(vel).normalize();
        const wall=rayBoxes(at,delta,distance);
        if(wall){
          at.addScaledVector(delta,Math.max(0,wall.t-.023));
          vel.reflect(wall.normal).multiplyScalar(.46);b.rate*=-.62;
        }else at.addScaledVector(vel,dt);
        rot.premultiply(q.setFromAxisAngle(b.spin,dt*b.rate)).normalize();
        axis.set(0,1,0).applyQuaternion(q.copy(rot).invert());
        const half=.5*(Math.abs(axis.x)*dims.x+Math.abs(axis.y)*dims.y+Math.abs(axis.z)*dims.z);
        const floor=ground5(at.x,at.z);
        if(at.y<floor+half&&vel.y<0){
          at.y=floor+half;
          vel.y*=-.31;vel.x*=.58;vel.z*=.58;b.rate*=-.49;
          if(vel.lengthSq()<.53){
            const tangent=axis.set(1,0,0).applyQuaternion(rot);
            rot.setFromEuler(new T.Euler(Math.PI/2,-Math.atan2(tangent.z,tangent.x),0,'YXZ'));
            at.y=floor+dims.z*.5;b.rest=true;
          }
        }
      }
      if(b.rest)at.y=ground5(at.x,at.z)+dims.z*.5;
      scale.copy(dims).multiplyScalar(Math.min(1,b.life*1.35));
      mesh.setMatrixAt(count++,m.compose(at,rot,scale));
    }
    mesh.count=count;mesh.visible=count>0;
    if(count)mesh.instanceMatrix.needsUpdate=true;
  }
  return {mesh,spawn,tick,dispose(){mesh.removeFromParent();mesh.dispose();wood.dispose();g.dispose();bits.length=0;}};
}

export function battlefieldDamage(s){
  const random=mulberry32(4281),marks=[],broken=[],panes=[];
  let debris,disposed=false;
  // The lid and lower case share the same break load. A sustained burst
  // can strip the cover even in the campaign without affecting its goals.
  const timber=new Map();
  for(const b of G.boxes)if(b.stack){
    const stack=b.stack;
    timber.set(stack,295);
    b.stormHit=(amount,p)=>{
      if(disposed||!stack.root.visible||!(amount>0))return false;
      const left=timber.get(stack)-amount;
      timber.set(stack,left);
      if(left<=0)collapse(stack,p||V3(stack.x,.6,stack.z),.51);
      else if(p)G.fx?.debrisBurst?.(p,3,{mat:'wood',speed:1.8,size:.055,min:.018});
      return true;
    };
  }
  function traverse(visit){
    if(disposed||!S.ground)return;
    // 96 shell cells and at most 3 x 9 dug cells. Allocate once so a
    // salvo never replaces all attributes during a live frame.
    if(!s.earth)s.snowReserve??=snowBlocks(S.ground,MAX_CELLS+27);
    visit((s.earth||s.snowReserve).mesh);
    debris??=splinters(random);visit(debris.mesh);
  }
  function shatter(p,size){
    // Test the path through the window recess. The wall and a parked
    // vehicle can shield the glass, but a chain-link fence cannot.
    const d=V3();
    for(const pane of S.panes||[]){
      if(!pane.box?.enabled||!pane.mesh.visible||!G.onGlass)continue;
      const len=d.subVectors(pane.c,p).length();
      if(len>size*3.64+.21)continue;
      d.normalize();
      if(rayBoxes(p,d,len))continue;
      G.onGlass(pane.box,pane.c,d);
      panes.push(pane);
    }
    for(const stack of S.stacks||[]){
      if(!stack.root.visible)continue;
      const len=d.set(stack.x,.9,stack.z).sub(p).length();
      if(len>size*2.92+.38)continue;
      d.normalize();
      const hit=rayBoxes(p,d,len);
      if(hit&&hit.box?.stack!==stack)continue;
      collapse(stack,p,size);
    }
  }
  function collapse(stack,p,size){
    stack.root.visible=false;
    const spot=stack.spot,index=S.cover.indexOf(spot);
    if(spot.used){spot.used.coverT=0;spot.used.freeSpot?.();spot.used=null;}
    if(index>=0)S.cover.splice(index,1);
    const removed=[];
    for(let i=G.boxes.length-1;i>=0;i--){
      const box=G.boxes[i];
      if(box.stack!==stack)continue;
      box.enabled=false;G.boxes.splice(i,1);removed.push({box,i});
    }
    broken.push({stack,index,removed});
    invalidateYard(s);
    debris??=splinters(random);
    debris.spawn(stack,p,size);
  }
  function impact(p,size){
    if(disposed||(s!==G.survival&&s!==G.stationBattle)||!p||!Number.isFinite(p.x+p.y+p.z+size)||size<.38)return false;
    s.facility?.blast(p,size);
    shatter(p,size);
    if(!S.ground?.geometry?.index||Math.abs(p.x)>120||Math.abs(p.z)>130)return false;
    const height=ground5(p.x,p.z),above=p.y-height;
    if(above>1.15*size+.17||above< -1.2)return false;
    const strength=size*(1-.63*smooth(.33,1.15*size+.17,above));
    const mark=shellHole(p.x,height,p.z,strength,random);
    if(!mark)return false;
    // Repeated hits near the same centre refresh the scar. Keep active
    // fighting positions and the ground under nearby soldiers intact.
    const next=marks.slice();
    const repeat=next.findIndex(m=>Math.hypot(m.x-p.x,m.z-p.z)<.23*m.radius);
    if(repeat>=0){
      if(next[repeat].radius>mark.radius)return true;
      next.splice(repeat,1);
    }
    // Distant naval hits can cover sixteen cells each. Budget the actual
    // footprint as well as the count, leaving separate space for trenches.
    next.push(mark);
    while(next.length>MAX_MARKS||snowCellCount(S.ground,next)>MAX_CELLS){
      const safe=(m,q,margin)=>!q||Math.hypot(m.x-q.x,m.z-q.z)>m.rx+margin;
      const n=next.findIndex(m=>m!==mark&&safe(m,G.player?.pos,6)&&
        G.humans.every(h=>!h.alive||h.hidden||safe(m,h.pos,.39))&&
        (s.covers||[]).every(c=>safe(m,c.pos,1.4))&&(s.sentries||[]).every(c=>safe(m,c.pos,.52)));
      if(n<0)return false;
      next.splice(n,1);
    }
    marks.splice(0,marks.length,...next);
    stampSnow(s,S.ground,marks);
    return true;
  }
  function update(dt){
    if(disposed||!debris||!(dt>0))return;
    const steps=Math.min(6,Math.ceil(dt*60));
    for(let k=0;k<steps;k++)debris.tick(Math.min(.025,dt/steps));
  }
  function dispose(){
    if(disposed)return;
    disposed=true;debris?.dispose();
    if(s.snowReserve){
      const {mesh}=s.snowReserve;
      mesh.geometry.dispose();mesh.material.dispose();s.snowReserve=null;
    }
    if(s.earth?.craters===marks)stampSnow(s,S.ground,[]);
    for(const p of panes){p.mesh.visible=true;p.box.enabled=true;}
    for(const {stack,index,removed} of broken.reverse()){
      stack.root.visible=true;
      if(index>=0&&!S.cover.includes(stack.spot))S.cover.splice(index,0,stack.spot);
      if((s===G.survival||s===G.stationBattle)&&G.boxes.length)for(const {box,i} of removed.reverse()){
        box.enabled=true;G.boxes.splice(i,0,box);
      }
    }
    if(broken.length)invalidateYard(s);
    for(const b of G.boxes)if(b.stack&&timber.has(b.stack))delete b.stormHit;
    timber.clear();
    broken.length=panes.length=marks.length=0;
  }
  return {impact,update,dispose,traverse};
}
