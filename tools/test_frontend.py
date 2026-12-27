"""Walk the real menu, pause and checkpoint code in a clean browser profile. No cloud reads/writes."""
import os
from playwright.sync_api import sync_playwright
from runtime import ARGS, CHROME, DIST, SHOTS

def main():
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=CHROME, args=ARGS if not os.getenv("NATIVE_GPU") else [
            '--enable-gpu','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required','--mute-audio'])
        pg = browser.new_page(viewport={'width':1280,'height':720})
        errors = []
        pg.on('pageerror', lambda e: errors.append(str(e)))
        pg.on('console', lambda m: errors.append(m.text[:350]) if m.type == "error" else None)
        # Simulate a browser denying pointer lock. Esc must still pause and resume.
        pg.add_init_script("""window.__freeze=true;
          const request=HTMLCanvasElement.prototype.requestPointerLock;
          if(!sessionStorage.getItem('deniedOnce'))HTMLCanvasElement.prototype.requestPointerLock=function(){
            sessionStorage.setItem('deniedOnce','1');
            HTMLCanvasElement.prototype.requestPointerLock=request;
            return Promise.reject(new DOMException('Denied','NotAllowedError'));
          };
          window.addEventListener('error',e=>window.__startupErr=e.message);""")
        pg.set_default_timeout(180000)
        ev=pg.evaluate
        def ready():
            pg.wait_for_function('window.__ready||window.__fatal||window.__startupErr')
            assert ev("!!window.__ready && !window.__fatal") and not errors, errors
        def frame():
            ev("window.__prevFrame=window.__frames||0")
            pg.wait_for_function('window.__frames>__prevFrame+1||!!window.__errors.length')
            assert not ev("window.__errors") and not errors, (ev("window.__errors"),errors)
        def snap(tag):
            pg.screenshot(path=str(SHOTS/('frontend_'+tag+'.png')))
        pg.goto(DIST+'?q=low')
        ready()
        pg.wait_for_selector('#boot',state='hidden')
        assert pg.locator('[data-a=cont]').count()==0
        assert ev("localStorage.getItem('tiema_ck')") is None
        snap('start')
        pg.click('[data-p=set]')
        pg.locator('[data-pref=music]').fill('0')
        pg.locator('[data-pref=fov]').fill('81')
        pg.click('[data-d=recruit]')
        pg.click('summary')
        assert '战地摄影' in pg.locator('[data-panel=set] .keys').inner_text()
        for name in ('occlusion','focus'):
            assert pg.locator(f'[data-pref={name}]').is_disabled()
        snap('settings')
        pg.keyboard.press('Escape')
        assert not ev("!!document.querySelector('.m-side.on')")
        pg.click('[data-p=new]')
        assert pg.locator('[data-go=recruit]').get_attribute('aria-pressed')=='true'
        pg.click('[data-go=recruit]')
        pg.wait_for_function('__G.paused&&__input.lockFailed')
        assert pg.locator('[data-a=keylook]').is_visible()
        pg.click('[data-a=resume]')
        pg.wait_for_function("document.pointerLockElement===document.querySelector('#view') && !__G.paused")
        assert ev('!!__G.opening')
        pg.keyboard.press('Space')
        frame()
        assert ev('!__G.opening')
        ev('__sim(.5)')
        frame()
        assert ev("__G.state==='play' && !__P.god && __A.scoreLevel.gain.value===0 && __A.fxLevel.gain.value===1")
        assert ev("__G.camera.fov>80 && __D.ck===10 && __G.diffKey==='recruit' && __P.wake?.follow && Math.abs(__P.yaw+.34)<.001 && __P.lookDX===0")
        pg.keyboard.down('w')
        pg.keyboard.press('Escape')
        assert ev("__G.paused && !__input.down.size")
        pg.keyboard.up('w')
        pg.click('[data-a=restart]')
        ev('__sim(.1)')
        frame()
        assert ev("__G.camera.children.filter(o=>o.isSpotLight).length===1")
        pg.keyboard.press('Escape')
        pg.click('[data-a=home]')
        assert ev("__G.state==='title' && __A.loops.size===0")
        assert '矿井' in pg.inner_text('[data-a=cont]')
        pg.click('[data-p=chap]')
        pg.click('[data-k="0"]')
        ev('__sim(1.7);__P.grounded=true;__P.onTrain=true;__sim(.01)')
        assert ev("__D.ck===1 && localStorage.getItem('tiema_ck')==='1'")
        ev('__G.showTitle()')
        frame()
        print('PASS menu actions, preferences, pause, restart, lamp, board checkpoint', flush=True)
        for w,h in [(640,360),(960,540),(1280,720),(1920,1080)]:
            pg.set_viewport_size({'width':w,'height':h})
            pg.click('[data-p=chap]')
            pg.wait_for_timeout(300)
            bounds=ev("""[...document.querySelectorAll('.nav, .m-title .m-note,.m-side.on')].map(el=>{
              const r=el.getBoundingClientRect();return [r.left,r.right,r.top,r.bottom]})""")
            assert all(x>=-1 and z<=w+1 and y>=-1 and t<=h+1 for x,z,y,t in bounds),bounds
            snap('chapters_'+str(w))
            pg.keyboard.press('Escape')
        pg.set_viewport_size({'width':840,'height':472})
        pg.reload()
        ready()
        assert '车头' in pg.inner_text('[data-a=cont]')
        pg.click('[data-a=cont]')
        ev('__sim(.3)')
        frame()
        assert ev("__D.ck===1 && __G.lvl===2 && __G.diffKey==='recruit' && __A.scoreLevel.gain.value===0")
        ev('__begin(4);__sim(.2)')
        frame()
        assert ev("!document.querySelector('.obj.on') && !__G.hud.mk")
        # The motor starts only after the gate, bolt and three bells. A
        # restart in mid-ascent must silence it until the new lift departs.
        ambience="[...__A.loops].map(h=>h.name).sort()"
        ev('__begin(20);__sim(5.1)')
        frame()
        assert ev(ambience)==['hoist','track','wind'],ev(ambience)
        ev('__begin(20);__sim(.1)')
        frame()
        assert ev(ambience)==['track','wind'],ev(ambience)
        ev('__sim(4.7)')
        frame()
        assert ev(ambience)==['hoist','track','wind'],ev(ambience)
        ev('__begin(10);__sim(.1)')
        frame()
        assert ev(ambience)==['track','wind'],ev(ambience)
        print('PASS responsive menu, reload/continue, HUD cleanup and ambience lifecycle', flush=True)
        browser.close()

if __name__=='__main__':
    main()
