"""Exercise real rifle hits, H repairs and the campaign handoff, without game saves."""
import sys
from pathlib import Path
from qa_browser import game, frame
from runtime import SHOTS


def test_yard(url=None):
    with game(1366, 768, params="q=high&adaptive=0&god=1", url=url) as (pg, ev):
        def shot(name):
            frame(pg, 3)
            pg.screenshot(path=str(SHOTS / ("storm-yard-"+name+".png")))
        ev("""__begin(90);__sim(.04);
          window.yr=__G.survival; yr.timer=500;
          window.plant=yr.facility; window.station=__p5().S;
          window.lookAtUnit=(x,y,z,tx,ty,tz)=>{
            const p=__P;
            p.pos.set(x,y,z);p.vel.set(0,0,0);p.camY=y;
            p.yaw=Math.atan2(x-tx,z-tz);
            p.pitch=Math.atan2(ty-y-1.57,Math.hypot(tx-x,tz-z));__sim(.43,.021);
          };
          window.burst=dt=>{__input.lmb=true;__sim(dt,.02);__input.lmb=false;__sim(.13)};
          window.mend=dt=>{__input.down.add('KeyH');__sim(dt,.022);__input.down.delete('KeyH');__sim(.055)};
          lookAtUnit(5.45,.15,-.22,6.35,1.31,2.65);""")
        shot('bench')
        ev('burst(.38)')
        assert ev('plant.units.med.hp<plant.units.med.maxHp'), ev('[__G.stats.shots, __P.pos,plant.units.med.hp]')
        ev('lookAtUnit(6.4,.15,1.48,6.36,1.5,2.51);mend(.3)')
        assert ev('!yr.repair&&plant.units.med.hp<plant.units.med.maxHp')
        ev('mend(1.35)')
        assert ev('!yr.repair&&plant.units.med.hp===plant.units.med.maxHp')
        print('PASS live rifle damage, interrupted and completed medical bench repairs', flush=True)
        ev('lookAtUnit(-14.19,0,-2.2,-10.52,1,-.5)')
        shot('diesel')
        ev('yr.battlefield.impact(plant.units.gen.pos,1.7);__sim(.12)')
        assert ev('!station.powered&&!plant.online("gen")')
        ev('lookAtUnit(-1.18,0,11.65,0,2.18,5.2);__sim(.14)')
        shot('blackout')
        ev('lookAtUnit(-8.69,0,.31,-9.4,1,0);mend(1.36)')
        assert ev('plant.online("gen")&&station.powered')
        ev('lookAtUnit(-15.8,0,-12.43,...plant.rig.pos.toArray())')
        shot('gantry')
        ev('burst(.24);__sim(1.1)')
        assert ev('plant.rig.state==="landed"'), ev('[plant.rig.state,__G.stats.shots,__P.pos]')
        ev('lookAtUnit(-14.1,0,-15.9,plant.rig.pos.x,1.04,plant.rig.pos.z)')
        shot('pipes')
        print('PASS outage, diesel restart and a live shot through the orange catch', flush=True)
        ev('plant.setJammer(true);lookAtUnit(10.3,0,-22.6,12,1.55,-26)')
        shot('jammer')
        assert ev('plant.online("jammer")')
        ev('yr.battlefield.impact(plant.units.jammer.pos,1.4);__sim(.19)')
        assert ev('!plant.online("jammer")')
        ev('''window.catchBox=__G.boxes.find(b=>b.tag==="tension"&&b.min.z<-29.8&&b.min.x< -7);
          window.cx=(catchBox.min.x+catchBox.max.x)*.5;
          lookAtUnit(cx,0,-27.13,cx,2.27,-30);''')
        shot('mesh')
        ev('burst(.39);__sim(.53)')
        assert ev('!catchBox.enabled'), ev('[__P.pos,__G.stats.shots,catchBox.min]')
        ev('lookAtUnit(cx,0,-27.13,cx,.67,-30)')
        shot('breach')
        ev('''lookAtUnit(5.21,0,-16.47,6.7,.27,-19.6);
          yr.battlefield.impact(plant.units.jammer.pos.clone().set(6.69,.94,-19.15),1.21);
          __sim(.95)''')
        assert ev('__G.boxes.some(b=>b.tag==="rubble"&&b.enabled)')
        shot('rubble')
        ev('''lookAtUnit(-4.82,0,-10.65,-3.76,.52,-7.3);
          __G.boxes.find(b=>b.tag==="sandbag"&&b.max.x< -3).stormHit(300);__sim(.3)''')
        shot('sacks')
        print('PASS aimed fence release, local blast damage, concrete and sandbag draw updates', flush=True)
        ev('__begin(5);__sim(.21)')
        assert ev('''!__G.survival&&station.roofPost.root.visible&&station.powered&&
           !station.stormHardware.root.visible&&!__G.boxes.some(b=>b.service||b.tag==='pipeLoad')''')
        ev('__begin(90);__sim(.3)')
        assert ev('''!station.roofPost.root.visible&&__G.survival.facility.rig.state==="raised"&&
          __G.survival.facility.online("gen")&&!__G.survival.facility.online("jammer")''')
        print('PASS jammer, campaign equipment restoration and challenge reset', flush=True)


if __name__ == '__main__':
    test_yard(Path(sys.argv[1]).resolve().as_uri() if len(sys.argv) > 1 else None)
