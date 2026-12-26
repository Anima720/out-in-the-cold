"""Real keyboard events with a frozen clock. A short controlled lane checks obstruction and stale focus."""
from qa_browser import game, frame

def main():
    with game(params='q=medium&god=1') as (pg,ev):
        ev('__begin(10);__sim(10)')
        frame(pg)
        assert not ev('document.querySelector(".staging")?.hidden===false')
        print('PASS loaded and visible')
        ev("""__P.pos.set(0,0,-9); __P.yaw=0;__P.pitch=0;__sim(.14)""")
        for key in ['Shift','w']:pg.keyboard.down(key)
        ev('__sim(.58)')
        assert ev('__P.sprinting && __P.grounded'),ev('[__P.enabled,__P.sprinting,__P.grounded,__P.pos.toArray()]')
        z=ev('__P.pos.z')
        ev("""dispatchEvent(new KeyboardEvent('keydown',{code:'KeyC'}));__sim(.21);
            dispatchEvent(new KeyboardEvent('keyup',{code:'KeyC'}));""")
        assert ev('__P.kneeT>0 && !__P.sprinting && __P.eyeY<1.08 && __P.crouched')
        ev('__sim(.41)')
        assert ev('__P.kneeT===0 && __P.crouched && !__P.slide && !__P.sprinting')
        assert 1.9<z-ev('__P.pos.z')<3.9
        for key in ['Shift','w']:pg.keyboard.up(key)
        print('PASS voluntary slide, crouch latch, no bridge state')
        ev("""__begin(1);__sim(.3);
            __P.pos.set(0,1.45,22.5); __P.pitch=__P.yaw=0;__sim(.2);""")
        frame(pg)
        ev("""window.enemy=__G.enemies.find(e=>e.h.alive);
            window.aimAt=()=>{
              const v=__G.camera.position, a=enemy.h.j;
              enemy.active=true; enemy.h.hidden=false;
              for(let i=0;i<3;i++)a[i].set(0,v.y+.12-i*.12,19.4)
            };aimAt();true""")
        def tap():
            ev("""aimAt();dispatchEvent(new KeyboardEvent('keydown',{code:'KeyT'}));__sim(.005);
                  dispatchEvent(new KeyboardEvent('keyup',{code:'KeyT'}));
                  window.marked=__G.order?.enemy===enemy;window.seen=__G.order?.visible;""")
        tap()
        assert ev('window.marked'),ev('[__P.pos.toArray(),__P.enabled,__P.yaw,enemy.active,enemy.h.alive]')
        ev("""aimAt();window.wall={min:new __THREE.Vector3(-8,0,20.7),max:new __THREE.Vector3(8,8,21.1),
              mat:'metal',tag:'',enabled:true,car:-1};__G.boxes.push(wall);__sim(.005);window.hiddenMark=!__G.order?.visible""")
        assert ev('window.hiddenMark')
        tap()
        assert ev('!__G.order')
        tap()
        assert ev('!__G.order')
        ev('wall.enabled=false')
        tap()
        assert ev('window.seen')
        ev('__begin(5);__sim(.12)')
        assert ev('!__G.order && !__P.kneeLock')
        print('PASS focus, occlusion, cancellation, checkpoint reset')
        frame(pg)
        pg.keyboard.press('F3')
        assert ev('!document.querySelector(".frame-meter").hidden')
        ev('window.__freeze=false')
        pg.wait_for_function('document.querySelector(".frame-meter").textContent.includes("FPS")')
        print('PASS frame meter',ev('document.querySelector(".frame-meter").textContent'))
        pg.keyboard.press('F3')
        assert ev('document.querySelector(".frame-meter").hidden')
        pg.keyboard.press('Escape')
        pg.locator('[data-rate="0"]').click()
        assert ev("!__dyn.enabled && localStorage.tiema_adaptive==='0'")
        pg.locator('[data-rate="1"]').click()
        assert ev("__dyn.enabled && localStorage.tiema_adaptive==='1'")
        pg.locator('[data-a=resume]').click()
        frame(pg)
        print('PASS resolution preference, pause and resume')
if __name__=='__main__':
    main()
