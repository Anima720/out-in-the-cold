"""Walk to the log and the points. Cards must be operable without a cursor."""
import sys
from qa_browser import game, frame
from runtime import SHOTS
from test_north import HELPERS

def main():
    views=[(1280,720),(1024,576),(800,450),(640,360),(480,270),(390,844),(360,640),(320,568)]
    with game(1120,630,'q=medium') as (pg,ev):
        ev("__begin(8,'start');__sim(.66);window.roll=[];__G.onLine=id=>roll.push([id,__G.t]);")
        frame(pg)
        ev(HELPERS)
        failures=[]
        def card(name,mode):
            assert ev("document.querySelector('.north-board').dataset.mode")==mode
            for w,h in views:
                pg.set_viewport_size(dict(width=w,height=h))
                frame(pg,1)
                state=ev("""()=>{
                  const a=document.querySelector('.north-board article'),f=a.querySelector('footer').getBoundingClientRect(),
                    box=a.getBoundingClientRect(), span=a.querySelector('footer span:last-child').getBoundingClientRect();
                  return [a.scrollWidth-a.clientWidth,a.scrollHeight-a.clientHeight,Math.round(box.top),
                    Math.round(innerHeight-f.bottom),Math.round(span.right),Math.round(innerWidth)];
                }""")
                if state[0]>1 or (mode!='book' and state[1]>1) or min(state[2:4])<0 or state[4]>w or state[5]!=w:
                    failures.append([name,w,h,state])
                if '--images' in sys.argv:
                    pg.screenshot(path=str(SHOTS/f'record-{name}-{w}.png'))
            pg.set_viewport_size(dict(width=1120,height=630))
            frame(pg,1)
            print('PASS view sweep',name,'overflow',failures,flush=True)

        ev("walkTo(14.42,24);walkTo(14.4,20.28);f()")
        assert ev("__G.north.phase==='ledger'")
        assert '马卡洛夫' in pg.locator('.north-board blockquote').inner_text()
        card('ledger','ledger')
        ev("f();walkTo(11.5,19.7);walkTo(8.2,19.7);walkTo(-.9,8);walkTo(-1.1,7.2);f(.84);holdFor('KeyW',6.09)")
        assert ev("__G.north.phase==='switch'&&!__G.north.signed")
        ev("walkTo(.1,-4);walkTo(2,7.64);walkTo(2.99,11.3);f();holdFor('KeyA');f()")
        assert ev("__G.north.phase==='route'&&!__G.north.signed")
        card('blocked','route')
        ev("holdFor('KeyD')")
        assert '维克托' in pg.locator('.route-read').inner_text()
        card('main','route')
        ev("f();__sim(.33)")
        assert ev("__G.north.signed&&__G.north.phase==='signal'")
        pg.keyboard.down('Tab')
        ev('__sim(.16)')
        assert '人工放行' in pg.locator('.north-board .notice').inner_text()
        card('record','book')
        pg.set_viewport_size(dict(width=480,height=270))
        frame(pg,1)
        ev("holdFor('ArrowDown',1.38)")
        assert ev("()=>{const a=document.querySelector('.north-board article');return a.scrollTop>=a.scrollHeight-a.clientHeight-1}")
        pg.keyboard.up('Tab')
        ev("__sim(.36);walkTo(7.22,7.53);walkTo(9.52,-5.86)")
        # Reach the shelter and listen for the order, then acknowledge it
        # immediately. The tail of the recording must survive all three taps.
        ev("for(let i=0;i<900&&!roll.some(r=>r[0]==='N_L17');i++)__sim(1/60,1/60);taps()")
        assert ev("__G.north.phase==='passing'")
        ev('__sim(5.4)')
        played=ev("roll.map(x=>x[0])")
        print('Approach',ev("roll"),flush=True)
        assert all(played.count(k)==1 for k in ['N_L20','N_L15','N_L16','N_L21','N_L17']),played
        assert played.index('N_L20')<played.index('N_L21')<played.index('N_L17')
        times=dict(ev('roll'))
        assert times['N_L07']-times['N_L17']>=3.88,times
        assert times['N_L05']-times['N_L03']>=4.1,times
        assert not failures,failures
        print('PASS signed release, locked points, readable cards and uninterrupted motivation')
if __name__=='__main__':
    main()
