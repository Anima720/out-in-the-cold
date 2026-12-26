// One near-field contact batch for every dropped gun. The two R8 channels
// hold the same side projection with opposite depth weighting. The stock,
// magazine, sights and launcher all come from the actual equipped geometry.
import { G, THREE, V3, smooth } from './core.js';
import { fieldGeometry } from './field-geometry.js';
import { armBounds } from './arm-bounds.js';
import { groundY } from './physics.js';
import { W } from './world.js';

// The mine's walking plane is intentionally level. Only released gear
// sees the actual tops of the gallery floor, office, rails and sleepers.
function gallery(x,z) {
  return x>=3.5 && x<=11 && z>=-68 && z<=-56 ? .04 : .02;
}
export function looseGround(x,z) {
  if(G.lvl!==1 || !G.groundFn)return groundY(x,z);
  if(z>=-124 && z<=1) {
    if(Math.abs(Math.abs(x)-.62)<=.06)return .14;
    if(Math.abs(x)<=.91 && Math.abs(z-.9*Math.round(z/.9))<=.12 && z<=.12)return .075;
  }
  return gallery(x,z);
}

const TW=128, TH=64, GRID=8, WIDTH=GRID*TW, HEIGHT=GRID*TH;
const MAX=162; // primary + pistol for each of the existing human slots
const cards=new Map();
let atlas, scratch, shadow, used=0;

function blur(src,tmp,rx,ry) {
  // A pair of separable box filters approximates a smooth penumbra. The
  // zero apron around the projection is wider than both filter passes.
  const dx=2*rx+1,dy=2*ry+1;
  for(let j=0;j<TH;j++) {
    let sum=0;
    const row=j*TW;
    for(let i=0;i<rx;i++)sum+=src[row+i];
    for(let i=0;i<TW;i++) {
      if(i+rx<TW)sum+=src[row+i+rx];
      if(i>rx)sum-=src[row+i-rx-1];
      tmp[row+i]=sum/dx;
    }
  }
  for(let i=0;i<TW;i++) {
    let sum=0;
    for(let j=0;j<ry;j++)sum+=tmp[j*TW+i];
    for(let j=0;j<TH;j++) {
      if(j+ry<TH)sum+=tmp[(j+ry)*TW+i];
      if(j>ry)sum-=tmp[(j-ry-1)*TW+i];
      src[j*TW+i]=sum/dy;
    }
  }
}

// Rasterize once per distinct model, shared across left and right drops.
// Positive local X faces up on a gun resting on its right-hand controls.
function stamp(b,tile) {
  const {views,starts,counts}=fieldGeometry(b);
  const g=views[0],p=g.attributes.position.array,ix=g.index.array;
  const sx=TW/tile.w,sy=TH/tile.h;
  const [right,left,tmp,core]=scratch;
  right.fill(0);left.fill(0);
  for(let t=starts[0],end=t+counts[0];t<end;t+=3) {
    const i=3*ix[t],j=3*ix[t+1],k=3*ix[t+2];
    const ax=(p[i+1]-tile.y)*sx-.5,ay=(p[i+2]-tile.z)*sy-.5;
    const bx=(p[j+1]-tile.y)*sx-.5,by=(p[j+2]-tile.z)*sy-.5;
    const cx=(p[k+1]-tile.y)*sx-.5,cy=(p[k+2]-tile.z)*sy-.5;
    const x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),x1=Math.min(TW-1,Math.floor(Math.max(ax,bx,cx)));
    const y0=Math.max(0,Math.ceil(Math.min(ay,by,cy))),y1=Math.min(TH-1,Math.floor(Math.max(ay,by,cy)));
    if(x0>x1||y0>y1)continue;
    const ux=bx-ax,uy=by-ay,vx=cx-ax,vy=cy-ay,det=ux*vy-uy*vx;
    if(Math.abs(det)<1e-7)continue;
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++) {
      const u=((x-ax)*vy-(y-ay)*vx)/det,v=((y-ay)*ux-(x-ax)*uy)/det;
      if(u<-.00001||v<-.00001||u+v>1.00001)continue;
      const at=y*TW+x,h=p[i]+(p[j]-p[i])*u+(p[k]-p[i])*v;
      right[at]=Math.max(right[at],.48,1-(b.right+h)*7);
      left[at]=Math.max(left[at],.48,1-(b.left-h)*7);
    }
  }
  const rad=b.key==='pistol' ? .012 : .022;
  const rx=Math.max(1,Math.round(rad*sx)),ry=Math.max(1,Math.round(rad*sy));
  const pixels=atlas.image.data;
  for(let side=0;side<2;side++) {
    const src=scratch[side];
    blur(src,tmp,Math.max(1,rx>>1),Math.max(1,ry>>1));
    core.set(src);
    blur(src,tmp,rx,ry);blur(src,tmp,rx,ry);
    for(let y=0;y<TH;y++)for(let x=0;x<TW;x++) {
      const i=y*TW+x;
      pixels[((tile.v+y)*WIDTH+tile.u+x)*2+side]=Math.round(255*Math.min(1,.30*core[i]+.70*src[i]));
    }
  }
  atlas.needsUpdate=true;
}

