// Boreal spruce, pine and fir. A tapered trunk supports whorls of boughs, each bough a pair of
// bent alpha-tested cards (one lying along the branch, one standing across it) carrying a drawn spray of needles.
// Snow settles on the upper side of the cards (shader, world normal + noise), the crowns sway a little in the wind,
// and the cards keep their coverage in the distance (alpha scaled with the mip level, so far trees do not thin out).
// One instanced trunk mesh and one instanced crown mesh per variant and placement.
import { THREE, G, mulberry32 } from './core.js';
import { boreal } from './boreal.js';
import { TX } from './mats.js';
import { indoor } from './indoor.js';
import { FoliageGroup, placements, PlantBatch } from './foliage.js';

export const TREE = { geo: [], mat: null, bark: null, U: { uTime: { value: 0 }, uSnowT: { value: 0.94 } } };
if (typeof window !== 'undefined') window.__TREE = TREE; // test hook

// ---------- needle spray texture (top view of a spruce branch tip: main twig, side twigs, dense short needles) ----------
function sprayTexture() {
  const W = 512, H = 256, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'), r = mulberry32(5);
  x.lineCap = 'round';
  const needle = (px, py, ang, len, tone) => {
    const l = 17 + tone * 20 + r() * 6, sat = 30 + r() * 16, h = 132 + r() * 30;
    x.strokeStyle = `hsl(${h},${sat}%,${l}%)`; x.lineWidth = 1.15 + r() * 0.5;
    x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(ang) * len, py + Math.sin(ang) * len); x.stroke();
  };
  // a twig: its path, then needles along it (both sides, swept forward, a few lying on top), paler new growth at the end
  const twig = (x0, y0, ang, len, w, nl) => {
    const pts = []; let px = x0, py = y0, a = ang; const n = Math.max(2, Math.round(len / 4));
    for (let i = 0; i <= n; i++) { pts.push([px, py, a]); a += (r() - 0.5) * 0.05; px += Math.cos(a) * len / n; py += Math.sin(a) * len / n; }
    x.strokeStyle = 'rgb(70,52,36)'; x.lineWidth = w; x.beginPath(); x.moveTo(pts[0][0], pts[0][1]); for (const q of pts) x.lineTo(q[0], q[1]); x.stroke();
    for (let i = 0; i < pts.length - 1; i++) {
      const [qx, qy, qa] = pts[i], [ux, uy] = pts[i + 1], tip = i / pts.length > 0.78 ? 1 : 0;
      for (let k = 0; k < 2; k++) {
        const f = k / 2, px2 = qx + (ux - qx) * f, py2 = qy + (uy - qy) * f;
        for (const sd of [-1, 1]) needle(px2, py2, qa + sd * (0.8 + r() * 0.45), nl * (0.8 + r() * 0.4), tip * 0.9 + r() * 0.3);
        if (r() < 0.35) needle(px2, py2, qa + (r() - 0.5) * 0.9, nl * 0.7, tip * 0.9 + r() * 0.3);
      }
    }
    return pts;
  };
  // main axis; alternate side twigs every ~24 px, long at the base and short at the tip (the spray narrows to a point);
  // the longer side twigs carry short twigs of their own. Open gaps between them, as on a real bough.
  const main = twig(8, H / 2, 0, W - 30, 3.2, 8.5);
  for (let i = 3, sd = 1; i < main.length - 2; i += 5, sd = -sd) {
    const [qx, qy, qa] = main[i], u = qx / W, L = 102 * Math.pow(1 - u, 0.85) + 10;
    const sp = twig(qx, qy, qa + sd * (0.82 + r() * 0.2), L * (0.85 + r() * 0.3), 1.8, 7);
    if (L > 48) for (let k = 3, s2 = 1; k < sp.length - 2; k += 4, s2 = -s2) {
      const [tx, ty, ta] = sp[k]; twig(tx, ty, ta + s2 * (0.8 + r() * 0.2), (L - k * 4) * 0.32 + 6, 1.1, 5.5);
    }
  }
  // to a texture: transparent texels take the mean needle colour so filtering and mips do not fringe dark
  const d = x.getImageData(0, 0, W, H).data, out = new Uint8Array(W * H * 4);
  let sr = 0, sg = 0, sb = 0, n = 0;
  for (let i = 0; i < W * H; i++) if (d[i * 4 + 3] > 128) { sr += d[i * 4]; sg += d[i * 4 + 1]; sb += d[i * 4 + 2]; n++; }
  sr /= n; sg /= n; sb /= n;
  for (let y = 0; y < H; y++) for (let xx = 0; xx < W; xx++) {
    const i = (y * W + xx) * 4, o = ((H - 1 - y) * W + xx) * 4, a = d[i + 3];
    out[o] = a ? d[i] : sr; out[o + 1] = a ? d[i + 1] : sg; out[o + 2] = a ? d[i + 2] : sb; out[o + 3] = a;
  }
  const t = new THREE.DataTexture(out, W, H, THREE.RGBAFormat);
  t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.wrapS = THREE.ClampToEdgeWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

