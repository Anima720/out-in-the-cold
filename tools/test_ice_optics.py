"""Check that reflected settings survive a checkpoint, gun and vanishing ice."""
from qa_browser import game,frame

def run():
    with game(1216,684,'q=high&god=1&adaptive=0&profile=1') as (pg,ev):
        ev('__begin(40)')
        frame(pg,4)
        ev("""()=>{
          const mirror=__G.coldRoad.iceMirror,r=__G.renderer;
          window.released=new Set();
          window.observeIce=()=>{
            const m=__G.coldRoad.iceMirror;
            const view=m.view,rt=view.target;
            if(rt&&!rt.wasTested){
              rt.wasTested=true;
              rt.addEventListener('dispose',()=>released.add(rt.texture.uuid));
            }
            return {draws:m.frames,h:rt?.height||0,amount:m.u.mirrorAmount.value,
              present:m.ice.visible&&m.mist.visible&&__profile.W.snow.visible,
              auto:r.shadowMap.autoUpdate,clear:r.autoClear,active:!!r.getRenderTarget(),
              gl:r.getContext().getError(),tex:rt?.texture?.uuid,eye:__G.camera.position.y,
              mirror:view.camera.position.y,links:r.info.programs.length};
          };
          window.marks=mirror.ruts.uniforms;
          marks.wheelPath.value.addEventListener('dispose',()=>released.add('paths'));
        }""")
        def snap(js=''):
            if js:ev(js)
            frame(pg,4)
            p=ev('observeIce()')
            assert p['present'] and not p['active'] and not p['gl'],p
            return p
        start=snap('__sim(.56)')
        assert start['h']==296 and start['draws']>0 and abs(start['eye']+start['mirror'])<1e-5,start
        still=snap()
        assert still['draws']==start['draws'],(start,still)
        moved=snap("__sim(6.8);__input.down.add('KeyA');__sim(.41);__input.down.delete('KeyA');__sim(.3)")
        assert moved['draws']>still['draws'] and moved['links']==still['links'],moved
        assert abs(moved['eye']+moved['mirror'])<1e-5
        assert ev("""()=>{
          const {wheelPath,wheelSpan}=marks,bytes=wheelPath.value.image.data;
          const a=wheelSpan.value,axle=(d,p)=>{
            const i=4*(Math.floor(d*8)&4095)+p;
            return (bytes[i]*256+bytes[i+1])/1024-32;
          };
          return a.x>a.y+5.2&&a.x>a.w&&a.y<a.w&&Math.abs(axle(a.x-.2,0)-axle(a.x-22,0))>.7;
        }""")
        mid=snap("__profile.setQuality('medium')")
        assert mid['h']==215 and 0<mid['amount']<start['amount'] and ev(f"released.has('{start['tex']}')"),mid
        low=snap("__profile.setQuality('low')")
        assert low['h']==low['amount']==0 and ev(f"released.has('{mid['tex']}')"),low
        again=snap("__profile.setQuality('high')")
        assert again['h']==start['h'] and again['tex']!=start['tex']
        ev('__begin(41)')
        frame(pg,5)
        assert ev(f"released.has('paths')&&released.has('{again['tex']}')")
        restart=snap('__sim(.66)')
        assert restart['draws'] and restart['tex']!=again['tex']
        ev("__begin(30)")
        frame(pg,5)
        assert ev(f"!__G.coldRoad.iceMirror&&released.has('{restart['tex']}')&&!__G.renderer.getContext().getError()")
        print('PASS reflected eye, stable paused camera, steering imprints, quality changes, midpoint reload and cleanup')
if __name__=='__main__':run()