function tileFor(b) {
  let tile=cards.get(b.id);
  if(tile)return tile;
  const n=cards.size;
  if(n>=GRID*GRID)return null;
  const pad=b.key==='pistol' ? .055 : .104;
  tile={u:n%GRID*TW,v:Math.floor(n/GRID)*TH,
    y:b.low-pad,z:-b.up-pad,w:b.high-b.low+2*pad,h:b.up+b.down+2*pad};
  stamp(b,tile);
  cards.set(b.id,tile);
  return tile;
}

function createBatch() {
  atlas=new THREE.DataTexture(new Uint8Array(WIDTH*HEIGHT*2),WIDTH,HEIGHT,THREE.RGFormat);
  atlas.name='Weapon contact masks';
  atlas.minFilter=atlas.magFilter=THREE.LinearFilter;
  scratch=Array.from({length:4},()=>new Float32Array(TW*TH));
  const g=new THREE.BufferGeometry();
  for(const [key,n] of Object.entries({position:3,uv:2,limits:4,shade:4})) {
    const attr=new THREE.BufferAttribute(new Float32Array(MAX*4*n),n);
    g.setAttribute(key,attr.setUsage(THREE.DynamicDrawUsage));
  }
  const index=new Uint16Array(MAX*6);
  for(let i=0;i<MAX;i++) {
    const k=4*i;
    index.set([k,k+1,k+2,k,k+2,k+3],i*6);
  }
  g.setIndex(new THREE.BufferAttribute(index,1));
  const m=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,toneMapped:false,
    uniforms:{masks:{value:atlas}},
    vertexShader:`
      attribute vec4 limits,shade;
      varying vec4 vLimits,vShade;
      varying vec2 vUv;
      void main() {
        vUv=uv;vLimits=limits;vShade=shade;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform sampler2D masks;
      varying vec4 vLimits,vShade;
      varying vec2 vUv;
      void main() {
        vec2 edge=min(vLimits.xy,vLimits.zw);
        float inside=smoothstep(.001,.021,min(edge.x,edge.y));
        vec2 a=texture2D(masks,vUv).rg;
        vec2 b=texture2D(masks,vUv+vShade.zw).rg;
        float alpha=inside*dot(mix(a,b,.39),vShade.xy);
        gl_FragColor=vec4(0.,0.,0.,alpha);
      }`
  });
  // Black source-over attenuates the existing linear colour under any
  // lighting. Keep depth testing on. The transparent batch is skipped by AO.
  shadow=new THREE.Mesh(g,m);
  shadow.name='Loose weapon contacts';
  shadow.frustumCulled=false;
  shadow.matrixAutoUpdate=false;
  g.setDrawRange(0,0);
  shadow.visible=false;
  G.scene.add(shadow);
}

// Pay the first rasterizer warm-up in the existing equipment load step,
// before enemies can fall. No GPU draw or upload until a gun is close.
export function initContacts() {
  if(!G.renderer || !G.scene || shadow)return;
  createBatch();
  tileFor(armBounds('ak'));
  tileFor(armBounds('pistol'));
}

const normal=V3(), bore=V3(), across=V3(), origin=V3(), vert=V3(), local=V3();
const localBore=V3(),localAcross=V3(),localOrigin=V3(),sun=V3();
const boundaries=new WeakMap();

// Limit the receiver to its upper face. A wall, narrow crate, train edge
// or shaft must not cast the remaining mask across an opening.
function limits(a) {
  let bounds=boundaries.get(a);
  if(bounds && bounds.box===a.box && bounds.fit===a.bounds)return bounds;
  const box=a.box,c=a.end;
  let x0=box?.min.x??c.x-3, x1=box?.max.x??c.x+3;
  let z0=box?.min.z??c.z-3, z1=box?.max.z??c.z+3;
  // On a timber flatcar the longitudinal steel lips extend slightly
  // farther than the plank tops supporting a dropped rifle.
  if(box?.car>=0 && box.mat==='wood' && x1-x0>3) { x0+=.055; x1-=.055; }
  if(!box && G.lvl===1 && G.groundFn) {
    const top=looseGround(c.x,c.z);
    if(top===.14) {
      const rail=Math.sign(c.x)*.62;
      x0=rail-.04; x1=rail+.04;
    } else if(top===.075) {
      const tie=Math.round(c.z/.9)*.9;
      x0=-.9; x1=.9; z0=tie-.11; z1=tie+.11;
    }
  }
  for(const k of G.boxes) {
    if(!k.enabled || k.inv || k===box || k.max.y<c.y || k.min.y>c.y+.04)continue;
    if(c.z>=k.min.z && c.z<=k.max.z) {
      if(c.x<k.min.x)x1=Math.min(x1,k.min.x);
      if(c.x>k.max.x)x0=Math.max(x0,k.max.x);
    }
    if(c.x>=k.min.x && c.x<=k.max.x) {
      if(c.z<k.min.z)z1=Math.min(z1,k.min.z);
      if(c.z>k.max.z)z0=Math.max(z0,k.max.z);
    }
  }
  bounds={x0,x1,z0,z1,box,fit:a.bounds};
  boundaries.set(a,bounds);
  return bounds;
}

