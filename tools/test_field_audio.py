"""Exercise Web Audio in the game. Set CAPTURE_MIX=1 to keep short local review clips."""
import os, base64
from runtime import SHOTS
from qa_browser import game

def main():
    with game(params='q=low&god=1') as (pg,ev):
        def record(key):
            if not os.getenv('CAPTURE_MIX'):
                return
            raw=ev("""async()=>{
              const dest=__A.ctx.createMediaStreamDestination(), chunks=[];
              __A.comp.connect(dest);
              const r=new MediaRecorder(dest.stream,{mimeType:'audio/webm;codecs=opus'});
              r.ondataavailable=e=>chunks.push(e.data);
              const ready=new Promise(resolve=>r.onstop=resolve);r.start();
              for(let i=0;i<48;i++){__sim(.1);await new Promise(res=>setTimeout(res,100));}
              r.stop();await ready;__A.comp.disconnect(dest);
              for (const t of dest.stream.getTracks()) t.stop();
              const reader=new FileReader();
              const done=new Promise(res=>reader.onload=()=>res(reader.result.split(',')[1]));
              reader.readAsDataURL(new Blob(chunks));return done;
            }""")
            (SHOTS/(key+'.webm')).write_bytes(base64.b64decode(raw))
        ev("__begin(10);__sim(.5)")
        pg.wait_for_function("__A.musicReady&&__A.recorded&&__A.ctx.state==='running'")
        assert ev("""__A.cues.DISPATCH.duration>4 && __A.cues.ALLHOME.duration>4.7 &&
            __A.b.glass.duration>2 && __A.b.knocks.duration>2 &&
            __A.b.heli._loop[0]===.15 && __A.b.track._loop[1]===4.65 &&
            __A.b.train!==__A.b.track && __A.trainLoop.name==='track'""")
        assert ev("__A.field.space==='tunnel'")
        ev("__sim(6)")
        record("mix_mine")
        print("PASS decoded six assets, vehicle loops independent of the motor, mine reflections")
        ev("__begin(1); __sim(.88)")
        assert ev("__A.field.space==='open' && __A.field.mode==='fight' && __A.field.pressure>0")
        record("mix_rail")
        # A zero-length frame is normal while waiting for the mouse lock.
        # A stagger must not poison the weapon pose or its next spatial shot.
        recoil=ev("""()=>{
          const e=__G.enemies.find(v=>v.h.alive && v.h.hp>2 && !v.h.downed && v.kind!=='gunner' && !v.h.sit);
          const h=e.h;
          h.hurt(1,new __THREE.Vector3(0,0,-1),'torso',2);
          const initial=h.pos.clone(),hold=e.stagT;
          for(let i=0;i<3;i++){e.update(0);h.update(0)}
          const still=h.pos.equals(initial)&&e.stagT===hold;
          const finite=()=>[h.pos,h.vel,...h.j].every(p=>Number.isFinite(p.lengthSq()));
          const ok=finite();
          for(let i=0;i<20;i++){e.update(1/60);h.update(1/60)}
          const fire=__play('ak_far',{pos:h.j[16],vol:.2});
          return [hold>0,still,ok,finite(),h.spd,h.j[16].toArray(),fire!=null]
        }""")
        assert recoil[:4]==[True]*4 and recoil[6],recoil
        print('PASS a hit during a zero-time render, recovery and spatial shot',recoil)
        ev("__begin(5);__P.pos.set(-1,.15,-2); __sim(1.1)")
        assert ev("__A.field.space==='room'"),ev("[__A.space,__A.field.space,__P.pos.toArray()]")
        ev("__play('glass',{pos:__P.pos,vol:.4,rev:.16})")
        record('mix_station')
        ev("__P.pos.set(0,0,18);__sim(.65)")
        assert ev("__A.field.space==='open'")
        print('PASS train, station, exterior acoustic transitions and adaptive combat mix')
if __name__=='__main__':
    main()
