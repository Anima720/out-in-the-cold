"""Optional dispatches, once-only rewards, reload and actual finale send. Uses controlled positions and god mode."""
from qa_browser import game, frame
from runtime import SHOTS
from test_north import HELPERS

def main():
    with game(params='q=low&god=1') as (pg,ev):
        def snap(tag):
            frame(pg)
            if tag in ['desk','hoist']:
                pg.wait_for_function("Number(getComputedStyle(document.querySelector('.fade')).opacity)<.04")
            if tag=='journal':
                pg.locator('[data-panel=log] .reply').scroll_into_view_if_needed()
            pg.screenshot(path=str(SHOTS/('signal_'+tag+'.png')))
        def press():
            ev("""dispatchEvent(new KeyboardEvent('keydown',{code:'KeyB'})); __sim(.05);
                   dispatchEvent(new KeyboardEvent('keyup',{code:'KeyB'}))""")
        def collect(bit):
            assert ev("document.querySelector('.dispatch')?.textContent.includes('收录夜班电报')"),ev("[__G.lvl,__P.pos.toArray(),__P.enabled,__P.scriptMove?.type,document.querySelector('.dispatch')?.outerHTML]")
            reserve=ev('__WP.st[__WP.prim].reserve')
            press()
            assert ev("Number(localStorage.tiema_dispatches)")==bit
            assert ev('__WP.st[__WP.prim].reserve')==reserve+30
            assert ev("__A.field.accent.id==='DISPATCH'")
            press()
            assert ev('__WP.st[__WP.prim].reserve')==reserve+30
            print('PASS collect',bit)
        ev("__begin(10);__sim(10)")
        pg.wait_for_function('__A.musicReady&&__A.recorded')
        press()
        assert ev('!localStorage.tiema_dispatches')
        ev("__P.pos.set(8,0,-61.1);__P.pitch=-.43; __sim(.27)")
        snap('desk')
        collect(1)
        snap('transcript')
        ev("__begin(20);__sim(22);__P.pos.set(5.12,0,-3.34);__P.yaw=-.18;__P.pitch=-.4;__sim(.25)")
        snap('hoist')
        collect(3)
        ev("__begin(1);__P.pos.set(-.2,1.45,18.2);__sim(.27)")
        assert ev("__G.scene.getObjectByName('dispatch-3').parent===__T.cars[5].inner")
        collect(7)
        ev("__begin(5);__P.pos.set(3.61,4.3,1.15);__sim(.22)")
        press()
        assert ev("localStorage.tiema_dispatches==='7'")
        ev("__P.pos.set(3.18,.15,.75);__sim(.41)")
        collect(15)
        assert ev("!localStorage.tiema_rescue")
        ev('__G.showTitle()')
        pg.locator('[data-p=log]').click()
        assert pg.locator('.journal li.kept').count()==4
        pg.wait_for_timeout(320)
        snap('pending')
        pg.reload()
        pg.wait_for_function('window.__ready')
        ev("__begin(1);__P.pos.set(-.2,1.45,18.2);__sim(.24)")
        press()
        assert ev("!__G.scene.getObjectByName('dispatch-3').visible&&__WP.st.m4.reserve===270&&!localStorage.tiema_rescue")
        print('PASS reloaded record, no duplicate ammo or premature ending')
        ev("""window.__cineFree=true;__begin(7);
            window.untilPhase=(name,sec)=>{for(let i=0;i<sec*10&&__fin.ph!==name;i++)__sim(.1);
              if(__fin.ph!==name)throw Error(name+' timed out, phase '+__fin.ph)};
            untilPhase('bullet',34);
            [__fin.kras,__fin.sb].forEach(a=>a.h.alive&&a.h.hurt(500,new __THREE.Vector3(0,0,-1),'torso'));
            untilPhase('crawl',9);__sim(2);__input.down.add('KeyW');
            for(let i=0;i<100&&Math.hypot(__P.pos.x-__p5().S.keyPos.x,__P.pos.z-__p5().S.keyPos.z)>1.04;i++)__sim(.2);
            __input.down.delete('KeyW')""")
        assert ev("!localStorage.tiema_rescue")
        ev("__input.down.add('KeyF');untilPhase('mono',4);__input.down.delete('KeyF')")
        assert ev("localStorage.tiema_rescue==='1' && __p5().S.uplink.state==='done'")
        ev("for(let i=0;i<300&&__G.state!=='cine';i++)__sim(.2)")
        assert ev("__G.state==='cine'")
        ev("for(let i=0;i<600&&__G.state==='cine';i++)__sim(.5,1/30)")
        assert ev("__G.state==='end' && __A.field.accent?.id==='ALLHOME'")
        snap('ending')
        assert pg.locator('.reply').last.inner_text().find('十七个人')>=0
        pg.locator('[data-a=menu]').click()
        pg.set_viewport_size({'width':640,'height':360})
        pg.locator('[data-p=log]').click()
        pg.wait_for_timeout(400)
        assert pg.locator('[data-panel=log] .reply').is_visible()
        snap('journal')
        print('PASS manual transmission, cinematic handoff, rescue reply and score')
        # The same saved report must shorten the actual triangulation task.
        pg.reload()
        pg.wait_for_function('window.__ready')
        ev("__begin(8,'ridge2');__sim(.15)")
        ev(HELPERS)
        assert ev("__G.north.guided && __G.north.phase==='surveyA'")
        ev("walkTo(0,-4);walkTo(1.83,-8.25);walkTo(7.3,-19);walkTo(8.8,-25.52);scanTo('KeyD',52.5)")
        assert ev("__G.north.phase==='mast'&&localStorage.tiema_northStep==='mast2'")
        print('PASS verified main story transmission bypasses second bearing after reload')
if __name__=='__main__':
    main()
