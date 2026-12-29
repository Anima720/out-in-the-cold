"""Exercise mesh animation and exceptions to generic materials."""
from qa_browser import game,frame
import sys
with game(1152,648,'q='+('high' if '--high' in sys.argv else 'medium')+'&god=1') as (pg,ev):
 for ck,step,sec in [(10,None,6.6),(20,None,.65),(0,None,.76),(1,None,1.15),(30,None,1.6),(40,None,1.2),(4,None,1.65),(8,'knock',1.3),(8,'start',.65),(90,None,9.4)]:
  ev('([ck,step,n])=>{__begin(ck,step||undefined);__sim(n,.025)}',[ck,step,sec])
  frame(pg,5)
  if ck==8 and step=='knock':
   ev("""__P.pos.set(-9.97,0,-3.1);__P.vel.set(0,0,0);__P.yaw=.02;__P.pitch=-.14;__sim(.25);
   for(let i=0;i<3;i++){__input.pressed.add('KeyB');__sim(.11)}
   __sim(2.57);""")
   frame(pg,4)
  pg.wait_for_timeout(1320 if ck==10 else 420)
  name=str(ck)+(step or '')
  pg.screenshot(path=name+'.jpg')
  print('PASS',name,ev('[__G.state,__G.lvl,__G.north?.phase,__errors]'),flush=True)

