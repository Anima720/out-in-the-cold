import asyncio, json, sys
import pathlib, os
ROOT = pathlib.Path(__file__).resolve().parent.parent
DIST = (ROOT / "dist" / "index.html").as_uri()
from runtime import CHROME, assert_clean
os.makedirs(ROOT / "shots", exist_ok=True)
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--autoplay-policy=no-user-gesture-required"])
        pg = await b.new_page(viewport={"width":480,"height":270})
        logs=[]
        pg.on("pageerror", lambda e: logs.append("PAGEERR: "+str(e)[:600]))
        pg.on("console", lambda m: logs.append(m.type+": "+m.text[:300]) if m.type=='error' else None)
        await pg.goto(DIST + "?q=low&god=1")
        await pg.wait_for_function("window.__ready || window.__fatal", timeout=300000)
        ev=pg.evaluate
        # pause the render loop between screenshots (software GL is slow); __sim still advances the game
        await ev("""(()=>{const raf=window.requestAnimationFrame.bind(window); window.__raf=raf; window.__rafHold=true;
          window.__pend=[]; window.requestAnimationFrame=(cb)=>{ if(window.__rafHold){ window.__pend.push(cb); return 0; } return raf(cb); }; })()""")
        async def snap(path):
            await ev("window.__freeze=true; window.__rafHold=false; window.__f0=window.__frames||0; {const q=window.__pend.splice(0); for(const c of q) window.__raf(c);}")
            await pg.wait_for_function("((window.__frames||0) >= window.__f0 + 1) || !!window.__fatal || !!window.__errors?.length", polling=300, timeout=600000)
            await assert_clean(pg, logs)
            await ev("window.__rafHold=true")
            await pg.screenshot(path=str(ROOT / path), timeout=200000)
            await ev("window.__rafHold=true; window.__freeze=false")
        async def st(tag):
            r = await ev("""JSON.stringify({ph:__p5().P5&&__p5().P5.ph, up:__p5().P5&&+__p5().P5.up.toFixed(1), st:__G.state, lvl:__G.lvl, P:__P.pos.toArray().map(v=>+v.toFixed(1)),
              en:__G.enemies.filter(e=>e.h.alive).length, mates:__G.mates.map(m=>[m.name[0],m.p5,m.h.pos.toArray().map(v=>+v.toFixed(1))]), hind: __G.hind? [__G.hind.state, __G.hind.pos.toArray().map(v=>+v.toFixed(0))]:null,
              err:window.__errors.slice(0,3), cur: __D.cur && __D.cur.id, fin:__fin.ph, ck:__D.ck})""")
            print(tag, r, flush=True)
        await ev("__begin(4)"); await ev("__sim(1.5)")
        await snap("shots/p5_start.png")
        await ev("__sim(4)"); await st("t5")
        await ev("__P.pos.set(0,0.15,6)"); await ev("__sim(1)"); await st("door")
        await ev("__P.pos.set(-8.9,0,1.2); __input.down.add('KeyF'); __sim(1.6); __input.down.delete('KeyF')"); await st("gen")
        await ev("__sim(10)"); await st("defend0")
        await ev("__P.pos.set(0.2,0.15,-3.6); __P.yaw=0; __P.pitch=0"); await ev("__sim(0.2)")
        await snap("shots/p5_window.png")
        for i in range(6):
            await ev("__sim(5)"); await st(f"def{i}")
        await snap("shots/p5_fight.png")
        await ev("__p5().P5.up=54.9"); await ev("__sim(6)"); await st("dish?")
        LOOKDISH = "(()=>{ __P.pos.set(3.2,4.3,4.2); __P.camY=4.3; __sim(0.3); const c=__G.camera.position, d=new __THREE.Vector3(-3.5,6.6,-0.5).sub(c).normalize(); __P.yaw=Math.atan2(-d.x,-d.z); __P.pitch=Math.asin(d.y); __sim(0.05); })()"
        await ev(LOOKDISH); await snap("shots/p5_dish_hit.png")
        await ev("__P.pos.set(-0.8,4.3,2.5); __P.yaw=Math.PI; __input.down.add('KeyF'); __sim(2.2); __input.down.delete('KeyF')"); await st("aligned")
        await ev("__sim(1.5)"); await ev(LOOKDISH); await snap("shots/p5_dish.png")
        await ev("__P.pos.set(9,4.3,-3.8); __P.yaw=Math.PI*0.75; __P.pitch=-0.25; __sim(0.2)")
        await snap("shots/p5_roof.png")
        # 58%: two Mi-8s fast-rope troops in. Rifle fire must not hurt them; heavy hits (DShK / RPG) bring them down.
        await ev("__p5().P5.up=58.2"); await ev("__sim(14)")
        he = json.loads(await ev("JSON.stringify(__G.helos.map(h=>({st:h.state, hp:h.hp, y:+h.pos.y.toFixed(1)})))")); print("helos", he, flush=True)
        assert len(he) == 2, "troop helicopters did not arrive at 58%"
        hp0 = await ev("__G.helos[0].hp")
        await ev("__G.helos[0].hurt(400,new __THREE.Vector3(0,0,-1),'body',0,{}); __sim(0.1)")
        assert await ev(f"__G.helos[0].hp==={hp0}"), "rifle fire damaged a transport helicopter"
        await ev("__G.helos.slice().forEach(h=>h.hurt(9000,new __THREE.Vector3(0,0,-1),'body',0,{heavy:true})); __sim(10)")
        print("helos down", await ev("JSON.stringify({n:__G.helos.length, busy:__G.helos.some(h=>!h.dead)})"), flush=True)
        await ev("__p5().P5.up=69.4"); await ev("__sim(4)"); await st("jugg")
        for i in range(15):  # three Juggernauts walk in on foot, ~13 s apart
            # This camera never fires at regular troops. At the production cap
            # the next heavy must wait for a kill. Engage the closest infantry
            # using the ordinary damage callback, leaving every heavy to walk in.
            await ev("""(()=>{
              const n=__assault().aliveN();
              if(n>16)throw Error('Campaign enemy cap exceeded');
              const distance=e=>e.h.pos.distanceToSquared(__P.pos);
              const targets=__G.enemies.filter(e=>!e.jugg&&e.h.alive&&!e.ride)
                .sort((a,b)=>distance(a)-distance(b));
              for(const e of targets.slice(0,Math.max(0,n-13)))
                e.h.hurt(5000,new __THREE.Vector3(0,0,-1),'torso');
              __sim(4);
            })()""")
            if await ev("__G.enemies.filter(e=>e.jugg&&e.h.alive).length+(__p5().P5.juggKills||0)===3"): break
        await st("jugg2"); print("juggs", await ev("JSON.stringify(__G.enemies.filter(e=>e.jugg).map(e=>[e.h.alive,+e.h.pos.x.toFixed(1),+e.h.pos.z.toFixed(1)]))"), "marker", await ev("__G.hud.th && __G.hud.th.label"))
        assert await ev("__assault().aliveN()<=16&&__G.enemies.filter(e=>e.jugg&&e.h.alive).length+(__p5().P5.juggKills||0)===3"), "missing heavy reinforcement"
        await ev("const j=__G.enemies.find(e=>e.jugg&&e.h.alive); if(j){ __P.pos.set(j.h.pos.x, j.h.pos.y, j.h.pos.z+6); __P.yaw=0; __P.pitch=0.0 }"); await ev("__sim(0.2)")
        await snap("shots/p5_jugg.png")
        await ev("__G.enemies.filter(e=>e.jugg).forEach(e=>e.h.hurt(5000,new __THREE.Vector3(0,0,-1),'torso'))"); await ev("__sim(3)")
        print("juggDone", await ev("__p5().P5.juggDone"), "kills", await ev("__p5().P5.juggKills"), "marker", await ev("!!__G.hud.th"))
        assert await ev("__p5().P5.juggDone&&__p5().P5.juggKills===3"), "three kills must unlock air assault"
        await ev("__p5().P5.up=80"); await ev("__sim(6)"); await st("hind")
        await ev("__sim(14)"); await st("strafe")
        for i in range(6):
            await ev("__sim(4)"); await st(f"truck{i}")
        await ev("__P.pos.set(-19.6,0.1,10.5); __input.pressed.add('KeyF'); __sim(0.2)"); await st("igla")
        await ev("__sim(1.0)")
        # aim at hind and hold rmb
        await ev("__P.pos.set(-12,0,16)")
        for i in range(30):
            await ev("""(()=>{const h=__G.hind; if(!h) return; const c=__G.camera.position; const d=h.pos.clone().sub(c).normalize(); __P.yaw=Math.atan2(-d.x,-d.z); __P.pitch=Math.asin(d.y); __input.rmb=true; })(); __sim(0.1)""")
        await snap("shots/p5_lock.png")
        await st("locking")
        await ev("__input.lmb=true; __input.lmbPressed=true; __sim(0.05); __input.lmb=false; __sim(4); __input.rmb=false"); await st("fired")
        await ev("__sim(4)"); await st("after")
        # upload climbs to 99% -> RPG -> blackout/drag -> checkpoint 7 wake
        for i in range(30):
            await ev("__sim(1)")
            if await ev("__fin.ph==='wake'"): break
        await st("wake"); print("ck", await ev("__D.ck"))
        for i in range(30):
            await ev("__sim(0.5)")
            if await ev("__fin.ph==='bullet'"): break
        await ev("__sim(1.0)"); await st("bullet")
        assert await ev("__D.ck===7&&__fin.ph==='bullet'&&__fin.kras&&!!__fin.sb"), "finale failed to start"
        await ev("[__fin.kras,__fin.sb].forEach(a=>a.h.alive&&a.h.hurt(500,new __THREE.Vector3(0,0,-1),'torso'))")
        for i in range(10):
            await ev("__sim(0.5)")
            if await ev("__fin.ph==='crawl'"): break
        await ev("__sim(2); __input.down.add('KeyW')")
        for i in range(40):
            await ev("__sim(0.5)")
            if await ev("Math.hypot(__P.pos.x-__p5().S.keyPos.x,__P.pos.z-__p5().S.keyPos.z)<1.05"): break
        await st("at console")
        await ev("__input.down.delete('KeyW'); __input.down.add('KeyF'); __sim(2); __input.down.delete('KeyF')"); await st("sent")
        for i in range(20):
            await ev("__sim(1)")
            if await ev("__G.state")=='cine': break
        await st("epilogue")
        assert await ev("__G.state==='cine'"), "last stand did not reach epilogue"
        await snap("shots/p5_end.png")
        print("\n".join(logs[-15:]))
        await assert_clean(pg, logs); await b.close()
asyncio.run(main())
