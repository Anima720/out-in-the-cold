// r.compile links the shaders. It doesn't transfer geometry or submit a draw
// on the device. Exercise stowed arms, character types and incoming vehicles
// off screen, in their real fog / light setup, without adding a gameplay actor.
import { THREE as T } from './core.js';

export function uploadSet(source,camera){
  const pending=new Set(),lights=[];
  const scene=new T.Scene();
  scene.environment=source.environment;
  scene.environmentIntensity=source.environmentIntensity;
  scene.fog=source.fog;
  scene.matrixWorldAutoUpdate=false;
  source.traverseVisible(o=>{if(o.isLight)lights.push(o);});
  function add(o){
    if(o?.geometry&&o.material)pending.add(o);
  }
  function submit(r,target){
    if(!pending.size)return;
    const shadows=r.shadowMap;
    const auto=shadows.autoUpdate,need=shadows.needsUpdate,clear=r.autoClear;
    const rt=r.getRenderTarget(),scissor=r.getScissor(new T.Vector4()),test=r.getScissorTest();
    const restored=[],counts=[];
    try{
      scene.children.push(...lights);
      for(const o of pending){
        // Use the actual object: Three keys its VAOs and instanced attributes
        // by geometry and instance, and owns disposal hooks on those objects.
        restored.push([o,o.visible,o.frustumCulled,o.children,o.skeleton?.boneTexture]);
        o.visible=true;o.frustumCulled=false;o.children=[];
        // Empty pools usually issue no draw. The first real tracer, decal
        // or boot print would otherwise be the driver's first use of the
        // instance layout (even though the shader has already linked).
        const g=o.geometry;
        for(const [item,key] of [[o,'count'],[g,'instanceCount'],[g.drawRange,'count']]){
          if(item?.[key]!==0)continue;
          const n=item===g.drawRange?Math.min(3,(g.index||g.attributes.position)?.count||0):1;
          if(!n)continue;
          counts.push([item,key]);item[key]=n;
        }
        scene.children.push(o);
      }
      shadows.autoUpdate=shadows.needsUpdate=false;
      r.setRenderTarget(target);
      r.setScissor(0,0,1,1);
      r.setScissorTest(true);
      r.autoClear=false;
      r.render(scene,camera);
    }finally{
      for(const [o,show,cull,children,before] of restored){
        o.visible=show;o.frustumCulled=cull;o.children=children;
        // A detached sample's skeleton was disposed after its compile
        // traversal. Retire only the palette allocated for this trial.
        if(o.isSkinnedMesh&&!before&&!o.parent&&o.skeleton?.boneTexture)o.skeleton.dispose();
      }
      for(const [item,key] of counts)item[key]=0;
      scene.children.length=0;
      pending.clear();
      shadows.autoUpdate=auto;shadows.needsUpdate=need;
      r.autoClear=clear;
      r.setScissor(scissor);r.setScissorTest(test);r.setRenderTarget(rt);
    }
  }
  return {add,submit};
}
