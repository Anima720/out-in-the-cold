"""Replay the manual send, with a deliberately stale helicopter call in the queue."""
from qa_browser import game
with game(640,360,params='q=low&god=1') as (pg,ev):
    ev("""window.spoken=[];
      __G.onLine=id=>spoken.push([id,__fin.ph,+__fin.t.toFixed(2),__D.grinch?.h.alive]);
      __begin(7);
      __D.q.unshift({id:'P5_GRIN_HIP',at:0,until:Infinity,scene:'p5'});
      __D.q.push({id:'MC_RELOAD_TRUCK',at:1,until:Infinity,scene:'p5'});
    """)
    def wait(cond, seconds):
        assert ev(f"""()=>{{for(let i=0;i<{seconds*10};i++){{if({cond})return true;__sim(.1,1/60)}}return false}}"""),ev("[__fin.ph,__fin.t,spoken]")
    wait("__fin.ph==='bullet'",25)
    print(ev("spoken"),flush=True)
    rows=ev("spoken")
    assert [r[0] for r in rows]==['P5_GRIN_15','P5_KRAS_02','P5_GRIN_REFUSE'],rows
    assert rows[-1][3] and rows[-1][2] < 5.45 and rows[-1][1]=='breach',rows
    ev("[__fin.kras,__fin.sb].forEach(a=>a.h.alive&&a.h.hurt(500,new __THREE.Vector3(0,0,-1),'torso'))")
    wait("__fin.ph==='crawl'",6)
    ev("__sim(2);__input.down.add('KeyW')")
    wait("Math.hypot(__P.pos.x-__p5().S.keyPos.x,__P.pos.z-__p5().S.keyPos.z)<1.05",17)
    ev("__input.down.delete('KeyW');__input.down.add('KeyF');__sim(.9)")
    assert ev("__fin.hold>0 && __fin.ph!=='mono' && !__D.cur && !__D.q.length")
    wait("__fin.ph==='mono'",3)
    ev("__input.down.delete('KeyF');__sim(10)")
    rows=ev("spoken")
    assert [r[0] for r in rows[3:]]==['E_SAND_01','E_SAND_02'],rows
    assert all(r[1]=='mono' and not r[3] for r in rows[3:]),rows
    print(rows[3:])
    ev("__begin(7);spoken.length=0;__sim(3)")
    assert ev("spoken.length===1 && spoken[0][0]==='P5_GRIN_15'"),ev("spoken")
    print('PASS wake, breach, manual send, last words and replay')
