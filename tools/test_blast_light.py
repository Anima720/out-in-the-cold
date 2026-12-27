"""Test real HDR coverage against controlled near/far occlusion on the watch roof."""
from qa_browser import game,frame

def check():
    with game(1280,720,'q=high&adaptive=0&profile=1&god=1') as (pg,ev):
        ev('__begin(90)')
        frame(pg,4)
        ev("""()=>{
          __P.pos.set(1.45,4.3,-3.05);__P.camY=4.3;__P.pitch=.15;__P.yaw=0;__sim(.75,.016);
          const T=__THREE,r=__G.renderer,c=__G.camera,g=__G.fx.clouds;
          const v=new T.Vector3();
          window.atDepth=d=>c.getWorldDirection(v).multiplyScalar(d).add(c.position).clone();
          window.wall=new T.Mesh(new T.BoxGeometry(1.91,1.37,.2),new T.MeshBasicMaterial({color:0x49525c}));
          wall.position.copy(atDepth(3));wall.quaternion.copy(c.quaternion);__G.scene.add(wall);
          window.emit=(age=.237)=>{
            g.clear();
            const pos=atDepth(8);
            pos.y-=1.3*(.224+.547*(1-Math.exp(-5.17*age))+2.02*age);
            g.ignite(pos,1.3,.7);g.update(age,0,0);
          };
          window.sampleGas=()=>{
            const rt=g.target;
            const pixels=new Uint16Array(24*24*4);
            r.readRenderTargetPixels(rt,(rt.width>>1)-12,(rt.height>>1)-12,24,24,pixels);
            let count=0,energy=0;
            for(let i=0;i<pixels.length;i+=4){
              if(pixels[i+3]>0)count++;
              energy+=T.DataUtils.fromHalfFloat(pixels[i]);
            }
            return {count,energy,h:rt.height,shade:__profile.PP.scene.resolve.uniforms.sootCount.value,
              gl:r.getContext().getError(),programs:r.info.programs.length,blending:g.resolve.visible};
          };
          window.originalCount=r.info.programs.length;
          emit();
        }""")
        def measure():
            frame(pg,3)
            p=ev("sampleGas()")
            assert p['gl']==0 and p['blending'],p
            return p
        blocked=measure()
        assert blocked['count']==blocked['energy']==0,blocked
        ev('wall.position.copy(atDepth(15))')
        free=measure()
        assert free['count']==576 and free['energy']>36 and free['h']==360,free
        ev('emit(.584)')
        old=measure()
        assert old['shade']==1,old
        ev('__G.fx.flash(atDepth(8),0xff8933,352,12,.23,0)')
        lit=measure()
        assert lit['energy']>old['energy']*1.16,(old,lit)
        assert lit['programs']==blocked['programs']
        print('PASS central 576 HDR samples, blocked then visible, flash transmission and shadow',blocked,free,old,lit,flush=True)
        ev("wall.removeFromParent();wall.geometry.dispose();wall.material.dispose();__profile.setQuality('medium')")
        frame(pg,4)
        ev('emit()')
        medium=measure()
        assert medium['h']==240 and not medium['shade'],medium
        ev("__profile.setQuality('low')")
        frame(pg,5)
        assert ev("!__G.fx.clouds.target&&!__G.fx.clouds.resolve.visible")
        ev("__profile.setQuality('high')")
        frame(pg,4)
        ev("emit();__begin(4)")
        frame(pg,4)
        final=ev("[__G.fx.clouds.pending.length,__G.fx.clouds.resolve.visible,__G.renderer.getContext().getError()]")
        assert final==[0,False,0],final
        print('PASS set changes, quality fallback and clearing after return to campaign',flush=True)

if __name__=='__main__':check()
