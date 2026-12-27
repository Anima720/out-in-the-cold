"""Check HDR reflection capture, warmup lifetime, shared gear illumination and cutovers."""
from qa_browser import game,frame

def check():
    with game(1104,621,'q=high&adaptive=0&god=1&profile=1') as (pg,ev):
        ev("""()=>{
          const r=__G.renderer,draw=r.render;
          window.faces=0;window.sections=[];
          r.render=function(s,c){
            if(s===__G.scene&&this.getRenderTarget()?.isWebGLCubeRenderTarget)faces++;
            return draw.apply(this,arguments);
          };
          window.reflectionInfo=()=>{
            const v=__G.scene.environment,g=__G.renderer.getContext();
            return [faces,v!==__profile.W.env,v===__WP.scene.environment,
              v.image.width,v.image.height,g.getError(),__G.quality];
          };
        }""")
        assert ev("__G.renderer.extensions.has('EXT_color_buffer_float')")
        def expect(n,local=True):
            frame(pg,4)
            actual=ev("reflectionInfo()")
            assert actual[:6]==[n,local,True,768,1024,0],actual
        ev("__begin(10);__sim(6)")
        expect(6)
        ev("__input.pressed.add('KeyI');__sim(.86)")
        expect(6)
        ev("__profile.setQuality('medium')")
        expect(6,False)
        ev("__profile.setQuality('high')")
        expect(12)
        ev("__begin(20)")
        expect(24)
        assert ev("__G.scene.environmentIntensity<.19 && __G.hoist.lights[1].position.y<-59 && !__profile.W.sky.visible")
        ev("__sim(10.3,.023)")
        expect(24)
        assert ev("__G.hoist.lights[1].position.y<-40 && __G.hoist.lights[1].color.b>.6")
        ev("__sim(12.7,.023)")
        expect(24)
        assert ev("__G.scene.environmentIntensity>.73 && __G.hoist.lights[1].position.y>5 && __profile.W.sky.visible")
        ev("__begin(1);__sim(.23)")
        expect(30)
        assert ev("__G.hoist===null")
        ev("__begin(90);__sim(2)")
        expect(36)
        ev("""window.sweep=__G.scene.environmentIntensity;
          __G.scene.environmentIntensity=.66;__P.yaw+=.84;__sim(.04)""")
        expect(36)
        ev("__G.scene.environmentIntensity=sweep;__profile.setQuality('low')")
        expect(36,False)
        ev("__begin(10);__sim(1.9)")
        expect(36,False)
        print("PASS 6 HDR captures in 36 faces, moving train, cage, watch, inspection, tier fallback and no live recapture")
if __name__=='__main__':check()
