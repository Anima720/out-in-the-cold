"""Test the G key against the real player, projectile, clock and rig.
Optional --images saves native action frames at the actual state times."""
import sys,json,os
from qa_browser import game,frame
from runtime import SHOTS
out=SHOTS/os.getenv('THROW_VIEW','throw')
images='--images' in sys.argv
out.mkdir(exist_ok=True)
def main():
  with game(1024,576,'q=medium&adaptive=0&god=1&handlog') as (pg,ev):
    keys=pg.keyboard
    def launch():
      ev("""__begin(1);__sim(.43);__P.yaw=0;__P.pitch=-.01;__P.pos.set(.04,1.45,24.7);
            __P.vel.set(0,0,0);__sim(.1);""")
      frame(pg)
      pg.wait_for_function("!document.querySelector('.staging:not([hidden])')")
      assert ev('__P.alive && __P.enabled && !__WP.hidden')
    launch()
    ev("""window.shots=[];
      const toss=__G.onThrow;
      __G.onThrow=(q,arm)=>{
        toss(q,arm);
        const n=__NADES.at(-1),c=__G.camera,v=__WP.cam;
        const vel=n.vel.clone().applyQuaternion(c.quaternion.clone().invert());
        const local=n.pos.clone().sub(c.position).applyQuaternion(c.quaternion.clone().invert());
        const xy=(p,c)=>p.clone().applyMatrix4(c.projectionMatrix);
        const g=xy(local,c),h=xy(arm.launch,v);
        shots.push({q,vel:vel.toArray(),fuse:n.fuse,gap:Math.hypot(g.x-h.x,g.y-h.y),t:__WP.throwT});
      };
      window.pose=()=>{
        const m=__WP.throwArm;
        const pt=x=>x.getWorldPosition(new __THREE.Vector3()).toArray();
        return {dt:__WP.throwT,q:__WP.throwCharge,c:__WP.nades,b:__WP.throwT>=0,r:__WP.root.visible,
          body:m.pivot.visible&&m.nade.visible,hand:m.pivot.visible&&m.right.visible,
          throw:m.pivot.visible,ring:pt(m.ring),p:pt(m.nade),log:shots.length}
      };void 0;""")
    if images:
      ev("""__G.camHideOff=true""")
      (out/'hands.json').write_text(json.dumps(ev("__handLog.filter(o=>['nade','loopPull'].includes(o.o.tag))"),indent=2))
    def snap(i):
      if not images:return
      frame(pg)
      pg.screenshot(path=str(out/(f'frag-{i:02}.png')),animations='disabled')
    def step(amount):
      ev("t=>{const n=Math.max(1,Math.ceil(t*120)),d=t/n;for(let i=0;i<n;i++)checkedStep(d)}",amount)
    ev("""window.badHands=[];window.checkedSamples=0;
      window.checkHands=()=>{
        const w=__WP,a=w.cast,r=w.throwArm;
        if(!r.pivot.visible)return;
        checkedSamples++;
        const tags=[];
        w.cam.traverseVisible(x=>{if(x.geometry?.userData.gripTag)tags.push(x.geometry.userData.gripTag);});
        const expected=a.back||w.throwT>=.386?['nade']:['nade','loopPull'];
        if(w.root.visible||w.knife.pivot.visible||tags.join(',')!==expected.join(',')||
            (w.thrown&&(r.nade.visible||r.right.visible)))
          badHands.push([w.throwT,a.back,r.right.visible,w.root.visible,tags]);
      };
      window.checkedStep=d=>{__sim(d,d);checkHands()};void 0""")
    states=[]
    keys.down('g')
    prev=0
    for i,t in enumerate([.05,.117,.157,.19,.225,.263,.304,.346,.402,.55,.81,1.13,1.97]):
      step(t-prev);prev=t
      s=ev('pose()');states.append(s);snap(i)
      assert s['c']==3 and not s['log'] and s['b'],s
    print('held',states[-1],flush=True)
    assert states[-1]['q']==1 and states[-1]['body']
    step(1.86)
    assert ev('__WP.throwCharge===1 && !shots.length && __WP.nades===3')
    keys.up('g')
    prev=0
    for i,t in enumerate([.026,.059,.093,.118,.135,.153,.18,.22,.266,.308,.418,.581],13):
      step(t-prev);prev=t
      states.append(ev('pose()'));snap(i)
    (out/'states.json').write_text(json.dumps(states))
    full=ev("shots.slice()")
    print('release',full,states[-1],flush=True)
    assert len(full)==1 and full[0]['q']==1 and full[0]['fuse']==3 and full[0]['gap']<.00001,full
    assert ev('__WP.nades===2 && __WP.throwT<0 && __WP.throwCharge==null && __WP.root.visible')
    # Sample every simulation frame, including quick tosses. No rifle hands
    # can be drawn over the cast. The support wrist cannot follow the throw.
    for dt in [0,.57]:
      keys.down('g')
      if dt:step(dt)
      keys.up('g')
      for j in range(9):
        ev("()=>{for(let k=0;k<4;k++)checkedStep(1/60)}")
        if not dt:snap(27+j)
      ev('for(let i=0;i<23;i++)checkedStep(1/30)')
      assert ev('badHands.length===0'),ev('badHands')
    shots=ev('shots.slice()');print('casts',shots,flush=True)
    assert len(shots)==3 and shots[1]['q']==0 and .31<shots[2]['q']<.7
    assert -shots[1]['vel'][2]<-shots[2]['vel'][2]<-shots[0]['vel'][2]
    keys.press('g');step(.64)
    assert ev('__WP.nades===0 && !__WP.cast && shots.length===3')
    launch()
    keys.down('g');step(.84)
    assert ev('__WP.throwCharge>.5')
    ev('window.n0=__WP.nades')
    keys.press('Escape');keys.up('g')
    assert ev('__G.paused')
    pg.locator('[data-a=resume]').click()
    pg.wait_for_function('!__G.paused&&!__input.waiting')
    step(.9)
    assert ev('shots.length===3 && __WP.nades===n0 && !__WP.cast'),ev('[pose(),__G.paused]')
    print('PASS tap, partial, hold through fuse length, single release, empty and UI reset',flush=True)
    # Blur cancels a queued tap as well, not just a key that is still held.
    keys.press('g');step(.32)
    assert ev('__WP.cast.freed&&!__WP.thrown')
    keys.press('Escape')
    pg.locator('[data-a=resume]').click()
    pg.wait_for_function('!__G.paused&&!__input.waiting')
    step(.73)
    assert ev('shots.length===3 && __WP.nades===n0 && !__WP.cast')
    print('PASS interrupted short tap',flush=True)
    launch()
    ev("""window.live=__wpn.throwNade(__P.pos.clone().add(new __THREE.Vector3(0,.07,-1.1)),new __THREE.Vector3(),'enemy');
          live.fuse=1.85;__sim(.07);window.before=live.fuse;""")
    assert ev('__P.tbNade===live')
    keys.down('g');step(.11);snap(25)
    assert ev('live.held && __WP.throwCharge===null')
    step(.17);snap(26)
    keys.up('g')
    assert ev('!live.held && live.owner==="player" && live.fuse<before-.26 && __WP.nades===3')
    assert ev('checkedSamples>350 && badHands.length===0'),ev('[checkedSamples,badHands.slice(0,4)]')
    print('PASS actual visible glove meshes over',ev('checkedSamples'),'cast steps')
    print('PASS throwback retains the enemy fuse, no inventory consumed',flush=True)
    launch()
    ev("__wpn.giveWeapon('rpg',0,4);__sim(.69);")
    assert ev("__WP.cur==='rpg' && __WP.reloadT>=0")
    ev("__sim(__WP.reloadDur*.50-__WP.reloadT,1/120)")
    assert ev("__WP.m.rk.outer.visible && __WP.reloadT>0")
    keys.down('g');step(.05)
    assert ev("__WP.root.visible && __WP.m.rk.outer.visible && !__WP.throwArm.pivot.visible")
    step(.27)
    assert ev("!__WP.root.visible && __WP.throwArm.pivot.visible && __WP.ammo===0 && __WP.reserve===4")
    keys.up('g');step(.71)
    assert ev("__WP.nades===2 && !badHands.length && __WP.ammo===0 && __WP.reserve===4")
    print('PASS interruption preserves RPG round through lowering, no phantom reload',flush=True)
if __name__=='__main__':main()
