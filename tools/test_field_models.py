"""Inspect the view-independent equipment actually submitted for live actors.
Use --images to retain a same-camera lineup. No first-person meshes are cloned.
"""
import json,sys
from qa_browser import game,frame
from runtime import SHOTS
OPTIONS=[
    ('m4','rifle','reddot',None), ('m4','rifle','x2','shotgun'),
    ('ak','rifle','iron',None), ('ak','rifle','x2','gl'),
    ('ak12','rifle','holo','gl'), ('ak12','rifle','reddot','shotgun'),
    ('smg','smg','holo',None), ('saiga','shotgun','reddot',None),
    ('svd','dmr','pso',None), ('pkm','pkm',None,None),
    ('rpg','rpg',None,None), ('pistol','rifle',None,None)]
SETUP=r"""
__begin(1);__sim(.38);__G.camHideOff=true;
window.T3=__THREE;
const r=__G.renderer,draw=r.render.bind(r);
r.render=(s,c,...args)=>{
  if(s===__G.scene&&!s.overrideMaterial&&window.fieldLens)c=fieldLens;
  if(s===__WP.scene&&window.fieldLens)return;
  return draw(s,c,...args)
};
__P.pos.set(.43,1.45,28.7);
window.holdItem=([key,kind,optic,under])=>{
  if(window.man)man.remove();
  const M=key==='m4';
  const h=window.man=new __Human(M?'us':'ru',{head:M?'head_truck':undefined,gunKind:kind});
  h.pos.set(-.19,1.45,26.25);
  h.dropWeapon=key;h.dropAtt={optic,under};h.phase=.48;
  if(key==='pistol')h.sidearm=2;
  h.yaw=0;h.aim.set(0,.006,-1).normalize();h.aimT=h.aimTarget=1;
  __sim(.48,1/60);
  __WP.hidden=true;
  const f=h.carryFit;
  const b=h.j[15],m=h.j[16],u=h.weaponUp;
  const y=m.clone().sub(b).normalize(),right=y.clone().cross(u);
  const palm=(i,p)=>p.clone().applyMatrix4(h.av.bones[i].matrixWorld);
  const end=(offset,dy,dx)=>b.clone().addScaledVector(y,offset).addScaledVector(u,dy).addScaledVector(right,dx);
  const rc=palm(13,h.av.model.off.palmR),lc=palm(9,h.av.model.off.palmL);
  const far=m.distanceTo(b);
  let held=null;
  const mt=new T3.Matrix4(),v=new T3.Vector3();
  for(const obj of __G.scene.children){
    if(!obj.visible||!obj.isInstancedMesh||!obj.name.startsWith(key+'_'))continue;
    for(let i=0;i<obj.count;i++){
      obj.getMatrixAt(i,mt);
      if(v.setFromMatrixPosition(mt).distanceTo(b)>.001)continue;
      const g=obj.geometry;
      held={id:obj.name,n:g.drawRange.count/3,range:far,
        muzzle:v.set(0,far,0).applyMatrix4(mt).distanceTo(m),
        R:h.sidearm?0:rc.distanceTo(end(f.grip,-f.gripDrop,.012)),
        L:h.sidearm?0:lc.distanceTo(end(f.lead,-f.leadDrop,-.008))};
    }
  }
  const camera=window.fieldLens=__G.camera.clone();
  const focus=b.clone().lerp(m,.443).addScaledVector(u,-.024);
  camera.position.copy(focus).addScaledVector(right,-1.23).addScaledVector(y,.329).addScaledVector(u,.16);
  camera.fov=key==='pistol'?20:key==='rpg'||key==='svd'?35:29;
  camera.lookAt(focus);camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
  return held;
};void 0
"""
def main():
    out=SHOTS/'field-models'
    out.mkdir(exist_ok=True)
    shots='--images' in sys.argv
    data=[]
    with game(1088,612,'q=medium&god=1') as (p,ev):
        p.add_style_tag(content='#ui,#hud,.aim,.vignette{visibility:hidden !important}')
        ev(SETUP)
        frame(p)
        for i,opt in enumerate(OPTIONS):
            obs=ev('arg=>holdItem(arg)',opt)
            assert obs,(opt,'no matching submitted instance')
            data.append(obs)
            print(obs['id'],obs['n'],round(obs['L']*1000,2),round(obs['R']*1000,2),flush=True)
            if shots:
                frame(p)
                p.screenshot(path=str(out/f'field-{i:02d}-{opt[0]}.png'))
            assert obs['id'].endswith('@0') and obs['n']>=2800 and obs['muzzle']<.0001
            if opt[2] in ('holo','x2','reddot'):assert '_'+opt[2]+'_' in obs['id']
            if opt[3]:assert ('gp' if opt[0].startswith('ak') and opt[3]=='gl' else opt[3]) in obs['id']
        (out/'palm.json').write_text(json.dumps(data,indent=2))
        assert max(q['R'] for q in data)<.022,data
        assert max(q['L'] for q in data)<.036,data
        assert ev('__G.renderer.getContext().getError()')==0
        print('PASS both factions, nine models, sight mounts, underbarrels, palms and muzzle alignment')
if __name__=='__main__':main()
