// Short-range baked visibility stays on the moving panel, even if its
// neighbours leave the viewport. The live contact rays cover moving seams.
import { inflateSync } from 'three/examples/jsm/libs/fflate.module.js';
import { geometryKey } from './surface-key.js';
import { fleetVisibility } from './fleet-shade-data.js';

export function fleetSurfaces(root,visit,skip){
  const shared=new Set();
  root.traverse(o=>{
    const g=o.geometry,m=o.material;
    if(!o.isMesh||!g?.attributes.color||m?.transparent||o.name.startsWith('spall'))return;
    if(!m?.isMeshStandardMaterial&&o.name!=='cloth'&&o.name!=='cabin')return;
    if(m.name==='vehicle label'||o.name==='id')return;
    if(o.parent?.isLOD&&o.parent.levels[0].object!==o)return;
    const c=g.attributes.color;
    if(shared.has(c)||skip?.has(c))return;
    shared.add(c);
    const key=geometryKey(g);
    if(key)visit(o,key);
  });
}
const tinted=new WeakSet();
export function shadeFleet(root,id){
  const data=fleetVisibility[id];
  if(!data)return;
  let field,sky;
  fleetSurfaces(root,(o,key)=>{
    const g=o.geometry,c=g.attributes.color,start=data.offsets[key];
    if(start===undefined)return;
    field??=inflateSync(Uint8Array.from(atob(data.bytes),k=>k.charCodeAt(0)));
    const panel=g.attributes.panelMask;
    if(panel&&data.sky)sky??=inflateSync(Uint8Array.from(atob(data.sky),k=>k.charCodeAt(0)));
    if(start+c.count>field.length)return;
    for(let i=0;i<c.count;i++){
      const exposure=field[start+i]/255;
      const v=.21+.79*exposure;
      if(panel&&sky)panel.setXY(i,sky[start+i]/255,exposure);
      c.setXYZ(i,c.getX(i)*v,c.getY(i)*(.02+.98*v),c.getZ(i)*(.061+.939*v));
    }
    c.needsUpdate=true;
    if(panel)panel.needsUpdate=true;
    g.userData.contactShade=true;tinted.add(c);
  },tinted);
}
