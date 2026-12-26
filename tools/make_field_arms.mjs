// Offline rebuild of the carried models, from the same components as the view models.
// npm install --prefix shots/bake meshoptimizer@1.3.0
// node tools/make_field_arms.mjs shots/bake/node_modules/meshoptimizer/index.js
import {writeFileSync} from 'node:fs';
import {deflateRawSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import * as T from 'three';
import {Builder} from '../src/geom.js';
import {carbine} from '../src/carbine.js';
import {kalashnikov} from '../src/model-ak.js';
import {machineGun} from '../src/model-pkm.js';
import {servicePistol} from '../src/model-1911.js';
import {grenadeTube,rocketBody} from '../src/model-launcher.js';
import {workshop} from '../src/model-kit.js';
import {microSight,windowSight,prismSight} from '../src/optic-shop.js';
import {buildM203,buildMasterkey} from '../src/model-underbarrel.js';

const {MeshoptSimplifier:S}=await import(process.argv[2]?pathToFileURL(process.argv[2]).href:'meshoptimizer');
await S.ready;
// Only the geometry and the atlas coordinates are baked. Materials are identified
// by name; the runtime draws metal, grip, glass and timber in a single batch.
globalThis.document={createElement(){return {getContext(){return {
  createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){},fillRect(){},fillText(){}
}}}}};
const VM={};
for(const key of ['anodized','chrome','grip','ink','fiber','bore','dull','shell','default','gun','poly','black','lens','lensA','light']){
  const mat=new T.MeshStandardMaterial();mat.name=key;VM[key]=mat;
}
const R=workshop(VM);
R.stamp.name='stamp';R.laminate.name='laminate';
const groups={},add=id=>groups[id]=new T.Group();
const m4=carbine(VM,add('m4'));
const split=(id,part)=>{
  if(!part)return;
  add(id).add(part);part.visible=true;
};
split('aperture',m4.rs);
for(const [key,spec] of Object.entries({
  ak:{ub:true},ak12:{rail:true,ub:true},smg:{smg:true},svd:{ext:.24,barrel:.009,mag:'short',scope:true},
  saiga:{ext:-.06,barrel:.016,muzR:.022,mag:'box'}})){
  const a=kalashnikov(VM,add(key),spec);
  if(a.bracket){
    if(key==='ak')split('bracket',a.bracket);
    else a.bracket.removeFromParent();
  }
}
machineGun(VM,add('pkm'),[0,.036,-.02],.15,.066);
servicePistol(VM,add('pistol'));
grenadeTube(VM,add('rpg'),.06,.068,-.53);
const rocket=new Builder();
rocketBody(rocket,.06,-.53,false);rocket.build(R,groups.rpg);
for(const [key,group] of Object.entries({gl:buildM203(VM,false),gp:buildM203(VM,true),shotgun:buildMasterkey(VM)}))
  groups[key]=group.g;
const ret=()=>new T.Object3D();
for(const [key,{g}] of Object.entries({reddot:microSight(VM,ret(),.066),holo:windowSight(VM,ret(),.07),x2:prismSight(VM,ret(),ret(),.15)})){
  // The vertical riser is sized to each receiver in the assembled model.
  split('riser_'+key,g.userData.riser);groups[key]=g;
}

