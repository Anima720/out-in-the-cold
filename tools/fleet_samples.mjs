// Build the same cached vehicle meshes as the game. Only the canvas
// rasterizer is stubbed. Visibility uses positions, normals and indices.
import { aircraftKit } from '../src/wing-kit.js';
import { buildJet,buildGunship } from '../src/wing-aircraft.js';
import { THREE as T } from '../src/core.js';
import { readFileSync } from 'node:fs';
import { initAvatars } from '../src/avatars.js';
import { carrier } from '../src/carrier.js';
import { roadRig } from '../src/motor-vehicles.js';
import { runWheels } from '../src/motor-kit.js';
import { buildHindHeli,buildTransportHeli,buildRescueHeli } from '../src/rotorcraft.js';

export function fleetSamples(){
  const image=(w,h)=>({data:new Uint8ClampedArray(4*w*h)});
  const ctx=new Proxy({
    createImageData:image,getImageData:(x,y,w,h)=>image(w,h),measureText:()=>({width:120})
  },{get:(o,k)=>k in o?o[k]:(()=>({addColorStop(){}}))});
  globalThis.document={createElement:()=>({getContext:()=>ctx})};
  // The rescue pilots wear different helmets with the full avatar set.
  const data=n=>readFileSync(new URL('../assets/'+n,import.meta.url),'utf8');
  globalThis.Image=class{};
  globalThis.window={__AV:Object.fromEntries(['mm01','mm03','mm04'].map(n=>
    [n,{mesh:data('avatars/'+n+'.json')}])),__AVANIM:JSON.parse(data('motion/anims.json'))};
  initAvatars();
  const btr=carrier();
  runWheels(btr,0,0);
  const kit=aircraftKit(),wing={};
  for(const aircraft of [buildJet(kit),buildJet(kit,{gear:true}),buildGunship(kit)]){
    for(const mesh of aircraft.root.children){
      const id=mesh.userData.airframe;
      if(!id)continue;
      wing[id]??=new T.Group();
      wing[id].add(mesh.clone(false));
    }
  }
  return {...wing,btr:btr.group,truck:roadRig('truck').group,mine:roadRig('mine').group,
    suv:roadRig('suv').group,hind:buildHindHeli(),transport:buildTransportHeli(),rescue:buildRescueHeli().g};
}
