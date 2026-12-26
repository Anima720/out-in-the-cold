"""Play both Northern Line routes with the movement controller and the normal action keys.
Only the simulation clock and mouse heading are controlled. No teleports, invulnerability,
forced objectives, artificial valve latches or artificial choices on either full playthrough.
"""
from qa_browser import frame, game
from runtime import SHOTS

HELPERS = """
window.walkTo=(x,z)=>{
  const p=__P,d=()=>Math.hypot(x-p.pos.x,z-p.pos.z);
  __input.down.add('KeyW');
  for(let i=0;i<345&&d()>.38;i++){
    p.yaw=Math.atan2(p.pos.x-x,p.pos.z-z);p.pitch=0;
    __sim(.032,1/60);
  }
  __input.down.delete('KeyW');__sim(.26,1/60);
  if(d()>1.18||!p.alive)throw Error('blocked '+[x,z]+' at '+p.pos.toArray()+' phase '+__G.north.phase+' hp '+p.health);
};
window.holdFor=(code,duration=.12)=>{
  dispatchEvent(new KeyboardEvent('keydown',{code}));__sim(duration,1/60);
  dispatchEvent(new KeyboardEvent('keyup',{code}));__sim(.065,1/60);
};
window.taps=()=>{for(let i=0;i<3;i++)holdFor('KeyB')};
window.f=(d)=>holdFor('KeyF',d);
window.nextCard=()=>{__sim(.52);holdFor('Space')};
window.waitForPressure=()=>{
  const strong=document.querySelector('.north-gauge strong');
  for(let i=0;i<76;i++){
    if(strong.innerText.includes('现在按住')){f(2);return;}
    __sim(.052);
  }
  throw Error('No low pressure window at '+__P.pos.toArray()+' '+strong.innerText);
};
window.scanTo=(code,angle)=>{
  f();const n=__G.north;
  if(n.phase!=='scan')throw Error('not in scan '+n.phase);
  __input.down.add(code);
  for(let i=0;i<180&&Math.abs(n.bearing*180/Math.PI-angle)>.67;i++)__sim(.032);
  __input.down.delete(code);f(1.11);
};
true
"""

