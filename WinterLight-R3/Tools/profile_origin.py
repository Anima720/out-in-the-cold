from playwright.sync_api import sync_playwright
from pathlib import Path
import json
root=Path(__file__).resolve().parents[1]
dump=r"""()=>{let scenes=[__G.scene,__WP.scene];return scenes.map((scene,i)=>{
const gs=new Set(),ms=new Set(),ts=new Set();const m={n:0,v:0,tris:0,sk:0,b:0,groups:0,inst:0,instn:0,types:{},dynamic:0,attrs:{},sh:[],lights:{},textures:[],large:[]};
scene.traverseVisible(o=>{
 if(o.isLight){m.lights[o.type]=(m.lights[o.type]||0)+1;return}
 if(!o.geometry)return;
 const g=o.geometry,v=g.attributes.position?.count||0,n=g.index?.count||v;
 m.n++;m.types[o.type]=(m.types[o.type]||0)+1;m.tris+=Math.min(g.drawRange.count,n)/3*(o.isInstancedMesh?o.count:1);
 if(!gs.has(g)){m.v+=v;gs.add(g);if(g.attributes.position?.version>0)m.dynamic+=v;
 for(let key in g.attributes)m.attrs[key]=(m.attrs[key]||0)+1;if(v>15000)m.large.push([v,g.attributes.position?.version,o.name,g.drawRange.count]);}
 if(o.skeleton){m.sk++;m.b+=o.skeleton.bones.length}
 if(o.isInstancedMesh){m.inst++;m.instn+=o.count}
 if(Array.isArray(o.material))m.groups+=g.groups.length;
 for(let mat of [].concat(o.material)){
 if(ms.has(mat))continue;ms.add(mat);
 if(mat.isShaderMaterial)m.sh.push([o.name,v,Object.keys(mat.uniforms).slice(0,4).join('/')]);
 for(let x of ['map','normalMap','roughnessMap','metalnessMap','alphaMap','emissiveMap']){let t=mat[x];if(t&&!ts.has(t)){ts.add(t);m.textures.push([t.name,t.image?.width,t.image?.height,t.image?.constructor.name,t.flipY])}}
 }
}); m.g=gs.size;m.m=ms.size;m.t=ts.size;return m})}"""
result={}
with sync_playwright() as pw:
 b=pw.chromium.launch(channel="chrome",headless=True,args=['--mute-audio','--autoplay-policy=no-user-gesture-required','--disable-background-networking','--use-angle=d3d11'])
 pg=b.new_page(viewport={'width':1152,'height':648},device_scale_factor=1)
 pg.set_default_timeout(140000)
 pg.on('pageerror',lambda e:print('ERROR',e,flush=True))
 pg.goto((root/'Origin/index.html').as_uri()+'?q=medium&profile=1&god=1')
 pg.wait_for_function('window.__ready || window.__fatal')
 assert pg.evaluate('window.__ready'),pg.evaluate('window.__fatal')
 for k in [10,20,0,30,40,4,8,90]:
  pg.evaluate('(k)=>{window.__begin(k);window.from0=__G.frame}',k)
  pg.wait_for_function('window.__G.frame>from0+7 || window.__errors.length')
  assert not pg.evaluate('__errors'),pg.evaluate('__errors')
  if k==10:pg.evaluate('__sim(5)')
  dat=pg.evaluate(dump);result[k]=dat
  print('COUNTS',k, [{x:y for x,y in d.items() if x not in ['attrs','sh','textures','large']} for d in dat],flush=True)
  if k in [10,20,0,4,8,90]:pg.screenshot(path=str(root/f'QA/old-{k}.jpg'),quality=95)
  (root/'QA/geometry.json').write_text(json.dumps(result,indent=1),'utf8')
 b.close()
