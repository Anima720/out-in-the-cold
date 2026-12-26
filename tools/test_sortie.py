"""Browser exercise of the real 8/9/0 support controllers. Run after node build.mjs."""
import sys
from qa_browser import game,frame
from runtime import SHOTS


def main():
    with game(1280,720,'q=medium&profile=1') as (pg,ev):
        def capture(label):
            frame(pg)
            if '--images' in sys.argv:
                pg.screenshot(path=str(SHOTS/('operator-'+label+'.png')))

        def launch(mode,skip=True):
            ev("""__begin(90);__sim(.15);
              window.s=__G.survival;s.money=4000;
              window.tapKey=(k,d=.045)=>{
                __input.pressed.add(k);__input.down.add(k);__sim(d);__input.down.delete(k);__sim(.025)
              };
              window.fire=d=>{__input.lmb=__input.lmbPressed=true;__sim(d);__input.lmb=false;__sim(.03)};
              window.saved={pos:__P.pos.clone(),health:__P.health,hidden:__WP.hidden,shield:__P.shield,
                 near:__G.camera.near,far:__G.camera.far,ammo:__WP.ammo,filter:__G.renderer.domElement.style.filter,
                 snow:__profile.W.snow.visible};
            """)
            frame(pg,3)
            pg.keyboard.press('b')
            button=pg.locator(f'[data-watch-key="{mode%10}"]')
            price=[600,1200,1800][mode-8]
            assert button.locator('.watch-cost b').inner_text()==str(price)
            button.click()
            pg.keyboard.press('b')
            assert ev(f's.stock[{mode}]&&s.money==={4000-price}&&!s.shopping')
            ev(f"tapKey('Digit{mode%10}');__sim(.45);window.f=__G.sortie.f;void 0;")
            assert ev("""f.phase==='enter'&&f.left===f.duration&&f.time===0&&f.transition>0&&
                 !!document.querySelector('.watch-transfer:not([hidden])')&&s.net.last==='W_TRANSFER'""")
            assert ev("s.squad.length===2&&s.transports.length===1&&s.squad.every(m=>m.duty==='aboard')")
            if skip:
                ev("tapKey('Space');__sim(1.45);")
            else:
                ev("__sim(1.13);")
                capture('climb')
                ev("__sim(1.83);")
                assert ev("f.phase==='enter'&&f.time===0&&!f.shots.length")
                ev("__sim(1.63);")
            assert ev("f.phase==='active'&&f.time>1.35&&f.time<1.65&&!f.shots.length")
            assert ev("""f.mode===%d&&f.duration===%d&&s.relief&&!__P.enabled&&__P.shield&&__WP.hidden&&
              !__P.god&&!s.stock[f.mode]&&s.cool[f.mode]>0&&s.phase==='combat'&&s.live.size>0&&
              s.squad.length===2&&s.squad.every(m=>m.h.alive)&&
              !__G.launchSortie(s,9)&&!!document.querySelector('.sortie-ui')"""%(mode,[20,45,40][mode-8]))
            pg.keyboard.press('b')
            assert ev('!s.shopping&&!__G.paused')

        def returned(skip=True):
            assert ev("f.phase==='return'&&!!__G.sortie&&__P.shield&&!__P.enabled&&!!s.relief")
            if skip:
                ev("tapKey('Space');")
            else:
                ev("__sim(1.52);")
                capture('descent')
                assert ev("f.phase==='return'&&f.time===f.duration&&f.transition>.5")
                ev("__sim(1.1);")
            frame(pg)
            check=ev("""[!__G.sortie,!s.relief,__P.enabled,__P.shield===saved.shield,__WP.hidden===saved.hidden,
                __P.health===saved.health,__P.pos.distanceTo(saved.pos)<.16,__WP.ammo===saved.ammo,
                __G.camera.near===saved.near,__G.camera.far===saved.far,
                __G.renderer.domElement.style.filter===saved.filter,__profile.W.snow.visible===saved.snow,
                !__input.lmb&&!__input.rmb&&!__input.down.size,!document.querySelector('.sortie-ui'),!document.querySelector('.watch-transfer'),
                !__G.scene.getObjectByName('Operator flight'),!__G.hud.root.classList.contains('airborne')]""")
            assert all(check),check

        launch(8)
        ev("tapKey('KeyE',.47);window.runAngle=f.runAxis;__sim(.11)")
        assert ev(".54<runAngle&&runAngle<.64&&Math.abs(runAngle-f.runAxis)<1e-6")
        ev("""window.e=__G.enemies.find(e=>e.h.alive);f.focus.copy(e.h.pos);__sim(.04);fire(.075)""")
        assert ev('f.shots.length===3&&f.ammo[0]===2&&f.hits===0&&s.kills===0')
        assert ev("""()=>{
          const delta=f.shots[2].to.clone().sub(f.shots[0].to);
          return Math.abs(Math.atan2(delta.x,-delta.z)-runAngle)<.0001&&
                 Math.abs(Math.hypot(delta.x,delta.z)-19.4)<.0001;
        }""")
        capture('salvo')
        ev("__sim(1.7)")
        assert ev('f.hits>=1&&f.kills>=1&&s.supportKills>=1&&f.shots.length===0')
        before=ev('f.focus.toArray()')
        ev("__input.mdx=88;__input.mdy=-57;__sim(.025);__input.rmb=true;tapKey('KeyH');__sim(.3)")
        capture('designate')
        assert ev('f.zoom<.55&&f.infrared&&__profile.PP.film.uniforms.uThermal.value===1')
        assert ev('__G.renderer.domElement.style.filter===saved.filter')
        ev("tapKey('KeyH')")
        frame(pg)
        assert ev('!f.infrared&&__profile.PP.film.uniforms.uThermal.value===0')
        ev("tapKey('KeyH')")
        frame(pg)
        assert ev('f.infrared&&__profile.PP.film.uniforms.uThermal.value===1')
        assert ev('f.focus.toArray()')!=before
        pg.keyboard.press('Escape')
        assert ev('__G.paused&&!!document.querySelector(".menu.pause")')
        assert ev('()=>{const t=f.left,run=s.time;__sim(2);return f.left===t&&s.time===run}')
        pg.locator('.menu.pause [data-a=resume]').click()
        pg.wait_for_function('!__input.waiting')
        if ev('__G.paused&&__input.lockFailed'):
            pg.locator('[data-a=keylook]').click()
        ev("""tapKey('KeyF',.25);if(!__G.sortie)throw Error('short tap exited');tapKey('KeyF',.73);""")
        returned()
        print('PASS guided strike, delayed impacts, bounties, IR, zoom, pause and early return',flush=True)

        launch(9,skip=False)
        capture('pilot')
        ev("""__input.down.add('KeyR');__sim(.85);fire(1.05);tapKey('Digit2');fire(.56);__sim(.7)""")
        capture('rockets')
        stats=ev('[f.hits,f.kills,f.ammo,f.alt,f.time,f.range,s.live.size,f.sight.toArray()]')
        print('pilot pass',stats,flush=True)
        assert stats[0]>=1 and stats[1]>=1 and stats[2][0]<560 and stats[2][1]<18,stats
        ev("""tapKey('Digit3');fire(.06);window.drop=f.shots.find(q=>q.kind==='bomb');void 0;""")
        assert ev("f.ammo[2]===5&&drop&&drop.duration>1")
        capture('bomb')
        ev("__sim(7,.033)")
        assert ev("f.extend&&f.alt>85&&!f.shots.length")
        ev("__sim(6,.033)")
        capture('attack')
        assert ev("!f.extend&&f.left>20&&s.squad.length<=6&&s.squad.every(m=>m.duty!=='aboard')")
        ev("""__input.down.delete('KeyR');window.last=f.heading;window.power=f.throttle;
          __input.down.add('KeyW');tapKey('KeyD',.75);__input.down.delete('KeyW');
          __input.rmb=true;__sim(.3)""")
        assert ev("f.throttle>power&&Math.abs(f.heading-last)>8&&f.zoom<.73")
        ev("__sim(f.left-.09,.04)")
        assert ev("!!__G.sortie&&f.left>.01&&f.time>44.87&&__P.alive&&!__P.god")
        ev("__sim(.1,.016)")
        assert ev("Math.abs(f.time-45)<.001")
        returned(skip=False)
        print('PASS piloting, gun and rockets on target, bomb release, climbing turn and timed 45 s handoff',flush=True)

        launch(10)
        ev("""fire(.32);tapKey('Digit2');fire(.08);tapKey('Digit3');
          f.focus.copy(__G.enemies.find(e=>e.h.alive).h.pos);__sim(.04);fire(.08);""")
        capture('gunship')
        assert ev("""()=>{
          const shell=f.shots.find(q=>q.kind==='shell'),cam=__G.camera;
          if(!shell||shell.mesh.scale.x>=.18)return false;
          const depth=shell.mesh.position.distanceTo(cam.position);
          const px=shell.mesh.scale.x*innerHeight/(depth*Math.tan(cam.fov*Math.PI/360));
          return px<3.2;
        }""")
        assert ev("""f.ammo[0]<350&&f.ammo[1]===62&&f.ammo[2]===12&&f.infrared&&
          f.shots.some(q=>q.kind==='shell')&&__profile.PP.film.uniforms.uThermal.value===1""")
        ev("__sim(.84);__input.wheel=1;__sim(.021)")
        assert ev("f.weapon===0&&f.kills>=1&&f.hits>=1")
        ev("__begin(4);__sim(.4)")
        frame(pg)
        assert ev("""!__G.survival&&!__G.sortie&&!document.querySelector('.watch-radio')&&__D.ck===4&&!document.querySelector('.sortie-ui')&&
          __profile.PP.film.uniforms.uThermal.value===0&&!__G.renderer.domElement.style.filter&&!__G.scene.getObjectByName('Watch transport')&&
          !__G.scene.getObjectByName('Operator flight')&&__P.enabled&&!__WP.hidden""")
        print('PASS 25/40/105 mm rounds, wheel change, ground kills and direct campaign handoff',flush=True)
        ev("""__begin(90);__sim(.17);window.s=__G.survival;
          s.stock[8]=true;
          window.live=__wpn.throwNade(__P.pos.clone().add(new __THREE.Vector3(0,.07,-1.1)),new __THREE.Vector3(),'enemy');
          live.fuse=1.85;__sim(.07);__input.down.add('KeyG');__input.pressed.add('KeyG');__sim(.11);
          tapKey('Digit8');""")
        assert ev("live.held&&s.stock[8]&&!s.cool[8]&&!__G.sortie&&!__G.launchSortie(s,8)")
        ev("__input.down.delete('KeyG');__sim(.85)")
        assert ev("!live.held&&__P.alive&&__WP.throwT<0")
        print('PASS no air handoff while returning a live grenade',flush=True)
        launch(8)
        ev("""f.focus.copy(__G.enemies.find(e=>e.h.alive).h.pos);__sim(.023);fire(.055);tapKey('KeyF',.72)""")
        assert ev("f.phase==='return'")
        assert ev("s.incoming.length===3&&!s.supportKills&&s.incoming.every(q=>q.left>.38&&!q.mesh)")
        returned()
        ev("__sim(.19)")
        assert ev('s.incoming.length===3&&!s.supportKills')
        ev("__sim(.8)")
        assert ev("s.incoming.length===0&&s.supportKills>=1")
        print('PASS recalled support resolves airborne munitions only when due',flush=True)
        launch(9)
        ev("tapKey('Digit3');fire(.061)")
        assert ev('!f.inside&&f.ammo[2]===6&&!f.shots.length')
        print('PASS no bomb consumed outside the exercise area',flush=True)
        pg.keyboard.press('Escape')
        pg.locator('.menu.pause [data-a=home]').click()
        frame(pg)
        assert ev("""__G.state==='title'&&!__G.sortie&&!__G.survival&&!__G.renderer.domElement.style.filter&&
           !document.querySelector('.sortie-ui')&&!__G.scene.getObjectByName('Operator flight')""")
        print('PASS title cleanup while the cockpit is paused',flush=True)


if __name__=='__main__':
    main()
