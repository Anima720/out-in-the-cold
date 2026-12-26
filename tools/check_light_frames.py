"""Check render stability at identical simulation time. These are NOT FPS measurements."""
import argparse,base64,json
from playwright.sync_api import sync_playwright
from runtime import CHROME, DIST, SHOTS, ARGS
from benchmark_play import POSES, RESCUE

SCENES={
    'mine':POSES['mine'],'lift':[11,'__sim(.68)'],'yard':POSES['yard'],
    'chase':[0,'__sim(.68)'],'train':POSES['train'],'turret':[2,'__sim(.68)'],
    'falling':[3,'__sim(.68)'],'radio':[4,'__sim(.68)'],'station':POSES['station'],
    'roof':POSES['roof'],'armory':[6,'__sim(.68)'],'send':[7,'__sim(.68)'],**RESCUE,
}
CHECK=r"""({snap,angle,motion})=>{
 const G=__G, {PP,W}=__profile, T=__THREE, r=G.renderer, gl=r.getContext();
 const camera=G.camera, saved=camera.quaternion.clone(),eye=camera.position.clone();
 const turret=window.__P?.mounted && window.__T?.dshk?.gloves?.visible ? window.__T.dshk.yaw : null;
 const mounted=turret?.quaternion.clone();
 const c=r.domElement, w=c.width,h=c.height, shadow=W.sun.shadow;
 const oldTime=performance.now, time=performance.now();
 const map=shadow.getFrustum(), custom=map.intersectsObject;
 const original=T.Frustum.prototype.intersectsObject;
 const draw=()=>{
   r.info.reset();
   PP.composer.render(0);
   const d=new Uint8Array(4*w*h);
   gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,d);
   return {d,calls:r.info.render.calls,tris:r.info.render.triangles};
 };
 const diff=(a,b)=>{
   let max=0,sum=0,bright=0,major=0;
   for(let i=0;i<a.length;i+=4){
     const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]));
     sum+=d;max=Math.max(max,d);bright+=(d>4);major+=(d>16);
   }
   return {max,bright,major,mean:sum/(w*h)};
 };
 const stats=d=>{
   let l=0,v=0;
   for(let i=0;i<d.length;i+=4){
     const x=(d[i]+d[i+1]*2+d[i+2])*.25;
     l+=x;v+=x*x;
   }
   const mean=l/(w*h);
   return {mean,sigma:Math.sqrt(Math.max(0,v/(w*h)-mean*mean))};
 };
 try {
   // Trees use a separate wall clock for the branch animation.
   performance.now=()=>time;
   if(angle)camera.rotateY(angle);
   const a=draw(),b=draw(),norm=stats(b.d);
   const out={angle,quality:G.quality,chapter:G.lvl,state:G.state,phase:G.north?.phase||__D?.phase,
     format:PP.scene.rt.texture.internalFormat??'RGBA16F',samples:PP.scene.rt.samples,
     target:[PP.scene.width,PP.scene.height],display:[w,h],
     shadow:W.sun.castShadow?shadow.map?.width:0,depth:!!shadow.map?.depthTexture,
     repeat:diff(a.d,b.d),norm,calls:b.calls,tris:b.tris};
   if(snap)out.png=c.toDataURL('image/png');
   if(motion){
     // Keep the weapon, game and wall clock fixed, but move the camera by
     // a few millimetres per frame. Track temporal impulses in flat regions
     // separately from natural high-contrast silhouette disocclusions.
     const shift=new T.Vector3(1,0,0).applyQuaternion(camera.quaternion);
     const start=camera.quaternion.clone();
     const pivot=turret?.getWorldPosition(new T.Vector3());
     const up=new T.Vector3(0,1,0);
     const axis=turret?up.clone().applyQuaternion(turret.parent.getWorldQuaternion(new T.Quaternion())):null;
     const anchor=new T.Vector3(0,-1,-5).applyQuaternion(camera.quaternion).add(eye);
     const projected=()=>anchor.clone().applyMatrix4(shadow.matrix).multiplyScalar(shadow.mapSize.x);
     const luma=(a,j)=>a[j]+2*a[j+1]+a[j+2];
     const steps=14, means=[norm.mean];
     let older=null,previous=b.d,point=projected(),crossings=0,slip=0,flat=0,pulses=0,worst=0;
     for(let t=1;t<=steps;t++){
       // Mounted hands, sight and camera share one yaw pivot. Translating
       // only the eye here would simulate a motion unavailable to players.
       if(turret){
         const a=t*.002;
         turret.quaternion.copy(mounted).premultiply(new T.Quaternion().setFromAxisAngle(up,a));
         camera.position.copy(eye).sub(pivot).applyAxisAngle(axis,a).add(pivot);
         camera.quaternion.copy(start).premultiply(new T.Quaternion().setFromAxisAngle(axis,a));
       }else camera.position.copy(eye).addScaledVector(shift,t*.006);
       const frame=draw().d;
       means.push(stats(frame).mean);
       if(W.sun.castShadow){
         const next=projected();
         for(const k of ['x','y']){
           const v=next[k]-point[k],q=Math.round(v);
           if(q)crossings++;
           slip=Math.max(slip,Math.abs(v-q));
         }
         point=next;
       }
       if(older){
         let hits=0;
         for(let y=2;y<h-2;y+=2)for(let x=2;x<w-2;x+=2){
           const j=4*(x+y*w),v=luma(previous,j);
           if(Math.abs(v-luma(previous,j-4))>32||Math.abs(v-luma(previous,j+4))>32||
              Math.abs(v-luma(previous,j-w*4))>32||Math.abs(v-luma(previous,j+w*4))>32)continue;
           flat++;
           const a=v-luma(older,j),b=v-luma(frame,j);
           if(a*b>0&&Math.min(Math.abs(a),Math.abs(b))>56)hits++;
         }
         pulses+=hits;worst=Math.max(worst,hits);
       }
       older=previous;previous=frame;
     }
     out.motion={steps,mounted:!!turret,crossings,slip,flat,pulses,worst,range:Math.max(...means)-Math.min(...means)};
     camera.position.copy(eye);
     camera.quaternion.copy(start);
     if(turret)turret.quaternion.copy(mounted);
     draw();
   }
   if(W.sun.castShadow&&map.intersectsObject!==original){
     // Repeat without the additional swept-sphere culling. The shadow
     // texture can change, but not the colour of a visible receiver.
     Object.defineProperty(map,'intersectsObject',{get:()=>original,set(){},configurable:true});
     const full=draw();
     out.cull=diff(b.d,full.d);out.savedTris=full.tris-b.tris;out.savedCalls=full.calls-b.calls;
   }
   out.gl=gl.getError();
   return out;
 }finally{
   performance.now=oldTime;
   delete map.intersectsObject;
   if(custom!==original)map.intersectsObject=custom;
   if(turret)turret.quaternion.copy(mounted);
   camera.position.copy(eye);
   camera.quaternion.copy(saved);
   camera.updateMatrixWorld(true);
 }
}"""

