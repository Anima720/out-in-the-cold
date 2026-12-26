"""Run against the built game. Check the F key through the south-bank fight."""
from qa_browser import game, frame


with game(960, 540, params="q=low&adaptive=0") as (page, run):
    run("""window.placeAt=(x,z)=>{
        __P.pos.set(x,__G.groundFn(x,z),z);__P.vel.set(0,0,0);
        __P.camY=__P.pos.y;__sim(.12);
    };
    window.pressF=t=>{
        __input.pressed.add('KeyF');__input.down.add('KeyF');
        __sim(t);__input.down.delete('KeyF');
    };
    window.dropRifle=()=>{
        const j=__G.mates[0].h.j.map(p=>p.clone());
        j[2].copy(__P.pos);j[2].y+=.22;
        __G.onCorpse({faction:'ru',dropWeapon:'ak12',dropAtt:{optic:'holo',under:'gl'},j});
        __sim(.09);
    };
    __begin(30);__sim(5.3)""")
    frame(page)
    assert run("__G.coldRoad.phase==='locate'&&!__G.otherPrompt")
    run("placeAt(4.86,33.1)")
    assert run("__G.otherPrompt&&__G.hud._p.includes('交接单')")
    run("""window.ammoBefore=__WP.ammo;
        __input.lmb=__input.lmbPressed=true;pressF(.36)""")
    assert run("""__G.coldRoad.phase==='read'&&__G.otherPrompt&&!__G.hud._p&&
        !__P.enabled&&__WP.hidden&&__WP.ammo===ammoBefore&&__WP.meleeT<0""")
    run("pressF(.07)")
    assert run("""__G.coldRoad.phase==='approach'&&!__G.otherPrompt&&
        __P.enabled&&!__WP.hidden&&!__input.lmb&&__WP.ammo===ammoBefore&&__WP.meleeT<0""")
    run("__sim(.22);pressF(.06)")
    assert run("__WP.meleeT>=0")
    print("PASS reading blocks fire, closing consumes F, a new F swings the knife")

    run("__sim(.8);dropRifle()")
    assert run("""!__G.otherPrompt&&__G.hud._p===__G.pickPrompt&&
        __G.pickPrompt.includes('AK-12')&&__WP.prim!=='ak12'""")
    run("pressF(.43)")
    assert run("__WP.prim==='ak12'&&__WP.meleeT<0")
    run("placeAt(2.83,13.52)")
    assert run("__G.coldRoad.phase==='cross'&&!__G.otherPrompt")
    print("PASS weapon prompt and held F during the approach and unlocked crossing")

    run("placeAt(8.16,-6.2)")
    at_winch = """__D.ck===31&&__G.coldRoad.phase==='winch'&&!__G.otherPrompt&&
        __G.hud.objT.textContent==='靠近黄柄，按住 F 打开南闸'&&__G.hud.mk.label==='黄柄'"""
    assert run(at_winch)
    run("__begin(31);__sim(.29)")
    assert run(at_winch)
    run("__input.down.add('KeyW');__sim(.34);__input.down.delete('KeyW');__sim(.18);dropRifle()")
    assert run("""__G.otherPrompt&&__G.hud._p.includes('黄柄')&&
        __G.pickPrompt.includes('AK-12')""")
    run("pressF(.43);__sim(.09)")
    assert run("__G.coldRoad.phase==='winch'&&__G.coldRoad.hold===0&&__WP.prim!=='ak12'")
    run("pressF(1.61)")
    assert run("""__G.coldRoad.phase==='lift'&&!__G.otherPrompt&&__WP.prim!=='ak12'&&
        __G.hud._p===__G.pickPrompt&&__G.pickPrompt.includes('AK-12')""")
    print("PASS lever takes priority and does not pick up a weapon on completion")

    # Keep the gate crew by the vehicle to exercise both boarding conditions.
    run("""__P.god=true;__sim(10.25,.04);
        for(const e of __G.enemies)if(e.h.pos.z<-27)e.active=false;
        __P.yaw=0;placeAt(-2.37,-19.4);
        __input.down.add('KeyW');__sim(1.95);__input.down.delete('KeyW');__sim(.2)""")
    assert run("""__P.pos.z<-26.9&&__G.coldRoad.open<.58&&
        document.querySelector('.bank-status span').innerText.includes('全开后上车')&&
        __G.hud.mk?.label==='守卫'""")
    run("placeAt(.65,-28.89);__sim(14,.04)")
    assert run("""__G.coldRoad.phase==='board'&&__G.hud._p.includes('守卫')&&
        document.querySelector('.bank-status').hidden""")
    run("__killAll();__sim(.16)")
    assert run("__G.hud._p.includes('攀上车斗')&&__G.otherPrompt")
    run("pressF(.91)")
    assert run("__G.coldRoad.phase==='escape'&&!__G.hud._p&&!__P.enabled")
    print("PASS early walking clearance, shutter notice, guards and boarding")
