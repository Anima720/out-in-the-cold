"""QA only. Paired exposures in the real railway, station and valley scenes.
Lens positions are derived from R2 planting matrices, never the revised mesh."""
from qa_browser import game, frame
import json, os, sys
width=int(os.environ.get('TAIGA_WIDTH', '1440'))
qual=os.environ.get('TAIGA_QUALITY', 'high' if '--high' in sys.argv else 'medium')
select=set(os.environ.get('TAIGA_KEYS','').split())
ext=os.environ.get('TAIGA_EXT','jpg')
shots={}
with game(width,round(width*9/16),'q='+qual+'&adaptive=0&god=1&profile=1') as (pg, ev):
 pg.add_style_tag(content='#ui,#hud,.aim,.vignette{visibility:hidden!important}')
 ev(r"""
 window.forestPlate=()=>{
  const V=__THREE.Vector3,M=__THREE.Matrix4;
  const trees=[],g=__G,c=g.camera,original=window.taigaLens=c.clone();
  g.scene.updateMatrixWorld(true);
  g.scene.traverseVisible(o=>{
   if(!Array.isArray(o.batches)||typeof o.gather!=='function')return;
   for(const b of o.batches){
     const m=b.meshes?.[0]; if(!m)continue;
     const kind=__TREE.geo.findIndex((v,i)=>m.geometry===v.trunk||m.geometry===__TREE.distant[i].crown);
     if(kind<0)continue;
     for(const seed of b.live){
      const mat=new M().multiplyMatrices(o.matrixWorld,seed.matrix),a=mat.elements;
      const base=new V(a[12],a[13],a[14]);
      const s=Math.hypot(a[0],a[1],a[2]),sy=Math.hypot(a[4],a[5],a[6]);
      const dist=base.distanceTo(c.position);
      const near=__TREE.geo[kind].trunk===m.geometry;
      trees.push({kind,mat,base,s,sy,dist,near});
     }
   }
  });
  trees.sort((a,b)=>a.dist-b.dist||a.base.x-b.base.x||a.base.z-b.base.z);
  const stamp=[trees.length,0,0,0,0,0],near=[0,0,0],far=[0,0,0];
  for(const t of trees){
   (t.near?near:far)[t.kind]++;
   stamp[1]+=Math.round(1e3*t.base.x);
   stamp[2]+=Math.round(1e3*t.base.y);
   stamp[3]+=Math.round(1e3*t.base.z);
   stamp[4]+=Math.round(1e4*t.s);
   stamp[5]+=Math.round(1e4*t.sy);
  }
  window.taigaTrees=trees;
  const baked=__TREE.distant.map(d=>{
   const t=d.mat?.map;if(!t?.image?.data)return null;
   const {width,height,data}=t.image;
   let lit=0,opaque=0;
   for(let i=0;i<data.length;i+=4)if(data[i+3]>64){
    opaque++;lit+=data[i]+data[i+1]+data[i+2];
   }
   return {width,height,mips:t.generateMipmaps,opaque,rgb:Math.round(lit/Math.max(1,opaque))};
  });
  return {stamp,near,far,eye:c.position.toArray(),s:g.s,clock:g.t,ck:g.lvl,w:g.v,baked};
 };
 window.treeLens=([mode,kind=0,swing=0])=>{
   const V=__THREE.Vector3,c=window.fieldLens=taigaLens.clone();
   const at=new V(),look=new V(0,0,-1).applyQuaternion(c.quaternion);
   let sample=null;
   if(mode==='actual'){}
   else if(['bank','sweep','ridge','prism','edge'].includes(mode)){
     const xz=mode==='sweep'?.8:mode==='bank'?1.19:mode==='edge'?.41:1.37;
     const ray=new V(Math.sin(xz*swing),mode==='ridge'||mode==='prism'?.12:.14,-Math.cos(xz*swing)).normalize();
     c.position.y+=mode==='ridge'||mode==='prism'?11.2:mode==='edge'?5.3:1.64;
     c.fov=mode==='prism'?12.5:mode==='edge'?28:mode==='ridge'?41:58;
     c.lookAt(at.copy(c.position).add(ray));
   }else{
     const t=taigaTrees.find(t=>t.kind===kind&&t.near&&t.s>.57)||taigaTrees.find(t=>t.kind===kind&&t.near)||taigaTrees.find(t=>t.near)||taigaTrees[0];
     if(!t)return null;
     sample={base:t.base.toArray(),kind:t.kind,near:t.near,s:t.s};
     const dir=new V().subVectors(c.position,t.base);dir.y=0;dir.normalize();
     dir.applyAxisAngle(new V(0,1,0),swing);
     const h=[8.5,11,6.4][t.kind];
     if(mode==='tree'){
       c.position.copy(t.base).addScaledVector(dir,h*t.sy*1.43);c.position.y+=3.26*t.sy;
       at.copy(t.base);at.y+=h*t.sy*.47;c.fov=43;
     }else if(mode==='twig'){
       c.position.copy(t.base).addScaledVector(dir,2.9*t.s);c.position.y+=(t.kind===1?3.69:1.98)*t.sy;
       at.copy(t.base).addScaledVector(dir,1.08*t.s);
       at.y+=(t.kind===1?3.56:1.84)*t.sy;c.fov=36;
     }else{
       c.position.copy(t.base).addScaledVector(dir,1.48*t.s);c.position.y+=1.15*t.sy;
       at.copy(t.base);at.y+=.986*t.sy;c.fov=48;
     }
     c.lookAt(at);
   }
   c.updateProjectionMatrix();c.updateMatrixWorld(true);
   // Widen/crop from the same camera the R2 eye and sun frusta consult.
   __G.camera.position.copy(c.position);__G.camera.quaternion.copy(c.quaternion);__G.camera.fov=c.fov;
   __G.camera.updateProjectionMatrix();__G.camera.updateMatrixWorld(true);
   return {eye:c.position.toArray(),q:c.quaternion.toArray(),fov:c.fov,sample,errors:__errors};
 };
 window.treeMeasure=()=>{
   let near=0,far=0,all=0,draw=0,missing=0,inView=0; const by=[];
   const eye=window.fieldLens||__G.camera;
   const frustum=new __THREE.Frustum().setFromProjectionMatrix(new __THREE.Matrix4().multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse));
   const target=new __THREE.Vector3();
   __G.scene.traverseVisible(o=>{
     if(Array.isArray(o.batches)&&o.gather)for(const b of o.batches){
       const first=b.meshes[0];
       const kind=__TREE.geo.findIndex((g,j)=>g.trunk===first.geometry||__TREE.distant[j].crown===first.geometry);
       if(kind<0)continue;
       for(let j=0;j<b.live.length;j++){
          const e=b.live[j].matrix.elements;
          target.set(e[12],e[13]+[4.25,5.5,3.2][kind]*e[5],e[14]).applyMatrix4(o.matrixWorld);
          if(!frustum.containsPoint(target))continue;
          inView++;
          if(j>=(first._forestVisible??first.count))missing++;
       }
     }
     if(!o.isInstancedMesh)return;
     const n=o._forestVisible??o.count;
     if(o.material===__TREE.mat)near+=n;
     else if(o.material?.map?.name==='Frosted spruce')far+=n;
     else return;
     all+=o.count;draw+=n;by.push([o.count,n]);
   });
   return {near,far,all,draw,by,inView,missing};
 };
 void 0""")
 def checkpoint(name,ck,secs,step=None):
  ev("""p=>{window.fieldLens=null;__begin(p[0],p[2]||undefined);__sim(p[1],1/60);__WP.hidden=true;__G.camHideOff=true}""",[ck,secs,step])
  frame(pg,7)
  pg.wait_for_function("!document.querySelector('.staging:not([hidden])')")
  obs=ev("()=>forestPlate()")
  shots[name]={'state':obs}
  print('CHECKPOINT',name,obs,flush=True)
  for atlas in obs['baked']:
   if atlas:assert atlas['opaque']>atlas['width']*atlas['height']*.096 and atlas['rgb']>10,atlas
 def snap(name,mode='actual',kind=0,angle=0):
  if select and name not in select:return
  obs=ev("a=>treeLens(a)",[mode,kind,angle])
  if obs is None:
   print('SKIP no visible trees in',name,flush=True)
   return
  frame(pg,6)
  report=pg.rpc(report=True)
  obs.update(triangles=report['triangles'],kind=report['stage'],forest=ev("()=>treeMeasure()"))
  assert not obs['errors'] and obs['triangles']>5000 and obs['forest']['missing']==0,obs
  pg.screenshot(path=name+'.'+ext)
  shots[name]=obs
  (pg.folder/'trees.json').write_text(json.dumps(shots,indent=2),'utf8')
  print('PASS', name,obs['triangles'],obs['forest']['draw'],obs['forest']['all'],flush=True)
 def matches(prefix):
  return not select or any(s.startswith(prefix) for s in select)
 if matches('rail'):
  checkpoint('train',1,1.15)
  snap('rail-play')
  snap('rail-west','bank',0,-1);snap('rail-east','bank',0,1)
  snap('rail-spruce','tree',0);snap('rail-bough','twig',0)
  snap('rail-pine','tree',1);snap('rail-tip','twig',1,.22);snap('rail-trunk','trunk',1,-.4)
  snap('rail-sapling','tree',2,.43)
  snap('rail-range','ridge',0,-1);snap('rail-scope','prism',0,1)
  snap('rail-ledge','edge',0,1)
 if matches('yard'):
  checkpoint('station',4,1.65)
  snap('yard-play');snap('yard-west','bank',0,-1);snap('yard-north','edge',0,-1)
  snap('yard-fir','tree',2);snap('yard-bough','twig',2)
 if matches('ice'):
  checkpoint('river',41,.66)
  snap('ice-play');snap('ice-bank','bank',0,1);snap('ice-hill','sweep',0,-1)
  snap('ice-pine','tree',1);snap('ice-spruce','twig',0)
 if matches('lamp'):
  checkpoint('north',8,2.2,'ridge1')
  snap('lamp-play');snap('lamp-hill','sweep',0,1);snap('lamp-pine','tree',1)