def main():
    x=argparse.ArgumentParser()
    x.add_argument('name')
    x.add_argument('--software',action='store_true')
    x.add_argument('--url',default=DIST)
    x.add_argument('--width',type=int,default=960)
    x.add_argument('--quality',default='medium')
    x.add_argument('--scenes',nargs='+',default=list(SCENES))
    x.add_argument('--switch',action='store_true')
    x.add_argument('--angles',action='store_true')
    x.add_argument('--motion',action='store_true',help='Slide camera over frozen simulation')
    args=x.parse_args()
    root=SHOTS/args.name
    root.mkdir(exist_ok=True)
    errors=[]
    report={'scenes':{},'errors':errors}
    def flush():
        (root/'frames.json').write_text(json.dumps(report,ensure_ascii=False,indent=1),encoding='utf8')
    with sync_playwright() as pl:
        flags=ARGS if args.software else ['--enable-gpu','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required']
        browser=pl.chromium.launch(executable_path=CHROME,args=[*flags,'--mute-audio'])
        p=browser.new_page(viewport={'width':args.width,'height':args.width*9//16})
        p.set_default_timeout(150000)
        p.on('pageerror',lambda e:errors.append(str(e)[:900]))
        p.on('console',lambda m:errors.append(m.text[:1900]) if m.type=='error' or 'GL_INVALID' in m.text else None)
        p.add_init_script("window.__freeze=true;addEventListener('mousemove',e=>e.stopImmediatePropagation(),true);")
        p.goto(args.url+'?god=1&adaptive=1&profile=1&q='+args.quality)
        p.wait_for_function("window.__ready||window.__fatal")
        ev=p.evaluate
        assert ev('!!window.__ready'),ev('window.__fatal')
        report['gpu']=ev("""()=>{const g=__G.renderer.getContext(),x=g.getExtension('WEBGL_debug_renderer_info');
        return x?g.getParameter(x.UNMASKED_RENDERER_WEBGL):'-'}""")
        print(report['gpu'],flush=True)
        ev("""window.place=(x,y,z,yaw,pitch)=>{__P.pos.set(x,y,z);__P.vel.set(0,0,0);__P.yaw=yaw;__P.pitch=pitch;
          __P.camY=y;__input.mx=__input.my=.5;};__G.renderer.info.autoReset=false""")
        def check(label,code,angles=False):
            ev('window.__f0=window.__frames||0;'+code)
            p.wait_for_function("window.__frames>=__f0+2||window.__errors.length>0")
            for angle in ([0,1.57,3.14,-1.57] if angles else [0]):
                key=label+(f'_{angle}' if angle else '')
                out=ev(CHECK,dict(snap=not angle,angle=angle,motion=args.motion and not angle and label in SCENES))
                if 'png' in out:(root/(key+'.png')).write_bytes(base64.b64decode(out.pop('png').split(',')[1]))
                report['scenes'][key]=out
                errors.extend(ev('window.__errors'))
                flush()
                print(key,out['format'],out['quality'],out['target'],out['shadow'],'repeat',out['repeat']['major'],
                    'cull',out.get('cull',{}).get('major'),out.get('savedCalls'),out.get('savedTris'),'gl',out['gl'],flush=True)
                assert not errors and not out['gl'],(key,errors,out)
                assert out['norm']['sigma']>1,(key,out)
                assert out['repeat']['major']==0 and out.get('cull',{}).get('major',0)==0,(key,out)
                if 'motion' in out:
                    m=out['motion']
                    print('  motion',m,flush=True)
                    assert m['slip']<.001 and m['flat']>0,(key,m)
        for i,name in enumerate(args.scenes):
            chapter,setup=SCENES[name]
            check(name,f'__begin({chapter});__sim(.2);'+setup+';__sim(.17)',args.angles and name in ('train','yard','station','roof','bridge'))
            if args.switch and not i:
                for q,s in [('low',.8),('high',.76),('medium',.6),(args.quality,1)]:
                    check(f'{name}_{q}_{s}',f'__profile.setQuality("{q}");__dyn.s={s};__profile.applyRes()')
        flush()
        browser.close()
    print('OK',len(report['scenes']),'views',flush=True)
if __name__=='__main__':main()
