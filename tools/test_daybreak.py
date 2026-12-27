"""The final gathering, power feed, dawn camera, radio and both exits."""
import sys
from qa_browser import game,frame
from runtime import SHOTS

INIT="""()=>{
    window.toRidge=()=>{
      __begin(90);window.s=__G.survival;window.S=__p5().S;window.sky=__profile.W.sky.material.uniforms;
      window.cues=[];
      const say=s.radio;
      s.radio=(name,info)=>{cues.push(name);say(name,info);};
      s.plan.units=s.plan.units.slice(0,1);
      s.cleared=23;s.timer=0;__sim(.1,.02);__killAll();__sim(.22,.02);
      if(!s.plan.final||s.cleared!==24||s.phase!=='prepare')throw Error('not final prep');
    };
    window.pose=(x,y,z,a=0,b=0)=>{
      __P.pos.set(x,y,z);__P.vel.setScalar(0);__P.camY=y;
      __P.yaw=a;__P.pitch=b;__sim(.27,.03);
    };
    window.dispatch=n=>{
      s.timer=90;s.sent=n;__sim(.14,.035);
    };
    window.win=()=>{
      for(const v of [...s.hostiles.active])v.hurt(1e5,null,'body',0,{support:true});
      __killAll();s.live.clear();s.sent=s.waveKills=s.plan.units.length;__sim(.22,.04);
    };
    toRidge();
}"""

def main():
    with game(1440,810,params="q=high&profile=1&god=1&adaptive=0") as (pg,ev):
        def picture(label):
            frame(pg,4)
            if '--images' in sys.argv:
                pg.screenshot(path=str(SHOTS/('daybreak-'+label+'.png')))
        ev(INIT)
        ev('pose(-2,4.3,-3.3,0,.029);__sim(13,.035)')
        picture('column')
        assert ev("S.column.pairs===20&&cues.filter(n=>n==='ridge').length===1&&s.net.last==='W_RIDGE'"),ev("[S.column.pairs,cues,s.net.last]")
        ev("__sim(6.84,.035);dispatch(12);__sim(4.8,.05)")
        picture('smoke')
        assert ev("s.close.smoke&&!S.column.pairs")
        ev("pose(-1,.15,-4.36,Math.PI);dispatch(32);__sim(.65,.03)")
        picture('outage')
        assert ev("!S.powered&&!S.lamp.intensity&&s.net.last==='W_DARK'"),ev("[S.powered,s.sent,s.net.last]")
        ev("__sim(11.4,.05)")
        picture('power')
        assert ev("S.powered&&S.lamp.intensity&&S.lampGrid.pools.value.some(p=>p.w===1)")
        ev("dispatch(s.plan.units.length-17);__sim(.7,.035)")
        assert ev("s.net.last==='W_DASH'&&['last-push','blackout'].every(k=>cues.filter(n=>n===k).length===1)"),ev("cues")
        print("PASS wave 25 gathering, smoke, outage and last infantry push",flush=True)
        ev("pose(-1,.15,1.16,Math.PI,-.81);win()")
        assert ev("s.phase==='victory'&&s.net.last==='W_WIN'&&__G.state==='play'")
        ev("__sim(3.5,.04)")
        picture('roof')
        assert ev("s.wing.jetActive&&__G.camera.position.y>5.6&&__WP.hidden")
        ev("__sim(3.3,.02)")
        picture('flyover')
        ev("""()=>{
          window.flights=['27 • deck strike aircraft','28 • ridge wingman','29 • ridge wingman']
            .map(name=>__G.scene.getObjectByName(name));
          window.shot=()=>flights.map(o=>{
            const p=o.position.clone().project(__G.camera);
            return [o.position.z,p.x,p.y,p.z];
          });
          window.front=shot();
        }""")
        print("pass",ev("front"),flush=True)
        assert ev("""flights.every(o=>o.visible&&o.parent.visible&&!o.children.some(c=>c.name==='live store'&&c.visible))&&
          flights[0].position.z<flights[1].position.z&&flights[0].position.z<flights[2].position.z&&
          front.every(a=>Math.max(Math.abs(a[1]),Math.abs(a[2]))<.88&&a[3]<1)&&front[1][1]<front[0][1]&&front[2][1]>front[0][1]"""),ev("front")
        assert ev("s.net.last==='W_SUN'&&s.night<.23&&s.wing.jetActive"),ev("[s.net.last,s.night,s.debrief]")
        ev("__sim(.86,.025)")
        picture('ridge')
        assert ev("""shot().every((a,i)=>a[0]<front[i][0]-39&&Math.max(Math.abs(a[1]),Math.abs(a[2]))<.87)&&
          __G.scene.getObjectByName('Ridge / V formation').children.filter(c=>c.name==='wingtip condensation'&&c.visible).length===2"""),ev("shot()")
        ev("__sim(2.24,.04)")
        picture('sun')
        assert ev("!__G.enemies.some(e=>e.h.alive)&&s.night<.01&&__G.state==='play'")
        ev("__sim(2.4,.05)")
        picture('report')
        assert ev("__G.state==='end'&&!s.sunrise&&document.querySelector('.watch-report')&&!document.querySelector('.watch-dawn')")
        assert ev("s.presented&&!document.querySelector('.watch-warm')")
        ev("__G.renderer.info.reset()")
        frame(pg,4)
        assert ev("__G.renderer.info.render.calls===0")
        pg.set_viewport_size({'width':1280,'height':720})
        frame(pg,4)
        assert ev("s.presented&&__G.renderer.info.render.calls>0&&document.activeElement.dataset.a==='retry'")
        print("PASS idle report holds one frame and redraws on resize",flush=True)
        print("PASS interior finish to rooftop, three unarmed jets toward ridge, dawn and report",flush=True)
        ev("toRidge();__input.pressed.add('Enter');__sim(.1);win();__sim(.28);__input.pressed.add('Space');__sim(.08)")
        picture('skipped')
        assert ev("__G.state==='end'&&!s.sunrise&&!document.querySelector('.watch-dawn')&&s.debrief<1.2")
        ev("__begin(5);__D.p5.up=18.1;__sim(.22)")
        picture('mission')
        assert ev("!__G.survival&&S.column.pairs===10&&S.powered&&sky.uNight.value===0&&!__WP.hidden")
        ev("__D.p5.up=24;__sim(.24);")
        assert ev("S.column.pairs===0")
        ev("__begin(10);__sim(.1)")
        assert ev("!__G.relayColumn&&!__G.relayLighting")
        print("PASS skip, restored campaign, approach on upload timeline and mine reset",flush=True)

if __name__=='__main__':
    main()
