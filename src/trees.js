// Spruces built the way games of the era did them: a tapered barked trunk and whorls of boughs, each bough a pair of
// bent alpha-tested cards (one lying along the branch, one standing across it) carrying a drawn spray of needles.
// Snow settles on the upper side of the cards (shader, world normal + noise), the crowns sway a little in the wind,
// and the cards keep their coverage in the distance (alpha scaled with the mip level, so far trees do not thin out).
// One instanced trunk mesh and one instanced crown mesh per variant and placement.
import { THREE, G, mulberry32, clamp } from './core.js';
import { TX } from './mats.js';
import { indoor } from './indoor.js';
import { FoliageGroup, placements, PlantBatch } from './foliage.js';

export const TREE = { geo: [], mat: null, bark: null, U: { uTime: { value: 0 }, uSnowT: { value: 0.85 } } };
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

// ---------- geometry ----------
function spruce(seed, H, R) {
  const r = mulberry32(seed);
  // trunk: tapered, slightly crooked; UV wraps twice around and tiles every 1.4 m up
  const tg = new THREE.CylinderGeometry(0.035, 0.2, H, 8, 5, true), tp = tg.attributes.position, tu = tg.attributes.uv;
  const lean = [(r() - 0.5) * 0.12, (r() - 0.5) * 0.12];
  for (let i = 0; i < tp.count; i++) {
    const y = tp.getY(i) + H / 2, u = y / H;
    tp.setXYZ(i, tp.getX(i) * (1 + (r() - 0.5) * 0.08) + lean[0] * u * u, y, tp.getZ(i) * (1 + (r() - 0.5) * 0.08) + lean[1] * u * u);
    tu.setXY(i, tu.getX(i) * 2, y / 1.4);
  }
  tg.computeVertexNormals();
  // crown: whorls every ~0.3 m from 0.9 m up; each bough a horizontal card bent down along its length plus a
  // narrower upright card crossing it
  const P = [], N = [], UV = [], C = [], I = [];
  const card = (o, d, p, L, Wd, pitch, droop, roll, tint, dark) => {
    const S = 2, base = P.length / 3;
    const up = new THREE.Vector3(0, 1, 0), side = p.clone().applyAxisAngle(d, roll), nrm = new THREE.Vector3();
    for (let i = 0; i <= S; i++) {
      const t = i / S, l = t * L;
      const c = o.clone().addScaledVector(d, l * Math.cos(pitch)).addScaledVector(up, l * Math.sin(pitch) - droop * l * l / L);
      const dt = d.clone().multiplyScalar(Math.cos(pitch)).addScaledVector(up, Math.sin(pitch) - 2 * droop * l / L).normalize();
      nrm.crossVectors(side, dt).normalize(); if (nrm.y < 0) nrm.negate();
      nrm.lerp(d, 0.35).normalize();                                                     // fuller, rounder light on the crown
      const w = Wd * (0.55 + 0.45 * Math.sin(Math.min(1, t * 1.4) * Math.PI * 0.5));
      for (const s of [-1, 1]) {
        const q = c.clone().addScaledVector(side, s * w / 2);
        P.push(q.x, q.y, q.z); N.push(nrm.x, nrm.y, nrm.z); UV.push(t, s < 0 ? 0 : 1);
        const k = tint * (dark + (1 - dark) * (0.45 + 0.55 * t));                      // darker inside the crown
        C.push(k, k, k);
      }
    }
    for (let i = 0; i < S; i++) { const a = base + i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  };
  const top = H - 0.15;
  for (let y = 0.9 + r() * 0.2; y < top - 0.25; y += 0.23 + r() * 0.07) {
    const u = (y - 0.9) / (top - 0.9), Lb = (R * Math.pow(1 - u, 0.92) + 0.22) * (0.9 + r() * 0.2);
    const n = u > 0.85 ? 4 : 6 + (r() < 0.4 ? 1 : 0), a0 = r() * 6.28;
    const dark = 0.55 + u * 0.3;
    for (let k = 0; k < n; k++) {
      const a = a0 + (k + (r() - 0.5) * 0.5) / n * Math.PI * 2, d = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), p = new THREE.Vector3(-d.z, 0, d.x);
      const tr = 0.04 + 0.16 * (1 - u), o = new THREE.Vector3(lean[0] * u * u + d.x * tr * 0.3, y, lean[1] * u * u + d.z * tr * 0.3);
      const L = Lb * (0.85 + r() * 0.3), pitch = -0.05 + u * 0.45 - (1 - u) * 0.18 + (r() - 0.5) * 0.1, droop = 0.16 + (1 - u) * 0.12, tint = 0.82 + r() * 0.3;
      card(o, d, p, L, L * 0.62 + 0.15, pitch, droop, (r() - 0.5) * 0.3, tint, dark);
      card(o, d, p, L * 0.8, L * 0.38 + 0.1, pitch + 0.05, droop * 0.8, Math.PI / 2 + (r() - 0.5) * 0.3, tint * 0.95, dark);
    }
  }
  // leader: crossed upright cards at the top
  for (let k = 0; k < 3; k++) {
    const a = k / 3 * Math.PI, d = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
    card(new THREE.Vector3(lean[0], top - 0.75, lean[1]), d, p, 0.95, 0.42, Math.PI / 2 - 1e-3, 0, 0, 1, 0.9);
  }
  const cg = new THREE.BufferGeometry();
  cg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); cg.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  cg.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); cg.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  cg.setIndex(I); cg.computeBoundingSphere(); tg.computeBoundingSphere();
  return { trunk: tg, crown: cg };
}

