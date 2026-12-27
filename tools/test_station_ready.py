"""Start at the approach, then exercise the actual checkpoint reinforcement queue."""
from qa_browser import game, frame


def check():
    with game(1120, 630, 'q=high&adaptive=0&god=1') as (pg, ev):
        ev('__begin(4)')
        frame(pg, 4)
        # Record the detached vehicles and verify the hidden aircraft and
        # their real materials participate in the staging traversal.
        counts = ev("""()=>{
          const r=__G.renderer, parked=new Map(), aircraft=new Set();
          window.readyRoadTest=parked;
          __G.stationBattle.visitVehicles(o=>{
            if(!o.parent&&['truck','suv'].includes(o.name))parked.set(o.name,o);
            if(o.isMesh&&o.geometry?.attributes?.position){
              let root=o;while(root.parent&&root.parent!==__G.scene)root=root.parent;
              if(root.parent===__G.scene&&!root.visible)aircraft.add(o.geometry);
            }
          });
          return [parked.size,aircraft.size,__assault().A.veh.length,__G.helos.length,
            __G.enemies.length, r.info.memory.geometries];
        }""")
        assert counts[0] == 2 and counts[1] >= 5 and counts[2:5] == [0,0,0], counts
        assert ev("""()=>{
          for(const group of readyRoadTest.values()){
            if(group.parent)return false;
            let wheels=0;
            group.traverse(o=>{if(o.isInstancedMesh&&o.count>=4)wheels++});
            if(!wheels)return false;
          }
          return true;
        }""")
        ev('__begin(5)')
        frame(pg, 3)
        ev('__sim(.15,.025)')
        assert ev("__assault().A.veh.some(v=>v.group===readyRoadTest.get('suv'))")
        ev('__sim(12.42,.023)')
        frame(pg, 5)
        result = ev("""()=>{
          const vehicles=__assault().A.veh,ready=[];
          __G.stationBattle.visitVehicles(o=>{if(!o.parent)ready.push(o.name)});
          return [vehicles.some(v=>v.group===readyRoadTest.get('truck')&&v.pax.length===4),
            ready.length, __G.helos.length,__G.renderer.getContext().getError()];
        }""")
        assert result == [True,0,2,0], result
        print('PASS idle road reserves, both arrivals, four passengers and helicopter approach', counts)
        ev("__begin(5)")
        frame(pg, 3)
        ev("__sim(12.55,.024)")
        frame(pg, 4)
        assert ev("""__assault().A.veh.length>=2&&
          __assault().A.veh.every(v=>v.group!==readyRoadTest.get(v.kind))&&
          !__G.renderer.getContext().getError()""")
        print('PASS checkpoint restart creates independent, undamaged vehicles')


if __name__ == '__main__':
    check()