// The same incident colours drive both the live crown and the baked cutout.
// In the atlas bake, an uninstanced tree sees neutral carrier lighting.
Object.assign(TREE.U,{
  treeSun:{value:new THREE.Vector3(.568,.326,-.756)},
  treeKey:{value:new THREE.Color(1.13,.966,.817)},
  treeSky:{value:new THREE.Color(.375,.471,.58)}
});
export function lightCanopy(w){
  const u=TREE.U;
  u.treeSun.value.copy(w.sunDir);
  u.treeKey.value.copy(w.sun.color).multiplyScalar(w.sun.intensity*.399);
  u.treeSky.value.copy(w.hemi.color).multiplyScalar(.682*w.hemi.intensity+.077);
}
const canopyCommon=`
  uniform vec3 treeSun,treeSky,treeKey;
  varying vec3 vForest;
  float treeSeed(vec2 xz){
    vec3 p=fract(xz.xyx*vec3(.137,.213,.174));
    return fract(dot(p,p.yzx+17.31));
  }
`;
function crownMat() {
  const m = new THREE.MeshBasicMaterial({ map:sprayTexture(), vertexColors:true, alphaTest:.42, side:THREE.DoubleSide });
  m.map.anisotropy=2;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms,TREE.U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>',`#include <common>
      ${canopyCommon}
      uniform float uTime;
      varying vec3 vFrost;`)
    .replace('#include <begin_vertex>',`#include <begin_vertex>
      vec3 np=normal;
      float seed=.5;
      float edge=0.;
      #ifdef USE_INSTANCING
        np=normalize(mat3(instanceMatrix)*normal);
        vec3 ip=instanceMatrix[3].xyz;
        seed=treeSeed(ip.xz);
        // A coherent, low frequency gust with extra flutter at the tips.
        float ph=ip.x*.137+ip.z*.088;
        float hh=max(0.,position.y-.78);
        float sw=(sin(uTime*1.122+ph)*.57+sin(uTime*2.48+ph*1.7)*.204)*.00232*hh*hh;
        transformed.xz+=vec2(1.,.6)*sw;
        transformed.y+=sin(uTime*3.4+position.y*3.719+ph)*uv.x*uv.x*.021;
        vec3 ray=normalize((modelMatrix*vec4(ip,1.)).xyz-cameraPosition);
        edge=pow(max(0.,dot(ray,treeSun)),5.);
      #endif
      float wrap=max(0.,.32+.68*dot(np,treeSun));
      float exposure=mix(.838,1.177,seed);
      float age=clamp(position.y*.123,0.,1.);
      vec3 soft=treeSky*(.739+max(0.,np.y)*.26);
      vForest=(soft+treeKey*(wrap*.87+edge*.34))*(.73+.29*age)*exposure;
      vFrost=vec3(np.y,seed,age);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>',`#include <common>
      uniform float uSnowT;
      varying vec3 vForest,vFrost;`)
    .replace('#include <color_fragment>','')
    .replace('#include <alphatest_fragment>',`
      vec2 ap=fwidth(vMapUv)*vec2(512.,256.);
      float mip=clamp(log2(max(max(ap.x,ap.y),1.)),0.,6.);
      float body=diffuseColor.a;
      diffuseColor.a*=1.+mip*.247;
      #include <alphatest_fragment>
      // Exposure to snowfall differs from exposure to the sun. Snow
      // bridges the inner needles but leaves fine dark ends and gaps.
      float ends=abs(vMapUv.y-.5)*2.;
      float retention=vFrost.x*.364+vColor.g*.604+vFrost.y*.173+vFrost.z*.061;
      float load=retention+body*.209-ends*.18+.55*(diffuseColor.g-.091);
      float frost=smoothstep(.627,1.195,load)*smoothstep(.15,.58,vMapUv.x+.278);
      vec3 green=diffuseColor.rgb*mix(vec3(1.124,.59,.55),vec3(1.13,.739,.806),vColor.b);
      vec3 white=mix(vec3(.387,.445,.546),vec3(.703,.786,.878),vColor.r);
      diffuseColor.rgb=mix(green,white,uSnowT*frost)*vForest*vColor.r;`);
  };
  m.customProgramCacheKey=()=> 'spruceLoad3';
  return m;
}

// Draw a real 3D spruce from the side into a reusable cutout once. In the fog
// three intersecting silhouettes have the same height, leader and snow pattern
// as the close model but use six triangles, including the trunk.
function distantTree(model,H,R) {
  const r=G.renderer;
  if (!r?.render) return model;
  const sx=R*1.52+.64, h=H+.66;
  const cam = new THREE.OrthographicCamera(-sx,sx,h,0,.1,25);
  cam.position.set(0,-.05,12);
  const rt=new THREE.WebGLRenderTarget(256,512,{generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter});
  const scene=new THREE.Scene(), bark=new THREE.MeshBasicMaterial({map:TREE.bark.map,color:0x7c7879});
  scene.add(new THREE.Mesh(model.crown,TREE.mat),new THREE.Mesh(model.trunk,bark));
  const old=r.getRenderTarget(), clr=r.getClearColor(new THREE.Color()), alpha=r.getClearAlpha();
  r.setRenderTarget(rt); r.setClearColor(0x000000,0);
  r.clear(); r.render(scene,cam);
  r.setRenderTarget(old); r.setClearColor(clr,alpha); bark.dispose();
  const P=[],UV=[],I=[];
  for(let k=0;k<3;k++){
    const x=Math.cos(k*Math.PI/3)*sx,z=Math.sin(k*Math.PI/3)*sx,a=k*4;
    P.push(-x,-.05,-z,x,-.05,z,-x,h-.05,-z,x,h-.05,z);
    UV.push(0,0,1,0,0,1,1,1);
    I.push(a,a+1,a+2,a+2,a+1,a+3);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(UV,2));
  g.setIndex(I);g.computeBoundingSphere();
  const mat=new THREE.MeshBasicMaterial({map:rt.texture,alphaTest:.28,side:THREE.DoubleSide});
  // Unpremultiply before the cutout test, avoiding black fringes at the mip levels.
  mat.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,TREE.U);
    sh.vertexShader=`${canopyCommon}
    `+sh.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float seed=.5;
      #ifdef USE_INSTANCING
        seed=treeSeed(instanceMatrix[3].xz);
      #endif
      // Remove the neutral atlas response, preserving baked self-occlusion.
      vForest=(treeSky+treeKey*.472)/vec3(.915,.946,.977)*mix(.838,1.177,seed);`);
    sh.fragmentShader='varying vec3 vForest;\n'+sh.fragmentShader.replace('#include <alphatest_fragment>',`
      #include <alphatest_fragment>
      diffuseColor.rgb*=vForest/max(.25,diffuseColor.a);`);
  };
  mat.customProgramCacheKey=()=> 'spruceMist3';
  return {crown:g,mat,rt};
}

