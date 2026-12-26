"""Test the actual WebAudio and caption handoffs at the station and the carrier."""
from qa_browser import game,frame


def main():
    with game(960,540,params="q=low&god=1&profile=1") as (pg,ev):
        pg.set_default_timeout(120000)
        ev("""__begin(90,'sortie');void 0;""")
        frame(pg)
        pg.wait_for_function("__A.ctx.state==='running'&&__A.voFiles.W_DECK")
        ev("""window.callSign=()=>document.querySelector('.watch-radio:not([hidden])');
          window.tap=k=>{__input.pressed.add(k);__sim(.04);};
          window.rx=()=>[__A.speaking?.id,__A.speaking?.radio,callSign()?.dataset.source,
            callSign()?.querySelector('span').textContent];void 0;""")

        def voice(cue,role,radio=True):
            data=ev("rx()")
            assert data[:3]==[cue,radio,role] and len(data[3])>1,(cue,data)
            pg.wait_for_function("__A.speaking?.src?.buffer?.duration>0",timeout=6500)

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
        assert ev("""__A.speaking.emitter===s.squad[0].h&&__A.speaking.distance>0&&
          __A.speaking.performer===__A.speaking.emitter""")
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


if __name__=='__main__':
    main()
