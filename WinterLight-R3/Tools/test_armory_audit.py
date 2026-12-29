"""Godot QA-only art checks. Exercise the same R2 inputs, timeline and profiles."""
from qa_browser import frame,game
from runtime import SHOTS
import json,sys
q=next((s for s in sys.argv if s in ('high','medium','low')),'medium')
w,h=(1920,1080) if 'full' in sys.argv else (1440,810)
r=[]
with game(w,h,'q='+q+'&adaptive=0&profile=1&god=1') as (pg,ev):
    ev('__begin(4)')
    frame(pg,4)
    ev('__sim(2.2,.025);__P.pos.set(.2,.15,-3.6);__P.yaw=0;__P.pitch=.025;__sim(.3)')
    frame(pg,4)
    def shot(name):
        frame(pg,5)
        pg.screenshot(path=name+'.png')
        r.append({'frame':name,'view':pg.rpc(report=True)['views'][-1]})
    ev("""()=>{
    window.armoryRadius=()=>{
      const W=__WP,T=__THREE,g=W.attm.scope;
      W.scene.updateMatrixWorld(true);
      const reticle=g.children[0],p=new T.Vector3().setFromMatrixPosition(reticle.matrixWorld).project(W.cam);
      const u=reticle.position.z,ref=g.scale.x*.02215/-u,v=new T.Vector3(),M=new T.Matrix4();
      let closest=1e6,owner='',tris=0;
      const dist=(a,b)=>{
        const x=b[0]-a[0],y=b[1]-a[1];
        const t=Math.max(0,Math.min(1,-(a[0]*x+a[1]*y)/Math.max(1e-16,x*x+y*y)));
        return Math.hypot(a[0]+t*x,a[1]+t*y);
      };
      const sign=(a,b)=>a[0]*b[1]-a[1]*b[0];
      g.traverseVisible(o=>{
        if(!o.isMesh||o===reticle)return;
        M.multiplyMatrices(W.cam.matrixWorldInverse,o.matrixWorld);
        const a=o.geometry.attributes.position,index=o.geometry.index;
        const at=i=>{
          v.fromBufferAttribute(a,index?index.getX(i):i).applyMatrix4(M);
          return [v.x/-v.z/ref,v.y/-v.z/ref];
        };
        for(let i=0;i<(index?index.count:a.count);i+=3){
          const A=at(i),B=at(i+1),C=at(i+2);
          const lo=Math.min(sign(A,B),sign(B,C),sign(C,A)),hi=Math.max(sign(A,B),sign(B,C),sign(C,A));
          const d=(lo>0||hi<0)?0:Math.min(dist(A,B),dist(B,C),dist(C,A));
          if(d<closest){owner=o.name;closest=d;}
          tris++;
        }
      });
      return {key:W.cur,visible:g.visible,bezel:owner,clear:closest,center:Math.hypot(p.x,p.y),fov:__G.camera.fov,tris,ammo:W.ammo};
    };
    window.armoryCycle=([key,empty,under])=>{
       const W=__WP,D=__wpn.curDef(),slot=under?W.ub:W.st[W.cur];
       slot.ammo=empty?0:Math.max(1,Math.floor(D.mag/3));slot.reserve=D.mag*2;
       const before=slot.ammo+slot.reserve;
       __input.pressed.add("KeyR");__sim(1/120);
       const duration=W.reloadDur;
       let leftMin=9,leftMax=0,rightMin=9,rightMax=0,boxCount=0,oldShell=0,incoming=0,ret=0,cap=0;
       let peak=0,last=null,n=0,elapsed=0,wristFrames=0;
       const pt=new __THREE.Vector3();
       let timed=true;
       while(W.reloadT>=0&&elapsed<duration+.25){
         const m=W.m;W.scene.updateMatrixWorld(true);
         let left=0,right=0;
         m.g.traverseVisible(obj=>{
           const tag=obj.geometry?.userData?.gripTag;
           if(!tag)return;
           if(/^(rifleL|pkmCover|magHand|pistolL|rpgL|iglaL|rocket|carry)$/.test(tag)){
             left++;
             pt.set(0,0,0);
             // Cuff root is continuous even while glove shape changes.
             const base=m.lh?.userData?.anim?.children?.find(o=>o.name.startsWith('sleeve.'));
             if(base){
               pt.setFromMatrixPosition(base.matrixWorld);wristFrames++;
               if(last)peak=Math.max(peak,pt.distanceTo(last));
               if(!Number.isFinite(pt.lengthSq()))timed=false;
               last=pt.clone();
             }
           }
           if(/^(rifleR|pistolR|rpgR|iglaR)$/.test(tag))right++;
         });
         if(W.attm.scope.visible)ret++;
         if(m.rl?.outer.visible&&m.mag.visible)boxCount++;
         if(m.rl?.outer.visible&&m.rl.polar?.group.visible)incoming++;
         if(m.rl?.falling?.visible)oldShell++;
         if(m.pk?.cover.rotation.x<-.5)cap++;
         leftMin=Math.min(leftMin,left);leftMax=Math.max(leftMax,left);
         rightMin=Math.min(rightMin,right);rightMax=Math.max(rightMax,right);n++;
         elapsed+=1/90;__sim(1/90,1/90);
       }
       return {key,empty,under,before,after:slot.ammo+slot.reserve,ammo:slot.ammo,expected:D.mag,duration,elapsed,
          leftMin,leftMax,rightMin,rightMax,boxCount,oldShell,incoming,cap,ret,n,wristFrames,peak,timed};
    };
    }""")
    def check_scope(k):
        d=ev('armoryRadius()')
        print('lens',d,flush=True)
        r.append(d)
        assert d['key']==k and d['visible'] and d['center']<1e-6 and abs(d['fov']-31)<.22,d
        assert d['tris']>0 and d['clear']>=1,d
    for k in ['m4','ak','ak12']:
        ev(f"__input.rmb=false;__wpn.giveWeapon('{k}',30,90,{{optic:'x2',under:'gl'}});__sim(.95,.02);__input.rmb=true;__sim(.68,.02)")
        check_scope(k);shot(k+'_lens')
        ev('__input.mdx=39;__input.mdy=-22;__input.lmb=__input.lmbPressed=true;__sim(.038,.019);__input.lmb=false;')
        check_scope(k)
        assert ev('__WP.ammo<30')
        ev('__input.pressed.add("KeyR");__sim(.031);')
        assert ev('!__WP.attm.scope.visible&&__WP.m.g.visible&&__WP.reloadT>=0')
        ev('__input.rmb=false;__sim(3.3);__P.yaw=0;__P.pitch=.025;__sim(.3)')
        assert ev('__WP.ammo===30')
    if 'lens' not in sys.argv:
        for k in ['m4','ak','ak12','smg','saiga','svd','pistol','pkm','rpg']:
            for empty in ([True] if k=='rpg' else [True,False]):
                ev(f"__wpn.giveWeapon('{k}',undefined,undefined,{{optic:'iron',under:null}});__sim(.95,.02)")
                d=ev('v=>armoryCycle(v)',[k,empty,False])
                r.append(d)
                print('cycle',k,empty,d['duration'],d['n'],d['peak'],flush=True)
                assert d['timed'] and d['n']>25 and d['before']==d['after'] and d['ammo']==d['expected'],d
                assert abs(d['duration']-d['elapsed'])<.025,d
                assert d['n']==d['wristFrames'] and 0<d['peak']<.06,d
                assert d['leftMin']==d['leftMax']==d['rightMin']==d['rightMax']==1 and not d['ret'] and not d['boxCount'],d
                if k=='pistol':assert d['oldShell']>0,d
                if k=='pkm':assert d['cap']>12,d
                if k not in ('pkm','rpg'):assert d['incoming']>0,d
                ev('__sim(.3,.02)')
        for k,under in [('m4','gl'),('ak','gl'),('ak12','shotgun')]:
            ev(f"__wpn.giveWeapon('{k}',30,90,{{optic:'holo',under:'{under}'}});__sim(.95);__input.pressed.add('KeyX');__sim(.52)")
            assert ev('__WP.ubOn')
            d=ev('v=>armoryCycle(v)',[k,True,True]);r.append(d)
            print('secondary',k,under,d,flush=True)
            assert d['timed'] and d['n']>25 and d['before']==d['after'] and d['ammo']==d['expected'],d
            assert d['leftMin']==d['leftMax']==d['rightMin']==d['rightMax']==1 and not d['ret'],d
            assert d['n']==d['wristFrames'] and 0<d['peak']<.06,d
            if 'images' in sys.argv:
                ev('__sim(.32);__WP.ammo=0;__input.pressed.add("KeyR");__sim(.02,.01);')
                ratio=.42 if k=='m4' else .41 if k=='ak' else .55
                ev('__sim(__WP.reloadDur*'+str(ratio)+'-__WP.reloadT,.007)')
                assert ev('__WP.m.ub.rig.outer.visible&&__WP.m.ub.rig.item.visible')
                shot(k+'_secondary')
                ev('__sim(3.2,.02)')
        ev("__wpn.giveWeapon('m4',5,1,{optic:'reddot',under:null});__sim(.9);")
        ev("__WP.ammo=0;__WP.reserve=1;__input.pressed.add('KeyR');__sim(.02,.01);__sim(__WP.reloadDur*.56-__WP.reloadT,.01)")
        assert ev('__WP.m.rl.outer.visible&&__WP.m.rl.polar.group.visible&&!__WP.m.rl.polar.pair.visible')
        ev('__sim(2.95,.02)')
        assert ev('__WP.ammo===1&&__WP.reserve===0')
    (SHOTS/'audit.json').write_text(json.dumps(r,ensure_ascii=False,indent=2),'utf8')
