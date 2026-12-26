"""Silent train review. Compare a previously built page with this build.
Inspect persistent art with a fixed perspective camera, then run the gun and
bridge checkpoints with the actual gameplay camera. Exports PNGs and draw counts.
"""
import argparse, json, time
from pathlib import Path
from playwright.sync_api import sync_playwright
from runtime import CHROME, DIST, SHOTS

INIT = r"""
window.__freeze=true;
let seed=81686;
Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
if(window.AudioNode){
  const connect=AudioNode.prototype.connect;
  AudioNode.prototype.connect=function(dest,...rest){
    if(dest instanceof AudioDestinationNode)return dest;
    return connect.call(this,dest,...rest);
  };
}
"""

SETUP=r"""
const r=__G.renderer, scene=r.render.bind(r), draw=r.renderBufferDirect.bind(r);
let known=new WeakSet(), tally=null;
r.render=(s,c,...rest)=>{
  if(s!==__G.scene||s.overrideMaterial)return scene(s,c,...rest);
  tally={calls:0,triangles:0,shadowCalls:0,shadowTriangles:0};
  if(window.__lens){
    __G.camera.position.copy(__lens.position);
    c=__lens;
  }
  scene(s,c,...rest);
  window.__tally=tally;
  tally=null;
};
r.renderBufferDirect=(c,s,g,m,o,section)=>{
  if(tally&&known.has(o)){
    const tris=Math.min(g.drawRange.count,g.index?.count??g.attributes.position.count)*(o.count??1)/3;
    if(tris>0){
      if(c.isOrthographicCamera){tally.shadowCalls++;tally.shadowTriangles+=tris;}
      else{tally.calls++;tally.triangles+=tris;}
    }
  }
  return draw(c,s,g,m,o,section);
};
window.__runChapter=ck=>{
  window.__lens=null;__begin(ck);__sim(.52);
  if(__A.master)__A.master.gain.value=0;
  known=new WeakSet();
  for(const o of [__T.wheels,__T.dshk.root,...__T.cars.map(car=>car.group)])o.traverse(m=>known.add(m));
};
window.__spot=cam=>{
  window.__lens=null;
  if(cam){
    const [x,y,z,u,v,w,f]=cam;
    const l=window.__lens=__G.camera.clone();
    l.fov=f;l.position.set(x,y,z);l.lookAt(u,v,w);l.updateProjectionMatrix();l.updateMatrixWorld(true);
    __WP.hidden=true;
  }
  window.__f0=window.__frames||0;
};
window.__seek=(test,time,dt=.1)=>{
  for(let t=0;t<time;t+=dt){if(test())return true;__sim(dt,1/30);}
  throw Error('Phase not reached '+test+' / '+__D.phase);
};
window.__gripFit=()=>{
  const h=__D.grinch?.h,b=h?.av?.bones,m=h?.av?.model,k=__T.cab;
  if(!b||!m||!h.grips||!k)return null;
  return [m.off.palmL.clone().applyMatrix4(b[9].matrixWorld).distanceTo(k.lever.localToWorld(k.knobL.clone())),
    m.off.palmR.clone().applyMatrix4(b[13].matrixWorld).distanceTo(k.brake.localToWorld(k.knobB.clone()))];
};
window.__readout=()=>({
  fit:__gripFit(),
  ...window.__tally,phase:__D.phase,frame:__frames,actors:__G.humans.length,alive:__P.alive,mounted:__P.mounted,
  at:__G.s,xyz:(window.__lens||__G.camera).position.toArray(),door:__T.cab.door.rotation.y,
  first:__T.batch.first,rolling:__T.cars.map(c=>c.landed?'L':c.falling?'F':'.').join(''),
  jumped:!!__D.f.jumped,landed:!!__D.f.landed,glasses:__T.cars[0].shell.filter(m=>m.material.transparent).length,
  silent:!__A.master||__A.master.gain.value===0,fatal:window.__fatal,errors:window.__errors
});
void 0;
"""
# x,y,z,target x,y,z,vertical field of view
POSES={
    'tail':[3.87,2.28,36.1,0,1.75,30.48,38],
    'entrance':[.36,3.07,27.51,-.25,2.56,18.87,60],
    'radio':[.24,2.74,18.9,-.58,2.302,16.8,49],
    'tarp':[.12,2.842,15.73,.596,2.329,13.759,43],
    'timber':[-.31,2.679,12.846,-.51,1.83,8.823,53],
    'joint':[.13,2.993,6.714,-.128,1.985,3.984,54],
    'ore':[-.234,2.837,2.77,.279,2.179,-.187,51],
    'rails':[3.474,1.651,-5.723,1.08,1.673,-7.228,51],
    'bogie':[3.417,.929,15.45,.891,.746,15.14,47],
    'runboard':[1.743,3.012,-41.35,1.62,2.11,-46,53],
    'door':[.196,3.032,-49.217,.14,2.998,-52,46],
    'side':[6.37,3.11,-49.847,.481,2.611,-57.05,44],
    'interior':[.55,3.498,-52.899,.27,2.999,-55.68,55],
    'desk':[.192,3.436,-54.85,.774,2.951,-55.811,36],
    'hood':[3.811,5.405,-57.683,.12,3.533,-62.31,41],
    'grille':[-3.66,2.75,-74.69,.37,2.253,-68.912,46],
}

