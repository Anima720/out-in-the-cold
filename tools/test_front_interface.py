"""Exercise the shipped negatives, challenge selector and first-person field actions."""
from qa_browser import game, frame
from runtime import SHOTS

def main():
    with game(1366,768,'q=medium') as (pg,ev):
        def snap(label):
            pg.wait_for_timeout(300)
            pg.screenshot(path=str(SHOTS/('front-'+label+'.jpg')),quality=91)
        pg.set_default_timeout(90000)
        pg.wait_for_function("document.querySelector('.title-frame img').naturalWidth>800")
        snap('title')
        assert ev("__PORTRAITS.length===6&&Object.keys(__FRONT).length===6")
        pg.click('[data-p=album]')
        pg.wait_for_function("[...document.querySelectorAll('[data-photo] img,.chap img')].every(i=>i.naturalWidth>800)")
        assert ev("""()=>{
            const photos=[...document.querySelectorAll('[data-photo] img,.chap img')];
            if(photos.length!==12||new Set(photos.map(p=>p.src)).size!==12)return false;
            const c=document.createElement('canvas');c.width=96;c.height=54;
            const g=c.getContext('2d',{willReadFrequently:true});
            return photos.every(img=>{
                g.drawImage(img,0,0,96,54);
                const pixels=g.getImageData(0,0,96,54).data;
                let color=0;
                for(let i=0;i<pixels.length;i+=4){
                    const r=pixels[i],green=pixels[i+1],b=pixels[i+2];
                    if(Math.max(r,green,b)-Math.min(r,green,b)>18)color++;
                }
                return color>96*54*.10;
            })
        }"""),'missing, repeated or monochrome image'
        assert pg.inner_text('.negative figcaption')=='那年秋天，收队以后'
        assert ev("getComputedStyle(document.querySelector('.negative img')).filter==='none'")
        snap('album')
        pg.keyboard.press('ArrowLeft')
        assert ev("document.querySelector('.negative img').src===__PORTRAITS[5].data")
        pg.click('[data-step="1"]')
        assert ev("document.querySelector('.negative img').src===__PORTRAITS[0].data")
        for i in range(6):
            pg.click(f'[data-photo="{i}"]')
            ev("document.querySelector('.negative img').decode()")
            assert ev(f"document.querySelector('.negative img').src===__PORTRAITS[{i}].data")
            assert ev(f"document.querySelector('.negative figcaption').textContent===__PORTRAITS[{i}].title")
        pg.keyboard.press('ArrowRight')
        assert ev("document.querySelector('.negative img').src===__PORTRAITS[0].data")
        for w,h in [(640,360),(390,844),(960,540),(1366,768)]:
            pg.set_viewport_size({'width':w,'height':h})
            snap('album-'+str(w))
            result=ev("""[...document.querySelectorAll('.m-side.on,.m-side.on button,.negative img,.negative figcaption,.plate-info')].every(el=>{
                const r=el.getBoundingClientRect();
                return r.left>=-1&&r.right<=innerWidth+1&&r.top>=-1&&r.bottom<=innerHeight+1&&r.width>0&&r.height>0;
            })""")
            assert result,(w,h)
        pg.keyboard.press('Escape')
        assert ev("document.activeElement.dataset.p==='album'")
        print('PASS six color scenes, six separate team photos, responsive album, arrows and keyboard',flush=True)
        pg.click('[data-p=chap]')
        pg.wait_for_function("[...document.querySelectorAll('.chap img')].every(i=>i.naturalWidth>800)")
        assert ev("new Set([...document.querySelectorAll('.chap img')].map(i=>i.dataset.key)).size===6")
        for n in range(6):
            pg.locator('.chap').nth(n).focus()
            assert pg.inner_text('.title-frame figcaption span').startswith(f'{n+1:02}')
        pg.focus('[data-k="0"]')
        assert ev("document.querySelector('.title-frame img').dataset.key==='iron'")
        snap('chapters')
        pg.keyboard.press('Escape')
        pg.click('[data-p=watch]')
        pg.click('[data-mode=hardcore]')
        assert ev("__G.diffKey==='hardcore'")
        assert pg.locator('[data-panel=chap] .chap-diff').text_content()=='骨灰'
        assert pg.locator('[data-panel=album] .chap-diff').text_content()=='小队留影'
        snap('brief')
        pg.click('[data-mode=veteran]')
        pg.click('[data-a=survival]')
        pg.wait_for_function('!!__G.wingFilm&&!__input.waiting&&!__G.paused')
        ev("__input.pressed.add('Space');__sim(.05)")
        pg.wait_for_function('__G.survival?.phase==="prepare"&&!__G.paused')
        ev('window.s=__G.survival;__sim(.53,.03)')
        frame(pg)
        assert ev("s.difficulty==='veteran'")
        snap('ready')
        print("PASS title, six photos, chapter previews and challenge settings",flush=True)
        ev("""__P.pos.set(.3,.15,-3.7);__P.yaw=__P.pitch=0;__P.god=true;__input.rmb=true;
            __input.down.add('ShiftLeft');__sim(.5,.025)""")
        frame(pg)
        snap('rest')
        assert ev("__P.canBrace&&__P.braced&&__WP.adsT>.9")
        ev("""__input.down.clear();__input.rmb=false;s.timer=0;__sim(.12,.03);
              s.timer=90;__P.health=50;__sim(.12,.03)""")
        frame(pg)
        assert ev('!__P.braced&&!!document.querySelector(".front-compact")')
        pg.keyboard.press('b')
        pg.wait_for_selector('.watch-shop')
        pg.keyboard.press('2')
        assert ev("s.treat?.id===2&&s.money===70")
        pg.keyboard.press('b')
        pg.wait_for_function('!__G.paused')
        ev('__sim(.86,.02)')
        frame(pg)
        snap('aid')
        assert ev("s.hands?.id===2&&s.hands.u>0&&s.hands.u<1")
        ev('__sim(.9,.025)')
        assert ev('!s.hands&&!s.treat&&__P.health===100&&s.treatUntil>s.time')
        ev("""s.wave=20;__sim(.14,.02)""")
        assert ev('s.front.jammed&&s.facility.units.jammer.active')
        frame(pg)
        snap('silence')
        ev('__begin(10);__sim(.12,.03)')
        frame(pg)
        assert ev('!__G.survival&&!document.querySelector(".front-compact")')
        print("PASS window rest, compact HUD, first-person treatment, jamming and return to campaign",flush=True)

if __name__=='__main__':
    main()
