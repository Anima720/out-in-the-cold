"""Capture live fire-support render states without exposing debug game commands."""
from qa_browser import game,frame

def check():
    with game(1216,684,'q=high&adaptive=0&profile=1&god=1') as (pg,ev):
        ev('__begin(90)')
        frame(pg,4)
        ev("""()=>{
          __sim(.52);__input.down.add('KeyZ');
          const s=__G.survival;
          s.phase='combat';
          const r=__G.renderer,render=r.render;
          window.battery=s.battery;
          window.views=[];
          window.linkCount=r.info.programs.length;
          window.observe=(name,t)=>{
            if(!battery.missions.length||battery.missions[0].kind!==name){
              battery.clear();
              if(!battery.call(name,{x:-4,z:-28}))throw Error(name);
            }
            battery.missions[0].t=t;
            views.length=0;
          };
          window.cleaned=new Set();
          const seen=new Set();
          r.render=function(scene,camera,...args){
            const rt=r.getRenderTarget();
            if(rt&&!seen.has(rt)){
              seen.add(rt);
              const buffers=[rt.texture?.uuid,rt.depthTexture?.uuid];
              rt.addEventListener('dispose',()=>buffers.forEach(k=>cleaned.add(k)));
            }
            const key=scene.children?.find(o=>o.name==='Battery key');
            if(key){
              const cast=[];
              scene.traverse(o=>{if(o.isMesh&&o.castShadow)cast.push(o)});
              window.keyView={casts:cast.length,shadow:key.castShadow};
              const ocean=scene.getObjectByName('swell and bow wake');
              window.mirror=ocean?[
                ocean.material.uniforms.mirrorMode.value,
                ocean.material.uniforms.mirrorImage.value?.uuid||null,
                ocean.material.uniforms.mirrorImage.value?.image?.height||0
              ]:null;
              window.overSea=ocean?ocean.material.uniforms.pressure.value.map(o=>o.w):null;
            }
            const u=scene.children?.[0]?.material?.uniforms;
            if(u?.outputPixels&&u.feed){
              const ids=[u.feed.value,u.zBuf.value,u.contact.value].map(t=>t?.uuid||null);
              views.push({...keyView,ids,sea:overSea,mirror, focus:u.aperture.value.toArray(),
                res:u.scenePixels.value.toArray(),light:u.flash.value,ring:u.shock.value.toArray(),
                ao:u.shade.value,bounce:u.bounce.value,rect:u.outputPixels.value.toArray()});
            }
            return render.call(this,scene,camera,...args);
          };
        }""")
        def peek(name,t):
            ev(f"observe('{name}',{t})")
            frame(pg,4)
            view=ev("views.at(-1)")
            assert view and ev("__G.renderer.getRenderTarget()===null&&!__G.renderer.getContext().getError()"),view
            return view
        field=peek('field',.28)
        close=peek('field',.805)
        next_gun=peek('field',1.84)
        over=peek('naval',.32)
        shot=peek('naval',1.32)
        after=peek('naval',2.73)
        for v in (field,close,next_gun,over,shot,after):
            assert v['res']==[1440,810] and v['rect'][0]>940,v
            assert v['ao'] and v['bounce'] and v['shadow'] and v['casts']>10,v
            assert v['ids']==field['ids'] and all(v['ids']),v
        assert close['focus'][0]>next_gun['focus'][0]>field['focus'][0]
        assert shot['focus'][0]>over['focus'][0]*3
        assert shot['light']>.24 and close['light']>.24 and after['light']==0
        assert close['ring'][2]>0 and not field['ring'][2]
        assert shot['sea'][0]>shot['sea'][1]>0>shot['sea'][2]
        assert not close['sea'] and close['mirror'] is None
        assert [v['mirror'][0] for v in (over,shot,after)]==[1,2,1]
        last=shot['mirror'][1]
        assert last and over['mirror']==after['mirror']==[1,last,360]
        assert ev("__G.renderer.info.programs.length===linkCount")
        print('PASS field and ship, common target, shadowed geometry, focus pulls, three independent wavefronts and prewarm',flush=True)
        ev("__input.down.delete('KeyZ');__input.rmb=true")
        frame(pg,3)
        assert ev("document.querySelector('.battery-film').hidden")
        ev("__input.rmb=false")
        small=peek('field',.842)
        assert small['rect'][0]<590
        ids=small['ids']
        for level in ['medium','low','high']:
            ev(f"__profile.setQuality('{level}')")
            frame(pg,4)
            current=peek('field',.925)
            assert current['res'][1]=={'medium':648,'low':396,'high':810}[level],current
            assert current['ao']==current['shadow']==(level!='low') and current['bounce']==(level=='high'),current
            assert bool(current['ids'][1])==(level!='low') and current['ids'][0]!=ids[0]
            assert pg.evaluate('ids=>ids.every(k=>!k||cleaned.has(k))',ids),ev('[...cleaned]')
            if level=='low':assert current['focus'][2]==current['ring'][2]==0
            ids=current['ids']
            sea=peek('naval',1.36)
            mode,ref,h=sea['mirror']
            assert h=={'medium':216,'low':0,'high':360}[level],sea
            assert mode==(0 if level=='low' else 2) and bool(ref)==(level!='low')
            if last:assert pg.evaluate('id=>cleaned.has(id)',last)
            last=ref
        ev("__begin(4)")
        frame(pg,4)
        assert ev("!__G.survival&&!document.querySelector('.battery-film')")
        assert pg.evaluate('ids=>ids.every(k=>cleaned.has(k))',ids+[last])
        print('PASS waterline and deck reflection cuts, mip buffer lifetime and low preset fallback',flush=True)
        print('PASS ADS suppression, resize during salvo, three presets, disposal and return to campaign',flush=True)
if __name__=='__main__':check()
