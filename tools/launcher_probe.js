// Evaluated in the live, frozen game by test_weapons.py. Follow the camera,
// actual visible cuff, full shell, seated tip and ammunition through a cycle.
(()=>{
  const T=__THREE,w=__WP,step=1/120;
  const tick=()=>__sim(step,step);
  const key=name=>{__input.pressed.add(name);tick();};
  const must=(v,why)=>{if(!v)throw Error(why+' at '+(w.reloadT/w.reloadDur).toFixed(4));};
  __input.rmb=__input.lmb=false;
  __wpn.giveWeapon('rpg',1,3);__sim(1.1);
  const m=w.m,k=m.rk;
  const cuff=m.g.getObjectByName('sleeve.rpgL'),glove=m.g.getObjectByName('glove.rpgL');
  const cam=(node,p=new T.Vector3())=>p.clone().applyMatrix4(node.matrixWorld).applyMatrix4(w.cam.matrixWorldInverse);
  const front=k.mz.clone();front.z-=.38;
  const rear=k.mz.clone();rear.z+=.4;
  const palm=k.mz.clone();palm.z-=.12;
  const max={wrist:0,tip:0,reach:0,palm:0,angle:0};
  const shoulder=new T.Vector3(-.175,-.185,-.01);
  const snap=()=>w.scene.updateMatrixWorld(true);
  snap();let last=cam(cuff),tip=null,frames=0,start=0,seated=0;
  const q=new T.Quaternion(),q0=cuff.getWorldQuaternion(new T.Quaternion());
  w.ammo=0;key('KeyR');
  for(;w.reloadT>=0 && frames<360;frames++,tick()) {
    const u=w.reloadT/w.reloadDur;
    snap();const point=cam(cuff);
    max.wrist=Math.max(max.wrist,point.distanceTo(last));last=point;
    cuff.getWorldQuaternion(q);max.angle=Math.max(max.angle,q0.angleTo(q));q0.copy(q);
    max.reach=Math.max(max.reach,point.distanceTo(shoulder));
    must(w.ammo===0&&w.reserve===3,'Early ammo transfer');
    must(glove.visible&&cuff.visible&&m.g.visible&&!k.hand.getObjectByName('glove.rocket').visible,'Glove visibility');
    must(!(k.outer.visible&&m.mag.visible),'Duplicated shell');
    if(k.outer.visible||m.mag.visible) {
      const node=k.outer.visible?k.outer:m.mag, pos=cam(node,front);
      if(!tip){
        start=u;
        const out=p=>p.y<.5*p.z;
        must(out(pos)&&out(cam(node,rear)),'Shell appeared inside the frame');
      } else max.tip=Math.max(max.tip,pos.distanceTo(tip));
      tip=pos;
      if(m.mag.visible&&!seated)seated=u;
      if(u>.177&&u<.76){
        const tag=glove.geometry.userData.gripTag;
        must(tag==='rocket','Wrong active hand shape '+tag);
        max.palm=Math.max(max.palm,point.distanceTo(cam(node,palm)));
      }
      if(k.outer.visible){
        const base=rear.clone().applyMatrix4(k.outer.matrix).sub(k.mz);
        const r=Math.hypot(base.x,base.y);
        if(u<.455&&r<.045)must(base.z<-.001,'Cap passed lip before alignment '+base.z);
        if(base.z>=0&&r<.045){
          must(Math.hypot(base.x,base.y)<1e-5&&k.outer.quaternion.angleTo(new T.Quaternion())<1e-5,
            'Off-axis insertion');
        }
      }
    } else must(!tip,'Dropped shell');
  }
  must(frames>325&&frames<340&&start>0&&seated>.68&&seated<.79,'Reload timing');
  must(w.ammo===1&&w.reserve===2&&m.mag.visible&&!k.outer.visible,'Incomplete seat');
  must(glove.geometry.userData.gripTag==='rpgL','Support grip did not return');
  for(const phase of [.12,.26,.51,.68,.78,.89]){
    w.ammo=0;key('KeyR');
    __sim(phase*w.reloadDur,step);snap();const before=cam(cuff);
    key('Digit2');snap();
    must(before.distanceTo(cam(cuff))<.043,'Wrist teleported on weapon change');
    __sim(.73);
    must(w.cur==='pistol'&&w.st.rpg.ammo===0&&w.st.rpg.reserve===2,'Interrupted round counted');
    key('Digit3');__sim(.69);
    must(w.cur==='rpg'&&w.ammo===0&&w.reserve===2&&w.reloadT>=0&&!m.mag.visible,'Switch back');
  }
  __sim(3);
  must(w.ammo===1&&w.reserve===1&&!k.outer.visible&&m.mag.visible,'Ammo lost after interruptions');
  return {frames,start,seated,...max};
})()
