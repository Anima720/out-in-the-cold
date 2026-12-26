"""Exercise two rescue routes, one from the actual journal and one from the choice checkpoint.
Uses the player's moveChar physics and real interactions, with god mode to isolate mission logic."""
from qa_browser import frame,game
from runtime import SHOTS

def main():
    with game(1120,630,params='q=medium&god=1') as (pg,ev):
        ev("localStorage.setItem('tiema_ck','5')")
        pg.locator('[data-p=log]').click()
        pg.locator('[data-north=start]').click()
        frame(pg)
        assert ev("__G.lvl===8 && __G.north.phase==='power'")
        ev("""window.walkTo=(x,z)=>{
              const p=__P, d=()=>Math.hypot(x-p.pos.x,z-p.pos.z);
              __input.down.add('KeyW');
              let n=0;
              for(;n<460 && d()>.5;n++){
                p.yaw=Math.atan2(p.pos.x-x,p.pos.z-z);p.pitch=0;
                __sim(.032,1/60)
              }
              __input.down.delete('KeyW');__sim(.31,1/60);
              if(d()>1.22)throw Error('blocked '+[x,z]+' at '+p.pos.toArray()+' phase '+__G.north.phase);
            };
            window.holdFor=(code,duration)=>{
              dispatchEvent(new KeyboardEvent('keydown',{code}));__sim(duration);
              dispatchEvent(new KeyboardEvent('keyup',{code}));__sim(.065);
            };true""")
        def phase(s):
            assert ev('__G.north.phase')==s,ev('[__G.north.phase,__P.pos.toArray(),__G.hud._p,__G.north.knocks,__G.north.guard,__G.north.anya.path,__errors]')
            print('PASS',s,flush=True)
        def snap(name):
            frame(pg)
            pg.screenshot(path=str(SHOTS/('north_test_'+name+'.png')))
        ev("holdFor('KeyF',1);walkTo(3.33,4.61);holdFor('KeyF',.34)")
        phase('power')
        ev("holdFor('KeyF',1)")
        phase('knock')
        ev("holdFor('KeyB',.1);walkTo(.2,.8);walkTo(-7,.15);walkTo(-9.97,-3.1)")
        assert ev("__G.north.knocks===0")
        ev("holdFor('KeyB',.32);holdFor('KeyB',.21)")
        phase('knock')
        ev("holdFor('KeyB',.12);__sim(22)")
        phase('choice')
        ev("holdFor('KeyF',1.33)")
        phase('escort')
        ev("""walkTo(-5.77,-3.1);walkTo(-2.94,-3.37);walkTo(-3,-13);
        walkTo(-3.34,-21.5);walkTo(.12,-27);walkTo(.13,-38.5);walkTo(.9,-40.45);
        holdFor('KeyF',1.31)""")
        assert ev("__G.state==='play'")
        ev("__sim(14);holdFor('KeyF',1.36)")
        assert ev("__G.state==='end' && localStorage.tiema_northEndings==='1' && localStorage.tiema_ck==='5'")
        snap('first')
        pg.locator('[data-n=choice]').click()
        frame(pg)
        ev("__sim(4.5);holdFor('KeyB',1.26)")
        phase('fuse')
        assert ev("__G.north.detour")
        ev("""walkTo(-6.13,-3.61);walkTo(-2.86,-3.14);walkTo(-3,-11.32);
          walkTo(-.3,-13.6);walkTo(3.55,-16.91);walkTo(5.68,-21.41);walkTo(6.33,-26.76);
          holdFor('KeyF',1.12)""")
        phase('guard')
        ev("walkTo(4.98,-31.2);__sim(2.6)")
        init=ev('__G.north.guard')
        ev('__sim(2.4)')
        assert ev('__G.north.guard')==init
        ev("""walkTo(5.66,-21);walkTo(6.67,-17.44);walkTo(11.91,-17.84);
                __sim(21)""")
        phase('valve')
        ev("holdFor('KeyF',2.14);__sim(2.08)")
        phase('rise')
        snap('rise')
        ev("__sim(3)")
        phase('escort')
        ev("""walkTo(7.72,-17.51);walkTo(2.91,-18.55);walkTo(1.1,-25.46);
            walkTo(.64,-33);walkTo(.82,-40.21);__sim(15);holdFor('KeyF',1.36)""")
        assert ev("__G.state==='end'&&localStorage.tiema_northEndings==='3'&&localStorage.tiema_northLast==='2'")
        snap('second')
        print('PASS both endings with distinct persisted outcome and preserved campaign save',flush=True)
        pg.locator('[data-a=menu]').click()
        pg.locator('[data-a=cont]').click()
        frame(pg)
        assert ev("__G.lvl===5&&!__G.north&&__D.ck===5&&!__G.scene.getObjectByName('north-line').visible")
        ev("__begin(8,'fuse');__sim(.45); __G.showTitle()")
        assert ev("localStorage.tiema_northStep==='fuse'")
        pg.reload()
        pg.wait_for_function('window.__ready')
        pg.locator('[data-p=log]').click()
        pg.locator('[data-north=fuse]').click()
        frame(pg)
        phase('fuse')
        ev("__G.onPlayerDeath();__sim(2.5)")
        assert ev("__G.state==='fail'")
        pg.locator('[data-a=retry]').click()
        frame(pg)
        phase('fuse')
        ev("__G.showTitle();__begin(10);__sim(.23)")
        frame(pg)
        assert ev("!__G.north&&__G.lvl===1&&__G.camera.children.filter(c=>c.isSpotLight).length===1")
        print('PASS restore mission from reload, station and mine cleanup',flush=True)

if __name__=='__main__':
    main()
