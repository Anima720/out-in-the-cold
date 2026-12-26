"""Headless cover playback, native controls, audio routing and lifecycle.
No test globals are injected into the shipped HTML. Set TITLE_TEST_CLIP=1
to borrow an existing clip only for pre-master development builds."""
import os
from playwright.sync_api import sync_playwright
from runtime import ARGS, CHROME, DIST, ROOT

probe="""window.__freeze=true;
window.sessions=[];
const AudioCtor=window.AudioContext;
window.AudioContext=class extends AudioCtor{
 constructor(...args){super(...args);this.sources=0;this.decodes=0;sessions.push(this)}
 decodeAudioData(...args){this.decodes++;return super.decodeAudioData(...args)}
 createGain(){const g=super.createGain();this.firstGain??=g;return g}
 createBufferSource(){const s=super.createBufferSource();this.sources++;this.firstSrc??=s;return s}
};
window.currentCover=()=>sessions.at(-1);
window.hasCover=()=>{
 const c=currentCover();
 return c && c!==window.__A?.ctx && c.state==='running'&&c.firstSrc?.loop&&c.firstGain.gain.value>.1;
};
window.signalPeak=()=>{
 const c=currentCover();
 if(!c.checker){
   c.checker=c.createAnalyser();c.firstGain.connect(c.checker);
   c.signal=new Float32Array(c.checker.fftSize);
 }
 c.checker.getFloatTimeDomainData(c.signal);
 return c.signal.reduce((a,v)=>Math.max(a,Math.abs(v)),0)
};"""
restricted=os.getenv('GESTURE')=='1'
fixture=os.getenv('TITLE_TEST_CLIP')=='1'
if os.getenv('TITLE_TEST_MP3'):
    import base64
    from pathlib import Path
    fixture=False
    probe+="window.__TITLE_THEME='"+base64.b64encode(Path(os.environ['TITLE_TEST_MP3']).read_bytes()).decode('ascii')+"';"
elif fixture:
    probe+="""
    let realMaster;
    Object.defineProperty(window,'__TITLE_THEME',{configurable:true,
      get(){return realMaster||window.__MUSIC?.M_INTRO},set(v){realMaster=v}});
    """
with sync_playwright() as pw:
    args=[a for a in ARGS if not (restricted and a.startswith('--autoplay-policy='))]
    if os.getenv("NATIVE_GPU"):
        args=[a for a in args if not a.startswith(('--use-angle=','--use-gl='))]+['--enable-gpu']
    if restricted:
        args+=['--autoplay-policy=document-user-activation-required',
               '--disable-features=PreloadMediaEngagementData,MediaEngagementBypassAutoplayPolicies']
    b=pw.chromium.launch(executable_path=CHROME,args=args+['--mute-audio'])
    try:
        pg=b.new_page(viewport={'width':720,'height':405})
        pg.set_default_timeout(40000)
        pg.add_init_script(probe)
        errors=[]
        pg.on('pageerror',lambda e:errors.append(str(e)))
        pg.on('console',lambda x:errors.append(x.text[:200]) if x.type=='error' else None)
        if restricted:
            # file:// can be exempt from Chromium's document activation policy.
            # Serve this exact standalone artifact to an unvisited test origin.
            pg.route('https://cover.test/**',lambda route:route.fulfill(
                path=ROOT/'dist'/'index.html',content_type='text/html; charset=utf-8') if route.request.is_navigation_request()
                else route.fulfill(status=204))
        ev=pg.evaluate
        wait=pg.wait_for_function
        if restricted:
            # DevTools evaluation itself can grant transient activation. Sample
            # state in the document before calling evaluate/wait_for_function.
            pg.add_init_script("""(function inspect(){
              if(!window.__ready || !window.sessions?.length ||
                 getComputedStyle(document.getElementById('boot')).visibility!=='hidden'){
                requestAnimationFrame(inspect);return
              }
              setTimeout(()=>{
                const c=currentCover();
                console.log('cover-boot',c.state,c.decodes,navigator.userActivation.hasBeenActive);
              },250)
            })()""")
            with pg.expect_console_message(predicate=lambda m:m.text.startswith('cover-boot')) as boot:
                pg.goto('https://cover.test/?q=low')
            print('initial',boot.value.text,flush=True)
            assert boot.value.text=='cover-boot suspended 0 false',boot.value.text
            pg.keyboard.press('Enter')
        else:
            pg.goto(DIST+'?q=low')
            wait('window.__ready && sessions.length')
            pg.wait_for_selector('#boot',state='hidden')
            print('initial',ev("sessions.map(c=>[c.state,c.decodes])"),flush=True)
        assert ev('!!__TITLE_THEME && !__A.ctx && !__A.on')
        wait('hasCover()')
        wait('signalPeak()>.001')
        assert ev("sessions.length===1 && currentCover().sources===1 && currentCover().decodes===1")
        loop=ev("()=>{const s=currentCover().firstSrc;return [s.buffer.duration,s.loopStart,s.loopEnd,s.loopEnd-s.loopStart]}")
        print('active clip and loop',loop,flush=True)
        if not fixture:
            assert abs(loop[3]-96)<.0001 and abs(loop[0]-97)<.15
            assert ev("!__MUSIC.THRESHOLD")
        assert not pg.locator('audio,video,[data-song]').count()
        assert not ev("/THRESHOLD|正在播放|曲目|歌名/i.test(document.querySelector('.menu').innerText)")
        for name in ['chap','log','set']:
            pg.locator('[data-p='+name+']').click()
            assert ev('sessions.length===1 && hasCover()')
        slider=pg.locator('[data-pref=music]')
        slider.focus()
        pg.keyboard.press('Home')
        wait("currentCover().firstGain.gain.value<.001")
        pg.keyboard.press('End')
        wait("currentCover().firstGain.gain.value>.50")
        pg.keyboard.press('Escape')
        assert ev("!document.querySelector('.m-side.on') && sessions.length===1")
        ev("dispatchEvent(new Event('blur'))")
        wait("currentCover().state==='suspended'")
        ev("dispatchEvent(new Event('focus'))")
        wait("hasCover()")
        assert ev('currentCover().sources===1 && !__A.ctx')
        print('PASS fader, menu navigation, no public player or track name, focus recovery',flush=True)
        def game(cmd):
            ev("window.old=currentCover();"+cmd)
            wait("old.state==='closed'&&__A.ctx?.state==='running'&&__A.scoreGate.gain.value>.99")
            assert ev('sessions.every(c=>c===__A.ctx||c.state==="closed")')
        def title():
            ev("__G.showTitle()")
            wait("hasCover() && __A.ctx.state==='suspended'")
            assert ev('sessions.filter(c=>c.state==="running").length===1 && currentCover().sources===1')
        game("__begin(8,'choice');__sim(.2)")
        assert ev("__G.north.phase==='choice'")
        ev("__begin(8,'choice');__sim(.2)")
        assert ev("sessions.length===2")
        pg.keyboard.press('Escape')
        wait("__G.paused&&__A.ctx.state==='suspended'")
        assert ev('!sessions.some(c=>c.state==="running")')
        title()
        game("__G.replayFilm('credits')")
        assert ev("__G.state==='cine'")
        title()
        game("__begin(1);__sim(.1)")
        assert ev("__G.state==='play'&&!__G.north")
        title()
        assert not errors and ev("!__errors.length"),[errors,ev('__errors')]
        print('PASS chapter, restart, pause, gameplay, north and credits transitions',ev('sessions.map(c=>c.state)'))
    finally:
        b.close()
