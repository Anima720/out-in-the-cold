"""Exercise the shipped negatives, challenge selector and first-person field actions."""
from qa_browser import game, frame
from runtime import SHOTS

def main():
    with game(1366,768,'q=medium') as (pg,ev):
        def snap(label):
            pg.wait_for_timeout(300)
            pg.screenshot(path=str(SHOTS/('front-'+label+'.jpg')),quality=91)
        pg.set_default_timeout(90000)
        pg.wait_for_function("document.querySelector('.title-frame img').naturalWidth>800")
        snap('title')
        assert ev("!!__PORTRAITS.length===!!document.querySelector('[data-p=album]')")
        assert ev("![...document.querySelectorAll('[data-photo] img')].some(i=>i.dataset.key)")
        pg.click('[data-p=chap]')
        pg.wait_for_function("[...document.querySelectorAll('.chap img')].every(i=>i.naturalWidth>800)")
        assert ev("new Set([...document.querySelectorAll('.chap img')].map(i=>i.dataset.key)).size===6")
        pg.focus('[data-k="0"]')
        assert ev("document.querySelector('.title-frame img').dataset.key==='iron'")
        snap('chapters')
        pg.keyboard.press('Escape')
        pg.click('[data-p=watch]')
        pg.click('[data-mode=hardcore]')
        assert ev("__G.diffKey==='hardcore'")
        snap('brief')
        pg.click('[data-mode=veteran]')
        pg.click('[data-a=survival]')
        pg.wait_for_function('!!__G.wingFilm&&!__input.waiting&&!__G.paused')
        ev("__input.pressed.add('Space');__sim(.05)")
        pg.wait_for_function('__G.survival?.phase==="prepare"&&!__G.paused')
        ev('window.s=__G.survival;__sim(.53,.03)')
        frame(pg)
        assert ev("s.difficulty==='veteran'")
        snap('ready')
        print("PASS title, six photos, chapter previews and challenge settings",flush=True)
        ev("""__P.pos.set(.3,.15,-3.7);__P.yaw=__P.pitch=0;__P.god=true;__input.rmb=true;
            __input.down.add('ShiftLeft');__sim(.5,.025)""")
        frame(pg)
        snap('rest')
        assert ev("__P.canBrace&&__P.braced&&__WP.adsT>.9")
        ev("""__input.down.clear();__input.rmb=false;s.timer=0;__sim(.12,.03);
              s.timer=90;__P.health=50;__sim(.12,.03)""")
        frame(pg)
        assert ev('!__P.braced&&!!document.querySelector(".front-compact")')
        pg.keyboard.press('b')
        pg.wait_for_selector('.watch-shop')
        pg.keyboard.press('2')
        assert ev("s.treat?.id===2&&s.money===70")
        pg.keyboard.press('b')
        pg.wait_for_function('!__G.paused')
        ev('__sim(.86,.02)')
        frame(pg)
        snap('aid')
        assert ev("s.hands?.id===2&&s.hands.u>0&&s.hands.u<1")
        ev('__sim(.9,.025)')
        assert ev('!s.hands&&!s.treat&&__P.health===100&&s.treatUntil>s.time')
        ev("""s.wave=20;__sim(.14,.02)""")
        assert ev('s.front.jammed&&s.facility.units.jammer.active')
        frame(pg)
        snap('silence')
        ev('__begin(10);__sim(.12,.03)')
        frame(pg)
        assert ev('!__G.survival&&!document.querySelector(".front-compact")')
        print("PASS window rest, compact HUD, first-person treatment, jamming and return to campaign",flush=True)
        # Colour swatches only, inside this disposable browser profile. No test prints are shipped.
        ev("""window.__PORTRAITS=['#743728','#524132','#284378'].map((color,index)=>{
              const c=document.createElement('canvas');c.width=720;c.height=480;
              const g=c.getContext('2d');g.fillStyle=color;g.fillRect(0,0,c.width,c.height);
              return {title:'TEST '+index,caption:'test',data:c.toDataURL()};
            });__G.showTitle()""")
        pg.click('[data-p=album]')
        pg.click('[data-photo="2"]')
        pg.keyboard.press('ArrowRight')
        pg.wait_for_function("document.querySelector('.negative img').naturalWidth===720")
        assert pg.locator('.negative figcaption').is_visible()
        assert pg.inner_text('.negative figcaption')=='TEST 0'
        assert ev("document.querySelector('.negative img').src===__PORTRAITS[0].data")
        assert ev("!document.querySelector('.negative img').src.includes(__FRONT.ridge)")
        print("PASS separate personnel album and keyboard navigation")

if __name__=='__main__':
    main()