export const conifers = [[11,8.5,2.07,0],[23,11,2.23,1],[37,6.4,1.85,2]];
export function initTrees() {
  if (TREE.mat) return TREE;
  const species = conifers;
  TREE.geo = species.map(v=>boreal(...v));
  TREE.mat = crownMat();
  const b = TX.bark || TX.wood;
  TREE.bark = new THREE.MeshStandardMaterial({ map: b.map, normalMap: b.normalMap, roughnessMap: b.orm, color: 0x9a8f86, roughness: 1, metalness: 0, envMapIntensity: 0.5 });
  indoor(TREE.bark);
  TREE.distant = species.map((v,i)=>distantTree(TREE.geo[i],v[1],v[2]));
  return TREE;
}

// Keep the original placement matrices and LOD hysteresis in the planting
// frame. Only distance changes the model. Visibility never changes its detail.
function stand(lists) {
  let x0=1e8,z0=1e8;
  const trees=lists.map((list,i)=>{
    const full=TREE.geo[i],far=TREE.distant[i];
    return placements(list,[full.trunk,full.crown,far.crown],.42);
  });
  function refresh(x,z){
    if(Math.abs(x-x0)+Math.abs(z-z0)<8)return;
    x0=x;z0=z;
    for(const items of trees)for(const item of items){
      const a=item.matrix.elements,limit=item.near?61:51;
      item.near=(x-a[12])**2+(z-a[14])**2<limit*limit;
    }
  }
  refresh(0,0);
  return {trees,refresh};
}
function crowns(parent,shadow,capacities) {
  const batches=capacities.map((n,i)=>{
    if(!n)return;
    const full=TREE.geo[i],far=TREE.distant[i];
    const near=new PlantBatch(parent,[[full.trunk,TREE.bark,shadow],[full.crown,TREE.mat]],n,3,shadow);
    const parts=far.mat?[[far.crown,far.mat]]:[[full.trunk,TREE.bark],[full.crown,TREE.mat]];
    return {near,far:new PlantBatch(parent,parts,n,4)};
  });
  return trees=>{
    for(let i=0;i<trees.length;i++){
      const b=batches[i];
      for(const t of trees[i])(t.near?b.near:b.far).add(t);
    }
  };
}

