"""Radar station. Verify the actual lit render, equipment, construction and collision."""
from qa_browser import game, frame


def main():
    with game(1440,810,params="q=high&adaptive=0&god=1&profile=1") as (pg,ev):
        ev("""__begin(90);__sim(.04);
          window.s=__G.survival;
          s.timer=500;s.money=8800;
          window.moveToField=(x,y,z,yaw=0,pitch=-.31)=>{
            const p=__P;
            p.pos.set(x,y,z);p.vel.set(0,0,0);p.yaw=yaw;p.pitch=pitch;p.camY=y;
            __sim(.52,.033);
          };
          window.roofView=x=>{
            const z=-2.36;
            moveToField(x,4.3,z,Math.atan2(x-1,z+19),Math.atan2(1-5.81,Math.hypot(x-1,z+19)));
          };
          window.tapField=k=>{__input.pressed.add('Key'+k);__sim(.05);};
          window.work=(id,dt)=>{
            const key=id===11?'KeyJ':'KeyK';
            __input.pressed.add(key);__input.down.add(key);__sim(dt,.021);
          };
          window.handsFree=()=>{
            __input.down.delete('KeyJ');__input.down.delete('KeyK');__sim(.13);
          };
          roofView(-.6);void 0;""")
        frame(pg,3)
        # Read back during the same animation frame, before a non-preserved
        # framebuffer is discarded. Count contiguous black tiles as well as
        # the overall fraction. This catches the old NaN bloom on the roof.
        ev("""window.inspectSnow=()=>new Promise(resolve=>requestAnimationFrame(()=>{
          const canvas=document.createElement('canvas');
          canvas.width=720;canvas.height=405;
          const ctx=canvas.getContext('2d');
          ctx.drawImage(__G.renderer.domElement,0,0,720,405);
          const pixels=ctx.getImageData(0,0,720,405).data;
          let dark=0,longest=0,bright=0;
          for(let y=0;y<405;y++){
            let run=0;
            for(let x=0;x<720;x++){
              const i=(y*720+x)*4;
              const value=Math.max(pixels[i],pixels[i+1],pixels[i+2]);
              if(value<=1){dark++;run++;}else run=0;
              if(value>75)bright++;
              longest=Math.max(longest,run);
            }
          }
          resolve([dark,longest,bright]);
        }));void 0;""")
        stats=[]
        for x in [-.6,-.88,-.47,-.23]:
            ev(f'roofView({x})')
            frame(pg)
            dark,streak,bright=ev("inspectSnow()")
            stats.append([dark,streak,bright])
            assert dark<2100 and streak<90 and bright>12000,stats
        print('PASS floodlights, moving roof views and bloom',stats,flush=True)

        ev("""window.slot=id=>__p5().S.rack.find(r=>r.id===id);
          moveToField(4.5,0,3.55,Math.PI,-.49);
          """)
        frame(pg)
        assert ev("""__p5().S.rack.length===4&&__p5().S.rack.every(r=>
          r.gun.visible&&r.gun.geometry===r.views[0])&&!s.claimed.size""")
        ev("tapField('F');__sim(.83)")
        assert ev("""__WP.launch==='rpg'&&s.claimed.size===1&&s.claimed.has('rpg')&&
          !slot('rpg').gun.visible&&slot('svd').gun.visible""")
        ev("moveToField(4.5,.15,3.8,Math.PI);tapField('F');__sim(.21)")
        assert ev("s.claimed.size===1")
        print('PASS pickup matches visible weapons on the south wall',flush=True)

        ev("""s.stock[11]=s.stock[12]=true;moveToField(4,0,1);work(11,1.56)""")
        assert ev("s.building?.valid===false&&s.stock[11]&&!s.covers?.length")
        ev("handsFree();moveToField(0,0,-18);work(12,1.98)")
        assert ev("s.building?.valid===false&&s.stock[12]&&!s.sentries.length")
        ev("handsFree();moveToField(5.38,4.3,1);work(11,1.53);handsFree()")
        assert ev("""!s.stock[11]&&s.covers.length===1&&s.covers[0].box.enabled&&
           !s.covers[0].pit&&!s.dug?.length&&s.covers[0].pos.y===4.3""")
        ev("work(12,1.96)")
        assert ev("s.building?.valid===false&&s.stock[12]&&!s.sentries.length")
        ev("handsFree();moveToField(-5,4.3,3.83);work(12,1.98);handsFree()")
        assert ev("s.sentries.length===1&&!s.stock[12]&&s.sentries[0].pos.y===4.3")
        print('PASS protected access lanes, roof sandbags and tripod footprint',flush=True)
        ev("""window.bag=s.covers[0];window.post=s.sentries[0];
          post.hurt(360);bag.hurt(460);""")
        assert ev("post.hp===5&&bag.hp===20&&post.box.enabled&&bag.box.enabled")
        ev("post.hurt(10);bag.hurt(22)")
        assert ev("""post.dead&&bag.dead&&!s.sentries.length&&!s.covers.length&&
          !post.group.parent&&!bag.group.parent&&
          !__G.boxes.includes(bag.box)&&!__G.boxes.includes(post.box)""")
        ev("""s.stock[11]=true;moveToField(12,0,-16.48);work(11,1.53);handsFree();
          window.hole=s.dug[0];moveToField(hole.x,0,hole.z);__sim(.33);""")
        assert ev("""()=>{const h=s.earth.height(hole.x,hole.z);
          return h<-.38&&Math.abs(__P.pos.y-h)<.041&&s.earth.mesh.parent&&
            Math.abs(__G.groundFn(hole.x,hole.z)-h)<.001;}""")
        ev("window.cut=s.earth.mesh;__begin(5);__sim(.08)")
        frame(pg)
        assert ev("""!__G.survival&&!cut.parent&&!s.dug.length&&
          Math.abs(__G.groundFn(hole.x,hole.z))<.01""")
        print('PASS damage, removal, snow excavation and campaign restoration',flush=True)


if __name__=='__main__':
    main()
