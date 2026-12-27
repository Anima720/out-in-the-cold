"""Playable chapter one. Test a real launch, all cuts and exits, and the save path."""
import sys
from qa_browser import frame, game
from runtime import SHOTS

def check(url=None):
    # Keep the software-rendered CI path light. Native runs use the full shadow pass.
    import os
    native=bool(os.getenv('NATIVE_GPU'))
    size=(1440,810) if native else (960,540)
    quality='high' if native else 'low'
    with game(*size,f'q={quality}&profile=1&adaptive=0',url=url) as (pg,ev):
        pg.on('console',lambda m: print('console',m.text[:550],flush=True) if m.type=='error' else None)
        def shot(name):
            frame(pg)
            pg.screenshot(path=str(SHOTS/('opening-'+name+'.jpg')),quality=94)
        def seek(t):
            ev(f"""()=>{{
              const dt={t}-__G.opening.time;
              if(dt>0)__sim(dt-.00001,dt/Math.ceil(dt/.04));
            }}""")
        def home():
            pg.keyboard.press('Escape')
            pg.click('[data-a=home]')
            assert ev("__G.state==='title'&&!__G.opening&&!document.querySelector('#opening')")

        pg.click('[data-p=new]')
        pg.click('[data-go=recruit]')
        frame(pg)
        assert ev("__G.opening?.time===0 && __D.ck===10 && !__G.paused")
        print('preflight',ev("[__G.opening.duration,__G.opening.layers.length,__D.t,__D.rt,__D.cur]"),flush=True)
        assert ev("""__G.hud.minimap.size>0 && __G.hud.minimap.foot &&
          getComputedStyle(__G.hud.ammo).visibility==='hidden' && !document.querySelector('#opening').hidden""")
        seek(3.7)
        shot('news')
        assert ev("""window.__BULLETIN.length>500000 && document.querySelector('#opening article b')
          .textContent.includes('和谈') && __A.ctx.state==='running'""")
        pg.keyboard.press('Escape')
        assert ev("__G.paused && __A.ctx.state!=='closed'")
        ev('window.__stopT=__G.opening.time;__sim(2,.04)')
        assert ev('__G.opening.time===__stopT && __D.rt===0')
        pg.set_viewport_size({'width':640,'height':360})
        pg.click('[data-a=resume]')
        pg.wait_for_function('!__input.waiting&&!__G.paused')
        for t,tag in [(15,'berlin'),(27,'mine'),(39,'field')]:
            seek(t)
            shot(tag)
            assert ev("""(()=>{const r=document.querySelector('#opening article').getBoundingClientRect();
                return r.left>0&&r.top>0&&r.right<innerWidth&&r.bottom<innerHeight-24})()""")
        pg.set_viewport_size({'width':size[0],'height':size[1]})
        offset=ev('__G.opening.duration-15.6')
        for at,name in [(1.8,'wide'),(3.22,'fly'),(4.25,'near'),(4.84,'pass'),(5.47,'burst'),(5.96,'yard'),(6.52,'smoke'),
                        (6.75,'wheel'),(8.53,'gear'),(9.46,'drop'),(10.23,'shaft'),
                        (10.94,'rail'),(11.70,'spark'),(12.57,'impact'),(13.16,'fall')]:
            seek(offset+at)
            shot(name)
            assert ev("!__D.cur && !__D.rt && __G.opening && __D.ck===10 && !__G.stats.shots")
        print('PASS timed cards, pause, resize, film cuts, no early dialogue or combat',flush=True)
        seek(offset+14.23)
        pg.mouse.down()
        frame(pg)
        assert ev("__G.opening.black&&__D.rt===0&&!__D.cur&&!__G.stats.shots&&!__G.opening.layers.length")
        pg.mouse.up()
        ev('window.__said=[];__G.onLine=id=>__said.push(id);__sim(3.39,.025)')
        shot('awake')
        assert ev("""!__G.opening&&!document.querySelector('#opening')&&__D.ck===10
          &&__D.cur.id==='P1_TRUCK_00'&&__said.length===1&&__G.state==='play'
          &&!__G.stats.shots&&__G.hud.root.classList.contains('hud-on')""")
        assert ev("""__P.prone && __P.eyeY<.45 && __P.wake.low>.95 &&
          getComputedStyle(__G.hud.ammo).visibility==='visible'""")
        ev('__sim(1.92,.02)')
        assert ev('!__P.prone && __P.crouched && __P.eyeY>.89 && __P.eyeY<1.16')
        ev('__sim(2.3,.02)')
        assert ev("""!__P.wake && !__P.getUp && !__P.crouched && __P.eyeY>1.6 &&
            Math.abs(__P.yaw)<.001 && Math.abs(__P.pitch)<.03 && Math.abs(__P.roll)<.01""")
        home()
        pg.click('[data-a=cont]')
        frame(pg)
        assert ev('__D.ck===10&&!__G.opening')
        ev("""__sim(1.94,.02);__input.mdx=51;__input.mdy=138;__sim(.01,.02);
            __input.mdx=__input.mdy=0;window.__manual=[__P.pitch,__P.yaw];__sim(1.55,.02)""")
        assert ev('__P.wake&&!__P.wake.follow && __P.pitch===__manual[0] && __P.yaw===__manual[1]')
        ev("""__input.pressed.add('KeyC');__sim(.01,.02);__input.pressed.clear()""")
        assert ev('!__P.wake && !__P.getUp && !__P.prone && !__P.crouched')
        ev("""__input.pressed.add('KeyC');__sim(.01,.02);__input.pressed.clear();__sim(3,.02)""")
        assert ev('__P.crouched && __P.eyeY<1.1 && __P.pitch===__manual[0] && __P.yaw===__manual[1]')
        print('PASS HUD prepaint, guided recovery, manual look and crouch ownership',flush=True)
        home()
        pg.click('[data-p=chap]')
        pg.click('[data-k="10"]')
        frame(pg)
        assert ev('!!__G.opening')
        pg.keyboard.press('Enter')
        frame(pg)
        assert abs(ev('__G.opening.time')-offset)<.001
        seek(offset+8.3)
        pg.keyboard.down('w')
        pg.keyboard.press('Space')
        frame(pg)
        pg.keyboard.up('w')
        assert ev("""!__G.opening&&__D.ck===10&&!__input.down.size&&!__input.pressed.size
            &&!__G.stats.shots&&__D.cv.waking&&__D.rt===0""")
        ev('__sim(2,.02)')
        assert ev("__D.cur?.id==='P1_TRUCK_00'")
        home()
        ev("""__begin(10,'opening'); __input.pressed.add('Space')""")
        frame(pg)
        assert ev("!__G.opening&&__D.ck===10&&__D.rt===0")
        ev("__begin(10,'opening')")
        frame(pg)
        ev('__sim(10,.05);__G.showTitle()')
        assert ev("!__G.opening&&!document.querySelector('#opening')&&__G.state==='title'&&__A.loops.size===0")
        print('PASS handoff, continue, chapter replay, skip during film and loading, return home',flush=True)

if __name__=='__main__':
    check(sys.argv[1] if len(sys.argv)>1 else None)
