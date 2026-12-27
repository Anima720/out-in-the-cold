"""Station fixtures, tracked snow and level restoration in the packaged build."""
from runtime import SHOTS
from qa_browser import game, frame
import sys

def main():
    with game(1440,810,params='q=high&god=1&adaptive=0&profile=1') as (pg,ev):
        def photo(name):
            frame(pg,3)
            if '--images' in sys.argv:
                pg.screenshot(path=str(SHOTS/('winter-'+name+'.png')))
        ev("""()=>{
          __begin(90);window.s=__G.survival;s.timer=150;
          window.move=(x,y,z,yaw=0,pitch=-.25)=>{
            __P.pos.set(x,y,z);__P.yaw=yaw;__P.pitch=pitch;__P.vel.setScalar(0);__P.camY=y;
            __sim(.32,.025);
          };
          window.station=__p5().S;window.grid=station.lampGrid;
          window.snow=__G.fx.snow;
          window.aim=i=>{
            const p=grid.heads[i][4],x=__P.pos.x,z=__P.pos.z;
            __P.yaw=Math.atan2(x-p.x,z-p.z);
            __P.pitch=Math.atan2(p.y-__G.camera.position.y,Math.hypot(x-p.x,z-p.z));
            __sim(.25,.025);
          };
          window.fire=()=>{__input.lmb=__input.lmbPressed=true;__sim(.055,.014);__input.lmb=false;__sim(.046,.016)};
          move(-2.4,0,-21.45);aim(0);
        }""")
        photo('lamp')
        assert ev("grid.heads.length===8&&grid.pools.value.every(p=>p.w===1)")
        assert ev("""()=>{
          const o=__G.camera.position,dir=grid.heads[0][4].clone().sub(o).normalize();
          const h=__phys.raycast(o,dir,70,null,{factionSkip:'us'});
          return h?.box?.tag==='flood';
        }"""),ev("[__P.pos.toArray(),__G.camera.position.toArray(),grid.heads[0][4].toArray()]")
        ev("fire()")
        photo('sparks')
        assert ev("grid.power.damaged.value===1&&grid.pools.value[0].w===0&&grid.pools.value[1].w===1&&station.powered"),ev("grid.power.damaged.value")
        ev("__sim(.81);aim(0);fire();__sim(.69)")
        assert ev("grid.power.damaged.value===1")
        photo('dark')
        print('PASS physical hit, single outage, adjacent floodlight and power independent',flush=True)
        ev("""()=>{
          move(1.16,0,-10);snow.reset();
          __input.down.add('KeyW');__sim(2.32,.017);__input.down.delete('KeyW');
          __sim(.2);window.pathEnd=__P.pos.toArray();move(pathEnd[0],0,pathEnd[2],Math.PI,-.64);
        }""")
        photo('tread')
        print('walk',ev("[pathEnd,snow.feet,snow.wheels,snow.mesh.count]"),flush=True)
        assert ev("snow.feet>5&&snow.mesh.visible&&snow.mesh.count>=snow.feet")
        ev("""()=>{
           window.treadAt=new __THREE.Vector3().setFromMatrixPosition(
              new __THREE.Matrix4().fromArray(snow.mesh.instanceMatrix.array,48));
           __G.fx.explosion(treadAt.clone(),1.83);__sim(.31);
        }""")
        photo('blast')
        ev("__sim(3.3,.026)")
        photo('cut')
        assert ev("snow.mesh.geometry.attributes.stamp.getW(3)===0&&__G.groundFn(treadAt.x,treadAt.z)<-.05"),ev("[treadAt.toArray(),__G.groundFn(treadAt.x,treadAt.z)]")
        ev("move(1,.15,0);snow.reset();__input.down.add('KeyA');__sim(.52);__input.down.delete('KeyA')")
        assert ev("snow.feet===0")
        print('PASS tread orientation and blast removal, excavated terrain, no interior trail',flush=True)
        ev("""()=>{
          s.timer=0;__sim(.07);s.timer=200;s.wave=24;
          const u={role:'btr',team:1,slot:0,lane:'west',vehicle:true,gap:.61,bounty:120};
          s.live.set(700,u);window.rig=s.hostiles.spawn(u,700);
          move(-23,0,-10,Math.PI/2,-.1);__sim(6.91,.025);
          window.under=p=>__G.groundFn(p.x,p.z);
          window.viewHull=()=>{const p=rig.pos;move(p.x+5.35,under(p),p.z+2.52,1.121,-.135)};
          viewHull();
        }""")
        photo('squall')
        assert ev("snow.wheels>16&&s.storm>.14&&__G.crosswind>.61"),ev("[snow.wheels,s.storm,__G.crosswind]")
        ev("rig.hurt(9000,null,'body',0,{support:true});__sim(1.94)")
        photo('fire')
        assert ev("rig.dead&&__G.fx.embers.gain>.47&&__G.fx.lights.some(a=>a.l.intensity>10&&a.t>=a.max)"),ev("[rig.dead,rig.age,__G.fx.embers.gain]")
        ev("__sim(8.55,.027)")
        assert ev("rig.removed&&__G.fx.embers.gain===0&&__G.fx.lights.length===3")
        print('PASS steel tracks, wind gust and reflected light, fixed pool after removal',flush=True)
        ev("""()=>{
          __begin(5);move(-1,.15,0);
          const v=new __THREE.Vector3(0,0,-19);
          __G.fx.explosion(v,2.08);__sim(.32);
        }""")
        photo('campaign')
        assert ev("grid.power.damaged.value===0&&__G.stationBattle&&__G.groundFn(0,-19)<-.15"),ev("[grid.power.damaged.value,__G.groundFn(0,-19)]")
        ev("window.lamp=grid.heads[1][0].clone();window.level=under(lamp);__G.fx.explosion(lamp.clone(),1.16);__sim(.2)")
        assert ev('lamp.y-level>3&&under(lamp)===level')
        assert ev("grid.power.damaged.value===1&&__D.p5.ph==='defend'"),ev("[grid.power.damaged.value,__D.p5.ph]")
        ev("__begin(4);__sim(.15)")
        frame(pg)
        assert ev("grid.power.damaged.value===0&&!station.powered&&Math.abs(__G.groundFn(0,-19))<.01")
        ev("__begin(10);__sim(.2)")
        frame(pg)
        assert ev("!snow.mesh.visible&&!snow.mesh.count&&!__G.storm&&!__G.stationBattle&&!__G.boxes.some(b=>b.breakLamp&&b.tag!=='mineLamp')")
        print('PASS main upload, blackout, crater on mission terrain and reset underground',flush=True)

if __name__=='__main__':
    main()
