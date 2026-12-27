"""Real-time WebGL frame pacing on repeatable gameplay views. No simulated frames in measured windows.
Set CHROME to a GPU-enabled Chrome binary. These runs do not promise identical headroom on other machines.
"""
from playwright.sync_api import sync_playwright
from runtime import CHROME, DIST, SHOTS
import time, os, pathlib, json, argparse, subprocess

SETUP = """window.__freeze=true;
addEventListener('mousemove',e=>e.stopImmediatePropagation(),true);
addEventListener('error',e=>window.__startupErr=e.message);
const raf=window.requestAnimationFrame.bind(window);
window.__trace=[];
window.__times=[];
window.__mark=(name)=>__trace.push([name,performance.now()]);
window.requestAnimationFrame=fn=>raf(t=>{
  const frame=window.__frames||0, t0=performance.now();
  if(window.__bench&&window.__G?.renderer) {
    __G.renderer.info.reset();
    if (window.__trigger) {
      __input.lmb=true;
      if (__WP.ammo<=0 && __WP.reloadT<0) __input.pressed.add('KeyR');
    }
  }
  fn(t);
  if(!window.__bench||window.__frames!==frame+1)return;
  const r=__G.renderer, info=r.info, target=__G.sceneTarget||r.domElement;
  __times.push({n:frame,t:t0,raf:t,cpu:performance.now()-t0,ms:performance.now(),ts:__G.t,
    calls:info.render.calls,tris:info.render.triangles,geos:info.memory.geometries,
    tex:info.memory.textures,programs:info.programs?.length,w:target.width,h:target.height,
    displayW:r.domElement.width,displayH:r.domElement.height,
    scale:window.__dyn?.s,squad:__G.survival?.squad?.length,hostiles:__G.survival?.live.size,
    wave:__G.survival?.wave,phase:window.__G.north?.phase||window.__D?.phase,alive:__G.enemies.filter(e=>e.h.alive).length});
});
addEventListener('DOMContentLoaded',()=>{__mark('DOM');
const el=document.querySelector('#boot-msg'); if(el)new MutationObserver(()=>__mark(el.textContent)).observe(el,{childList:true});});
"""
POSES = {
  'mine':[10,"__sim(9.8);place(.14,0,-22,0,-.015)"],
  'yard':[20,"__sim(22);place(0,.04,-7,0,0)"],
  'train':[1,"place(0,1.45,17.81,0,-.06)"],
  'station':[5,"place(-.25,.15,-3.32,-.04,0);__sim(12)"],
  'roof':[5,"place(1.45,4.3,-3.05,0,-.072);__sim(7)"],
}

# Opt in by name. Include the active squad and flight render passes in samples.
WINTER = {
  'bank':[30,"__sim(6.7);place(.8,5.96,55.2,-.04,-.11)"],
  'winch':[31,"__sim(8.2)"],
  'ice':[40,"__sim(11.8)"],
  'convoy':[41,"__sim(8)"],
  'watch':[90,"""__G.survival.stock[6]=2;__input.pressed.add('Digit6');__sim(9);
    place(0,4.3,-3.05,0,-.18);__sim(3)"""],
  **{name:[90,"__G.survival.stock[%d]=true;__input.pressed.add('Digit%d');__sim(3.94);if(__G.sortie?.f.phase!=='active')throw Error('Missing operator')"%(n,n%10)]
     for n,name in [(8,'designate'),(9,'pilot'),(10,'gunship')]},
}

