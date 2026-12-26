"""Render the grenade meter against real gameplay without changing throw timing.
Run after building. Only the isolated browser page receives the charge override.
"""
from qa_browser import game, frame
from runtime import SHOTS

with game(960, 540, 'q=low&god=1') as (pg, ev):
    def capture(label):
        frame(pg)
        pg.screenshot(path=str(SHOTS / f'throw_hud_{label}.png'))
        print('captured', label, flush=True)

    def check(value, label=None, *, danger=False, suppressed=False):
        ev('v=>window.__testPower=v', value)
        frame(pg)
        state = ev("""()=>{
          const q=document.querySelector('.throw-charge'), r=q.getBoundingClientRect();
          return {visible:r.width>0, count:document.querySelectorAll('.throw-charge').length,
            center:[r.x+r.width/2-innerWidth/2,r.y+r.height/2-innerHeight/2],
            full:q.classList.contains('full'), value:+q.getAttribute('aria-valuenow'),
            offset:parseFloat(getComputedStyle(q.querySelector('.power')).strokeDashoffset),
            hint:q.querySelector('span').getClientRects().length>0,
            cross:+getComputedStyle(document.querySelector('.cross')).opacity};
        }""")
        visible = value is not None and not suppressed
        assert state['count'] == 1 and state['visible'] == visible, (label, state)
        if visible:
            assert max(map(abs, state['center'])) < .1 and not state['cross'], state
            assert state['full'] == (value == 1) and state['hint'] != danger, state
            assert state['value'] == int(value * 100), state
            assert abs(state['offset'] - (1 - value) * 100) < .001, state
        if label:
            capture(label)
        return state

    # The same controls card is shared with the pause panel.
    pg.locator('[data-p=set]').click()
    pg.locator('details.keys summary').click()
    pg.locator('details.keys').scroll_into_view_if_needed()
    keys = pg.locator('.keys > div').text_content()
    assert all(word in keys for word in ('轻按 G', '快速投掷手雷', '按住 G', '蓄力，松开投掷', '来雷时按 G', '回投')), keys
    capture('keys')
    ev("""__begin(4);__sim(2);__P.pos.set(.2,.15,-3.6);__P.yaw=0;__P.pitch=.025;__sim(.3)""")
    frame(pg)
    pg.wait_for_function("+getComputedStyle(__G.hud.fadeEl).opacity<.02")
    assert ev("__G.state==='play' && !__G.paused && __G.hud.root.classList.contains('hud-on')")
    ev("""window.__testPower=null;
       window.__oldPower=Object.getOwnPropertyDescriptor(__WP,'throwCharge');
       Object.defineProperty(__WP,'throwCharge',{configurable:true,get:()=>window.__testPower,set(){}});void 0;
    """)
    try:
        assert check(None, 'hidden')['cross'] > .8
        check(0, 'zero')
        check(.5, 'half')
        check(.999)
        check(1, 'full')
        check(None)
        check(1)
        # Place the existing grenade warning directly above the crosshair.
        ev("""window.__testNade=__wpn.throwNade(__P.pos.clone().add(new __THREE.Vector3(0,.05,-1)),
          new __THREE.Vector3(),'enemy'); __testNade.rest=true;""")
        check(.5, 'warning', danger=True)
        assert ev("__G.hud.nadeInd.some(e=>e.style.opacity==='1' && e.classList.contains('close'))")
        ev("__G.scene.remove(__testNade.g);__NADES.splice(__NADES.indexOf(__testNade),1);void 0")
        check(.5)
        check(None)

        # Controls remain readable at low resolution. Test both normal and magnified ADS.
        pg.set_viewport_size({'width':640,'height':360})
        check(.5, 'small')
        check(None)
        pg.set_viewport_size({'width':960,'height':540})
        for optic in ('holo', 'x2'):
            ev("""opt=>{__input.rmb=false;__wpn.giveWeapon('ak',30,90,{optic:opt,under:'gl'});
              __sim(.97);__input.rmb=true;__sim(.62);}""", optic)
            assert ev("__WP.adsT>.96")
            if optic == 'x2':
                assert ev('__WP.attm.scope.visible && Math.abs(__G.camera.fov-31)<.25')
            check(None, optic)
            ev('__input.rmb=false;__sim(.06)')
            check(.1, optic+'_out')
            check(None)
            ev('__sim(.6)')
        check(.5)
        ev("__G.hud.show(false)")
        check(.5, suppressed=True)
        ev("__G.hud.show(true)")
        check(.5)
        # Direct checkpoint handoff without visiting the lobby. The new chapter
        # supplies its own null state, even if the old one was at full power.
        check(1)
        ev("__testPower=null;__begin(10);__sim(1.3)")
        check(None)
        pg.wait_for_function("+getComputedStyle(__G.hud.fadeEl).opacity<.02")
        check(.5, 'mine')
        pg.keyboard.press('Escape')
        pg.wait_for_function('__G.paused')
        check(.5, suppressed=True)
        pg.locator('[data-a=home]').click()
        pg.wait_for_function("__G.state==='title'")
        check(None)
        assert ev('document.querySelector(".throw-charge").hidden')
    finally:
        ev("""if(window.__oldPower)Object.defineProperty(__WP,'throwCharge',__oldPower);
          else delete __WP.throwCharge;
          delete window.__testPower; delete window.__oldPower;""")
print('PASS grenade HUD, danger, controls, ADS, x2, resize, pause and title')
