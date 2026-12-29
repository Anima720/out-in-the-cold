"""An extra unmodified veteran run. The bot is based on the author's R2
patrol, including its line-of-sight checks, movement, and assertions against
god mode. Walk to the south rack, use F, buy ammunition between attacks
and after the 20th wave, and keep an RPG for BTRs. Never assign anything
in the mission state. Time advances in steps, all shop orders use keys.
"""
from test_front_patrol import PATROL
from qa_browser import game,frame
import sys,json
def change(a,b):
 global PATROL
 assert PATROL.count(a)==1
 PATROL=PATROL.replace(a,b)
change('const steps=[[0,3.9]', 'const steps=[[0,2.55],[4.5,3.12],[0,3.15],[0,3.9]')
change('if(d<.35){steps.shift();continue;}',"""if(d<.27){
 if(x===4.5&&W.launch!=='rpg'){tap('KeyF');return true;}
 steps.shift();continue;}""")
change('ammo:[W.ammo,W.reserve]',"""ammo:[W.st[W.prim].ammo,W.st[W.prim].reserve], launcher:W.launch,
 rockets:W.st.rpg?[W.st.rpg.ammo,W.st.rpg.reserve]:[],cur:W.cur,ready:!s.treat&&!(s.treatUntil>s.time),
 stuck:s.targets().filter(e=>e.h.alive).slice(0,5).map(e=>[e.vehicle?.kind||e.wk,e.h.pos.toArray().map(round),round(e.h.hp),e.h.hidden]),supportState:[s.stock[5],s.cool[5],s.stock[6],s.stock[7],s.stock[13]],armorCap:s.maxArmor""")
change("if(W.ammo===0||!target&&W.ammo<18)tap('KeyR');", """const anti=target?.vehicle?.kind==='btr'&&W.launch==='rpg'&&(W.st.rpg.ammo||W.st.rpg.reserve);
    if(!W.sw && W.cur!==(anti?'rpg':W.prim))tap(anti?'Digit3':'Digit1');
    if(W.ammo===0||!target&&W.cur===W.prim&&W.ammo<18)tap('KeyR');""")
change('I.rmb=true;',"""I.rmb=true;
    if(anti){
     if(W.cur!=='rpg')return;
     if(focus>.25&&Math.abs(diff)<.02&&W.ammo>0)I.lmbPressed=true;
    }
    if(target?.vehicle?.kind==='btr')return;
    if(W.cur==='rpg')return;""")
change('for(let n=0;n<120/dt;n++){','for(let n=0;n<12/dt;n++){')
change('if(!move()){',"""if(s.treat){}else if(!move()){""")
change("if(s.phase==='prepare'){","""if(s.phase==='prepare'){
          if(W.cur!==W.prim&&!W.sw)tap('Digit1');
          if(s.stock[13])tap('KeyL');""")
change("if(s.stock[5]&&s.hostiles.active.some(v=>v.kind==='btr'))tap('Digit5');","""if(s.stock[13])tap('KeyL');
            if(s.stock[5]&&s.hostiles.active.some(v=>v.kind==='btr'))tap('Digit5');""")
import argparse
parser=argparse.ArgumentParser()
parser.add_argument('waves',type=int,nargs='?',default=25,choices=range(1,26))
parser.add_argument('--images',action='store_true',help='Also save a picture of every intervening wave')
args=parser.parse_args()
limit=args.waves
with game(960,540,'q=medium&adaptive=0') as (pg,ev):
 ev('__begin(90)')
 frame(pg,4)
 ev('__sim(.5,.025)')
 state=ev(PATROL,True)
 print('Initial',state,flush=True)
 assert state['difficulty']=='veteran' and not state['god']
 s=state['initial']
 for wave in range(1,limit+1):
  for attempt in range(16):
   a=s['supportState']
   prepare=s['phase']=='prepare'
   items=[];fund=s['money']
   def buy(k,cost):
    global fund
    if fund>=cost:
     items.append(str(k));fund-=cost
   if prepare or s['ready']:
    if s['ammo'][1]<(222 if prepare else 60) or (s['launcher'] if 'launcher' in s else None)=='rpg' and sum(s['rockets'])<(5 if prepare else 1):buy(1,80)
    if wave>=5 and s['armorCap']<160:buy(4,440)
    elif s['armor']<(s['armorCap']*.85 if prepare else 35):buy(3,160)
   if not s['helo'] and not a[3] and wave>=4:buy(7,900)
   if wave>=4 and not a[0] and not (a[1] and a[1]>0):buy(5,340)
   if not a[2] and not a[4] and wave>=3 and s['squad']<4:
    if fund>2200 and wave>10:buy('L',960)
    else:buy(6,540)
   if items:
    pg.keyboard.press('b')
    assert ev('__G.paused&&__G.survival.shopping')
    for k in items:pg.keyboard.press(k)
    pg.keyboard.press('b')
    assert ev('!__G.paused')
   s=ev('patrol()')
   assert s['money']==200+s['earned']-s['spent']
   print('Patrol',wave,attempt,items,json.dumps(s,ensure_ascii=False),flush=True)
   assert s['phase']!='dead',s
   if s['cleared']==wave:break
  assert s['cleared']==wave,s
  if args.images or wave in (1,5,10,15,20,24,25):
   frame(pg,3);pg.screenshot(path='watch-%02d.jpg'%wave)
  print('PASS',wave,'Time',s['time'],'Kills',s['kills'],'Fired',s['shots'],'HP',s['hp'],'Armor',s['armor'],flush=True)
 if limit==25:
  assert s['phase']=='victory'
  print('PASS end',ev("[localStorage.getItem('tiema_survival_best_veteran'),__P.god,__errors]"))
