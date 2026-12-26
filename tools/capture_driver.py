"""Silent main-campaign driver review. External inspection camera, unmodified scene and poses.
The viewmodel and HUD are suppressed. Drivers and doors use the regular assault timeline.
"""
import json, time
from playwright.sync_api import sync_playwright
from runtime import CHROME, DIST, SHOTS

OUT = SHOTS / 'driver'
OUT.mkdir(exist_ok=True)
INIT = r"""
window.__freeze=true;
let seed=87023;
Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
if(window.AudioNode){
  const connect=AudioNode.prototype.connect;
  AudioNode.prototype.connect=function(dest,...other){
    if(dest instanceof AudioDestinationNode)return dest;
    return connect.call(this,dest,...other);
  };
}
"""
SETUP = r"""
const draw=__G.renderer.render.bind(__G.renderer);
__G.renderer.render=(s,c,...args)=>draw(s,s===__G.scene&&window.__lens?__lens:c,...args);
window.__readyCab=(id,count)=>{
  window.__lens=null;
  __begin(4);__sim(.43);
  if(__A.master)__A.master.gain.value=0;
  __D.timers.length=0;__D.q.length=0;
  Object.assign(__p5().P5,{ph:'defend',up:0,rate:0,wave:99,spawnT:1e9,refT:1e9,dishHit:true,dishDone:true,krasDone:true,l25:true,l50:true,as_init:true});
  for(const m of __G.mates){m.p5='idle';m.path=[];}
  __P.pos.set(0,.15,2);__P.vel.set(0,0,0);__P.camY=.15;
  __WP.hidden=true;
  window.__v=__assault().send(id,count);
  window.__r=__v.pax[0]; window.__h=__r.h;
  __sim(.46);
};
window.__moveTo=(test,seconds,dt=1/30)=>{
  for(let t=0;t<seconds;t+=dt){if(test())return t;__sim(dt,dt);}
  throw Error('State not reached: '+test+' / '+JSON.stringify(__describeCab()));
};
window.__inspectCab=([x,y,z,tx,ty,tz,fov])=>{
  const M=__v.group.matrixWorld, T=__THREE;
  const lens=window.__lens=new T.PerspectiveCamera(fov,innerWidth/innerHeight,.034,450);
  lens.position.set(x,y,z).applyMatrix4(M);
  lens.lookAt(new T.Vector3(tx,ty,tz).applyMatrix4(M));lens.updateMatrixWorld(true);
  window.__f0=window.__frames;
};
window.__strikeCab=(damage,joint)=>{
  const m=__v.group.matrixWorld, truck=__v.kind==='truck';
  const from=new __THREE.Vector3(truck?-.51:-.383,truck?2.55:1.79,-8).applyMatrix4(m);
  const dir=__h.j[joint].clone().sub(from).normalize();
  const man=__h.rayTest(from,dir,20);
  if(!man || __v.rayTest(from,dir,man.t,__h))throw Error('Cab sightline blocked');
  __h.hurt(damage,dir,man.part,man.joint,{bullet:true,point:man.point});
};
window.__describeCab=()=>{
  const h=__h,v=__v,m=v.group.matrixWorld.clone().invert(),body=p=>p.clone().applyMatrix4(m).toArray();
  const b=h.av?.bones, model=h.av?.model;
  const fit=(i,left)=>h.sit&&model?(left?model.off.palmL:model.off.palmR).clone()
    .applyMatrix4(b[i].matrixWorld).distanceTo(left?h.sit.barL:h.sit.barR):null;
  return {id:v.rid,alive:h.alive,pose:__r.ride.st,t:__r.ride.t,actor:h.av?.model?.name,crew:v.pax.length,
    door:v.doors[0].g.rotation.y,active:__r.active,noWeapon:h.noWeapon,head:body(h.j[0]),pelvis:body(h.j[2]),
    gaze:h.headFwd.clone().transformDirection(m).toArray(),palmLeft:fit(9,true),palmRight:fit(13,false),
    steering:v.rig.steer,wheel:v.rig.wheel.rotation.z,braking:v.braking,arrived:v.arrived,
    speed:v.v,remaining:v.L-v.s,skid:v.skid?.wheel,damage:h.hp,armed:!h.noWeapon,cracks:v.rig.fractures?.length||0,
    elapsed:v.at,errors:window.__errors,muted:!__A.master||__A.master.gain.value===0};
};
"""
TRUCK = {
  'front':[-.48,2.46,-4.72,-.57,2.28,-2.23,24],
  'side':[-2.12,2.34,-2.54,-.55,2.276,-2.37,29],
  'inside':[.282,2.336,-2.834,-.596,2.145,-2.348,58],
  'dash':[-.149,2.314,-3.011,-.658,2.119,-2.271,61],
  'door':[-3.25,2.047,-1.31,-.88,1.866,-2.253,39],
  'step':[-4.631,1.725,-.945,-1.58,1.236,-2.048,42],
  'land':[-5.48,1.52,.34,-2.341,.941,-2.042,39],
  'skid':[-6.818,3.24,-7.506,0,1.485,-.46,41],
}
SUV = {
 'front':[-.38,1.712,-2.903,-.42,1.478,-.235,22],
 'side':[-1.895,1.52,-.272,-.39,1.448,-.226,29],
 'inside':[.176,1.609,-.711,-.43,1.368,-.252,65],
 'door':[-2.89,1.32,.48,-.68,1.005,-.19,42],
 'step':[-4.229,1.187,1.053,-1.27,.884,-.037,42],
 'land':[-5.1,1.359,2.12,-1.921,.901,-.05,38],
 'skid':[-5.836,2.46,-5.521,0,1.055,-.219,37]
}

