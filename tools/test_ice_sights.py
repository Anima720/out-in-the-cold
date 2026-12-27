"""Run after building. Use real lane input, the mounted gun and its projected target."""
from qa_browser import game, frame

with game(960, 540, params="q=medium&adaptive=0&profile=1") as (page, run):
    run("__begin(40);__sim(.3)")
    frame(page)
    run("""window.goIce=d=>{
        for(let j=0;j<1300&&__G.s<d&&__G.state==='play';j++)__sim(.04,.04);
        if(__G.s<d||!__P.alive||__P.god)throw Error('Stopped before '+d);
    };
    window.lane=(key,t=.14)=>{
        __input.down.add(key);__sim(t);__input.down.delete(key);__sim(.09);
    };
    window.drum=document.querySelector('.ice-drum');
    window.routeHint=document.querySelector('.ice-nav');
    goIce(154)""")
    assert run("!drum.hidden&&routeHint.innerText.includes('左道')")
    run("__P.yaw=2.87;__sim(.12)")
    assert run("drum.hidden&&document.querySelector('.ice-tutorial').innerText.includes('R')")
    run("__input.pressed.add('KeyR');__sim(.12);lane('KeyA');goIce(215)")
    assert run("drum.hidden&&routeHint.dataset.state==='safe'")
    run("goIce(398);lane('KeyD',.68);goIce(607);lane('KeyA');goIce(821)")
    assert run("routeHint.dataset.state==='safe'&&__G.coldRoad.ride.missed===0")
    print("PASS turn, recenter, driver instructions and clear centre lane")
    run("""goIce(1020);lane('KeyA');goIce(1110);lane('KeyD');goIce(1243);
        window.charge=__G.boxes.find(b=>b.roadTarget&&b.enabled&&b.min.z<0);
        window.reaim=()=>{
            const p=__P,t=charge.min.clone().lerp(charge.max,.5);
            p.pitch=Math.atan2(t.y-p.eye.y,Math.hypot(t.x-p.eye.x,t.z-p.eye.z));
            p.yaw=Math.atan2(p.eye.x-t.x,p.eye.z-t.z);
        };
        reaim();__sim(.027)""")
    frame(page)
    assert run("""()=>{
        const b=drum.getBoundingClientRect();
        return !drum.hidden&&drum.classList.contains('aimed')&&b.top>0&&
            b.bottom<innerHeight*.45&&b.left>0&&b.right<innerWidth;
    }""")
    run("""for(let j=0;j<18&&charge.enabled;j++){
        reaim();__input.lmb=true;__sim(.05);
    }
    __input.lmb=false;__sim(.11)""")
    assert run("!charge.enabled&&drum.hidden&&routeHint.innerText.includes('通行')")
    run("goIce(1310)")
    assert run("__G.coldRoad.ride.broken===1")
    print("PASS projected sight clearance, mounted DShK and immediate marker removal")

    # The visible feeds on both mounts share a fixed pool, and recoil
    # never displaces the resolved sights or grips.
    run("""window.mech=__T.dshk.movement;
        window.linkRest=mech.rounds.instanceMatrix.array.slice();
        window.pivotRest=__T.dshk.eyeLocal.clone();
        window.linked=__G.renderer.info.programs.length;
        __input.lmb=true;__sim(.254,.01);""")
    frame(page)
    assert run("""mech.rounds.visible&&mech.rounds.count===9&&
        mech.rounds.instanceMatrix.array.some((n,j)=>Math.abs(n-linkRest[j])>.0001)&&
        mech.shells.visible&&mech.links.visible&&mech.shells.count>=2&&
        mech.action.position.z>0&&pivotRest.equals(__T.dshk.eyeLocal)&&
        __G.renderer.info.programs.length===linked""")
    run("__input.lmb=false;__sim(.95)")
    assert run("""!mech.links.visible&&!mech.shells.visible&&
        mech.links.count===0&&mech.shells.count===0&&mech.action.position.z===0&&
        mech.rounds.instanceMatrix.array.every((n,j)=>n===linkRest[j])""")
    print("PASS cyclic feed, short recoil, ejected brass, cleared pool, no late compilation")
    page.set_viewport_size({"width": 620, "height": 360})
    run("__begin(41);__sim(.75)")
    frame(page)
    run("""__P.pitch=.16;__input.lmb=true;__input.pressed.add('KeyA');
        for(let i=0;i<535&&!__WP.overheated;i++)__sim(.033,.033);
        __input.lmb=false;""")
    assert run("""()=>{
        const gun=document.querySelector('.ice-gun.locked');
        const hint=document.querySelector('.ice-tutorial');
        if(!__WP.overheated||!gun||!hint.innerText.includes('松开左键'))return false;
        const g=gun.getBoundingClientRect(),h=hint.getBoundingClientRect();
        return h.right<g.left&&g.right<=innerWidth&&g.bottom<=innerHeight;
    }""")
    run("__sim(2.12)")
    assert run("!__WP.overheated&&!document.querySelector('.ice-gun.locked')")
    # Trace real Mi-24 strikes and their GPU instance positions. The truck
    # stays at z=0. A scar left in truck space follows the player forever.
    run("""window.iceMarks=[];
        window.originalDecal=__G.fx.decal;
        __G.fx.decal=function(point,normal,size,mat){
            if(mat==='ice'&&size===.31)
                iceMarks.push({index:this.decalN,dist:__G.s,z:point.z});
            return originalDecal.apply(this,arguments);
        };
        goIce(1985);goIce(2058);
        __G.fx.decal=originalDecal;
        window.iceErrors=()=>{
            const obj=__G.fx.decalMesh,m=new __THREE.Matrix4();
            return iceMarks.map(hit=>{
                obj.getMatrixAt(hit.index,m);
                const z=m.elements[14]+obj.position.z;
                return Math.abs(z-hit.z-(__G.s-hit.dist));
            });
        };void 0;""")
    frame(page)
    errors=run("iceErrors()")
    assert len(errors)==8 and max(errors)<.01,errors
    run("goIce(2100)")
    assert run("iceErrors().every(d=>d<.01)&&__G.fx.decalMesh.position.z>2099")
    print("PASS helicopter impacts stay fixed on the river as the truck moves")
    run("__begin(3);__sim(.16)")
    frame(page)
    assert run("!document.querySelector('.ice-run,#ui.on-ice')")
    assert run("__G.fx.decalMesh.position.z===0")
    print("PASS sustained fire, heat lock, short-screen advice, cooldown and HUD disposal")
