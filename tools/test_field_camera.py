"""Test the real depth picker and HDR photo path. Run after node build.mjs."""
from io import BytesIO
from tempfile import TemporaryDirectory
from pathlib import Path

from PIL import Image, ImageChops, ImageStat
from qa_browser import game, frame


def gradient(image, rect):
    w, h = image.size
    box = tuple(round(a*b) for a, b in zip(rect, (w, h, w, h)))
    crop = image.crop(box).convert("L")
    # Compare adjacent pixels without the wraparound edges.
    v = ImageChops.difference(crop, ImageChops.offset(crop, 1, 0))
    u = ImageChops.difference(crop, ImageChops.offset(crop, 0, 1))
    return sum(ImageStat.Stat(a.crop((1, 1, a.width, a.height))).mean[0] for a in (v, u))


def test():
    with game(1024, 576, "q=high&adaptive=0&profile=1") as (pg, ev):
        def ready():
            pg.wait_for_function("""window.__errors.length||
              document.querySelector('.field-print')?.dataset.ready==='1'""")
            assert not ev("window.__errors"), ev("window.__errors")
            assert ev("__G.renderer.getContext().getError()===0")

        def export():
            with pg.expect_download() as result:
                pg.keyboard.press("s")
            assert result.value.suggested_filename.endswith(".png")
            with TemporaryDirectory() as path:
                dst = Path(path) / "plate.png"
                result.value.save_as(dst)
                with Image.open(BytesIO(dst.read_bytes())) as image:
                    assert image.format == "PNG"
                    return image.convert("RGB")

        ev("""window.snapshot=()=>JSON.stringify([
          __G.t,__G.s,__G.frame,__G.renderer.toneMappingExposure,
          __P.pos.toArray(),__P.yaw,__P.pitch,__P.health,__WP.cur,__WP.ammo,
          ...[__G.camera,__WP.cam].map(c=>[c.quaternion.toArray(),c.position.toArray(),
               c.projectionMatrix.toArray(),c.fov])]);
          __begin(10)""")
        frame(pg, 3)
        ev("""__sim(6.15);__P.pos.set(-.5,0,-2.5);__P.camY=0;__P.vel.setScalar(0);
            __P.yaw=0;__P.pitch=-.035;__sim(.32,.016);
            __input.pressed.add('KeyI');__sim(.88,.02)""")
        frame(pg, 4)
        assert ev("__WP.checkMix>.9&&!!__profile.PP.vm.get()")
        # A frozen RAF still advances the engine frame ID. Capture the
        # *last* live state at keydown, ahead of the game's bubble handler.
        # Multiple Playwright round trips before pressing P race the RAF.
        ev("""addEventListener("keydown",e=>{
            if(e.code==="KeyP"&&!__G.paused&&!__G.photo){
                window.beforePrint=snapshot();
                window.textureCount=__G.renderer.info.memory.textures;
            }
        },{once:true,capture:true})""")
        pg.keyboard.press("p")
        saved, textures = ev("[beforePrint,textureCount]")
        ready()
        near = ev("__G.photo.settings.distance")
        assert .35 < near < .82, near
        a = export()
        assert a.size == (1024, 576)
        pg.mouse.click(604, 403)
        ready()
        far = ev("__G.photo.settings.distance")
        assert far > 2.2, far
        b = export()
        arms, mine = (.36, .44, .68, .68), (.68, .115, .935, .39)
        ga, gb = gradient(a, arms), gradient(b, arms)
        fa, fb = gradient(a, mine), gradient(b, mine)
        print("Focus (m)", near, far, "arm detail", ga, gb, "wall detail", fa, fb)
        assert ga > 1.18*gb and fb > 1.18*fa
        assert ev("__G.paused&&__G.photo.samples===73&&snapshot()") == saved
        pg.locator('[data-do=hands]').click()
        pg.locator('[data-do=grid]').click()
        pg.locator('.field-print select').select_option("2")
        pg.locator('.field-print [name=ev]').fill("0.8")
        pg.locator('.field-print [name=roll]').fill("7")
        pg.locator('.field-print [name=iris]').fill("0")
        pg.mouse.move(313, 232)
        pg.mouse.wheel(0, -127)
        pg.mouse.down()
        pg.mouse.move(404, 258, steps=4)
        pg.mouse.up()
        ready()
        assert ev("""()=>{const f=__G.photo.settings;return !f.hands&&f.mm>17&&f.iris===0&&
          f.stock===2&&f.ev===.8&&f.roll===7&&f.yaw>.08&&f.pitch>.02}""")
        assert ev("snapshot()") == saved
        pg.keyboard.press("h")
        assert not pg.locator(".field-print aside").is_visible()
        pg.mouse.click(30, 30)
        assert pg.locator(".field-print aside").is_visible()
        pg.keyboard.press("Escape")
        frame(pg)
        assert ev("__G.paused&&!__G.photo&&__G.renderer.info.memory.textures") == textures
        assert ev("snapshot()") == saved
        pg.locator("[data-a=resume]").click()
        assert ev("!__G.paused&&__input.keyLook&&!__input.lmb&&!__input.rmb")
        ev("__sim(.11)")
        assert ev("snapshot()") != saved
        print("PASS foreground and background, PNG, pan, lens, frozen state, exact restore")

        pg.set_viewport_size({"width": 640, "height": 360})
        ev("__profile.setQuality('low');__begin(90)")
        frame(pg, 4)
        ev("__sim(1.3)")
        pg.keyboard.press("Escape")
        pg.locator('[data-a=photo]').click()
        ready()
        assert ev("""()=>{const box=document.querySelector('[data-do=save]').getBoundingClientRect();
          return box.y>0&&box.bottom<=innerHeight&&__G.survival&&__G.photo.samples===25}""")
        pg.set_viewport_size({"width": 684, "height": 386})
        ready()
        image = export()
        assert list(image.size) == ev("[__G.renderer.domElement.width,__G.renderer.domElement.height]")
        pg.keyboard.press("p")
        frame(pg)
        assert ev("__G.paused&&!__G.photo")
        pg.locator("[data-a=resume]").click()
        ev("__sim(.2)")
        assert ev("!__G.paused&&!!__G.survival&&!__G.survival.shopping")
        print("PASS small display, resize, low preset, challenge and return")


if __name__ == "__main__":
    test()
