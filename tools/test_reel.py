"""Check the offline epilogue, chapter jumps, live audio sync and restoration."""
from qa_browser import game, frame

def main():
    with game(1120,630,params="q=low&god=1") as (pg,ev):
        def open_film(mode):
            pg.locator('[data-p=chap]').click()
            pg.locator('[data-film='+mode+']').click()
            frame(pg)
            assert ev("__G.state==='cine'&&__cine.on")
        def key(k):
            ev("""k=>{dispatchEvent(new KeyboardEvent('keydown',{code:k}));
                __sim(.04);dispatchEvent(new KeyboardEvent('keyup',{code:k}))}""",k)
        def picture(word):
            frame(pg)
            pg.wait_for_function("document.querySelector('.reel-art img')?.naturalWidth>=1000")
            assert word in pg.locator('.reel-type').inner_text(),pg.locator('.reel-type').inner_text()
        def home():
            assert ev("""__G.state==='title'&&!__cine.on&&!__G.stillFrame&&
                   !document.querySelector('#ui.letterbox')&&!document.querySelector('.credits.on')&&
                   localStorage.tiema_ck==='3'&&localStorage.tiema_northStep==='sentinel'""")
        ev("localStorage.tiema_ck='3';localStorage.tiema_northStep='sentinel'")
        open_film('credits')
        pg.wait_for_function("__A.musicReady&&__A.cues.END_CREDITS&&__A.scoreName==='END_CREDITS'")
        picture('弃于寒冬')
        assert ev('Math.abs(__cine.t-(__A.ctx.currentTime-__A.creditsStart))<.35')
        assert ev("__cine.t>=57.8&&__G.stillFrame")
        key('Escape')
        home()
        ev("window.__cineFree=true")
        open_film('full')
        ev('__sim(2)')
        picture('发送完成')
        ev('__sim(5)')
        picture('三个月后')
        ev('__sim(6)')
        assert ev('!!__cine.car&&!__G.stillFrame')
        key('Space')
        ev('__sim(2)')
        picture('断桥当夜')
        ev('__sim(7)')
        assert ev('!!__cine.heli&&!__cine.car&&!__G.stillFrame')
        key('Space')
        ev('__sim(2)')
        picture('弃于寒冬')
        assert ev('!__cine.heli&&!__cine.heliSnd')
        for t,name in [(70,'金属小队'),(100,'留灯人'),(120.5,'制作'),(162,'特别感谢'),(182,'完毕')]:
            ev('__sim('+str(t)+'-__cine.t,1/30)')
            picture(name)
        key('Space')
        ev('__sim(2)')
        key('Space')
        home()
        print('PASS direct credits, actual music offset, inserts, Dubai, helicopter, credits, skip, save isolation')
        open_film('flight')
        ev('__sim(10)')
        assert ev('!!__cine.heli&&!__cine.car')
        key('Escape')
        home()
        ev('__begin(1);__sim(.4)')
        frame(pg)
        assert ev("__G.state==='play'&&__G.lvl===2&&!__G.stillFrame&&!__WP.hidden")
        print('PASS flight replay, restore train and weapon')

if __name__=='__main__':
    main()
