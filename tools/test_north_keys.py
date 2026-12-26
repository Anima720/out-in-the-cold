"""Native keyboard routing and layout regression for the pump conversation.
Checkpoints and a short placement shortcut isolate the conversation. No
forced dialogue, artificial action flags, disabled movement or fake keys."""
from qa_browser import game, frame
from runtime import SHOTS, ROOT, DIST
import os

before=ROOT/'before'/'index.html'
baseline=os.getenv('COMPARE')=='1' and before.exists()
with game(960,540,url=before.as_uri() if baseline else DIST) as (pg,ev):
    pg.set_default_timeout(28000)
    keyboard=pg.keyboard
    def enter():
        ev("""window.lines=[];__G.onLine=id=>lines.push(id);
        window.snapshot=()=>[__G.north.phase,__G.north.panel,lines,__P.pos.toArray(),__P.grounded,
            __P.vel.y,!!__P.mantle,__G.north.subtitle,__G.north.lines,__errors];
        __begin(8,'knock');__sim(.46);
        __P.pos.set(-9.97,0,-3.1);__P.vel.set(0,0,0);__P.yaw=.02;__P.pitch=-.14;__sim(.25)""")
        for i in range(3): tap('b')
        ev('__sim(1.64)')
        assert ev("__G.north.phase==='choice' && lines.at(-1)==='N_Y06'"),ev('snapshot()')
    def tap(key,hold=.072):
        keyboard.down(key)
        ev(f'__sim({hold})')
        keyboard.up(key)
        ev('__sim(.054)')
    def feet():
        assert ev("Math.abs(__P.pos.y)<.05 && __P.grounded && !__P.mantle && __P.vel.y<.1"),ev('snapshot()')
    def snap(name):
        frame(pg,2)
        pg.wait_for_function("!document.querySelector('.staging:not([hidden])')")
        pg.screenshot(path=str(SHOTS/('keys_'+name+'.png')),animations='disabled')
    def viewport(w,h):
        pg.set_viewport_size(dict(width=w,height=h))
    def layout():
        results=ev("""()=>{
          const list=['.sub.on','.prompt.on','.hold.on','.north-status','.north-gauge:not([hidden])'];
          const rects=[],issues=[];
          for(const cls of list){
            const e=document.querySelector(cls);
            if(!e||!e.getClientRects().length)continue;
            const {left:l,top:t,right:r,bottom:b}=e.getBoundingClientRect();
            if(l<-.1||t<-.1||r>innerWidth+.1||b>innerHeight+.1||e.scrollWidth>e.clientWidth+2)
              issues.push('cropped '+cls);
            for(const [name,x,y,u,v] of rects)
              if(Math.min(r,u)-Math.max(l,x)>1&&Math.min(b,v)-Math.max(t,y)>1)issues.push(name+' hits '+cls);
            rects.push([cls,l,t,r,b]);
          }
          return {issues,rects};
        }""")
        assert not results['issues'],results
        return results
    if baseline:
        enter()
        snap('before')
        tap('Space')
        print('BEFORE',ev('snapshot()'),flush=True)
        assert ev('__P.pos.y>.1 || __P.mantle!==null'),ev('snapshot()')
        pg.goto(DIST+'?q=low')
        pg.wait_for_function('window.__ready')
        pg.wait_for_selector('#boot',state='hidden')
    enter()
    feet()
    assert ev("""__G.hud.sub.getAttribute('role')==='status'&&__G.hud.sub.dataset.speaker==='安雅'
      &&!!document.querySelector('.sub.on .north-hint')&&!__G.hud._p&&!__G.hud.mk"""),ev('snapshot()')
    print('CAPTION',layout(),flush=True)
    snap('first')
    ev("for(let i=0;i<240&&lines.at(-1)==='N_Y06';i++)__sim(1/30,1/30)")
    assert ev("lines.at(-1)==='N_Y07'&&!document.querySelector('.north-hint')"),ev('snapshot()')
    keyboard.down('Space')
    ev('__sim(.24)')
    for i in range(4): keyboard.down('Space')
    ev('__sim(.36)')
    keyboard.up('Space')
    assert ev("lines.at(-1)==='N_Y08' && lines.filter(id=>id==='N_Y08').length===1"),ev('snapshot()')
    feet()
    print('AFTER skip',ev('snapshot()'),flush=True)
    print('PASS automatic first line, held and repeated Space',flush=True)
    keyboard.down('Tab')
    ev('__sim(.1)')
    assert ev("__G.north.panel==='book'")
    tap('Space')
    keyboard.up('Tab')
    ev('__sim(.2)')
    feet()
    assert ev("lines.at(-1)==='N_Y08' && !__G.north.panel")
    for cue in ['N_Y09','N_Y10']:
        tap('Space')
        feet()
        assert ev('lines.at(-1)')==cue,ev('snapshot()')
    ev("document.documentElement.style.setProperty('--caption-scale',1.4)")
    for w,h in [(720,405),(480,270),(375,667)]:
        viewport(w,h)
        print('LONG LINE',w,h,layout(),flush=True)
        if w==480: snap('compact')
    viewport(960,540)
    ev("document.documentElement.style.setProperty('--caption-scale',1.1)")
    tap('Space')
    feet()
    tap('Space')
    feet()
    assert ev("lines.at(-1)==='N_Y12'")
    tap('Space')
    feet()
    assert ev("lines.at(-1)==='N_Y29'")
    ev('__sim(Math.max(0,__G.north.subtitle-1))')
    assert ev("!__G.hud._p && __G.north.speaking"),ev('snapshot()')
    print('LAST LINE',layout(),flush=True)
    snap('ready')
    keyboard.down('Space')
    ev('__sim(.27)')
    keyboard.down('Space')
    ev('__sim(.15)')
    keyboard.up('Space')
    feet()
    assert ev("!__G.north.speaking && !!__G.hud._p")
    tap('Space')
    assert ev('__P.pos.y>.1||!!__P.mantle'),ev('snapshot()')
    ev('__sim(1.25)')
    feet()
    print('PASS Tab, consecutive lines, last syllable, no deferred jump, fresh jump after chat',flush=True)
    tap('f')
    assert ev("__G.north.phase==='decide'"),ev('snapshot()')
    tap('Space')
    feet()
    keyboard.down('b')
    ev('__sim(.44)')
    percent=ev("""+document.querySelector('.north-choice .selecting i').getAttribute('aria-valuenow')""")
    assert 40<percent<65,percent
    snap('decision')
    for w,h in [(480,270),(360,640)]:
        viewport(w,h)
        assert ev("""()=>{const e=document.querySelector('.north-board article');return e.scrollHeight<=e.clientHeight+1&&e.scrollWidth<=e.clientWidth+1}""")
        if w==480: snap('decision-compact')
    viewport(720,405)
    keyboard.up('b')
    ev('__sim(.21)')
    assert ev("__G.north.phase==='decide'&&__G.north.hold===0&&!document.querySelector('.selecting')")
    tap('f',.98)
    feet()
    assert ev("__G.north.phase==='window'&&__G.north.clock==='06:54'"),ev('snapshot()')
    ev("__P.pos.set(-6.91,0,-3.74);__sim(.2)")
    keyboard.down('f')
    ev('__sim(.43)')
    print('HOLD',layout(),flush=True)
    snap('window')
    keyboard.up('f')
    ev("__begin(8,'choice');__sim(.45)")
    tap('Space')
    feet()
    tap('f')
    tap('b',.99)
    assert ev("__G.north.phase==='fuse'"),ev('snapshot()')
    print('PASS both choices, hold and cancel, retry',flush=True)
    ev("__begin(8,'signal');__P.pos.set(9.52,0,-5.86);__sim(.38)")
    # Finish the rail preflight before exercising the skip. Otherwise this
    # accelerated script can return to the already-ready yard mid-compile.
    frame(pg,2)
    for i in range(3):tap('b')
    ev('__sim(.87)')
    assert ev("__G.north.phase==='passing'")
    tap('Space')
    feet()
    assert ev("__G.north.phase==='wire'"),ev('snapshot()')
    ev("__G.showTitle();__begin(8,'fuse');__P.pos.set(6.61,0,-26.63);__sim(.45)")
    frame(pg,2)
    pg.wait_for_function("!document.querySelector('.staging:not([hidden])')")
    tap('f',1.23)
    ev('__sim(.4)')
    tap('f')
    ev('__sim(.58)')
    assert ev("__G.north.transition && __G.north.speaking")
    assert ev("""document.querySelector('.sub').getBoundingClientRect().bottom<
      document.querySelector('.north-still article').getBoundingClientRect().top""")
    snap('travel')
    tap('Space')
    feet()
    assert ev("__G.north.phase==='intake'")
    ev("__G.showTitle()")
    assert ev("!__G.hud.root.classList.contains('crew') && !__G.hud.sub.hasAttribute('role') && !__G.hud.sub.dataset.speaker")
    print('PASS train and travel skips, gameplay controls and HUD cleanup')