// Called only for the weapon instances actually submitted by Human.render.
// The four corners use the same local +Y bore and -Z sight line as the mesh.
export function queueContact(a) {
  if(!a?.rest || used===MAX || !G.camera || !G.scene)return;
  const dist=G.camera.position.distanceToSquared(a.point);
  if(dist>=49 || a.owner?.removed || a.node?.visible===false)return;
  if(!shadow)createBatch();
  const tile=tileFor(a.bounds);
  if(!tile)return;
  const {position,uv,shade,limits:edges}=shadow.geometry.attributes;
  const b=a.bounds,sign=a.sign,thickness=sign>0?b.right:b.left;
  normal.setFromMatrixColumn(a.matrix,0).multiplyScalar(sign);
  bore.setFromMatrixColumn(a.matrix,1);
  across.setFromMatrixColumn(a.matrix,2);
  // 1.5 mm above the receiver, below even the closest control on the gun.
  origin.copy(a.point).addScaledVector(normal,-thickness-.0005);
  const mobile=a.owner && a.box,clip=mobile?null:limits(a);
  if(!mobile) {
    localBore.set(0,1,0).applyQuaternion(a.to);
    localAcross.set(0,0,1).applyQuaternion(a.to);
    localOrigin.set(-sign*(thickness+.0005),0,0).applyQuaternion(a.to).add(a.end);
    if(a.box && Math.abs(localOrigin.y-a.box.max.y)>.018)return;
  } else {
    const height=local.subVectors(origin,mobile.center).dot(mobile.axes[1]);
    if(Math.abs(height-mobile.h[1])>.018)return;
  }
  const gain=(G.quality==='high' ? .66 : .87)*smooth((49-dist)/32);
  const light=W.sunDir;
  if(G.lvl===1 || !light)sun.set(0,0,0);
  else sun.copy(light).multiplyScalar(Math.min(.025,thickness*.63));
  const du=sun.dot(bore)/(GRID*tile.w),dv=sun.dot(across)/(GRID*tile.h);
  const middle=(b.low+b.high)*.5;
  for(let i=0;i<4;i++) {
    const u=i===1||i===2?1:0, v=(i>=2)===(sign>0)?1:0;
    const y=tile.y+tile.w*u-middle,z=tile.z+tile.h*v,j=used*4+i;
    vert.copy(origin).addScaledVector(bore,y).addScaledVector(across,z);
    if(mobile) {
      local.subVectors(vert,mobile.center);
      const x=local.dot(mobile.axes[0]),depth=local.dot(mobile.axes[2]);
      edges.setXYZW(j,mobile.h[0]+x,mobile.h[2]+depth,mobile.h[0]-x,mobile.h[2]-depth);
    } else {
      local.copy(localOrigin).addScaledVector(localBore,y).addScaledVector(localAcross,z);
      edges.setXYZW(j,local.x-clip.x0,local.z-clip.z0,clip.x1-local.x,clip.z1-local.z);
      if(!a.box) {
        const height=G.lvl===1 && G.groundFn ? looseGround(a.point.x,a.point.z) : groundY(vert.x,vert.z);
        if(G.lvl!==1 && Math.abs(vert.y-height)>.042)return;
        vert.y=height+.0015;
      }
    }
    position.setXYZ(j,vert.x,vert.y,vert.z);
    uv.setXY(j,(tile.u+u*TW)/WIDTH,(tile.v+v*TH)/HEIGHT);
    shade.setXYZW(j,sign>0?gain:0,sign<0?gain:0,du,dv);
  }
  used++;
}

export function finishContacts() {
  if(!shadow)return;
  if(shadow.parent!==G.scene && G.scene)G.scene.add(shadow);
  shadow.visible=used>0;
  shadow.geometry.setDrawRange(0,used*6);
  if(used)for(const attr of Object.values(shadow.geometry.attributes)) {
    attr.clearUpdateRanges();
    attr.addUpdateRange(0,used*4*attr.itemSize);
    attr.needsUpdate=true;
  }
  used=0;
}