export function treeMeshes(lists,{shadow=false,scrub}={}) {
  initTrees();
  const forest=new FoliageGroup(),cell=stand(lists);
  const add=crowns(forest,shadow,lists.map(a=>a.length));
  const bushes=scrub&&placements(scrub.matrices,[scrub.geo]);
  const brush=scrub&&new PlantBatch(forest,[[scrub.geo,scrub.mat]],bushes.length);
  forest.userData.refresh=cell.refresh;
  forest.gather=()=>{
    TREE.U.uTime.value=G.t;
    add(cell.trees);
    if(brush)brush.addAll(bushes);
  };
  // The full placement list is available to collision queries before the
  // first frame, even while the graphics context is compiling a new stage.
  forest.submit(false);
  return forest;
}

export function trackCell(trees,scrub,rocks,geo) {
  const cell=stand(trees);
  cell.scrub=placements(scrub,[geo.scrub]);
  cell.rocks=placements(rocks,[geo.rock]);
  return cell;
}
export function trackForest(chunks,geo,mat) {
  const forest=new FoliageGroup();
  const add=crowns(forest,true,[512,512,512]);
  const brush=new PlantBatch(forest,[[geo.scrub,mat.scrub]],1024);
  const rock=new PlantBatch(forest,[[geo.rock,mat.rock]],256);
  forest.gather=()=>{
    TREE.U.uTime.value=G.t;
    for(const chunk of chunks.values()){
      if(!chunk.visible)continue;
      const cell=chunk.userData.forest;
      add(cell.trees);brush.addAll(cell.scrub);rock.addAll(cell.rocks);
    }
  };
  return forest;
}