def check_measurements(out):
    for kind in ('truck','suv'):
        turning,graze,slump,stopped,armed=(out[kind+'_'+key] for key in ('turning','graze','slump','stopped','armed'))
        assert abs(turning['steering'])>.23
        for state in (turning,graze):
            assert state['alive'] and state['speed']>1 and max(state['palmLeft'],state['palmRight'])<.01
        assert 0<graze['damage']<turning['damage'] and graze['cracks']==1
        assert not slump['alive'] and slump['cracks']==2 and 0<slump['speed']<graze['speed']
        assert stopped['speed']==0 and not stopped['armed'] and not stopped['alive']
        assert armed['alive'] and armed['armed'] and armed['active']

def main():
    start=time.monotonic()
    with sync_playwright() as pl:
        b=pl.chromium.launch(executable_path=CHROME,args=['--mute-audio','--enable-gpu','--ignore-gpu-blocklist'])
        errors=[];out={}
        try:
            pg=b.new_page(viewport={'width':1024,'height':576},device_scale_factor=1)
            pg.set_default_timeout(15000)
            pg.add_init_script(INIT)
            pg.on('pageerror',lambda e:errors.append(str(e)))
            pg.on('console',lambda m:errors.append(m.text[:1400]) if m.type=='error' else None)
            pg.goto(DIST+'?q=medium&adaptive=0&god=1')
            pg.wait_for_function('window.__ready||window.__fatal')
            pg.add_style_tag(content='body > :not(#view) {display:none!important}')
            ev=pg.evaluate
            ev(SETUP+';void 0')
            out['gpu']=ev("""()=>{const gl=__G.renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
              return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'?';}""")
            print(out['gpu'],flush=True)
            def snap(name,cam):
                ev('__inspectCab('+json.dumps(cam)+')')
                pg.wait_for_function('window.__frames>=__f0+3||!!window.__fatal||!!window.__errors.length',polling=45)
                state=out[name]=ev('__describeCab()')
                assert not state['errors'] and not errors and state['muted'],(errors,state)
                pg.screenshot(path=str(OUT/(name+'.png')),timeout=8000)
                print(round(time.monotonic()-start,1),name,state['pose'],state['alive'],round(state['steering'],3),flush=True)
                (OUT/'measurements.json').write_text(json.dumps(out,indent=2),encoding='utf8')

            for rid,kind,views,chain in [('truckW','truck',TRUCK,'exit'),('suvW','suv',SUV,'death'),
                                        ('truckE','truck',TRUCK,'death'),('suvE','suv',SUV,'exit')]:
                count=5 if kind=='truck' else 3
                ev(f"__readyCab('{rid}',{count})")
                if rid=='truckW':
                    ev('__moveTo(()=>{const c=__h.sit.cabPose;return (__G.t-c.born+c.phase*.68)%8.7>1.692},3)')
                    snap('truck_mirror',views['front'])
                if chain=='death':
                    ev('__moveTo(()=>__v.L-__v.s<43,30);')
                    snap(kind+'_driving',views['front'])
                    ev("__strikeCab(16,3);__sim(.135)")
                    snap(kind+'_graze',views['front'])
                    ev("__sim(.7);__strikeCab(500,1);__sim(.61)")
                    snap(kind+'_slump',views['inside'])
                    snap(kind+'_glass',views['front'])
                    snap(kind+'_coast',views['skid'])
                    ev('__moveTo(()=>__v.arrived,6);__sim(.62)')
                    snap(kind+'_stopped',views['side'])
                    assert ev('!__h.alive && __v.arrived && __v.v===0 && !__v.cabDriver')
                else:
                    ev('__moveTo(()=>!__v.arrived&&(Math.abs(__v.rig.steer)>.251||__v.L-__v.s<10),33)')
                    snap(kind+'_turning',views['inside'])
                    snap(kind+'_window',views['side'])
                    if kind=='truck': snap('truck_dash',views['dash'])
                    ev('__moveTo(()=>__v.arrived,12);__moveTo(()=>__r.ride.st==="turn"&&__r.ride.t>.17,4,1/60)')
                    snap(kind+'_door',views['door'])
                    ev('__moveTo(()=>__r.ride.st==="jump"&&__r.ride.t>.177,3,1/60)')
                    snap(kind+'_step',views['step'])
                    ev('__moveTo(()=>__r.ride.st==="done",3,1/60);__sim(.1)')
                    snap(kind+'_armed',views['land'])
                    assert ev('__h.alive && __r.active && !__h.sit && !__h.noWeapon')
            check_measurements(out)
            assert not errors, errors
            print('Capture complete',round(time.monotonic()-start,1),flush=True)
        finally:
            print('page errors',errors,flush=True)
            b.close()
if __name__=='__main__':main()
