import sys,json,math,statistics,itertools
from gd import ROOT,QA,gd
def pct(values,k=.95):
 return round(sorted(values)[math.ceil(len(values)*k)-1],2) if values else -1
def draw_stats(rec):
 # Count actual Engine.get_frames_drawn() changes. Background suppression
 # can leave the JS game clock ticking without any renderer work at all.
 ids=[int(row[7]) for row in rec['rows']]
 repeated=max((sum(1 for _ in g)-1 for _,g in itertools.groupby(ids)),default=0)
 missed=max(0,len(ids)-min(len(set(ids)),int(rec['drawn'])))
 return dict(complete=bool(ids) and rec['drawn']>0 and missed<=1 and repeated<=1,
             measured=len(ids),missed=missed,repeated=repeated)
def suite(tag,plan,dims="1920x1080",params=None,exe=None,vsync=False):
 spec=QA/(tag+'-plan.json')
 spec.write_text(json.dumps(plan,ensure_ascii=False),'utf8')
 args=['--resolution',dims]+([] if vsync else ['--disable-vsync'])+['--script',str(ROOT/'Tools/bench.gd')]+(params or [])+['--',str(spec)]
 ret=gd(tag,args,timeout=max(150,45*len(plan)),exe=exe)
 if not ret:
  rows=report(tag)
  gaps=[row['name'] for row in rows if not row['complete']]
  if not rows or gaps:
   print('INCOMPLETE RENDER SAMPLES',gaps,flush=True)
   return 3
 return ret
def report(tag):
 rows=[]
 for line in (QA/tag/'samples.jsonl').read_text(encoding='utf8').splitlines():
  rec=json.loads(line)
  drawn=draw_stats(rec)
  s=rec.pop('rows')
  frames=len(s)
  a=[x[0] for x in s];b=[x[1] for x in s if x[1]>0]
  ids=[int(x[2]) for x in s]
  g=[x[3] for x in s]
  p=[x[-1]/1000 for x in s]
  h=[x[4] for x in s]
  dr=[x[5] for x in s]
  dt=rec['real']
  stats={'name':rec['id'],'quality':rec['quality'],'ck':rec['entry'],'state':rec['state'],'seconds':round(dt,2),'display':round(rec['drawn']/dt,2),'fresh':round(rec['fresh']/dt,2),'sim':round(rec['frames']/dt,2),'scale':[min(dr),max(dr)],'p95':pct(a),'p99':pct(a,.99),'new95':pct(b),'max':round(max(a),2),'stall':sum(x>33.4 for x in a),'gpu95':pct(g),'weapon95':pct(h),'cpu95':pct(p),'frame_pace95':pct([x[19] for x in s]),'frame_pace99':pct([x[19] for x in s],.99),'new99':pct(b,.99),'motion_max':round(max(b),2) if b else -1,'js95':pct([x[15][1] for x in s]),'vram':round(rec['vram']/2**20),'rate':round(rec['stream']/dt/2**20,1),'resources':round(rec['resources']/dt/2**20,1)}
  for k in ['wave','mode','peak_units','peak_actors','sim_elapsed','confirmed_clock','width','height','simulated','zone']:
   if k in rec:stats[k]=rec[k]
  stats.update(drawn)
  print('FRAME',json.dumps(stats,ensure_ascii=False),flush=True)
  rows.append(stats)
 (QA/tag/'results.json').write_text(json.dumps(rows,indent=2,ensure_ascii=False),'utf8')
 return rows
if __name__=='__main__':
 if sys.argv[1]=='report':report(sys.argv[2]);sys.exit(0)
 cases={10:'mine',20:'hoist',0:'rail',1:'carriage',30:'bridge',40:'river',4:'base',5:'signal',7:'send',8:'keeper',90:'watch'}
 tag=sys.argv[1]
 keys=list(map(int,sys.argv[2:])) or [10,20,0,30,40,4,8,90]
 plan=[dict(id=cases[k],ck=k,skip=6 if k==10 else 8 if k==90 else 0,seconds=7) for k in keys]
 sys.exit(suite(tag,plan))
