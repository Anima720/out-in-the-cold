"""Browser integration for the radar watch. Run after building the local page."""
import sys
from qa_browser import game, frame
from runtime import SHOTS


def main():
    with game(1280, 720, 'q=low&profile=1') as (pg, ev):
        def capture(label):
            if '--images' in sys.argv:
                frame(pg)
                pg.screenshot(path=str(SHOTS / f'survival-{label}.png'))

        ev("""() => {
          localStorage.setItem('tiema_ck','6');
          window.oldStats=__G.stats; window.oldDeath=__G.onPlayerDeath;
          window.readLight=()=>{ const W=__profile.W;return [W.sun.intensity, W.sun.color.getHex(),
              W.hemi.intensity, W.fogColor.getHex(), W.snowWind.toArray(),
              __G.scene.environmentIntensity, __G.renderer.toneMappingExposure]; };
          window.oldLight=readLight();
          __begin(90);
          window.pressWatch=code=>{ __input.pressed.add(code); __sim(.035); };
        }""")
        frame(pg)
        assert ev("""__D.ck===90&&__G.lvl===5&&__G.state==='play'&&__P.alive&&
          !__D.p5&&__G.survival.phase==='prepare'&&!__G.mates.length&&!__G.enemies.length&&
          __G.hud.root.classList.contains('hud-on')&&localStorage.getItem('tiema_ck')==='6'""")
        capture('prepare')
        pg.keyboard.press('b')
        assert ev("__G.paused && !!document.querySelector('.watch-shop')")
        assert ev("()=>{let t=__G.survival.time; __sim(2);return t===__G.survival.time;}")
        assert pg.locator('[data-watch-key]').count() == 7
        pg.keyboard.press('3')
        assert ev("__G.survival.armor===80&&__G.survival.money===40")
        pg.keyboard.press('3')
        pg.keyboard.press('7')
        assert ev("__G.survival.money===40")
        for w,h in [(1280,720),(800,450),(640,360),(390,844),(320,568),(480,270)]:
            pg.set_viewport_size(dict(width=w,height=h))
            frame(pg,1)
            if w in [1280,640,390]: capture(f'shop-{w}')
            bounds = ev("""() => {
              const shop=document.querySelector('.watch-shop'), box=shop.getBoundingClientRect();
              const back=shop.querySelector('[data-a=resume]').getBoundingClientRect();
              return [box.left,innerWidth-box.right,box.top,innerHeight-box.bottom,
                      innerHeight-back.bottom,back.top,shop.clientWidth-shop.scrollWidth];
            }""")
            assert min(bounds) >= -1, (w,h,bounds)
            if w >= 640 or (w >= 390 and h >= 800):
                overflow = ev("""() => {
                  const list=document.querySelector('.watch-items');
                  return [list.scrollWidth-list.clientWidth,list.scrollHeight-list.clientHeight];
                }""")
                assert max(overflow) <= 1, ('all seven items must fit', w,h,overflow)
        pg.set_viewport_size(dict(width=1280,height=720))
        pg.keyboard.press('b')
        assert ev("!__G.paused && __input.keyLook && !document.pointerLockElement")
        assert ev("""() => {
          const before=__P.health; __P.damage(20,__P.eye);
          return __P.health<before && __P.health>before-20*__G.diff.dmg && __G.survival.armor<80;
        }""")
        ev("__P.god=true; pressWatch('Enter'); __sim(6.8,.05)")
        assert ev("__G.survival.wave===1&&__G.enemies.length===5")
        capture('wave')
        ev("__killAll(); __sim(.11)")
        assert ev("""__G.survival.kills===5&&__G.survival.cleared===1&&
          __G.survival.money===360&&__G.survival.phase==='prepare'""")
        assert ev("JSON.parse(localStorage.getItem('tiema_survival_best')).wave===1")
        print('PASS inventory, armor, first wave, payouts and pause',flush=True)
        # Expedite late-wave purchases in this integration test. Rule tests cover the full economy.
        ev("__G.survival.money=4000; __WP.st.m4.reserve=2; __WP.clay=0; __P.health=50")
        pg.keyboard.press('b')
        for key in ('1','2','4','5','6','7'):
            pg.locator(f'[data-watch-key="{key}"]').click()
        assert ev("""__WP.st.m4.reserve===270&&__WP.clay===3&&__P.health===100&&
          __G.survival.maxArmor===120&&[5,6,7].every(n=>__G.survival.stock[n])""")
        pg.locator('.watch-shop [data-a=resume]').click()
        ev("pressWatch('Digit5')")
        assert ev("__G.survival.stock[5]")
        ev("""pressWatch('Enter'); __sim(3,.05); pressWatch('Digit6'); pressWatch('Digit7');
          pressWatch('Digit5'); __sim(.6,.05);""")
        assert ev("""__G.mates.length===2&&__G.survival.wing.jetActive&&__G.survival.wing.heloActive&&
          [5,6,7].every(n=>__G.survival.cool[n]>0&&!__G.survival.stock[n])""")
        pg.keyboard.press('Escape')
        assert ev("__G.paused && !!document.querySelector('.menu.pause')")
        assert ev("()=>{const t=__G.survival.cool[7];__sim(1);return t===__G.survival.cool[7]}")
        pg.locator('.menu.pause [data-a=resume]').click()
        pg.wait_for_function("!__input.waiting")
        if ev("__G.paused && __input.lockFailed"):
            pg.locator('[data-a=keylook]').click()
        if ev("__input.locked"):
            pg.keyboard.press('b')
            pg.wait_for_function("__G.survival.shopping&&__G.paused&&!document.pointerLockElement")
            pg.locator('.watch-shop [data-a=resume]').click()
            pg.wait_for_function("!__input.waiting")
            assert ev("!__G.paused&&__input.locked&&!__input.lmb&&!__input.rmb&&!__input.down.size")
            print('PASS explicit store gesture releases and restores native mouse control',flush=True)
        ev("__sim(3.3,.05)")
        capture('support')
        ev("__sim(11,.05)")
        assert ev("__G.survival.supportKills>0&&!__G.survival.wing.jetActive")
        print('PASS simultaneous squad, airstrike, gunship and support kills',flush=True)
        ev("__P.god=false; __P.damage(50000,__P.eye,true); __sim(2.5,.05)")
        assert ev("""__G.state==='fail'&&!!document.querySelector('.watch-report')&&
          !document.pointerLockElement&&localStorage.getItem('tiema_ck')==='6'""")
        capture('report')
        pg.locator('.watch-report [data-a=retry]').click()
        pg.wait_for_function("!__input.waiting")
        if ev("__G.paused && __input.lockFailed"):
            pg.locator('[data-a=keylook]').click()
        frame(pg)
        assert ev("""__G.survival.wave===0&&__G.survival.money===200&&__P.alive&&
          !__G.mates.length&&!__G.enemies.length&&!__G.pickups.length&&__D.ck===90&&
          !__G.survival.wing.heloActive&&__p5().S.panes.every(x=>x.mesh.visible)""")
        ev("__P.damage(50000,__P.eye,true); __sim(2.5,.05)")
        pg.locator('.watch-report [data-a=home]').click()
        assert ev("""__G.state==='title'&&!__G.survival&&__G.stats===oldStats&&__G.onPlayerDeath===oldDeath&&
          !document.querySelector('.watch-status')&&!__G.scene.getObjectByName('radar • air support')&&
          __p5().S.cover.every(c=>!c.used)&&!__p5().S.powered&&!__p5().S.root.visible&&
          JSON.stringify(oldLight)===JSON.stringify(readLight())&&localStorage.getItem('tiema_ck')==='6'""")
        result=ev("""()=> {
          __begin(90); __P.god=true; pressWatch('Enter'); __sim(1.65,.05);
          const s=__G.survival;
          s.stock[6]=s.stock[7]=true;
          pressWatch('Digit6'); pressWatch('Digit7');
          const occupied=__p5().S.cover.some(c=>c.used);
          const active=__G.mates.length===2&&s.wing.heloActive;
          __G.leavePart5();
          return [occupied,active,!__G.survival,!__G.mates.length,!__G.enemies.length,!s.live.size,
            __p5().S.cover.every(c=>!c.used),!__G.scene.getObjectByName('radar • air support'),
            __G.onPlayerDeath===oldDeath,__G.stats===oldStats,localStorage.getItem('tiema_ck')==='6'];
        }""")
        assert all(result),result
        print('PASS direct station teardown during a live support engagement',flush=True)
        ev("__begin(90); __sim(.1); __begin(5); __sim(.5)")
        frame(pg)
        assert ev("""!__G.survival&&__D.ck===5&&__D.p5.ph==='defend'&&__p5().S.root.visible&&
          !document.querySelector('.watch-status')&&__G.onPlayerDeath===oldDeath""")
        print('PASS death, retry, best record, title and clean handoff to campaign',flush=True)

        if '--endurance' in sys.argv:
            ev("__begin(90); __P.god=true")
            frame(pg)
            ev("""__sim(.18); __P.pos.set(1.8,.15,3.8); pressWatch('KeyF'); __sim(.7);
            __WP.st.pkm.reserve=0; __P.pos.set(-3.9,.15,3.2); pressWatch('KeyF'); pressWatch('KeyF');""")
            assert ev("__WP.prim==='pkm'&&__WP.st.pkm.reserve===100")
            ev("__P.pos.set(1.5,4.3,-2.95); pressWatch('KeyF')")
            assert ev('__P.mounted')
            ev("pressWatch('KeyF'); __P.pos.set(-.38,.15,-3.38); __sim(.1)")
            assert not ev('__P.mounted')
            print('PASS rack, limited free ammo and roof gun',flush=True)
            for wave in range(1,13):
                metrics=ev("""() => {
                  const s=__G.survival;
                  pressWatch('Enter');
                  let actors=0, enemies=0, drops=0, i=0;
                  const wave=s.wave;
                  while(s.phase==='combat' && i++<180) {
                    __sim(.7,.05); actors=Math.max(actors,__G.humans.length);
                    enemies=Math.max(enemies,__G.enemies.length);
                    drops=Math.max(drops,__G.pickups.length);
                    __killAll(); __sim(.06,.03);
                  }
                  return [wave,s.cleared,actors,enemies,drops,s.kills,s.serial,
                          __D.p5,__G.state,s.money-s.earned+s.spent];
                }""")
                assert metrics[:2]==[wave,wave],metrics
                assert metrics[2]<=26 and metrics[3]<=16 and metrics[4]<=26,metrics
                assert metrics[5]==metrics[6] and metrics[7:]==[None,'play',200],metrics
            print('PASS twelve full rounds', metrics,flush=True)
            ev("__P.pos.set(0,0,53); __sim(8,.05)")
            assert ev("__G.survival.outside>7 && __G.state==='play'")
            ev("__P.pos.set(-.38,.15,-3.38); __sim(.1)")
            assert ev("__G.survival.outside===0")
            ev("__P.pos.set(0,0,53); __sim(12,.05)")
            assert ev("__G.state==='fail'&&document.querySelector('.watch-report h2').textContent==='阵地失守'")
            assert ev("JSON.parse(localStorage.getItem('tiema_survival_best')).wave===12")
            print('PASS return to zone cancels the warning, leaving the zone ends the run',flush=True)


if __name__ == '__main__':
    main()
