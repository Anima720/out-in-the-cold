"""Real-time foliage continuity and quality switches in isolated R2 QA."""
from qa_browser import game,frame
import json,os
width=int(os.getenv('TAIGA_WIDTH','1280'))
qual=os.getenv('TAIGA_QUALITY','medium')
with game(width,round(width*9/16),'q='+qual+'&adaptive=0&god=1&profile=1') as (pg,ev):
 pg.add_style_tag(content='#ui,#hud,.aim,.vignette{visibility:hidden!important}')
 ev(r"""
 window.ride=()=>{
  const g=__G,out={clock:g.t,v:g.v,s:g.s,quality:g.renderQuality,live:0,submitted:0,inView:0,plants:[],wrong:0};
  const models=__TREE.geo,layers=__TREE.distant;
  const eye=g.camera;eye.updateMatrixWorld(true);
  const planes=new __THREE.Frustum().setFromProjectionMatrix(new __THREE.Matrix4().multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse));
  const test=new __THREE.Vector3();
  g.scene.traverseVisible(o=>{
    if(!Array.isArray(o.batches)||!o.gather)return;
    for(const b of o.batches){
      const m=b.meshes[0],kind=models.findIndex((x,j)=>x.trunk===m.geometry||layers[j].crown===m.geometry);
      if(kind<0)continue;
      const near=m.geometry===models[kind].trunk;
      const submitted=m._forestVisible??m.count;
      out.live+=m.count;out.submitted+=submitted;
      if(submitted>b.live.length||m.count!==b.live.length)out.wrong++;
      for(let j=0;j<b.live.length;j++){
        const a=b.live[j].matrix.elements;
        test.set(a[12],a[13]+a[5]*[4.25,5.5,3.2][kind],a[14]).applyMatrix4(o.matrixWorld);
        if(!planes.containsPoint(test))continue;
        out.inView++;
        if(j>=submitted)out.wrong++;
        const z=test.z;
        out.plants.push([kind,+near,Math.round(a[12]*1000),Math.round(a[14]*1000),Number(z.toFixed(4)),Number(test.distanceTo(eye.position).toFixed(3))]);
      }
    }
  });
  return out;
 };
 void 0""")
 entries={}
 for name,ck in [('moving',1),('ice',41),('watch',90)]:
  ev("""ck=>{__begin(ck);__sim(.78);__P.yaw=-1.212;__P.pitch=.122;__sim(.12);__WP.hidden=true}""",ck)
  frame(pg,7);pg.wait_for_function("!document.querySelector('.staging:not([hidden])')")
  rows=[];entries[name]=rows
  runs=24 if name=='moving' else 16 if name=='ice' else 7
  for i in range(runs):
   if name=='watch' and i in (1,3,5):
    ev("q=>__profile.setQuality(q)",{1:'low',3:'high',5:'medium'}[i])
    frame(pg,5)
   ev("""__sim(1/30,1/60);__WP.hidden=true;""")
   frame(pg,2)
   d=ev('()=>ride()');rows.append(d)
   assert d['wrong']==0 and d['submitted']<=d['live'],d
   if i<6 or i%4==0 or name=='watch':pg.screenshot(path=f'{name}-{i:02d}.jpg')
  exposure=swaps=0;worst=0.
  for a,b in zip(rows,rows[1:]):
   first={(kind,x,z):(close,depth) for kind,close,x,z,depth,d in a['plants']}
   for kind,close,x,z,depth,d in b['plants']:
    p=first.get((kind,x,z))
    if not p:continue
    exposure+=1;swaps+=int(close!=p[0])
    if name=='moving':worst=max(worst,abs(depth-p[1]-(b['s']-a['s'])))
  print('TRACKS',name,'same tree',exposure,'LOD swaps',swaps,'max frame displacement error',worst,flush=True)
  if name=='moving':
   assert exposure>10 and worst<.003 and abs(rows[0]['s']-rows[-1]['s'])>1
  (pg.folder/'motion.json').write_text(json.dumps(entries),'utf8')
  print('PASS',name,'samples',runs,'scroll',rows[-1]['s']-rows[0]['s'],'peak',max(x['inView'] for x in rows),'unsubmitted visible',sum(x['wrong'] for x in rows),flush=True)
 # The overhead station uses its own instanced colour channel and a reduced
 # canopy. Exercise those views through the existing R2 support actions.
 for label,setup in [
  ('sortie',"__begin(90);__sim(.19);__G.survival.stock[9]=true;__input.pressed.add('Digit9');__sim(3.81,.017)"),
  ('battery',"__begin(90);__sim(.52);__input.down.add('KeyZ');const s=__G.survival;s.phase='combat';s.battery.clear();if(!s.battery.call('field',{x:-4,z:-28}))throw Error('missing fire support');s.battery.missions[0].t=.805")
 ]:
  ev('(()=>{'+setup+'})()')
  frame(pg,7);pg.wait_for_function("!document.querySelector('.staging:not([hidden])')")
  r=pg.rpc(report=True)
  assert r['triangles']>5000 and not ev("window.__errors"),r['triangles']
  pg.screenshot(path=label+'.jpg')
  print('PASS',label,[v['kind'] for v in r['views']],r['triangles'],flush=True)
