# W package checks (v7): weapon keys + attachments, underbarrels, lean, F arbitration, grenade throw-back, F11.
#   python3 tools/test_weapons.py logic     -> 480x270 q=low: asserted state checks with JSON diagnostics
#   python3 tools/test_weapons.py shots     -> 640x360 q=medium: ADS/lean/underbarrel screenshots into shots/w_*.png
import asyncio, json, sys, os, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
DIST = (ROOT / "dist" / "index.html").as_uri()
from runtime import CHROME, assert_clean, hold, shot
MODE = sys.argv[1] if len(sys.argv) > 1 else "logic"
os.makedirs(ROOT / "shots", exist_ok=True)
from playwright.async_api import async_playwright

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--autoplay-policy=no-user-gesture-required"])
        vw, vh, q = (480, 270, "low") if MODE in ("logic", "npc") else (640, 360, "medium")
        pg = await b.new_page(viewport={"width": vw, "height": vh})
        logs = []
        pg.on("pageerror", lambda e: logs.append("PAGEERR: " + str(e)[:600]))
        pg.on("console", lambda m: logs.append(m.type + ": " + m.text[:300]) if m.type == 'error' else None)
        await pg.goto(DIST + f"?q={q}&god=1")
        await pg.wait_for_function("window.__ready || window.__fatal", timeout=300000)
        ev = pg.evaluate
        assert await ev("Array.isArray(window.__wpn?.GL)"), "__wpn.GL must expose the live grenade array"
        await hold(pg)
        async def snap(path):
            await shot(pg, pathlib.Path(path).name)
            await assert_clean(pg, logs)
        async def out(tag, js):
            r = await ev(js)
            print(tag, json.dumps(r, ensure_ascii=False), flush=True)
            return r
        WS = "({cur:__WP.cur, prim:__WP.prim, ammo:__WP.ammo, res:__WP.reserve, att:__WP.att[__WP.prim], ub:__WP.ub&&{k:__WP.ub.kind,a:__WP.ub.ammo,r:__WP.ub.reserve}, ubOn:__WP.ubOn, err:window.__errors.slice(0,3)})"
        if MODE in ("logic", "optics"):
            # Render the actual weapon pass over a known clear colour. An absent
            # lens material used to fill the centre with a solid Three.js disc.
            await ev("__begin(4);__sim(2);__P.pos.set(.2,.15,-3.6);__P.yaw=0;__P.pitch=.025;__sim(.3)")
            optics = await out("2x / open pupil", """(()=>{
              const W=__WP,T=__THREE,R=__G.renderer,result=[];
              const width=320,height=180,target=new T.WebGLRenderTarget(width,height);
              const previous=R.getRenderTarget(),alpha=R.getClearAlpha(),colour=R.getClearColor(new T.Color());
              const data=new Uint8Array(width*height*4);
              const close=(x,y)=>{const q=4*((y+90)*320+160+x);
                return data[q]<2&&data[q+1]>253&&data[q+2]<2;};
              const read=()=>{
                R.setRenderTarget(target);R.setClearColor(0x00ff00,1);R.clear();
                R.render(W.scene,W.cam);R.readRenderTargetPixels(target,0,0,width,height,data);
                const free=[[-21,18],[21,-18],[-21,-18],[21,18]].every(([x,y])=>close(x,y));
                const annulus=[[-68,0],[68,0],[0,68],[0,-68]].every(([x,y])=>!close(x,y));
                let point=false;
                for(let j=-3;j<1;j++)for(let i=-2;i<2;i++){
                  const k=4*((90+j)*width+160+i);
                  if(data[k]>data[k+1]&&data[k]>data[k+2]+30)point=true;
                }
                return [free,annulus,point];
              };
              try{
                for(const key of ['ak12','ak','m4']){
                  __input.rmb=false;__wpn.giveWeapon(key,30,90,{optic:'x2',under:'gl'});__sim(.95);
                  __input.rmb=true;__sim(.62);
                  const s=W.attm.scope,ready=s.visible&&!W.m.g.visible&&Math.abs(__G.camera.fov-31)<.2;
                  const image=read();
                  __input.mdx=61;__input.mdy=29;__sim(1/60);
                  __input.mdx=61;__input.mdy=29;__input.lmb=__input.lmbPressed=true;__sim(.12);__input.lmb=false;
                  W.scene.updateMatrixWorld(true);
                  const p=new T.Vector3().setFromMatrixPosition(s.children[0].matrixWorld).project(W.cam);
                  const locked=s.visible&&W.ammo<30&&Math.abs(p.x)+Math.abs(p.y)<1e-6;
                  __input.pressed.add('KeyR');__sim(.025);
                  const clear=!s.visible&&W.m.g.visible&&W.reloadT>=0;
                  __input.rmb=false;__sim(3.2);
                  result.push([key,ready,...image,locked,clear,!s.visible&&W.ammo===30]);
                }
              }finally{R.setRenderTarget(previous);R.setClearColor(colour,alpha);target.dispose();}
              return result;
            })()""")
            assert all(all(row[1:]) for row in optics),optics
            await assert_clean(pg,logs)
        if MODE in ("logic","launcher"):
            await ev("__begin(4); __sim(1.2); __P.pos.set(.2,.15,-3.6); __P.yaw=0; __P.pitch=.012")
            reload=await out("RPG-7 / live round",(ROOT/"tools"/"launcher_probe.js").read_text(encoding="utf8"))
            assert reload["wrist"]<.042 and reload["tip"]<.053 and reload["angle"]<.28,reload
            assert reload["reach"]<.82 and reload["palm"]<.145,reload
            await assert_clean(pg,logs)
        await ev("__begin(10)"); await ev("__sim(1.0)")
        await out("start", WS)
        if MODE == "logic":
            inspection=await ev("""(()=>{
              const W=__WP,go=()=>{__input.pressed.add('KeyI');__sim(.85)};
              go();const inspect=W.checkT>0&&W.m.g.rotation.y>.8;
              __input.rmb=true;__sim(.48);const sight=W.checkT<0&&W.adsT>.97;
              __input.rmb=false;__sim(.45);go(); const old=W.ammo;
              __input.lmb=__input.lmbPressed=true;__sim(.03);__input.lmb=false;
              const shot=W.checkT<0&&W.ammo<old;__sim(.4);go();
              __input.pressed.add('KeyR');__sim(.15);
              const reload=W.checkT<0&&W.reloadT>=0; __sim(3.2);
              __wpn.giveWeapon('pkm',80,200); __sim(.9);
              let overlap=0,trays=0,boxes=0;
              for(const ammo of [80,0]){
                W.ammo=ammo;W.reserve=150;
                __input.pressed.add('KeyR');
                for(let j=0;j<315;j++){
                  __sim(1/60);const g=W.m;
                  const arm=g.lh.userData.anim;
                  let left=0;
                  g.g.traverseVisible(m=>{
                    if(m.geometry?.userData?.gripTag?.match(/^(rifleL|pkmCover|magHand)$/))left++;
                  });
                  if(g.pk.cover.rotation.x<-.1) trays++;
                  if(g.rl.outer.visible&&g.rl.clone.visible) boxes++;
                  if(!arm.visible||g.pk.coverHand.visible||left!==1||
                     (g.rl.outer.visible&&g.mag.visible))overlap++;
                }
              }
              return {inspect,sight,shot,reload,overlap,trays,boxes};
            })()""")
            print('inspect/PKM',inspection)
            assert all(inspection[k] for k in ('inspect','sight','shot','reload','trays','boxes')),inspection
            assert inspection['overlap']==0,inspection
            await ev("__begin(10); __sim(1)")
            # every weapon key: give it (with attachments), fire, check sight data
            r = await ev("""(()=>{ const out=[]; const give=window.__wpn.giveWeapon, roll=__G.rollAtt;
              for (const k of ['m4','ak','ak12','smg','saiga','svd','pkm','pistol','rpg']) {
                const att = k==='ak'||k==='m4'||k==='ak12' ? {optic: k==='ak'?'holo':k==='m4'?'x2':'reddot', under: k==='m4'?'gl':k==='ak'?'gl':'shotgun'} : roll(k);
                give(k, undefined, undefined, att); __sim(0.7);
                const W=__WP; const a0=W.ammo; __input.lmb=true; __input.lmbPressed=true; __sim(0.35); __input.lmb=false; __sim(0.3);
                out.push([k, W.cur, a0, W.ammo, JSON.stringify(W.att[W.prim]), W.m.optic||'-', W.m.ub? 'ub':'-', +W.m.sightY.toFixed(3), window.__wpn.adsFov()]);
              } return out; })()""")
            assert [x[0] for x in r]==['m4','ak','ak12','smg','saiga','svd','pkm','pistol','rpg'], r
            for x in r:
                print("gun", json.dumps(x, ensure_ascii=False), flush=True)
                assert x[1]==x[0] and 0<=x[3]<x[2] and 0<x[7]<0.2, x
                assert x[8]==(22 if x[0]=='svd' else {'x2':31,'holo':50,'reddot':50}.get(x[5],54)), x
                if x[0] in ('m4','ak','ak12'):
                    optic,under={'m4':('x2','gl'),'ak':('holo','gl'),'ak12':('reddot','shotgun')}[x[0]]
                    assert json.loads(x[4])=={'optic':optic,'under':under} and x[5]==optic and x[6]=='ub', x
            # underbarrels: M4 + M203 then AK-12 + Masterkey
            r = await out("glBoom", """(()=>{ let n=0; const ex=__G.fx.explosion; __G.fx.explosion=(...a)=>{ n++; return ex(...a); }; const give=window.__wpn.giveWeapon; give('m4',30,90,{optic:'reddot',under:'gl'}); __sim(0.8);
              __P.pos.set(-0.5,0,-2.5); __P.yaw=0; __P.pitch=-0.05; __input.pressed.add('KeyX'); __sim(0.5); __input.lmbPressed=true; __input.lmb=true; __sim(0.05); __input.lmb=false; __sim(3);
              const n1=n; __P.pitch=-1.2; __sim(0.1); __input.lmbPressed=true; __input.lmb=true; __sim(0.05); __input.lmb=false; __sim(1.5); __G.fx.explosion=ex; return {armedHitExplosions:n1, closeDudExplosions:n-n1, ubOn:__WP.ubOn, err:window.__errors.slice(0,3)}; })()""")
            assert r['ubOn'] and r['armedHitExplosions']>0 and r['closeDudExplosions']==0, r
            # Fire reads the camera transform; let the new pitch reach it before the GL flight check.
            r = await out("gl", """(()=>{ const give=window.__wpn.giveWeapon; give('m4',30,90,{optic:'reddot',under:'gl'}); __sim(0.8);
              __input.pressed.add('KeyX'); __sim(0.5); const on=__WP.ubOn, a0=__WP.ammo, r0=__WP.reserve;
              __P.pitch=0.25; __sim(0.1); __input.lmbPressed=true; __input.lmb=true; __sim(0.05); __input.lmb=false; const n=window.__wpn.GL.length, fired=__WP.ammo; __sim(3.0);
              const a1=__WP.ammo, rel=__WP.reloadT; __sim(2.5);
              return {on, a0, a1, fired, r0, flying:n, glLeft:window.__wpn.GL.length, rel, after:__WP.ammo, res:__WP.reserve, rifle:__WP.st.m4.ammo, def:window.__wpn.curDef().name, err:window.__errors.slice(0,3)}; })()""")
            assert r['on'] and r['a0']==1 and r['fired']==0 and r['flying']>0, r
            assert r['glLeft']==0 and r['after']==1 and r['res']==r['r0']-1 and r['rifle']==30, r
            r = await out("sg", """(()=>{ const give=window.__wpn.giveWeapon; give('ak12',30,90,{optic:'holo',under:'shotgun'}); __sim(0.8);
              __input.pressed.add('KeyX'); __sim(0.5); const on=__WP.ubOn, a0=__WP.ammo, name=window.__wpn.curDef().name;
              __input.lmbPressed=true; __input.lmb=true; __sim(0.05); __input.lmb=false; __sim(0.9); const a1=__WP.ammo;
              __input.pressed.add('KeyX'); __sim(0.5); return {on, name, a0, a1, back:__WP.ubOn, rifle:__WP.ammo, err:window.__errors.slice(0,3)}; })()""")
            assert r['on'] and r['a0']==4 and r['a1']==3 and not r['back'] and r['rifle']==30, r
            # melee vs interaction: F in the open swings the knife; F at the mine laptop (ck 10) is the interaction only
            r = await out("meleeOpen", """(()=>{ __P.pos.set(-0.5,0,-2.5); __sim(0.3); __input.pressed.add('KeyF'); __sim(1/60); const m=__WP.meleeT; __sim(0.8); return {meleeT:m, after:__WP.meleeT, p:__G.hud._p||null}; })()""")
            assert r['meleeT']>=0 and r['after']<0, r
            r = await out("laptop", """(()=>{ __D.cv.ph='office'; __P.pos.set(7.6,0,-61.0); __P.yaw=-1.2; __sim(0.4); const pr=__G.hud._p;
              __input.pressed.add('KeyF'); __input.down.add('KeyF'); __sim(1/60); const m=__WP.meleeT; __sim(1.8); __input.down.delete('KeyF'); __sim(0.2);
              return {prompt:pr, meleeT:m, intel:!!__D.cv.intel, ck:__D.ck, err:window.__errors.slice(0,3)}; })()""")
            assert '笔记本电脑' in (r['prompt'] or '') and r['meleeT']<0 and r['intel'] and r['ck']==11, r
            # grenade throw-back: enemy grenade 1.3 m in front, G snatches it and lobs it along the aim
            r = await out("throwback", """(()=>{ __P.pos.set(-0.5,0,-2.5); __P.yaw=0; __P.pitch=0.1; __sim(0.2); const own0=__WP.nades;
              const n=window.__wpn.throwNade(new __THREE.Vector3(-0.5,0.05,-3.8), new __THREE.Vector3(0,0,0), 'enemy'); n.fuse=2.0; __sim(0.15);
              const offer=__P.tbNade===n, ui=document.querySelector('.wprompt')?.classList.contains('on');
              __input.pressed.add('KeyG'); __sim(1/60); const held=n.held; __sim(0.3); const f0=n.fuse, rel={held:n.held, owner:n.owner, v:+n.vel.length().toFixed(1)};
              const p0=n.pos.clone(); __sim(0.5); const moved=+n.pos.distanceTo(p0).toFixed(1); __sim(2.0);
              return {offer, ui, held, rel, fuseAtRelease:+f0.toFixed(2), moved, gone:!__NADES.includes(n), own0, own:__WP.nades, hp:__P.health, err:window.__errors.slice(0,3)}; })()""")
            assert r['offer'] and r['ui'] and r['held'] and not r['rel']['held'] and r['rel']['owner']=='player', r
            assert r['rel']['v']>0 and 0<r['fuseAtRelease']<2 and r['moved']>0 and r['gone'] and r['own']==r['own0'], r
            r = await out("tbLate", """(()=>{ const n=window.__wpn.throwNade(new __THREE.Vector3(-0.5,0.05,-3.6), new __THREE.Vector3(0,0,0), 'enemy'); n.fuse=0.3; __sim(0.05); const o=__P.tbNade===n; __sim(0.5); return {offerWhenShortFuse:o}; })()""")
            assert not r['offerWhenShortFuse'], r
            # corpse pickup: a dead enemy that drops an AK-12 with a holo + GP-25 -> hold F, prompt names the attachments
            r = await out("pickup", """(()=>{ const give=window.__wpn.giveWeapon; give('m4',30,200,{optic:'reddot',under:null}); __sim(0.8);
              const h0=__G.mates[0].h; const fake={faction:'ru', dropWeapon:'ak12', dropAtt:{optic:'holo',under:'gl'}, j:h0.j.map(v=>v.clone()), removed:false, hidden:false};
              fake.j[2].set(-0.5,0.9,-4.0); __G.onCorpse(fake); __P.pos.set(-0.5,0,-3.2); __sim(0.1); const pr=__G.pickPrompt, hud=__G.hud._p;
              __input.pressed.add('KeyF'); __input.down.add('KeyF'); __sim(1/60); const m=__WP.meleeT; __sim(0.5); __input.down.delete('KeyF'); __sim(0.8);
              const r={prompt:pr, hudPrompt:hud, meleeT:m, prim:__WP.prim, att:__WP.att[__WP.prim], ub:__WP.ub&&[__WP.ub.def.name,__WP.ub.ammo,__WP.ub.reserve], left:__G.pickups.map(k=>[k.w, JSON.stringify(k.att), k.ammo]), back:__G.pickPrompt};
              const f2={faction:'ru', dropWeapon:'smg', j:h0.j.map(v=>v.clone())}; f2.j[2].set(3,0.9,-4); __G.onCorpse(f2); r.rolled=__G.pickups[__G.pickups.length-1].att;
              const f3={faction:'ru', dropWeapon:'pistol', j:h0.j.map(v=>v.clone())}; f3.j[2].set(3,0.9,-6); __G.onCorpse(f3); r.pistolDrop=[__G.pickups[__G.pickups.length-1].w, __G.pickups[__G.pickups.length-1].pistol];
              r.err=window.__errors.slice(0,3); return r; })()""")
            assert all(s in (r['prompt'] or '') for s in ('AK-12','全息','下挂榴弹')) and r['meleeT']<0, r
            assert r['prim']=='ak12' and r['att']=={'optic':'holo','under':'gl'} and r['ub'][1]==1 and r['ub'][2]>=3, r
            assert any(x[0]=='m4' and x[2]>0 for x in r['left']), r
            assert r['rolled']['optic'] in ('iron','reddot','holo') and r['rolled']['under'] is None, r
            assert r['pistolDrop'][0] is None and r['pistolDrop'][1]>0, r
            # lean: offset, roll, blocked by a wall
            lean = await out("lean", """(()=>{ __P.pos.set(-0.5,0,-2.5); __P.yaw=0; __sim(0.2); const c0=__G.camera.position.clone();
              __input.down.add('KeyE'); __sim(0.6); const r={E:[+__P.leanOff.toFixed(3), +(__G.camera.position.clone().sub(c0).length()).toFixed(3), +__G.camera.rotation.z.toFixed(3)]};
              __input.down.delete('KeyE'); __input.down.add('KeyQ'); __sim(0.6); r.Q=[+__P.leanOff.toFixed(3), +__G.camera.rotation.z.toFixed(3), +__P.eye.distanceTo(c0).toFixed(3)]; __input.down.delete('KeyQ'); __sim(0.5); r.rest=+__P.leanOff.toFixed(3);
              // find a wall: step sideways until a box is hit within 0.5 m to the right
              const d=new __THREE.Vector3(); let best=null; for(let x=-6;x<=6;x+=0.25){ __P.pos.set(x,0,-2.5); __sim(0.05); } r.err=window.__errors.slice(0,3); return r; })()""")
            assert 0.2<lean['E'][0]<=0.35 and -0.35<=lean['Q'][0]<-0.2 and abs(lean['rest'])<0.02, lean
            assert lean['E'][2]<0 and lean['Q'][1]>0, lean
            r = await out("leanWall", """(()=>{ let found=null; for (let x=-8; x<=8 && !found; x+=0.2) for (let z=-10; z<=4 && !found; z+=0.5) { const b=__G.boxes.find(b=>b.enabled && !b.inv && b.min.y<1.5 && b.max.y>2.0 && x>b.max.x && x-b.max.x<0.6 && z>b.min.z+0.5 && z<b.max.z-0.5); if (b) found=[x,z,b.max.x]; }
              if(!found) return {found:null}; __P.pos.set(found[0]+0.15,0,found[1]); __P.yaw=Math.PI/2; __sim(0.3);
              // facing -x... yaw=+pi/2 faces -x, so the wall (at smaller x) is in front; lean must go sideways: use yaw=0 -> right is +x, left is -x (wall)
              __P.yaw=0; __sim(0.1); __input.down.add('KeyQ'); __sim(0.7); const off=__P.leanOff, eyeX=__P.eye.x; __input.down.delete('KeyQ'); __sim(0.4);
              return {wallX:found[2], playerX:+__P.pos.x.toFixed(2), off:+off.toFixed(3), eyeX:+eyeX.toFixed(3), ok: eyeX > found[2]}; })()""")
            assert r.get('ok') and r['eyeX']>r['wallX'] and r['off']<=0 and abs(r['off'])<abs(lean['Q'][0])-0.02, r
            await out("audio", """(()=>{ const A=window.__A; if(!A.on) return {on:false};
              const pk=(b)=>{ let m=0,r=0; const d=b.getChannelData(0); for(let i=0;i<d.length;i++){ m=Math.max(m,Math.abs(d[i])); r+=d[i]*d[i]; } return [+m.toFixed(2), +Math.sqrt(r/d.length).toFixed(3), +b.duration.toFixed(2)]; };
              const r={old_ak:pk(A.b.ak), m4:pk(A.gun.m4.close[0]), pkm:pk(A.gun.pkm.close[1]), far:pk(A.far.rifle[0]), tailOpen:pk(A.tail.open[0]), tailTunnel:pk(A.tail.tunnel[0]), step:pk(A.steps.snow[0]), mech:pk(A.mech.ar[0])};
              window.__wpn.giveWeapon('pkm'); __sim(0.8); r.space=A.space;
              A.nSteps=0; __P.pos.set(-0.5,0,-2.5); __P.yaw=0; __input.down.add('KeyW'); __sim(3); __input.down.delete('KeyW'); r.ownSteps=A.nSteps%1000;
              r.err=window.__errors.slice(0,3); return r; })()""")
            # sustained fire paced in real time (the audio clock only runs in real time)
            await ev("""new Promise(res=>{ const A=window.__A; let vmax=0, n=0, t0=performance.now(), last=t0; __input.lmb=true; const s0=__WP.shotN;
              const iv=setInterval(()=>{ const now=performance.now(); __sim(Math.min(0.05,(now-last)/1000)); last=now; vmax=Math.max(vmax,A.voices);
                if(now-t0>3000){ clearInterval(iv); __input.lmb=false; window.__vres={vmax, shots:__WP.shotN-s0, ctx:A.ctx.state}; res(); } }, 16); })""")
            await out("voicesRealtime", "window.__vres")
            r = await out("f11", """(()=>{ window.dispatchEvent(new KeyboardEvent('keydown',{code:'F11',key:'F11',bubbles:true,cancelable:true})); return {fsT:!!__input.fsT, paused:__G.paused, lockFailed:__input.lockFailed}; })()""")
            assert r['fsT'], r # key routing only; actual fullscreen still requires a manual check
        if MODE == "npc":
            await ev("__begin(4)"); await ev("__sim(2.0)")
            r = await out("npcSteps", """(()=>{ const A=window.__A; A.nSteps=0; __P.pos.set(0.2,0.15,-3.6); __sim(12); const n=Math.floor(A.nSteps/1000), own=A.nSteps%1000;
              let vmax=0; for(let i=0;i<600;i++){ __sim(1/60); vmax=Math.max(vmax,A.voices); } return {npcSteps:n, own, space:A.space, voicesMax:vmax, humans:__G.humans.length, err:window.__errors.slice(0,3)}; })()""")
            assert r['npcSteps']>0 and r['own']==0 and r['humans']>=2, r
            r = await out("roomSpace", """(()=>{ __P.pos.set(0,0.15,0); __sim(0.5); const a=window.__A.space; __P.pos.set(0,0,20); __sim(0.5); return {inside:a, outside:window.__A.space}; })()""")
            assert r=={'inside':'room','outside':'open'}, r
        if MODE == "shots":
            await ev("__begin(4)"); await ev("__sim(2.0)")
            await ev("__P.pos.set(0.2,0.15,-3.6); __P.yaw=0; __P.pitch=0.02; __G.enemies.forEach(e=>e.h.hidden=true); __sim(0.3)")
            give = "window.__wpn.giveWeapon"
            async def pose(k, att, ads, tag, extra=""):
                await ev(f"{give}('{k}',30,90,{json.dumps(att)}); __sim(0.9); __input.rmb={'true' if ads else 'false'}; {extra} __sim(0.6)")
                await snap(f"shots/w_{tag}.png")
                await ev("__input.rmb=false; __sim(0.2)")
            only = sys.argv[2].split(",") if len(sys.argv) > 2 else None
            plan = [
                ("m4", {"optic": "reddot", "under": None}, False, "m4_reddot_hip"),
                ("m4", {"optic": "reddot", "under": None}, True, "m4_reddot_ads"),
                ("m4", {"optic": "iron", "under": "gl"}, False, "m4_iron_m203_hip"),
                ("m4", {"optic": "iron", "under": None}, True, "m4_iron_ads"),
                ("ak", {"optic": "holo", "under": "gl"}, False, "ak_holo_gp25_hip"),
                ("ak", {"optic": "holo", "under": None}, True, "ak_holo_ads"),
                ("ak12", {"optic": "x2", "under": "shotgun"}, False, "ak12_x2_sg_hip"),
                ("ak12", {"optic": "x2", "under": None}, True, "ak12_x2_ads"),
                ("smg", {"optic": "reddot", "under": None}, False, "smg_reddot_hip"),
                ("smg", {"optic": "iron", "under": None}, True, "smg_iron_ads"),
            ]
            for k, att, ads, tag in plan:
                if only and tag not in only and "all" not in only: continue
                await pose(k, att, ads, tag)
            # side views of every rifle with attachments (fixed inspect pose, HUD hidden)
            side = [("m4", {"optic": "reddot", "under": "gl"}), ("ak", {"optic": "holo", "under": "gl"}),
                    ("ak12", {"optic": "x2", "under": "shotgun"}), ("smg", {"optic": "holo", "under": None}), ("pkm", None)]
            if not only or "side" in only or "all" in only:
                await ev("__G.hud.show(false); __WP.inspect=[0.05, 1.2, -0.45, 0.02, -0.02, -0.6]")
                for i, (k, att) in enumerate(side):
                    await ev(f"{give}('{k}',30,90,{json.dumps(att) if att else 'undefined'}); __sim(0.9)")
                    await snap(f"shots/w_side_{i}_{k}.png")
                await ev("__G.hud.show(true); __WP.inspect=null; __sim(0.2)")
            # Keep the original close views above. Additional full views share one distance and the same angles.
            if not only or "side" in only or "full" in only or "all" in only:
                await ev("""window.__fullWeaponBounds=()=>{const W=__WP,v=new __THREE.Vector3();W.scene.updateMatrixWorld(true);
                  let left=Infinity,right=-Infinity,bottom=Infinity,top=-Infinity,near=Infinity,far=-Infinity,meshes=0;
                  W.m.g.traverseVisible(o=>{if(!o.isMesh)return;const g=o.geometry;if(!g.boundingBox)g.computeBoundingBox();const b=g.boundingBox;meshes++;
                    for(let i=0;i<8;i++){v.set(i&1?b.max.x:b.min.x,i&2?b.max.y:b.min.y,i&4?b.max.z:b.min.z).applyMatrix4(o.matrixWorld).project(W.cam);
                      left=Math.min(left,v.x);right=Math.max(right,v.x);bottom=Math.min(bottom,v.y);top=Math.max(top,v.y);near=Math.min(near,v.z);far=Math.max(far,v.z);}});
                  return {meshes,left,right,bottom,top,near,far,fit:meshes>0&&left>=-0.92&&right<=0.92&&bottom>=-0.92&&top<=0.92&&near>-1&&far<1};};
                  __G.hud.show(false);__WP.inspect=[0.05,1.2,-0.45,0.02,-0.02,-0.88];""")
                full_z=-0.88
                for k, att in side:
                    await ev(f"{give}('{k}',30,90,{json.dumps(att) if att else 'undefined'}); __sim(0.9)")
                    r=await ev("""(()=>{for(let i=0;i<24;i++){__sim(1/60);const b=__fullWeaponBounds();if(b.fit)return {...b,z:__WP.inspect[5]};__WP.inspect[5]-=0.08;}throw Error('Full weapon view cannot fit visible mesh bounds');})()""")
                    full_z=r['z']
                for i, (k, att) in enumerate(side):
                    await ev(f"__WP.inspect[5]={full_z}; {give}('{k}',30,90,{json.dumps(att) if att else 'undefined'}); __sim(0.9)")
                    r=await out(f"fullSide {k}", "({...__fullWeaponBounds(),z:__WP.inspect[5]})")
                    assert r['fit'], r
                    await snap(f"shots/w_full_side_{i}_{k}.png")
                await ev("__G.hud.show(true);__WP.inspect=null;__sim(0.2)")
            if not only or "lean" in only or "all" in only:
                await ev(f"{give}('m4',30,90,{{optic:'reddot',under:null}}); __sim(0.8)")
                for kk, tag in (("KeyQ", "lean_q"), ("KeyE", "lean_e")):
                    await ev(f"__input.down.add('{kk}'); __sim(0.7)")
                    await snap(f"shots/w_{tag}.png")
                    await ev(f"__input.down.delete('{kk}'); __sim(0.5)")
            if not only or "gl" in only or "all" in only:
                await ev(f"__P.pos.set(0.2,0.15,-3.6); __P.yaw=0; __P.pitch=0.06; {give}('m4',30,90,{{optic:'reddot',under:'gl'}}); __sim(0.8); __G.hud.show(false); __sim(0.1)")
                await snap("shots/w_m4_m203_hip_nohud.png")
                await ev("__G.hud.show(true); __input.pressed.add('KeyX'); __sim(0.5); __G.hud.show(false); window.__freeze=true")
                await snap("shots/w_m4_m203_selected_nohud.png")
                await ev("window.__freeze=false; __G.hud.show(true)")
                # Keep the original firing camera. Detail views use fixed offsets from
                # the same real event, with simulation paused and no model/FX changes.
                async def detail(name, point, offset, model=False):
                    await ev("""({point,offset})=>{const c=__G.camera;window.__eventCamera={p:c.position.clone(),q:c.quaternion.clone(),fov:c.fov,paused:__G.paused,hidden:__WP.hidden,hud:__G.hud.root.classList.contains('hud-on')};
                      __G.paused=true;__WP.hidden=true;__G.hud.show(false);c.position.fromArray(point).add(new __THREE.Vector3(...offset));c.lookAt(new __THREE.Vector3(...point));c.fov=60;c.updateProjectionMatrix();c.updateMatrixWorld(true);}""", {"point":point,"offset":offset})
                    try:
                        if model:
                            r=await out("gl detail bounds", """(()=>{const g=__glRound.g,b=new __THREE.Box3().setFromObject(g),p=new __THREE.Vector3();let l=1,r=-1,bottom=1,top=-1,near=1,far=-1;
                              for(let i=0;i<8;i++){p.set(i&1?b.max.x:b.min.x,i&2?b.max.y:b.min.y,i&4?b.max.z:b.min.z).project(__G.camera);l=Math.min(l,p.x);r=Math.max(r,p.x);bottom=Math.min(bottom,p.y);top=Math.max(top,p.y);near=Math.min(near,p.z);far=Math.max(far,p.z);}
                              const d=__glRound.pos.clone().sub(__G.camera.position),distance=d.length(),hit=__phys.rayBoxes(__G.camera.position,d.normalize(),distance,true);
                              return {alive:__wpn.GL.includes(__glRound),scale:g.scale.toArray(),bounds:[l,r,bottom,top,near,far],pixels:(r-l)*innerWidth/2,clear:!hit||hit.t>distance-.05,camera:__G.camera.position.toArray()};})()""")
                            assert r['alive'] and r['scale']==[1,1,1] and r['clear'] and r['pixels']>=10, r
                            l,rgt,bt,tp,nr,fr=r['bounds']
                            assert -.9<l<rgt<.9 and -.9<bt<tp<.9 and -1<nr<fr<1, r
                        await snap("shots/"+name)
                    finally:
                        await ev("{const s=__eventCamera,c=__G.camera;c.position.copy(s.p);c.quaternion.copy(s.q);c.fov=s.fov;c.updateProjectionMatrix();c.updateMatrixWorld(true);__G.paused=s.paused;__WP.hidden=s.hidden;__G.hud.show(s.hud);delete window.__eventCamera;}")
                assert await ev("__WP.ubOn && __WP.ub.kind==='gl' && __WP.ammo===1 && __wpn.GL.length===0"), "GL fixture is not ready"
                # evaluate() invokes a function-valued result; installing the hook must return void.
                await ev("""window.__glEvents=[];window.__glExplosion=__G.fx.explosion;
                  __G.fx.explosion=function(pos,size,o){const r=__wpn.GL[0],before=__G.fx.add.n;const result=__glExplosion.call(this,pos,size,o);
                    if(r&&Math.abs(size-1.05)<1e-6)__glEvents.push({t:__G.t,pos:pos.toArray(),size,dist:r.dist,life:r.life,fireAdded:__G.fx.add.n-before});return result;};void 0;""")
                try:
                    r=await out("gl flight event", """(()=>{__input.lmb=true;__input.lmbPressed=true;__sim(1/60);__input.lmb=false;__sim(1/60);window.__glRound=__wpn.GL[0];
                      const r=__glRound;if(!r)return {alive:false,events:__glEvents};__G.camera.updateMatrixWorld(true);const p=r.pos.clone().project(__G.camera);
                      return {alive:r.g.parent===__G.scene,ammo:__WP.ammo,life:r.life,dist:r.dist,pos:r.pos.toArray(),screen:p.toArray(),events:__glEvents.length};})()""")
                    assert r['alive'] and r['ammo']==0 and 0<r['life']<=2/60+1e-6 and r['dist']>1 and r['events']==0, r
                    assert abs(r['screen'][0])<.9 and abs(r['screen'][1])<.9 and -1<r['screen'][2]<1, r
                    await snap("shots/w_gl_flight.png")
                    await detail("w_gl_flight_detail.png",r['pos'],[.55,.15,.35],True)
                    r=await out("gl explosion event", """(()=>{let step=0;for(;step<120&&!__glEvents.length&&__wpn.GL.includes(__glRound);step++)__sim(1/60);
                      const e=__glEvents[0];return {step,count:__glEvents.length,event:e||null,left:__wpn.GL.length,age:e?__G.t-e.t:null,
                        // The medium capture uses a rising, volumetric fireball. Require its
                        // own active light at this impact, not a nearby muzzle flash.
                        flash:__G.fx.lights.some(l=>e&&l.I>=126*0.45-1e-5&&l.I<=126+1e-5&&
                          l.burst===e.size&&l.max===.672&&l.t>=0&&l.t<=1/60+1e-6&&l.l.intensity>0&&
                          l.l.position.distanceTo(new __THREE.Vector3(...e.pos))<.2),fire:__G.fx.add.geo.instanceCount};})()""")
                    assert r['count']==1 and r['left']==0 and r['event']['dist']>6 and r['event']['fireAdded']>0, r
                    assert 0<=r['age']<=1/60+1e-6 and r['flash'] and r['fire']>0, r
                    await snap("shots/w_gl_boom.png")
                    await detail("w_gl_boom_detail.png",r['event']['pos'],[5,3,6])
                finally:
                    await ev("__G.fx.explosion=__glExplosion;delete window.__glExplosion;")
                await ev("__sim(1.5); __input.pressed.add('KeyX'); __sim(0.5)")
                await ev(f"{give}('ak12',30,90,{{optic:'reddot',under:'shotgun'}}); __sim(0.8); __input.pressed.add('KeyX'); __sim(0.5)")
                # One actual firing tick: .02+.01 used to round up to 50 ms, after
                # the 45 ms muzzle flash had already expired.
                r=await out("underbarrel shotgun event", """(()=>{const ammo=__WP.ammo,shots=__WP.shotN;__input.lmb=true;__input.lmbPressed=true;__sim(1/60);__input.lmb=false;
                  __WP.scene.updateMatrixWorld(true);__WP.cam.updateMatrixWorld(true);const p=__WP.flash.getWorldPosition(new __THREE.Vector3()).project(__WP.cam);
                  return {kind:__WP.ub.kind,on:__WP.ubOn,pellets:__wpn.curDef().pellets,spent:ammo-__WP.ammo,shots:__WP.shotN-shots,flashT:__WP.flashT,visible:__WP.flash.visible,
                    underMuzzle:__WP.flash.position.distanceTo(__WP.m.ubMuzzle)<1e-8,screen:p.toArray()};})()""")
                assert r['kind']=='shotgun' and r['on'] and r['pellets']==8 and r['spent']==1 and r['shots']==1, r
                assert r['visible'] and r['underMuzzle'] and 0<r['flashT']<.045 and abs(r['screen'][0])<1 and abs(r['screen'][1])<1 and -1<r['screen'][2]<1, r
                await snap("shots/w_ubsg_fire.png")
            if not only or "tb" in only or "all" in only:
                await ev("__sim(1); __P.pitch=-0.2; const n=window.__wpn.throwNade(new __THREE.Vector3(__P.pos.x,__P.pos.y+0.05,__P.pos.z-1.3), new __THREE.Vector3(0,0,0), 'enemy'); n.fuse=2.5; __sim(0.1)")
                await snap("shots/w_tb_prompt.png")
                await ev("__P.pitch=0.1; __input.pressed.add('KeyG'); __sim(0.13); window.__freeze=true")
                await snap("shots/w_tb_throw.png")
                await ev("window.__freeze=false")
                await ev("__sim(3)")
        print("errors", await ev("window.__errors"), flush=True)
        for l in logs[:20]: print(l)
        await assert_clean(pg, logs); await b.close()

asyncio.run(main())
