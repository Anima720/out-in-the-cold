"""Measure from the first presented game frame, including first actions and loading.
Uses real RAFs, a fresh Chromium GPU context, and no simulated frames during sampling.
Hardware-dependent. No artificial GPU sync or framebuffer readbacks.
"""
import argparse
import json
import subprocess
from playwright.sync_api import sync_playwright
from runtime import CHROME, DIST, SHOTS, ROOT
from benchmark_play import SETUP, summarize

CASES = {
    'mine': ('10', ''),
    'opening': ("10,'opening'", ''),
    'lift': ('20',''),
    'yard': ('20','__sim(21,.035)'),
    'train': ('1',''),
    'bank': ('30',''),
    'winch': ('31',''),
    'ice': ('40',''),
    'convoy': ('41',''),
    'station': ('4',''),
    'defend': ('5','place(1.45,4.3,-3.05,0,-.072);__sim(.25)'),
    'junction': ("8,'start'",''),
    'rescue': ("8,'knock'",''),
    'pump': ("8,'intake'",''),
    'summit': ("8,'ridge2'",''),
    'watch': ('90',''),
    'daybreak': ('90',''),
    'blackout': ('90',''),
    'deck': ("90,'sortie'",''),
    'shock': ('90','place(-6,0,-6.21,0,-.016);__sim(.27)'),
    'gunline': ('90','place(1.45,4.3,-3.05,0,-.27);__sim(.25)'),
    'barrage': ('90','place(1.45,4.3,-3.05,0,-.27);__sim(.25)'),
    'support': ('90','place(1.45,4.3,-3.05,0,-.27);__sim(.25)'),
    'pilot': ('90',''),
    'gunship': ('90',''),
    'designate': ('90',''),
}
ACTIONS = """
Object.assign(window,{
  place:(x,y,z,yaw,pitch)=>{
    __P.pos.set(x,y,z);__P.vel.set(0,0,0);__P.yaw=yaw;__P.pitch=pitch;
    __P.camY=y;__input.mx=__input.my=.5;
  },
  traceAction:(frame)=>{
    const name=__case,s=__G.survival,p=__P, tap=key=>__input.pressed.add(key);
    // Use the player's Enter shortcut so a short sample covers the moving
    // cameras and pyro instead of 48 seconds of title cards.
    if(name==='opening'&&frame===2)tap('Enter');
    if(s){
      if(name==='lastwave'&&s.phase!=='victory'){
        if(frame===42)tap('Enter');
        if(s.phase==='combat'&&s.live.size&&(s.sent===84||s.live.size>=12)&&frame%12===0){
          // Cap pressure through several batches, including both Hinds and BTRs.
          // Keep all ship/vehicle and actor death callbacks. Never clear the ledger.
          for(const v of [...s.hostiles.active])v.hurt(9000,null,'body',0,{support:true});
          if(window.__diagnose)__events.push([frame,'KILL',s.sent,s.live.size]);
          __killAll();
        }
      }
      if(name==='store'&&(frame===22||frame===58||frame===115||frame===169))
        window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyB'}));
      if(frame===6&&name==='daybreak'){
        s.phase='combat';s.cleared=24;s.wave=25;s.plan.final=true;
        s.live.clear();s.sent=s.waveKills=s.plan.units.length;
      }
      if(['daybreak','lastwave'].includes(name)&&s.phase==='victory'&&s.debrief>=3.4&&!__events.length){
        __events.push(['formation',frame,s.wing.jetActive]);
      }
      if(frame===7&&name==='blackout'){
        s.cleared=24;s.timer=8;s.plan.final=true;
        s.plan.units=Array.from({length:84},()=>s.plan.units[0]);
        place(-1,.15,-4,Math.PI,0);
      }
      if(name==='blackout'&&frame===72){
        s.phase='combat';s.wave=25;s.sent=32;s.timer=90;
      }
      if(frame===5&&['watch','barrage','gunline','support'].includes(name))tap('Enter');
      if(name==='barrage'||name==='gunline'){
        // Barrage changes feeds in flight. Gunline instead covers all
        // six field salvos before observing the full naval cut at 120 Hz.
        if(name==='gunline'&&frame===20)__input.down.add('KeyZ');
        if(name==='gunline'&&frame===915)__input.down.delete('KeyZ');
        for(const [n,k] of [[24,'field'],[name==='gunline'?484:105,'naval']])if(frame===n){
          const ok=s.battery.call(k,new __THREE.Vector3(1,0,-18));
          if(ok)__events.push(k);
        }
      }
      if(name==='shock'){
        // The first shell bursts behind opaque crates. The nearest shells
        // approach the eye, followed by a short chain of secondary blasts.
        for(const [n,x,z,size] of [[14,-5.61,-21,1.76],[112,-6,-12,1.75],
          [191,-4,-9.1,1.39],[272,-6.2,-11,2.03],[280,-9,-15,1.38],
          [288,-3.6,-14,1.68],[296,-6,-23,1.51],[308,-6,-9,1.27]]){
          if(n===frame){
            __G.fx.explosion(new __THREE.Vector3(x,.36,z),size);
            __events.push(['boom',n]);
          }
        }
      }
      if(name==='support'){
        for(const [n,k] of [[24,13],[55,7],[82,6],[112,5]])if(frame===n){
          s.stock[k]=k===13?4:k===6?2:true;tap(k===13?'KeyL':'Digit'+k);
        }
      }
      const mode={pilot:9,gunship:10,designate:8}[name];
      if(mode){
        if(frame===6){s.stock[mode]=true;tap('Digit'+mode%10);}
        if(frame===32)tap('Space');
        if(frame>=60)__input.lmb=true;
        return;
      }
    }
    if(name==='delayed'){
      if(frame===91)__input.lmb=true;
      if(frame===105)__input.lmb=false;
    }
    if(!['mine','train','yard','defend','watch'].includes(name))return;
    if(frame===9)__input.lmb=true;
    if(frame===22)__input.lmb=false;
    if(frame===26)tap('Digit2');
    if(frame===68){__input.lmb=__input.lmbPressed=true;}
    if(frame===70)__input.lmb=false;
    if(frame===78)tap('Digit1');
    if(frame===119)tap('KeyG');
    if(frame>35&&frame<115)p.yaw+=.012;
  }
});
"""
# Sample driver entry points while compiling, then detect surprise links and uploads.
TRACE = """
const glProto=WebGL2RenderingContext.prototype;
for(const method of ['linkProgram','bufferData','texImage2D','texStorage2D']){
 const invoke=glProto[method];
 glProto[method]=function(...a){
   if(window.__bench&&window.__ops){
     if(window.__diagnose&&method==='bufferData'&&a[1]?.byteLength>64000&&__times.length){
       const match=o=>{
         const g=o.geometry;
         if(!g)return;
         const attr=Object.entries({...g.attributes,index:g.index}).find(([k,attr])=>attr?.array===a[1]);
         if(attr)__assets.add([__times.length,o.type,o.name||o.parent?.name||'',g.name,g.userData?.fieldModel,o.material?.name,attr[0],a[1].byteLength].join('/'));
       };
       __G.scene.traverse(match);__WP.scene.traverse(match);
     }
     if(method==='linkProgram'){
       __ops.links++;
       if(__times.length&&window.__links){
         const shaders=this.getAttachedShaders(a[0]).map(shader=>this.getShaderSource(shader));
         __links.push({frame:__times.length,fs:shaders.map(s=>s.slice(-200)),lines:shaders.map(s=>s.split('void main()')[0]
           .split('\\n').filter(l=>/^#define (SHADER|USE_|STANDARD|PHYSICAL|DOUBLE_SIDED|FLIP_SIDED)/.test(l.trim())).slice(0,27))});
       }
     }
     else if(method==='bufferData')__ops.bytes+=Number(a[1]?.byteLength??a[1])||0;
     else __ops.texs++;
   }
   return invoke.apply(this,a);
 };
}
"""
SETUP = TRACE + SETUP.replace('fn(t);',"""
    if(window.__bench&&window.__times.length){
      if(window.__measureTasks)performance.mark('play@'+__times.length);
      traceAction(__times.length);
    }
    fn(t);
""").replace('calls:info.render.calls','...__ops,dawn:__G.survival?.debrief,calls:info.render.calls').replace(
    'alive:__G.enemies.filter(e=>e.h.alive).length});',
    'alive:__G.enemies.filter(e=>e.h.alive).length});__ops={texs:0,links:0,bytes:0};')

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('name')
    ap.add_argument('scenes',nargs='*')
    ap.add_argument('--quality',choices=['low','medium','high'],default='medium')
    ap.add_argument('--width',type=int,default=1280)
    ap.add_argument('--frames',type=int,default=183)
    ap.add_argument('--integrated',action='store_true')
    ap.add_argument('--diagnose',action='store_true')
    ap.add_argument('--trace',action='store_true',help='record isolated browser scheduling and driver work')
    args=ap.parse_args()
    path=SHOTS/('entry_'+args.name+'.json')
    flags=['--enable-gpu','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required','--mute-audio']
    if not args.integrated:flags+=['--force-high-performance-gpu']
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=CHROME,args=flags)
        pg=browser.new_page(viewport={'width':args.width,'height':args.width*9//16})
        pg.set_default_timeout(180000)
        errors=[]
        pg.on('pageerror',lambda e:errors.append(str(e)))
        pg.on('console',lambda m:errors.append(m.text[:400]) if m.type=='error' else None)
        pg.add_init_script(SETUP)
        pg.goto(DIST+'?profile=1&god=1&adaptive=0&q='+args.quality)
        ev=pg.evaluate
        pg.wait_for_function('window.__ready||window.__fatal||window.__startupErr')
        assert ev("!!window.__ready"),errors
        pg.wait_for_selector('#boot',state='hidden')
        ev(ACTIONS)
        if args.diagnose:ev("""()=>{
          window.__diagnose=true;
          const render=__G.renderer,base=render.renderBufferDirect,seen=new Set();
          render.renderBufferDirect=function(camera,scene,geo,mat,o,group){
            if(__bench&&__times.length>0){
              if((o.count??1)>0&&(geo.instanceCount??1)>0&&geo.drawRange.count>0){
                const id=__case+'/'+mat.id+'/'+geo.id;
                if(!seen.has(id)){
                  seen.add(id);
                  __events.push([__times.length,o.name||o.parent?.name||o.parent?.parent?.name||'',o.type,
                    geo.name,mat.name,mat.type,mat.id,geo.id,geo.attributes.position?.count||0]);
                }
              }
            }
            const prior=window.__ops?.links||0,answer=base.apply(this,arguments);
            if(window.__bench&&__times.length&&__ops.links>prior){
              const path=[];
              for(let obj=o;obj;obj=obj.parent)path.push(obj.name||obj.type);
              __events.push([__times.length,'LATE',path.join('<'),geo.name,geo.attributes.position?.count,
                mat.name,mat.type,mat.id,geo.id,mat.map?.name,mat.userData?.detail]);
            }
            return answer;
          };
        }""")
        data={'quality':args.quality,'boot':ev("""()=>{
          const gl=__G.renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
          __G.renderer.info.autoReset=false;
          return {time:performance.now(),gpu:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'unknown'};
        }"""),'cases':{}}
        print(data['boot'],flush=True)
        for name in args.scenes or CASES:
            if name=='lastwave':
                plan=subprocess.check_output(['node','--input-type=module','-e',
                    "import {wavePlan} from './src/survival-rules.js';console.log(JSON.stringify(wavePlan(25)));"],
                    cwd=ROOT,text=True,encoding='utf8').strip()
                ck,move='90',"""place(1.45,4.3,-3.05,0,-.21);
                  Object.assign(__G.survival,{cleared:24,wave:24,timer:7.1,plan:"""+plan+"""});
                  __sim(.18,.025)"""
            elif name=='store':
                ck,move='90',''
            else:
                ck,move=CASES['train' if name in ['delayed','quiet'] else name]
            if args.trace:
                ev('window.__measureTasks=true')
                cdp=pg.context.new_cdp_session(pg)
                cdp.send('Tracing.start',{'categories':'blink.user_timing,devtools.timeline,gpu,toplevel,v8,cc',
                    'transferMode':'ReturnAsStream','options':'record-as-much-as-possible'})
            ev("""(()=>{
              window.__bench=false;window.__freeze=true;window.__times=[];
              window.__links=[];window.__assets=new Set();window.__case='"""+name+"""';window.__events=[];
              window.__ops={texs:0,links:0,bytes:0};
              window.__launch=performance.now();
              __begin("""+ck+""");
              window.__construct=performance.now()-__launch;
              """+move+""";
              window.__start=performance.now();__bench=true;__freeze=false;
            })()""")
            pg.wait_for_function('window.__times.length>='+str(args.frames)+'||__errors.length')
            rows,info=ev("""()=>{
              __freeze=true;__bench=false;__input.lmb=false;
              const s=__G.survival;
              return [__times,{start:__start,init:__construct,errors:__errors.slice(0,2),
                shots:__G.stats.shots,events:__events,assets:[...__assets],links:__links,phase:s?.phase||__G.north?.phase||__D.cv?.ph,
                waveKills:s?.waveKills,wave:s?.wave,squad:s?.squad?.length,pilot:__G.sortie?.f?.phase,level:__G.lvl}];
            }""")
            assert not errors and not info['errors'] and rows,(name,errors[:3],info)
            info['entry']=round(rows[0]['ms']-info.pop('start'),1)
            results=summarize(rows)
            info['late']=sum(r['links'] for r in rows[1:])
            info['init']=round(info['init'],1)
            info['spikes']=[(i,round(r['t']-rows[i-1]['t'],1),round(r['cpu'],1),r['links'],r['bytes']//1024)
                for i,r in enumerate(rows) if i and (r['t']-rows[i-1]['t']>28 or r['links'] or r['cpu']>20)]
            data['cases'][name]={'info':info,'results':results,'frames':rows}
            print(name,info['entry'],'ms',results['fps'],'fps',info['late'],'late',info['spikes'][:5],flush=True)
            path.write_text(json.dumps(data,ensure_ascii=False),encoding='utf8')
            if args.trace:
                notice={}
                cdp.once('Tracing.tracingComplete',lambda event:notice.update(event))
                cdp.send('Tracing.end')
                for _ in range(360):
                    if 'stream' in notice:break
                    pg.wait_for_timeout(50)
                stream=notice['stream']
                with (SHOTS/f'{args.name}-{name}.trace.json').open('w',encoding='utf8') as f:
                    while True:
                        piece=cdp.send('IO.read',{'handle':stream})
                        f.write(piece['data'])
                        if piece.get('eof'):break
                cdp.send('IO.close',{'handle':stream})
                cdp.detach()
        browser.close()
if __name__=='__main__':
    main()
