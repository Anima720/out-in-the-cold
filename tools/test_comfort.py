"""Check camera profiles in the real menus and sample gameplay at 60 Hz."""
from qa_browser import frame, game


def main():
    with game(width=1280, height=720, params='q=medium&god=1') as (pg, ev):
        def profile(mode, shake, focus, dot):
            for key, options, active in [('motion', ('steady', 'classic'), mode), ('dot', (0, 1), dot)]:
                for name in options:
                    pressed = pg.locator(f'[data-{key}="{name}"]').get_attribute('aria-pressed')
                    assert pressed == str(name == active).lower(), (key, active, name, pressed)
            values = [int(pg.locator(f'[data-pref={k}]').input_value()) for k in ('shake', 'focus')]
            assert values == [shake, focus], (mode, values)

        def adjust(shake, focus):
            pg.locator('[data-pref=shake]').fill(str(shake))
            pg.locator('[data-pref=focus]').fill(str(focus))

        def anchor(visible):
            # Playwright's :visible also matches elements with zero opacity.
            pg.wait_for_function("""expected => {
              const el = document.querySelector('.aim-anchor');
              return el && el.checkVisibility({checkOpacity:true, checkVisibilityCSS:true}) === expected;
            }""", arg=visible, timeout=15000)

        pg.click('[data-p=set]')
        profile('steady', 0, 25, 1)
        adjust(10, 40)
        pg.click('[data-dot="0"]')
        pg.click('[data-motion=classic]')
        profile('classic', 75, 85, 0)
        adjust(60, 65)
        pg.click('[data-dot="1"]')
        pg.reload()
        pg.wait_for_function('window.__ready || window.__fatal || window.__startupErr')
        assert ev('!!window.__ready')
        pg.wait_for_selector('#boot', state='hidden')
        pg.click('[data-p=set]')
        profile('classic', 60, 65, 1)
        pg.click('[data-motion=steady]')
        profile('steady', 10, 40, 0)
        adjust(0, 25)
        pg.click('[data-motion=classic]')
        profile('classic', 60, 65, 1)
        pg.click('[data-dot="0"]')
        pg.keyboard.press('Escape')
        print('PASS separate camera profiles and reload', flush=True)

        ev('__begin(10); __sim(10)')
        frame(pg)
        for mode in ('classic', 'steady'):
            if mode == 'steady':
                pg.keyboard.press('Escape')
                pg.click('[data-motion=steady]')
                profile('steady', 0, 25, 0)
                pg.click('[data-dot="1"]')
                pg.click('[data-a=resume]')
            # Use the same flat stretch of mine for both modes.
            sample = ev("""() => {
              const p=__P, c=__G.camera, keys=__input.down;
              keys.clear(); p.pos.set(0,0,-9); p.vel.set(0,0,0); p.yaw=p.pitch=0;
              __sim(.7);
              const base=c.fov;
              keys.add('KeyD'); __sim(.2);
              const speed=p.vel.x, roll=c.rotation.z;
              p.pos.set(0,0,-9); p.vel.set(0,0,0);
              keys.clear(); keys.add('KeyW'); keys.add('ShiftLeft'); __sim(.75);
              return {speed, roll, change:c.fov-base, running:p.sprinting && p.grounded};
            }""")
            assert sample['speed'] > 1 and sample['running'], (mode, sample)
            assert abs(sample['change'] - (4 if mode == 'classic' else 0)) < .08, (mode, sample)
            assert (abs(sample['roll']) < 1e-5 if mode == 'steady' else abs(sample['roll']) > .005), sample
            anchor(mode == 'steady')
            print('PASS', mode, sample, flush=True)

        ev('__input.down.clear(); __input.rmb=true; __sim(.8)')
        assert ev('__WP.adsT > .98')
        anchor(False)
        ev('__input.rmb=false; __P.pos.set(0,0,-9); __sim(.8)')
        anchor(True)

        # Sample the actual camera, including the step that completes the mantle.
        path = ev("""() => {
          const p=__P, eye=__G.camera.position, start=eye.clone(), last=eye.clone();
          const from=p.pos.clone(), to=from.clone().add(new __THREE.Vector3(0,.8,-.8));
          p.mantle={from,to,t:0,dur:.42};
          let middle=0, largest=0;
          for(let i=1;i<=26;i++){
            __sim(1/60,1/60);
            largest=Math.max(largest,eye.distanceTo(last)); last.copy(eye);
            if(i===13)middle=start.z-eye.z;
          }
          return {middle,largest,forward:start.z-eye.z,rise:eye.y-start.y,done:!p.mantle};
        }""")
        assert path['done'] and .25 < path['middle'] < .55 and path['largest'] < .15, path
        assert abs(path['forward'] - .8) < .04 and abs(path['rise'] - .8) < .06, path
        print('PASS aiming anchor and continuous mantle', path, flush=True)

        rise = ev("""() => {
          __begin(10); __sim(.5);
          const initial=__P.eyeY;
          __input.down.add('KeyW'); __sim(1/60,1/60);
          const delta=__P.eyeY-initial, pitch=__P.pitch;
          __sim(.9); __input.down.clear();
          return {pitch,delta,standing:__P.eyeY>1.6 && !__P.wake};
        }""")
        assert abs(rise['pitch']) < .12 and 0 < rise['delta'] < .05 and rise['standing'], rise
        print('PASS early movement keeps the tunnel in view', rise)


if __name__ == '__main__':
    main()
