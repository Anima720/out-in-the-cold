"""Vehicle QA. Run with node Tools/bundle.cjs --qa, then python Tools/fleet.py <tag>."""
import sys, re, json, pathlib, time
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]/'Tools'))
import rehearse as r
r.base=sys.argv[1]
assert re.fullmatch(r'[a-zA-Z0-9_\-]+',r.base)
mode=sys.argv[2:]
setup="""()=>{
 let x=27842809;
 window.randomCalls=0;
 window.seedMotion=k=>{x=(27842809+k*997)>>>0;window.randomCalls=0;};
 window.preflight=[];
 window.randomTrace=null;
 Math.random=()=>{
   if(window.randomTrace){
     const frames=String(new Error().stack).split(String.fromCharCode(10)).slice(2,6).join(' | ');
     window.randomTrace[frames]=(window.randomTrace[frames]||0)+1;
   }
   window.randomCalls++;x=(1664525*x+1013904223)>>>0;return x/4294967296;
 };
 window.vehicleLens=(kind,eye,target,fov)=>{
   let obj=kind==='rail'?null:__G.scene.getObjectByName(kind);
   if(kind!=='rail'&&!obj)return false;
   const active=!!eye;
   let style=document.getElementById('fleetHide');
   if(!style){style=document.createElement('style');style.id='fleetHide';document.body.appendChild(style)}
   style.textContent=active?'#ui,#hud,.aim,.vignette{visibility:hidden !important}':'';
   if(!active){window.fieldLens=null;if(window.fleetHand!==undefined)__WP.scene.visible=window.fleetHand;window.fleetHand=undefined;return true;}
   if(!window.fieldLens)window.fleetHand=__WP.scene.visible;
   __WP.scene.visible=false;
   if(obj)obj.updateWorldMatrix(true,true);
   const point=a=>{const p=new __THREE.Vector3(...a);return obj?p.applyMatrix4(obj.matrixWorld):p;};
   const camera=window.fieldLens=__G.camera.clone();
   camera.position.copy(point(eye));camera.fov=fov;camera.lookAt(point(target));
   camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
   return true;
 };
 window.fleetReport=()=>{
   const c=window.fieldLens||__G.camera, items=[],detail=[];
   __G.scene.traverseVisible(o=>{
     if(o.isGroup&&/jeep|mine|truck|patrol|suv|^cab|snowmobile|sled|hind/i.test(o.name)) items.push([o.name,...o.matrixWorld.elements.slice(12,15)]);
     if(o.name.startsWith('Motorpool'))detail.push([o.name,o.geometry.index?.count/3||o.geometry.attributes.position.count/3,...o.matrixWorld.elements.slice(12,15)]);
   });
   const r=__G.coldRoad;
   const actors=__G.humans.map(h=>[h.pos?.x,h.pos?.y,h.pos?.z,h.alive,h.hp]);
   return {items,detail,actors,eye:c.position.toArray(),rot:c.quaternion.toArray(),fov:c.fov,s:__G.s,t:__G.t,phase:r?.phase,x:r?.ride?.x,boxes:__G.boxes.length,p:__P.pos.toArray(),calls:window.randomCalls,loads:window.preflight,ck:__D.ck};
 };
}"""
with r.game(1280,720,'q=high&adaptive=0&profile=1&god=1') as (pg,ev):
 reports={}
 def begin(ck,t):
  ev(f'()=>{{seedMotion({ck});__begin({ck});window.preflight=[randomCalls];if(window.traceBoot&&{ck}===40)window.randomTrace={{}};}}')
  r.frame(pg,6)
  ev(f'()=>{{window.doneTrace=window.randomTrace;window.randomTrace=null;window.preflight.push(randomCalls);seedMotion({ck+100});__sim({t},.025);}}')
  if 'trace' in mode and ck==40:
   payload=ev('()=>({traces:window.doneTrace,totals:window.preflight})')
   (pg.folder/'calls.json').write_text(json.dumps(payload,ensure_ascii=False,indent=1),'utf-8')
  r.frame(pg,7);pg.wait_for_timeout(920)
 def capture(name):
  r.frame(pg,5)
  state=ev('fleetReport()')
  reports[name]={'state':state,'renderer':pg.rpc(report=True)}
  pg.screenshot(path=name+'.png')
  (pg.folder/'views.json').write_text(json.dumps(reports,ensure_ascii=False,indent=1),'utf-8')
  print(name,state.get('phase'),state['calls'],state['items'][:6],len(state['detail']),flush=True)
 def lens(name,kind,eye,target,fov):
  if ev('args=>vehicleLens(...args)',[kind,eye,target,fov]):capture(name)
  else:print('missing',kind,flush=True)
 def clear():ev("vehicleLens('rail')")
 ev(setup)
 if 'trace' in mode:ev('window.traceBoot=true')
 if 'boot' in mode:
  begin(40,.56);capture('01_rollout')
  mode.extend(('rail','road'))
 if 'rail' not in mode:
  begin(40,.56)
  capture('01_rollout')
  lens('02_lorry','truck',[-4.46,2.6,-6.43],[-.24,1.64,-2.35],42)
  lens('03_driver','truck',[-2.42,2.63,-2.76],[-.31,2.05,-2.19],39)
  lens('04_rear','truck',[4.72,2.07,6.98],[.11,1.71,1.97],43)
  clear()
  ev('__sim(1.34,.025)');capture('05_roll')
  ev('__sim(1.46,.025)');capture('06_roof')
  ev('__sim(3.58,.025);__input.down.add("KeyA");__sim(.41,.025);__input.down.delete("KeyA");__sim(.3,.025)')
  capture('07_drive')
  ev('__sim(3,.025)');capture('08_patrol')
  lens('08B_sled','Север 740',[-1.94,1.17,-2.85],[0,.67,-.382],43)
  lens('09_deck','truck',[.58,4.35,1.47],[1.01,3.77,-.18],54)
  lens('10_grille','truck',[2.53,1.97,-6.74],[.14,1.64,-3.65],48)
  clear()
 if 'road' not in mode:
  begin(1,1.15)
  capture('11_train')
  lens('12_loco','rail',[-6.84,3.67,-70.54],[0,2.21,-62.64],45)
  lens('13_engine','rail',[5.17,3.48,-49.21],[.1,2.74,-54.46],46)
  lens('14_cab','rail',[.6,3.48,-52.61],[.07,3.01,-55.68],62)
  lens('15_ore','rail',[-5.44,2.25,-22.37],[0,1.68,-29.52],47)
  lens('16_flat','rail',[4.97,2.9,-11.49],[0,1.88,-16.9],46)
  lens('17_deck','rail',[.12,3.01,-21.16],[-.57,2.35,-31.1],65)
  lens('15B_pilot','rail',[3.62,2.53,-74.117],[-.03,2.24,-69.682],45)
  lens('16B_engineer','rail',[.84,3.532,-54.929],[.754,3.137,-55.971],64)
  clear()
  begin(2,.63);capture('18_turret')
 if 'rail' not in mode:
  begin(41,.85)
  capture('19_river')
  if not ev("!!__G.scene.getObjectByName('Ice patrol')"):ev('__sim(4.35,.025)')
  lens('20_patrol','Ice patrol',[3.42,1.95,-4.89],[.06,1,-.51],42)
  lens('21_patrolBack','Ice patrol',[-3.11,1.49,4.93],[0,1,.48],41)
  clear()
 print('ok',flush=True)
