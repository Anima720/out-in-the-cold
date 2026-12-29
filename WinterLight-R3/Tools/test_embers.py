"""Godot R2 impact comparison. The player fires at actual level surfaces.
After firing, a second fixed QA camera reads the same running simulation."""
import json,sys
from runtime import SHOTS
from qa_browser import game,frame

args=sys.argv[1:]
q=next((k for k in args if k in ('low','medium','high')),'medium')
size=(1920,1080) if 'full' in args else (1440,810)
cases=[
 ('snow', 'snow',1.16,-10,1.23,0,-12.55),
 ('metal','metal',11.32,-13.31,11.33,.64,-10.5),
 ('stone','rock',10,-40.77,10,.145,-45),
 ('concrete','concrete',3.31,-11.83,3.07,.52,-14.7),
 ('timber','wood',-6,-8.61,-6.14,.62,-11.4),
 ('plank','wood',4.2,-1.2,4.16,.55,-3.5),
 ('cabinet','metal',-4.22,1.85,-6.85,1.55,2.07),
]
records=[]
with game(*size,'q='+q+'&god=1&profile=1&adaptive=0') as (pg,ev):
 pg.add_style_tag(content='#ui,#hud,.aim,.vignette{visibility:hidden!important}')
 ev("""()=>{
   // Independent reproducible R2 camera fixture. No substitute scene or hit.
   let s=73949;Math.random=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296};
   __begin(4);
   const T=__THREE,F=__G.fx,G=__G,P=__P,W=__WP,hit=F.impact;
   const lens=new T.PerspectiveCamera(41,innerWidth/innerHeight,.034,950);
   let observation,seen=[],aim=null;
   F.impact=(p,n,m)=>{seen.push({m,p:p.toArray(),n:n.toArray()});return hit(p,n,m)};
   window.ashPlace=([name,mat,x,z,X,Y,Z])=>{
     window.fieldLens=null;W.hidden=false;
     const gy=__phys.groundY(x,z),y=name==='cabinet'?.15:gy;
     P.pos.set(x,y,z);P.vel.setScalar(0);P.camY=y;P.yaw=0;P.pitch=0;
     __sim(.63,.02);
     aim=new T.Vector3(X,Y+(mat==='rock'?__phys.groundY(X,Z):0),Z);
     const c=G.camera.position;
     P.yaw=Math.atan2(c.x-X,c.z-Z);
     P.pitch=Math.atan2(aim.y-c.y,Math.hypot(c.x-X,c.z-Z));
     __sim(.31,.02);
     const h=__phys.raycast(c,G.camera.getWorldDirection(new T.Vector3()),35,null,{factionSkip:'us',noCorpse:true,noGlass:true});
     return [h?.mat,h?.point?.toArray(),c.toArray(),P.enabled,W.hidden,G.state,G.lvl]
   };
   window.ashShot=mat=>{
     const before=[W.ammo,G.stats.shots,F.decalN];
     // Reset the test random stream immediately before the real input so
     // the number of asynchronous opening frames cannot shift the shot.
     s=473357+G.stats.shots*31;
     seen=[];
     __input.lmb=__input.lmbPressed=true;__sim(.01,.01);__input.lmb=false;
     const event=seen.find(e=>e.m===mat);
     if(!event)return {mat,before,seen,after:W.ammo};
     const point=new T.Vector3().fromArray(event.p),n=new T.Vector3().fromArray(event.n);
     const ref=G.camera.position.clone().sub(point).normalize();
     const side=new T.Vector3().crossVectors(ref,new T.Vector3(0,1,0)).normalize();
     if(mat==='snow')side.negate();
     observation={point,n,eye:ref.lerp(n,.26).addScaledVector(side,.49).normalize()};
     return {mat,before,seen,event,after:[W.ammo,G.stats.shots,F.decalN],cell:F.decalN===before[2]?-1:F.decalCell.array[before[2]],stream:s};
   };
   window.ashView=kind=>{
     W.hidden=kind!=='play';window.fieldLens=null;
     if(W.hidden){
       const {point,n,eye}=observation,zoom=kind==='mark';
       const target=point.clone();if(!zoom)target.y+=.141;
       lens.position.copy(point).addScaledVector(eye,zoom?.83:1.66);
       lens.fov=zoom?23:45;lens.lookAt(target);lens.updateProjectionMatrix();lens.updateMatrixWorld(true);
       window.fieldLens=lens;
     }
     const v=window.fieldLens||G.camera;
     return {origin:v.position.toArray(),direction:v.getWorldDirection(new T.Vector3()).toArray(),fov:v.fov,
       alpha:F.alpha.n,chips:F.debrisMesh.count,lines:F.streaks.geo.instanceCount,micro:F.fragments?.n??0,
       decals:F.decalMesh.count,time:G.t,shot:G.stats.shots,ammo:W.ammo}
   };
   window.ashCheckPanel=(sign)=>{
     const mark=F.decalMesh.instanceMatrix.array.slice(((F.decalN+319)%320)*16+12,((F.decalN+319)%320)*16+15);
     const center=new T.Vector3().fromArray(mark);
     if(sign){
       lens.position.copy(center).add(new T.Vector3(.395,sign*.09,sign*.615));
       lens.lookAt(center);lens.fov=32;
       lens.updateProjectionMatrix();lens.updateMatrixWorld(true);
       window.fieldLens=lens;
     }
     return {mark:Array.from(mark),point:observation.point.toArray(),normal:observation.n.toArray()};
   };
   __sim(2.22,.02);
 }""")
 frame(pg,5)
 for case in cases:
  key,mat=case[:2]
  if any(k.startswith('only-') for k in args) and 'only-'+key not in args:continue
  ready=ev('x=>ashPlace(x)',list(case))
  frame(pg,3)
  result=ev('x=>ashShot(x)',mat)
  print(key,ready,result,flush=True)
  if 'event' not in result:
   if 'scout' in args:continue
   raise AssertionError(result)
  assert result['before'][0]-1==result['after'][0] and result['before'][1]+1==result['after'][1]
  if key=='timber':assert result['before'][2]==result['after'][2],result
  elif 'scout' not in args:assert (result['before'][2]+1)%320==result['after'][2],result
  frames=[]
  records.append(dict(key=key,ready=ready,shot=result,frames=frames))
  clock=1
  for tick,kind in [(4,'flash'),(7,'play'),(12,'spray'),(33,'drift'),(150,'mark')]:
   ev('__sim('+str((tick-clock)*.01-1e-7)+',.01)');clock=tick
   if 'brief' in args and kind in ('play','drift'):continue
   state=ev('x=>ashView(x)',kind)
   if 'enhanced' in args:assert state['micro']==(0 if kind=='mark' else 1),state
   frame(pg,5)
   name=key+'_'+kind
   pg.screenshot(path=name+'.png')
   report=pg.rpc(report=True)
   frames.append(dict(name=name,state=state,calls=report.get('calls'),triangles=report.get('triangles')))
   (SHOTS/'events.json').write_text(json.dumps(records,ensure_ascii=False,indent=2),'utf8')
  if key=='cabinet' and 'panels' in args:
   pose=ev('ashCheckPanel(0)')
   print('Cabinet real contact and render plane',pose,flush=True)
   assert abs(pose['point'][0]+6.85)<.001 and pose['normal']==[1,0,0]
   # The drawer front from the original authored rack is at x=-6.730.
   assert abs(pose['mark'][0]+(6.728 if 'enhanced' in args else 6.841))<.0001
   assert all(abs(a-b)<.0001 for a,b in zip(pose['point'][1:],pose['mark'][1:]))
   (SHOTS/'panel.json').write_text(json.dumps(pose,indent=2),'utf8')
   for side in (-1,1):
    ev('x=>ashCheckPanel(x)',side)
    frame(pg,5)
    pg.screenshot(path='cabinet_angle_'+str(side)+'.png')
 if 'scout' not in args:assert records
 print('PASS original player shots, impacts, ammunition, captured surfaces',len(records),flush=True)
 check=next((k[8:] for k in args if k.startswith('against-')),None)
 if check:
  assert check.isidentifier()
  before=json.loads((SHOTS.parent/check/'events.json').read_text('utf8'))
  expected={item['key']:item for item in before}
  for item in records:
   old=expected[item['key']]
   assert old['shot']==item['shot'],(old['shot'],item['shot'])
   previous={row['name']:row['state'] for row in old['frames']}
   for row in item['frames']:
    state=previous[row['name']]
    for k,v in row['state'].items():
     if k!='micro':assert state[k]==v,(item['key'],row['name'],k,state[k],v)
  print('PASS hit, ammo, original random stream, poses, times and R2 pools match',check,flush=True)

