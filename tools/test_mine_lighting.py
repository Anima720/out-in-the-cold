"""Exercise a real rifle hit, mine lamps, arm lighting and desk interaction."""
from qa_browser import frame,game
from runtime import SHOTS

def check():
    with game(1344,756,'q=high&adaptive=0&god=1&profile=1') as (pg,ev):
        pg.add_style_tag(content='#ui{visibility:hidden!important}')
        ev("""__begin(10);
            window.grid=__G.mineLamps;
            window.place=(x,z,a,p)=>{
              __P.pos.set(x,0,z);__P.camY=0;__P.vel.setScalar(0);
              __P.yaw=a;__P.pitch=p;__sim(.47,.015);
            };
            window.aimBulb=i=>{
              const to=grid.heads[i].at.clone().sub(__G.camera.position);
              __P.yaw=Math.atan2(-to.x,-to.z);
              __P.pitch=Math.asin(to.y/to.length());
              __sim(.065,.01);
            };void 0""")
        frame(pg,3)
        def take(name):
            frame(pg,3)
            pg.screenshot(path=str(SHOTS/('mine-lit-'+name+'.png')))
        assert ev("grid.heads.length===12&&grid.heads.every(h=>h.box.min.y>3.7)")
        ev('__sim(7.2,.03);place(.2,-12,-.28,.24)')
        take('on')
        assert ev("__profile.PP.scene.resolve.uniforms.mineHeads.value===grid.field&&grid.field[7]===1")
        # Project the light's current socket into the same camera space
        # as the half-resolution contact rays, before and after the hit.
        ev("""window.lampTracked=()=>{
          const h=__profile.PP.gtao.incident;
          const p=grid.lights.find(l=>l.position.z===-16)?.position.clone();
          if(!p)return false;
          p.applyMatrix4(__G.camera.matrixWorldInverse);
          return h.slots.slice(0,h.uniforms.activeLamps.value)
           .some(a=>Math.hypot(a.x-p.x,a.y-p.y,a.z-p.z)<.001&&a.w>0);
        }; void 0""")
        assert ev("lampTracked()")
        before=ev("__WP.sun.intensity")
        ev("__input.rmb=true;__sim(.55);aimBulb(1)")
        take('aim')
        ev("__input.lmb=true;__sim(.042,.008);__input.lmb=false;__input.rmb=false")
        assert ev("grid.heads[1].broken&&grid.field[7]===0&&__G.stats.shots===1")
        take('hit')
        ev("__sim(1);place(.2,-12,-.28,.24)")
        take('off')
        assert not ev("lampTracked()")
        after=ev("__WP.sun.intensity")
        print("arm key intensity",before,after,flush=True)
        assert before>after+.34 and ev("grid.lights.every(l=>l.position.z!==-16||!l.intensity)")
        assert ev("!grid.heads[1].box.breakLamp()")
        ev("grid.shock(grid.heads[2].at.clone().setY(2.3),1.5);__sim(.25,.02)")
        assert ev("grid.heads[2].broken&&grid.field[11]===0&&grid.heads[3].angle!==0")
        ev("__begin(10);__sim(7);place(-.25,-24,-.34,.11);__sim(2);__killAll();__sim(4)")
        assert ev("""grid.heads.every(h=>!h.broken)&&
            __G.boxes.filter(b=>b.tag==='mineLamp').length===12&&__D.cv.ph==='office'""")
        ev("place(3.25,-61.7,-1.55,-.07);__sim(.38)")
        take('office')
        ev("place(8.28,-61.23,0,-.38);__sim(.36)")
        take('desk')
        assert ev("grid.lights.some(l=>l.position.x>8&&l.distance===2.3)")
        ev("__input.down.add('KeyF');__sim(.83)")
        take('fold')
        assert .6<ev('__D.cv.hold')<1.1
        ev("place(5.4,-61.1,-1.1,-.21);__input.down.clear();__sim(.73)")
        assert ev("__D.cv.hold===0&&__D.cv.fold<.001&&__D.ck===10")
        ev("place(8.29,-61.25,0,-.39);__input.down.add('KeyF');__sim(1.45)")
        take('closed')
        assert ev("__D.ck===10&&__G.scene.getObjectByName('Mine manifest').visible")
        ev("__sim(.35);__input.down.clear()")
        assert ev("__D.ck===11&&__D.cv.intel&&!__G.scene.getObjectByName('Mine manifest').visible")
        ev("place(.1,-79,.16,-.1)")
        assert ev("grid.lights.slice(0,4).every(l=>l.distance===13.5)")
        ev("__begin(90);__sim(.35)")
        frame(pg)
        assert ev("!__G.boxes.some(b=>b.tag==='mineLamp')&&!__profile.PP.scene.resolve.uniforms.dust.value")
        print("PASS rifle, blast, hanging lamps, lighting, checkpoint, laptop cancel and pickup, then defence")

if __name__=='__main__':
    check()
