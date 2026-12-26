"""Cold, real-time playback with a forced stall. Use a native GPU when profiling.

FILM=flight (default), full or campaign. Use STALL_MS=0 for undisturbed timing.
"""
import os
from qa_browser import game, frame


def reach_ending(pg, ev):
    # Follow the last checkpoint to a successful transmission. Only accelerate
    # gameplay. The last blackout and the entire film run on the real audio clock.
    ev('__begin(7)')
    frame(pg)
    pg.wait_for_function('__A.musicReady')
    ev('''()=>{
      function phase(name,seconds){
        for(let n=0;n<10*seconds&&__fin.ph!==name;n++)__sim(.1);
        if(__fin.ph!==name)throw Error('missed '+name+' at '+__fin.ph);
      }
      phase('bullet',34);
      for(const a of [__fin.kras,__fin.sb]){
        if(a.h.alive)a.h.hurt(500,new __THREE.Vector3(0,0,-1),'torso');
      }
      phase('crawl',9);__sim(2);
      __input.down.add('KeyW');
      const key=__p5().S.keyPos;
      for(let n=0;n<100&&Math.hypot(__P.pos.x-key.x,__P.pos.z-key.z)>1.04;n++)__sim(.2);
      __input.down.delete('KeyW');__input.down.add('KeyF');
      phase('mono',4);__input.down.delete('KeyF');
      phase('end',16);
    }''')
    assert ev("__G.state==='play' && __p5().S.uplink.state==='done'")


def main():
    mode = os.environ.get('FILM', 'flight')
    stall = int(os.environ.get('STALL_MS', '1500'))
    params = os.getenv('FILM_PARAMS', 'q=high' if os.getenv('NATIVE_GPU') else 'q=low') + '&god=1'
    size = (1280,720) if os.getenv('NATIVE_GPU') else (480,270)
    with game(*size, params=params, url=os.getenv('TEST_URL')) as (pg, ev):
        print("menu", ev("""[Math.round(performance.now()),__G.renderer.info.programs.length,
            __G.renderer.info.memory,!!__A.ctx]"""), flush=True)
        assert ev("""__G.state==='title' && !__A.ctx && !__cine.on && !__cine.heli &&
             !__cine.car && !__G.humans.length && !__G.boxes.length && !__G.stillFrame &&
             __p5().S.built && !__p5().S.root.visible && !__p5().S.powered &&
             !localStorage.tiema_ck && !localStorage.tiema_rescue""")
        if mode == 'campaign':
            reach_ending(pg,ev)
        ev("""stall=>{
          const r=__G.renderer, c=__cine;
          const log=window.traceFilm={lines:[],events:[],maxStep:0,maxFrame:0,stall:false,rescue:[],city:[],spoken:[],seeks:0};
          __G.onLine=id=>{if(c.on)log.lines.push([id,c.t]);};
          const start=AudioBufferSourceNode.prototype.start;
          AudioBufferSourceNode.prototype.start=function(...args){
            if(log.stall&&this.buffer===__A.cues.END_CREDITS)log.seeks++;
            return start.apply(this,args);
          };
          let last,t,phase;
          // Several consecutive slow frames form one interruption. The
          // soundtrack should be re-aligned only once when frames recover.
          let remaining=stall>=900?3:1;
          const duration=stall/remaining;
          window.__freeze=false;
          function track(){
            if(!c.on){requestAnimationFrame(track);return}
            let now=performance.now(),step=c.t-(t??c.t),dt=now-(last??now);
            const scene=c.heli?'rescue':c.car?'gulf':'card',state=scene+(__G.stillFrame?' cover':' live');
            if(state!==phase||dt>180)log.events.push([state,+c.t.toFixed(3),Math.round(dt),
              +step.toFixed(3),r.info.programs.length,r.info.memory.geometries,r.info.memory.textures]);
            phase=state;t=c.t;last=now;
            log.maxStep=Math.max(log.maxStep,step);
            if(!log.injected)log.maxFrame=Math.max(log.maxFrame,Math.round(dt));
            log.injected=false;
            if(!__G.stillFrame && c.heli){
              const shot=[48.48,50.06,52.83,54.34,57].findIndex(end=>c.t<end);
              log.rescue[shot]=(log.rescue[shot]||0)+1;
            }
            if(!__G.stillFrame && c.car && c.t>=9.8 && c.t<39.9){
              const shot=[16,21,26,28.17,31.61,34,40].findIndex(end=>c.t<end);
              log.city[shot]=(log.city[shot]||0)+1;
            }
            const id=__A.speaking?.src && __A.speaking.id;
            if(id&&!log.spoken.includes(id))log.spoken.push(id);
            if(remaining>0&&c.t>=48&&c.heli){
              remaining--;
              log.stall=true;log.injected=stall>0;
              const until=performance.now()+duration;
              while(performance.now()<until){}
            }
            if(c.t>=58){
              log.skew=__A.ctx.currentTime-__A.creditsStart-c.t;
              log.done=true;return;
            }
            requestAnimationFrame(track);
          }
          requestAnimationFrame(track);
        }""",stall)
        if mode != 'campaign':
            pg.locator('[data-p=chap]').click()
            pg.locator('[data-film='+mode+']').click()
        pg.wait_for_function("traceFilm.done||window.__errors.length",timeout=150000)
        log=ev('traceFilm')
        print(log,flush=True)
        assert log['stall'] and log['maxStep'] < .3, log['maxStep']
        assert abs(log['skew']) < .35, log['skew']
        if os.getenv('NATIVE_GPU'):
            assert log['maxFrame']<1000, log['maxFrame']
            if stall>=900:
                assert log['seeks']==1, log['seeks']
        assert len(log['rescue'])==5 and all(log['rescue'])
        cues = {'E_NIKO_01':46.2, 'E_NIKO_02':51.6}
        if mode!='flight':
            assert len(log['city'])==7 and all(log['city'])
            cues['E_PRICE_01']=28.5
        for name, start in cues.items():
            times = [t for i,t in log['lines'] if i==name]
            assert len(times)==1 and start<=times[0]<start+.18, (name,times)
            assert name in log['spoken'], (name,log['spoken'])

if __name__=='__main__':
    main()
