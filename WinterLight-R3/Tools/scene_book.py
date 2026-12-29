"""Use the same R2 checkpoints, actions, camera and simulation time for both captures.
Only the native window or the source browser take screenshots. No post-editing.
"""
from pathlib import Path
import json,sys,time,os
root=Path(__file__).resolve().parents[1]
width=int(os.environ.get('BOOK_WIDTH','1920'))
height=round(width*9/16)
params='q=high&adaptive=0&profile=1&god=1'
station="""__P.pos.set(1.45,4.3,-3.05);__P.camY=4.3;__P.pitch=.15;__P.yaw=0;__sim(.75,.016);"""
door="""__P.pos.set(-9.97,0,-3.1);__P.vel.set(0,0,0);__P.yaw=.02;__P.pitch=-.14;__sim(.25);
for(let i=0;i<3;i++){__input.pressed.add('KeyB');__sim(.11)}
__sim(2.57);"""
def gun(name,sec):
 return """__input.down.add('KeyZ'); const s=__G.survival; s.phase='combat';
 s.battery.clear();if(!s.battery.call('%s',{x:-4,z:-28}))throw Error('call');
 s.battery.missions[0].t=%s;"""%(name,sec)
desk="""const place=(x,z,a,p)=>{
 __P.pos.set(x,0,z);__P.camY=0;__P.vel.setScalar(0);
 __P.yaw=a;__P.pitch=p;__sim(.47,.015);
};
place(-.25,-24,-.34,.11);__sim(2);__killAll();__sim(4);
place(8.28,-61.23,0,-.38);__sim(.36);
if(__D.cv.ph!=='office')throw Error('Expected the R2 desk interaction');"""
steps="""__input.down.add('KeyW');__sim(1.31,.016);
__input.down.clear();__P.yaw+=Math.PI;__P.pitch=-.85;__sim(.26,.02);"""
attack="""__P.pos.set(.13,4.3,-4.02);__P.vel.setScalar(0);__P.camY=4.3;
__P.pitch=-.22;__P.yaw=.11;__input.pressed.add('Enter');__sim(8.7,.025);
if(__G.survival.phase!=='combat')throw Error('Expected the first live wave');"""
# Each row produces its own state; the next row does not depend on a save.
shots=[
 ('menu',None,None,0,''),
 ('mine',10,None,6.6,''),
 ('inspect',10,None,7.8,"__input.pressed.add('KeyI');__sim(.94,.02)"),
 ('sight',10,None,7.8,"__input.rmb=true;__sim(.71,.02)"),
 ('cage',11,None,.63,''),
 ('hoist',20,None,.65,''),
 ('rail',0,None,.76,''),
 ('train',1,None,1.15,''),
 ('turret',2,None,.63,''),
 ('trestle',3,None,.83,''),
 ('bridge',30,None,1.6,''),
 ('gate',31,None,.52,''),
 ('truck',40,None,.56,''),
 ('river',41,None,.66,''),
 ('approach',4,None,1.65,''),
 ('outpost',5,None,1.87,''),
 ('armoury',6,None,1.,''),
 ('lamp',8,'start',.65,''),
 ('anya',8,'knock',1.3,door),
 ('station',90,None,9.4,''),
 ('roof',90,None,9.4,station),
 ('flight',90,'sortie',5.2,''),
 ('catapult',90,'sortie',13.75,''),
 ('pair',90,'sortie',21.69,''),
 ('pilot',90,None,.19,"const s=__G.survival;s.stock[9]=true;__input.pressed.add('Digit9');__sim(3.81,.017)"),
 ('escort',90,None,.2,station+"__G.survival.stock[7]=true;__input.pressed.add('Digit7');__sim(2.46,.025)"),
 ('howitzer',90,None,.52,gun('field',.805)),
 ('fleet',90,None,.52,gun('naval',.32)),
 ('battery',90,None,.52,gun('naval',1.32)),
 ('quarry',10,'opening',0,"__sim(__G.opening.duration-15.6+5.47,.025)"),
 ('dawn','movie','full',14.7,''),
 ('rescue','movie','full',13.,"__input.pressed.add('Space');__sim(.04);__input.pressed.delete('Space');__sim(11.,.025)"),
 ('manual',7,None,4.2,''),
 ('desk',10,None,7.,desk),
 ('treads',8,'start',.5,steps),
 ('defend',90,None,.6,attack),
 ('intake',8,'intake',1.5,''),
 ('summit',8,'ridge1',2.2,''),
 ('radio',8,'radio1',1.3,''),
 ('prism',4,None,1.8,"__P.pitch=.036;__P.yaw=-.03;__wpn.giveWeapon('ak',30,90,{optic:'x2',under:'gl'});__sim(.97);__input.rmb=true;__sim(.62);")
]
def run(pg,ev,folder,native):
 folder.mkdir(parents=True,exist_ok=True)
 def settle(n):
  ev("window.__from=__frames||0")
  pg.wait_for_function(f"window.__frames>=window.__from+{n}||window.__errors.length",timeout=160000)
  assert not ev("window.__errors"),ev('window.__errors')
 selected=os.environ.get('BOOK_ONLY','').split()
 metadata={}
 for name,ck,step,sec,extra in shots:
  if selected and name not in selected:continue
  print('Start',name,flush=True)
  if ck is not None:
   if ck=='movie':
    ev("()=>{__G.showTitle();window.__cineFree=true}")
    settle(3)
    ev("()=>{__G.replayFilm('full')}")
   else:ev("([ck,step])=>{__begin(ck,step||undefined)}",[ck,step])
   settle(4)
   if sec:ev("n=>{__sim(n,.025)}",sec)
   if extra:ev("()=>{"+extra+"}")
  settle(14 if native else 5)
  pg.wait_for_timeout(1160 if ck else 1400)
  target=folder/(name+'.jpg')
  pg.screenshot(path=str(target),quality=95,timeout=110000)
  v=ev("""()=>{const c=__G.wingFilm?.camera||__G.camera;
   return {entry:__D.ck,step:__D.cur?.id||null,name:__G.north?.phase||'',view:__G.state,
    clock:__G.t,t:__G.opening?.time||__G.wingFilm?.time||window.__cine?.t,
    lens:__G.renderer.domElement.style.filter,expo:__G.renderer.toneMappingExposure,flight:__G.wingFilm?.time||0,quality:__G.renderQuality,ui:[innerWidth,innerHeight],position:c.position.toArray(),rotation:c.quaternion.toArray(),fov:c.fov,
    alive:__P.alive,errors:window.__errors};
  }""")
  assert v['ui']==[width,height] and not v['errors'] and v['quality']=='high',v
  if step=='sortie':assert abs(v['flight']-sec)<.05,v
  if native:
   stats=pg.rpc(report=True)
   v['draw']=stats['draw'];v['faces']=stats['triangles']
   v['passes']=[a['kind'] for a in stats['views']]
  print('PASS',name,ck,round(sec,2),v['view'],v.get('passes'),target.stat().st_size,flush=True)
  if name in ('sight','prism'):ev("__input.rmb=false")
  metadata[name]=v
  (folder/'scenes.json').write_text(json.dumps(metadata,ensure_ascii=False,indent=2),'utf8')
def baseline(tag):
 from playwright.sync_api import sync_playwright
 folder=root/'QA'/tag
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel="chrome",headless=True,args=['--mute-audio','--autoplay-policy=no-user-gesture-required','--disable-background-networking','--use-angle=d3d11','--enable-gpu','--disable-renderer-backgrounding'])
  try:
   pg=b.new_page(viewport={'width':width,'height':height},device_scale_factor=1,offline=True)
   pg.set_default_timeout(220000)
   failures=[]
   pg.on('pageerror',lambda e:failures.append(str(e)))
   pg.add_init_script("window.__freeze=true;")
   pg.goto((root/'Origin/index.html').as_uri()+'?'+params)
   pg.wait_for_function('window.__ready||window.__fatal')
   assert pg.evaluate('window.__ready'),pg.evaluate('window.__fatal')
   pg.wait_for_selector('#boot',state='hidden')
   run(pg,pg.evaluate,folder,False)
   assert not failures,failures
  finally:b.close()
if __name__=='__main__':baseline(sys.argv[1])

