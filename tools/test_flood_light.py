"""Verify actual HDR frames with an actor under a live, then broken, relay light."""
from io import BytesIO

from PIL import Image, ImageChops, ImageStat

from qa_browser import frame, game
from runtime import SHOTS


def check():
    width, height = 1088, 612
    with game(width, height, 'q=high&adaptive=0&god=1&profile=1') as (page, ev):
        page.add_style_tag(content='#ui{visibility:hidden!important}')
        ev("""__begin(90);__sim(4.07);
            window.caster=new __Human('us',{name:'雪隼1号',head:'head_helmet'});
            window.grid=__G.relayLighting;
            window.penumbra=__G.scene.getObjectByName('Watch / cast silhouettes');
            caster.pos.set(-2.35,0,-26.21);caster.yaw=2.9;
            caster.aim.set(-.3,-.08,1).normalize();caster.aimTarget=.58;caster.firstPose=true;
            __P.pos.set(-1.45,0,-21.73);__P.camY=0;__P.vel.setScalar(0);
            __P.yaw=.03;__P.pitch=-.262;__sim(.55,.017);""")

        def photograph(name):
            frame(page, 3)
            assert ev("__G.renderer.getContext().getError()") == 0
            path = SHOTS / ('flood-' + name + '.png')
            return Image.open(BytesIO(page.screenshot(path=str(path)))).convert('RGB')

        lit = photograph('live')
        assert ev("penumbra.visible&&penumbra.geometry.drawRange.count>0&&grid.power.value")
        programs = ev("__G.renderer.info.programs.length")
        # Keep simulating the same pose. Use layers here since visibility
        # is re-evaluated even when the game clock is frozen for capture.
        ev("penumbra.layers.disableAll()")
        bare = photograph('base')
        darkening = ImageChops.subtract(bare, lit).convert('L')
        top = darkening.crop((0, 0, width, int(height * .4)))
        pixels = sum(darkening.histogram()[10:])
        assert 1900 < pixels < 28000 and sum(top.histogram()[10:]) < 50, pixels
        print('PASS shadow confined to the receiving surface', pixels)
        ev("penumbra.layers.enable(0);grid.hit(0);__sim(.73)")
        broken = photograph('out')
        assert ev("!penumbra.visible&&!grid.pools.value[0].w&&grid.pools.value[1].w")
        # Sample the upper body, above the pool on the snow.
        def brightness(photo):
            rect = tuple(int(a*b) for a, b in zip((.416,.307,.449,.43), (width,height)*2))
            return ImageStat.Stat(photo.crop(rect).convert('L')).mean[0]
        gain = brightness(lit) - brightness(broken)
        assert gain > 5, gain
        print('PASS glass failure removes the local light from clothing and the snow', round(gain,2))
        ev("grid.restore();__sim(.07)")
        photograph('return')
        assert ev("penumbra.visible&&grid.pools.value[0].w")
        assert programs == ev("__G.renderer.info.programs.length"), 'late shader program on a lamp hit'
        ev("__begin(1);__sim(.25)")
        photograph('train')
        assert ev("!__G.relayLighting"), 'leaked station circuit'


if __name__ == '__main__':
    check()
