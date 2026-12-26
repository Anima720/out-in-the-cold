"""Exercise actual Chrome Pointer Lock on the file build, including denial and recovery."""
import os
from playwright.sync_api import sync_playwright
from runtime import CHROME, DIST, SHOTS, ARGS

SETUP = """
window.__freeze=true;window.__requests=0;window.__rejectNext=false;
window.__events=[];
const proto=HTMLCanvasElement.prototype,nativeRequest=proto.requestPointerLock;
proto.requestPointerLock=function(...params){
  __requests++;
  if(__rejectNext){
    __rejectNext=false;
    setTimeout(()=>document.dispatchEvent(new Event('pointerlockerror')),5);
    return Promise.reject(new DOMException('Permission blocked','NotAllowedError'));
  }
  return nativeRequest.apply(this,params);
};
for(const e of ['pointerlockchange','pointerlockerror','fullscreenchange'])
  document.addEventListener(e,()=>__events.push([e,document.pointerLockElement?.id]));
window.__captured=()=>document.pointerLockElement===document.getElementById('view')&&__input.locked&&
    !__input.keyLook&&!__input.waiting&&!__input.lockFailed&&!__G.paused;
window.__released=()=>!document.pointerLockElement&&!__input.locked&&!__input.waiting&&__G.paused;
"""
def main():
    with sync_playwright() as pw:
        args=ARGS if not os.getenv("NATIVE_GPU") else ['--enable-gpu','--force-high-performance-gpu','--mute-audio']
        browser=pw.chromium.launch(executable_path=CHROME,args=args)
        pg=browser.new_page(viewport={'width':1120,'height':630})
        errors=[]
        pg.on('pageerror',lambda e:errors.append(str(e)))
        pg.set_default_timeout(90000)
        ev=pg.evaluate
        pg.add_init_script(SETUP)
        pg.goto(os.environ.get('TEST_URL',DIST)+('&' if '?' in os.environ.get('TEST_URL','') else '?')+'q=low&god=1')
        pg.wait_for_function("window.__ready||window.__fatal")
        pg.wait_for_selector('#boot',state='hidden')
        def expect(condition):
            try:pg.wait_for_function(condition,timeout=12000)
            except Exception:
                print(ev("[__events,__requests,__G.state,__G.paused,__input.locked,__input.waiting,__input.lockFailed,__errors]"),flush=True)
                raise
        def click(action): pg.locator('[data-a='+action+']').click()
        def resume():
            before=ev('__requests')
            click('resume');expect('__captured()')
            assert ev("!__input.lmb&&!__input.rmb&&!__input.lmbPressed&&!__input.down.size")
            assert ev('__requests')==before+1
        ev('window.__rejectNext=true')
        pg.locator('[data-p=chap]').click()
        pg.locator('[data-k="0"]').click()
        expect('__released()&&__input.lockFailed')
        assert ev('__requests')==1
        assert pg.locator('[data-a=keylook]').is_visible()
        assert '重新锁定' in pg.locator('[data-a=resume]').inner_text()
        pg.screenshot(path=str(SHOTS/'lock_denied.png'))
        ev('window.__pauseTime=__G.t;__sim(1)')
        assert ev('__G.t===__pauseTime')
        resume()
        pg.wait_for_function('!document.querySelector(".staging")||document.querySelector(".staging").hidden')
        ev("document.dispatchEvent(new Event('pointerlockerror'))")
        pg.wait_for_timeout(130)
        assert ev("__captured()")
        print('PASS one lock request per click, denial pauses, retry locks and ignores stale event',flush=True)
        # A whole series of turns must use relative displacement at an unchanged client position.
        ev("""__sim(.8);window.oldYaw=__P.yaw;
          for(let i=0;i<110;i++){
            document.querySelector('#view').dispatchEvent(new MouseEvent('mousemove',{bubbles:true,clientX:1,clientY:1,movementX:90}));
            __sim(.016);
          }""")
        assert ev('Math.abs(__P.yaw-oldYaw)>12&&__captured()'),ev('[__P.yaw,oldYaw,__P.enabled,__P.lockLook]')
        pg.mouse.down(button='left');pg.keyboard.down('w')
        assert ev('__input.lmb&&__input.down.has("KeyW")')
        ev('document.exitPointerLock()')
        expect('__released()')
        pg.mouse.up(button='left');pg.keyboard.up('w')
        assert ev('!__input.lmb&&!__input.lmbPressed&&!__input.down.size')
        resume()
        pg.keyboard.press('Escape');expect('__released()')
        resume()
        ev("window.dispatchEvent(new Event('blur'))");expect('__released()')
        resume()
        print('PASS multiple turns, lock loss during fire, escape and focus changes',flush=True)
        pg.keyboard.press('F11')
        pg.wait_for_timeout(480)
        expect('__captured()||__released()')
        if ev('__G.paused'):resume()
        expect('document.fullscreenElement===document.documentElement')
        pg.keyboard.press('F11')
        expect('!document.fullscreenElement')
        pg.wait_for_timeout(480)
        expect('__captured()||__released()')
        if ev('__G.paused'):resume()
        assert ev("__events.filter(e=>e[0]==='fullscreenchange').length===2")
        assert ev('__captured()')
        # Control remains with the user after an intentional unlock.
        pg.keyboard.press('Escape');expect('__released()')
        pg.wait_for_timeout(420)
        assert ev('__released()')
        click('home')
        expect("__G.state==='title'&&!document.pointerLockElement")
        pg.locator('[data-p=log]').click();pg.locator('[data-north=start]').click()
        expect('__captured()')
        ev('__sim(.22)')
        assert ev('__G.north.phase==="desk"&&__captured()')
        pg.keyboard.press('Escape');expect('__released()')
        ev('window.__rejectNext=true');click('resume')
        expect('__released()&&__input.lockFailed')
        click('keylook')
        assert ev('__input.keyLook&&!__input.locked&&!__G.paused')
        pg.keyboard.press('Escape');expect('__released()');resume()
        assert not errors and ev('!window.__fatal&&!__errors.length'),errors
        print('PASS fullscreen, menu, side campaign, optional keyboard mode and return to mouse',ev('__events'),flush=True)
        browser.close()

if __name__=='__main__':
    main()
