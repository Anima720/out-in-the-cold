"""R2 epilogue paths, full cabin dialogue, cut from searchlight to pilot and back to the winch."""
import json,sys
from qa_browser import game,frame
with game(1920,1080,'q=high&profile=1&adaptive=0&god=1') as (pg,ev):
 ev("()=>{__G.showTitle();window.__cineFree=true}")
 frame(pg,4);ev("()=>{__G.replayFilm('full')}")
 frame(pg,7)
 rows={}
 for at,name in [(17.,'car'),(22.5,'hood'),(27.1,'seat'),(29.,'driver'),(32.2,'passenger'),(36.,'skyline'),(47.2,'relay'),(49.4,'fuselage'),(50.54,'copilot'),(51.03,'rescue'),(52.2,'hands'),(53.4,'hoist'),(55.85,'cable')]:
  ev("t=>{__sim(Math.max(0,t-__cine.t),.025)}",at)
  frame(pg,18)
  row=ev("""()=>{const f=__cine,c=__G.camera,H=f.heli;
   const point=n=>n?-n.getWorldPosition(c.position.clone()).applyMatrix4(c.matrixWorldInverse).z:null;
   return {t:f.t,eye:point(H?.pilot),second:point(H?.copilot),clerk:point(H?.operator),hook:point(H?.hook),focus:c.focus,film:__G.state,errors:window.__errors};
  }""")
  stats=pg.rpc(report=True)
  row.update(dof=stats['lenses'][0],tris=stats['triangles'],lights=stats['lights'][0],passes=[v['kind'] for v in stats['views']])
  assert not row['errors'] and row['film']=='cine' and row['tris']>6000 and abs(row['t']-at)<.05,(name,row)
  if 52.83<=at<57:
   target=row['clerk' if at<54.34 else 'hook']
   assert target is not None and abs(target-row['focus'])<.065,row
  if 50.06<=at<52.83:
   assert row['eye'] is not None
   assert row['dof'][0] and abs(row['focus']-row['eye'])<.06 and abs(row['dof'][2]/1.13-row['eye'])<.07,row
  rows[name]=row
  pg.screenshot(path=name+'.jpg')
  print('PASS',name,row['t'],*[round(x or 0,3) for x in (row['focus'],row['eye'],row['clerk'],row['hook'])],row['tris'],flush=True)
  (pg.folder/'crew.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2),'utf8')
