// Rigid car shells are authored directly in track coordinates. Coupler plates
// belong to the trailing car. Only the unbroken tail shares a submission, and
// each car retains a view of its own vertices for when it pitches off the track.
import { THREE } from './core.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const view=new THREE.Frustum(),clip=new THREE.Matrix4(),frame=new THREE.Matrix4();
const identity=new THREE.Matrix4();

// Select the part of this material's strip that actually reaches this camera.
// The directional shadow and the eye generally see different ends of the train.
function select(camera,mesh,strip){
  clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(mesh.matrixWorld);
  view.setFromProjectionMatrix(clip);
  const {pieces,first}=strip;
  let a=first,b=pieces.length-1;
  while(a<=b&&!view.intersectsBox(pieces[a].box))a++;
  while(b>a&&!view.intersectsBox(pieces[b].box))b--;
  if(a>b)mesh.geometry.setDrawRange(0,0);
  else mesh.geometry.setDrawRange(pieces[a].start,pieces[b].end-pieces[a].start);
}

// The builder emits triangle soup. Reuse equal corners in the nearby
// triangles without welding texture seams, hard edges or paint boundaries.
function shareCorners(g){
  const attrs=Object.values(g.attributes),pos=g.attributes.position;
  const total=pos.count,p=pos.array;
  const ids=total<65535?new Uint16Array(total):new Uint32Array(total);
  let next=0;
  for(let i=0;i<total;i++){
    let id=next;
    match:for(let j=i-1;j>=Math.max(0,i-9);j--){
      const k=ids[j];
      if(p[3*k]!==p[3*i]||p[3*k+1]!==p[3*i+1]||p[3*k+2]!==p[3*i+2])continue;
      for(const {array:a,itemSize:s} of attrs){
        for(let h=0;h<s;h++)if(a[s*k+h]!==a[s*i+h])continue match;
      }
      id=k;break;
    }
    if(id===next){
      if(i>next)for(const {array:a,itemSize:s} of attrs){
        for(let h=0;h<s;h++)a[s*next+h]=a[s*i+h];
      }
      next++;
    }
    ids[i]=id;
  }
  for(const [name,a] of Object.entries(g.attributes)){
    g.setAttribute(name,new THREE.BufferAttribute(a.array.slice(0,next*a.itemSize),a.itemSize,a.normalized));
  }
  // Index width depends on the welded vertex count, not on the much
  // larger triangle soup. Preserve the 0xffff primitive restart sentinel.
  const index=next<65535&&ids.BYTES_PER_ELEMENT>2?new Uint16Array(ids):ids;
  g.setIndex(new THREE.BufferAttribute(index,1));
}

function combine(pieces){
  pieces.sort((a,b)=>a.car-b.car||a.mesh.geometry.boundingSphere.center.z-b.mesh.geometry.boundingSphere.center.z);
  const ref=pieces[0].mesh;
  const packed=mergeGeometries(pieces.map(p=>p.mesh.geometry));
  shareCorners(packed);
  packed.computeBoundingSphere();
  const body=new THREE.Mesh(packed,ref.material);
  body.castShadow=ref.castShadow;body.receiveShadow=ref.receiveShadow;
  const strip={body,pieces,first:0};
  let offset=0;
  for(const p of pieces){
    const g=p.mesh.geometry;
    g.computeBoundingBox();
    p.box=g.boundingBox;
    p.start=offset;
    offset+=g.attributes.position.count;
    p.end=offset;
    // Every individual renderer keeps its original bounds and draw range,
    // backed by the same GPU buffers. Breaking the train needs no new upload.
    for(const [name,attr] of Object.entries(packed.attributes))g.setAttribute(name,attr);
    g.setIndex(packed.index);
    g.setDrawRange(p.start,p.end-p.start);
  }
  body.onBeforeRender=(r,s,c)=>select(c,body,strip);
  body.onBeforeShadow=(r,o,c,lightCamera)=>select(lightCamera,body,strip);
  body.raycast=()=>{}; // the individual meshes own their hits
  return strip;
}

export class TrainBatch extends THREE.Group {
  constructor(cars){
    super();
    this.cars=cars;
    this.strips=[];
    this.first=-1;
    const groups=new Map();
    for(const c of cars)for(const mesh of c.shell){
      if(mesh.material.transparent)continue;
      const key=mesh.material.id+':'+mesh.castShadow+':'+mesh.receiveShadow;
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push({car:c.idx,mesh});
    }
    for(const pieces of groups.values()){
      if(pieces.length<2)continue;
      const strip=combine(pieces);
      this.strips.push(strip);
      this.add(strip.body);
    }
    this.split(0);
  }
  split(first){
    if(first===this.first)return;
    this.first=first;
    for(const s of this.strips){
      let i=0;
      while(i<s.pieces.length&&s.pieces[i].car<first)i++;
      const joined=s.pieces.length-i>1;
      s.first=i;
      s.body.visible=joined;
      for(let j=0;j<s.pieces.length;j++)s.pieces[j].mesh.visible=!joined||j<i;
    }
  }
  updateMatrixWorld(force){
    super.updateMatrixWorld(force);
    // The passing train moves its entire parent. Check only the pair of local
    // matrices (car pivot and inverse pivot) so its convoy is independent.
    let first=this.cars.length;
    while(first){
      const c=this.cars[first-1];
      if(c.falling||!c.group.visible||!c.inner.visible||
         !frame.multiplyMatrices(c.group.matrix,c.inner.matrix).equals(identity))break;
      first--;
    }
    this.split(first);
  }
  dispose(){
    for(const c of this.cars)for(const m of c.shell)m.geometry.dispose();
    for(const s of this.strips)s.body.geometry.dispose();
  }
}
