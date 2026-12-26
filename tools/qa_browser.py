"""Clean browser profiles for deterministic, offline game tests."""
import os
from contextlib import contextmanager
from playwright.sync_api import sync_playwright
from runtime import ARGS, CHROME, DIST

@contextmanager
def game(width=960, height=540, params='q=low', url=None):
    with sync_playwright() as pw:
        args = ARGS if not os.getenv("NATIVE_GPU") else [
            '--enable-gpu','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']
        if os.getenv("NATIVE_GPU") == "high":
            args += ['--force-high-performance-gpu','--ignore-gpu-blocklist']
        browser = pw.chromium.launch(executable_path=CHROME, args=[*args,'--mute-audio'])
        pg = browser.new_page(viewport={'width':width,'height':height})
        pg.set_default_timeout(180000)
        errors=[]
        pg.on('pageerror',lambda e:errors.append(str(e)))
        pg.on('console',lambda m:errors.append(m.text[:320]) if m.type=='error' or 'decode failed' in m.text else None)
        pg.add_init_script("""window.__freeze=true;
          addEventListener('mousemove',e=>e.stopImmediatePropagation(),true);
          addEventListener('error',e=>window.__startupErr=e.message);
          """)
        try:
            pg.goto((url or DIST)+('?' if '?' not in (url or DIST) else '&')+params)
            pg.wait_for_function('window.__ready||window.__fatal||window.__startupErr')
            assert pg.evaluate('!!window.__ready') and not errors,errors
            pg.wait_for_selector('#boot',state='hidden')
            yield pg,pg.evaluate
            assert pg.evaluate('!window.__fatal&&!window.__errors.length') and not errors,(errors,pg.evaluate('window.__errors'))
        finally:
            browser.close()

def frame(pg,n=2):
    pg.evaluate('window.__qaFrame=(window.__frames||0)')
    pg.wait_for_function('window.__frames>=window.__qaFrame+'+str(n)+'||window.__errors.length>0')
    assert not pg.evaluate("window.__errors"),pg.evaluate('window.__errors')
