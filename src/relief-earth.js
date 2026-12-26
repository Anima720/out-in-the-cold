// A square of original station terrain is 3.11 m wide. Replace only the
// cells intersecting a foxhole, keeping adjacent cells and their UVs intact.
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
function updateCells(earth,pits){
  const {terrain,cells,cols,scale,mid}=earth;
  // RidgeView packs visible index ranges at the front of this buffer.
  // Edit the full grid, then update its persistent source in place. Those
  // same subarrays feed the next camera turn and the next campaign launch.
  const view=PP.scene?.surfaceViews?.get(terrain);
  view?.restore();
  const index=terrain.geometry.index;
  for(const [i,cell] of cells)index.array.set(cell.original,i*6);
  cells.clear();
  const coarse=x=>Math.floor((x+mid)*scale/SUB);
  for(const p of pits)for(let j=coarse(p.z-p.rz);j<=coarse(p.z+p.rz);j++)
    for(let i=coarse(p.x-p.rx);i<=coarse(p.x+p.rx);i++){
      const key=j*cols+i,start=key*6;
      if(cells.has(key))continue;
      cells.set(key,{i,j,ids:new Uint16Array(ROW*ROW),original:index.array.slice(start,start+6)});
      // Degenerate the two coarse triangles in place, without orphaning
      // a renderer-owned index buffer or shifting unrelated draw ranges.
      index.array.fill(index.array[start],start,start+6);
    }
  view?.source.set(index.array);
  index.clearUpdateRanges();index.needsUpdate=true;
}
function repave(earth){
  const {mesh,pits,cells,cols,scale,mid}=earth;
  updateCells(earth,pits);
  const positions=[],uv=[],colors=[],indices=[],shared=new Map();
  const stride=cols*SUB+1;
  function vertex(i,j){
    const key=i+j*stride;
    if(shared.has(key))return shared.get(key);
    const id=positions.length/3,x=i/scale-mid,z=j/scale-mid;
    let h=0;
    for(const p of pits)h+=shape(p,x,z);
    positions.push(x,h-SINK,z);uv.push(x/9,z/9);
    const grain=.5+.29*Math.sin(x*17+z*9)+.21*Math.sin(z*25-x*7);
    const soil=smooth(.005,.18,h)*(.14+.71*grain);
    const shade=1-smooth(.032,DEPTH,-h)*(.43+.15*grain);
    colors.push(shade*(1-soil*.47),shade*(1-soil*.66),shade*(1-soil*.78));
    shared.set(key,id);return id;
  }
  for(const {i,j,ids} of cells.values()){
    for(let z=0;z<ROW;z++)for(let x=0;x<ROW;x++)ids[z*ROW+x]=vertex(i*SUB+x,j*SUB+z);
    for(let z=0;z<SUB;z++)for(let x=0;x<SUB;x++){
      const a=x+z*ROW,b=a+ROW;
      indices.push(ids[a],ids[b],ids[a+1],ids[b],ids[b+1],ids[a+1]);
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();
  mesh.geometry.dispose();mesh.geometry=g;
}
const ray=new THREE.Ray(),a=V3(),b=V3(),c=V3(),d=V3(),pt=V3(),sight=V3(),normal=V3();
// Clip to the disturbed piece of snow before walking through the fine grid.
function hitPatch(earth,p,o,dir,max){
  let lo=0,hi=max;
  for(const key of ['x','z','y']){
    const center=key==='y'?-.1:p[key],half=key==='y'?.39:(key==='x'?p.rx:p.rz)+1/earth.scale;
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
  for(let step=0;step<96;step++){
    const cell=cells.get(Math.floor(i/SUB)+Math.floor(j/SUB)*cols);
    if(cell){
      const ids=cell.ids,k=i%SUB+(j%SUB)*ROW;
      a.fromBufferAttribute(position,ids[k]);b.fromBufferAttribute(position,ids[k+ROW]);
      c.fromBufferAttribute(position,ids[k+ROW+1]);d.fromBufferAttribute(position,ids[k+1]);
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
function cutSnow(base){
  const mat=base.clone();
  mat.vertexColors=true;
  mat.customProgramCacheKey=()=>base.customProgramCacheKey()+'|foxhole';
  mat.onBeforeCompile=(sh,renderer)=>{
    base.onBeforeCompile(sh,renderer);
    sh.vertexShader='varying vec3 vDig;\n'+sh.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvDig=vec3(position.xz,position.y+.01);');
    sh.fragmentShader=`
      varying vec3 vDig;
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
    `);
  };
  return mat;
}
function earthwork(terrain,pits){
  const {width,widthSegments:cols}=terrain.geometry.parameters;
  const scale=SUB*cols/width,mid=width/2,cells=new Map();
  const mat=cutSnow(terrain.material);
  const mesh=new THREE.Mesh(new THREE.BufferGeometry(),mat);
  mesh.name='Watch foxholes';mesh.receiveShadow=true;terrain.add(mesh);
  return {terrain,cells,mesh,pits,scale,mid,cols,
    height(x,z){
      const gx=(x+mid)*scale,gz=(z+mid)*scale,i=Math.floor(gx),j=Math.floor(gz);
      const cell=cells.get(Math.floor(i/SUB)+Math.floor(j/SUB)*cols);
      if(!cell)return 0;
      const pos=mesh.geometry.attributes.position,ids=cell.ids,k=i%SUB+j%SUB*ROW;
      const u=gx-i,v=gz-j,ul=pos.getY(ids[k]),ur=pos.getY(ids[k+1]);
      const ll=pos.getY(ids[k+ROW]),lr=pos.getY(ids[k+ROW+1]);
      const y=SINK+(u+v<1?ul*(1-u-v)+ur*u+ll*v:lr*(u+v-1)+ll*(1-u)+ur*(1-v));
      return Math.abs(y)<1e-6?0:y;
    },
    intersect(o,dir,max){
      if(max<=0||o.y>.3&&dir.y>=0||o.y>.3&&o.y+dir.y*max>.3)return null;
      let hit=null;
      // Include the flat approach immediately before a cut. A shot can
      // cross the original grade between two coarse probes, just as the
      // ground drops below it, then meet the opposite bank much later.
      if(o.y>=0&&dir.y<0){
        const t=-o.y/dir.y,x=o.x+t*dir.x,z=o.z+t*dir.z;
        if(t<=max&&pits.some(p=>Math.abs(p.x-x)<p.rx+1.6&&Math.abs(p.z-z)<p.rz+1.6)&&!this.height(x,z))
          hit={t,point:V3(x,0,z),normal:V3(0,1,0),mat:'snow'};
      }
      for(const p of pits){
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
      pits.length=0;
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
  s.earth??=earthwork(terrain,holes);
  repave(s.earth);
  return pit;
}
