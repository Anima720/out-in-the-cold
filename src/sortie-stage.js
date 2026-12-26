// The first operator should never pay for geometry, texture upload or shader
// linking during a live attack. Resources belong to one station, not a flight.
import { THREE as T } from './core.js';
import { createCockpit } from './sortie-cockpit.js';
import { buildSortieHorizon } from './sortie-horizon.js';
import { readyFlight } from './sortie-flight.js';

export function airStage(){
  const landscape=new T.Group();
  landscape.name='Station • air operations';
  let cockpit,horizon,prepared=false,submitted=false,disposed=false;
  function loadCockpit(){return cockpit??=createCockpit();}
  function loadHorizon(){return horizon??=buildSortieHorizon(landscape);}
  function prepare(r){
    if(disposed)return '';
    if(!prepared){
      prepared=true;
      loadCockpit().compile(r);
      return '准备飞行仪表';
    }
    if(!horizon){loadHorizon();return '生成雷达站周边地形';}
    return '';
  }
  function submit(r){
    if(!prepared||submitted||disposed)return;
    submitted=true;
    const box=r.getScissor(new T.Vector4()),show=r.getScissorTest(),rt=r.getRenderTarget();
    try{
      // WebGL links some variants only at the first draw. A one-pixel scissor
      // gets a full geometry upload without drawing an aircraft over the menu.
      r.setRenderTarget(null);
      r.setScissorTest(true);r.setScissor(0,0,1,1);
      cockpit.render(r,readyFlight());
    }finally{
      r.setScissor(box);r.setScissorTest(show);r.setRenderTarget(rt);
    }
  }
  function attach(root,fly){
    if(disposed)throw Error('Invalid air station');
    const view=loadHorizon();
    root.add(landscape);
    return {cockpit:fly?loadCockpit():null,horizon:view};
  }
  function detach(){landscape.removeFromParent();}
  function dispose(){
    if(disposed)return;
    disposed=true;detach();
    horizon?.dispose();cockpit?.dispose();
    horizon=cockpit=null;
  }
  return {prepare,submit,landscape,attach,detach,dispose};
}
