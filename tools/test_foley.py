"""Test the cue paths through the bundled game and real Web Audio buffers.
With CAPTURE_MIX=1 also record the entire ride in real time for listening.
"""
import base64
import os
from runtime import SHOTS
from qa_browser import game

def main():
    with game(params='q=low&god=1') as (pg,ev):
        ev("__begin(10);__sim(.24)")
        pg.wait_for_function("__A.musicReady&&__A.recorded&&__A.ctx.state==='running'")
        ev("""()=>{
          const names='grating foldgate gatebolt liftbell taut roller ratchet hoist brake unfoldgate stock ammo ignition breaker genset sling snap cloth panel push'.split(' ');
          const start=AudioBufferSourceNode.prototype.start;
          window.log=[];
          AudioBufferSourceNode.prototype.start=function(...args){
            const id=names.find(n=>__A.b[n]===this.buffer);
            if(id)log.push([id,+(__D.cv?.rideT||0).toFixed(3),this.loop,this.loopStart,this.loopEnd]);
            return start.apply(this,args);
          };
        }""")
        assert ev("""['hoist','genset','blaze','sled','train'].every(k=>{
          const b=__A.b[k];return b._loop[0]===.15&&b._loop[1]===7.95&&b.duration>8
        }) && new Set(['hoist','genset','track','train','sled','blaze'].map(n=>__A.b[n])).size===6
          && __A.b.ui===__A.b.push && __A.b.ui!==__A.b.beacon && __A.b.kill===__A.b.scorehit""")
        ev("__D.cv.ph='board';__P.pos.set(0,0,-121.6);__sim(.09)")
        assert ev("log.some(e=>e[0]==='grating')"),ev("log")
        ev("__begin(20);log.length=0;__sim(.3)")
        assert ev("__A.space==='tunnel'&&__A.field.space==='tunnel'&&__D.cv.ph==='ride'")
        if os.getenv('CAPTURE_MIX'):
            raw=ev("""async()=>{
              const dest=__A.ctx.createMediaStreamDestination(), chunks=[];
              __A.comp.connect(dest);
              const r=new MediaRecorder(dest.stream,{mimeType:'audio/webm;codecs=opus'});
              r.ondataavailable=e=>chunks.push(e.data);
              const ready=new Promise(resolve=>r.onstop=resolve);r.start();
              const t=performance.now();
              for(let i=1;i<=720;i++){
                __sim(1/30,1/60);
                await new Promise(res=>setTimeout(res,Math.max(0,t+1000*i/30-performance.now())));
              }
              r.stop();await ready;__A.comp.disconnect(dest);
              for(const track of dest.stream.getTracks())track.stop();
              const reader=new FileReader();
              const done=new Promise(res=>reader.onload=()=>res(reader.result.split(',')[1]));
              reader.readAsDataURL(new Blob(chunks));return done;
            }""")
            (SHOTS/'hoist-mix.webm').write_bytes(base64.b64decode(raw))
        else:
            ev("__sim(23.8,1/40)")
        log=ev("log")
        cues=[e[0] for e in log if e[0] not in ('roller','sling','snap','cloth','push')]
        assert cues==['foldgate','gatebolt','liftbell','liftbell','liftbell','taut','hoist',
                      'ratchet','ratchet','brake','unfoldgate'],log
        hoist=next(z for z in log if z[0]=='hoist')
        assert hoist[2:]==[True,.15,7.95] and 4.48<=hoist[1]<4.55,hoist
        assert 22<=sum(e[0]=='roller' for e in log)<=26
        assert ev("__D.cv.ph==='top'&&!__D.cv.rideSnd&&__A.space==='room'&&![...__A.loops].some(h=>h.name==='hoist')")
        print("PASS boarding, gate and bolt, three bells, hoist, guide spacing, landing and release",flush=True)
        ev("""()=>{
          __begin(4);log.length=0;
          __P.pos.set(1,.15,3);__sim(.23);
          __P.pos.set(-8.9,.12,1.2);__P.vel.setScalar(0);__input.down.add('KeyF');
          __sim(.73);__input.down.delete('KeyF');__sim(.27);
        }""")
        assert ev("!log.some(z=>z[0]==='ignition')")
        ev("__input.down.add('KeyF');__sim(1.55);__input.down.delete('KeyF');__sim(2.7)")
        assert ev("log.filter(z=>['ignition','breaker','genset'].includes(z[0])).map(z=>z[0]).join(',')==='ignition,breaker,genset'"),ev("[log,__P.pos.toArray(),__p5().P5?.ph]")
        ev("""()=>{
          __begin(90);log.length=0;__G.survival.timer=300;
          const slot=__p5().S.rack[1];
          __P.pos.set(slot.pos.x,.15,3.17);__P.vel.setScalar(0);
          __P.yaw=Math.PI;__P.pitch=-.49;__P.camY=.15;__sim(.4);
          __input.pressed.add('KeyF');__sim(.81);
        }""")
        assert ev("log.some(e=>e[0]==='stock') && [...__A.loops].filter(s=>s.name==='genset').length===1")
        ev("__begin(1);__sim(.18)")
        assert ev("![...__A.loops].some(s=>s.name==='genset'||s.name==='hoist')")
        print('PASS generator cancellation, cold start, power, single running motor, rack and return',flush=True)

if __name__=='__main__':
    main()
