from gd import QA
import json,collections,sys
def trace(tag):
 d=QA/tag
 groups=collections.defaultdict(list)
 for line in (d/'loads.jsonl').read_text(encoding='utf-8').splitlines():
  try:l=json.loads(line)
  except ValueError:continue
  groups[l[0]].append(l)
 for line in (d/'samples.jsonl').read_text(encoding='utf-8').splitlines():
  rec=json.loads(line)
  print(rec['id'])
  rows=rec['rows']
  for i,row in enumerate(rows):
   at=row[-3]
   if row[0]<29 and row[-1]<13000 and row[15][1]<15 and row[10]-rows[i-1][10]<700000:continue
   asset=groups[at]
   cost=sum(r[5] for r in asset)/1000
   biggest=sorted(asset,key=lambda a:-a[5])[:4]
   print('%4d %4d dt%3d cpu%3d js%3d tag%2d |%5d KiB  %3d assets %3d ms'% (i,at,row[0],row[-1]/1000,row[15][1],row[2],(row[10]-rows[i-1][10])/1024,len(asset),cost),[(r[1],int(r[2]),r[3],r[4]//1024,r[5]//1000,r[-1]) for r in biggest if r[5]>2000], 'pipes',[(j,n-v) for j,(n,v) in enumerate(zip(row[-2],rows[i-1][-2])) if n!=v])
 if '--all' in sys.argv:
  textures=[r for ls in groups.values() for r in ls if r[1]==2 and r[5]>2500]
  print('Textures',[(r[0],int(r[2]),r[3],r[4]//1024,r[5]//1000,int(r[6]),int(r[-1])) for r in textures][:55])
if __name__=='__main__':trace(sys.argv[1])
