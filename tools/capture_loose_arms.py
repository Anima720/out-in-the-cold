"""Real-game drop and swap review, using a single muted Chrome instance."""
import json
from playwright.sync_api import sync_playwright
from runtime import CHROME,DIST,SHOTS

INIT=r"""
window.__freeze=true;
let seed=22991;
Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
if(window.AudioNode){
  const connect=AudioNode.prototype.connect;
  AudioNode.prototype.connect=function(dest,...rest){
    if(dest instanceof AudioDestinationNode)return dest;
    return connect.call(this,dest,...rest);
  };
}
"""

SETUP=r"""
__begin(1);__sim(.54);if(__A.master)__A.master.gain.value=0;
const r=__G.renderer,draw=r.render.bind(r);
r.render=(s,c,...args)=>{
  if(s===__G.scene && !s.overrideMaterial && window.__lens)c=window.__lens;
  return draw(s,c,...args);
};
__G.camHideOff=true;
__WP.hidden=true;
window.__drop=(key,kind,down)=>{
  if(window.__testMan)__testMan.remove();
  __P.pos.set(.72,1.45,29.66);
  const h=window.__testMan=new __Human('ru',{gunKind:kind});
  h.pos.set(0,1.45,26.25);
  h.dropWeapon=key;h.dropAtt={optic:'holo',under:key==='ak12'?'gl':null};
  h.phase=.72;h.yaw=0;h.aimTarget=1;
  h.animate(.01667);h.animate(.01667);
  const dir=new __THREE.Vector3(.06,.08,1).normalize();
  if(down)h.goDown(dir);else h.die(dir,2,4);
};
window.__aimDrop=([range,side,angle,pistol])=>{
  const h=__testMan,a=pistol?h.loosePistol:h.loosePrimary;
  const focus=a.point.clone();
  if(range>1.75)focus.lerp(h.j[2],.5);
  const cam=window.__lens=__G.camera.clone();
  cam.position.copy(focus).add(new __THREE.Vector3(side,.9,angle).normalize().multiplyScalar(range));
  cam.fov=43;cam.lookAt(focus);cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
  window.__f0=window.__frames;
};
// Measure only the actual visible instance, using the selected LOD's
// submitted index range. Compare the lowest vertex with the rear deck.
window.__contact=a=>{
  if(!a || !a.rest)return null;
  const m=new __THREE.Matrix4(), p=new __THREE.Vector3(), id=a.bounds.id+'@';
  for(const o of __G.scene.children){
    if(!o.visible||!o.isInstancedMesh||!o.name.startsWith(id))continue;
    for(let j=0;j<o.count;j++){
      o.getMatrixAt(j,m);
      if(m.elements.some((v,i)=>Math.abs(v-a.matrix.elements[i])>.0001))continue;
      const g=o.geometry,{start,count}=g.drawRange;
      let min=Infinity;
      for(let k=start;k<start+count;k++){
        p.fromBufferAttribute(g.attributes.position,g.index.getX(k)).applyMatrix4(m);
        min=Math.min(p.y,min);
      }
      return {name:o.name,gap:min-1.45,tris:count/3};
    }
  }
  return null;
};
window.__stats=()=>{
 const h=__testMan;
 const info=a=>a&&({matrix:a.matrix.elements,point:a.point.toArray(),rest:a.rest,key:a.bounds.key,carrier:!!a.node});
 const k=__G.pickups.find(k=>k.h===h);
 return {primary:info(h.loosePrimary),pistol:info(h.loosePistol),contact:__contact(h.loosePrimary),pistolContact:__contact(h.loosePistol),
         key:h.dropWeapon,att:h.dropAtt,slot:__WP.prim,ammo:__WP.st[__WP.prim],ub:[__WP.ub?.ammo,__WP.ub?.reserve],
         loot:k&&[k.w,k.att,k.mag,k.ammo,k.ubMag,k.ub],prompt:__G.pickPrompt,other:__G.otherPrompt,
         feet:__P.pos.toArray(),silent:!__A.master||__A.master.gain.value===0,errors:__errors,fatal:window.__fatal};
};
window.__exchange=()=>{
  __input.down.add('KeyF');__sim(.44);__input.down.delete('KeyF');__sim(.46);
};
void 0;
"""
def main():
    out=SHOTS/'loose';out.mkdir(parents=True,exist_ok=True)
    info={};errors=[]
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=CHROME,args=['--mute-audio','--enable-gpu','--ignore-gpu-blocklist'])
        try:
            page=b.new_page(viewport={'width':1024,'height':576},device_scale_factor=1)
            page.set_default_timeout(30000)
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.on('console',lambda m:errors.append(m.text[:400]) if m.type=='error' else None)
            page.add_init_script(INIT);page.goto(DIST+'?q=medium&adaptive=0&god=1')
            page.wait_for_function('window.__ready||window.__fatal')
            page.add_style_tag(content='body > :not(#view) {display:none!important}')
            ev=page.evaluate;ev(SETUP)
            info['gpu']=ev("""()=>{const gl=__G.renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
                return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'?'}""")
            print(info['gpu'],flush=True)
            def shot(name,d=1.42,side=.63,angle=.43,pistol=False):
                ev('__aimDrop('+json.dumps([d,side,angle,pistol])+')')
                page.wait_for_function('window.__frames>=__f0+3||window.__fatal||window.__errors.length',polling=36)
                snap=info[name]=ev('__stats()')
                assert not errors and not snap.get('fatal') and not snap['errors'] and snap['silent'],(errors,snap)
                page.screenshot(path=str(out/(name+'.png')),timeout=9000)
                (out/'readings.json').write_text(json.dumps(info,indent=2),encoding='utf8')
                print(name,snap['slot'],snap['key'],snap['primary']['point'],snap['prompt'],flush=True)
                for part in ('contact','pistolContact'):
                    if snap.get(part):
                        assert -.001 < snap[part]['gap'] < .011,snap[part]
                return snap

            ev("__drop('ak12','rifle',true);__sim(.23)")
            shot('release',2.32)
            ev('__sim(.64)')
            start=shot('downed',2.4)
            shot('primary',1.14,.47,.03)
            ev('__testMan.pos.z+=.72;__sim(.23);__testMan.die(null,2,0);__sim(1.55)')
            end=shot('pair',2.7)
            assert start['primary']['matrix']==end['primary']['matrix']
            shot('sidearm',.79,.42,-.12,True)
            ev("""__P.pos.copy(__testMan.loosePrimary.point);__P.pos.z+=.93;__P.pos.y=1.45;__sim(.22)""")
            before=shot('prompt',1.3,.25,0)
            assert 'AK-12' in (before.get('prompt') or ''),before
            ev('__exchange()')
            after=shot('exchange',1.3,.25,0)
            assert after['slot']=='ak12' and after['key']=='m4' and after['loot'][0]=='m4',after
            ev('__exchange()')
            back=shot('return',1.3,.25,0)
            assert back['slot']=='m4' and back['key']=='ak12' and back['ammo']==before['ammo'],back
            for key,kind in [('pkm','pkm'),('svd','dmr'),('rpg','rpg'),('smg','smg')]:
                ev(f"__drop('{key}','{kind}',true);__sim(.78)")
                state=shot(key,1.47,.59,.08)
                assert state['primary']['rest'] and state['primary']['carrier'],state
            ev("__drop('ak','rifle',false);__sim(1.42)")
            direct=shot('direct',2.7)
            assert direct['primary']['rest'] and direct['contact'],direct
            assert end['contact'] and end['pistolContact'] and after['contact'],(end,after)
            print('PASS',len(info)-1,'views',flush=True)
        finally:
            b.close()
if __name__=='__main__':main()
