// A foreground pass for the playable carrier aircraft. It owns a private
// camera, lights and surfaces. No campaign camera, clocks or post state.
import { THREE as T, clamp } from './core.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { aircraftKit } from './wing-kit.js';
import { displays } from './sortie-cockpit-displays.js';
import { stencilKit, panel } from './sortie-cockpit-panel.js';
import { shell } from './sortie-cockpit-shell.js';
import { controls } from './sortie-cockpit-controls.js';

const defaults={
  dt:0,time:0,left:0,speed:0,alt:0,heading:0,pitch:0,bank:0,throttle:0,g:1,stickX:0,stickY:0,
  gun:0,rockets:0,bombs:0,weapon:0,targetX:0,targetY:0,contacts:[],hits:0,heat:0,zoom:1,flash:0
};

// The face plates never move relative to the tub. Bake only those meshes
// into shared draw calls; preserve the actual pivots of all servos, lamp
// faces and pilot controls. This runs once, outside the render loop.
function combinePanels(kit,tub){
  const keys=new Set(['coat','rubber','metal','lit','etched legends']);
  const sets=new Map();
  for(const node of [tub,...tub.children]){
    if(node!==tub&&(!node.isGroup||node.name==='stick gimbal'||node.name==='throttle quadrant'))continue;
    node.updateMatrix();
    for(const m of node.children){
      if(!m.isMesh||!keys.has(m.name))continue;
      if(!sets.has(m.name))sets.set(m.name,[]);
      m.geometry.applyMatrix4(node.matrix);
      sets.get(m.name).push(m);
    }
  }
  for(const [key,items] of sets){
    const geometry=kit.own(mergeGeometries(items.map(m=>m.geometry)));
    const m=new T.Mesh(geometry,kit.mats[key]);
    m.name='panel '+key;tub.add(m);
    for(const part of items)part.removeFromParent();
  }
}

export function createCockpit(){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(78,16/9,.016,4.5);
  const size=new T.Vector2(),body=new T.Group(),kit=aircraftKit();
  scene.name='27 • naval strike cockpit';body.name='instrument tub';
  camera.name='pilot eye';scene.add(body);
  kit.spray.repeat.set(4.61,4.61);
  kit.mats.coat.metalness=.211;kit.mats.coat.roughness=.569;
  kit.mats.coat.emissive.setHex(0x0d171d);
  kit.mats.rubber.emissive.setHex(0x091115);
  kit.mats.metal.metalness=.398;
  kit.mats.lit.color.setRGB(1.94,2.28,2.08);
  const label=stencilKit(kit),refresh=displays(kit,scene),structure=shell(kit,scene,body,label);
  const instruments=panel(kit,body,label),actuate=controls(kit,body,label);
  combinePanels(kit,body);
  // Keep the instrument tops below the bomb sight. The pilot can see
  // nearly 15° below the boresight before the coaming cuts off the view.
  body.scale.y=.91;
  body.position.set(0,-.107,-.051);
  const fill=new T.HemisphereLight(0xcbe6ed,0x536571,1.72);
  const sun=new T.DirectionalLight(0xffddac,2.374);
  const bounce=new T.DirectionalLight(0x76c3d7,1.337);
  bounce.position.set(-.737,-.484,.66);
  scene.add(fill,sun,bounce);
  const d={};
  let disposed=false;
  function render(renderer,data){
    if(disposed)return;
    Object.assign(d,defaults,data);
    d.contacts=d.contacts||defaults.contacts;
    renderer.getSize(size);
    const a=clamp(size.x/Math.max(1,size.y),.32,3.7);
    if(camera.aspect!==a){camera.aspect=a;camera.updateProjectionMatrix();}
    // In portrait the two data tapes occupy more of the available width
    // so the speed and altitude digits remain readable.
    const f=Math.min(a*.99,clamp(a*.68+Math.max(0,.86-a)*.54,.35,1));
    body.scale.x=.918*clamp(a/1.596,.385,1.123);
    structure(d,a,f);instruments(d);actuate(d);refresh(d,f,a);
    // The sun moves through the canopy as the aircraft turns. The faint
    // blue footwell light stays fixed to the instrument tub.
    const azimuth=d.heading*Math.PI/180+.591;
    const x=Math.sin(azimuth),y=.92-.375*d.pitch;
    const cs=Math.cos(d.bank),sn=Math.sin(d.bank);
    sun.position.set(x*cs-y*sn,x*sn+y*cs,.665+.193*Math.cos(azimuth));
    sun.intensity=1.88+.58*Math.cos(azimuth)+1.84*clamp(d.flash,0,1);
    const auto=renderer.autoClear,tone=renderer.toneMapping,exposure=renderer.toneMappingExposure;
    try{
      renderer.autoClear=false;
      renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.014;
      renderer.clearDepth();renderer.render(scene,camera);
    }finally{
      renderer.autoClear=auto;
      renderer.toneMapping=tone;renderer.toneMappingExposure=exposure;
    }
  }
  function dispose(){
    if(disposed)return;
    disposed=true;scene.clear();kit.dispose();
    d.contacts=null;
  }
  function compile(r){
    if(disposed)return;
    const old=r.toneMapping,target=r.getRenderTarget();
    try{
      r.toneMapping=T.ACESFilmicToneMapping;r.setRenderTarget(null);r.compile(scene,camera);
    }finally{r.toneMapping=old;r.setRenderTarget(target);}
  }
  return {compile,render,dispose};
}
