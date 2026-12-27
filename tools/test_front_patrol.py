"""Live-fire patrol in dist/index.html. Usage: python -B tools/test_front_patrol.py [waves] [--precise] [--solo].

One normal watch run per process. Keyboard shop, game input for movement,
reload, ADS, fire and support. The bot aims at visible targets by setting
look angles. It never changes positions, damage, resources or wave state.
"""
import argparse
import json
from qa_browser import game, frame

PATROL = r"""precise => {
  const G=__G,P=__P,W=__WP,I=__input,s=G.survival,dt=1/30;
  const pos=()=>P.pos.toArray().map(round),round=x=>Math.round(10*x)/10;
  const tap=k=>I.pressed.add(k);
  const steps=[[0,3.9],[0,6.4],[9,6.4],[9,-3.85],[1,-4]];
  let lock=null,focus=0,meters=0,lost=0,plates=0,min=100,damaged=0;
  function tick(){
    if(P.god||P.shield||G.paused)throw Error('Invalid run');
    const hp=P.health,armor=s.armor,x=P.pos.x,z=P.pos.z;
    __sim(dt,dt);
    meters+=Math.hypot(P.pos.x-x,P.pos.z-z);
    lost+=Math.max(0,hp-P.health);plates+=Math.max(0,armor-s.armor);
    min=Math.min(min,P.health);
    if(hp>P.health)damaged++;
  }
  function snapshot(){
    return {wave:s.wave,cleared:s.cleared,phase:s.phase,time:round(s.time),sec:round(s.waveTime),
      pos:pos(),m:round(meters),hp:round(P.health),armor:round(s.armor),min:round(min),
      hpLost:round(lost),armorLost:round(plates),damageTicks:damaged,shots:G.stats.shots,
      ammo:[W.ammo,W.reserve],kills:s.kills,support:s.supportKills,
      money:s.money,earned:s.earned,spent:s.spent,helo:!!s.wing.heloActive,
      squad:s.squad.length,overrun:!!s.overrun,live:s.live.size,front:s.front?.phase,
      repair:Object.values(s.facility.units).filter(u=>u.broken).map(u=>u.id)};
  }
  function move(){
    while(steps.length){
      const [x,z]=steps[0],dx=x-P.pos.x,dz=z-P.pos.z,d=Math.hypot(dx,dz);
      if(d<.35){steps.shift();continue;}
      P.yaw=Math.atan2(-dx,-dz);P.pitch=0;I.down.add('KeyW');
      if(d>1.1)I.down.add('ShiftLeft');
      return true;
    }
    return false;
  }
  function fight(){
    let target=null,aim,best=Infinity;
    for(const e of s.targets()){
      const {h,vehicle:v}=e;
      if(!h.alive||h.hidden||h.removed||h.firstPose)continue;
      const d=h.pos.distanceTo(P.eye),score=d-(lock===e?8:0)+(v?20:0);
      if(score>=best)continue;
      const chest=!v&&h.j[1].clone().lerp(h.j[2],.3);
      const point=v?h.pos:(precise?[h.j[0],chest]:[chest,h.j[0]]).find(p=>__phys.los(P.eye,p));
      if(!point||v&&!__phys.los(P.eye,point,v))continue;
      target=e;aim=point;best=score;
    }
    focus=target&&target===lock?focus+dt:0;lock=target;
    if(W.ammo===0||!target&&W.ammo<18)tap('KeyR');
    if(!target)return;
    const d=aim.clone().sub(P.eye),yaw=Math.atan2(-d.x,-d.z),pitch=Math.atan2(d.y,Math.hypot(d.x,d.z));
    const diff=Math.atan2(Math.sin(yaw-P.yaw),Math.cos(yaw-P.yaw));
    // Regular patrol reacts after 0.3 s with tracking lag and aim drift.
    if(precise){
      P.yaw+=Math.max(-.2,Math.min(.2,diff));P.pitch=pitch-P.recoilP*Math.exp(-9*dt);
    }else{
      P.yaw+=Math.max(-.13,Math.min(.13,.56*diff+.002*Math.sin(s.time*7)));
      P.pitch+=.46*(pitch-P.pitch)+.002*Math.sin(s.time*9);
    }
    I.rmb=true;
    I.lmb=focus>(precise?.1:.3)&&W.adsT>.85&&Math.abs(diff)<.04&&W.ammo>0;
  }
  window.patrolState=snapshot;
  window.patrol=()=>{
    min=P.health;lost=plates=damaged=0;
    const start=s.time;
    for(let n=0;n<120/dt;n++){
      I.down.clear();I.lmb=I.rmb=false;
      if(!move()){
        if(s.phase==='prepare'){
          if(s.stock[7]&&!s.front?.blocked)tap('Digit7');
          if(s.stock[6]&&!s.front?.blocked)tap('Digit6');
          if(W.ammo<30)tap('KeyR');
          if(s.time-start>3&&W.reloadT<0&&P.health>=99)tap('Enter');
        }else{
          if(!s.front?.blocked){
            if(s.stock[7])tap('Digit7');
            if(s.stock[6])tap('Digit6');
            if(s.stock[5]&&s.hostiles.active.some(v=>v.kind==='btr'))tap('Digit5');
          }
          fight();
        }
      }
      const phase=s.phase;tick();
      if(phase==='combat'&&s.phase!=='combat'||!P.alive)break;
    }
    I.down.clear();I.lmb=I.rmb=false;
    return snapshot();
  };
  return {initial:snapshot(),difficulty:s.difficulty,god:P.god,precise};
}"""


def main(waves, precise, solo):
    with game(640, 360, 'q=low&adaptive=0') as (pg, ev):
        ev('__begin(90)')
        frame(pg)
        ev('__sim(.5,.025)')
        setup = ev(PATROL, precise)
        setup["solo"] = solo
        print(json.dumps(setup), flush=True)
        s = setup['initial']
        assert not setup['god'] and s['money'] == 200 and s['phase'] == 'prepare'
        for wave in range(1, waves + 1):
            items = []
            money = s['money']

            def buy(item, price):
                nonlocal money
                if money >= price:
                    items.append(str(item))
                    money -= price

            if wave >= 4 and not s['helo'] and ev('!__G.survival.stock[7]'):
                buy(7, 900)
            if s['ammo'][1] < (110 if precise else 185):
                buy(1, 80)
            if wave in (5, 6):
                buy(4, 440)
            elif wave == 1 or s['armor'] < 35:
                buy(3, 160)
            if wave >= 4 and ev('!__G.survival.stock[5]&& !(__G.survival.cool[5]>0)'):
                buy(5, 340)
            if not solo and wave >= 3 and s['squad'] < 2 and ev('!__G.survival.stock[6]'):
                buy(6, 540)
            if items:
                pg.keyboard.press('b')
                assert ev('__G.paused && __G.survival.shopping')
                for key in items:
                    pg.keyboard.press(key)
                pg.keyboard.press('b')
                assert ev('!__G.paused') and ev('patrolState().money') == money, (items, ev('patrolState()'))
            s = ev('patrol()')
            print('shop', ''.join(items) or '-', json.dumps(s), flush=True)
            assert s['money'] == 200 + s['earned'] - s['spent']
            if s['phase'] == 'dead':
                print('Death', 'station overrun' if s['overrun'] else 'health depleted')
                return
            assert s['cleared'] == wave, s


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('waves', type=int, nargs='?', default=8)
    parser.add_argument('--precise', action='store_true', help='Fast head-first tracking')
    parser.add_argument('--solo', action='store_true', help='No infantry reinforcements')
    main(**vars(parser.parse_args()))
