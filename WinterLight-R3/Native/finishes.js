// Asset bindings for R2 materials assembled at level creation. A shader
// descriptor is never submitted to WebGL. onBeforeCompile here only reveals
// the author's own mask textures and live handles for the native materials.
import {G} from './core.js';
const sources=new WeakMap();
const terrain=/sortie-snow-2|snowfield4|northRidgeSnow|northYardSnow|station-lamps|relay-night-road|\|foxhole|\|terrain-horizon|\|depot-|tyres and tracks 1/;
const landTextures=['shale','glacier','canopyShade','siteMask','driftPattern','crustN','trackBed','snowField','taiga','depotMask','horizonField','traffic','rime'];
const landParameters=['siteRect','trackRect','taigaView','horizonRange'];
const landMoving=['crystals','snowSun','rakingLight','spillPower','poolLight','shattered'];
const value=x=>typeof x==='number'?x:x?.toArray?x.toArray():Array.isArray(x)?x.map(value):x;
const vector=(u,names)=>names.map(k=>Number(!!u[k]));
// Four detail slots are enough for the most elaborate operations building.
// Their row orientation is carried by the source rather than assumed from UVs.
const industry=[
 ['relayConcrete5','relayMask','winterWear','roofSlush','roofCrystals'],
 ['relaySteel1','winterWear'],
 ['relay-reflectors','winterWear'],
 ['relay-reflector-v1'],
 ['mine-dispatch-lining','oxide','dustField'],
 ['Rolling stock yard | site finish 2','pitting'],
 ['-woven-2','wovenIce','bagPrint'],
 ['|enamel','maintenance'],
 ['pintle aged nickel','scores'],
 ['faulted-quarry-v1','windNoise','strataMap','strataNormal'],
 ['wing-bridge'],
 ['carrier panels 2','grainField'],
 ['wing-launch-glass'],
 ['wing-pilot-glass'],
 ['polar-glass'],
 ['wing-canopy']
];
function probeMaterials(m){
 const probe={vertexShader:'',fragmentShader:'',uniforms:{},defines:{}};
 m.onBeforeCompile(probe,G.renderer);
 return probe.uniforms;
}
function metalwork(m,v,bank,signature){
 const i=industry.findIndex(x=>signature.includes(x[0]));
 if(i<0)return;
 const u=probeMaterials(m);
 const pal=v.pal||={},map=v.aux||={};
 const flip=[0,0,0,0],linear=[0,0,0,0];
 v.works=true;
 pal.workType=i+1;
 pal.airframe=signature.includes('polar-skin')?1:signature.includes('weathered-flight-skin')?2:0;
 pal.openAir=Number(signature.includes('field-woven')||signature.includes('|enamel1'));
 for(const [index,key] of industry[i].slice(1).entries()){
  const t=u[key].value;
  map['layer'+index]=bank.texture(t);
  flip[index]=Number(!!t.flipY);
  linear[index]=Number(t.colorSpace==='srgb');
 }
 pal.layerFlip=flip;pal.layerColor=linear;
 if(u.relayRect)pal.relayRect=value(u.relayRect.value);
 const active=[];
 for(const k of ['relayPower','watchNight','roadSnow'])if(u[k])active.push([k,u[k]]);
 if(active.length)sources.set(m,active);
}
export function captureFinish(m,v,bank){
 if(!Object.prototype.hasOwnProperty.call(m,'customProgramCacheKey'))return;
 const signature=m.customProgramCacheKey();
 if(__WINTER_QA__)v.family=signature.length<145?signature:signature.slice(-79);
 if(!terrain.test(signature))return metalwork(m,v,bank,signature);
 const u=probeMaterials(m);
 const active=[];
 v.land=true;
 v.basin=signature==='sortie-snow-2';
 const constants=v.pal||={};
 const map=v.aux||={};
 for(const key of landTextures)if(u[key])map[key]=bank.texture(u[key].value);
 for(const key of landParameters)if(u[key])constants[key]=value(u[key].value);
 constants.landLayers=vector(u,['snowField','siteMask','trackBed','taiga']);
 constants.landExtra=[+!!u.horizonField,+signature.includes('|foxhole'),+!!u.traffic,+!!u.poolLight];
 constants.depotLayer=signature.includes('depot-pit')?1:signature.includes('depot-slab')?2:signature.includes('depot-snow')?3:0;
 for(const k of landMoving)if(u[k])active.push([k,u[k]]);
 if(active.length)sources.set(m,active);
 else sources.delete(m);
}
export function animateFinish(m,id,bank){
 const active=sources.get(m);
 if(!active||bank.weather[id])return;
 const out=bank.weather[id]={};
 for(const [name,u] of active)out[name]=value(u.value);
}
// The fixture, simulation, lens flare, receiving-surface mask and light share
// the original circuit. The unique negative IDs cannot collide with scene nodes.
export function stationSpots(view,grid){
 if(!grid?.power.value)return;
 for(let i=0;i<grid.heads.length;i++){
  if(!grid.pools.value[i].w)continue;
  const [at,to,axis,r]=grid.heads[i];
  const d=at.distanceTo(to),extent=Math.atan2(r+.39,d);
  view.lights.push([-1001-i,4,...at.toArray(),1,.635,.338,d*d*1.36*grid.power.value,1.84*d,...to.toArray(),extent,.53,0,0,0,0]);
 }
}