const types={anodized:0,grip:1,laminate:2,chrome:3,glass:4,fiber:5,ink:6,stamp:7,bore:8};
const v=new T.Vector3(),n=new T.Vector3(),normal=new T.Matrix3();
const rgb=new T.Color(),SNAP=30000, q=x=>Math.round(x*SNAP);
function extract(g){
  const ids=[],verts=[],locked=[],lookup=new Map();
  g.updateMatrixWorld(true);
  g.traverseVisible(m=>{
    if(!m.isMesh)return;
    const typ=types[m.material.isShaderMaterial?'glass':m.material.name];
    if(typ===undefined)throw Error('material '+m.material.name);
    const {attributes:a,index}=m.geometry, p=a.position;
    normal.getNormalMatrix(m.matrixWorld);
    const idx=[];
    for(let i=0;i<p.count;i++){
      v.fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld);
      n.fromBufferAttribute(a.normal,i).applyNormalMatrix(normal);
      if(a.color)rgb.fromBufferAttribute(a.color,i);
      else rgb.set(typ===4?0x35637a:typ===5?0xff7a26:0x12171b);
      if(typ===8)rgb.set(0x0c0f10);
      // A subpixel label follows its receiver. Lifting it by a tenth of a
      // millimetre separates its two triangles after position quantisation.
      const label=typ===6||typ===7;
      if(label)v.addScaledVector(n,.00012);
      const point=[q(v.x),q(v.y),q(v.z),...n.toArray().map(f=>Math.round(f*127)),
        ...rgb.toArray().map(f=>Math.round(Math.sqrt(T.MathUtils.clamp(f,0,1))*255)),typ,
        label?Math.round(a.uv.getX(i)*65535):0,label?Math.round(a.uv.getY(i)*65535):0];
      const k=point.join(',');
      if(!lookup.has(k)){lookup.set(k,verts.length);verts.push(point);locked.push(+label);}
      idx.push(lookup.get(k));
    }
    if(index)for(const i of index.array)ids.push(idx[i]);
    else for(const i of idx)ids.push(i);
  });
  return {verts,locks:Uint8Array.from(locked),indices:Uint32Array.from(ids)};
}
function reduce(key,source){
  const {verts,indices,locks}=source;
  const pos=new Float32Array(verts.length*3), attr=new Float32Array(verts.length*7);
  for(const [i,t] of verts.entries()){
    for(let j=0;j<3;j++){
      pos[i*3+j]=t[j]/SNAP;
      attr[i*7+j]=t[j+3]/127;
      attr[i*7+j+3]=t[j+6]/255;
    }
    attr[i*7+6]=t[9];
  }
  // Keep a hierarchy of index buffers. Preserve the baked bevel normals,
  // magazine ribs and painted controls, and discard hidden subpixel islands.
  const large=['m4','ak','ak12','smg','svd','saiga','pkm','rpg'].includes(key);
  const medium=['pistol','gl','gp','shotgun','reddot','holo','x2'].includes(key);
  const limits=large?[8500,2150,546]:medium?[3200,760,168]:[640,168,40];
  const parts=Array.from({length:9},()=>[]);
  for(let i=0;i<indices.length;i+=3)parts[verts[indices[i]][9]].push(indices[i],indices[i+1],indices[i+2]);
  const levels=[[],[],[]];
  for(const [typ,list] of parts.entries()){
    if(!list.length)continue;
    if(typ===6||typ===7){levels[0].push(...list);continue;}
    let prior=Uint32Array.from(list);
    for(let k=0;k<3;k++){
      const eps=[.00135,.00065,.00033][k],weight=[1,1,1,1.7,1.7,1.7,.37].map(w=>w*eps);
      const budget=Math.max(18,Math.ceil(limits[k]*list.length/indices.length));
      const [next]=S.simplifyWithAttributes(prior,pos,3,attr,7,weight,null,
        Math.min(prior.length,budget*3),[.0035,.009,.042][k],
        ['Sparse','Permissive','Prune','ErrorAbsolute']);
      prior=next;
      levels[k].push(...prior);
    }
  }
  if(levels.some(x=>!x.length))throw Error(key+' lost a level');
  return levels;
}
const models={};let total=0;
for(const [key,g] of Object.entries(groups)){
  const mesh=extract(g),levels=reduce(key,mesh);
  const combined=Uint32Array.from(levels.flatMap(idx=>Array.from(idx)));
  const [remap,count]=S.compactMesh(combined);
  if(count>65535)throw Error('field index overflow');
  const data=Buffer.alloc(18*count+2*combined.length);
  for(const [old,p] of mesh.verts.entries()){
    const i=remap[old];
    if(i===undefined||i===0xffffffff)continue;
    for(let j=0;j<3;j++){
      data.writeInt16LE(p[j],(j*count+i)*2);
      data.writeInt8(p[j+3],(j+6)*count+i);
      data.writeUInt8(p[j+6],(j+9)*count+i);
    }
    data.writeUInt8(p[9],12*count+i);
    data.writeUInt16LE(p[10],(7*count+i)*2);
    data.writeUInt16LE(p[11],(8*count+i)*2);
  }
  for(let i=0;i<combined.length;i++)data.writeUInt16LE(combined[i],18*count+2*i);
  const packed=deflateRawSync(data,{level:9});
  models[key]={count,ranges:levels.map(x=>x.length),bytes:packed.toString('base64')};
  console.log(key,mesh.indices.length/3,levels.map(x=>x.length/3).join('/'),count,packed.length);
  total+=packed.length;
}
console.log('bytes',total);
writeFileSync('src/field-meshes.js','// Generated by tools/make_field_arms.mjs. Rebuild after editing a component.\nexport const fieldMeshes={\n'+
  Object.entries(models).map(([k,v])=>'  '+k+':'+JSON.stringify(v)).join(',\n')+'\n};\n');
