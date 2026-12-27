"""Pose and first-person impact checks for the packaged Long Watch game."""
import sys
from qa_browser import game, frame
from runtime import SHOTS


def main():
    with game(1280,720,'q=high&adaptive=0&profile=1&god=1') as (pg,ev):
        def snap(label):
            if '--images' in sys.argv:
                frame(pg)
                pg.screenshot(path=str(SHOTS/('impact-'+label+'.png')))
        ev("""() => {
          __begin(90); __P.god=true;window.s=__G.survival;
          __P.pos.set(0,0,-15.85);__P.yaw=Math.PI;__P.pitch=-.165;
          __sim(.18,.02);s.timer+=90;
          const e=s.spawn({role:'ak',team:0,slot:0,lane:'north'},1);
          e.update=()=>{};e.freeSpot();
          window.h=e.h;
          h.pos.set(0,0,-11);h.vel.setScalar(0);h.aim.set(0,0,-1);
          h.yaw=h.crouch=h.crouchT=0;h.aimTarget=1;h.hp=900;
          window.vec=(x,y,z)=>h.pos.clone().set(x,y,z);
          window.readPose=()=>h.j.map(v=>v.toArray());
          window.fixed=()=>{__sim(.7,.01);return readPose()};
          window.impact=(part,joint,side)=>{
            h.hurt(34,vec(0,0,1),part,joint,{point:h.j[joint].clone(),force:6,bullet:true});
            __sim(.07,.01);return readPose();
          };
          fixed()
        }""")
        frame(pg,3)
        assert ev('!!h.av?.st')
        base=ev('readPose()')
        snap('ready')
        left=ev('h.coverLean=-1;fixed()')
        snap('left')
        right=ev('h.coverLean=1;fixed()')
        snap('right')
        duck=ev('h.coverLean=0;h.crouchT=1;h.coverDuck=1;fixed()')
        snap('duck')
        crouch=ev('h.coverDuck=0;fixed()')
        snap('crouch')
        print('posture xyz (m)',flush=True)
        for lab,pose in zip(('base','left','right','duck','crouch'),(base,left,right,duck,crouch)):
            print(lab,[[round(x,3) for x in pose[j]] for j in [0,16,13,14]],flush=True)
        ev("h.crouchT=0;fixed()")
        angles={}
        for label,part,joint in [('left-arm','arm',3),('right-arm','arm',4),('chest','torso',1),('leg','leg',12)]:
            before=ev('fixed()')
            after=ev(f"impact('{part}',{joint})")
            snap(label)
            def axis(js,axis):
                return js[16][axis]-js[15][axis]
            angles[label]=[axis(after,k)-axis(before,k) for k in [0,1]]
            print(label,'muzzle dx/dy',angles[label],'head dz',after[0][2]-before[0][2],'hip dy',after[2][1]-before[2][1],flush=True)
            if label=='leg':
                low=ev('__sim(.06,.01);readPose()')
                snap('knee')
                assert low[2][1]<before[2][1]-.105
            if label=='chest':
                assert after[0][2]>before[0][2]+.095
        for idx in [0,16]:
            assert .23<base[idx][0]-left[idx][0]<.46
            assert .23<right[idx][0]-base[idx][0]<.46
        for ankle in [13,14]:
            assert abs(right[ankle][0]-left[ankle][0])<.075
        assert .135<crouch[0][1]-duck[0][1]<.365
        assert angles['left-arm'][0]<-.10 and angles['right-arm'][0]>.10
        assert angles['chest'][1]>.08
        print('PASS cover lean, anchored boots, deep crouch and directional hits',flush=True)
        ev("""() => {
          fixed();h.hp=76;h.onLethal=null;
          __input.rmb=true;__sim(.46,.01);
          window.aimChest=()=>{
            const p=h.j[2].clone().lerp(h.j[1],.54).sub(__G.camera.position);
            __P.yaw=Math.atan2(-p.x,-p.z);__P.pitch=Math.atan2(p.y,Math.hypot(p.x,p.z));
            __sim(.045,.015);
          };
          window.fireOnce=()=>{aimChest();__input.lmb=true;__sim(.02,.01);__input.lmb=false;__sim(.04,.01);};
          fireOnce()
        }""")
        snap('live')
        assert ev('h.hp<76&&h.hp>0&&!!h.reaction&&__G.hud.hitT>0')
        ev("""for(let i=0;i<6&&h.alive;i++){__sim(.15,.01);fireOnce()}""")
        snap('kill')
        assert ev("!h.alive&&!!h.rag&&__G.hud.hitm.classList.contains('kill')")
        ev("__input.rmb=false;__sim(.45,.01)")
        snap('fall')
        ev("__sim(1.4,.01)")
        snap('down')
        assert ev("h.j.every(v=>Number.isFinite(v.length()))&&h.j[2].distanceTo(h.pos)<3.1")
        print('PASS real rifle, marker, recoil and physical collapse',flush=True)
        # Let a real Raider run his normal movement controller on a clear
        # lateral route, independent of the current randomly chosen post.
        ev("""() => {
          __begin(90);__P.god=true;window.s=__G.survival;
          __P.pos.set(0,0,-6.4);__P.yaw=0;__P.pitch=-.1;__sim(.21,.01);
          s.plan.units=s.plan.units.slice(0,1);
          __input.pressed.add('Enter');__sim(.05,.025);
          window.runner=__G.enemies[0]; window.h=runner.h;
          h.pos.set(-3.8,0,-13);h.vel.setScalar(0);h.yaw=-Math.PI/2;
          runner.takeSpot({x:4,z:-13,lean:0,post:true,tier:2},[{x:4,z:-13}]);
          runner.watch.bound=false;runner.watch.nextBound=1e6;runner.watch.spaceAt=1e6;
          runner.watch.anchorWalk=h.pos.clone();runner.watch.anchor=h.pos.clone();
          h.firstPose=true;h.animate(0);__sim(.46,.01);
        }""")
        assert ev('h.vel.x>1.92&&h.grounded&&runner.state==="advance"')
        snap('running')
        ev("""window.originStep=h.pos.clone();window.runHigh=h.j[0].y;
          h.hurt(31,h.pos.clone().set(0,0,-1),'leg',11,{bullet:true,force:6});
          window.trip=h.stumble;__sim(.21,.01);""")
        snap('stumble')
        assert ev("""!!trip&&runner.state==='stumble'&&!runner.hasTok&&
             h.j[0].y<runHigh-.12&&h.pos.x>originStep.x+.22&&h.aimTarget<.2""")
        ev("""h.hurt(12,h.pos.clone().set(0,0,-1),'arm',4,{bullet:true});
             __sim(.23,.01)""")
        snap('catch')
        assert ev("h.stumble===trip&&trip.t>.42&&trip.t<.5&&runner.state==='stumble'")
        ev("__sim(.32,.01)")
        snap('recover')
        assert ev("""h.alive&&!h.stumble&&runner.state==='advance'&&
          h.pos.distanceTo(originStep)<2.1&&h.j.every(v=>Number.isFinite(v.length()))""")
        # The follow-up hit also pins the runner. Wait for the brief
        # suppression hold to expire before measuring forward speed.
        ev("__sim(.10,.01)")
        assert ev("h.vel.x>1.92&&runner.state==='advance'")
        ev("h.hurt(15,h.pos.clone().set(0,0,-1),'leg',11,{bullet:true})")
        assert ev("!h.stumble")
        print('PASS moving leg strike, recovery step, resumption and no chained stumble',flush=True)


if __name__=='__main__':
    main()
