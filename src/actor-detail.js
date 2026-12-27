import { G,THREE } from './core.js';
import { actorIndices } from './actor-indices.js';

// Change triangle connectivity only. All levels retain the original skin,
// joint pose, colours, UVs, material and bounds. Pick level by angular size
// at the current optical zoom, regardless of dynamic resolution.
const cache=new WeakMap(),actors=new WeakMap();
function decode(src){
  if(Uint8Array.fromBase64)return new Uint16Array(Uint8Array.fromBase64(src).buffer);
  const bin=atob(src),bytes=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
  return new Uint16Array(bytes.buffer);
}
function makeViews(g,data){
  const full=g.index.array,far=decode(data.distant),caster=decode(data.shadow);
  const packed=new Uint16Array(full.length+far.length+caster.length);
  packed.set(full);packed.set(far,full.length);packed.set(caster,full.length+far.length);
  const index=new THREE.BufferAttribute(packed,1);
  function range(start,count){
    const view=new THREE.BufferGeometry();
    for(const [k,v] of Object.entries(g.attributes))view.setAttribute(k,v);
    view.setIndex(index);view.setDrawRange(start,count);
    return view;
  }
  const near=range(0,full.length),distant=range(full.length,far.length);
  function shadow(r,o,c,l,geo){
    if(geo===near||geo===distant)geo.setDrawRange(full.length+far.length,caster.length);
  }
  function restore(r,o,c,l,geo){
    if(geo===near)near.setDrawRange(0,full.length);
    if(geo===distant)distant.setDrawRange(full.length,far.length);
  }
  return {near,distant,shadow,restore};
}
function prepare(av){
  const {model,mesh}=av,base=model.g,entry=actorIndices[model.name];
  // Workers have a separate face mesh. Named heroes and alternate rigs
  // always retain their own geometry, including all facial animation.
  if(!entry||mesh.geometry!==base||av.crew||!base.index||
      entry.count!==base.attributes.position.count||entry.full!==base.index.count)return null;
  if(!cache.has(base))cache.set(base,makeViews(base,entry));
  const views=cache.get(base);
  mesh.onBeforeShadow=views.shadow;mesh.onAfterShadow=views.restore;
  return views;
}
// For detached preflight samples. Match the connectivity used on the
// first active frame so we don't rebuild an index when a squad arrives.
export function primeDetail(av){
  if(G.quality!=='high'){
    const views=prepare(av);
    if(views)av.mesh.geometry=views.distant;
  }
}

export function updateActorDetail(camera){
  const full=G.quality==='high'||G.state!=='play';
  const zoom=1.37638192/camera.projectionMatrix.elements[5];
  for(const h of G.humans){
    const av=h.av;
    if(!av?.mesh.visible)continue;
    if(av.clothing){
      const {near,mid,base}=av.clothing,layer=av.mesh.children[0];
      if(G.quality==='high'){
        const cutoff=layer.geometry===near?12.7:10;
        const d=av.mesh.position.distanceToSquared(camera.position)*zoom*zoom;
        layer.geometry=d<cutoff*cutoff?near:mid;
      }else layer.geometry=base;
    }
    // Full geometry needs no reduced index arrays. Only restore actors
    // that actually used one before a quality change or a camera cut.
    if(full){
      const views=actors.get(av);
      if(views&&(av.mesh.geometry===views.distant||av.mesh.geometry===views.near))av.mesh.geometry=av.model.g;
      continue;
    }
    if(!actors.has(av))actors.set(av,prepare(av));
    const views=actors.get(av);
    if(!views)continue;
    const mesh=av.mesh;
    const threshold=mesh.geometry===views.distant?12:15;
    mesh.geometry=mesh.position.distanceToSquared(camera.position)*zoom*zoom>threshold*threshold
      ?views.distant:views.near;
  }
}
