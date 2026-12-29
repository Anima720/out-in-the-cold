// Run in the existing, sandboxed mission VM. All mesh/pose commands go to
// RenderingServer. This file never draws a 3D frame or sends canvas pixels.
import {G,THREE as T} from './core.js';
import {boot,clearSnow} from './impressions.js';
import {defaults} from './desktop.js';
import {W} from './world.js';
import {gorge} from './physics.js';
import {wlDeskComputer} from './cave.js';
import {wlDeskRadio} from './signals.js';
import {P} from './player.js';
import {WP} from './weapon.js';
import {fabricMaps} from './fabric.js';
import {armMaterial} from './carried-arms.js';
import {armBounds} from './arm-bounds.js';
import {fieldGeometry,eachMiddle} from './field-geometry.js';
import {D} from './director.js';
import {prefs} from './preferences.js';
import {FIN} from './finale.js';
import {gearUniforms,setHandLens} from './optic-contact.js';
import {worldFocus,openingFocus} from './focus.js';
import {setLongGlass} from './long-glass.js';
import {thermalActive,renderThermal} from './sortie-sensor.js';
import {lightCanopy} from './trees.js';
import {prepareFoliage} from './foliage.js';
import {updateActorDetail} from './actor-detail.js';
import {placeRange} from './alpine.js';
import {placeSun} from './sunlight.js';
import {GeometryBank} from './unpack.js';
let wire=null,connected=false;
const send=(k,m,v)=>{
 if(!connected)return window.winterHost.send(k,JSON.stringify(m),v?.buffer??null);
 if(wire.readyState!==WebSocket.OPEN)return;
 if(__WINTER_QA__&&k===3&&window.winterInspect)m.ret=Date.now();
 const data=v?.byteLength>0;
 wire.send(String.fromCharCode((data?65:97)+k)+JSON.stringify(m));
 if(data)wire.send(v);
};
const bank=new GeometryBank(send);
const glass={ocular:{value:new T.Vector4()},glints:{value:new T.Vector4()}};
const gearLens=gearUniforms();
const film={scenePixels:{value:new T.Vector2()},aperture:{value:new T.Vector4()}};
let draw=null,serial=0,layers=[],stage='',photo=null,diagnostic={},deck=0,radio=0;
let pointer=null, inBackground=false, interrupted=false;
Object.defineProperty(document,'pointerLockElement',{get:()=>pointer});
document.exitPointerLock=()=>{if(pointer){pointer=null;queueMicrotask(()=>document.dispatchEvent(new Event('pointerlockchange')))}};
HTMLCanvasElement.prototype.requestPointerLock=function(){
 pointer=this;queueMicrotask(()=>document.dispatchEvent(new Event('pointerlockchange')));return Promise.resolve()
};
Object.defineProperty(document,'hidden',{get:()=>inBackground});
Object.defineProperty(document,'visibilityState',{get:()=>inBackground?'hidden':'visible'});
window.addEventListener('error',ev=>send(0,{warn:ev.message+' '+(ev.error?.stack||'').slice(0,900)}));
window.addEventListener('unhandledrejection',ev=>send(0,{warn:String(ev.reason?.stack??ev.reason).slice(0,1024)}));
const keymap={Space:' ',Escape:'Escape',Enter:'Enter',Tab:'Tab',Backquote:'`'};
function deliver(o){
 if(o.motion&&pointer)window.dispatchEvent(new MouseEvent('mousemove',{movementX:o.motion[0],movementY:o.motion[1],bubbles:true}));
 if(o.pointer)for(const [down,button,x,y,delta] of o.pointer){
  const target=pointer||document.elementFromPoint(x,y)||document.getElementById('view');
  const args={button,buttons:down?(button===0?1:2):0,clientX:x,clientY:y,bubbles:true,cancelable:true};
  if(delta)target.dispatchEvent(new WheelEvent('wheel',{...args,deltaY:delta}));
  else target.dispatchEvent(new MouseEvent(down?'mousedown':'mouseup',args));
 }
 if(o.key)for(const [code,down,repeat,shift,ctrl,alt] of o.key){
  const key=keymap[code]??(code.startsWith('Key')?(shift?code.slice(3):code.slice(3).toLowerCase()):code.replace(/^(Digit|Numpad)/,'').replace(/^(Shift|Control|Alt)(Left|Right)$/,'$1'));
  const tgt=document.activeElement||document.body;
  const ev=new KeyboardEvent(down?'keydown':'keyup',{key,code,bubbles:true,cancelable:true,repeat,shiftKey:shift,ctrlKey:ctrl,altKey:alt});
  if(tgt.dispatchEvent(ev)&&down&&!pointer)defaults(tgt,ev);
 }
 if(o.blur&&!inBackground){
  inBackground=true;
  window.dispatchEvent(new Event('blur'));document.exitPointerLock();
  document.dispatchEvent(new Event('visibilitychange'));
 }
 if(o.focus&&inBackground){
  inBackground=false;
  window.dispatchEvent(new Event('focus'));
  document.dispatchEvent(new Event('visibilitychange'));
 }
 if(__WINTER_QA__&&o.diagnostic&&window.winterQA)window.winterQA(o.diagnostic);
 if(o.photo)document.dispatchEvent(new CustomEvent('wl-photo',{detail:o.photo}));
 if(!o.tick||!draw)return;
 G.nativeMeter=o.meter;serial=o.tick;layers=[];photo=null;stage='';bank.begin();
 try{
  film.aperture.value.set(0,0,0,0);film.scenePixels.value.set(innerWidth,innerHeight);
  const workBegin=performance.now(),stepStart=Date.now();
  draw(workBegin);
  if(WP.scoped)setLongGlass(glass,WP,W);
  if(G.state==='title')stage='menu';
  if(G.photo)stage='photo';
  if(G.opening&&!layers[0])stage='bulletin';
  if(G.stillFrame)stage='reel';
  if(!stage)stage=G.state;
  const info={serial,stage,state:G.state,paused:!!G.paused,clock:G.t??0,level:G.lvl??-1,ck:D.ck??-1,step:D.cur??0,phase:G.phase??'',
   lock:!!pointer,difficulty:G.diffKey,quality:G.renderQuality,adaptive:window.__dyn?.enabled!==false,dpr:window.__dyn?.s||1,
   route:G.s??0,iceClock:G.coldRoad?.time??0,night:G.north?.night??G.survival?.night??G.coldRoad?.night??0,storm:G.storm||0,
   ocular:glass.ocular.value.toArray(),glints:glass.glints.value.toArray(),lens:film.aperture.value.toArray(),
   comfort:prefs.steady,ao:prefs.occlusion,focus:prefs.focus,scope:!!WP.scoped,
   veil:FIN.on?[FIN.lookBlur||0,FIN.lookSat??1]:null,
   ads:WP.adsT,cur:WP.cur,dead:!P.alive,health:P.health,slow:G.timeScale,
   north:G.north?.zone,watch:G.survival?.phase,wave:G.survival?.wave,sortie:G.sortie?.mode,
   flash:WP.flashT,position:P.pos?.toArray(),camera:G.camera?.position?.toArray(),
   thermal:!!thermalActive(),photo,env:G.renderer.toneMappingExposure,
   audio:window.__A?.ctx?.state,save:localStorage.getItem('tiema_ck'),sim:G.frame,
   menu:!!document.querySelector('#menu:not([hidden])'),err:window.__errors?.at(-1)?.slice(0,900)||'',...diagnostic};
  if(G.opening)info.opening=G.opening.time;
  if(G.lvl===2&&gorge.active){info.cut=gorge.D;info.cross=gorge.W}
  if(G.lvl===1)info.deskBits=Number(wlDeskComputer())+(wlDeskRadio()?2:0);
  if(G.north?.zone==='rail')info.hutPower=!G.north.blackout;
  if(G.wingFilm)info.deck=G.wingFilm.time;
  if(__WINTER_QA__&&window.winterInspect){
   info.qa=window.winterInspect();
   info.qa.cost=[stepStart-o.rx,+((performance.now()-workBegin).toFixed(2)),stepStart,o.rx,o.orig];
  }
  bank.flush(info,layers);
 }catch(err){
  const e=String(err.stack||err);
  if(!interrupted){send(0,{warn:e});interrupted=true}
  send(3,{serial,err:e.slice(0,1100),views:[],lock:!!pointer});
 }
}
window.winterHost.input(deliver);
export function setup(frame){
 draw=frame;
 window.winterHost.endpoint().then(({wire:port,key})=>{
  wire=new WebSocket('ws://127.0.0.1:'+port+'/stage');
  wire.binaryType='arraybuffer';
  wire.onopen=()=>wire.send(key);
  wire.onerror=()=>{if(!connected)send(0,{error:'无法连接本地三维场景。'})};
  wire.onmessage=e=>{
   const payload=JSON.parse(e.data);
   if(payload.online&&!connected){
    connected=true;
    send(0,{started:true,revision:'ae790f6',entries:15});
    bank.prime();
    return;
   }
   if(__WINTER_QA__&&window.winterInspect)payload.rx=Date.now();
   deliver(payload);
  };
 }).catch(e=>send(0,{error:String(e)}));
}
export function view(scene,camera,which=0,kind='world',extra={}){
 if(!draw||!serial)return;
 if(which===0)stage=kind;
 if(__WINTER_QA__&&window.fieldLens&&scene===G.scene&&which===0)camera=window.fieldLens;
 layers[which]=bank.capture(scene,camera,which,kind,extra);
}
const rightAxis=new T.Vector3(),upAxis=new T.Vector3();
function sunlightMap(sheet,camera){
 if(!sheet)return;
 sheet.update(G.renderer,W,camera,false);
 if(!sheet.weight)return;
 const u=sheet.uniforms,d=W.sunDir,p=W.sun.target.position;
 rightAxis.set(d.z,0,-d.x).normalize();upAxis.crossVectors(d,rightAxis);
 const axis=v=>[v.x/188,v.y/188,v.z/188,.5-p.dot(v)/188];
 return {origin:u.centre.value.toArray(),across:u.across.value.toArray(),up:u.up.value.toArray(),
  drift:[u.uT.value,u.uPolar.value,u.uStormSky.value],weight:sheet.weight,
  x:axis(rightAxis),y:axis(upAxis),key:bank.texture(u.lattice.value),sun:d.toArray()};
}
export function display(world,vm,sheet){
 const camera=G.camera;
 camera.updateMatrixWorld(true);
 placeSun(W,camera);
 const clouds=sunlightMap(sheet,camera);
 prepareFoliage(camera,W.sun);
 lightCanopy(W);
 updateActorDetail(camera);
 W.sky.position.copy(camera.position);W.snow.material.uniforms.uCam.value.copy(camera.position);
 if(W.mtn?.visible){
  if(G.state==='cine'||G.state==='end')W.mtn.position.set(camera.position.x,0,camera.position.z);
  else placeRange(W.mtn,camera.position,G.s);
 }
 const thermal=thermalActive();
 if(!G.photo)worldFocus(film,camera,vm,thermal);
 if(thermal)renderThermal({render:(s,c)=>view(s,c,0,'world')},G.scene,camera,G.survival);
 else view(G.scene,camera,0,'world',{clouds});
 if(vm){
  setHandLens(gearLens,vm,innerHeight,thermal);
  view(vm.scene,vm.cam,1,'hands',{handLens:gearLens.handLens.value.toArray()});
 }
}
export function picture(settings){photo=settings}
export function flash(kind,details){send(0,{[kind]:details})}
export function tile(rect,t,mask,noise,target){
 if(!layers[2])return;
 layers[2].rect=rect;
 layers[2].monitor={mask:bank.texture(mask),noise:bank.texture(noise),t,res:[target.width,target.height]};
}
function crossing(u,flurry,count,scale,limit){
 if(!layers[0])return;
 layers[0].passage={field:bank.texture(u.field.value),seeds:bank.texture(flurry),count,scale,limit,
  samples:u.slices.value,eye:u.eye.value.toArray(),centre:u.centre.value.toArray(),squall:u.squall.value.toArray(),
  surge:u.surge.value,shutter:u.shutter.value,feather:u.feather.value,aspect:u.aspect.value,roll:u.roll.value,
  travel:u.travel.value,strength:u.strength.value};
}
export function schedule(frame){if(!draw)setup(frame)}
export function note(data){diagnostic=data}
function blast(camera,t,bird){openingFocus(film,camera,t,innerHeight,bird)}
// Match R2 preflight. Queue immutable geometry while the original banner
// is still up. Do not create actors, bind skeletons or start sound here.
function reserve(o){
 if(!o?.isMesh||!o.geometry?.attributes?.position||o.geometry.isInstancedBufferGeometry)return;
 if(!o.geometry.drawRange.count||o.isInstancedMesh&&!o.count)return;
 bank.geometry(o.geometry,o);
 const m=o.material;
 if(m?._badge)bank.texture(m._badge.patch,'Gear / insignia');
 if(m)for(const map of ['map','roughnessMap','metalnessMap','aoMap','normalMap','emissiveMap','alphaMap']){
  const t=m[map];if(t?.image?.width&&t.source&&!t.isVideoTexture&&!t.isRenderTargetTexture)bank.texture(t);
 }
}
// The two transparent label sheets are also used on the weapons of
// distant riders. Preload them before the first step of a live chase.
function park(o){
 reserve(o);
 const m=o.material;
 if(o.isMesh&&o.geometry?.attributes?.position&&m?.isMeshStandardMaterial&&!m._river&&!m._wake)bank.material(m,o);
}
function supplies(){
 const fx=G.fx;
 if(fx?.clouds?.u?.smokeField?.value)bank.texture(fx.clouds.u.smokeField.value,'Billow density and curl');
 const fabric=fabricMaps();
 bank.texture(fabric.map,'Gear / weave');bank.texture(fabric.normalMap,'Gear / fibre');
 const m=armMaterial();
 bank.texture(m.map,'Carried arms / coating');
 bank.texture(m._armPrints.ink.value,'Carried arms / ink');
 bank.texture(m._armPrints.stamps.value,'Carried arms / stamp');
 if(G.survival)eachMiddle(g=>bank.geometry(g,{name:'Reserve '+g.name}));
 const hands=fieldGeometry(armBounds('ak',null));
 for(const g of hands.views)bank.geometry(g,{name:'AK reserve '+g.name});
}
window.winter3d={view,display,tile,crossing,picture,flash,schedule,note,blast,reserve,supplies,park,boot,clearSnow};
