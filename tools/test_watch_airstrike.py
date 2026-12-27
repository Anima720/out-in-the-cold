"""Use the shop and the real flight handoff against a full-health BTR."""
from qa_browser import game, frame


def main():
    with game(960, 540, "q=low&profile=1") as (pg, ev):
        for mode, price, payload in [(5,340,"auto"),(8,600,"pass"),(10,1800,"shell"),
                                     (9,1200,"rocket"),(9,1200,"bomb")]:
            ev("""__begin(90);__sim(.16);
              window.s=__G.survival;s.money=2400;
              window.tap=(key,d=.043)=>{
                __input.pressed.add(key);__input.down.add(key);__sim(d);
                __input.down.delete(key);__sim(.03);
              };
              s.cleared=3;
              // Isolate the fourth wave's vehicle. Defer the second ticket
              // so a wave-end bonus cannot hide duplicate destruction credit.
              s.plan.units=[{role:'btr',lane:'east',vehicle:true,gap:90,bounty:230},
                            {role:'ak',lane:'west',team:1,slot:0,gap:.7,bounty:40}];
              tap('Enter');window.car=s.hostiles.active[0];void 0;""")
            frame(pg,2)
            pg.keyboard.press("b")
            pg.locator(f'[data-watch-key="{mode%10}"]').click()
            pg.keyboard.press("b")
            assert ev(f"s.stock[{mode}]&&s.money==={2400-price}&&!s.shopping&&car.hp===3000")
            if mode == 5:
                ev("window.firstPosition=car.pos.clone();tap('Digit5');__sim(3.2,.03)")
                assert ev("s.wing.jetActive&&car.active&&car.pos.distanceTo(firstPosition)>18")
                ev("__sim(2.1,.03)")
            else:
                # Set up a stationary vehicle for precise hits. Retain its
                # actual collision hull, damage, wave ticket and reward path.
                ev("""__sim(5.86,.03);
                  car.controller.move=()=>{};window.aimPoint=car.pos.clone();void 0;""")
                ev(f"tap('Digit{mode%10}');tap('Space');__sim(.32);window.f=__G.sortie.f;void 0;")
                assert ev("f.phase==='active'&&car.active")
                if payload == "bomb":
                    # Set up a level approach, then let the actual airframe
                    # advance into the release window indicated by the sight.
                    ev("""tap('Digit3');
                      Object.assign(f,{x:aimPoint.x,z:aimPoint.z+365,alt:99,heading:0,
                        pitch:0,bank:0,pitchRate:0,yawRate:0,throttle:29/86,speed:77});
                      for(let i=0;i<130;i++){
                        __sim(.01,.01);
                        if(f.sight.z-aimPoint.z<1.8)break;
                      }
                      if(!f.inside||Math.abs(f.sight.z-aimPoint.z)>2)throw Error('Bomb sight');""")
                elif mode == 9:
                    # R assists the pass. Fire a single rocket at the hull
                    # once the computed impact point lies on the vehicle.
                    ev("""tap('Digit2');__input.down.add('KeyR');
                      for(let i=0;i<300;i++){
                        __sim(1/60);
                        if(f.vehicleAim&&Math.hypot(f.sight.x-aimPoint.x,f.sight.z-aimPoint.z)<1.55)break;
                      }
                      if(!f.vehicleAim||f.airAim)throw Error('No lock on BTR hull');""")
                else:
                    if mode == 10:
                        ev("tap('Digit3')")
                    ev("f.focus.copy(aimPoint);__sim(.055)")
                ev("""__input.lmb=__input.lmbPressed=true;__sim(.019);
                  __input.lmb=false;__input.down.delete("KeyR");__sim(.035);""")
                snap=ev("[f.weapon,car.hp,aimPoint.toArray(),f.shots.map(q=>[q.kind,q.to.toArray()])]")
                assert snap[1]==3000 and len(snap[3])==(3 if mode==8 else 1),snap
                assert snap[3][0][0]==payload,snap
                if mode in (8,10):
                    ev("__input.down.add('KeyF');__sim(.684);__input.down.delete('KeyF')")
                    assert ev("f.phase==='return'&&s.incoming.length>0")
                ev("__sim(2.86,.025)")
                if mode == 9:
                    if payload=="bomb":
                        ev("__sim(1.55)")
                    ev("tap('KeyF',.73);__sim(2.66)")
                assert ev("!__G.sortie&&__P.enabled&&f.kills===1"),(snap,ev("[f.kills,car.hp,f.late]"))
            frame(pg)
            stats=ev("[car.dead,car.bySupport,s.kills,s.supportKills,s.earned,s.money,s.live.size]")
            assert stats==[True,True,1,1,115,2400-price+115,0],(mode,stats)
            assert ev("!__G.renderer.getContext().getError()")
            print("PASS support",mode,payload,"one BTR, one payment",stats,flush=True)


if __name__ == "__main__":
    main()
