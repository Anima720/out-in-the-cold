"""Use the original simultaneous objective, long caption, manual upload and location QA fixture."""
from qa_browser import game,frame
from gd import ROOT
import ast,json
p=ROOT/'Origin/tools/shot_hud.py'
checks={s.targets[0].id:ast.literal_eval(s.value) for s in ast.parse(p.read_text('utf8')).body if isinstance(s,ast.Assign)}
dims=[(640,360),(720,405),(800,450),(854,480),(960,540),(1024,768),(1080,607),(1152,648),(1280,720),(1366,768),(1600,900),(1920,1080)]
with game(*dims[0],'q=medium&god=1&profile=1') as (pg,ev):
 ev('__begin(5)');frame(pg,5)
 ev('__sim(1,.025)')
 report={};bad=[]
 for w,h in dims:
  pg.set_viewport_size(dict(width=w,height=h))
  pg.wait_for_function('innerWidth==%s&&innerHeight==%s'%(w,h))
  frame(pg,8)
  ev(checks['LAYOUT']);ev('__sim(.3)');frame(pg,6)
  pg.wait_for_timeout(535)
  row=ev(checks['MEASURE'])
  assert not ev('window.__errors')
  vis=ev("""()=>{const $=s=>document.querySelector('#ui '+s);
   return Object.fromEntries(['.loc','.obj','.sub','.upl'].map(k=>[k,[$(k).textContent.length,+getComputedStyle($(k)).opacity]]))}""")
  row['visible']=vis
  row['edges']=[k for k,(a,b,c,d) in row['R'].items() if a<0 or b<0 or c>w or d>h]
  row['missing']=[k for k,(l,a) in vis.items() if not l or not a]
  ok=not row['edges'] and not row['hits'] and not row['missing']
  report[str(w)]=row
  print('PASS' if ok else 'ISSUE',w,h,row['edges'],row['hits'],row['missing'],flush=True)
  if not ok:bad.append(w)
  if not ok or w in [640,800,1280,1920]:pg.screenshot(path=str(w)+'.jpg')
 (pg.folder/'measure.json').write_text(json.dumps(report,indent=2,ensure_ascii=False),'utf8')
 assert not bad,bad
