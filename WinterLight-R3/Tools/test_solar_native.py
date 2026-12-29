"""Same sample patch, train motion and gate thresholds as R2 test_sky_cover.
Fetch actual 192² transmission values from the Godot HDR render target."""
from qa_browser import frame,game
from io import BytesIO
from array import array
from base64 import b64decode
from PIL import Image,ImageChops,ImageStat
with game(1008,567,'q=high&adaptive=0&god=1&profile=1') as (pg,ev):
 pg.add_style_tag(content='#ui{visibility:hidden!important}')
 ev("""window.w=__profile.W;window.sheet=__profile.PP.scene.cover;window.skyU=w.sky.material.uniforms;
       __begin(1);__sim(.4,.02);skyU.uT.value=77;""")
 frame(pg,5)
 def samples():
  m=pg.rpc(solar=True)
  assert m['ok'] and m['n']==192, (m.keys(),ev("sheet.weight"))
  grid=array("f",b64decode(m['grid']))
  n=m['n']
  assert len(grid)==n*n
  def pick(p):
   def dot(axis):return n*(sum(q*r for q,r in zip(p,axis))+axis[3])-.5
   x,y=map(dot,(m['u'],m['v']))
   assert 0<=x<n-1 and 0<=y<n-1
   i,j=int(x),int(y)
   a,b=x-i,y-j
   row=lambda t:grid[t*n+i]*(1-a)+grid[t*n+i+1]*a
   return ((1-b)*row(j)+b*row(j+1))*255
  out=[]
  err=0
  for i in range(-28,29,2):
   for j in range(-22,26,2):
    p=(i,0,j+m['route'])
    h=pick(p)
    err=max(err,abs(h-pick([a+b*6 for a,b in zip(p,m['sun'])])))
    out.append(h)
  return out,m['updates'],err
 first,t,_=samples()
 def measure():
  a,updates,parallel=samples()
  errors=[abs(x-y) for x,y in zip(a,first)]
  return dict(spread=max(a)-min(a),mean=sum(errors)/len(a),max=max(errors),parallel=parallel,updates=updates-t)
 frame(pg,5)
 still=measure()
 assert still['spread']>18 and still['max']==0 and still['updates']==0 and still['parallel']<.0001,still
 ev("__G.s+=16.71;__P.pos.z-=3.125")
 frame(pg,5)
 move=measure()
 assert move['updates']>=1 and move['mean']<.95 and move['max']<7,move
 print('PASS static map and moving snow',still,move,flush=True)
 ev("skyU.uT.value=11")
 frame(pg,4)
 drift=measure()
 assert drift['mean']>6,drift
 print('PASS shared wind',drift,flush=True)
 def grab(strength):
  ev("v=>{skyU.uT.value=77;sheet.strength=v}",strength)
  frame(pg,10)
  return Image.open(BytesIO(pg.screenshot(path='weather%d.png'%strength))).convert('RGB')
 change=ImageChops.difference(grab(1),grab(0)).convert('L')
 snow=ImageStat.Stat(change.crop((10,327,240,480))).mean[0]
 arm=ImageStat.Stat(change.crop((489,344,709,497))).mean[0]
 assert snow>.12 and arm>.12,(snow,arm)
 print('PASS hand and snow',snow,arm,flush=True)
 ev('sheet.strength=1;__begin(10);__sim(.64)')
 frame(pg,5)
 assert not pg.rpc(solar=True)['ok'] and ev('sheet.weight===0')
 print('PASS underground transition')