// Bark is shaded as a solid. Thin needles scatter sky light and transmit a
// warm rim on their backs. Evaluate the directional term once per card vertex.
function crownMat() {
  const m = new THREE.MeshBasicMaterial({ map:sprayTexture(), vertexColors:true, alphaTest:.42, side:THREE.DoubleSide });
  m.map.anisotropy=2;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms,TREE.U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>',`#include <common>
      uniform float uTime; varying vec3 vPine;`)
    .replace('#include <begin_vertex>',`#include <begin_vertex>
      vec3 np=normal;
      #ifdef USE_INSTANCING
        np=normalize(mat3(instanceMatrix)*normal);
        vec3 ip=instanceMatrix[3].xyz; float ph=ip.x*.37+ip.z*.23;
        float hh=max(0.,position.y-1.);
        float sw=(sin(uTime*1.3+ph)*.6+sin(uTime*2.9+ph*1.7)*.25)*.0035*hh*hh;
        transformed.xz+=vec2(1.,.6)*sw;
      #endif
      float wrap=dot(np,vec3(.568,.326,-.756))*.5+.5;
      vPine=vec3(wrap,abs(np.y),clamp(position.y*.12,0.,1.));`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>',`#include <common>
      uniform float uSnowT; varying vec3 vPine;`)
    .replace('#include <alphatest_fragment>',`
      vec2 ap=fwidth(vMapUv)*vec2(512.,256.);
      float mip=clamp(log2(max(max(ap.x,ap.y),1.)),0.,6.);
      diffuseColor.a*=1.+mip*.24;
      #include <alphatest_fragment>
      vec3 lit=mix(vec3(.29,.37,.43),vec3(1.19,1.12,1.02),vPine.x*vPine.x);
      float frost=smoothstep(.38,.85,vPine.y+.22*(diffuseColor.g-.08))
        *smoothstep(.031,.16,diffuseColor.g+.018*vPine.z);
      vec3 white=vec3(.55,.62,.71)*(.65+.35*vColor.r);
      diffuseColor.rgb=mix(diffuseColor.rgb,white,uSnowT*frost)*lit*(.74+.3*vPine.z);`);
  };
  m.customProgramCacheKey=()=> 'spruceLit2';
  return m;
}

// Draw a real 3D spruce from the side into a reusable cutout once. In the fog
// three intersecting silhouettes have the same height, leader and snow pattern
// as the close model but use six triangles, including the trunk.
function distantTree(model,H,R) {
  const r=G.renderer;
  if (!r?.render) return model;
  const sx=R*1.37+.4, h=H+.6;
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
    sh.fragmentShader=sh.fragmentShader.replace('#include <alphatest_fragment>',`
      #include <alphatest_fragment>
      diffuseColor.rgb/=max(.25,diffuseColor.a);`);
  };
  mat.customProgramCacheKey=()=> 'spruceMist';
  return {crown:g,mat,rt};
}

export function initTrees() {
  if (TREE.mat) return TREE;
  const species = [[11,8.5,2.1],[23,11,1.75],[37,6.4,1.8]];
  TREE.geo = species.map(v=>spruce(...v));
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
    TREE.U.uTime.value=performance.now()/1000;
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
    TREE.U.uTime.value=performance.now()/1000;
    for(const chunk of chunks.values()){
      if(!chunk.visible)continue;
      const cell=chunk.userData.forest;
      add(cell.trees);brush.addAll(cell.scrub);rock.addAll(cell.rocks);
    }
  };
  return forest;
}
