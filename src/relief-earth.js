// A square of original station terrain is 3.11 m wide. Replace only the
// cells intersecting foxholes or impacts, keeping adjacent cells and UVs intact.
// The same indexed triangles drive footsteps, terrain rays and low sightlines.
import {G,THREE,V3,clamp} from './core.js';
import {insideBody} from './mobile-collision.js';
import {PP} from './post.js';

const SUB=24,ROW=SUB+1,DEPTH=.46,SINK=.01;
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
function layout(wall,dir){
  const len=Math.hypot(dir.x,dir.z);
  if(!len||Math.abs(wall.y)>.02)return null;
  const dx=dir.x/len,dz=dir.z/len;
  const x=wall.x-1.52*dx,z=wall.z-1.52*dz;
  const rx=1.34*Math.abs(dx)+1.66*Math.abs(dz),rz=1.34*Math.abs(dz)+1.66*Math.abs(dx);
  // Every corner of a replaced coarse cell must still be on the plateau.
  if(Math.abs(x)+rx>29.8||z-rz< -29.8||z+rz>26.8)return null;
  return {pos:V3(x,-DEPTH,z),x,z,dx,dz,rx,rz,wall};
}
function free(p){
  const {x,z,rx,rz}=p;
  for(const b of G.boxes){
    if(!b.enabled||b.inv||b.min.y>.32||b.max.y<-.48)continue;
    if(b.min.x<x+rx&&b.max.x>x-rx&&b.min.z<z+rz&&b.max.z>z-rz)return false;
  }
  for(const i of [-1,0,1])for(const j of [-1,0,1])
    if(insideBody(x+i*rx*.7,z+j*rz*.7,.68,-.45,.44))return false;
  return !G.humans.some(h=>h.alive&&!h.hidden&&!h.removed&&h.pos.y<1.7&&
    Math.abs(h.pos.x-x)<rx&&Math.abs(h.pos.z-z)<rz);
}
function shape(p,x,z){
  const u=x-p.x,v=z-p.z;
  if(Math.abs(u)>p.rx||Math.abs(v)>p.rz)return 0;
  const edge=Math.max(Math.abs(x-p.wall.x)-p.wall.hx,Math.abs(z-p.wall.z)-p.wall.hz);
  if(edge<=.05)return 0;
  const a=u*p.dx+v*p.dz,b=u*p.dz-v*p.dx;
  const rough=.5*Math.sin(13.31*a+3*b)+.31*Math.sin(9.15*b-5*a)+.19*Math.sin(19.6*b+13*a);
  // Broad flat boot space, a short lip facing the parapet and a gentler
  // rear exit. Taper near the wall, particularly at diagonal placements.
  const r=Math.hypot((a/(a>0?1.13:1.34))**2,(b/.93)**2);
  const cut=-DEPTH*(1-smooth(.186,1,r+.036*rough))*smooth(.05,.61,edge);
  const side=Math.abs(b)+rough*.044;
  const pile=smooth(.74,1.136,side)*(1-smooth(1.17,1.602,side))*
    (1-smooth(.49,1.17,Math.abs(a)))*(.205+.068*rough)*smooth(.05,.4,edge);
  return cut+pile;
}
// One contiguous vertex block per dirty 3.11 m square. Neighbouring cells
// evaluate the same fine edge samples. A new round only updates the blocks
// it changes, without rebuilding all the previous shell holes.
const VERTS=ROW*ROW,INDICES=SUB*SUB*6;
function reserve(earth,count){
  const {mesh}=earth;
  let capacity=8;
  while(capacity<count)capacity*=2;
  const g=new THREE.BufferGeometry();
  for(const [key,n] of [['position',3],['normal',3],['color',3],['uv',2],['scar',4]])
    g.setAttribute(key,new THREE.BufferAttribute(new Float32Array(capacity*VERTS*n),n).setUsage(THREE.DynamicDrawUsage));
  const index=capacity*VERTS>65535?new Uint32Array(capacity*INDICES):new Uint16Array(capacity*INDICES);
  let k=0;
  for(let id=0;id<capacity;id++)for(let j=0;j<SUB;j++)for(let i=0;i<SUB;i++){
    const a=id*VERTS+j*ROW+i,b=a+ROW;
    index[k++]=a;index[k++]=b;index[k++]=a+1;
    index[k++]=b;index[k++]=b+1;index[k++]=a+1;
  }
  g.setIndex(new THREE.BufferAttribute(index,1));
  mesh.geometry.dispose();mesh.geometry=g;earth.capacity=capacity;
}
function visitCells(terrain,patches,visit){
  const {width,widthSegments:cols}=terrain.geometry.parameters;
  const coarse=x=>Math.floor((x+width/2)*cols/width);
  for(const p of patches)for(let j=coarse(p.z-p.rz);j<=coarse(p.z+p.rz);j++)
    for(let i=coarse(p.x-p.rx);i<=coarse(p.x+p.rx);i++)visit(j*cols+i,i,j,p);
}
export function snowCellCount(terrain,patches){
  const keys=new Set();
  visitCells(terrain,patches,key=>keys.add(key));
  return keys.size;
}
function updateCells(earth,patches){
  const {terrain,cells}=earth;
  // RidgeView packs visible index ranges at the front of this buffer.
  const view=PP.scene?.surfaceViews?.get(terrain);
  view?.restore();
  const index=terrain.geometry.index;
  for(const [key,cell] of cells)index.array.set(cell.original,key*6);
  const next=new Map();
  visitCells(terrain,patches,(key,i,j,p)=>{
    if(!next.has(key)){
      const old=cells.get(key),start=key*6;
      next.set(key,{i,j,key,patches:[],slot:old?.slot,original:old?.original??index.array.slice(start,start+6)});
      index.array.fill(index.array[start],start,start+6);
    }
    next.get(key).patches.push(p);
  });
  view?.source.set(index.array);
  index.clearUpdateRanges();index.needsUpdate=true;
  return next;
}