def main():
    with game(1120,630,params='q=medium') as (pg,ev):
        ev("localStorage.setItem('tiema_ck','5')")
        pg.locator('[data-p=log]').click()
        pg.locator('[data-north=start]').click()
        frame(pg)
        ev(HELPERS)

        def phase(s):
            assert ev('__G.north.phase')==s,ev("""[__G.north.phase,__P.pos.toArray(),__G.hud._p,
              __G.north.knocks,__G.north.freq,__G.north.anya?.path,__G.north.bearing,
              __G.north.elapsed,__P.alive,__G.state,__errors]""")
            assert ev("__G.lvl===8 && !__G.enemies.length && localStorage.tiema_ck==='5' && __P.alive")
            print('PASS',s,flush=True)

        def snap(name):
            frame(pg)
            pg.screenshot(path=str(SHOTS/('north_test_'+name+'.png')))

        def still(name):
            pg.wait_for_function("""art=>{const e=document.querySelector('.north-still');
                return e&&!e.hidden&&e.dataset.art===art&&e.querySelector('img')?.naturalWidth>=1000&&__G.stillFrame}""",arg=name)
            snap(name)

        def summit(both, guided=False):
            phase('surveyA')
            assert ev("__G.north.guided") == guided
            ev("walkTo(0,-4);walkTo(1.83,-8.25);walkTo(7.3,-19);walkTo(8.8,-25.52);scanTo('KeyD',52.5)")
            phase('mast' if guided else 'surveyB')
            ev("walkTo(7.3,-33);walkTo(-3.1,-47);walkTo(-9.2,-57);walkTo(-9.53,-61.48)")
            if not guided:
                ev("scanTo('KeyA',68.1)")
            phase('mast')
            ev("walkTo(-9.6,-65);walkTo(-13.4,-74);walkTo(-12.6,-83);walkTo(-10.09,-90.35)")
            if both:
                ev('f(2.94)')
            else:
                ev("f();holdFor('KeyD')")
                phase('crank')
                assert ev('__G.north.crank===0')
                ev("for(let i=0;i<4;i++){holdFor('KeyA');holdFor('KeyD')}__sim(.7)")
            phase('beacon')
            ev("""walkTo(-9.7,-94);walkTo(-.7,-110);walkTo(1.55,-116.5);holdFor('KeyB');
                walkTo(3.4,-124);walkTo(7.57,-136);walkTo(7.8,-142.44);holdFor('KeyB');
                walkTo(7.8,-146);walkTo(4.3,-154);walkTo(-2.15,-164);walkTo(-3.01,-167.68);holdFor('KeyB')""")
            phase('radio')
            ev("walkTo(-4.33,-176);walkTo(-7.33,-187);walkTo(-6.32,-191.5);f()")
            phase('reply')
            ev('taps()')
            phase('transmit')
            # Wait for the three actual voice cues. A previous fixed 15s
            # assumption could land inside the last reply or skip the still.
            ev("window.dispatchCalls=[];__G.onLine=id=>dispatchCalls.push(id);f(2.56)")
            phase('message')
            calls=ev("""()=>{for(let i=0;i<300&&__G.north.phase==='message';i++)__sim(.1,1/30);
                         __G.onLine=null;return dispatchCalls.slice(-3)}""")
            assert calls==['N_S19','N_S20','N_S23' if both else 'N_S24'],calls
            phase('crossing')
            still('lanterns')
            ev('__sim(6.8,1/30)' if both else 'nextCard()')
            still('flight')
            ev('nextCard()')
            assert ev("__G.state==='end' && localStorage.tiema_ck==='5'")
            assert ev('localStorage.tiema_northLast')==('2' if both else '1')
            assert ev('localStorage.tiema_northEndings')==('3' if both else '1')
            snap('second' if both else 'first')

        phase('desk')
        ev("f();holdFor('Tab',.4);walkTo(14.42,24);walkTo(14.4,20.28);f()")
        phase('ledger')
        ev("f();walkTo(11.5,19.7);walkTo(8.2,19.7);walkTo(-.9,8);walkTo(-1.1,7.2);f(.33)")
        phase('cart')
        ev("f(.84);holdFor('KeyW',2.19)")
        phase('push')
        progress=ev('__G.north.cart')
        ev('__sim(.39)')
        assert 0 < progress < 1 and ev('__G.north.cart')==progress
        ev("holdFor('KeyW',4.01)")
        phase('switch')
        ev("walkTo(.1,-4);walkTo(2,7.64);walkTo(2.99,11.3);f();holdFor('KeyA');f()")
        phase('route')
        ev("holdFor('KeyD');f();walkTo(7.22,7.53);walkTo(9.52,-5.86)")
        phase('signal')
        ev("taps();__sim(10.7,1/30)")
        phase('passing')
        assert ev("__G.north.jumpers.length===3 && __G.north.shot!=null")
        snap('bridge')
        ev("__sim(9.6,1/30)")
        phase('wire')
        assert ev("!__G.north.jumpers && __G.north.blackout && __P.enabled")
        ev("walkTo(9.43,-3.6);walkTo(12.48,-3);walkTo(12.38,-22);walkTo(13.2,-24.85);f(1.36)")
        phase('road')
        ev("walkTo(18,-24);walkTo(26.4,-28.4);f()")
        phase('crossing')
        ev('nextCard();walkTo(3.33,4.61);f(.34)')
        phase('power')
        ev('f(1.14)')
        phase('knock')
        ev("holdFor('KeyB');walkTo(.2,.8);walkTo(-7,.15);walkTo(-9.97,-3.1)")
        assert ev("__G.north.knocks===0")
        ev("taps();__sim(35,1/30)")
        phase('choice')
        ev("f();f(.31)")
        phase('decide')
        ev("f(1)")
        phase('window')
        ev("walkTo(-6.91,-3.74);f(1.1)")
        phase('escort')
        assert ev('__G.north.lampLeft')
        ev("""walkTo(-5.77,-3.1);walkTo(-2.94,-3.37);walkTo(-3,-13);
            walkTo(-3.34,-21.5);walkTo(.12,-27);walkTo(.13,-38.5);walkTo(.9,-40.45);
            __sim(12,1/30);f(1.36)""")
        phase('radioVan')
        ev("holdFor('ArrowRight',1.74);f(1.57)")
        phase('accepted')
        ev("for(let i=0;i<450&&__G.north.phase==='accepted';i++)__sim(1/30,1/30)")
        phase('crossing')
        assert ev("!__G.north.speaking&&!__G.north.lines.length")
        ev('nextCard()')
        summit(False)
        pg.locator('[data-n=choice]').click()
        frame(pg)
        ev("__sim(5.3);f();holdFor('KeyB',1.01)")
        phase('fuse')
        assert ev("__G.north.detour && !__G.north.lampLeft")
        ev("""walkTo(-5.77,-3.1);walkTo(-2.94,-3.37);walkTo(-3,-13);walkTo(2,-13.65);
            walkTo(2,-26.6);walkTo(6.61,-26.63);f(1.18)""")
        phase('hatch')
        ev('__sim(.55);f()')
        still('descent')
        ev('nextCard()')
        phase('intake')
        ev('walkTo(0,-17.5);waitForPressure()')
        phase('bypass')
        ev('walkTo(0,-7.2);walkTo(23,-7.2);walkTo(26.3,-13);waitForPressure()')
        phase('relief')
        ev('walkTo(26.6,-27);walkTo(26.6,-34);walkTo(12,-34);waitForPressure()')
        phase('locker')
        assert ev('__G.north.pumpMask===7')
        ev('walkTo(3.5,-29);walkTo(-7.4,-28.9);taps()')
        phase('rope')
        ev('f(1.6);walkTo(-3,-35.5);f()')
        phase('crossing')
        ev('nextCard();walkTo(11.91,-17.9)')
        phase('valve')
        ev("f(2.56);__sim(1.55)")
        phase('rise')
        snap('rise')
        ev("__sim(3.4)")
        phase('escort')
        ev("""walkTo(9,-15);walkTo(7.6,-16.52);walkTo(2,-19);walkTo(1,-24);
            walkTo(.21,-30);walkTo(.52,-40.4);__sim(13,1/30);f(1.36)""")
        still('extract')
        ev('nextCard()')
        summit(True)
        print('PASS both outcomes and preserved campaign save',flush=True)
        pg.locator('[data-a=menu]').click()
        pg.locator('[data-a=cont]').click()
        frame(pg)
        assert ev("__G.lvl===5&&!__G.north&&__D.ck===5")
        ev("__begin(8,'locker');__sim(.45);__G.showTitle()")
        assert ev("localStorage.tiema_northStep==='locker'")
        pg.reload()
        pg.wait_for_function('window.__ready')
        pg.locator('[data-p=log]').click()
        pg.locator('[data-north=locker]').click()
        frame(pg)
        phase('locker')
        ev("__G.onPlayerDeath();__sim(2.5)")
        assert ev("__G.state==='fail'")
        pg.locator('[data-a=retry]').click()
        frame(pg)
        phase('locker')
        ev("__G.showTitle();__begin(10);__sim(.23)")
        frame(pg)
        assert ev("!__G.north&&__G.lvl===1&&__G.camera.children.filter(c=>c.isSpotLight).length===1")
        print('PASS restore from reload and death, station and mine cleanup',flush=True)

if __name__=='__main__':
    main()
