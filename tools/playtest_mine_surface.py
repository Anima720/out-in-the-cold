import asyncio, json
import pathlib, os
ROOT = pathlib.Path(__file__).resolve().parent.parent
DIST = (ROOT / "dist" / "index.html").as_uri()
from runtime import CHROME, assert_clean, hold, shot as stable_shot
os.makedirs(ROOT / "shots", exist_ok=True)
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--autoplay-policy=no-user-gesture-required"])
        pg = await b.new_page(viewport={"width":480,"height":270})
        logs=[]; pg.on("pageerror", lambda e: logs.append("PAGEERR: "+str(e)[:600]))
        await pg.goto(DIST + "?q=low&god=1")
        await pg.wait_for_function("window.__ready", timeout=300000)
        ev=pg.evaluate
        await hold(pg)
        S = "JSON.stringify({lvl:__G.lvl, ck:__D.ck, ph:__D.cv&&__D.cv.ph, st:__G.state, P:__P.pos.toArray().map(v=>+v.toFixed(1)), en:__G.enemies.filter(e=>e.h.alive).length, mates:__G.mates.map(m=>[m.name[0],m.p5,+m.h.pos.x.toFixed(1),+m.h.pos.z.toFixed(1)]), sand:!!__D.sand, wp:__WP.prim, veh:__G.sleds.map(s=>[s.kind,s.dead,+s.pos.z.toFixed(0)]), la:__WP.launch, err:window.__errors.slice(0,3), cur:__D.cur&&__D.cur.id})"
        async def shot(n): await stable_shot(pg, f"m_{n}.png")
        await ev("__begin(10)"); await ev("__sim(3)"); await shot("wake")
        print('wake', await ev("JSON.stringify({kneel:__G.mates.filter(m=>m.p5==='kneel').map(m=>m.name), n:__G.mates.length, sand:!!__D.sand, wp:__WP.prim})"))
        await ev("__sim(8)"); print('adv', await ev(S))
        await ev("__P.pos.set(0,0,-24); __P.yaw=0; __sim(3)"); print('encA', await ev(S)); await shot("encA")
        await ev("__sim(6)"); print('encA2', await ev(S))
        await ev("__killAll(); __sim(4)"); print('office', await ev(S))
        await ev("__P.pos.set(8.2,0,-61.2); __P.yaw=Math.PI; __input.down.add('KeyF'); __sim(2); __input.down.delete('KeyF')"); print('intel', await ev(S)); await shot("office")
        await ev("__sim(6); __P.pos.set(0,0,-90); __P.yaw=0; __sim(3)"); print('encB', await ev(S)); await shot("cavern")
        await ev("__killAll(); __sim(6)"); print('board', await ev(S))
        # laptop can't be taken twice (#15): no prompt / no re-trigger after the intel is taken
        lap = json.loads(await ev("JSON.stringify({intel:__D.cv.intel, q:__D.q.length})"))
        print('laptop', lap)
        await ev("__P.pos.set(0,0,-121.5); __sim(4)"); print('ride', await ev(S)); await shot("ride")
        # the cage really travels up the shaft (#16): player and mates ride with it, gate opens at the top
        ys = []
        for i in range(24):
            await ev("__sim(1)"); r = json.loads(await ev("JSON.stringify({ph:__D.cv.ph, y:+__P.pos.y.toFixed(2), my:__G.mates.map(m=>+m.h.pos.y.toFixed(2))})")); ys.append(r['y'])
            if r['ph'] == 'top': break
        print('ride ys', ys[::3], 'top', r)
        await ev("__sim(2)"); print('top', await ev(S)); await shot("top")
        await ev("__P.pos.set(0,0,-8); __P.yaw=0; __sim(16)"); print('btr', await ev(S)); await shot("btr")
        # Reaching the exit before destroying the BTR must not skip the encounter.
        await ev("__P.pos.set(0,0,-129); __sim(2)")
        assert await ev("__G.lvl===3 && !__D.cv.done && !__D.cv.yardGo"), 'live BTR did not block the handoff'
        await ev("__P.pos.set(5.3,0,-3.6); __input.pressed.add('KeyF'); __sim(1.5)"); print('rpg', await ev(S))
        assert await ev("__WP.cur==='rpg' && __WP.ammo===1"), 'RPG pickup failed'
        # Account for hull height, the reload interval and projectile spread. The crate at (-2,-88)
        # sits across the second shot at one of the old aim points even though the first is clear.
        await ev("""(()=>{const t=__G.sleds.find(s=>s.kind==='btr'); if(!t) return;
          const seg=(ax,ay,az,bx,by,bz)=>__G.boxes.some(b=>{ if(!b.enabled||b.inv||b.tag==='fence'||b.tag==='glass') return false; let t0=0,t1=1; for(const [o,d,lo,hi] of [[ax,bx-ax,b.min.x-.4,b.max.x+.4],[ay,by-ay,b.min.y-.3,b.max.y+.3],[az,bz-az,b.min.z-.4,b.max.z+.4]]){ if(Math.abs(d)<1e-9){ if(o<lo||o>hi) return false; continue; } let a=(lo-o)/d,c=(hi-o)/d; if(a>c)[a,c]=[c,a]; t0=Math.max(t0,a); t1=Math.min(t1,c); if(t0>t1) return false; } return true; });
          for (const [dx,dz] of [[12,14],[16,4],[-12,14],[16,10],[-16,6],[8,18],[-8,18],[7,-1],[9,7],[5,11],[8,23],[6,-3],[6,0],[8,3],[5,-8],[4,19]]) { const x=t.pos.x+dx, z=t.pos.z+dz;
            if ([0,2,4,6,8,10,12,14,16].every(offset=>!seg(x,1.6,z,t.pos.x,1.25,t.pos.z+offset))) { __P.pos.set(x,0.2,z); return; } }
          throw new Error('No safe angle for both rockets on the moving BTR'); })(); __sim(0.3)""")
        await ev("(()=>{const t=__G.sleds.find(s=>s.kind==='btr'); const c=__G.camera.position; const d=t.pos.clone().setY(t.pos.y+1.5).sub(c).normalize(); __P.yaw=Math.atan2(-d.x,-d.z); __P.pitch=Math.asin(d.y);})(); __sim(0.05); __input.lmb=true; __input.lmbPressed=true; __sim(0.05); __input.lmb=false; __sim(3)")
        print('hit1', await ev(S))
        assert await ev("(()=>{const b=__D.cv.btr; return b.impacts===1 && b.hp>0 && !b.dead && b.v>0 && b.cabDriver?.alive && !__D.cv.btrDown && document.querySelector('.obj-t').textContent.includes('1/2')})()"), 'first RPG must damage the moving BTR only once'
        await ev("(()=>{const t=__G.sleds.find(s=>s.kind==='btr'); const c=__G.camera.position; const d=t.pos.clone().setY(t.pos.y+1.5).sub(c).normalize(); __P.yaw=Math.atan2(-d.x,-d.z); __P.pitch=Math.asin(d.y);})(); __sim(0.05); __input.lmb=true; __input.lmbPressed=true; __sim(0.05); __input.lmb=false; __sim(4)")
        print('hit2', await ev(S))
        assert await ev("__D.cv.btr.impacts===2 && !__D.cv.btr.cabDriver"), 'the second rocket must retire its driver'
        r = await ev("({dead:__D.cv.btr.dead,down:__D.cv.btrDown,go:__D.cv.yardGo,obj:document.querySelector('.obj-t').textContent,mates:__G.mates.map(m=>({state:m.p5,path:m.path}))})")
        print('BTR progression', r, flush=True)
        assert r['dead'] and r['down'] and r['go'] and r['obj']=='赶往铁路货场', r
        assert all(m['state']=='walk' and m['path'][-1]['z']==-132 for m in r['mates']), r
        await shot('btr_destroyed')
        # Walk the actual road and let the normal exit trigger run; no teleport across it.
        await ev("__killAll(); __sim(5); __P.pitch=0; __input.down.add('KeyW')")
        walk = await ev("""(()=>{let t=0; for(;t<60 && __G.lvl===3;t+=.1){
          const p=__P.pos, x=p.z>-90?8:0; __P.yaw=Math.atan2(-(x-p.x),-(-139-p.z)); __sim(.1);
        } __input.down.delete('KeyW'); return {seconds:t,lvl:__G.lvl,pos:__P.pos.toArray()};})()""")
        print('walk to yard', walk, flush=True)
        await ev("__sim(2)"); print('end', await ev(S))
        r = json.loads(await ev("JSON.stringify({lvl:__G.lvl, ph:__D.phase, ck:__D.ck, n:__G.mates.length, err:window.__errors.length})"))
        print('handoff', r, 'RESULT', 'PASS' if r['lvl']==2 and r['ck']==0 and r['n']==2 and r['err']==0 else 'FAIL')
        assert r['lvl']==2 and r['ck']==0 and r['n']==2 and r['err']==0, f"mine/surface handoff failed: {r}"
        assert lap['intel'], "laptop intel was not acquired"
        assert max(ys)-min(ys)>10, f"cage did not rise: {ys}"
        # Fast kill before the delayed RPG prompt: it must never restore an obsolete objective.
        await ev("__begin(20); for(let i=0;i<600 && !__D.cv.btr;i++) __sim(.1)")
        assert await ev("!!__D.cv.btr && __D.cv.t-__D.cv.btrT<.12"), 'BTR did not spawn in the fast-kill fixture'
        assert await ev("""(()=>{ const b=__D.cv.btr, r={};
          b.hurt(500); b.hurt(125,null,'body',0,{heavy:true});
          if(b.impacts) return false;
          b.hurt(3000,null,'body',0,{heavy:true,projectile:r});
          b.hurt(1500,null,'body',0,{heavy:true,projectile:r}); b.hurt(500);
          return !b.dead && b.impacts===1 && !__D.cv.btrDown;
        })()"""), 'a duplicated hit or blast consumed the second armour stage'
        await ev("__D.cv.btr.hurt(1500); __sim(5)")
        assert await ev("__D.cv.btrDown && __D.cv.yardGo && document.querySelector('.obj-t').textContent==='赶往铁路货场'"), 'late RPG prompt overwrote the completed objective'
        print('early BTR kill objective PASS', flush=True)
        # An unlucky player who has spent the whole crate can still finish
        # from this checkpoint. Reloading must remove a living cab driver.
        await ev("__begin(20); for(let i=0;i<600 && !__D.cv.btr;i++) __sim(.1)")
        await ev("""window.oldBtr=__D.cv.btr; window.oldDriver=oldBtr.cabDriver;
          __P.pos.set(5.3,0,-3.6); __input.pressed.add('KeyF'); __sim(1.5);
          __WP.st.rpg.ammo=__WP.st.rpg.reserve=0; __sim(.1);
          __input.pressed.add('KeyF'); __sim(.5)""")
        assert await ev("__WP.cur==='rpg' && __WP.ammo===1 && __WP.reserve===4 && oldBtr.impacts===0"), 'empty RPG cannot be replenished'
        await ev("__begin(20); __sim(.2)")
        assert await ev("oldDriver.removed && !__G.humans.includes(oldDriver) && !oldBtr.group.parent"), 'BTR or crew leaked on restart'
        print('RPG resupply and BTR checkpoint cleanup PASS',flush=True)
        print("\n".join(logs))
        await assert_clean(pg, logs); await b.close()
asyncio.run(main())
