"""Check light and heavy air attacks and flight handoff on an intact BTR."""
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
            assert ev(f"s.stock[{mode}]&&s.money==={2400-price}&&!s.shopping&&car.hp===6000")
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
                    # R assists the pass. Start the salvo only when the
                    # computed impact point lies on the vehicle.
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
                ev("""window.fireOnce=()=>{
                    __input.lmb=__input.lmbPressed=true;__sim(.019);
                    __input.lmb=false;__sim(.035);
                  }; fireOnce();""")
                snap=ev("[f.weapon,car.hp,aimPoint.toArray(),f.shots.map(q=>[q.kind,q.to.toArray()])]")
                assert snap[1]==6000 and len(snap[3])==(3 if mode==8 else 1),snap
                assert snap[3][0][0]==payload,snap
                if mode in (8,10):
                    # One designated pass or 105 mm round damages the hull.
                    # The second must still resolve during the handoff.
                    ev("__sim(1.85,.025)")
                    assert ev("car.active&&car.hp>0&&car.hp<3000&&!f.kills&&!s.kills&&!s.earned"),ev("[car.hp,f.kills]")
                    ev("fireOnce()")
                    ev("__input.down.add('KeyF');__sim(.684);__input.down.delete('KeyF')")
                    assert ev("f.phase==='return'&&s.incoming.length>0")
                elif payload == "rocket":
                    ev("""__input.lmb=true;
                      for(let i=0;i<75&&f.rockets>14;i++)__sim(1/60);
                      __input.lmb=false;__input.down.delete("KeyR");""")
                    assert ev("f.rockets===14&&car.active&&s.kills===0")
                ev("__sim(2.86,.025)")
                if mode == 9:
                    if payload=="bomb":
                        ev("__sim(1.55)")
                    ev("tap('KeyF',.73);__sim(2.66)")
                assert ev("!__G.sortie&&__P.enabled&&f.kills===1"),(snap,ev("[f.kills,car.hp,f.late]"))
                if mode in (8,10):
                    assert ev("f.late.kills===1&&!f.late.pending")
                elif payload == "rocket":
                    assert ev("f.hits===4")
            frame(pg)
            stats=ev("[car.dead,!!car.bySupport,s.kills,s.supportKills,s.earned,s.money,s.live.size]")
            if mode == 5:
                assert ev("car.active&&car.hp>0&&car.hp<3600"),ev("car.hp")
                assert stats==[False,False,0,0,0,2400-price,1],stats
            else:
                assert stats==[True,True,1,1,115,2400-price+115,0],(mode,stats)
            assert ev("!__G.renderer.getContext().getError()")
            print("PASS support",mode,payload,"remaining HP",ev("car.hp"),stats,flush=True)


if __name__ == "__main__":
    main()
