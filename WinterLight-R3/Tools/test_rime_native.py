"""Use the actual breakGlass handler and verify the original pane count and reset."""
from qa_browser import game,frame
from PIL import Image,ImageChops,ImageStat
from io import BytesIO
with game(1440,810,'q=high&adaptive=0&profile=1&god=1') as (pg,ev):
 def snap(id,n):
  frame(pg,9)
  row=ev("""(()=>{const panes=__p5().S.panes;return [panes.length,panes.filter(p=>p.mesh.visible).length,panes.filter(p=>p.box.enabled).length,panes[0].mesh.material.name,__errors.length]})()""")
  print(id,row,flush=True)
  photo=Image.open(BytesIO(pg.screenshot(path=id+'.png'))).convert('RGB')
  assert row==[14,n,n,'Relay / needle ice',0],row
  return photo
 def fracture(ids):
  ev("""(()=>{for(const j of %s){const p=__p5().S.panes[j];__G.onGlass(p.box,p.c,p.c.clone().set(0,0,-1))}})();__sim(1.23,.02)"""%str(ids))
 ev('__begin(5);__sim(1.87,.02)')
 a=snap('sealed',14)
 fracture([2])
 b=snap('one',13)
 fracture([3])
 c=snap('both',12)
 def delta(a,b,area):return sum(ImageStat.Stat(ImageChops.difference(a,b).crop(area)).mean)/3.
 left=(316,236,682,489);right=(761,221,1110,453)
 d=[delta(a,b,left),delta(a,b,right),delta(b,c,left),delta(b,c,right)]
 print('left/right before and after',d,flush=True)
 assert d[0]>d[1]+1. and d[3]>d[2]+1.
 fracture([k for k in range(14) if k!=2 and k!=3])
 snap('cleared',0)
 ev('__begin(90);__sim(7.9,.02)')
 snap('watch',14)
 ev('__begin(5);__sim(1.87,.02)')
 snap('repaired',14)
 print('PASS 14 panes, independent frost removal, campaign & watch reset')
