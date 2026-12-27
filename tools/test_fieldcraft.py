"""Controlled lanes with real NPC sensing, throws, effects and covering fire."""
from qa_browser import game


def main():
    with game(1280,720,'q=low&profile=1') as (pg,ev):
        ev("""()=>{window.utility=(d,turn=0,x=1.21,z=-8.2)=>{
           __begin(90); __P.god=true;
           const s=__G.survival;
           s.timer=160;s.wave=7;s.waveTime=8;
           __G.lastEnemyNade=-100;
           __P.pos.set(x,0,z);__P.pitch=-.1;__P.vel.setScalar(0);__P.yaw=0;__P.camY=0;
           const e=s.spawn({role:'ak',team:1,slot:0,lane:'north'},1);
           const h=e.h;
           h.pos.set(x,0,z-d);h.vel.set(0,0,0);h.yaw=Math.PI;
           h.aim.set(0,0,1);h.grounded=true;h.firstPose=true;h.animate(0);
           e.takeSpot({x,z:z-d,post:true,lean:0,tier:2},[]);
           {e.watch.spaceAt=e.watch.nextBound=1e5;e.watch.bound=false;e.watch.anchorWalk=h.pos.clone();}
           e.state='cover';e.t=2.4;e.coverT=24;e.tier=2;
           const seen=[],hold=()=>{h.pos.set(x,0,z-d);h.vel.setScalar(0);e.state='cover';e.t=9;e.coverT=35;e.path.length=0;e.watch.spaceAt=e.watch.nextBound=e.watch.retryAt=1e5;e.watch.bound=false;e.watch.anchorWalk.copy(h.pos);};
           let hint=false,model,peak=0,age=0,trigger=false,last;
           for(let i=0;i<170;i++){
             if(trigger)hold();
             __sim(.08,.02);
             if(e.utility){
               const n=__NADES[0];if(n){model=n.g.children[0]?.geometry?.name;hint||=!document.querySelector('.stun-alert').hidden;}
               else trigger=true;
               if(turn)__P.yaw=turn;
               if(trigger){age+=.08;
                 if(!last||e.seen!==last[1]) {last=[Math.round(age*10)/10,e.seen,h.pos.x,h.pos.z];seen.push(last);}
                 peak=Math.max(peak,parseFloat(document.querySelector('.shock-haze').style.opacity)||0);
               }
             }
           }
           return {kind:e.utility,model,hint,peak,seen,amount:__G.concussion?.amount};
          };
          window.coverReload=(mode)=>{
           __begin(mode);__P.god=true;
           const s=__G.survival;if(s){s.timer=180;s.wave=7;s.waveTime=8;}
           for(const m of __G.mates)m.h.hidden=true;
           __P.pos.set(1.21,0,-8.2);__P.yaw=0;__P.pitch=-.18;__P.vel.setScalar(0);__P.camY=0;
           const q=[];
           for(let i=0;i<2;i++){
             const x=i?-1.86:1.21,z=-18.1;
             const e=s?s.spawn({role:'ak',team:1,slot:i,lane:'north'},i+1):new __Raider(x,z,{wk:'ak',maxTier:2});
             const h=e.h;h.pos.set(x,0,z);h.vel.setScalar(0);h.yaw=Math.PI;
             h.aim.set(0,0,1);h.grounded=true;h.firstPose=true;h.animate(0);
             e.takeSpot({x,z,post:true,high:1.1,lean:0,tier:2},[]);
             if(s){e.watch.spaceAt=e.watch.nextBound=1e5;e.watch.bound=false;e.watch.anchorWalk=h.pos.clone();}
             e.state='cover';e.t=9;e.coverT=24;e.tier=2;q.push(e);
           }
           __sim(.36,.02);
           const [a,b]=q;const f=a.h.feed;
           const before=[a.seen,b.seen,b.state,b.hasTok];
           f.left=0;
           __sim(.16,.02);
           const res=[a.state,a.hasTok,a.h.crouchT,a.h.coverDuck,f.covered,b.guardUntil-__G.t,b.t,b.state];
           __sim(f.duration,.02);
           return {before,res,loaded:f.left===f.capacity&&f.changes===1,covered:b.h.feed.left<b.h.feed.capacity};
          };
        }""")
        smoke=ev("utility(20)")
        assert smoke['kind']=='smoke' and smoke['model']=='Thrown / smoke' and not smoke['hint'],smoke
        transitions=smoke['seen']
        assert [m[1] for m in transitions]==[True,False,True],transitions
        assert 4.5<transitions[2][0]-transitions[1][0]<8.5,transitions
        print('PASS smoke screen interrupts observation in the original firing lane then dissipates',flush=True)
        front,back=ev("utility(10)"),ev("utility(10,Math.PI)")
        for event in (front,back):
            assert event['model']=='Thrown / stun' and event['kind']=='stun',event
        assert front['hint'] and not back['hint'] and front['amount']>2*back['amount']>0,(front,back)
        assert front['peak']>2*back['peak']>0,(front,back)
        print('PASS flashbang warning and exposure facing/turned',front['amount'],back['amount'],flush=True)
        ev('__begin(20);__sim(.23)')
        assert ev("!__G.concussion&&!__NADES.length&&!__G.screenAt&&document.querySelector('.stun-alert').hidden")
        for level in (90,5,4):
            case=ev("coverReload(%d)" % level)
            assert case['before']==[True,True,'cover',False],case
            assert case['res'][:5]==['reload',False,.99,1,1] and case['res'][5]>1,case
            assert case['loaded'] and case['covered'],case
        print('PASS duck, release shooting turn, partner fires, reload once in challenge and both campaign station phases',flush=True)


if __name__=='__main__':
    main()