# Reuse the current production formations rather than a frozen list of enemies.
# Jump to a late defense, then let ordinary dispatch, damage and cover logic run.
def watch_stress(wave=12):
    code=f"import {{wavePlan}} from './src/survival-rules.js'; console.log(JSON.stringify(wavePlan({wave})));"
    plan=subprocess.check_output(['node','--input-type=module','-e',code],
        text=True,cwd=pathlib.Path(__file__).resolve().parent.parent).strip()
    shared="""(()=>{
      const s=__G.survival,sim=t=>__sim(t,.04);
      const tap=k=>{__input.pressed.add(k);sim(.04);};
      s.timer=100;s.wave=s.cleared=WAVE-1;s.plan=PLAN;
      for(const side of [-1,1]){
        s.stock[12]=true;
        place(14*side,0,-19.48,0,-.24);sim(.16);
        __input.down.add('KeyK');tap('KeyK');sim(1.96);
        __input.down.delete('KeyK');sim(.12);
      }
      place(5.9,.15,3.6,0,0);sim(.35);
      s.stock[6]=6;
      for(let i=0;i<3;i++)tap('Digit6');
      s.stock[7]=true;tap('Digit7');sim(20);
      if(s.sentries.length!==2||s.squad.length!==6||!s.wing.helo)throw Error('Missing defenders');
      place(.9,4.3,-3.05,0,-.21);tap('Enter');sim(8.3);
      if(s.wave!==WAVE||s.phase!=='combat')throw Error('No assault');
    })();""".replace('WAVE',str(wave)).replace('PLAN',plan)
    return {
        'assault':[90,shared],
        **{'assault_'+name:[90,shared+script] for name,(ck,script) in WINTER.items()
           if name in ('designate','pilot','gunship')},
    }

# A separate set because none of these scenarios has a player firearm.
RESCUE = {
  'junction':["8,'start'","__sim(2.8)"],
  'bridge':["8,'signal'","""place(9.52,0,-5.86,0,0);__sim(.3);
    for(let i=0;i<3;i++){__input.pressed.add('KeyB');__sim(.18)}
    if (__G.north.phase!=='passing')throw Error(__G.north.phase)"""],
  'rescue':["8,'knock'","place(.2,0,.8,1.1,-.02);__sim(.31)"],
  'pump':["8,'intake'","__sim(2.6)"],
  'summit':["8,'ridge2'","__sim(2.6)"],
  'beacons':["8,'radio2'","__sim(.72);place(-6.32,36.37,-191.5,-2.902,-.22)"],
}

def summarize(times):
    if len(times)<3:return {'frames':len(times)}
    def pct(x,q):
        a=sorted(x);return round(a[int((len(a)-1)*q)],2)
    delta=[b['t']-a['t'] for a,b in zip(times,times[1:])]
    avg=lambda k:round(sum(a[k] for a in times)/len(times),1)
    return {'frames':len(delta),'fps':round(1000*len(delta)/sum(delta),1),
        'p50ms':pct(delta,.5),'p95ms':pct(delta,.95),'p99ms':pct(delta,.99),
        'worstMs':round(max(delta),1),'over25ms':sum(dt>25 for dt in delta),
        'cpuMs':avg('cpu'),'calls':avg('calls'),'tris':int(avg('tris')),
        'geos':times[-1]['geos'],'tex':times[-1]['tex'],'programs':times[-1]['programs'],
        'w':times[-1]['w'],'h':times[-1]['h'],'foes':avg('alive'),
        'displayW':times[-1].get('displayW',times[-1]['w']),'displayH':times[-1].get('displayH',times[-1]['h']),
        'minW':min(f['w'] for f in times),'maxW':max(f['w'] for f in times)}

