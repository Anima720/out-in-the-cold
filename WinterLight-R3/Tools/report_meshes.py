import sys,json,collections
from gd import QA
for tag in sys.argv[1:]:
 folder=QA/tag
 def collect(pattern):
  for f in folder.glob(pattern):
   for line in f.read_text('utf8',errors='replace').splitlines():
    try:yield json.loads(line)
    except ValueError:pass
 mats=list(collect("materials-*.jsonl"));points=list(collect("motion-*.jsonl"))
 weights=[w for p in points for _,w in p.get('morph',[])]
 print(tag,'frames',len(points),'blends',collections.Counter(len(w) for w in weights),'peak',sorted(set(round(max(w),3) for w in weights))[-5:])
 print('unbound',list(set((m[3],m[4]) for m in mats if m[7]))[:24])
 print('multiple',list(set((m[3],m[8]) for m in mats if m[8]))[:12])
 print('attributes',collections.Counter(' '.join(k for k in m[6].split() if k not in ['position','normal','uv','color','skinIndex','skinWeight']) for m in mats).most_common(36))
 print('styles',collections.Counter(m[9] for m in mats))

