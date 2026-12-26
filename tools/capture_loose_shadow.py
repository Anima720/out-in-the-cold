"""One muted browser. Compare the identical frozen scene with only the
contact batch hidden/shown. Usage: python tools/capture_loose_shadow.py
"""
import argparse, io, json, time
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
from runtime import CHROME,DIST,SHOTS
from capture_loose_arms import INIT,SETUP

PROBE=r"""
window.__contactOn=true;
const renderer=__G.renderer, render=renderer.render.bind(renderer), direct=renderer.renderBufferDirect.bind(renderer);
let measuring=false,calls=0,triangles=0;
renderer.render=(s,c,...args)=>{
  if(s!==__G.scene||s.overrideMaterial)return render(s,c,...args);
  const mesh=s.getObjectByName('Loose weapon contacts');
  const visible=mesh?.visible;
  if(mesh)mesh.visible=visible && __contactOn;
  calls=triangles=0;
  measuring=true;
  try{return render(s,c,...args);}
  finally{
    measuring=false;
    window.__reading={calls,triangles,visible};
    if(mesh)mesh.visible=visible;
  }
};
renderer.renderBufferDirect=(c,s,g,m,o,part)=>{
  if(measuring && o.name==='Loose weapon contacts'){
    calls++;triangles+=g.drawRange.count/3;
  }
  return direct(c,s,g,m,o,part);
};
window.__otherSite=(ck,x,y,z)=>{
  window.__lens=null;__begin(ck);__sim(.55);
  __A.on=false;__G.camHideOff=true;__WP.hidden=true;
  __P.pos.set(x-.53,y,z+2.3);
  const h=window.__testMan=new __Human('ru',{gunKind:'rifle'});
  h.pos.set(x,y,z);h.phase=.72;h.yaw=0;h.aimTarget=1;
  h.dropWeapon='ak';h.dropAtt={optic:'holo',under:'gl'};
  h.animate(1/60);h.animate(1/60);
  h.goDown(new __THREE.Vector3(.06,.08,1).normalize());
  __sim(.98);
};
void 0;
"""

def compare(before,after):
    a,b=[Image.open(io.BytesIO(p)).convert('L') for p in (before,after)]
    darker=ImageChops.subtract(a,b).histogram()
    lighter=ImageChops.subtract(b,a).histogram()
    return {'dark':sum(darker[3:]),'light':sum(lighter[3:]),
            'maxDark':max(i for i,n in enumerate(darker) if n),
            'maxLight':max(i for i,n in enumerate(lighter) if n)}

def inspect(browser,q,dest,sites):
    dest.mkdir(exist_ok=True,parents=True)
    page=browser.new_page(viewport={'width':1024,'height':576},device_scale_factor=1)
    info={};errors=[]
    page.set_default_timeout(35000)
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:errors.append(m.text[:1200]) if m.type=='error' else None)
    page.add_init_script(INIT)
    try:
        page.goto(DIST+f'?q={q}&adaptive=0&god=1')
        page.wait_for_function('window.__ready||window.__fatal')
        page.add_style_tag(content='body > :not(#view) {display:none!important}')
        ev=page.evaluate;ev(SETUP);ev('__A.on=false');ev(PROBE)
        info['adapter']=ev("""()=>{const gl=__G.renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
             return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'?'}""")
        print(q,info['adapter'],flush=True)

        def pair(name,d=1.14,side=.47,angle=.03,pistol=False):
            ev('__aimDrop('+json.dumps([d,side,angle,pistol])+')')
            images=[];before=None
            for enabled in (False,True):
                ev(f'window.__contactOn={json.dumps(enabled)};window.__f0=__frames')
                page.wait_for_function('window.__frames>=__f0+2||window.__fatal||window.__errors.length',polling=34)
                state=ev('({...__stats(),...__reading,q:__G.quality})')
                assert not errors and not state['errors'] and not state.get('fatal') and state['silent'],(errors,state)
                assert state['calls']==int(enabled) and state['q']==q,(name,enabled,state)
                if enabled:
                    assert state['primary']==before['primary'] and state['pistol']==before['pistol']
                else:before=state
                images.append(page.screenshot(path=str(dest/(name+('_after' if enabled else '_before')+'.png')),timeout=10000))
            metrics=compare(*images)
            info[name]={'metrics':metrics,'state':state}
            (dest/'readings.json').write_text(json.dumps(info,indent=2),encoding='utf8')
            print(q,name,metrics,'draws',state['calls'],'triangles',state['triangles'],flush=True)
            assert metrics['dark']>45,(name,'empty contact',metrics)

        ev("__drop('ak12','rifle',true);__sim(.87)")
        pair('primary');pair('downed',2.4,.63,.43)
        ev('__testMan.pos.z+=.72;__sim(.23);__testMan.die(null,2,0);__sim(1.55)')
        pair('pair',2.7,.63,.43);pair('sidearm',.79,.42,-.12,True)
        ev('__P.pos.copy(__testMan.loosePrimary.point);__P.pos.z+=.93;__P.pos.y=1.45;__sim(.22)')
        pair('prompt',1.3,.25,0)
        ev('__exchange()')
        pair('exchange',1.3,.25,0)
        ev('__exchange()')
        pair('return',1.3,.25,0)
        for key,kind in [('pkm','pkm'),('svd','dmr'),('rpg','rpg'),('smg','smg')]:
            ev(f"__drop('{key}','{kind}',true);__sim(.78)")
            pair(key,1.47,.59,.08)
        ev("__drop('ak','rifle',false);__sim(1.42)")
        pair('direct',2.7,.63,.43)
        if sites:
            ev('__otherSite(4,-4.5,0,16.5)')
            pair('snow',1.27,.61,.02)
            ev('__otherSite(10,-.5,0,-2.5)')
            pair('mine',1.27,.61,.02)
        print('PASS',q,len(info)-1,'pairs',flush=True)
    finally:
        page.close()
def main():
    p=argparse.ArgumentParser()
    p.add_argument('--quality',nargs='+',default=['medium','low'])
    p.add_argument('--name',default='shade')
    p.add_argument('--skip-sites',action='store_true')
    args=p.parse_args();start=time.monotonic()
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=CHROME,args=['--mute-audio','--enable-gpu','--ignore-gpu-blocklist'])
        try:
            for q in args.quality:inspect(b,q,SHOTS/args.name/q,not args.skip_sites)
        finally:b.close()
    print('Elapsed',round(time.monotonic()-start,1),'s',flush=True)
if __name__=='__main__':main()
