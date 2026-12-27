// Resting contact along rails, screw heads, guide channels and the inside
// of handguards. The depth pass still follows moving parts at runtime.
import { inflateSync } from 'three/examples/jsm/libs/fflate.module.js';
import { weaponVisibility } from './weapon-shade-data.js';

const tinted=new WeakSet();
// Include geometry, not Three IDs (which depend on load order). Ignore
// sub-micron differences from different engines' trig implementations.
export function geometryKey(g){
  const p=g?.attributes.position;
  if(!p||!g.attributes.color||g.morphAttributes.position||p.count<18)return null;
  let h=733;
  const stride=Math.max(1,Math.floor(p.count/127));
  for(let i=0;i<p.count;i+=stride)for(let j=0;j<3;j++)
    h=Math.imul(h^Math.round(p.array[i*3+j]*100000),16777619);
  return p.count+'.'+(h>>>0).toString(36);
}
export function shadeWeapon(root,id){
  const item=weaponVisibility[id];
  if(!item)return 0;
  const block=inflateSync(Uint8Array.from(atob(item.bytes),c=>c.charCodeAt(0)));
  let count=0;
  root.traverse(o=>{
    const g=o.geometry;
    if(!o.isMesh||!g||tinted.has(g)||!o.material?.isMeshStandardMaterial||o.material.transparent)return;
    const at=item.offsets[geometryKey(g)];
    if(at===undefined)return;
    // The same mag mesh is instanced as a fresh one during reload.
    // Tint each shared attribute only once.
    const c=g.attributes.color;
    if(at+c.count>block.length||tinted.has(c))return;
    tinted.add(c);tinted.add(g);
    for(let i=0;i<c.count;i++){
      const vis=.106+.894*block[at+i]/255;
      c.setXYZ(i,c.getX(i)*vis,c.getY(i)*vis,c.getZ(i)*(.027+.973*vis));
    }
    g.userData.contactShade=true;
    c.needsUpdate=true;
    count+=c.count;
  });
  return count;
}
