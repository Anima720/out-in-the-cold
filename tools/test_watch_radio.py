"""Test the actual WebAudio and caption handoffs at the station and the carrier."""
from qa_browser import game,frame


def main():
    with game(960,540,params="q=low&god=1&profile=1") as (pg,ev):
        pg.set_default_timeout(120000)
        ev("""__begin(90,'sortie');
          window.preparing=[];
          window.firstDeckDraw=[];
          (()=>{
            const r=__G.renderer,draw=r.render;
            r.render=function(scene,camera){
              const film=__G.wingFilm;
              if(film?.scene===scene&&firstDeckDraw.length<2)
                firstDeckDraw.push([film.time,!!document.querySelector('.staging.deck-loading:not([hidden])'),!!__A.speaking]);
              return draw.apply(this,arguments);
            };
            requestAnimationFrame(function check(){
              const film=__G.wingFilm;
              const card=document.querySelector('.staging.deck-loading:not([hidden])');
              if(film&&card){
                preparing.push([card.querySelector('small').textContent,film.time,!!__A.speaking]);
                requestAnimationFrame(check);
              }
            });
          })();""")
        frame(pg,3)
        stages=ev("preparing")
        assert len(stages)>=5 and all(v[1:]==[0,False] for v in stages),stages
        assert ev("firstDeckDraw[0][0]===0&&firstDeckDraw[0][1]&&!firstDeckDraw[0][2]")
        assert ev("!document.querySelector('.staging:not([hidden])')&&__G.wingFilm.time===0")
        print('PASS silent preparation and first draw behind the loader',flush=True)
        pg.wait_for_function("__A.ctx.state==='running'&&__A.voFiles.W_DECK")
        # Audio runs on a real clock, even with frozen gameplay. SwiftShader
        # can miss an entire short line between two animation frames. Retain
        # the actual source at start() and assert its buffer, label and route.
        ev("""(()=>{
            const p=AudioBufferSourceNode.prototype,start=p.start;
            p.start=function(...args){
              const result=start.apply(this,args);
              if(__A.speaking?.src===this)window.lastSpeech=__A.speaking;
              return result;
            };
          })();
          window.callSign=()=>document.querySelector('.watch-radio:not([hidden])');
          window.tap=k=>{__input.pressed.add(k);__sim(.04);};
          window.rx=()=>[lastSpeech.id,lastSpeech.radio,callSign()?.dataset.source,
            callSign()?.querySelector('span').textContent];void 0;""")

        def voice(cue,role,radio=True):
            pg.wait_for_function("cue=>window.lastSpeech?.id===cue&&lastSpeech.src.buffer.duration>0",
                                 arg=cue,polling=40,timeout=30000)
            data=ev("rx()")
            assert data[:3]==[cue,radio,role] and len(data[3])>1,(cue,data)

        for t,cue,role in [(.73,'W_DECK','WATCH'),(6.93,'W_CHECK','ARC'),
                           (11.97,'W_GO','WATCH'),(19.94,'W_FLY','ARC')]:
            ev(f"__sim({t}-__G.wingFilm.time,.04);")
            voice(cue,role)
        ev("__sim(4.24,.035);")
        frame(pg,3)
        assert ev("""!__G.wingFilm&&!__G.deckVO&&!__A.speaking&&
          document.querySelectorAll('.watch-radio').length===1&&__G.survival.net.count===0""")
        print('PASS four deck calls and complete handoff',flush=True)
        ev("""window.s=__G.survival;__sim(.71);""")
        voice('W_BRIEF','WATCH')
        ev("""s.timer=80;__sim(2.95,.03);s.stock[6]=2;tap('Digit6');""")
        voice('W_AIR','FALCON')
        ev("""__sim(5.67,.036);""")
        voice('W_LAND','FALCON',False)
        assert ev("""lastSpeech.emitter===s.squad[0].h&&lastSpeech.distance>0&&
          lastSpeech.performer===lastSpeech.emitter""")
        ev("""s.radio('hostile-btr',{id:-2,kind:'btr'});__sim(.09)""")
        assert ev("s.net.last==='W_LAND'")
        print('PASS delivery and positional speech, stale warning rejected',flush=True)
        ev("""s.stock[9]=true;tap('Digit9');__sim(.084);""")
        voice('W_TRANSFER','FALCON')
        ev("tap('Space');__sim(.138)")
        voice('W_FIGHT','WATCH')
        assert ev("""__G.sortie.f.phase==='active'&&!__G.sortie.f.shots.length""")
        ev("""__input.down.add('KeyF');__sim(.83,.032);__input.down.delete('KeyF');__sim(.32)""")
        assert ev("__G.sortie.f.phase==='return'")
        voice('W_HOME','WATCH')
        ev("__sim(2.58,.03)")
        assert ev('!__G.sortie&&__P.enabled&&!s.relief')
        print('PASS transfer and control calls without firing on skip',flush=True)
        ev("""__begin(90,'sortie');__sim(.7)""")
        voice('W_DECK','WATCH')
        ev("tap('Space')")
        assert ev("!__A.speaking&&!__G.deckVO&&!__G.wingFilm&&__G.survival")
        frame(pg)
        ev("""__sim(.77);__begin(30);__sim(.12)""")
        assert ev("""!__G.survival&&!__A.speaking&&!document.querySelector('.watch-radio')""")
        print('PASS skipped intro and campaign cleanup',flush=True)
        ev("""__begin(90,'sortie');window.skipped=__G.wingFilm;
          requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>{
            window.partial=[skipped.time,skipped.scene.children.length];
            __input.pressed.add('Space');
          })));void 0;""")
        frame(pg,3)
        after=ev("""[partial,skipped.scene.children.length,!!__G.wingFilm,!!__G.deckVO,
          __G.survival?.phase,!!document.querySelector('.staging:not([hidden]),#deck-caption'),
          __input.pressed.has('Space'),__G.renderer.getContext().getError()]""")
        assert after[0][0]==0 and after[0][1]>0 and after[1:]==[0,False,False,"prepare",False,False,0],after
        print('PASS loading skip, stage release and no Space passed to player',flush=True)


if __name__=='__main__':
    main()
