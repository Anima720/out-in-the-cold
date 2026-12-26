"""Verify the live, offline speech clock and capture mouth and rescue poses.
Use --images for a close-up of the actual pump rig plus story camera frames.
No morph influence is set by this test. Rendering is muted at the device.
"""
import sys
from qa_browser import frame,game
from runtime import SHOTS

IMAGES='--images' in sys.argv
OUT=SHOTS/'performance'
OUT.mkdir(exist_ok=True)

def main():
    with game(1024,576,'q=medium&god=1&profile=1') as (pg,ev):
        def snap(name):
            if not IMAGES:return
            frame(pg)
            pg.wait_for_function("!document.querySelector('.staging:not([hidden])')")
            pg.screenshot(path=str(OUT/(name+'.png')))
        # An observable jaw opening using the actual skeleton palette, or
        # the worker/pilot morph weights on the active object.
        ev("""()=>{
          window.motion=()=>{const v=__A.speaking,t=__A.ctx.currentTime;
            if(!v?.src)return ['silent',0,0,0];
            const x=v.performer,a=x?.av?.mesh;
            let j=0,bystander=0;
            if(a?.morphTargetInfluences?.length)j=a.morphTargetInfluences[1];
            else if(a?.skeleton){
              const inv=a.skeleton.boneInverses;
              if(inv[20]!==inv[5]){
                const m=inv[5].clone().invert().multiply(inv[20]);
                j=Math.abs(m.elements[6])/.148;
              }
              const o=window.__cine.humans?.[1]?.av?.mesh.skeleton.boneInverses;
              if(o)bystander=+(o[5]!==o[20]);
            }else if(x?.crew){
              j=x.crew.find(o=>o.s<0).face.morphTargetInfluences[1];
              bystander=x.crew.find(o=>o.s>0).face.morphTargetInfluences[1];
            }
            return [v.id,j,bystander,+(t-v.started).toFixed(3)];
          };
          window.mouthView=h=>{
            const m=h.av.mesh,g=m.geometry;
            m.updateMatrixWorld(true);
            const p=new __THREE.Vector3(),q=p.clone();
            let count=0;
            for(let i=0;i<g.attributes.position.count;i++){
              if(g.attributes.region.getX(i)!==4)continue;
              q.fromBufferAttribute(g.attributes.position,i);
              m.applyBoneTransform(i,q);p.add(q);count++;
            }
            p.divideScalar(count).applyMatrix4(m.matrixWorld);p.y+=.047;
            const camera=__G.camera.clone();
            camera.position.copy(p).addScaledVector(h.headFwd,.68);
            camera.position.x+=.095;
            camera.lookAt(p);camera.fov=27;camera.updateProjectionMatrix();camera.updateMatrixWorld();
            const r=__G.renderer,old=r.render;
            r.render=function(s,c,...args){
              if(s===__G.scene&&!s.overrideMaterial)c=camera;
              return old.call(this,s,c,...args)
            };window.restoreLens=()=>{r.render=old;};
          };
        }""")
        def capture(cue,name,seek=.32):
            pg.wait_for_function("id=>__A.speaking?.id===id&&__A.speaking.src",arg=cue,timeout=8000)
            values=ev("""async([cue,target])=>{
              const data=[],ctx=__A.ctx;
              const start=performance.now();await ctx.resume();
              while(performance.now()-start<4500){
                __sim(.004,.004);
                const s=motion();if(s[0]!==cue)break;
                data.push(s);
                if(s[1]>target && s[3]>.05){
                  await ctx.suspend();__sim(.003,.003);data.push(motion());break;
                }
                await new Promise(r=>setTimeout(r,12));
              }
              return data;
            }""",[cue,seek])
            assert values and max(f[1] for f in values)>seek,(cue,values[-6:])
            assert all(f[2]==0 for f in values),values
            assert all(f[1]<.04 for f in values if f[3]<0)
            print('SPEECH',name,values[-1],flush=True)
            snap(name)
            ev('__A.ctx.resume()')
        def press(key):
            pg.keyboard.down(key)
            ev('__sim(.066)')
            pg.keyboard.up(key)
            ev('__sim(.045)')
        ev("""__begin(8,'knock');__sim(.46);__P.pos.set(-9.97,0,-3.1);
              __P.vel.set(0,0,0);__P.yaw=.02;__P.pitch=-.14;__sim(.25)""")
        frame(pg)
        # The gate opens on the third tap. Pause the audio clock before
        # opening it so that screenshot latency cannot skip a syllable.
        press('b');press('b')
        ev('__A.ctx.suspend()')
        press('b')
        ev('__sim(1.64);window.anya=__G.north.anya.h;__G.camHideOff=true;__WP.hidden=true')
        if IMAGES:
            ev('mouthView(anya)')
            snap('anya-closed')
        capture('N_Y06','anya-speaking',.43)
        press('Space')
        assert ev("!__A.speaking||__A.speaking.id!=='N_Y06'")
        assert ev("anya.av.mesh.morphTargetInfluences[1]<.06 && __P.grounded")
        print('PASS Anya, cut to a different speaker, no deferred jump',flush=True)
        if IMAGES:ev('restoreLens()')
        # Move through all five rescue cuts on the same running flight rig.
        ev('window.__cineFree=true;__G.showTitle();__G.replayFilm("full")')
        ev('__sim(28.35-__cine.t,1/30)')
        frame(pg)
        ev('__A.ctx.suspend()')
        ev('__sim(28.55-__cine.t,1/60)')
        capture('E_PRICE_01','driver')
        ev('__sim(46.94-__cine.t,1/30)')
        frame(pg)
        snap('arrival')
        ev("""window.readPass=t=>{
          __sim(t-__cine.t,1/60);
          const c=__G.camera,r=__cine.heli,a=new __THREE.Vector3(),b=a.clone();
          r.winch.getWorldPosition(a);r.hook.getWorldPosition(b);
          return {time:__cine.t,fov:c.fov,length:r.rope.scale.y,distance:a.distanceTo(b),
            base:b.y-.34,beam:r.spot.intensity,hatch:r.door.position.z,
            finite:[...c.position,...c.quaternion,...r.g.position,...r.hook.position].every(Number.isFinite)};
        }""")
        def fly(t,name):
            state=ev("t=>readPass(t)",t)
            assert state['finite'] and abs(state['distance']-state['length'])<.001 and state['beam']>0,state
            assert 33<state['fov']<62,state
            if name:snap(name)
            return state
        assert fly(48.85,'approach')['hatch']==0
        fly(50.9,'headset')
        ev('__A.ctx.suspend()')
        fly(51.64,None)
        capture('E_NIKO_02','reply')
        assert ev('__A.speaking.radio&&!__A.speaking.emitter&&__A.speaking.performer===__cine.heli')
        a=fly(53.51,'cabin');b=fly(54.59,'descent');c=fly(56.94,'signal')
        assert a['hatch']>1 and a['length']<b['length']<c['length'],(a,b,c)
        assert 4.36<c['base']<5.08,c
        ev('__sim(.24)')
        assert ev('!__cine.heli&&!__cine.heliSnd')
        print('PASS acting, separate radio path, stable rescue cameras, cable endpoint and release',c)
if __name__=='__main__':main()
