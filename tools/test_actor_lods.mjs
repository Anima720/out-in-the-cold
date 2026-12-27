import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { G, THREE as T } from '../src/core.js';
import { actorIndices } from '../src/actor-indices.js';
import { updateActorDetail } from '../src/actor-detail.js';

const decode=(data,Type=Uint16Array)=>new Type(Uint8Array.from(Buffer.from(data,'base64')).buffer);
const camera=new T.PerspectiveCamera(72,16/9,.05,2500);
G.state='play';G.quality='medium';
for(const [name,lod] of Object.entries(actorIndices)){
  const d=JSON.parse(readFileSync(new URL('../assets/avatars/'+name+'.json',import.meta.url)));
  const pos=decode(d.pos,Float32Array),full=decode(d.idx),far=decode(lod.distant),shadow=decode(lod.shadow);
  const si=decode(d.si,Uint8Array),sw=decode(d.sw,Uint8Array);
  assert.equal(lod.count,pos.length/3);assert.equal(lod.full,full.length);
  const id=Array.from({length:lod.count},(_,i)=>i);
  function root(i){while(i!==id[i]){id[i]=id[id[i]];i=id[i];}return i;}
  for(let i=0;i<full.length;i+=3){
    const r=root(full[i]);
    id[root(full[i+1])]=id[root(full[i+2])]=r;
  }
  let cross=0;
  for(let i=0;i<far.length;i+=3)if(root(far[i])!==root(far[i+1])||root(far[i])!==root(far[i+2]))cross++;
  console.log(name,'UV islands crossed',cross);
  assert.equal(cross,0,'visible simplification must not bridge UV islands');
  for(const ix of [far,shadow]){
    assert.ok(ix.length<full.length*.4 && ix.length%3===0);
    assert.ok(ix.every(i=>i<lod.count));
    for(let i=0;i<ix.length;i+=3)assert.equal(new Set(ix.subarray(i,i+3)).size,3);
  }
  const geo=new T.BufferGeometry();
  geo.setIndex(new T.BufferAttribute(full,1));
  geo.setAttribute('position',new T.BufferAttribute(pos,3));
  const model={name,g:geo},make=()=>({av:{model,mesh:new T.SkinnedMesh(geo)}});
  const a=make(),b=make(),crew=make();crew.av.crew=true;
  G.humans=[a,b,crew];
  const near=a.av.mesh,distant=b.av.mesh;
  near.position.z=-3;distant.position.z=-24;
  const verify=(mesh,ix)=>{
    const g=mesh.geometry,{start,count}=g.drawRange;
    assert.deepEqual(g.index.array.subarray(start,start+count),ix);
    assert.equal(g.attributes.position,geo.attributes.position);
  };
  const shadowHook=distant.onBeforeShadow;
  G.quality='high';updateActorDetail(camera);
  assert.equal(distant.geometry,geo);
  assert.equal(distant.onBeforeShadow,shadowHook,'full resolution never prepares reduced indices');
  G.quality='medium';
  updateActorDetail(camera);verify(near,full);verify(distant,far);
  assert.equal(crew.av.mesh.geometry,geo);
  for(const mesh of [near,distant]){
    mesh.onBeforeShadow(null,null,null,null,mesh.geometry);verify(mesh,shadow);
    mesh.onAfterShadow(null,null,null,null,mesh.geometry);
    verify(mesh,mesh===near?full:far);
  }
  distant.position.z=-13;near.position.z=-13;
  updateActorDetail(camera);verify(near,full);verify(distant,far);
  camera.fov=30;camera.updateProjectionMatrix();
  updateActorDetail(camera);verify(distant,full);
  camera.fov=72;camera.updateProjectionMatrix();G.quality='high';
  updateActorDetail(camera);assert.equal(near.geometry,geo);
  G.quality='medium';G.state='cine';updateActorDetail(camera);assert.equal(distant.geometry,geo);
  G.state='play';
  // Rasterize the actual skinned outline. The span is two metres, with
  // four samples per pixel at a 128-pixel body height. Include flexed
  // knees and elbows so a seam opening in motion counts against overlap.
  let worst=1,worstCast=1;
  const N=512,verts=new Float32Array(lod.count*2);
  const raster=indices=>{
    const out=new Uint8Array(N*N);
    for(let k=0;k<indices.length;k+=3){
      const a=indices[k]*2,b=indices[k+1]*2,c=indices[k+2]*2;
      const x=verts[a],y=verts[a+1],u=verts[b],v=verts[b+1],s=verts[c],t=verts[c+1];
      const x0=Math.max(0,Math.ceil(Math.min(x,u,s))),x1=Math.min(N-1,Math.floor(Math.max(x,u,s)));
      const y0=Math.max(0,Math.ceil(Math.min(y,v,t))),y1=Math.min(N-1,Math.floor(Math.max(y,v,t)));
      for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++){
        const A=(u-x)*(j-y)-(v-y)*(i-x),B=(s-u)*(j-v)-(t-v)*(i-u),C=(x-s)*(j-t)-(y-t)*(i-s);
        if((A>=0&&B>=0&&C>=0)||(A<=0&&B<=0&&C<=0))out[j*N+i]=1;
      }
    }
    return out;
  };
  for(const flex of [0,.7])for(const yaw of [0,.45,.97,1.57,2.42]){
    const anim=d.bind.map((m,i)=>{
      const bone=[8,9].includes(i)?8:[12,13].includes(i)?12:[15,16].includes(i)?15:[18,19].includes(i)?18:-1;
      if(bone<0)return new T.Matrix4();
      const [x,y,z]=d.bind[bone].slice(12);
      return new T.Matrix4().makeTranslation(x,y,z).multiply(new T.Matrix4().makeRotationX((bone===8||bone===18?-1:1)*flex)).multiply(new T.Matrix4().makeTranslation(-x,-y,-z));
    });
    const p=new T.Vector3(),q=new T.Vector3(),v=new T.Vector3();
    for(let i=0;i<lod.count;i++){
      p.fromArray(pos,3*i);q.setScalar(0);
      for(let k=i*4;k<i*4+4;k++)if(sw[k])q.addScaledVector(v.copy(p).applyMatrix4(anim[si[k]]),sw[k]/255);
      verts[i*2]=(1+Math.cos(yaw)*q.x+Math.sin(yaw)*q.z)*N/2;
      verts[i*2+1]=(.05+q.y)*N/2;
    }
    const ref=raster(full);
    for(const ix of [far,shadow]){
      const test=raster(ix);
      let inter=0,union=0;
      for(let i=0;i<ref.length;i++){inter+=test[i]&ref[i];union+=test[i]|ref[i];}
      if(ix===far)worst=Math.min(worst,inter/union);else worstCast=Math.min(worstCast,inter/union);
    }
  }
  console.log(name,'triangles',full.length/3,far.length/3,shadow.length/3,'min outline IoU',worst,worstCast);
  assert.ok(worst>.96&&worstCast>.93);
}