def capture(b,url,out,quality,width,start,bridge):
    out.mkdir(parents=True,exist_ok=True)
    page=b.new_page(viewport={'width':width,'height':width*9//16},device_scale_factor=1)
    errors=[];data={}
    try:
        page.set_default_timeout(18000)
        page.on('pageerror',lambda e: errors.append(str(e)))
        page.on('console',lambda m:errors.append(m.text[:512]) if m.type=='error' else None)
        page.add_init_script(INIT)
        page.goto(url+f'?q={quality}&adaptive=0&god=1')
        page.wait_for_function('window.__ready||window.__fatal')
        page.add_style_tag(content='body > :not(#view) {display:none!important}')
        ev=page.evaluate;ev(SETUP)
        data['gpu']=ev("""()=>{const gl=__G.renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
              return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'?';}""")
        print(data['gpu'],flush=True)
        def shot(key,cam=None):
            ev('__spot('+json.dumps(cam)+')')
            page.wait_for_function('window.__frames>=__f0+4||window.__fatal||window.__errors.length',polling=36)
            state=data[key]=ev('__readout()')
            assert not errors and not state.get('fatal') and not state['errors'] and state['silent'],(errors,state)
            assert state['calls']>0 and state['triangles']>0,state
            page.screenshot(path=str(out/(key+'.png')),timeout=6000)
            print(round(time.monotonic()-start,1),out.name,key,state['calls'],int(state['triangles']),state['rolling'],flush=True)
            (out/'measurements.json').write_text(json.dumps(data,indent=2),encoding='utf-8')

        ev('__runChapter(1)')
        for name,p in POSES.items():shot(name,p)
        ev('__runChapter(2);__P.yaw=-.754;__P.pitch=.015;__sim(.16)')
        shot('mounted')
        assert data['mounted']['mounted']
        shot('linkage',[-.624,2.773,-46.808,-.116,2.392,-46.531,44])
        ev("__input.pressed.add('KeyF');__sim(.12)")
        shot('bags',[.548,3.061,-44.402,-.046,1.952,-46.507,47])
        shot('throttle',[.13,3.478,-55.216,.514,3.205,-55.632,53])
        shot('driver',[-.56,3.416,-54.13,.811,3.092,-55.418,44])
        shot('doorOpen',[.673,2.949,-49.606,.535,2.875,-52,44])

        if bridge:
            ev("""__runChapter(3);__seek(()=>__D.f.t4,55,.25);
                  __input.pressed.add('KeyF');__sim(.09);
                  __P.pos.set(1.757,1.39,-44.5);__P.yaw=-.062;__P.pitch=-.041;__sim(.22)""")
            shot('span')
            ev("__seek(()=>__D.f.braking,22,.067);__sim(.594)")
            shot('brake',[1.335,3.234,-54.797,.889,3.07,-55.473,46])
            ev("window.__lens=null;__WP.hidden=false;__seek(()=>__D.f.jumpOpen,28,.12);__sim(1.78)")
            shot('jump')
            ev("__input.pressed.add('Space');__sim(.73)")
            shot('air')
            ev("__seek(()=>__T.cars[1].falling,8,.067)")
            spot=ev("""()=>{const p=__T.cars[0].group.position;
              return [8,p.y+4,p.z+9,0,p.y+1.4,p.z,49]}""")
            shot('tip',spot)
            ev('window.__lens=null;__seek(()=>__D.f.landed,7);__sim(.45)')
            shot('landing')
            assert data['landing']['jumped'] and data['landing']['landed']
        print('PASS',out.name,len(data)-1,'views',round(time.monotonic()-start,1),'s',flush=True)
    finally:
        page.close()

def main():
    p=argparse.ArgumentParser()
    p.add_argument('--baseline',type=Path)
    p.add_argument('--quality',default='medium')
    p.add_argument('--width',type=int,default=1152)
    p.add_argument('--name',default='train')
    p.add_argument('--no-bridge',action='store_true')
    args=p.parse_args()
    start=time.monotonic()
    with sync_playwright() as pl:
        b=pl.chromium.launch(executable_path=CHROME,args=['--mute-audio','--enable-gpu','--ignore-gpu-blocklist'])
        try:
            for url,key in ([(args.baseline.resolve().as_uri(),'before')] if args.baseline else [])+[(DIST,args.name)]:
                capture(b,url,SHOTS/key,args.quality,args.width,start,not args.no_bridge)
        finally:b.close()
if __name__=='__main__':main()
