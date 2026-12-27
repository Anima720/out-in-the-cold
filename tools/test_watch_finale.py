"""Play the release page through the 25-wave rules with accelerated kills.
Run with --images for QA frames. No production debug path is added here.
"""
import sys
from qa_browser import game, frame
from runtime import SHOTS


def main():
    with game(1280, 720, 'q=medium&profile=1&adaptive=0') as (pg, ev):
        def snap(label):
            if not ev('__G.paused'):
                frame(pg)
            if '--images' in sys.argv:
                pg.screenshot(path=str(SHOTS / ('watch25-' + label + '.png')))
                if label in ('field','naval-wide','naval','map','crater','escort-close','blast'):
                    pg.screenshot(path=str(SHOTS / ('watch25-' + label + '.jpg')),quality=92)

        ev("""() => {
            localStorage.setItem('tiema_ck','4');
            window.tap = code => {__input.pressed.add(code);__sim(.034,.017)};
            window.startDrill = () => {
              __begin(90);__P.god=true;window.s=__G.survival;
              __P.pos.set(1.5,4.3,-3.1);__P.yaw=0;__P.pitch=-.18;__sim(.2,.05);
            };
            startDrill();s.money=6000;
        }""")
        snap('prepare')
        assert ev("__A.scoreName.startsWith('WATCH_')")
        pg.keyboard.press('b')
        for k in ['l','u','o','7']:
            pg.keyboard.press(k)
        assert ev('s.stock[13]===2&&s.stock[14]&&s.stock[15]&&s.money===2870')
        pg.keyboard.press('b')
        ev("tap('KeyL');tap('Digit7');__sim(.95,.05)")
        assert ev("s.squad.length===2&&s.squad.every(m=>m.kind==='elite'&&m.h.shield)&&!!s.wing.helo")
        snap('escort')
        ev('__sim(1.8,.05)')
        snap('escort-close')
        # Hold the wave while both troops land. Fire from the same lane
        # through the real enemy suppression and scene collision paths.
        ev("""() => {
          s.timer+=12;__sim(7,.05);
          __P.pos.set(0,0,-15.1);__P.yaw=Math.PI;__P.pitch=-.195;
          for(const [i,m] of s.squad.entries()){
            m.h.pos.set(i?-.78:.78,0,-12);m.h.vel.setScalar(0);
            m.h.aim.set(0,0,-1);m.h.yaw=m.h.crouch=m.h.crouchT=0;
            m.h.aimTarget=m.h.aimT=1;
            m.custom=()=>{}; // hold the line until the next drill
          }
          __sim(.35,.025);
          window.fireAtPlate=dmg=>{
            const m=s.squad[0],shield=m.h.shield,point=shield.group.position.clone();
            const origin=point.clone().addScaledVector(shield.normal,1.6);
            const e=s.spawn({role:'ak',team:0,slot:0,lane:'north'},0);
            e.h.pos.copy(origin).setY(0);e.h.yaw=Math.PI;e.h.aim.copy(shield.normal).negate();
            e.h.update(.02);e.h.j[16].copy(origin); // J.W1, muzzle
            Object.assign(e,{w:{...e.w,dmg},state:'supp',suppPoint:point,suppUntil:__G.t+1,
              burst:1,meleeCD:1,t:0});
            e.update(.02);e.freeSpot();e.h.remove();
            __G.enemies.splice(__G.enemies.indexOf(e),1);
            __sim(.09,.015);
          };
          fireAtPlate(90);
        }""")
        assert ev("""s.squad[0].h.shield.hp===30&&s.squad[1].h.shield.hp===150&&
          document.querySelector('.watch-soldier.elite.fragile .watch-plate')?.style.width==='25%'""")
        snap('shield-hit')
        ev("fireAtPlate(30)")
        assert ev("""!s.squad[0].h.shield&&s.squad[0].h.hp===s.squad[0].maxHp&&
          document.querySelector('.watch-soldier.broken .watch-plate')?.style.width==='0%'&&
          document.querySelectorAll('.watch-soldier.plated').length===1""")
        snap('shield-broken')
        ev("delete window.fireAtPlate;__sim(.85,.025)")
        assert ev("""!s.squad[0].h.shield&&s.squad[1].h.shield?.group.visible&&
          __G.scene.children.filter(o=>o.name==='Watch shield').length===1""")
        print('PASS live shield interception, fragile HUD, permanent loss and intact second plate',flush=True)
        ev("tap('KeyU')")
        assert ev('!__G.paused&&s.stock[14]')
        ev("startDrill()")
        frame(pg)
        # Reserve the last dispatch until both salvos land. A new formation
        # can otherwise be wiped out by the first shell and end the wave,
        # which intentionally cancels outstanding support at intermission.
        ev("""s.plan.units.at(-2).gap=20;
          s.stock[14]=s.stock[15]=true;tap('Enter');__sim(2,.05);
          window.calls=[];window.original=s.strike;
          s.strike=(p,r,d,k)=>{calls.push([p.x,p.z,k]);original(p,r,d,k);};
          tap('KeyU')""")
        assert ev("__G.paused&&s.shopping&&s.stock[14]&&!s.battery.missions.length")
        pg.keyboard.press('Enter')
        assert ev("__G.paused&&s.stock[14]&&!s.battery.missions.length")
        pg.keyboard.press('ArrowLeft')
        pg.keyboard.press('Escape')
        assert ev("!__G.paused&&!s.shopping&&s.stock[14]&&!s.cool[14]")
        ev("tap('KeyU')")
        canvas=pg.locator('.watch-map-panel canvas')
        bounds=canvas.bounding_box()
        canvas.click(position={'x':bounds['width']*0.55, 'y':bounds['height']*0.44})
        snap('map')
        pg.locator('[data-a=fire]').click()
        assert ev("!__G.paused&&!s.stock[14]&&s.cool[14]===32&&s.battery.missions.length===1")
        ev('__sim(.34,.02)')
        snap('field-wide')
        pg.keyboard.down('z')
        ev('__sim(.47,.01)')
        snap('field')
        assert ev("document.querySelector('.battery-film').classList.contains('wide')")
        ev('__sim(.61,.01)')
        snap('field-multiple')
        pg.keyboard.up('z')
        assert ev("s.battery.filming&&document.querySelector('.battery-film').dataset.kind==='field'")
        ev("__sim(.98,.02)")
        snap('barrage')
        ev("__sim(2.65,.04)")
        hits=ev('calls.slice()')
        assert len(hits)==6 and hits[0]==[9,-35,'field'],hits
        assert ev("!s.battery.filming&&!document.querySelector('.battery-film')")
        ev("tap('KeyO')")
        pg.keyboard.press('ArrowRight')
        pg.keyboard.press('ArrowUp')
        pg.keyboard.press('Enter')
        ev('__sim(.38,.02)')
        snap('naval-pip')
        pg.keyboard.down('z')
        snap('naval-wide')
        ev('__sim(.65,.01)')
        snap('naval')
        ev('__sim(.68,.01)')
        snap('naval-salvo')
        ev('__sim(.66,.02)')
        snap('naval-stern')
        pg.keyboard.up('z')
        assert ev("!s.stock[15]&&s.cool[15]>52&&s.battery.filming")
        ev('__sim(1.19,.01)')
        snap('naval-impact')
        ev('__sim(.7,.02)')
        assert ev('s.earth.craters.length>=6')
        hits=ev('calls.slice(6)')
        assert len(hits)==3 and hits[0]==[2,-37,'shell'],hits
        print('PASS manual map, explicit confirmation, no empty order, cancellation, six field and three naval shells, two films and escort',flush=True)

        ev('startDrill()')
        frame(pg)
        ev("""window.stackCount=()=>__G.boxes.filter(b=>b.tag==='yardCrate').length;
             __P.pos.set(-6,0,-6.3);__P.pitch=-.21;__sim(.2,.02)""")
        assert ev("stackCount()===4&&__G.groundFn(-6,-12)===0")
        snap('crate')
        ev("__G.fx.explosion(__P.pos.clone().set(-6,.19,-12),1.75);__sim(.22,.01)")
        snap('blast')
        assert ev("""stackCount()===2&&__G.scene.getObjectByName('Watch splinters')?.count>0&&
                     __G.groundFn(-6,-12)<-.35""")
        ev("__sim(4,.02);__P.pos.set(-6,0,-8);__P.pitch=-.52;__sim(.2,.02)")
        snap('crater')
        ev('startDrill()')
        frame(pg)
        assert ev("stackCount()===4&&__G.groundFn(-6,-12)===0&&!__G.scene.getObjectByName('Watch splinters')")
        print('PASS explosion, crate collision removal, fragments, crater depth and fresh yard',flush=True)
        for wave in range(1,26):
            ev("tap('Enter')")
            if wave==25:
                assert ev("s.phase==='combat'&&s.plan.units.length===84&&__A.scoreName==='WATCH_ZENITH'&&s.net.last==='W_LAST'")
                ev('__sim(5,.05)')
                snap('last')
            metrics=ev("""()=>{
              const total=s.plan.units.length;
              let i=0;
              while(s.phase==='combat'&&i++<640){
                for(const v of [...s.hostiles.active])v.hurt(9000,null,'body',0,{support:true});
                __killAll();__sim(.25,.05);
              }
              return [s.wave,s.cleared,s.waveKills,total,s.phase,s.serial,s.kills,s.net.last];
            }""")
            assert metrics[0]==metrics[1]==wave and metrics[2]==metrics[3] and metrics[5]==metrics[6],metrics
            if wave==1:
                ev('__sim(4,.05)')
                assert ev("s.net.last==='W_SWEEP'")
                ev('__sim(10,.05)')
                assert ev("s.phase==='prepare'&&!__G.humans.length&&!__G.pickups.length&&!__blood.inst.some(b=>b.on)")
            if wave==25:
                assert metrics[4]=='victory' and metrics[7]=='W_WIN',metrics
                assert ev("__A.scoreName==='WATCH_DAYBREAK'")
                snap('sweep')
        ev("__sim(11,.05);tap('Enter')")
        snap('victory')
        assert ev("""s.phase==='victory'&&s.wave===25&&__G.state==='end'&&
          !__G.humans.length&&!__G.enemies.length&&!__G.mates.length&&!__G.pickups.length&&
          !__G.rockets.length&&!s.live.size&&!s.hostiles.active.length&&!s.battery.missions.length&&
          !__G.scene.children.some(o=>o.name.startsWith('Long Watch /'))&&
          !__blood.inst.some(b=>b.on)&&!document.querySelector('.watch-radio')&&
          document.querySelector('.watch-report h2').textContent==='演练胜利'&&
          localStorage.getItem('tiema_ck')==='4'&&JSON.parse(localStorage.getItem('tiema_survival_best')).wave===25""")
        print('PASS 25 accelerated waves including',metrics[6],'tickets, victory, cleanup, record, no wave 26',flush=True)
        pg.locator('.watch-report [data-a=home]').click()
        assert ev("!__G.survival&&__G.state==='title'&&!document.querySelector('.watch-status')")
        ev("__begin(5);__sim(.1)")
        snap('campaign')
        assert ev("__D.ck===5&&!__G.survival&&__G.state==='play'&&!(__A.scoreName||'').startsWith('WATCH_')")
        print('PASS return to campaign',flush=True)


if __name__=='__main__':
    main()
