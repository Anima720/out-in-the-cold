"""Exercise the actual packaged watch, plus its campaign handoff."""
from qa_browser import game,frame
from runtime import SHOTS
import sys

def main():
    with game(1280,720,'q=medium&profile=1') as (pg,ev):
        def capture(name):
            if '--images' in sys.argv:
                frame(pg)
                pg.screenshot(path=str(SHOTS/('dawn-'+name+'.png')))
        ev("""() => {
          __begin(90);__P.god=false;__sim(.32,.02);
          window.s=__G.survival;
          __input.rmb=true;__sim(.32,.02);
          __input.pressed.add('Enter');__sim(.34,.02);
          for(let i=0;i<22&&!s.kills&&__P.alive;i++){
            const h=__G.enemies.find(e=>e.active&&e.h.alive&&!e.h.hidden)?.h;
            if(!h)break;
            const d=h.j[0].clone().sub(__G.camera.position);
            __P.yaw=Math.atan2(-d.x,-d.z)-__P.recoilY;
            __P.pitch=Math.atan2(d.y,Math.hypot(d.x,d.z))-__P.recoilP;
            __sim(.025,.0125);__input.lmb=true;__sim(.035,.0175);
            __input.lmb=false;__sim(.075,.025);
          }
          __input.lmb=__input.rmb=false;__P.yaw=__P.pitch=0;
          function walk(key,cond){
            __input.down.add(key);
            for(let n=0;n<100&&cond();n++)__sim(.05,.025);
            __input.down.delete(key);__sim(.3,.025);
          }
          walk('KeyS',()=>__P.pos.z<6.57);
          walk('KeyA',()=>__P.pos.x> -1.78);
        }""")
        assert ev("s.kills===1&&!__P.god&&__P.pos.z>6&&__P.pos.x< -1.6")
        ev("""window.closest=100;window.sweep=false;
          for(let i=0;i<148&&s.phase==='combat';i++){
            __sim(.46,.04);
            sweep ||= !!s.post?.entries;
            for(const e of __G.enemies)if(e.h.alive)closest=Math.min(closest,e.h.pos.distanceTo(__P.pos));
          }""")
        checks=ev("[s.cleared,s.phase,s.kills,sweep,closest,s.waveTime]")
        print('rear door',checks,flush=True)
        assert checks[0]==0 and checks[3] and (checks[4]<12 or ev("!!s.overrun"))
        ev("""() => {
          __begin(90);window.s=__G.survival;
          __P.god=true;__P.pos.set(1.5,4.3,-2.95);__P.yaw=0;__sim(.32,.02);
          __input.pressed.add('Enter');
          for(let i=0;i<225&&!(s.post?.held>1);i++)__sim(.4,.04);
        }""")
        assert ev("s.post?.held>0&&!document.querySelector('.watch-border').hidden")
        capture('capture')
        ev("""__P.pos.set(-3,.15,1);__sim(2,.04)""")
        assert ev("s.phase==='combat'&&s.post.held===0")
        ev("""__P.pos.set(0,0,28);
          for(let i=0;i<180&&s.phase==='combat';i++)__sim(.5,.04);__sim(2,.04)""")
        assert ev("!!s.overrun&&s.phase==='dead'&&s.cleared===0&&document.querySelector('.watch-report h2').textContent==='雷达站被攻占'")
        capture('overrun')
        print('PASS infantry cross south door, recapture clears clock, unattended room lost',flush=True)
        ev("""() => {
          __begin(90);window.s=__G.survival;__P.god=true;
          s.timer+=120;
          const e=s.spawn({role:'ak',team:1,slot:0,lane:'north'},1);
          window.r=e;window.h=e.h;
          h.pos.set(-7.1,0,-22.83);h.vel.set(0,0,0);h.yaw=Math.PI;
          h.aim.set(0,0,1);h.grounded=true;h.firstPose=true;h.animate(0);
          __P.pos.set(-11.7,0,-21.1);__P.pitch=-.16;__P.yaw=-Math.PI/2;
          r.takeSpot({x:-7.1,z:-16,post:true,lean:0,tier:2},[{x:-7.1,z:-16}]);
          r.watch.spaceAt=r.watch.nextBound=1e5;r.watch.bound=false;
          r.watch.anchorWalk=h.pos.clone();__sim(.22,.01);
        }""")
        capture('rise')
        ev('__sim(.27,.01)')
        capture('vault')
        print("vault",ev("[!!h.vault,h.pos.toArray(),r.state,r.path]"),flush=True)
        assert ev("!!h.vault&&h.pos.y>1.32&&h.j.every(v=>Number.isFinite(v.length()))")
        ev('__sim(.85,.01)')
        assert ev("!h.vault&&h.grounded&&h.pos.z> -20.3&&h.pos.y<.2")
        ev("""h.feed.left=0;__P.pos.set(-11.7,0,h.pos.z);__P.pitch=-.14;__sim(.93,.01)""")
        capture('reload')
        assert ev("h.feed.left===0&&r.state==='reload'&&!r.hasTok&&h.reloadPhase>.25")
        ev('__sim(1.56,.01)')
        assert ev("h.feed.left===30&&h.feed.changes===1")
        print('PASS full vault over actual barrier, grounded landing and physical AK magazine',flush=True)
        ev("""__begin(5);__sim(.18,.03)""")
        assert ev("!__G.survival&&!document.querySelector('.watch-status')&&!!__G.mg5")
        print('PASS return to campaign defenses',flush=True)

if __name__=='__main__':
    main()
