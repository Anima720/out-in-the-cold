// Equipped weapons and dropped items use the same instances. All share one
// material and a butt-to-muzzle +Y axis. Local -Z is up. The existing gameplay
// joints continue to provide the grip transforms, hit tests and muzzle origins.
import { G, THREE } from './core.js';
import { canvasTex } from './geom.js';
import { Prop } from './field-prop.js';
import { indoor } from './indoor.js';
import { armBounds } from './arm-bounds.js';
import { fieldGeometry,eachLoadout } from './field-geometry.js';

const edge=0x747a79,iron=0x30363b,black=0x171c20,poly=0x333936;
let shared;
const ink={value:null},stamps={value:null};
export function armPrints(a,b){ink.value=a;stamps.value=b;}
export function armMaterial() {
  if (shared) return shared;
  // CPU-only simulations have no DOM or renderer.
  const map = typeof document==='undefined' ? null : canvasTex(256, 256, (g, w, h, rand) => {
    const im = g.createImageData(w, h), p = im.data;
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
      // U runs down the stock. Pores and fibres follow its length,
      // including the wrap around the tile, instead of striping across it.
      const u=2*Math.PI*x/w,v=2*Math.PI*y/h;
      const grain=18*v+1.8*Math.sin(2*v+.5*Math.sin(u))+.59*Math.sin(u*2+Math.sin(v*4));
      const ring=Math.sin(grain)+.45*Math.sin(2*grain)+.36*Math.sin(7*grain+.4*Math.sin(4*u));
      p[i] = 211 + 42 * rand();
      p[i + 1] = 198 + 14 * ring + 13 * rand() - (rand()>.99?34:0);
      p[i + 2] = rand() > .99 ? 144 : 0; p[i + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    for (let i = 0; i < 84; i++) {
      const x = w * rand(), y = h * rand();
      g.beginPath(); g.moveTo(x,y); g.lineTo(x + (rand() - .5) * 7, y + 1 + rand() * 18);
      g.lineWidth = .61; g.strokeStyle = '#fff'; g.stroke();
    }
  }, { srgb: false });
  const m = new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: .59, metalness: .39, envMapIntensity: 1.21 });
  m.onBeforeCompile = sh => {
    sh.uniforms.uInk=ink;sh.uniforms.uStamps=stamps;
    sh.vertexShader = 'attribute float part; varying float vPart;\n' + sh.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nvPart=part;');
    sh.fragmentShader = 'varying float vPart; uniform sampler2D uInk; uniform sampler2D uStamps;\n' + sh.fragmentShader;
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `
      vec3 finish = texture2D(map, vMapUv).rgb;
      diffuseColor.rgb *= vPart>1.5 && vPart<2.5 ? finish.g : finish.r;
      if(vPart>5.5 && vPart<7.5) {
        float alpha = vPart<6.5 ? texture2D(uInk,vMapUv).a : texture2D(uStamps,vMapUv).a;
        if(alpha<.47)discard;
      }
    `).replace('#include <color_fragment>',`
      #include <color_fragment>
      diffuseColor.rgb*=diffuseColor.rgb;
    `).replace('#include <metalnessmap_fragment>', `
      #include <metalnessmap_fragment>
      if (vPart<.5) {
        diffuseColor.rgb += .006 + .084 * finish.b;
        roughnessFactor = .55 - .16 * finish.b;
      } else if (vPart<2.5) {
        metalnessFactor = .035; roughnessFactor = vPart>1.5 ? .5 : .8;
      } else if(vPart<3.5){
        metalnessFactor=.69;roughnessFactor=.36-.14*finish.b;
      } else if(vPart<4.5){
        metalnessFactor=.57;roughnessFactor=.135;
        float edge=1.-abs(dot(normalize(vNormal),normalize(vViewPosition)));
        diffuseColor.rgb+=mix(vec3(.018,.045,.069),vec3(.32,.093,.027),edge*edge);
      } else if (vPart<5.5) {
        totalEmissiveRadiance+=vec3(.99,.22,.03);
      } else {
        metalnessFactor=.06;roughnessFactor=.76;
      }
    `);
  };
  m.customProgramCacheKey = () => 'carried-arms';
  return (shared = indoor(m));
}

