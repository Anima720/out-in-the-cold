"""Run the actual last-contact logic beyond every former retreat timer."""
from qa_browser import game,frame
from runtime import SHOTS
import sys


def main():
    with game(1366,768,'q=low&profile=1&god=1') as (pg,ev):
        ev("""()=>{
          window.tap=()=>{__input.pressed.add('KeyF');__sim(.56,.025)};
          window.go=p=>{
            __P.pos.set(p.x,.15,p.z);__P.vel.setScalar(0);__P.camY=.15;
            __P.yaw=Math.PI;__P.pitch=-.32;__sim(.23,.024);
          };
          window.start=role=>{
            __begin(90);__P.god=true;
            window.s=__G.survival;window.S=__p5().S;
            go({x:S.rack[3].pos.x,z:3.17});tap();go(S.ammoPos);
            s.plan.units=[{role,vehicle:['btr','hind'].includes(role),lane:'west',
              slot:0,team:0,bounty:230,gap:.3}];
            s.timer=0;s.money=0;
            window.am=__WP.st[role==='ak'?__WP.prim:'rpg'];
            am.ammo=am.reserve=0;
            if(role==='ak'){
              s.crateAt=2;
              __WP.st.pistol.ammo=__WP.st.pistol.reserve=0;
            }
            __sim(.25,.05);window.v=s.hostiles.active[0];
          };
        }""")
        for kind in ['btr','hind','ak']:
            ev("r=>start(r)",kind)
            assert ev("__WP.launch==='rpg'&&s.phase==='combat'&&s.only")
            ev('tap()')
            issued=ev('am.reserve')
            assert issued>1 if kind=='ak' else issued==1,issued
            ev("am.reserve=0;tap()")
            assert ev("am.reserve===0&&s.money===0")
            ev("__input.pressed.add('Enter');__sim(126,.05)")
            frame(pg)
            assert ev("""s.phase==='combat'&&s.waveTime>126&&s.live.size===1&&s.waveKills===0&&
                s.cleared===0&&s.money===0&&s.marked.h.alive&&s.only&&s.bonus===0&&
                document.querySelector('.threat span').textContent.includes('最后目标')&&
                document.body.textContent.includes('已消灭 0 / 1')"""),ev("[s.phase,s.waveTime,s.money,s.only]")
            if '--images' in sys.argv:
                pg.screenshot(path=str(SHOTS/('last-contact-'+kind+'.png')))
            if kind=='hind':
                # Projection into both corners must remain legible next to the
                # radar, wallet and the support grid. Use live CSS dimensions.
                for w,h in ((960,540),(1920,1080),(1366,768)):
                    pg.set_viewport_size(dict(width=w,height=h))
                    frame(pg,4)
                    clashes=ev("""()=>{
                      const panels=[...document.querySelectorAll('.watch-quick,.watch-wave,.minimap,.watch-wallet')]
                        .map(n=>n.getBoundingClientRect()),bad=[];
                      for(let i=0;i<24;i++){
                        __P.yaw=i*Math.PI/12;__P.pitch=-.18;__sim(.07,.02);
                        for(const el of document.querySelectorAll('.threat span,.threat b,.threat i')){
                          const r=el.getBoundingClientRect();
                          if(r.width>0&&panels.some(p=>p.width&&p.left<r.right&&p.right>r.left&&p.top<r.bottom&&p.bottom>r.top))
                            bad.push([i,el.tagName,r.toJSON(),s.ui.corners]);
                        }
                      }
                      return bad;
                    }""")
                    assert not clashes,clashes[:2]
                print('PASS rim marker at 72 headings across three viewports',flush=True)
            ev('go(S.ammoPos);tap()')
            assert ev("am.reserve") == issued
            if kind=='ak':
                assert ev("!s.marked.tryRetreat(12)&&!s.marked.retreatDone")
                ev("""window.t=s.marked.watch.id;s.marked.h.hp=37;
                    s.marked.h.pos.y=-80;__sim(.17,.025)""")
                assert ev("s.marked.h.pos.y>-10&&s.live.has(t)&&!s.kills")
                ev("window.lost=s.marked.h;lost.remove();__sim(.16,.025);lost.onDeath('head')")
                assert ev("""s.marked.h.alive&&!s.marked.h.removed&&s.marked.h.hp===37&&
                    s.marked.watch.id===t&&s.live.size===1&&s.kills===0&&s.money===0""")
                ev("__killAll()")
            else:
                assert ev("v.active&&s.marked===v.target&&s.live.has(v.id)&&v.hp===v.maxHp")
                ev("v.hurt(9000,null,'body',0,{support:true})")
            ev("__sim(.34,.025)")
            assert ev("s.phase==='prepare'&&s.live.size===0&&s.waveKills===1&&s.cleared===1&&s.bonus===120")
            assert ev("s.money") == (350 if kind=='ak' else 235)
            print('PASS',kind,'126 s, blocked skip, last marker, emergency issue, confirmed elimination and single bonus',flush=True)
        # A dead driver and an empty vehicle must never settle a living passenger.
        ev("""()=>{
          __begin(90);__P.god=true;window.s=__G.survival;
          s.plan.units=['truck','ak','smg'].map((role,slot)=>({
            role,slot,vehicle:!slot,lane:'west',team:0,bounty:30,gap:.3}));
          s.timer=0;__sim(.21,.025);
          window.car=s.hostiles.active[0];window.last=car.pax[2];
          window.down=r=>r.h.die(new __THREE.Vector3(0,0,-1),2,1);
          down(car.driver);down(car.pax[1]);__sim(.1,.025);
        }""")
        assert ev("""s.phase==='combat'&&s.live.size===1&&s.waveKills===2&&s.marked===last&&
          s.only&&!!last.ride&&document.querySelector('.threat span').textContent.includes('车上乘员')""")
        ev("__sim(16,.04)")
        assert ev("""s.phase==='combat'&&s.live.has(last.watch.id)&&s.marked===last&&!last.ride&&
          s.only&&!document.querySelector('.threat span').textContent.includes('车上乘员')""")
        ev("down(last);__sim(.4,.025)")
        assert ev("s.phase==='prepare'&&s.waveKills===3&&s.cleared===1&&!s.live.size")
        print('PASS last passenger stays marked through a driver casualty and dismount',flush=True)
        # Last stand is a living combatant. Credit only after death, even
        # when the soldier changes posture without changing identity.
        for finish in (True, False):
            ev("""()=>{
              start('ak');window.last=s.marked;
              last.h.pos.set(.3,__G.groundFn(.3,-14.8),-14.8);
              last.h.vel.setScalar(0);last.h.firstPose=true;__sim(.08,.02);
              __ai.forceDown=1;s.supporting=true;
              last.h.hurt(last.h.hp+1,new __THREE.Vector3(0,0,-1),'torso',2,{bullet:true});
              s.supporting=false;__ai.forceDown=undefined;
              __input.pressed.add('Enter');__sim(3,.03);
            }""")
            assert ev("""s.phase==='combat'&&last.h.downed&&last.h.alive&&s.marked===last&&
              !s.waveKills&&!s.bonus&&s.only&&document.querySelector('.threat span').textContent.includes('倒地敌兵')""")
            if finish:
                ev("last.h.hurt(30,new __THREE.Vector3(0,0,-1),'torso',2,{bullet:true});__sim(.2,.02)")
            else:
                ev("__sim(13,.04)")
            assert ev("s.phase==='prepare'&&s.waveKills===1&&s.cleared===1&&s.bonus===120")
            assert ev('[s.supportKills,s.money]')==([0,350] if finish else [1,235])
        print('PASS downed survivor, player finishing hit and assisted bleed-out',flush=True)
        ev('__begin(5);__sim(.24)')
        assert ev('!__G.survival&&!!__D.p5')


if __name__=='__main__':
    main()
