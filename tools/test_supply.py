"""Pins must advertise reachable guns in both station modes, never empty hooks."""
from qa_browser import game, frame
from runtime import SHOTS
import sys


def main():
    with game(1440,810,'q=high&adaptive=0&profile=1&god=1') as (pg,ev):
        def photo(name):
            frame(pg, 3)
            if '--images' in sys.argv:
                pg.screenshot(path=str(SHOTS/('supply-'+name+'.png')))
        ev("""()=>{
          window.pins=[];
          const draw=CanvasRenderingContext2D.prototype.fillText;
          CanvasRenderingContext2D.prototype.fillText=function(t,...a){
            if(this.canvas.closest('.minimap')&&['枪架','已领完'].includes(t))pins.push(t);
            return draw.call(this,t,...a);
          };
          window.rackMove=(x,z,pitch=-.13)=>{
            __P.pos.set(x,.15,z);__P.vel.setScalar(0);
            __P.yaw=Math.PI;__P.pitch=pitch;__P.camY=.15;
            __sim(.43,.025);
          };
          window.rackUse=()=>{__input.pressed.add('KeyF');__sim(.81,.022)};
          __begin(90);window.s=__G.survival;s.timer=320;
          rackMove(3.15,-2.4);window.rack=__p5().S.rack;
        }""")
        photo('wide')
        assert ev("pins.at(-1)==='枪架'&&rack.guide.visible&&rack.every(r=>r.available&&r.gun.visible)"),ev("pins")
        for i,w in enumerate(['pkm','svd','saiga','rpg']):
            ev("rackMove(rack[%d].pos.x,3.17,-.49)" % i)
            if i==0:
                photo('reach')
            assert ev("rack[%d].gun.material.emissiveIntensity>.43" % i)
            ev("rackUse()")
            assert ev("id=>s.claimed.has(id)&&[__WP.prim,__WP.launch].includes(id)&&!rack.find(r=>r.id===id).gun.visible", w),w
            ev("rackUse()")
            assert ev("s.claimed.size")==i+1
        ev("rackMove(3.15,-2.4)")
        photo('empty')
        assert ev("!rack.guide.visible&&pins.at(-1)==='已领完'")
        print('PASS all four visible guns, map symbol, empty slot and single claim',flush=True)
        for level in (4,5):
            ev("__begin(%d);rackMove(3.15,-1.8)"%level)
            photo('campaign'+str(level))
            assert ev("pins.at(-1)==='枪架'&&rack.guide.visible&&rack.every(r=>r.gun.visible)")
            ev("rackMove(2.7,3.08,-.46);rackUse()")
            assert ev("__WP.prim==='svd'&&!rack[1].available"),ev("[__WP.prim,__D.p5.ph]")
            ev("__WP.launch='igla';__WP.hasIgla=true;rackMove(4.5,3.17,-.42);rackUse()")
            assert ev("__WP.launch==='igla'&&!rack[3].available")
        ev("pins.length=0;__begin(1);__sim(.5)")
        frame(pg)
        assert ev("!pins.length")
        print('PASS before power, upload defense, protected Igla and train cleanup',flush=True)


if __name__=='__main__':
    main()
