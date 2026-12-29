"""QA-only checks for avatar palette switches, preserved R2 contacts and seams."""
from qa_browser import game,frame
import json,os,sys
with game(1280,720,'q=high&god=1&adaptive=0') as (p,ev):
 ev(r"""__begin(1);__sim(.47);__G.camHideOff=true;__P.pos.set(.43,1.45,28.7);
 __WP.hidden=true;
 window.exhibit=(a)=>{
   const [fac,name,head,kind,weapon,attachment]=a;
   if(window.man)man.remove();
   const h=window.man=new __Human(fac,{head:head||undefined,name,gunKind:kind});
   h.invuln=true;h.pos.set(-.19,1.45,26.25);h.dropWeapon=weapon;
   h.dropAtt={optic:'reddot',under:attachment};
   h.noWeapon=!!h.av.crew;h.aim.set(0,.006,-1).normalize();h.yaw=0;h.phase=.32;
   h.aimT=h.aimTarget=.953;__sim(.45,1/60);__WP.hidden=true;
   return [h.av.model.name,h.pos.toArray()]
 };
 window.rigCheck=()=>{
   const h=man,av=h.av,m=av.mesh,kit=m.children[0],c=__G.camera.clone(),q=__G.quality;
   const errors=[],assert=(truth,msg)=>{if(!truth)errors.push(msg)};
   const stamp=()=>JSON.stringify([h.j.map(v=>v.toArray()),av.bones.map(v=>v.matrixWorld.toArray()),h.weaponUp,h.hp,h.pos,h.aim,h.aimT,h.recoil]);
   const original=stamp(),check=(meters,zoom=1)=>{
     c.position.copy(m.position);c.position.z+=meters;
     return av.portrait(h,c,zoom)
   };
   const pass=(mesh)=>{
     const g=mesh.geometry,sk=mesh.skeleton,a=g.attributes,N=a.position.count;
     let max=0,off=0,weights=0,hand=0,vest=0,sliver=0;
     for(let i=0;i<N;i++){
       const x=a.position.getX(i),y=a.position.getY(i),z=a.position.getZ(i);
       if(!Number.isFinite(x+y+z+a.normal.getX(i)+a.uv.getY(i)))off++;
       let sum=0;
       for(let j=0;j<4;j++){
         const id=a.skinIndex.array[i*4+j],w=a.skinWeight.array[i*4+j];
         max=Math.max(max,id);sum+=w;
         if(w&&id>=26)hand++;
       }
       if(sum!==255)weights++;
     }
     const ii=g.index.array;let invalid=0;
     for(let i=0;i<ii.length;i++)if(ii[i]>=N)invalid++;
     if(mesh===kit&&['PRICE','GRINCH'].includes(h.name)){
       for(const id of ii){
         if(Math.abs(a.position.getX(id)-.027)<.00001&&Math.abs(a.position.getY(id)-1.35322)<.00001&&Math.abs(a.position.getZ(id)-.163)<.00001)sliver++;
       }
     }
     for(const b of sk.bones)if(!b.matrixWorld.elements.every(Number.isFinite))off++;
     for(const inv of sk.boneInverses)if(!inv.elements.every(Number.isFinite))off++;
     assert(!sliver,'scarf duplicate '+sliver);
     assert(!invalid&&!off&&!weights&&max<sk.bones.length,'out of range mesh '+[invalid,off,weights,max,sk.bones.length]);
     if(mesh===kit)assert(hand>1000&&max===57,'hand rig '+[hand,max]);
     return {name:g.name,verts:N,triangles:ii.length/3,palette:sk.bones.length,max,off,invalid,weights,hand,sliver};
   };
   assert(!check(51),'remote first');const baseM=m.geometry,baseK=kit?.geometry,R=m.skeleton;
   let rem=R.bones.map(b=>b.matrixWorld.toArray());
   const result={id:h.name,model:av.model.name,weapon:h.carryFit?.key,source:baseM.index.count/3,clothes:av.clothing?.near.index.count/3||baseK?.index.count/3};
   assert(check(1),'near');
   result.body=pass(m);if(kit)result.outfit=pass(kit);
   const local=m.geometry,gear=kit?.geometry,L=m.skeleton;
   const poses=[];
   for(const [quality,length] of [['low',2.75],['medium',4.35],['high',5.5]]){
     __G.quality=quality;
     assert(!check(35),'reset '+quality);
     assert(!check(length*1.04),'hysteresis enter '+quality);
     assert(check(length*.94),'enter '+quality);
     assert(check(length*1.18),'remain '+quality);
     assert(!check(length*1.33),'leave '+quality);
     assert(m.geometry===baseM&&m.skeleton===R,'body return '+quality);
     if(kit)assert(kit.geometry===baseK&&kit.skeleton===R,'gear return '+quality);
     assert(check(12,.134),'scope '+quality);
     assert(m.geometry===local&&m.skeleton===L,'body cache '+quality);
     if(kit)assert(kit.geometry===gear&&kit.skeleton===L,'gear cache '+quality);
   }
   __G.quality=q;
   if(kit){
     const idle=()=>[27,30,32,41,46,49,57].map(k=>L.bones[k].matrixWorld.toArray());
     const ready=idle(),start=h.aimT;
     h.aimT=0;check(.98);const relaxed=idle();h.aimT=start;
     if(!h.noWeapon)assert(JSON.stringify(ready)!==JSON.stringify(relaxed),'index did not move');
     for(const prop of ['downed','rag','noWeapon','handL','gesture']){
       const value=h[prop];h[prop]=true;check(.91);
       const ok=L.bones.every(b=>b.matrixWorld.elements.every(Number.isFinite));
       assert(ok,'pose '+prop);poses.push([prop,ok]);h[prop]=value;
     }
     check(1.04);
     const cmp=L.bones.slice(26).map(b=>b.matrixWorld.determinant());
     assert(cmp.every(d=>d>.5&&d<1.5),'determinant '+cmp.join(','));
     result.determinant=[Math.min(...cmp),Math.max(...cmp)];
   }
   assert(stamp()===original,'game joint mutation');
   result.errors=errors;result.poses=poses;
   return result;
 };void 0""")
 frame(p,7)
 p.wait_for_function("!document.querySelector('.staging:not([hidden])')")
 profiles=[
  ['us','TRUCK','head_truck','rifle','m4'],['us','GRINCH','head_grinch','rifle','m4','gl'],
  ['us','SANDMAN','head_helmet','rifle','m4','shotgun'],['us','PRICE','head_price','rifle','m4'],
  ['us','YURI','head_yuri','rifle','ak'],['us','ANYA','head_grinch','rifle','ak'],
  ['us','KOLYA','head_helmet','rifle','m4'],['us','RESCUER','head_truck','rifle','m4'],
  ['ru','',None,'rifle','ak'],['ru','',None,'rifle','ak12','gl'],['ru','',None,'rifle','smg'],
  ['ru','',None,'rifle','saiga'],['ru','',None,'rifle','svd'],['ru','',None,'rifle','mp5'],
  ['jg','',None,'rifle','pkm'],['kr','',None,'rifle','ak']
 ]
 results=[]
 for row in profiles:
  ev('a=>exhibit(a)',row);frame(p,3)
  obs=ev('()=>rigCheck()');results.append(obs)
  print('ISSUE' if obs['errors'] else 'PASS',row,obs['model'],obs['body']['triangles'],obs.get('outfit',{}).get('triangles'),obs['errors'],flush=True)
  (p.folder/'rig.json').write_text(json.dumps(results,indent=2),'utf8')
 assert not any(row['errors'] for row in results),[(row['id'],row['errors']) for row in results if row['errors']]
