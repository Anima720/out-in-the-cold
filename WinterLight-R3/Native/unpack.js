// Serialize live Three *data*, never WebGL framebuffer data. GPU resources have
// stable keys across checkpoints. Only changed geometry and poses cross per tick.
import {G, THREE as T} from './core.js';
import {W} from './world.js';
import {followSnow} from './impressions.js';
import {footing} from './shadow-stream.js';
import {TREE} from './trees.js';
import {relayOnCloth,localLight} from './actor-shade.js';
const relay={vertexShader:'',fragmentShader:'',uniforms:{}};
localLight(relay);
function actorLampState(){
 const grid=G.lvl===5?G.relayLighting:null;
 if(!grid?.power.value)return [];
 relayOnCloth(grid);
 const {relayCount,relayOrigins,relayCones}=relay.uniforms,n=4*relayCount.value;
 return [Array.from(relayOrigins.value.subarray(0,n)),Array.from(relayCones.value.subarray(0,n))];
}
import {FX} from './fx.js';
import {AV} from './avatars.js';
import {TX,M} from './mats.js';
import {fabricMaps} from './fabric.js';
import {dusting} from './winter-kit.js';
import {crust} from './winter-crust.js';
import {groundY} from './physics.js';
import {IN} from './indoor.js';
import {fieldRange} from './ranges.js';
import {captureFinish,animateFinish,stationSpots} from './finishes.js';
import {effects, plume, flakes, gasRows} from './billows.js';
const unit=(c)=>c?[c.r,c.g,c.b]:[1,1,1];
const idMatrix=new T.Matrix4();
const inf=new T.Matrix4(),inv=new T.Matrix4();
function vector(a,k,n=0){
 if(!a)return null;
 n=n||a.count;
 if(n!==a.count||a.isInterleavedBufferAttribute||a.normalized||!(a.array instanceof Float32Array)||a.itemSize!==k){
  const v=new Float32Array(n*k);
  for(let j=0,off=0;j<n;j++){
    v[off++]=a.getX(j);
    if(k>1)v[off++]=a.getY(j);
    if(k>2)v[off++]=a.getZ(j);
    if(k>3)v[off++]=a.itemSize===4?a.getW(j):1;
  }
  return v;
 }
 return a.array;
}
function join(list){
 let n=0;for(const a of list)n+=a.byteLength;
 const bytes=new Uint8Array(n);let pos=0;
 for(const a of list){bytes.set(new Uint8Array(a.buffer,a.byteOffset,a.byteLength),pos);pos+=a.byteLength}
 return bytes;
}
const bytes64=b=>Uint8Array.fromBase64?Uint8Array.fromBase64(b):Uint8Array.from(atob(b),x=>x.charCodeAt(0));
function pixels(t,im,force){
 const w=im.width,h=im.height;
 let bytes,fmt=0;
 const src=im.src;
 if(!force&&typeof src==='string'&&/^data:image\/(jpeg|png|webp);base64,/.test(src)){
  fmt=src.startsWith('data:image/jpeg')?1:src.startsWith('data:image/png')?2:3;
  bytes=bytes64(src.slice(src.indexOf(',')+1));
 }else if(im.data){
  const n=im.data.length/(w*h),p=im.data;
  if(n===4&&p.BYTES_PER_ELEMENT===1)bytes=new Uint8Array(p.buffer,p.byteOffset,p.byteLength);
  else{
    bytes=new Uint8ClampedArray(w*h*4);
    const scale=p instanceof Float32Array?255:1;
    for(let j=0,i=0;j<bytes.length;j+=4,i+=n){
     bytes[j]=p[i]*scale;bytes[j+1]=p[i+(n>1?1:0)]*scale;bytes[j+2]=p[i+(n>2?2:0)]*scale;bytes[j+3]=n===4?p[i+3]*scale:255;
    }
  }
 }else if(t.isCanvasTexture&&im.getContext?.('2d')){
  bytes=im.getContext('2d').getImageData(0,0,w,h).data;
 }else{
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(im,0,0);
  bytes=ctx.getImageData(0,0,w,h).data;
 }
 return [fmt,bytes];
}
function packTransform(dst,k,e){
 dst[k]=e[0];dst[k+1]=e[1];dst[k+2]=e[2];dst[k+3]=e[4];dst[k+4]=e[5];dst[k+5]=e[6];
 dst[k+6]=e[8];dst[k+7]=e[9];dst[k+8]=e[10];dst[k+9]=e[12];dst[k+10]=e[13];dst[k+11]=e[14];
}
const billboard=new T.Matrix4(),p=new T.Vector3(),sc=new T.Vector3(),q=new T.Quaternion(),q2=new T.Quaternion();
const X=new T.Vector3(0,0,1);
function sprite(o,c){
 o.matrixWorld.decompose(p,q,sc);
 c.getWorldQuaternion(q);
 if(o.material.rotation)q.multiply(q2.setFromAxisAngle(X,o.material.rotation));
 if(!o.material.sizeAttenuation)sc.multiplyScalar(p.distanceTo(c.position));
 if(o.center){const shift=new T.Vector3((.5-o.center.x)*sc.x,(.5-o.center.y)*sc.y,0).applyQuaternion(q);p.add(shift)}
 sc.z=1;return billboard.compose(p,q,sc);
}
function key(m){
 return m.isShaderMaterial?('shader '+Object.keys(m.uniforms).slice(0,7).join('/')):m.type;
}
function skyMaterial(m,obj){
 if(obj.isLineSegments)return 'guide';
 if(obj.geometry?.attributes.root&&obj.userData?.flow)return 'spindrift';
 if(obj.isPoints)return m.blending===T.AdditiveBlending?'embers':'motes';
 if(obj.geometry?.attributes.aB)return 'marks';
 if(m===TREE.mat||obj.name==='Station spruce / crown infill')return 'canopy';
 if(m.map?.name==='Frosted spruce')return 'spruce';
 if(obj.name==='Service road / approaches')return 'approach';
 if(m.name==='combiner symbology')return 'combiner';
 if(m._wake)return 'vortex';
 if(m._carrierDeck)return 'apron';
 if(m._dial)return 'wrist';
 if(m._planks)return 'teak';
 if(m._hull)return 'strake';
 if(m._river)return m._river.iceBreak?'river':'shelf';
 if(!m.isShaderMaterial)return null;
 const u=m.uniforms;
 if(u.waterY&&u.fogK&&u.ray)return u.waves?'sump':u.finish?'pumpsteel':'sodium';
 if(m.name==='2x / open optical path'&&u.settle&&u.frost)return 'prism';
 if(u.strength&&m.vertexShader.includes('instanceMatrix[3].xyz'))return 'column';
 if(u.fog&&u.field&&u.clock&&m.fragmentShader.includes('nearField'))return 'ridgemist';
 if(u.fog&&u.t&&m.vertexShader.includes('t*8.-p.x*7.'))return 'pennants';
 if(u.glassMap&&u.bearing)return 'windshield';
 if(u.field&&u.elapsed&&u.tint)return 'lee';
 if(obj.name==='Overhead wires')return 'wire';
 if(obj.name==='Snow / live tread')return 'tread';
 if(obj.name==='Relay • suspended snow')return 'flood';
 if(obj.name==='Watch / ground contacts')return 'contact';
 if(obj.name==='Concentrator / steam')return 'steam';
 if(u.masks&&obj.geometry?.attributes.limits)return 'loose';
 if(u.gain&&Object.keys(u).length===1)return m.side===T.BackSide?'practical':'rescue';
 if(u.salt&&u.sun)return u.time?'breakwater':'gulf';
 if(u.grainMap&&u.sun&&!u.time)return 'causeway';
 if(u.tint&&u.strength)return 'beacon';
 if(u.power&&u.time&&u.softness)return 'winch';
 if(u.poseSheet)return 'penumbra';
 if(u.rock&&u.haze&&u.sun)return u.mist?'ravine':'plateau';
 if(u.gas&&u.gain)return 'discharge';
 if(u.roundLens)return 'coating';
 if(u.tick&&u.burn)return 'exhaust';
 if(u.lattice&&u.lunar)return 'polar';
 if(u.fogC&&u.field)return 'ridge';
 if(u.moon&&u.pressure&&obj.name==='swell and bow wake')return 'gunline';
 if(u.grains&&u.moon)return obj.name==='swell and bow wake'?'swell':'pacific';
 if(u.grainMap&&u.time)return m.name==='Gulf dusk'?'dusk':m.name==='Polar light'?'moon':'quarry';
 return null;
}
function classify(m){
 if(m._armPrints)return 'carried';
 if(m._fatigues)return 'soldier';
 if(m._worker)return 'crew';
 if(m._badge)return 'badge';
 if(m._frost)return 'sleeve';
 if(m._rubbed)return 'gun';
 if(!m.map||m.isShaderMaterial||m.isMeshBasicMaterial)return '';
 const src=m.map.source;
 for(const name of ['snow','ice','mfloor','gravel','rock','concrete','steel','wood','bark','pRust','pOlive']){
   if(src&&TX[name]?.map?.source===src)return name;
 }
 return '';
}
function sendMaterial(m,id,bank,obj){
 const uniforms=m._river||m.uniforms||{};
 const isGlass=!!uniforms.roundLens;
 const map=m.map||uniforms.map?.value||uniforms.tex?.value||uniforms.tDiffuse?.value||uniforms.albedo?.value;
 const list=[map,m.normalMap,m.roughnessMap,m.metalnessMap,m.aoMap,m.emissiveMap,m.alphaMap];
 const tex=list.map(x=>bank.texture(x));
 const uv=list.map(t=>t?.isTexture?[t.repeat.x,t.repeat.y,t.offset.x,t.offset.y,t.flipY?1:0,t.wrapS===T.ClampToEdgeWrapping?1:0,t.rotation||0,t.center.x,t.center.y]:null);
 const v={id,tex,uv,kind:key(m),name:m.name||obj.name||'',vertex:!!(m.vertexColors||obj.instanceColor),unlit:!!(m.isMeshBasicMaterial||m.isSpriteMaterial),
  decal:!!obj.geometry.attributes.aCell,glass:isGlass,blend:m.blending===T.AdditiveBlending?2:(m.transparent||isGlass?1:0),alpha:m.alphaTest||0,side:m.side||0,
  unshaded:m.fog===false,mask:!!m._uniform,ns:m.normalScale?.x??1,poly:m.polygonOffset?m.polygonOffsetFactor:0,
  depth:m.depthWrite,shadow:m.shadowSide,skin:!!obj.isSkinnedMesh,custom:!!obj.geometry.attributes.part,ice:!!obj.geometry.attributes.river};
 if(m._uniform)v.pal=Object.fromEntries(Object.entries(m._uniform).map(([k,u])=>[k,u.value?.toArray?u.value.toArray():u.value]));
 const shader=skyMaterial(m,obj);
 if(!shader){
  v.style=m._pilot||classify(m);
  if(m._pilot){
    v.aircrew=true;v.unlit=false;
    if(m._pilot!=='flightface'){
      const t=fabricMaps();
      v.aux={weave:bank.texture(t.map),threadMap:bank.texture(t.normalMap)};
    }
  }
  v.local=!!obj.geometry.attributes.localLight;
  v.indoor=!!m.userData?.indoor;
  v.cover=!!m.userData?.snowCov;
  v.rgb=!!map&&map.colorSpace===T.SRGBColorSpace;
  if(v.style==='snow'||v.style==='ice'||v.cover)v.aux={crust:bank.texture(crust())};
  if(v.style==='soldier'){
   const x=m._fatigues,t=fabricMaps();
   v.pal.uFieldKit=[Number(x.fac==='us'||x.fac==='gr'),Number(x.fac==='jg'),['mm01','mm03','mm04','jugg'].indexOf(x.model),Number(!!x.watch)];
   v.aux={weave:bank.texture(t.map),threadMap:bank.texture(t.normalMap)};
  }
  if(m._armPrints)v.aux={inkMap:bank.texture(m._armPrints.ink.value),stampMap:bank.texture(m._armPrints.stamps.value)};
  if(m._badge){const x=m._badge;v.aux={insignia:bank.texture(x.patch)};v.pal={badgeParams:[Number(!!x.fade),Number(!!x.watch)]}}
  if(m._worker){v.aux={insignia:bank.texture(m._worker.mask)};v.pal={operatorTint:Number(m._worker.operator)}}
  if(m._frost){
   const x=m._frost;
   v.aux={threadMap:bank.texture(fabricMaps().normalMap),crust:bank.texture(x.patch.value)};
   v.pal={gearParams:[x.finish.value,x.uvScale.value]};
  }
  if(m._rubbed)v.pal={rubbed:m._rubbed};
  captureFinish(m,v,bank);
 }
 if(shader){
  v.special=shader;
  if(obj.isPoints){
   v.source=uniforms.px?1:uniforms.clock?(m.vertexShader.includes('clock*.57')?2:3):uniforms.centre?4:uniforms.pixels&&uniforms.mist?5:0;
   v.radius=m.size??1;
  }
  v.images=m._river?{surface_color:tex[0],surface_normal:tex[1]}:{};
  if(shader==='column')v.shaft=!!m.defines?.SHAFT;
  if(shader==='approach'){
   const sh={vertexShader:'',fragmentShader:'',uniforms:{}};
   m.onBeforeCompile(sh,G.renderer);
   v.images.canopyShade=bank.texture(sh.uniforms.canopyShade.value);
  }
  if(shader==='marks'){
   const sh={vertexShader:'',fragmentShader:'',uniforms:{}};
   m.onBeforeCompile(sh,G.renderer);
   v.images.blots=bank.texture(sh.uniforms.bloodMap.value,'Mark atlas');
  }
  if(shader==='spindrift')v.images.flocks=tex[0];
  if(shader==='combiner')v.images.symbols=tex[0];
  if(m._dial)v.images.faceInk=tex[0];
  if(m._carrierDeck)v.images.spray=tex[0];
  if(m._wake)v.images.wakeField=bank.texture(m._wake.field.value);
  if(shader==='canopy'||shader==='spruce')v.images.needles=tex[0];
  if(m._planks||m._hull){
   v.images.salt=bank.texture(m._planks||m._hull);
   if(tex[0])v.images.plain=tex[0];
   v.base=[...unit(m.color),Number(!!tex[0])];
   v.tiles=uv[0]?.slice(0,4)||[1,1,0,0];
   v.tintVertex=!!m.vertexColors;
  }
  for(const [k,x] of Object.entries(uniforms))if(x.value?.isTexture&&!x.value.isRenderTargetTexture)v.images[k]=bank.texture(x.value);
 }
 v.pine=!!(map?.name==='Frosted spruce'||(m.isMeshBasicMaterial&&m.alphaTest===.42&&m.vertexColors));
 if(__WINTER_QA__){
  v.attrs=Object.keys(obj.geometry.attributes).join(' ');
  v.grouped=Array.isArray(obj.material)?obj.material.length:0;
  v.needsPort=!!(m.isShaderMaterial&&!shader);
  v.bindLight=!!obj.geometry.attributes.localLight;
 }
 bank.materials.push(v);
 return [...tex,...Object.values(v.images||{}),...Object.values(v.aux||{})].filter(Boolean);
}
const nonWorld=new Set(['Relay • floodlight lenses']);
export class GeometryBank{
 constructor(send){
  this.visible=new T.Frustum();this.clipping=new T.Matrix4();
  this.send=send;this.shapes=new Map();this.surfaces=new Map();this.images=new WeakMap();this.imSeq=0;
  this.fixedImages=new Map();this.knownImages=new Map();this.living=new Map();this.skinAge=new Map();this.retireAge=2700;
  this.weatherBatches=new Map();this.inst=new Map();this.skins=new WeakMap();this.seq=0;this.uid=0;this.geometrySeq=0;
  this.poses=new Float32Array(12*4096);
 }
 begin(){this.skelFrame=new Map();this.mutations=[];this.materials=[];this.draws=[];this.weather={};this.used=0;this.tickID=++this.seq}
 alloc(n){
  const i=this.used;this.used+=n;
  if(this.used>this.poses.length){let a=new Float32Array(Math.max(this.used+5000,this.poses.length*2));a.set(this.poses);this.poses=a}
  return i;
 }
 transform(m){const i=this.alloc(12);packTransform(this.poses,i,m.elements);return i}
 // The portraits and shared PBR layers are decoded by the VM during the
 // original boot. Prime their native equivalents before the first mission.
 // Only immutable images use the content cache, never a canvas or dynamic atlas.
 prime(){
  for(const [name,model] of Object.entries(AV.models))for(const [map,t] of Object.entries(model.tex)){
   this.texture(t,'Soldier / '+name+' / '+map);
  }
  for(const [name,layer] of Object.entries(TX))if(layer.photo)for(const [map,t] of Object.entries(layer)){
   if(t?.image?.src)this.texture(t,name+' / '+map);
  }
 }
 texture(t,label=''){
  if(!t||!t.isTexture||t.isRenderTargetTexture||t.isCubeTexture||t.isCompressedTexture)return 0;
  const im=t.image;
  if(!im||!im.width||!im.height||im.width>8192||im.height>8192)return 0;
  const k=t.source||im;
  let cache=this.images.get(k);
  if(cache&&!cache.stale){cache.seen=this.seq;if(cache.v===k.version)return cache.id}
  else{
   const src=im instanceof HTMLImageElement?im.src:null;
   const fixed=src?.startsWith('data:image/')&&t.generateMipmaps!==false?src:null;
   if(fixed&&(cache=this.fixedImages.get(fixed))&&!cache.stale){
     cache.seen=this.seq;cache.owner=new WeakRef(k);this.images.set(k,cache);return cache.id;
   }
   cache={id:++this.imSeq,seen:this.seq,owner:new WeakRef(k),fixed};this.images.set(k,cache);this.knownImages.set(cache.id,cache);
   if(fixed)this.fixedImages.set(fixed,cache);
  }
  cache.v=k.version;
  try{
   const [fmt,bytes]=t.isData3DTexture?[4,im.data]:im.data instanceof Float32Array&&im.data.length===im.width*im.height*4?[5,im.data]:pixels(t,im,false);
   this.send(2,{id:cache.id,fmt,w:im.width,h:im.height,mip:t.generateMipmaps!==false,depth:im.depth,srgb:t.colorSpace===T.SRGBColorSpace,name:t.name||label},bytes);
  }catch(e){console.log('[Winter] texture '+cache.id+' '+e);cache.id=0}
  return cache.id;
 }
 material(m,o){
  const id=m.id+1;let prev=this.surfaces.get(id);
  if(prev)prev.seen=this.seq;
  if((m._river||m.isShaderMaterial)&&skyMaterial(m,o)){
   if(m.uniforms?.masks)this.texture(m.uniforms.masks.value);
   if(m.uniforms?.poseSheet)this.texture(m.uniforms.poseSheet.value);
   if(m._river?.wheelPath)this.texture(m._river.wheelPath.value);
   const props={};for(const [k,v] of Object.entries(m._river||m.uniforms)){
    const value=v.value;
    if((k==="pools"||k==="pressure"||k==="flare"||k==="ripple")&&Array.isArray(value))props[k]=value.map(x=>x.toArray());
    else if(k==="mirrorMode")continue;
    else if(typeof value==="number")props[k]=value;
    else if(value?.isColor||value?.isVector2||value?.isVector3||value?.isVector4)props[k]=value.toArray();
   }this.weather[id]=props;
  }
  if(o.isPoints||o.isLineSegments){
   if(!this.weather[id])this.weather[id]={};
   this.weather[id].shade=[...unit(m.color),m.opacity??1];
  }
  if(o.geometry?.attributes.root&&o.userData?.flow){
   const f=o.userData.flow;
   this.weather[id]={gust:[f.x,f.y,W.snow.material.uniforms.uStorm.value],gust_tint:[...unit(m.color),m.opacity]};
  }
  if(m._frost){
   const x=m._frost;this.weather[id]={glaze:[x.stuck.value,x.dark.value],eyeUp:x.up.value.toArray()};
  }
  if(m._fatigues)this.weather[id]={uRime:dusting.value};
  if(m===TREE.mat||o.name==='Station spruce / crown infill'||m.map?.name==='Frosted spruce'){
   const u=TREE.U;
   this.weather[id]={treeSun:u.treeSun.value.toArray(),treeKey:unit(u.treeKey.value),treeSky:unit(u.treeSky.value),uTime:u.uTime.value,uSnowT:u.uSnowT.value};
  }
  if(m._wake)this.weather[id]={wakeTime:m._wake.time.value,shade:[...unit(m.color),m.opacity]};
  if(m._dial){
   m.onBeforeRender();
   const [h,n,s]=m._dial;
   this.weather[id]={hourDir:h.toArray(),minuteDir:n.toArray(),secondDir:s.toArray()};
  }
  const c=m.color||m.uniforms?.color?.value||m.uniforms?.tint?.value;
  const e=m.emissive,f=m.emissiveIntensity??1;
  const val=[id,c?.r??1,c?.g??1,c?.b??1,m.opacity??1,e?e.r*f:0,e?e.g*f:0,e?e.b*f:0,m.roughness??.71,m.metalness??0];
  if(!prev||prev.v!==m.version||prev.map!==m.map){
   const deps=sendMaterial(m,id,this,o);
   this.surfaces.set(id,{v:m.version,values:val,map:m.map,deps,seen:this.seq,owner:new WeakRef(m)});
   this.mutations.push(val);
  }else{
   if(m.map?.isCanvasTexture&&(!o.frustumCulled||m.map.generateMipmaps||this.visible.intersectsObject(o)))this.texture(m.map);
   for(let i=1;i<val.length;i++)if(Math.abs(prev.values[i]-val[i])>.0002){
    this.mutations.push(val);prev.values=val;break
   }
  }
  animateFinish(m,id,this);
  return id;
 }
 geometry(g,o){
  const a=g.attributes,x=a.position;
  const stride=o.isPoints?1:o.isLineSegments?2:3;
  if(!x||x.count<stride)return 0;
  // Valley meshes contain a single immutable river and bank. The original
  // WebGL draw range was a CPU cull, never a change in the terrain itself.
  const valley=!!(a.river||a.shelf);
  const start=valley?0:g.drawRange.start||0,limit=(g.index||x).count;
  const count=Math.floor((valley?limit:Math.min(limit-start,g.drawRange.count))/stride)*stride;
  if(count<stride)return 0;
  const prev=this.shapes.get(g.id);
  if(prev)prev.seen=this.seq;
  if(prev&&prev.pos===x&&prev.v===x.version&&prev.start===start&&prev.count===count&&prev.idx===(g.index?.version||0))return prev.id;
  const id=prev?.id||++this.geometrySeq;
  const data={id,v:x.version,start,count,pos:x,owner:prev?.owner||new WeakRef(g),seen:this.seq,idx:g.index?.version||0};this.shapes.set(g.id,data);
  const n=x.count;
  const pool=(a.address||a.shade&&!a.limits)?footing(o.name,g,data,prev,this.send):0;
  if(pool<0)return id;
  if(!a.shade&&!a.address&&!a.scar&&!a.wakeAxis&&prev&&prev.pos===x&&prev.start===start&&prev.count===count&&prev.idx===data.idx&&prev.v!==x.version){
   this.send(6,{id,n},vector(x,3));
   return id;
  }
  const chunks=[],fields={};let off=0;
  const attr=(k,v)=>{if(!v)return;fields[k]=[off,v.byteLength];off+=v.byteLength;chunks.push(v)};
  if(g.userData?.fieldModel && g.userData.lod>0 && a.part && stride===3){
   data.library=true;
   const vertices=fieldRange(g,start,count,attr);
   this.send(1,{id,fields,n:vertices,stride,name:o.name||g.name,dyn:false,targets:0,limits:false},join(chunks));
   return id;
  }
  if(pool){
    const initial=new Float32Array(n*3);
    initial.set(x.array.subarray(0,pool*3));attr(0,initial);
  }else attr(0,vector(x,3));
  attr(1,vector(a.normal||a.along,3));
  if(o.isPoints&&a.seed)attr(4,vector(a.seed,2));
  else if(o.isPoints&&a.size){
   const data=new Float32Array(n*2);
   for(let i=0;i<n;i++)data[i*2]=a.size.getX(i);
   attr(4,data);
  }else if(a.limits&&a.shade){
   attr(4,vector(a.uv,2));attr(6,vector(a.limits,4));attr(7,vector(a.shade,4))
  }else if(a.shade){
   const uv=new Float32Array(2*n),light=new Float32Array(2*n),s=a.shade;
   for(let j=0;j<n;j++){uv[j*2]=s.getX(j);uv[j*2+1]=s.getY(j);light[j*2]=s.getZ(j);light[j*2+1]=s.getW(j)}
   attr(4,uv);attr(5,light)
  }else if(a.distanceAlong&&a.slot){
    const uv=new Float32Array(2*n);for(let j=0;j<n;j++){uv[j*2]=a.distanceAlong.getX(j);uv[j*2+1]=a.slot.getX(j)}
    attr(4,uv);
  }else attr(4,vector(a.uv||a.wire,2));
  // Temperature signs and HDR light gain lie outside a packed RGBA8.
  // Preserve the authored floating-point channels, including negative y.
  if(a.color&&o.material?.isShaderMaterial&&['pumpsteel','ridgemist'].includes(skyMaterial(o.material,o)))attr(7,vector(a.color,4));
  else if(a.color)attr(3,vector(a.color,4));
  else if(a.river){
   const channel=new Float32Array(n*4);
   for(let j=0;j<n;j++){
    channel[j*4]=a.river.getZ(j);channel[j*4+1]=a.river.getW(j);
    channel[j*4+2]=a.shelter?.getX(j)??0;channel[j*4+3]=1;
   }
   attr(3,channel);
  }
  if(a.root)attr(6,vector(a.root,3));
  if(a.address||a.params||a.block)attr(6,vector(a.address||a.params||a.block,3));
  if(a.routes&&a.valley){attr(6,vector(a.routes,3));attr(5,vector(a.valley,2))}
  const extra=a.rime||a.part||a.finish||a.region||a.surfaceKind||a.panelMask||a.terrainLight||a.river||a.shelf;
  if(extra&&extra.count===n){
   const dv=new Float32Array(n*2);
   for(let i=0;i<n;i++){dv[i*2]=extra.getX(i);dv[i*2+1]=extra.itemSize>1?extra.getY(i):0}
   attr(5,dv)
  }
  if(a.wakeAxis){attr(6,vector(a.wakeAxis,3));attr(7,vector(a.wakeCoord,4))}
  if(a.axis&&a.params)attr(7,vector(a.axis,4));
  if(a.apertureXY)attr(7,vector(a.apertureXY,4));
  if(a.scar)attr(7,vector(a.scar,4));
  if(a.localLight){
    const params=new Float32Array(n*4);
    for(let i=0;i<n;i++){
     params[4*i]=x.getX(i);params[4*i+1]=x.getY(i);params[4*i+2]=x.getZ(i);
     params[4*i+3]=a.localLight.getX(i);
    }
    attr(7,params);
  }
  if(a.skinIndex&&a.skinWeight){
    const bones=vector(a.skinIndex,4);
    attr(10,Int32Array.from(bones));attr(11,vector(a.skinWeight,4))
  }
  const size=pool?g.index.count:count;
  const ids=new Int32Array(size),ix=g.index?.array;
  if(stride<3){for(let j=0;j<count;j++)ids[j]=ix?ix[start+j]:start+j;}
  else for(let j=0,k=start;j<size;j+=3,k+=3){
    ids[j]=ix?ix[k]:k;ids[j+1]=ix?ix[k+2]:k+2;ids[j+2]=ix?ix[k+1]:k+1;
  }
  attr(12,ids);
  // Godot normalized blend shapes use complete target positions and normals.
  // R2's facial animation uses relative displacements, while the hands store
  // absolute poses. Convert each target only once, when the mesh arrives.
  const targets=g.morphAttributes?.position||[];
  for(let i=0;i<targets.length;i++){
    const vertex=vector(targets[i],3);
    const normal=vector(g.morphAttributes.normal?.[i],3);
    if(g.morphTargetsRelative){
      const bind=vector(x,3),absolute=new Float32Array(vertex.length);
      for(let j=0;j<vertex.length;j++)absolute[j]=vertex[j]+bind[j];
      attr(20+i*2,absolute);
      if(normal&&a.normal){
        const basis=vector(a.normal,3),next=new Float32Array(normal.length);
        for(let j=0;j<normal.length;j++)next[j]=normal[j]+basis[j];
        attr(21+i*2,next);
      }
    }else{
      attr(20+i*2,vertex);if(normal)attr(21+i*2,normal);
    }
  }
  this.send(1,{id,fields,n,stride,indexCount:count,name:o.name||g.name||(__WINTER_QA__?[o.parent?.name,o.material?.name,o.material?.type,Object.keys(a).join('/'),n].join(':'):''),dyn:!!x.version,targets:targets.length,limits:!!a.limits},join(chunks));
  return id;
 }
 bones(o){
  const sk=o.skeleton;
  if(!sk)return 0;
  let id=this.skins.get(sk);
  if(!id){id=++this.uid;this.skins.set(sk,id)}
  this.skinAge.set(id,this.seq);
  if(this.skelFrame.has(id))return id;
  const start=this.alloc(12*sk.bones.length);
  for(let j=0;j<sk.bones.length;j++){
    inv.multiplyMatrices(sk.bones[j].matrixWorld,sk.boneInverses[j]);
    inf.multiplyMatrices(o.bindMatrixInverse,inv).multiply(o.bindMatrix);
    packTransform(this.poses,start+12*j,inf.elements)
  }
  this.skelFrame.set(id,[id,start,sk.bones.length]);return id;
 }
 instances(o){
  const color=o.instanceColor,n=o.count;
  const a=o.instanceMatrix,prev=this.inst.get(o.id);
  const attrs=o.geometry.attributes,cell=attrs.aCell,stamp=attrs.stamp||attrs.aB,tire=!!attrs.panelMask,custom=!!cell||!!stamp||tire;
  const version=(stamp||cell||attrs.alphaPerCloud)?.version;
  if(prev&&prev.ver===a.version&&prev.extra===version&&prev.col===color?.version&&prev.n===n)return;
  this.inst.set(o.id,{ver:a.version,extra:version,col:color?.version,n});
  const src=a.array,base=(color?16:12)+(custom?4:0),output=new Float32Array(n*base);
  for(let i=0,d=0,k=0;i<n;i++,k+=16,d+=base){
   output[d]=src[k];output[d+1]=src[k+4];output[d+2]=src[k+8];output[d+3]=src[k+12];
   output[d+4]=src[k+1];output[d+5]=src[k+5];output[d+6]=src[k+9];output[d+7]=src[k+13];
   output[d+8]=src[k+2];output[d+9]=src[k+6];output[d+10]=src[k+10];output[d+11]=src[k+14];
   if(tire)output[d+base-4]=i+1;
   if(cell)output[d+base-4]=cell.getX(i);
   if(stamp)output.set(stamp.array.subarray(i*4,i*4+4),d+base-4);
   if(color){output[d+12]=color.getX(i);output[d+13]=color.getY(i);output[d+14]=color.getZ(i);output[d+15]=o.geometry.attributes.alphaPerCloud?.getX(i)??1}
  }
  this.send(5,{id:o.id,n,color:!!color,custom},output);
 }
 capture(scene,camera,which,kind,extra){
  if(scene.matrixWorldAutoUpdate!==false)scene.updateMatrixWorld();
  camera.updateMatrixWorld(true);
  this.visible.setFromProjectionMatrix(this.clipping.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  const u=W.sky?.material?.uniforms,sky=!!(W.sky?.visible&&scene===G.scene);
  const v={kind,which,items:[],fx:[],lights:[],eye:this.transform(camera.matrixWorld),fov:camera.getEffectiveFOV?.()||camera.fov||52,
   near:camera.near,far:camera.far,ratio:camera.aspect,
   shift:G.photo?[camera.projectionMatrix.elements[8],camera.projectionMatrix.elements[9]]:undefined,fog:unit(scene.fog?.color||scene.background||W.fogColor),density:scene.fog?.density||0,
   sky,top:unit(u?.top?.value),dawn:u?.uDawn?.value||0,night:u?.uNight?.value||0,weather:!!(W.snow?.visible&&scene===G.scene),
   snow:W.snow?.material?.uniforms.uOffset.value.toArray(),...extra};
  scene.traverseVisible(o=>{
   if(!o.layers.test(camera.layers))return;
   if(o.isLight){
    if(o.intensity<.0001)return;
    const type=o.isDirectionalLight?1:o.isHemisphereLight?2:o.isPointLight?3:o.isSpotLight?4:0;
    const pos=p.setFromMatrixPosition(o.matrixWorld).toArray();
    const tgt=o.target?sc.setFromMatrixPosition(o.target.matrixWorld).toArray():[0,0,0];
    this.living.set(o.id,this.seq);
    v.lights.push([o.id,type,...pos,...unit(o.color),o.intensity,o.distance||0,...tgt,o.angle||0,o.penumbra||0,Number(o.castShadow),...unit(o.groundColor)]);return
   }
   const g=o.geometry,m=Array.isArray(o.material)?o.material[0]:o.material;
   if(g&&m&&m.visible&&which!==1){
    if(o.name==='Relay • floodlight lenses'){plume(this,v,o);return}
    if(o===W.snow||o.isPoints&&kind==='quarry'&&m.uniforms?.time){flakes(this,v,o,IN.u);return}
    if(g.isInstancedBufferGeometry&&!o.isInstancedMesh){plume(this,v,o);return}
   }
   if(!g||!m||o===W.snow||!m.visible||m.opacity<=.0001||!(o.isMesh||o.isSprite||o.isPoints||o.isLineSegments))return;
   if(o.isPoints)o.onBeforeRender(G.renderer,scene,camera,g,m);
   if(o.isInstancedMesh&&!o.count)return;
   if(nonWorld.has(o.name)||g.isInstancedBufferGeometry&&!o.isInstancedMesh)return;
   if(m.uniforms?.roundLens||o.name==='Overhead wires'||o.name==='Concentrator / steam')o.onBeforeRender(G.renderer,scene,camera,g,m);
   const geo=this.geometry(g,o);
   if(!geo)return;
   if(o.isInstancedMesh)this.instances(o);
   const world=o.isSprite?sprite(o,camera):o.matrixWorld;
   if(!(Math.abs(world.determinant())>1e-15)||!Number.isFinite(world.elements[12]+world.elements[13]+world.elements[14]))return;
   const idx=this.transform(world);
   this.living.set(o.id,this.seq);
   v.items.push([o.id,geo,this.material(m,o),idx,o.isSkinnedMesh?this.bones(o):0,Number(!!o.isInstancedMesh),Number(o.castShadow),Number(o.isSprite||!o.frustumCulled)]);
   if(o._pumpProxy)(v.pumpRoom||=[]).push(o.id);
   if(o._noMirror||kind==='carrier'&&o.name==='swell and bow wake')(v.omit||=[]).push(o.id);
   if(__WINTER_QA__&&o.isInstancedMesh&&o.name.includes('@'))(v.arsenal||=[]).push([o.id,o.name]);
   if(o.morphTargetInfluences?.length&&g.morphAttributes?.position?.length)v.items.at(-1).push(o.morphTargetInfluences.slice());
  });
  if(v.gas){
   gasRows(this,v,v.gas,camera,v.battery?.quality??G.renderQuality);
   delete v.gas;
  }
  if(!which&&scene===G.scene){
   followSnow(v,camera.position);
   effects(this,v,FX,G,W,camera);
   if(G.lvl===5)stationSpots(v,G.relayLighting);
   // R2 has a dedicated articulated penumbra for the relay. On the
   // remaining maps retain the actual floor and ankle coordinates for
   // Godot decals, including platforms above the terrain collision mesh.
   if(G.lvl!==5&&G.state==='play'&&!G.coldRoad){
    const marks=v.contacts=[];
    for(const h of G.humans){
     if(h.hidden||h.removed||h.firstPose||h.sit||!h.j?.[14]||h.pos.distanceToSquared(camera.position)>1350)continue;
     const left=h.j[13],right=h.j[14],pelvis=h.j[2];
     const at=h.alive&&!h.down?h.pos:pelvis;
     if(at.distanceToSquared(camera.position)>1400)continue;
     const y=groundY(at.x,at.z),height=at.y-y;
     const plane=height>1.2&&h.alive&&!h.down?at.y:y;
     if(!Number.isFinite(plane)||plane<-500||plane>1200)continue;
     if(h.alive&&!h.down){
      const a=left.y-plane,b=right.y-plane;
      const nearest=Math.min(a,b);
      if(nearest<-.58||nearest>1.14)continue;
      const light=Math.max(0,1-.71*Math.max(0,nearest-.15));
      marks.push([at.x,plane,at.z,1.35,1.12,.34*light,h.yaw]);
      if(at.distanceToSquared(camera.position)<280){
       for(const foot of [left,right]){
        const y0=foot.y-plane;
        if(y0<.54)marks.push([foot.x,plane,foot.z,.4,.58,.68*Math.min(1,(.55-y0)*2.3),h.yaw]);
       }
      }
     }else if(height>-.4&&height<.75){
       const d=Math.atan2(pelvis.x-h.j[0].x,pelvis.z-h.j[0].z);
       marks.push([at.x,plane,at.z,1.33,2.16,.5,d]);
     }
    }
   }
  }
  if(!which&&scene===G.scene&&G.lvl===1&&G.mineLamps){
   v.lamps=G.mineLamps.heads.map(h=>[...h.at.toArray(),h.power]);
  }
  return v;
 }
 // Discard retired GPU handles as well as the corresponding local snapshots.
 // Each still-live object can be re-uploaded when a later checkpoint uses it.
 reclaim(meta){
  const out={nodes:[],bones:[],meshes:[],materials:[],images:[],batches:[]};
  const recent=this.seq-120,cold=this.seq-this.retireAge;
  const stale=entry=>entry.seen<cold||(entry.seen<recent&&!entry.owner.deref());
  for(const [id,at] of this.living)if(at<cold){
   out.nodes.push(id);this.living.delete(id);
   if(this.inst.delete(id))out.batches.push(id);
   if(this.weatherBatches.delete(id))out.batches.push(id);
  }
  for(const [id,at] of this.skinAge)if(at<cold){out.bones.push(id);this.skinAge.delete(id)}
  for(const [id,entry] of this.shapes)if(stale(entry)&&!(entry.library&&entry.owner.deref())){
   out.meshes.push(entry.id);this.shapes.delete(id);
  }
  const keep=new Set();
  for(const [id,entry] of this.surfaces){
   if(stale(entry)){out.materials.push(id);this.surfaces.delete(id)}
   else for(const tid of entry.deps)keep.add(tid);
  }
  for(const [id,entry] of this.knownImages)if(!keep.has(id)&&stale(entry)&&!(entry.fixed&&entry.owner.deref())){
   if(entry.fixed)this.fixedImages.delete(entry.fixed);
   entry.stale=true;this.knownImages.delete(id);out.images.push(id);
  }
  meta.retire=out;
 }
 flush(meta,layers){
  if(this.seq%240===0)this.reclaim(meta);
  if(layers.length){
   const u=IN.u;
   meta.winter=[u.uSnowCov.value,u.uSnowY.value,u.uSnowR.value,u.uInK.value,IN.boxes.slice(0,4),IN.wins.slice(0,12),actorLampState()];
  }
  meta.weather=this.weather;meta.views=layers.filter(Boolean);meta.materials=this.materials;meta.changes=this.mutations;
  meta.bones=[...this.skelFrame.values()];
  this.send(3,meta,this.poses.slice(0,this.used));
 }
}
