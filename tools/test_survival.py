"""Browser integration for the radar watch. Run after building the local page."""
import sys
from qa_browser import game, frame
from runtime import SHOTS


def check_roof(ev):
    """Switch both ways, including a handoff from a mounted campaign gun."""
    ev("""() => {
      window.goRoof=()=>{
        __P.pos.set(1.5,4.3,-2.95); __P.vel.set(0,0,0); __P.yaw=0;
        __sim(.5,.025);
      };
      window.emptyRoof=()=>!__G.mg5&&!__P.canMount&&!__P.mounted&&!__WP.hidden&&
        !__T.dshk.yaw.visible&&!__T.dshk.gloves.visible&&!__p5().S.roofPost.root.visible&&
        Math.abs(__phys.supportAt(1.5,-3.75,.31,4.3,.4).y-4.3)<.001&&
        !/DShK|[楼屋]顶重?机枪/.test(document.querySelector('.prompt.on')?.textContent||'')&&
        !/DShK|[楼屋]顶重?机枪/.test(document.querySelector('.watch-status').textContent);
      __begin(90); goRoof();
    }""")
    assert ev('emptyRoof()')
    ev("pressWatch('KeyF')")
    assert ev('emptyRoof()')
    ev("__begin(5); goRoof()")
    assert ev("""__G.mg5&&__P.canMount&&__T.dshk.yaw.visible&&__p5().S.roofPost.root.visible&&
      __T.dshk.yaw.position.equals(__p5().S.mgPivot)&&
      Math.abs(__phys.supportAt(1.5,-3.75,.31,4.3,.4).y-4.55)<.001&&
      document.querySelector('.prompt.on')?.textContent.includes('DShK')""")
    ev("pressWatch('KeyF')")
    assert ev("""() => {
      const n=__G.stats.shots;
      __input.lmb=true; __sim(.19,.02); __input.lmb=false;
      return __P.mounted&&__T.dshk.gloves.visible&&__G.stats.shots>n&&__WP.heat>0;
    }""")
    print('PASS open challenge roof and functioning campaign DShK',flush=True)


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
        ev("__sim(.7,.05)")
        assert ev("""__G.survival.net.count===1&&document.querySelectorAll('.watch-radio').length===1&&
          !!document.querySelector('.watch-radio:not([hidden]) span')?.textContent""")
        capture('prepare')
        pg.keyboard.press('b')
        assert ev("__G.paused && !!document.querySelector('.watch-shop')")
        assert ev("""()=>{
          const s=__G.survival,t=s.time;
          __sim(5);return t===s.time&&s.net.count===1&&!document.querySelector('.watch-radio').hidden;
        }""")
        assert pg.locator('[data-watch-key]').count() == 15
        for key,price in [('0','1800'),('J','120'),('K','640')]:
            assert pg.locator(f'[data-watch-key="{key}"] .watch-cost b').inner_text() == price
        pg.keyboard.press('3')
        assert ev("__G.survival.armor===80&&__G.survival.money===40")
        pg.keyboard.press('3')
        pg.keyboard.press('7')
        assert ev("__G.survival.money===40")
        for code,key in [('Tab','1'),('ArrowRight','6'),('ArrowDown','L'),('ArrowDown','K'),
                         ('ArrowRight','8'),('ArrowLeft','K'),('Shift+Tab','L')]:
            pg.keyboard.press(code)
            focus=ev('document.activeElement.dataset.watchKey')
            assert focus==key,(code,key,focus)
        shop_issues=[]
        for w,h in [(1280,720),(800,450),(640,360),(390,844),(320,568),(480,270)]:
            pg.set_viewport_size(dict(width=w,height=h))
            frame(pg,1)
            capture(f'shop-{w}')
            bounds = ev("""() => {
              const shop=document.querySelector('.watch-shop'), box=shop.getBoundingClientRect();
              const back=shop.querySelector('[data-a=resume]').getBoundingClientRect();
              return [box.left,innerWidth-box.right,box.top,innerHeight-box.bottom,
                      innerHeight-back.bottom,back.top,shop.clientWidth-shop.scrollWidth];
            }""")
            assert min(bounds) >= -1, (w,h,bounds)
            # A grid can fit its viewport while each item's description
            # overlaps the next row. Validate the actual label boxes too.
            dx,dy,clipped = ev("""() => {
              const list=document.querySelector('.watch-items'),clipped=[];
              for(const b of list.querySelectorAll('button')){
                const box=b.getBoundingClientRect();
                if([...b.querySelectorAll('kbd,b,em,small')].some(t=>{
                  const r=t.getBoundingClientRect();
                  return r.width && (r.left<box.left-1||r.right>box.right+1||r.top<box.top-1||r.bottom>box.bottom+1);
                }))clipped.push(b.dataset.watchKey);
              }
              return [list.scrollWidth-list.clientWidth,list.scrollHeight-list.clientHeight,clipped];
            }""")
            must_fit=w>=640 or (w>=390 and h>=800)
            if dx>1 or (must_fit and dy>1) or clipped:
                shop_issues.append((w,h,dx,dy,clipped))
                print('FAIL shop dimensions or overlapping labels',shop_issues[-1],flush=True)
            if not must_fit:
                last=pg.locator('[data-watch-key="0"]')
                last.scroll_into_view_if_needed()
                assert last.evaluate("""b=>{
                  const r=b.getBoundingClientRect();
                  return b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
                }"""),(w,h,'last item unreachable')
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
        print('PASS fifteen-item shop, keyboard navigation, radio pause, armor, first wave and payouts',flush=True)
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
        assert ev("""()=>{
          pressWatch('Enter');
          const s=__G.survival, car=s.hostiles.active[0];
          return s.wave===2&&car?.kind==='suv'&&car.group.parent&&car.collider&&
            car.pax.length>=3&&car.driver===car.pax[0]&&s.hostiles.targets.includes(car.target)&&
            car.pax.every(e=>e.ride?.v===car&&e.h.sit&&s.live.has(e.watch.id));
        }""")
        ev("""__sim(3,.05); pressWatch('Digit6'); pressWatch('Digit7');
          pressWatch('Digit5'); __sim(.6,.05);""")
        assert ev("""__G.mates.length===2&&__G.survival.wing.jetActive&&__G.survival.wing.heloActive&&
          __G.survival.cool[5]>0&&__G.survival.cool[7]===0&&
          !__G.survival.stock[5]&&!__G.survival.stock[7]&&
          __G.survival.transports.length===1&&!__G.survival.stock[6]""")
        pg.keyboard.press('Escape')
        assert ev("__G.paused && !!document.querySelector('.menu.pause')")
        assert ev("""()=>{
          const s=__G.survival,t=s.time,c=s.cool[5],p=s.wing.helo.pos.clone();
          __sim(1);
          return s.time===t&&c===s.cool[5]&&p.equals(s.wing.helo.pos);
        }""")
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
          !document.querySelector('.watch-status,.watch-radio')&&!__G.scene.getObjectByName('radar • air support')&&
          __p5().S.cover.every(c=>!c.used)&&!__p5().S.powered&&!__p5().S.root.visible&&
          JSON.stringify(oldLight)===JSON.stringify(readLight())&&localStorage.getItem('tiema_ck')==='6'""")
        result=ev("""()=> {
          __begin(90); __P.god=true; pressWatch('Enter'); __sim(1.65,.05);
          const s=__G.survival;
          s.stock[6]=s.stock[7]=true;
          pressWatch('Digit6'); pressWatch('Digit7');
          const posts=__G.enemies.map(e=>e.spot).filter(Boolean);
          const occupied=posts.some(c=>c.post&&c.used)&&!!s.approaches;
          const active=__G.mates.length===2&&s.wing.heloActive;
          __G.leavePart5();
          return [occupied,posts.every(c=>!c.used),!s.approaches,active,!__G.survival,!__G.mates.length,!__G.enemies.length,!s.live.size,
            __p5().S.cover.every(c=>!c.used),!__G.scene.getObjectByName('radar • air support'),
            __G.onPlayerDeath===oldDeath,__G.stats===oldStats,localStorage.getItem('tiema_ck')==='6'];
        }""")
        assert all(result),result
        print('PASS direct station teardown during a live support engagement',flush=True)
        # Isolate the shop/flight contract. Real cameras, weapons and aircraft
        # are exercised by the sortie tests. Never step the renderer with a stub.
        ev("__begin(90); __G.survival.money=4000")
        # A real keypress cannot open the shop while level resources are staging.
        frame(pg)
        pg.keyboard.press('b')
        assert ev("__G.survival.shopping&&__G.paused")
        pg.keyboard.press('8')
        pg.keyboard.press('Numpad9')
        pg.keyboard.press('0')
        assert ev("__G.survival.money===400&&[8,9,10].every(n=>__G.survival.stock[n])")
        assert ev("document.querySelector('.watch-note').textContent.includes('0')")
        pg.keyboard.press('b')
        result=ev("""()=>{
          const s=__G.survival, old=__G.launchSortie, passed=[];
          const tick=(code,dt=.03)=>{
            if(code)__input.pressed.add(code);
            __G.levelUpdate(dt,dt);
            __input.pressed.clear();
          };
          try {
            __G.launchSortie=()=>false;
            tick('Digit8');
            passed.push(s.stock[8]&&!s.cool[8]&&s.phase==='prepare');
            const aircraft=[];
            __G.launchSortie=(run,id)=>{
              aircraft.push(id);
              const recall=run.takeWatch(45);
              __G.sortie={stop(){recall();__G.sortie=null;}};
              return true;
            };
            tick('Digit8');tick();
            passed.push(!s.stock[8]&&s.cool[8]>0&&s.phase==='combat'&&__G.mates.length===2);
            passed.push(document.querySelector('.watch-status').hidden);
            const before=__WP.clay;
            s.stock[6]=true;
            s.ui.openShop();
            tick('Digit4');tick('Digit6');tick('Digit0');
            passed.push(!s.shopping&&!__G.paused&&s.stock[6]&&s.stock[10]&&__WP.clay===before);
            for(let i=0;i<150&&!s.cleared;i++){
              for(const e of __G.enemies)s.strike(e.h.pos.clone(),5,5000);
              tick(null,.08);
            }
            passed.push(s.cleared===1&&s.supportKills===5&&s.timer<=3&&!!__G.sortie);
            for(let i=0;i<45;i++)tick(null,.08);
            passed.push(s.wave===2&&s.phase==='combat');
            __G.sortie.stop();tick('Digit6');
            passed.push(__G.mates.length===4&&!document.querySelector('.watch-status').hidden);
            tick('Numpad9');
            passed.push(__G.mates.length===4);
            __G.sortie.stop();tick('Digit0');
            passed.push(aircraft.join(',')==='8,9,10'&&__G.mates.length===4);
            __G.leavePart5();
            passed.push(!__G.sortie&&!__G.survival&&!__G.mates.length);
          }finally{
            __G.sortie?.stop();__G.launchSortie=old;
          }
          return passed;
        }""")
        assert all(result),result
        print('PASS 8 / 9 / 0 store, launch refusal, control handoff, continued waves, recall and teardown',flush=True)
        check_roof(ev)
        frame(pg)
        assert ev("""!__G.survival&&__D.ck===5&&__D.p5.ph==='defend'&&__p5().S.root.visible&&
          !document.querySelector('.watch-status,.watch-radio')&&__G.onPlayerDeath===oldDeath""")
        print('PASS death, retry, best record, title and clean handoff to campaign',flush=True)
        ev("__begin(90); goRoof()")
        assert ev('emptyRoof()')

        # A real dismount hands the live vehicle ticket to its driver. The
        # vehicle kill path, including mounted troops, is checked below.
        convoy=ev("""()=>{
          __begin(90);__P.god=true;pressWatch('Enter');__sim(6.8,.05);__killAll();__sim(.1);
          pressWatch('Enter');
          const s=__G.survival,car=s.hostiles.active[0],crew=[...car.pax],start=car.pos.clone();
          __sim(2,.05);
          const moved=start.distanceTo(car.pos)>10;
          for(let i=0;i<210&&crew.some(e=>e.ride);i++)__sim(.1,.05);
          window.watchCar=car;
          return [moved,car.state==='parked',!s.hostiles.active.includes(car),s.live.has(car.id),
            crew.length>=3&&crew.every(e=>e.h.alive&&e.active&&!e.ride&&!e.h.sit&&__G.enemies.includes(e))];
        }""")
        assert all(convoy),convoy
        if '--images' in sys.argv:
            ev("""__P.pos.copy(watchCar.pos);__P.pos.x+=6.4;__P.pos.z+=5.7;__P.pos.y=0;
              __P.yaw=Math.atan2(6.4,5.7);__P.pitch=-.09;__sim(.18,.03)""")
            capture('enemy-suv')
        convoy=ev("""()=>{
          const s=__G.survival,car=window.watchCar;
          delete window.watchCar;
          __G.leavePart5();
          return [!car.group.parent,!car.collider,!s.hostiles.active.length,!s.hostiles.targets.length];
        }""")
        assert all(convoy),convoy
        print('PASS enemy SUV drives in, unloads its crew, hands the ticket to the driver and cleans up',flush=True)

        ev("""__begin(90);__P.god=true;__G.survival.money=3500;__G.survival.timer=150;
          window.atWatch=(x,z,yaw=0,pitch=-.38)=>{
            __P.pos.set(x,0,z);__P.yaw=yaw;__P.pitch=pitch;__sim(.18,.02);
          };
          window.holdWatch=(code,dt)=>{__input.down.add(code);__input.pressed.add(code);__sim(dt,.02);};
          window.releaseWatch=code=>{__input.down.delete(code);__sim(.1,.02);};
          atWatch(12,-16.48)""")
        frame(pg)
        pg.keyboard.press('b')
        assert ev("__G.survival.shopping&&__G.paused")
        for key in ('7','j','k'):
            pg.keyboard.press(key)
        assert ev("__G.survival.money===1840&&[7,11,12].every(id=>__G.survival.stock[id])")
        pg.keyboard.press('b')
        ev("holdWatch('KeyJ',.65);pressWatch('Digit7')")
        assert ev("""__G.survival.building?.valid&&__G.survival.building.u>.1&&
          __G.survival.stock[7]&&!__G.survival.wing.heloActive""")
        ev("releaseWatch('KeyJ')")
        assert ev("""!__G.survival.building&&__G.survival.stock[11]&&
          !__G.survival.covers?.length&&!__G.survival.dug?.length""")
        ev("holdWatch('KeyJ',1.56);releaseWatch('KeyJ');__P.pitch=-1.12;__sim(.34,.02)")
        assert ev("""!__G.survival.stock[11]&&__G.survival.dug.length===1&&
          __G.survival.covers[0].pit===__G.survival.dug[0]&&__G.survival.earth.mesh.parent&&
          Math.abs(__P.pos.y+.46)<.01""")
        capture('foxhole')
        ev("atWatch(-14,-19.48,0,-.24);holdWatch('KeyK',1.95);releaseWatch('KeyK')")
        assert ev("""!__G.survival.stock[12]&&__G.survival.sentries.length===1&&
          __G.survival.sentries[0].box.enabled""")
        ev("atWatch(-16,-19,-.49,-.14);pressWatch('Enter');__sim(6.9,.05)")
        assert ev("__G.survival.sentries[0].fired>0")
        capture('sentry')
        ev("__killAll();__sim(.1);__G.survival.timer=150")
        assert ev("__G.survival.phase==='prepare'&&__G.survival.cleared===1")
        print('PASS J release, retained support, excavated terrain and K autonomous sentry fire',flush=True)

        assert ev("""()=>{
          pressWatch('Digit7');
          const s=__G.survival,escort=window.oldEscort=s.wing.helo,from=escort.pos.clone();
          __sim(74,.05);
          return s.phase==='prepare'&&s.wing.helo===escort&&escort.alive&&
            escort.hp===escort.maxHp&&escort.maxHp===1600&&escort.pos.distanceTo(from)>10&&
            escort.hurt(.25*escort.maxHp);
        }""")
        ev("""()=>{
          const p=oldEscort.pos,eye=__P.eye;
          __P.yaw=Math.atan2(eye.x-p.x,eye.z-p.z);
          __P.pitch=Math.atan2(p.y-eye.y,Math.hypot(eye.x-p.x,eye.z-p.z));
          __sim(.15);
        }""")
        assert '75%' in pg.locator('.watch-quick div:nth-child(3) span').inner_text()
        capture('escort')
        money=ev('__G.survival.money')
        pg.keyboard.press('b')
        pg.keyboard.press('7')
        pg.keyboard.press('b')
        assert ev("__G.survival.money")==money and ev("!__G.survival.stock[7]")
        assert ev("""()=>{
          const s=__G.survival;
          oldEscort.hurt(5000);__sim(.1);
          const warn=document.querySelector('.watch-warning'),prep=document.querySelector('.watch-break');
          if(!warn?.textContent.includes('直升机'))return false;
          const a=warn.getBoundingClientRect(),b=prep.getBoundingClientRect();
          return !oldEscort.alive&&!s.wing.helo&&s.wing.heloActive&&a.width>0&&
            (!b.height||b.bottom<=a.top||b.top>=a.bottom);
        }""")
        capture('escort-down')
        ev("__sim(8,.05)")
        assert ev("""!__G.survival.wing.heloActive&&!document.querySelector('.watch-warning')&&
          document.querySelector('.watch-break').getBoundingClientRect().height>0""")
        pg.keyboard.press('b')
        pg.keyboard.press('7')
        pg.keyboard.press('b')
        assert ev("__G.survival.money")==money-900
        assert ev("""()=>{
          pressWatch('Digit7');
          const s=__G.survival, replacement=s.wing.helo,patch=s.earth.mesh,post=s.sentries[0];
          if(replacement===oldEscort||oldEscort.hurt(100)||!replacement?.alive||replacement.hp!==1600)return false;
          delete window.oldEscort;
          __begin(90);
          return !s.earth&&!patch.parent&&!post.group.parent&&!post.box.enabled&&!replacement.alive&&
            !__G.scene.getObjectByName('Watch sandbags')&&!__G.survival.dug?.length&&__G.groundFn(12,-16.48)===0;
        }""")
        print('PASS escort persists for 74 s, damage HUD, duplicate refusal, crash, replacement and restart',flush=True)

        if '--endurance' in sys.argv or '--images' in sys.argv:
            ev("""__begin(90); __P.god=true; __P.pos.set(1.5,4.3,-3.1);__P.yaw=0;__P.pitch=.38;
              __G.survival.money=3000;__sim(.1)""")
            frame(pg)
            pg.keyboard.press('b')
            assert ev("__G.survival.shopping&&__G.paused")
            for _ in range(4):
                pg.keyboard.press('6')
            assert ev("__G.survival.stock[6]===6&&__G.survival.money===1380")
            pg.keyboard.press('b')
            ev("pressWatch('Digit6'); pressWatch('Digit6'); pressWatch('Digit6'); __sim(4.5,.04)")
            assert ev("""__G.survival.squad.length===6&&__G.mates.length===6&&
              __G.survival.transports.map(t=>t.type).join(',')==='heli,bike,suv'&&
              __G.survival.squad.map(m=>m.transport).join(',')==='heli,heli,bike,bike,suv,suv'&&
              __G.survival.squad.filter(m=>m.duty==='rope').length===2&&
              __G.survival.squad.filter(m=>m.duty==='riding'&&m.h.sit).length===4&&
              document.querySelectorAll('.watch-soldier:not([hidden])').length===6""")
            capture('ropes')
            if '--images' in sys.argv:
                ev("__P.pitch=-.24;__sim(.15,.03)")
                capture('arrivals')
            assert ev("""()=>{
              const s=__G.survival,original=[...s.squad],recall=s.takeWatch(45);
              if(typeof recall!=='function'||s.squad.length!==6||__G.mates.length!==6)return false;
              recall();
              return !s.relief&&s.squad.length===6&&original.every(m=>s.squad.includes(m));
            }""")
            ev("""window.watchDrill=seconds=>{
              for(let i=0;i<seconds*10;i++){
                __G.survival.timer=8;__sim(.1,.05);
              }
            };watchDrill(12);__P.pos.set(0,4.3,-4.4);__P.pitch=-.62;__sim(.2,.04)""")
            assert ev("""__G.survival.squad.every(m=>m.h.alive&&!m.h.invuln&&!m.h.sit&&!m.h.noCrowd&&
                (m.goal||m.work)&&(!m.h.grips||m.duty==='build'))&&
              __G.survival.parked.length===2&&__G.survival.parked.every(v=>v.collider&&v.group.parent)&&
              !__G.survival.transports.length&&!__G.scene.getObjectByName('Watch transport')""")
            capture('squad')
            if '--images' in sys.argv:
                # Use a low view from the open road, framing the nearest
                # pair at their chosen posts without moving either soldier.
                ev("""()=>{
                    __P.pos.set(0,0,-11.85);
                    const posts=__G.survival.squad.map(m=>m.h.pos).filter(p=>p.z < -5.3)
                        .sort((a,b)=>a.distanceTo(__P.pos)-b.distanceTo(__P.pos));
                    const a=posts[0],b=posts.find(p=>p!==a&&p.distanceTo(a)<4.6);
                    const focus=a.clone().lerp(b||a,.36);
                    __P.yaw=Math.atan2(-focus.x,__P.pos.z-focus.z);
                    __P.pitch=-.17;__sim(.24,.04);
                }""")
                capture('squad-ground')
                ev("__P.pos.set(0,4.3,-4.4);__P.yaw=0;__P.pitch=-.62;__sim(.12,.04)")
            assert ev("""()=>{watchDrill(12);
              return __G.survival.covers?.some(c=>!c.dead&&c.box.enabled&&c.owner==='squad'&&c.amount===1);
            }""")
            wound=ev("""()=>{
              const m=__G.survival.squad.find(m=>m.h.pos.z< -5.3);
              if(!m)return ['no exterior guard'];
              m.h.hurt(78,null,'torso',2,{bullet:true});
              let door=false;
              for(let i=0;i<270&&m.duty!=='shelter';i++){
                watchDrill(.1);
                if(Math.abs(m.h.pos.x)<1&&Math.abs(m.h.pos.z-4.8)<.52)door=true;
              }
              const hud=document.querySelectorAll('.watch-soldier')[m.squadId-1];
              const result=[door,m.duty,m.h.hp,hud.classList.contains('wounded'),hud.querySelector('strong').textContent];
              let rested=false;
              for(let i=0;i<200&&m.wounded;i++){
                watchDrill(.1);
                if(m.duty==='recover'&&m.h.hp>22&&m.h.hp<82)rested=true;
              }
              // updateAI finishes treatment after the current HUD pass.
              // Sample the next rendered health and duty, not the old frame.
              watchDrill(.1);
              result.push(rested,!m.wounded&&m.h.hp>=82&&m.h.alive,!hud.classList.contains('wounded'));
              m.h.hurt(500,null,'torso',2,{bullet:true});watchDrill(.2);
              return result;
            }""")
            assert wound==[True,'shelter',22,True,'22',True,True,True],wound
            assert ev("__G.survival.squad.length===5&&__G.mates.length===5")
            pg.keyboard.press('b')
            assert pg.locator('[data-watch-key="6"] .watch-cost b').inner_text()=='270'
            pg.keyboard.press('6')
            pg.keyboard.press('b')
            ev("pressWatch('Digit6')")
            assert ev("""__G.survival.squad.length===6&&__G.survival.money===1110&&
              __G.survival.transports[0]?.type==='heli'&&__G.survival.squad.filter(m=>m.duty==='aboard').length===1""")
            ev("__G.leavePart5()")
            assert ev("""!__G.scene.getObjectByName('Watch transport')&&
              !__G.scene.getObjectByName('Rope floodlights')&&!__G.scene.getObjectByName('Watch sandbags')&&
              !__G.scene.getObjectByName('Watch bike')&&!__G.scene.getObjectByName('Watch suv')&&
              !__G.mates.length&&!__G.survival""")
            print('PASS six seats by helicopter, motorbike and SUV, fortifying, doorway retreat, recovery, replacement and teardown',flush=True)
        if '--endurance' in sys.argv:
            ev("__begin(90); __P.god=true")
            frame(pg)
            ev("""__sim(.18); __P.pos.set(1.8,.15,3.8); pressWatch('KeyF'); __sim(.7);
            __WP.st.pkm.reserve=0; __P.pos.set(-3.9,.15,3.2); pressWatch('KeyF'); pressWatch('KeyF');""")
            assert ev("__WP.prim==='pkm'&&__WP.st.pkm.reserve===100")
            ev("__P.pos.set(1.5,4.3,-2.95); pressWatch('KeyF')")
            assert ev('emptyRoof()')
            print('PASS rack, limited free ammo and unobstructed roof',flush=True)
            # Defend from the bare roof for six waves, then return inside.
            vehicles=[]
            for wave in range(1,13):
                if wave==7:
                    assert ev('emptyRoof()&&__G.pickups.every(k=>!k.h.removed)')
                    ev("__P.pos.set(-.38,.15,-3.38); __sim(.1)")
                metrics=ev("""() => {
                  const s=__G.survival,plan=s.plan,before=s.money;
                  const expected=plan.units.reduce((sum,u)=>sum+u.bounty,plan.bonus);
                  const planned=plan.units.filter(u=>u.vehicle).map(u=>u.role),seen=[];
                  pressWatch('Enter');
                  let actors=0, enemies=0, drops=0, peak=0, i=0;
                  const wave=s.wave;
                  while(s.phase==='combat' && i++<180) {
                    __sim(.7,.05); actors=Math.max(actors,__G.humans.length);
                    enemies=Math.max(enemies,__G.enemies.length);
                    drops=Math.max(drops,__G.pickups.length);
                    peak=Math.max(peak,s.live.size);
                    // The driver shares the vehicle's ticket. Resolve the
                    // hull before __killAll() can force a driver dismount.
                    for(const v of [...s.hostiles.active]){
                      if(!v.group.parent||!v.collider||!s.live.has(v.id)||!s.hostiles.targets.includes(v.target))
                        throw Error('untracked '+v.kind+' '+v.id);
                      seen.push(v.kind);
                      const point=v.target.h.pos.clone(),rocket={projectile:{},point};
                      const hit=round=>v.hurt(v.air?1700:1500,null,'body',0,round);
                      hit(rocket);
                      if(v.kind==='btr'||v.air){
                        hit(rocket);
                        if(v.hp!==(v.air?1100:4500)||(!v.air&&v.impacts!==1))
                          throw Error(v.kind+' incorrect damage for one rocket: '+v.hp);
                        for(let left=v.air?1:3;left>0;left--){
                          hit({projectile:{},point});
                          if(left>1&&!v.active)throw Error('early BTR kill');
                        }
                      }
                      if(v.active||v.hp>0||s.live.has(v.id)||s.hostiles.targets.includes(v.target))
                        throw Error('wreck still active '+v.kind+' '+v.id);
                      const cash=s.money;
                      if(hit({projectile:{},point})||s.money!==cash)throw Error('duplicate vehicle payout');
                    }
                    __killAll(); __sim(.06,.03);
                  }
                  return {wave,cleared:s.cleared,actors,enemies,drops,kills:s.kills,serial:s.serial,
                          campaign:__D.p5,state:__G.state,start:s.money-s.earned+s.spent,
                          peak,limit:plan.cap,planned,seen,earned:s.money-before,expected,
                          waveKills:s.waveKills,units:plan.units.length};
                }""")
                assert metrics['wave']==metrics['cleared']==wave,metrics
                assert metrics['actors']<=26 and metrics['enemies']<=16 and metrics['drops']<=26,metrics
                assert metrics['campaign'] is None and metrics['state']=='play' and metrics['start']==200,metrics
                assert metrics['kills']==metrics['serial'] and metrics['waveKills']==metrics['units'],metrics
                assert metrics['peak']<=metrics['limit'] and metrics['planned']==metrics['seen'],metrics
                assert metrics['earned']==metrics['expected'],metrics
                vehicles.extend(metrics['seen'])
            assert set(vehicles)=={'suv','truck','btr','hind'},vehicles
            print('PASS twelve full rounds,',metrics['kills'],'kills including',len(vehicles),'vehicles, exact payouts',flush=True)
            ev("__P.pos.set(0,0,53); __sim(8,.05)")
            assert ev("__G.survival.outside>7 && __G.state==='play'")
            ev("__P.pos.set(-.38,.15,-3.38); __sim(.1)")
            assert ev("__G.survival.outside===0")
            ev("__P.pos.set(0,0,53); __sim(12,.05)")
            assert ev("__G.state==='fail'&&document.querySelector('.watch-report h2').textContent==='阵地失守'")
            assert ev("JSON.parse(localStorage.getItem('tiema_survival_best')).wave===12")
            print('PASS return to zone cancels the warning, leaving the zone ends the run',flush=True)
        assert not shop_issues,('shop overflow or clipped labels (width,height,dx,dy,keys)',shop_issues)


if __name__ == '__main__':
    main()
