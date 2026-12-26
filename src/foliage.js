// Instanced foliage shares a batch across adjacent track cells. All placements
// stay in the CPU mesh (for queries and overlap tests). Only the prefixes that
// intersect the eye or sun frustum are submitted in their respective passes.
import { THREE } from './core.js';

const eyePV=new THREE.Matrix4(),sunPV=new THREE.Matrix4(),local=new THREE.Matrix4();
const eye=new THREE.Frustum(),sun=new THREE.Frustum();
let shadows=false, frame=0;
export function prepareFoliage(camera,light){
  frame++;
  camera.updateMatrixWorld();
  eyePV.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  shadows=!!(light?.visible&&light.castShadow);
  if(shadows){
    light.updateWorldMatrix(true,false);light.target.updateWorldMatrix(true,false);
    light.shadow.updateMatrices(light);
    const c=light.shadow.camera;
    sunPV.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse);
  }
}

// Three updates these transforms before building either draw list. Project
// frusta into the planting frame so the train can move without rewriting
// individual matrices. A subsequent AO render shares the same camera.
export class FoliageGroup extends THREE.Group {
  constructor(){
    super();
    this.stamp=frame;
    this.batches=[];
  }
  updateMatrixWorld(force){
    super.updateMatrixWorld(force);
    if(this.stamp===frame)return;
    this.stamp=frame;
    for(let o=this;o;o=o.parent)if(!o.visible)return;
    eye.setFromProjectionMatrix(local.multiplyMatrices(eyePV,this.matrixWorld));
    if(shadows)sun.setFromProjectionMatrix(local.multiplyMatrices(sunPV,this.matrixWorld));
    this.submit();
  }
  submit(cull=true){
    for(const b of this.batches)b.begin(cull);
    this.gather();
    for(const b of this.batches)b.commit();
  }
}

// A conservative oriented-model AABB per placement. Include the maximum
// branch wind deflection as well as the leader of the distant impostor.
const scratch=new THREE.Box3();
export function placements(matrices,parts,margin=0) {
  const bounds=new THREE.Box3();
  for(const geo of parts){
    if(!geo.boundingBox)geo.computeBoundingBox();
    bounds.union(geo.boundingBox);
  }
  if(margin)bounds.expandByScalar(margin);
  return matrices.map(matrix=>{
    const {min,max}=scratch.copy(bounds).applyMatrix4(matrix);
    return {matrix,near:false, a:min.x,b:min.y,c:min.z,X:max.x,Y:max.y,Z:max.z};
  });
}
function intersects(o,frustum){
  const planes=frustum.planes;
  for(let i=0;i<6;i++){
    const p=planes[i],n=p.normal;
    const d=n.x*(n.x>0?o.X:o.a)+n.y*(n.y>0?o.Y:o.b)+n.z*(n.z>0?o.Z:o.c);
    if(d+p.constant<-.025)return false;
  }
  return true;
}

export class PlantBatch {
  constructor(parent,parts,capacity,order=0,casts=false){
    this.casts=casts;
    this.queues=[[],[],[],[]];
    this.sizes=new Uint32Array(4);
    this.live=[];
    this.meshes=parts.map(([geo,material,receive=false])=>{
      const m=new THREE.InstancedMesh(geo,material,capacity);
      m.count=0;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.castShadow=casts;m.receiveShadow=receive;
      m.renderOrder=order;m.frustumCulled=false;
      m.onBeforeRender=()=>{m.count=this.viewCount;};
      m.onBeforeShadow=()=>{m.count=this.lightCount;};
      m.onAfterShadow=m.onAfterRender=()=>{m.count=this.live.length;};
      parent.add(m);
      return m;
    });
    parent.batches.push(this);
  }
  begin(cull){this.cull=cull;this.sizes.fill(0);}
  add(o){
    const q=!this.cull?(this.casts?3:1):(intersects(o,eye)?1:0)|(this.casts&&shadows&&intersects(o,sun)?2:0);
    this.queues[q][this.sizes[q]++]=o;
  }
  addAll(objects){for(let i=0;i<objects.length;i++)this.add(objects[i]);}
  commit(){
    const sizes=this.sizes,live=this.live;
    // Shared, then the shorter exclusive list, then the other. One pass
    // draws an exact prefix and the other the union. No shadow can vanish
    // when its caster leaves the camera frustum.
    const first=sizes[1]<=sizes[2]?1:2;
    const total=sizes[3]+sizes[2]+sizes[1];
    const needed=total+sizes[0];
    if(needed>this.meshes[0].instanceMatrix.count){
      live.length=0;
      const size=THREE.MathUtils.ceilPowerOfTwo(needed);
      for(const m of this.meshes){
        m.dispose();
        m.instanceMatrix=new THREE.InstancedBufferAttribute(new Float32Array(size*16),16).setUsage(THREE.DynamicDrawUsage);
      }
    }
    this.viewCount=first===1?sizes[3]+sizes[1]:total;
    this.lightCount=first===2?sizes[3]+sizes[2]:total;
    let index=0,lo=Infinity,hi=0;
    for(let i=0;i<4;i++){
      const slot=i===0?3:i===1?first:i===2?3-first:0;
      const queue=this.queues[slot],n=sizes[slot];
      queue.length=n;
      for(let j=0;j<n;j++,index++){
        const item=queue[j];
        if(live[index]===item)continue;
        lo=Math.min(lo,index);hi=index+1;live[index]=item;
        for(const mesh of this.meshes)mesh.setMatrixAt(index,item.matrix);
      }
    }
    live.length=index;
    for(const mesh of this.meshes){
      mesh.count=index;mesh.visible=total>0;
      if(hi>lo){
        const attr=mesh.instanceMatrix;
        // Several visibility changes can precede an upload while this
        // complete batch is hidden. Cover the union with one buffer update.
        if(attr.updateRanges.length){
          const q=attr.updateRanges[0];
          lo=Math.min(lo,q.start/16);hi=Math.max(hi,(q.start+q.count)/16);
          attr.clearUpdateRanges();
        }
        attr.addUpdateRange(lo*16,(hi-lo)*16);
        attr.needsUpdate=true;
      }
    }
  }
}