def main():
    arg=argparse.ArgumentParser()
    arg.add_argument('name')
    arg.add_argument('--width',type=int,default=1920)
    arg.add_argument('--ratio',type=float,default=1)
    arg.add_argument('--quality',default='medium',choices=['low','medium','high'])
    arg.add_argument('--seconds',type=float,default=6)
    arg.add_argument('--settle',type=float,default=3)
    arg.add_argument('--scenes',nargs='+',default=list(POSES.keys()))
    arg.add_argument('--rescue',action='store_true',help='Benchmark The Keeper scenarios (also selectable by name)')
    arg.add_argument('--url',default=DIST)
    arg.add_argument('--params',default='adaptive=1')
    arg.add_argument('--uncapped',action='store_true')
    arg.add_argument('--integrated',action='store_true')
    arg.add_argument('--fixed',action='store_true',help='Disable automatic resolution for comparisons')
    arg.add_argument('--fire',action='store_true')
    args=arg.parse_args()
    if args.rescue:args.scenes=list(RESCUE)
    if any(k.startswith('assault') for k in args.scenes):WINTER.update(watch_stress())
    filename=SHOTS/('bench_'+args.name+'.json')
    out={'settings':vars(args),'scenes':{}}
    def log():
        filename.write_text(json.dumps(out,ensure_ascii=False),encoding='utf8')
    with sync_playwright() as pl:
        flags=['--enable-gpu','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required','--mute-audio']
        if not args.integrated: flags+=['--force-high-performance-gpu']
        if args.uncapped:flags+=['--disable-frame-rate-limit','--disable-gpu-vsync']
        b=pl.chromium.launch(executable_path=CHROME,args=flags)
        page=b.new_page(viewport={'width':args.width,'height':args.width*9//16},device_scale_factor=args.ratio)
        page.set_default_timeout(150000)
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('console',lambda m:errors.append(m.text[:300]) if m.type=='error' else None)
        page.add_init_script(SETUP)
        sep='&' if '?' in args.url else '?'
        page.goto(args.url+sep+'god=1&q='+args.quality+'&'+('adaptive=0' if args.fixed else args.params))
        ev=page.evaluate
        page.wait_for_function('window.__ready||window.__fatal||window.__startupErr')
        assert ev('!!window.__ready'),errors
        out['boot']=ev("""()=>{const gl=__G.renderer.getContext(), ext=gl.getExtension('WEBGL_debug_renderer_info');
          __mark('ready');return {readyMs:Math.round(performance.now()),gpu:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'-',
          visibility:document.visibilityState,nav:performance.getEntriesByType('navigation')[0]?.responseEnd}}""")
        print('boot',out['boot'],flush=True);assert out['boot']['visibility']=='visible'
        ev("""window.place=(x,y,z,yaw,pitch)=>{__P.pos.set(x,y,z);__P.vel.set(0,0,0);__P.yaw=yaw;__P.pitch=pitch;
          __P.camY=y;__input.mx=__input.my=.5;}; __G.renderer.info.autoReset=false""")
        out['trace']=ev('__trace')
        log()
        for scene in args.scenes:
            k,script=(RESCUE if scene in RESCUE else WINTER if scene in WINTER else POSES)[scene]
            ev("""window.__freeze=true;window.__bench=false;window.__times=[];
                 window.__t0=performance.now();__begin("""+str(k)+""");window.__startCost=performance.now()-__t0;
                 __sim(.2);"""+script+""";__sim(.17);
                 window.__measureT0=performance.now(); window.__bench=true;window.__freeze=false;"""+
                 ("window.__trigger=true;" if args.fire and scene not in RESCUE else "window.__trigger=false;"))
            page.wait_for_function('window.__times.length>=3 || window.__errors.length')
            measurement=ev('performance.now()')
            page.wait_for_timeout((args.settle+args.seconds)*1000)
            times=ev('window.__bench=false;window.__freeze=true;__input.lmb=false;window.__times')
            ts=measurement
            steady=[f for f in times if f['t']>ts+args.settle*1000]
            report=summarize(steady)
            if steady and steady[0].get('wave'):
                report['wave']=steady[0]['wave']
                report['hostiles']=max(f['hostiles'] for f in steady)
                report['squad']=max(f['squad'] for f in steady)
            report['startMs']=round(ev('__startCost'),1)
            report['firstMs']=round(times[0]['ms']-ev('__measureT0'),1)
            report['firstCpuMs']=round(times[0]['cpu'],1)
            report['entryMs']=round(ts-ev('__measureT0'),1)
            report['startupFrames']=summarize([f for f in times if f['t']<=ts+args.settle*1000])
            report['prepared']=ev('!!__A.prepared')
            report['errors']=ev('window.__errors')+errors
            report['state']=ev('[__G.state,__G.paused,__P.alive,__P.pos.toArray(),__G.stats.shots]')
            print(scene,{k:v for k,v in report.items() if k not in ('startupFrames','errors','state')},report['state'],flush=True)
            out['scenes'][scene]={'report':report,'samples':times}
            log()
            assert not report['errors'] and report['state'][:3]==['play',False,True],report['errors']
        b.close()
if __name__=='__main__':
    main()
