"""Fixed lenses for practical avatar and gesture review. QA-only R2 fixture."""
import json, os, sys
from qa_browser import game, frame
q='high' if '--high' in sys.argv else 'medium'
px=int(os.getenv('PORTRAIT_W','1440'))
pick=set(os.environ.get('PORTRAIT_KEYS','').split())
img=os.environ.get('PORTRAIT_FORMAT','jpg')
fixtures=[
  ('truck', 'us','TRUCK','head_truck',.01),('grinch','us','GRINCH','head_grinch',.06),
  ('sand','us','SANDMAN','head_helmet',.10),('p','us','PRICE','head_price',.1),
  ('y','us','YURI','head_yuri',.2),
  ('ru0','ru','',None,.94),('ru1','ru','',None,.43),('ru2','ru','',None,.86),
  ('jg','jg','',None,.58),('kr','kr','',None,.04),
  ('kolya','us','KOLYA','head_helmet',.0),('anya','us','ANYA','head_grinch',.0),
  ('crew','us','RESCUER','head_truck',.0)
]
data={}
with game(px,int(px*9/16),f'q={q}&adaptive=0&god=1') as (p,ev):
  p.add_style_tag(content='#ui,#hud,.aim,.vignette{visibility:hidden!important}')
  ev(r"""
__begin(1);__sim(.38);__G.camHideOff=true;__P.pos.set(.43,1.45,28.7);__WP.hidden=true;
window.exhibit=(a)=>{
 const [item,fac,name,head,ready]=a,armed=!['kolya','anya','crew'].includes(item);
 if(window.man)man.remove();
 const h=window.man=new __Human(fac,{head:head||undefined,name,gunKind:'rifle'});
 h.invuln=true;h.pos.set(-.19,1.45,26.25);h.dropWeapon=fac==='us'?'m4':'ak';h.dropAtt={optic:'reddot'};
 h.phase=.48; h.noWeapon=!armed; h.yaw=0;h.aim.set(0,.006,-1).normalize();h.aimT=h.aimTarget=ready;
 __sim(.48,1/60);__WP.hidden=true;
 for(const other of __G.humans)if(other!==h&&other.av)other.av.mesh.visible=false;
 return [item,fac,h.av.model.name,h.av.mesh.geometry.index.count/3,h.av.mesh.children[0]?.geometry.index.count/3,h.av.mesh.visible,h.headFwd.toArray(),h.av?.crew];
};
window.portrait=([mode,side=0])=>{
 const h=man,av=h.av,V=__THREE.Vector3, c=window.fieldLens=__G.camera.clone(),
 b=h.j[15],m=h.j[16],f=m.clone().sub(b).normalize(),r=f.clone().cross(h.weaponUp),
 head=new __THREE.Matrix4().multiplyMatrices(av.bones[5].matrixWorld,av.model.inv[5]),
 hf=new V(0,0,1).transformDirection(head),hx=new V(1,0,0).transformDirection(head),
 focus=new V(0,1.674,.053).applyMatrix4(head);
 c.fov=29;
 if(mode==='face'||mode==='eyes'){
   c.position.copy(focus).addScaledVector(hx,.52*side).addScaledVector(hf,.643).addScaledVector(new V(0,1,0),.007);
   c.fov=mode==='eyes'?13:32;
 }else if(mode==='grip'){
   focus.copy(b).lerp(m,.346).addScaledVector(h.weaponUp,-.045);
   c.position.copy(focus).addScaledVector(r,(side<0?.736:.934)*side).addScaledVector(f,side<0?.588:.136).addScaledVector(h.weaponUp,.112);
   c.fov=28;
 }else if(mode==='back'){
   focus.copy(h.j[1]).lerp(h.j[2],.39);c.position.copy(focus).add(new V(.42,.24,1.65));c.fov=40;
 }else if(mode==='full'){
   focus.copy(h.j[2]);c.position.copy(focus).add(new V(side,.28,-3.25));c.fov=36;
 }else{
   focus.copy(h.j[1]).lerp(h.j[2],.21); c.position.copy(focus).add(new V(side,.126,-1.504));c.fov=38;
 }
 c.lookAt(focus);c.updateProjectionMatrix();c.updateMatrixWorld(true);
 return {nom:h.name,model:av.model.name,loc:h.pos.toArray(),focus:focus.toArray(),lens:c.position.toArray(),view:c.fov,kit:av.mesh.children[0]?.geometry.drawRange,visible:av.mesh.visible,errors:__errors};
};void 0
""")
  frame(p,7)
  p.wait_for_function("!document.querySelector('.staging:not([hidden])')")
  def shoot(key,mode,side=.18):
    d=ev('a=>portrait(a)',[mode,side]);frame(p,5);t=p.rpc(report=True)
    d.update(triangles=t['triangles'],stage=t['stage'],pixels=t['views'][0]['pixels'])
    assert not d['errors'] and d['visible'] and d['triangles']>6000,d
    data[key]=d;p.screenshot(path=f'{key}.{img}')
    print('PASS',key,d['model'],d['triangles'],flush=True)
    (p.folder/'portraits.json').write_text(json.dumps(data,indent=2),'utf8')
  for i,row in enumerate(fixtures):
    key=row[0]
    if pick and key not in pick:
      if row[1]=='ru':ev('a=>exhibit(a)',row)
      continue
    obs=ev('a=>exhibit(a)',row);frame(p,3);print('EXHIBIT',obs,flush=True)
    shoot(key,'face')
    shoot(key+'-vest','vest',-.49)
    if key in ('truck','ru0','p','sand','grinch','kr'):
      shoot(key+'-grip','grip',1)
      shoot(key+'-lead','grip',-1)
    if key in ('truck','ru0','p','sand','grinch','kolya','anya'):
      shoot(key+'-back','back')
      shoot(key+'-full','full',.13)
    if key in ('truck','ru0','p','sand','grinch','kolya','anya','kr'):
      shoot(key+'-eyes','eyes',-.22)
  if not pick or 'talk' in pick:
    ev("window.fieldLens=null;__begin(8,'knock');__sim(1.3,.025);")
    frame(p,6)
    ev("""__P.pos.set(-9.97,0,-3.1);__P.vel.set(0,0,0);__P.yaw=.02;__P.pitch=-.14;__sim(.25);
    for(let i=0;i<3;i++){__input.pressed.add('KeyB');__sim(.11)}
    __sim(2.57);window.man=__G.north.anya.h;__WP.hidden=true;""")
    frame(p,8)
    for j in range(3):
      shoot('talk'+str(j),'face',(.21,-.16,.38)[j])
      shoot('talk'+str(j)+'-vest','vest',(.14,-.32,.36)[j])
      ev('__sim(.62);__WP.hidden=true;')
      frame(p,6)