function pave(earth,cell){
  const {terrain,scale,mid,cols,mesh}=earth,{i,j,slot,patches}=cell;
  const {position,normal,color,uv,scar}=mesh.geometry.attributes;
  const original=terrain.geometry.attributes.position,id=j*(cols+1)+i;
  const read=k=>original.getY(k)+SINK;
  const ul=read(id),ur=read(id+1),ll=read(id+cols+1),lr=read(id+cols+2);
  let min=Infinity,max=-Infinity;
  const offset=slot*VERTS,stamp={};
  for(let b=0,k=offset;b<=SUB;b++)for(let a=0;a<=SUB;a++,k++){
    const x=(i*SUB+a)/scale-mid,z=(j*SUB+b)/scale-mid,u=a/SUB,v=b/SUB;
    // Sample the original diagonal, including on the uneven north ridge.
    const base=u+v<1?ul*(1-u-v)+ur*u+ll*v:lr*(u+v-1)+ll*(1-u)+ur*(1-v);
    let h=0;
    stamp.pit=stamp.lip=stamp.char=stamp.ice=stamp.shards=0;
    for(const p of patches){
      if(p.imprint)p.imprint(stamp,x,z);
      else h+=shape(p,x,z);
    }
    const grain=.5+.29*Math.sin(x*17+z*9)+.21*Math.sin(z*25-x*7);
    const soil=smooth(.005,.18,h)*(.14+.71*grain);
    const shade=1-smooth(.032,DEPTH,-h)*(.43+.15*grain);
    color.setXYZ(k,shade*(1-soil*.47),shade*(1-soil*.66),shade*(1-soil*.78));
    scar.setXYZW(k,stamp.char,stamp.ice,stamp.shards,h);
    // Overlapping impacts keep the deepest floor and cannot build a
    // vertical wall from repeated deposits. A dug trench stays open.
    const y=base+Math.max(-.97,h-stamp.pit+stamp.lip*(1-smooth(.01,.13,stamp.pit+Math.abs(h))));
    min=Math.min(min,y);max=Math.max(max,y);
    position.setXYZ(k,x,y-SINK,z);uv.setXY(k,x/9,z/9);
  }
  cell.min=min;cell.max=max;
  const n=V3();
  for(let b=0,k=offset;b<=SUB;b++)for(let a=0;a<=SUB;a++,k++){
    const x0=a?1:0,x1=a<SUB?1:0,z0=b?1:0,z1=b<SUB?1:0;
    n.set((position.getY(k-x0)-position.getY(k+x1))*scale/(x0+x1),1,
      (position.getY(k-z0*ROW)-position.getY(k+z1*ROW))*scale/(z0+z1)).normalize();
    normal.setXYZ(k,n.x,n.y,n.z);
  }
  for(const attr of Object.values(mesh.geometry.attributes)){
    // Offscreen batteries can fire for several waves between two uploads.
    if(attr.updateRanges.length>32){
      attr.clearUpdateRanges();attr.addUpdateRange(0,attr.array.length);
    }else attr.addUpdateRange(offset*attr.itemSize,VERTS*attr.itemSize);
    attr.needsUpdate=true;
  }
}