function knife() {
  const b = new Prop();
  b.rod(-.032,0,.017,.12,poly);
  for (let i=0;i<5;i++) b.rod(-.079+.021*i,0,.018,.005,black);
  b.box(0,.028,0,.029,.012,.059,iron);
  b.panel([[31,-14],[154,-14],[221,2],[169,14],[89,14],[63,10],[31,10]],.006,0xadb3af);
  b.box(0,.104,-.006,.007,.131,.006,edge);
  return b.done();
}

// All three LODs share the same attributes and packed index. Upload the
// smallest draw range, keeping one tiny instance shell for subsequent starts.
const samples=new WeakMap();
export function visitLoadouts(visit){
  eachLoadout(geo=>{
    if(!samples.has(geo))samples.set(geo,new THREE.InstancedMesh(geo,armMaterial(),1));
    visit(samples.get(geo));
  });
}
let blade;
export function carriedArms(faction){
  return faction==='jg'?{}:{knife:blade ||= knife()};
}
const issued={rifle:'ak',smg:'smg',shotgun:'saiga',pkm:'pkm',rpg:'rpg',dmr:'svd'};
const teamOptic={optic:'reddot'};
export function weaponFit(h,sidearm=false){
  if(sidearm)return armBounds('pistol');
  const carbine=h.faction==='us'&&(!h.gunKind||h.gunKind==='rifle');
  const key=h.dropWeapon||(carbine?'m4':h.faction==='jg'?'pkm':issued[h.gunKind]||'ak');
  return armBounds(key,h.dropAtt||(key==='m4'?teamOptic:null));
}

function batch(f,fit,level,name){
  const {views,counts,starts}=fieldGeometry(fit);
  const im=new THREE.InstancedMesh(views[level],armMaterial(),f.cap);
  im.name=name;
  im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  im.count=0;im.visible=im.frustumCulled=false;
  im.receiveShadow=im.castShadow=true;
  // Preserve the full silhouette on the soldier. A less dense index set is
  // sufficient to represent its shadow, even with several light cascades.
  const shadow=level===0?1:2;
  im.onBeforeShadow=()=>views[level].setDrawRange(starts[shadow],counts[shadow]);
  im.onAfterShadow=()=>views[level].setDrawRange(starts[level],counts[level]);
  G.scene.add(im);f.weapons.push(im);f.list.push(im);
  f.meshes[name]=im;
  return im;
}
const center=new THREE.Vector3();
function detail(h,sidearm,fit,m){
  const cam=G.camera;
  if(!cam?.projectionMatrix)return 1;
  const e=m.elements,t=(fit.high+fit.low)*.5;
  center.set(e[12]+t*e[4],e[13]+t*e[5],e[14]+t*e[6]);
  const rangeSq=center.distanceToSquared(cam.position);
  const zoom=1.37638192/cam.projectionMatrix.elements[5];
  const metric=rangeSq*zoom*zoom;
  const prev=sidearm?h.sideDetail:h.primaryDetail;
  const scale=(G.quality==='low'?.85:G.quality==='high'?1.32:1)*(sidearm?.79:1);
  const near=(prev===0?5.6:4.8)*scale,mid=(prev===2?14:16.5)*scale;
  const d=metric<near*near?0:metric<mid*mid?1:2;
  if(sidearm)h.sideDetail=d;else h.primaryDetail=d;
  return d;
}
export function carry(f,h,sidearm,m){
  const fit=weaponFit(h,sidearm);
  const k=fit.key==='mp5'?0:detail(h,sidearm,fit,m),id=fit.id+'@'+k;
  const im=f.meshes[id]||batch(f,fit,k,id);
  im.setMatrixAt(im.count++,m);
}
