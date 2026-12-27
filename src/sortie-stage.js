// The first operator should never pay for geometry, texture upload or shader
// linking during a live attack. Resources belong to one station, not a flight.
import { G, THREE as T } from './core.js';
import { makeAvatar } from './avatars.js';
import { primeDetail } from './actor-detail.js';
import { HR } from './humans.js';
import { bikeRig } from './relief-bike.js';
import { standbyLift } from './relief-flight.js';
import { crossingClouds } from './watch-clouds.js';
import { roadRig } from './motor-vehicles.js';
import { carrier } from './carrier.js';
import { releaseRig } from './motor-kit.js';
import { buildHindHeli } from './rotorcraft.js';
import { createCockpit } from './sortie-cockpit.js';
import { buildSortieHorizon } from './sortie-horizon.js';
import { readyFlight } from './sortie-flight.js';

export function airStage(){
  const landscape=new T.Group();
  landscape.name='Station • air operations';
  let cockpit,horizon,prepared=false,submitted=false,disposed=false;
  let lift,clouds,vehicles=[],beam;
  const precache=[
    ()=>bikeRig(),()=>roadRig('suv'),()=>roadRig('truck'),()=>carrier(),
    ()=>({group:buildHindHeli()})
  ];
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
    if(!clouds){
      clouds=crossingClouds(9,G.renderQuality||'medium');
      clouds.compile(r);
      return '准备穿云交接';
    }
    if(!lift){lift=standbyLift();return '检查运输直升机';}
    if(precache.length){vehicles.push(precache.shift()());return '准备车队和装甲车辆';}
    return '';
  }
  function traverse(visit){
    // The first wave has no live actors at stage time. Include both
    // factions and the instanced arm variant without spawning a soldier.
    for(const [variant,team,name] of [[0,'ru',''],[1,'ru',''],[2,'ru',''],['jugg','jg',''],
      [1,'us','雪隼1号'],[2,'us','雪隼2号'],[0,'us','雪隼3号']]){
      const sample=makeAvatar(variant,team,name);
      if(sample){
        try{primeDetail(sample);sample.mesh.traverse(visit);}finally{sample.dispose();}
      }
    }
    for(const mesh of HR.f.ru.weapons)visit(mesh);
    beam??=new T.Mesh(new T.CylinderGeometry(1,1,1,6),new T.MeshBasicMaterial({toneMapped:false}));
    visit(beam);
    for(const v of vehicles)v.group.traverse(visit);
    landscape.traverse(visit);
    lift?.traverse(visit);
  }
  function releaseVehicles(){
    for(const v of vehicles)if(v.wheels)releaseRig(v);
    vehicles.length=0;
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
      clouds?.submit(r);
      releaseVehicles();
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
    if(beam){beam.geometry.dispose();beam.material.dispose();beam=null;}
    horizon?.dispose();cockpit?.dispose();clouds?.dispose();lift?.dispose();
    releaseVehicles();
    horizon=cockpit=null;
  }
  return {prepare,traverse,submit,landscape,attach,detach,dispose,get lift(){return lift;},get clouds(){return clouds;}};
}