function repave(earth){
  const patches=earth.patches=[...earth.pits,...earth.craters],old=earth.cells;
  const next=updateCells(earth,patches),used=new Set();
  const rebuild=next.size>earth.capacity;
  if(rebuild)reserve(earth,next.size);
  for(const c of next.values())if(c.slot<next.size)used.add(c.slot);
  let free=0;
  const bounds=new THREE.Box3(),point=V3(),step=SUB/earth.scale;
  for(const c of next.values()){
    if(c.slot===undefined||c.slot>=next.size){
      while(used.has(free))free++;
      c.slot=free++;
    }
    const prev=old.get(c.key);
    if(rebuild||prev?.slot!==c.slot||prev.patches.length!==c.patches.length||prev.patches.some((p,i)=>p!==c.patches[i]))
      pave(earth,c);
    else{c.min=prev.min;c.max=prev.max;}
    const x=c.i*step-earth.mid,z=c.j*step-earth.mid;
    bounds.expandByPoint(point.set(x,c.min-.02,z));bounds.expandByPoint(point.set(x+step,c.max+.02,z+step));
  }
  earth.cells=next;earth.high=bounds.max.y;earth.low=bounds.min.y;
  const g=earth.mesh.geometry;
  g.setDrawRange(0,next.size*INDICES);
  g.boundingSphere=bounds.getBoundingSphere(new THREE.Sphere());
}
const ray=new THREE.Ray(),a=V3(),b=V3(),c=V3(),d=V3(),pt=V3(),sight=V3(),normal=V3();
// Clip to the disturbed piece of snow before walking through the fine grid.
function hitPatch(earth,p,o,dir,max){
  let lo=0,hi=max;
  for(const key of ['x','z','y']){
    const center=key==='y'?(p.y??-.1):p[key],half=key==='y'?(p.ry??.39):(key==='x'?p.rx:p.rz)+1/earth.scale;
    if(Math.abs(dir[key])<1e-9){if(Math.abs(o[key]-center)>half)return null;continue;}
    const near=(center-half-o[key])/dir[key],far=(center+half-o[key])/dir[key];
    lo=Math.max(lo,Math.min(near,far));hi=Math.min(hi,Math.max(near,far));
    if(lo>hi)return null;
  }
  const {scale,mid,cells,cols,mesh}=earth,position=mesh.geometry.attributes.position;
  const x=(o.x+dir.x*lo+mid)*scale,z=(o.z+dir.z*lo+mid)*scale;
  const sx=Math.sign(dir.x),sz=Math.sign(dir.z);
  const dx=sx?1/Math.abs(dir.x*scale):Infinity,dz=sz?1/Math.abs(dir.z*scale):Infinity;
  let i=Math.floor(x),j=Math.floor(z);
  let tx=sx?lo+(sx>0?i+1-x:x-i)*dx:Infinity;
  let tz=sz?lo+(sz>0?j+1-z:z-j)*dz:Infinity;
  ray.origin.copy(o);ray.origin.y-=SINK;ray.direction.copy(dir);
  const limit=8+Math.ceil(2*scale*(p.rx+p.rz));
  for(let step=0;step<limit;step++){
    const cell=cells.get(Math.floor(i/SUB)+Math.floor(j/SUB)*cols);
    if(cell){
      const k=cell.slot*VERTS+i%SUB+(j%SUB)*ROW;
      a.fromBufferAttribute(position,k);b.fromBufferAttribute(position,k+ROW);
      c.fromBufferAttribute(position,k+ROW+1);d.fromBufferAttribute(position,k+1);
      const first=ray.intersectTriangle(a,b,d,true,pt);
      if(first||ray.intersectTriangle(b,c,d,true,pt)){
        const t=pt.distanceTo(ray.origin);
        if(t>=lo-.0001&&t<=hi+.0001){
          const n=first?THREE.Triangle.getNormal(a,b,d,normal):THREE.Triangle.getNormal(b,c,d,normal);
          pt.y+=SINK;
          return {t,point:pt.clone(),normal:n.clone(),mat:'snow'};
        }
      }
    }
    if(Math.min(tx,tz)>hi)break;
    if(tx<=tz){i+=sx;tx+=dx;}else{j+=sz;tz+=dz;}
  }
  return null;
}
// Retain the existing station snow, tracks and reflected light. The cut
// gets a compressed floor, scored walls and scattered soil under the ice
// crust. World-space marks stay fixed when the view moves or a pit is added.
export function cutSnow(base){
  const mat=base.clone();
  mat.vertexColors=true;
  mat.customProgramCacheKey=()=>base.customProgramCacheKey()+'|foxhole';
  mat.onBeforeCompile=(sh,renderer)=>{
    base.onBeforeCompile(sh,renderer);
    sh.vertexShader='attribute vec4 scar; varying vec3 vDig,vScar;\n'+sh.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvDig=vec3(position.xz,scar.w);vScar=scar.rgb;');
    sh.fragmentShader=`
      varying vec3 vDig,vScar;
      float digHash(vec2 p){
        vec3 r=fract(p.xyx*vec3(.1031,.1027,.0973));
        r+=dot(r,r.yzx+19.19);
        return fract((r.x+r.y)*r.z);
      }
      float digNoise(vec2 p){
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(digHash(i),digHash(i+vec2(1.,0.)),f.x),
                   mix(digHash(i+vec2(0.,1.)),digHash(i+vec2(1.)),f.x),f.y);
      }
    `+sh.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float cut=smoothstep(.001,.097,abs(vDig.z))*(1.-smoothstep(8.,22.,length(vViewPosition)));
      if(cut>.001){
        vec2 xy=mat2(.831,.556,-.556,.831)*vDig.xy;
        float grain=digHash(floor(xy*257.));
        float fleck=digNoise(xy*65.+grain*.51);
        float chunk=digNoise(xy*vec2(16.,12.)+fleck*.66);
        float rubble=smoothstep(.48,.82,grain*.18+fleck*.39+chunk*.43);
        float wall=smoothstep(.02,.16,-vDig.z)*(1.-smoothstep(.32,.456,-vDig.z));
        float pressure=sin(71.*vDig.z+3.1*sin(xy.x*9.)+.5*grain);
        float blade=abs(fract(xy.x*8.+.08*sin(4.2*xy.y)+.016*grain)-.5);
        float scratch=(1.-smoothstep(.023,.094,blade))*(.2+.8*chunk);
        vec3 tint=vec3(.84,.87,.91)+.27*grain+.17*fleck-.26*scratch;
        tint*=1.+wall*.17*pressure;
        tint=mix(tint,vec3(.28,.186,.092),rubble*(vDig.z>0. ? .78 : .39));
        diffuseColor.rgb*=mix(vec3(1.),tint,cut);
      }
      // Quenched soil and torn ice. The two noise scales are fixed in
      // metres, even if several rounds tear into the same shell hole.
      float iceShine=0.;
      if(max(max(vScar.x,vScar.y),vScar.z)>.001){
        vec2 groundP=vDig.xy;
        float grit=digNoise(groundP*56.);
        float chip=digNoise(groundP*13.+.37*grit);
        float clod=digNoise(groundP*4.1+chip*.52);
        float debris=smoothstep(.4,.82,grit*.19+chip*.43+clod*.38);
        float soot=clamp(vScar.x*(.88+.4*chip+.21*grit),0.,1.);
        float rim=clamp(vScar.y*(.57+.8*clod),0.,1.);
        float ejecta=smoothstep(.46,.82,debris)*vScar.z;
        float split=1.-smoothstep(.018,.083,abs(chip-.47));
        vec3 tundra=mix(vec3(.014,.011,.009),vec3(.129,.073,.04),debris);
        tundra*=.76+.68*grit;
        vec3 ice=mix(vec3(.153,.249,.29),vec3(.73,.79,.81),chip);
        diffuseColor.rgb=mix(diffuseColor.rgb,ice,rim*(.87-.43*split));
        diffuseColor.rgb=mix(diffuseColor.rgb,tundra,max(soot,ejecta*.83));
        iceShine=(1.-soot)*rim*(.51+.4*grit);
      }
    `).replace('#include <lights_physical_fragment>',`
      roughnessFactor=mix(roughnessFactor,.258,iceShine);
      #include <lights_physical_fragment>
    `);
  };
  return mat;
}
// Prepare the actual dynamic blocks with the scene. Keep them detached
// until the first impact so this never affects rays, movement or terrain.
export function snowBlocks(terrain,count=0){
  const mesh=new THREE.Mesh(new THREE.BufferGeometry(),cutSnow(terrain.material));
  mesh.name='Watch foxholes';mesh.receiveShadow=true;
  const pool={mesh,capacity:0};
  if(count)reserve(pool,count);
  mesh.geometry.setDrawRange(0,0);
  return pool;
}
function earthwork(owner,terrain,pits){
  const {width,widthSegments:cols}=terrain.geometry.parameters;
  const scale=SUB*cols/width,mid=width/2,cells=new Map();
  const {mesh,capacity}=owner.snowReserve??snowBlocks(terrain);
  owner.snowReserve=null;
  const mat=mesh.material;
  terrain.add(mesh);
  return {terrain,cells,mesh,pits,scale,mid,cols,craters:[],capacity,
    height(x,z){return this.surface(x,z)??0;},
    surface(x,z){
      const gx=(x+mid)*scale,gz=(z+mid)*scale,i=Math.floor(gx),j=Math.floor(gz);
      const cell=this.cells.get(Math.floor(i/SUB)+Math.floor(j/SUB)*cols);
      if(!cell)return;
      const pos=mesh.geometry.attributes.position,k=cell.slot*VERTS+i%SUB+j%SUB*ROW;
      const u=gx-i,v=gz-j,ul=pos.getY(k),ur=pos.getY(k+1);
      const ll=pos.getY(k+ROW),lr=pos.getY(k+ROW+1);
      const y=SINK+(u+v<1?ul*(1-u-v)+ur*u+ll*v:lr*(u+v-1)+ll*(1-u)+ur*(1-v));
      return Math.abs(y)<1e-6?0:y;
    },
    intersect(o,dir,max){
      const end=o.y+dir.y*max;
      if(max<=0||Math.min(o.y,end)>this.high||Math.max(o.y,end)<this.low)return null;
      let hit=null;
      // Include the flat approach immediately before a cut. A shot can
      // cross the original grade between two coarse probes, just as the
      // ground drops below it, then meet the opposite bank much later.
      if(o.y>=0&&dir.y<0){
        const t=-o.y/dir.y,x=o.x+t*dir.x,z=o.z+t*dir.z;
        if(t<=max&&Math.abs(x)<33&&z> -33&&z<30&&this.patches.some(p=>Math.abs(p.x-x)<p.rx+1.6&&Math.abs(p.z-z)<p.rz+1.6)&&!this.height(x,z))
          hit={t,point:V3(x,0,z),normal:V3(0,1,0),mat:'snow'};
      }
      for(const p of this.patches){
        const h=hitPatch(this,p,o,dir,hit?.t??max);
        if(h)hit=h;
      }
      return hit;
    },
    occluded(from,to){
      sight.subVectors(to,from);
      const len=sight.length();
      return len>.05&&!!this.intersect(from,sight.multiplyScalar(1/len),len-.05);
    },
    dispose(){
      updateCells(this,[]);mesh.removeFromParent();mesh.geometry.dispose();mat.dispose();
      pits.length=this.craters.length=this.patches.length=0;this.cells.clear();
    }};
}
export function excavate(s,terrain,wall,dir){
  if(s!==G.survival||!terrain?.geometry?.index)return null;
  const pit=layout(wall,dir);
  if(!pit)return null;
  const holes=s.dug??=[];
  const existing=holes.find(p=>Math.hypot(p.x-pit.x,p.z-pit.z)<.2&&p.dx*pit.dx+p.dz*pit.dz>.98);
  if(existing)return existing;
  if(!free(pit)||holes.some(p=>Math.hypot(p.x-pit.x,p.z-pit.z)<4.18))return null;
  if(holes.length>=3){
    // Keep abandoned foxholes until another emplacement needs that budget.
    // Never refill a hole under a player, a soldier, or a standing wall.
    const old=holes.findIndex(p=>!s.covers?.some(c=>c.pit===p)&&
      G.player.pos.distanceToSquared(p.pos)>36&&free(p));
    if(old<0)return null;
    holes.splice(old,1);
  }
  holes.push(pit);
  s.earth??=earthwork(s,terrain,holes);
  repave(s.earth);
  return pit;
}

// Shell marks have their own retention budget. They can coexist with a
// gun pit and never consume or release one of its three construction slots.
export function stampSnow(s,terrain,craters){
  if(!s.earth&&!craters.length)return;
  const earth=s.earth??=earthwork(s,terrain,s.dug??=[]);
  if(!craters.length&&!earth.pits.length){earth.dispose();s.earth=null;return;}
  earth.craters=craters;
  repave(earth);
}
