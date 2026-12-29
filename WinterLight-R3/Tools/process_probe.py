from pathlib import Path
import json,sys
for tag in sys.argv[1:]:
 rows=[json.loads(r) for r in (Path(__file__).resolve().parents[1]/'QA'/tag/'Logic/memory.jsonl').read_text().splitlines()]
 def mb(x):return round(x/(1024*1024))
 def q(k,t=1,mbs=True):
  x=sorted(l[k] for l in rows)[int(t*(len(rows)-1))]
  return mb(x) if mbs else round(x,1)
 print(tag, 'RSS (MiB) p50/90/peak',q(2,.5),q(2,.9),q(2),'heap',q(3),'external',q(4),'JS buffers',q(5),'max backlog (KiB)',round(max(l[6] for l in rows)/1024),'maxGC',q(9,mbs=False),'maxTick',q(1,mbs=False),'paints',sum(l[7] for l in rows),'dirty (GiB)',round(sum(l[8] for l in rows)/268435456,1))
 print('3s RSS (MiB)',*(mb(l[2]) for l in rows[::6]))

