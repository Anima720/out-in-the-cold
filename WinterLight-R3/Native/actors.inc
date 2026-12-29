// R3 • Keep all locomotion, shots, contacts and face timing on the original
// R2 skeleton. The extra palette is only attached while a close-up is drawn.
import {mergeGeometries as actorMerge} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {rings as actorRings, cord as actorCord, sew as actorSew, badge as actorBadge} from './kit.js';
import {FieldBuilder as ActorBuilder, fieldColours as actorSnow} from './soldier-field.js';
import {colors as actorColors} from './soldier-kit.js';
import {winterCoatSurface} from './rescue-gear.js';

const winterActors = (()=>{
  const T=THREE, vec=(...xyz)=>new T.Vector3(...xyz), mat=()=>new T.Matrix4();
  const {sin,cos,PI,abs,exp,min,max}=Math, tau=PI*2, mixed=(a,b,t)=>a+(b-a)*t;
  const shapes=new WeakMap(), sets=new WeakMap(), hands=new Map();
  /*portrait*/
  /*gloves*/
  /*outfit*/
  /*motion*/
  function build(av,cloth,palette,watch,base,baseKit){
    let body=shapes.get(base);
    if(!body){
      body=sculpt(base,av.model.name,!!cloth);
      shapes.set(base,body);
    }
    if(!cloth)return {body};
    let kit=sets.get(baseKit);
    if(!kit){
      const item=gear(av,palette,watch);
      const bare=!av.crew&&(palette==='pr'||palette==='yu'||palette==='kr');
      const key=bare?'bare':av.crew?'work':palette==='ru'||palette==='jg'?'dark':'khaki';
      if(!hands.has(key))hands.set(key,draftGloves(key));
      const parts=[item,hands.get(key)];
      if(palette!=='kr')parts.unshift(scarfCarrier(baseKit,palette));
      kit=actorMerge(parts,false);
      if(!kit)throw Error('R3 incompatible clothing attributes');
      kit.boundingSphere=baseKit.boundingSphere;
      kit.name='R3 winter kit '+av.model.name+' / '+palette;
      sets.set(baseKit,kit);
    }
    return {body,kit};
  }
  function install(av,palette,watch,name){
    const mesh=av.mesh,base=mesh.geometry,original=mesh.skeleton;
    // The civilian captain is the one original uniform with no kit child.
    // His close layer is invisible until the lens can resolve bare fingers.
    const civil=palette==='kr'&&!mesh.children.length;
    if(civil){
      const am=new T.SkinnedMesh(base,kitMaterial(false,false));
      am.bind(original,mat());am.visible=false;
      am.boundingSphere=mesh.boundingSphere;am.castShadow=am.receiveShadow=true;
      mesh.add(am);
    }
    const cloth=mesh.children[0],baseKit=av.clothing?.near||cloth?.geometry;
    let near=false,render=null,variants=null;
    const remove=av.dispose;
    av.dispose=()=>{if(render)render.dispose();remove()};
    av.portrait=(h,camera,zoom)=>{
      // Metered against the gameplay lens, including optical magnification.
      // Hysteresis avoids reattaching skins while running past a teammate.
      const distance=mesh.position.distanceToSquared(camera.position)*zoom*zoom;
      const threshold=G.quality==='high'?5.5:G.quality==='low'?2.75:4.35;
      const close=distance<threshold*threshold*(near?1.48:1);
      if(close){
        if(!variants)variants=build(av,cloth,palette,watch,base,baseKit);
        if(!near){
          near=true;
          mesh.geometry=variants.body;
          if(cloth){
            if(!render)render=handRig(original);
            mesh.skeleton=cloth.skeleton=render;
            cloth.geometry=variants.kit;
            if(civil)cloth.visible=true;
          }
        }
        if(render){
          for(let i=20;i<original.bones.length;i++)render.boneInverses[i]=original.boneInverses[i];
          expression(render,av,h);
          poseGloves(render,h,av);
        }
        return true;
      }
      if(near){
        mesh.geometry=base;
        mesh.skeleton=original;
        if(cloth){
          cloth.geometry=av.clothing?.base||baseKit;
          cloth.skeleton=original;
          if(civil)cloth.visible=false;
        }
        near=false;
      }
      return false;
    };
  }
  return {install,sculpt};
})();
export const winterPilotHead=(g,name)=>winterActors.sculpt(g,name,false);
