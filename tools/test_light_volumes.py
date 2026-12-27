"""Check light-space extinction, receiving a projected shadow in the
separate arms camera, depth validity on the fallback path and cutovers."""
from io import BytesIO
from PIL import Image,ImageChops,ImageStat
from qa_browser import frame,game
from runtime import SHOTS

def delta(first,second,roi):
    diff=ImageChops.difference(first,second).convert('L')
    box=tuple(int(a*b) for a,b in zip(roi,first.size*2))
    return ImageStat.Stat(diff.crop(box)).mean[0]

def check():
    with game(1067,599,'q=high&adaptive=0&god=1&profile=1') as (pg,ev):
        pg.add_style_tag(content='#ui{visibility:hidden!important}')
        ev("""window.pp=__profile.PP;window.vol=pp.scene.volume;
          window.pose=(x,y,z,a,p)=>{__P.pos.set(x,y,z);__P.camY=y;__P.vel.setScalar(0);
            __P.yaw=a;__P.pitch=p;__sim(.42,.016)};
          __begin(10);__sim(6.44,.03)""")
        def grab(name):
            frame(pg,3)
            assert ev("__G.renderer.getContext().getError()") == 0,name
            return Image.open(BytesIO(pg.screenshot(path=str(SHOTS/('volume-'+name+'.png'))))).convert('RGB')
        grab('mine')
        assert ev("vol.air.scattering.value.w===0")
        ev('__begin(1);pose(.1,1.45,17.81,-.81,.119)')
        sun=grab('forest')
        assert ev("""vol.air.scattering.value.w>.53&&vol.march.uniforms.umbra.value===__profile.W.sun.shadow.map.depthTexture
            &&vol.rt.width===Math.ceil(pp.scene.width/4)&&vol.rt.height===Math.ceil(pp.scene.height/4)""")
        ev('vol.gain=0')
        ordinary=grab('flat')
        setting=(.27,.04,.618,.46)
        contrast=delta(sun,ordinary,setting)
        assert 2<contrast<38,contrast
        print('PASS depth-limited sun scattering',round(contrast,3),flush=True)
        ev('vol.gain=1;__begin(20);__sim(22,.02);pose(2,.04,.39,1.36,.073);__sim(.39)')
        dark=grab('house')
        ev('pp.vm.receive=0')
        key=grab('key')
        weapon=delta(dark,key,(.46,.612,.838,.985))
        wall=delta(dark,key,(.051,.08,.368,.537))
        assert 1.4<weapon<24 and wall<.15,(weapon,wall)
        print('PASS shadow on weapon / unchanged background',round(weapon,3),round(wall,3),flush=True)
        ev('vol.gain=0')
        off=grab('inside')
        # The closed part of the wall can attenuate light in the air.
        # It must not acquire positive in-scattering from behind the roof.
        roi=(.239,.086,.466,.361)
        extinction=delta(key,off,roi)
        box=tuple(int(a*b) for a,b in zip(roi,key.size*2))
        lift=ImageStat.Stat(ImageChops.subtract(key,off).crop(box)).mean[0]
        assert lift<.33 and extinction<contrast*.36,(lift,extinction)
        print('PASS shadowed wall gain / extinction',round(lift,3),round(extinction,3),flush=True)
        ev("vol.gain=1;pp.vm.receive=.94")
        ev("""pose(0,.03,-7,0,0);__input.pressed.add('KeyI');__sim(.86,.016)""")
        engraved=grab('forearm')
        ev('pp.vm.rigShadow=false')
        clean=grab('no-forearm')
        recess=delta(engraved,clean,(.264,.298,.991,.979))
        sky=delta(engraved,clean,(.021,.021,.867,.196))
        assert .29<recess<17 and sky<.18,(recess,sky)
        ev("""pp.vm.rigShadow=true;__sim(3);__WP.ammo=8;
           __input.pressed.add('KeyR');__sim(.772,.016)""")
        grabbed=grab('moving-hand')
        ev('pp.vm.rigShadow=false')
        free=grab('free')
        reload=delta(grabbed,free,(.327,.4,.952,.984))
        assert .22<reload<18,reload
        print('PASS forearm depth and morphing hand',round(recess,3),round(reload,3),flush=True)
        ev("pp.vm.rigShadow=true;__sim(2.3,.03);pose(2,.04,.39,1.36,.073)")
        for quality in ['medium','low','high','medium','high','low','medium','high']:
            ev(f"__profile.setQuality('{quality}')")
            frame(pg,4)
            grab('door-'+quality)
            assert ev("""__G.quality==='low' ? (!vol.enabled&&vol.air.scattering.value.w===0)
               : (vol.enabled&&vol.air.scattering.value.w>0&&vol.rt.width===Math.ceil(pp.scene.width/vol.factor))""")
        ev('__begin(90);__sim(4,.03)')
        grab('night')
        assert ev('vol.air.scattering.value.w>0&&vol.air.scattering.value.w<.6')
        ev('__begin(10);__sim(5,.03)')
        grab('back')
        assert ev('vol.air.scattering.value.w===0&&vol.air.dust.value>0')
        print('PASS no invalid samplers, tier or chapter leakage',flush=True)

if __name__=='__main__':
    check()
