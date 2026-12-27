"""Check actual WebGL depth, independent hand shading, presets, and the rendered
focus change. Use NATIVE_GPU=high for the hardware path. No scripted kills."""
from io import BytesIO
import os
from PIL import Image,ImageChops,ImageStat
from qa_browser import frame,game
from runtime import SHOTS

def metric(img,box):
    x,y=img.size
    patch=img.crop(tuple(int(a*b) for a,b in zip(box,(x,y,x,y)))).convert('L')
    return ImageStat.Stat(patch).mean[0]

def check():
    with game(1072,603,"q=high&adaptive=0&profile=1&god=1") as (pg,ev):
        pg.click('[data-p=set]')
        assert pg.locator('[data-pref=occlusion]').is_enabled()
        pg.locator('[data-pref=focus]').fill('100')
        pg.locator('[data-pref=occlusion]').fill('110')
        pg.click('[data-q=low]')
        assert pg.locator('[data-pref=occlusion]').is_disabled()
        assert pg.locator('[data-pref=focus]').is_disabled()
        pg.click('[data-q=high]')
        assert pg.locator('[data-pref=occlusion]').input_value()=='110'
        assert pg.locator('[data-pref=focus]').input_value()=='100'
        pg.keyboard.press('Escape')
        ev('''window.pp=__profile.PP;window.air=pp.scene.resolve.uniforms;
          window.eyeOpt=pp.output.uniforms;__begin(10)''')
        frame(pg,3)
        ev('__sim(1.67,.03)')
        frame(pg)
        assert ev("""air.shade.value && air.occlusion.value===1.1 && air.aperture.value.y>0 &&
          eyeOpt.gear.value.w===1.1 && eyeOpt.gearDepth.value!==air.zBuf.value &&
          eyeOpt.gearDepth.value===pp.composer.renderTarget1.depthTexture &&
          pp.gtao.filtered.width===536 && pp.gtao.filtered.height===302""")
        ev('__sim(6.1,.03)')
        frame(pg)
        assert ev('air.aperture.value.y===0')
        # Stabilise the view and existing UI, in real time, for pixel comparisons.
        pg.wait_for_function('+getComputedStyle(__G.hud.fadeEl).opacity<.01')
        pg.add_style_tag(content='#ui>*:not(.menu){visibility:hidden!important}')
        def change(k,x):
            pg.keyboard.press('Escape')
            pg.locator(f'[data-pref={k}]').fill(str(x))
            pg.click('[data-a=resume]')
            pg.wait_for_function('!__input.waiting&&!__G.paused')
            frame(pg,3)
        def grab(k):
            frame(pg,3)
            data=pg.screenshot(type='png')
            if os.getenv('REVIEW_OPTICS'):(SHOTS/('optics-'+k+'.png')).write_bytes(data)
            return Image.open(BytesIO(data)).convert('RGB')
        a=grab('contact')
        # Check the colour attachment in the actual mine, independent of
        # bloom, grading, hands and the exposure of the final frame.
        radiance=ev("""()=>{
          const r=__G.renderer,gl=r.getContext(),prev=r.getRenderTarget(),q=pp.gtao.filtered;
          if(!air.bounce.value||q.textures[1]!==air.reflected.value)return null;
          const {width:w,height:h}=q,px=new Uint8Array(w*h*4);
          r.setRenderTarget(q);
          try{
            gl.readBuffer(gl.COLOR_ATTACHMENT1);
            gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,px);
          }finally{gl.readBuffer(gl.COLOR_ATTACHMENT0);r.setRenderTarget(prev)}
          let warm=0,cold=0,black=0,peak=0;
          for(let i=0;i<px.length;i+=4){
            if(px[i]>px[i+2]+6)warm++;
            if(px[i+2]>px[i]+6)cold++;
            const k=Math.max(px[i],px[i+1],px[i+2]);
            if(k<3)black++;peak=Math.max(peak,k);
          }
          return {warm,cold,black,peak,error:gl.getError()};
        }""")
        assert radiance and not radiance['error'] and 20<radiance['peak']<230,radiance
        assert min(radiance[k] for k in ('warm','cold','black'))>80,radiance
        print('PASS indirect light attachment, mixed warm/cool and empty regions',radiance,flush=True)
        change('occlusion',0)
        assert ev('!air.shade.value && !air.bounce.value && !air.reflected.value && !eyeOpt.gear.value.w')
        b=grab('plain')
        d=ImageChops.difference(a,b)
        ground=metric(d,(.04,.56,.43,.96))
        hand=metric(d,(.52,.81,.75,.96))
        assert min(ground,hand)>.11,(ground,hand)
        print('PASS real depth responses, floor / weapon mean absolute change',round(ground,3),round(hand,3),flush=True)
        change('occlusion',100)
        ev("__input.pressed.add('KeyI');__sim(.94,.02)")
        a=grab('inspect')
        assert ev('eyeOpt.handLens.value.w===2&&eyeOpt.handLens.value.z>2')
        # Compare the final pass twice during a single simulation tick.
        # No external frame can intervene and alter a moving backdrop.
        ev("""window.nearDiff=()=>{
            const r=__G.renderer,gl=r.getContext(),pass=pp.output;
            const lens=pass.uniforms.handLens.value;
            const w=pp.scene.width,h=pp.scene.height;
            const before=new Uint8Array(w*h*4),after=new Uint8Array(w*h*4);
            const prev=r.getRenderTarget(),screen=pass.renderToScreen,rad=lens.z;
            const draw=dst=>{
                pass.render(r,pp.composer.renderTarget2,pp.composer.renderTarget1);
                gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,dst);
            };
            try{
                pass.renderToScreen=true;
                draw(before);lens.z=0;draw(after);
            }finally{lens.z=rad;pass.renderToScreen=screen;r.setRenderTarget(prev)}
            let changed=0,centre=0,top=0;
            for(let y=0;y<h;y++)for(let x=0;x<w;x++){
                const p=4*(x+w*y);
                if(Math.abs(before[p+1]-after[p+1])<=2)continue;
                changed++;
                if((x-.5*w)**2+(y-.5*h)**2<(.1*h)**2)centre++;
                if(y>.962*h)top++;
            }
            return {changed,centre,top,error:gl.getError()};
        };void 0""")
        v=ev("nearDiff()")
        assert v["changed"]>360 and not v["top"] and not v["error"],v
        print("PASS receiver focus and independent near-plane samples",v,flush=True)
        assert ev('air.aperture.value.z>2 && air.aperture.value.w===0')
        change('focus',0)
        b=grab('unfocused')
        assert ev('eyeOpt.handLens.value.z===0')
        d=ImageChops.difference(a,b)
        background=metric(d,(.13,.065,.62,.265))
        receiver=metric(d,(.543,.505,.657,.573))
        assert background>1 and receiver<background*.34,(background,receiver)
        print('PASS inspection background / receiver mean absolute change',round(background,3),round(receiver,3),flush=True)
        ev('__sim(3.81,.03)')
        change('focus',100)
        ev('__input.rmb=true;__sim(.71,.02)')
        a=grab('aim')
        assert ev('air.aperture.value.w===1 && __WP.adsT>.95')
        assert ev("eyeOpt.handLens.value.w===1")
        v=ev("nearDiff()")
        assert v['changed']>100 and not v['centre'] and not v['top'] and not v['error'],v
        print('PASS eye relief and protected target region',v,flush=True)
        ev('__input.rmb=false')
        change('focus',0)
        ev('__input.rmb=true')
        b=grab('aim-flat')
        d=ImageChops.difference(a,b)
        centre=metric(d,(.46,.46,.54,.54))
        edge=metric(d,(.03,.13,.15,.83))
        assert centre<.58 and edge>.4,(centre,edge)
        print('PASS sight centre / periphery mean absolute change',round(centre,3),round(edge,3),flush=True)
        ev('__input.rmb=false')
        change('focus',85)
        ev("__sim(.64);__WP.ammo=10;__input.pressed.add('KeyR');__sim(.66,.017)")
        frame(pg,3)
        assert ev('eyeOpt.handLens.value.w===3&&eyeOpt.handLens.value.z>.8')
        v=ev("nearDiff()")
        assert v['changed']>80 and not v['top'] and not v['error'],v
        print("PASS focus follows the reload",v,flush=True)
        pg.set_viewport_size({'width':937,'height':531})
        for name in ['medium','low','high']:
            ev(f"__profile.setQuality('{name}')")
            frame(pg,4)
            assert ev("""(()=>{const high=__G.quality==='high',low=__G.quality==='low';
                const s=pp.scene;
                return !!eyeOpt.handLens.value.z===!low && air.shade.value===!low && !!eyeOpt.gear.value.w===high &&
                  air.bounce.value===high && !!air.reflected.value===high &&
                  pp.gtao.filtered.textures.length===(high?2:1) &&
                  (low || pp.gtao.filtered.width===Math.ceil(s.width/(high?2:3))) &&
                  eyeOpt.gearDepth.value.image.width===s.width &&
                  eyeOpt.gearDepth.value.image.height===s.height &&
                  __G.renderer.getContext().getError()===0})()"""),name
        print('PASS odd viewport, preset switches and depth buffer sizes',flush=True)
        ev('__begin(90);__sim(1.42,.03)')
        frame(pg,3)
        assert ev('!!__G.survival&&air.shade.value&&air.aperture.value.z===0&&eyeOpt.handLens.value.z===0')
        print('PASS no stale focus after switching to survival',flush=True)

if __name__=='__main__':check()
