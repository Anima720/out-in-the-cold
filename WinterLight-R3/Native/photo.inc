  const tmpEye=new T.PerspectiveCamera(),ray=new T.Raycaster();
  let sequence=0;
  function focusOn(scene,cam){
    ray.setFromCamera({x:2*s.pick.x-1,y:1-2*s.pick.y},cam);
    const list=[];
    scene.traverseVisible(o=>{
      const m=Array.isArray(o.material)?o.material[0]:o.material;
      if(o.isMesh&&m&&!m.transparent&&m.depthWrite&&o.geometry?.attributes.position&&o.layers.test(cam.layers))list.push(o);
    });
    const hit=ray.intersectObjects(list,false)[0];
    return hit?clamp(-hit.point.clone().applyMatrix4(cam.matrixWorldInverse).z,.1,1500):null;
  }
  function frame(){
    if(closed)return;
    const max=frameCount(s.iris),index=Math.min(count,max-1);
    if(index===0)sequence++;
    const k=Math.ceil(index*.5),sign=index%2?1:-1,pairs=(max-1)*.5;
    const j=(k*5)%pairs,theta=j*1.199981615;
    const radius=index?Math.min(.034,.0005*s.mm/stops[s.iris])*Math.sqrt((j+.5)/pairs)*sign:0;
    const x=radius*Math.cos(theta),y=radius*Math.sin(theta);
    const jx=index?(halton(k,3)*2-1)*sign/innerWidth:0;
    const jy=index?(halton(k,5)*2-1)*sign/innerHeight:0;
    const base=s.hands&&PP.vm.get();
    const hand=base&&{cam:tmpEye.copy(base.cam,false),scene:base.scene};
    const undo=hand&&view(hand.cam,s,x,y,jx,jy,true);
    const restore=view(G.camera,s,x,y,jx,jy,false);
    try{
      if(s.pick){
        const distanceAt=(hand&&focusOn(hand.scene,hand.cam))||focusOn(G.scene,G.camera);
        if(distanceAt)s.distance=distanceAt;
        s.pick=null;sync();reticle.textContent=distance(s.distance);
      }
      window.winter3d.display(null,hand);
      count=Math.min(max,count+1);
      const snap=exporting&&count>=max;
      window.winter3d.picture({...s,save:snap,place,sample:count,sequence,max});
      if(snap){writing=true;exporting=false}
      redraw=false;progress();
    }finally{restore();if(undo)undo()}
  }
  const saved=e=>{if(!closed){writing=false;progress();find('.fp-meter span').textContent=e.detail==='ok'?'已生成 PNG':'保存失败，请重试'}};
  document.addEventListener('wl-photo',saved);
