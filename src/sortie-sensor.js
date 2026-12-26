import { G } from './core.js';

// In the airborne white-hot view the real, animated surfaces radiate in
// the regular world pass. A roof, truck or wall still wins the depth test.
// Each model family shares its finishes. Save each once and restore before
// any unrelated pass (including the strike monitor) sees it.
const previous=new Map();
const radiance=new WeakMap();
export function thermalActive(){
  const state=G.sortie?.f;
  return state?.phase==='active'&&state.infrared===true;
}

function emit(material,amount){
  if(!material?.emissive||previous.has(material)||material.transparent)return;
  let original=radiance.get(material);
  if(!original){original=material.emissive.clone();radiance.set(material,original);}
  previous.set(material,original.copy(material.emissive));
  material.emissive.setRGB(amount,amount,amount);
}
function warmPanel(o){
  if(!o.isMesh||o.isSkinnedMesh)return;
  const m=o.material;
  if(!m||m.transparent)return;
  // Avoid shared paint on buildings, wreckage, equipment and the deck.
  if(m.name==='vehicle shell'||m.name==='vehicle plate')emit(m,.362);
  else if(m.name==='vehicle metal'||o.name==='metal')emit(m,.883);
  else if(o.name==='coat')emit(m,.41);
}
export function renderThermal(r,scene,camera,s){
  try{
    for(const h of G.humans){
      if(h.hidden||h.removed||h.sit||!h.av?.mesh.visible)continue;
      emit(h.av.mesh.material,1.78);
    }
    for(const v of s.hostiles.active)if(v.active)v.group.traverseVisible(warmPanel);
    for(const v of s.transports)if(v.t>=0)v.group.traverseVisible(warmPanel);
    s.wing.helo?.group?.traverseVisible(warmPanel);
    r.render(scene,camera);
  }finally{
    for(const [m,original] of previous)m.emissive.copy(original);
    previous.clear();
  }
}
