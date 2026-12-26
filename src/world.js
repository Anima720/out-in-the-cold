import { fitDisplay } from './pacing.js';
import { makePost14, SPAN_DISTANCE, triples } from './track14.js';
import { G, THREE, mulberry32, clamp, smooth, damp } from './core.js';
import { Builder, mat4, gable, labelTex } from './geom.js';
import { M, TX, stdMat } from './mats.js';
import { gorge } from './physics.js';
import { IN, GLSL as IN_GLSL, indoorClip, indoorAt } from './indoor.js';
import { polarSky } from './atmosphere.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { initTrees, trackCell, trackForest } from './trees.js';

export const W = { chunks: new Map(), L: 80, fogTarget: 0.0115, fogDensity: 0.0115 };

export const QUALITY = {
  low: { name: 'low', dpr: 0.85, aa: false, shadows: false, shadowSize: 1024, snow: 2500, msaa: 0, ao: false, bloom: false },
  medium: { name: 'medium', dpr: 1, aa: false, shadows: true, shadowSize: 1024, snow: 6000, msaa: 2, ao: false, bloom: true },
  high: { name: 'high', dpr: 1.5, aa: false, shadows: true, shadowSize: 2048, snow: 9000, msaa: 4, ao: true, bloom: true },
};

export function createRenderer(canvas, Q) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
  fitDisplay(renderer,Q);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.98;
  renderer.shadowMap.enabled = Q.shadows;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.autoClear = false;
  G.renderer = renderer;
  return renderer;
}

export function hill(x, d) {
  const a = Math.abs(x);
  // plough berms either side of the line
  const bq = (a - 7.2) / 1.5, berm = a > 4 && a < 11 ? 0.75 * Math.exp(-bq * bq) * (0.7 + 0.3 * Math.sin(d * 0.11 + (x > 0 ? 1.7 : 0))) : 0;
  const ramp = smooth((a - 16) / 50);
  if (ramp <= 0) return berm;
  const h = Math.sin(x * 0.021 + d * 0.013) * 3 + Math.sin(x * 0.047 - d * 0.031 + 1.3) * 1.6
    + Math.sin(d * 0.0061 + x * 0.0042) * 6 + Math.sin(x * 0.11 + d * 0.09) * 0.5;
  return (h + 4) * ramp + berm;
}

export function initWorld(canvas, Q) {
  const renderer = G.renderer || createRenderer(canvas, Q);

  const scene = new THREE.Scene();
  W.fogColor = new THREE.Color(0x91a5b9);
  scene.fog = new THREE.FogExp2(W.fogColor.clone(), W.fogDensity);
  scene.background = W.fogColor.clone();
  G.scene = scene;

  const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.05, 2500);
  camera.rotation.order = 'YXZ';
  G.camera = camera;
  scene.add(camera);

  // sky dome
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x39516e) }, bot: { value: W.fogColor.clone() }, sunDir: { value: new THREE.Vector3(.63, .36, -.84).normalize() }, uT: { value: 0 }, uFog: { value: 1 }, uPolar: { value: .32 }, uNight:{value:0} },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: polarSky,
  });
  W.sky = new THREE.Mesh(new THREE.SphereGeometry(2000, 24, 12), skyMat);
  W.sky.renderOrder = 100; // draw only through open depth after the opaque landscape
  scene.add(W.sky);

  // lights: overcast
  W.hemi = new THREE.HemisphereLight(0xc3dcff, 0x5a6e85, 1.0);
  scene.add(W.hemi);
  W.sun = new THREE.DirectionalLight(0xffd4a4, 2.45);
  W.sunDir = new THREE.Vector3(.63, .36, -.84).normalize();
  W.sun.castShadow = Q.shadows;
  W.sun.shadow.mapSize.set(Q.shadowSize, Q.shadowSize);
  const sc = W.sun.shadow.camera; sc.left = -26; sc.right = 26; sc.top = 26; sc.bottom = -26; sc.near = 1; sc.far = 160;
  W.sun.shadow.bias = -0.00019; W.sun.shadow.normalBias = 0.025;
  scene.add(W.sun); scene.add(W.sun.target);

  // image-based lighting from a simple overcast sky (gives metals something to reflect)
  {
    const pm = new THREE.PMREMGenerator(renderer);
    const es = new THREE.Scene();
    es.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      // A compact radiance probe supplies a broken treeline, ice fill and directional reflections.
      // It is filtered once without rendering six views of a live battle during loading.
      fragmentShader: `varying vec3 vP;
        void main(){
          vec3 d=normalize(vP);
          float a=atan(d.z,d.x);
          float ridge=.055+.034*sin(8.*a)+.02*sin(31.*a)+.012*sin(111.*a);
          float h=d.y;
          vec3 sky=mix(vec3(.67,.77,.92),vec3(.17,.265,.395),smoothstep(.05,.9,h));
          float sd=max(0.,dot(d,normalize(vec3(.63,.36,-.84))));
          sky+=vec3(1.,.77,.46)*(1.3*pow(sd,17.)+8.*pow(sd,200.)+35.*pow(sd,1800.));
          vec3 ground=mix(vec3(.44,.52,.63),vec3(.03,.041,.05),smoothstep(-.16,.015,h));
          vec3 field=mix(ground,sky,smoothstep(ridge-.012,ridge+.016,h));
          gl_FragColor=vec4(field,1.);
        }`,
    })));
    W.env = pm.fromScene(es, 0.04).texture;
    scene.environment = W.env;
    scene.environmentIntensity = 0.9;
    pm.dispose(); es.children[0].geometry.dispose(); es.children[0].material.dispose();
  }
  W.hemi.intensity = 0.77;

  // world root (scrolls with G.s)
  W.root = new THREE.Group();
  scene.add(W.root);

  // materials
  const snow = stdMat(TX.snow, { env: 0.55, ns: 0.9 });
  // Snowfield: one albedo value reads as a white void, so the shader adds what real snow has at walking scale:
  // soft drifts (tens of metres), wind-stretched sastrugi bands, and their slopes tilting the normal so the overcast sun
  // and the blue sky fill split them into lit and shaded sides; plus view-dependent glitter up close.
  snow.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLP = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vLP;
float h13(vec3 p){ p = fract(p*0.1031); p += dot(p, p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float h12(vec2 p){ vec3 q = fract(vec3(p.xyx)*0.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(h12(i), h12(i+vec2(1,0)), f.x), mix(h12(i+vec2(0,1)), h12(i+vec2(1,1)), f.x), f.y); }
float snowMacro(vec2 p){
  vec2 q = vec2(p.x*0.82 + p.y*0.57, -p.x*0.57 + p.y*0.82);             // wind frame
  return vn2(p*0.035)*0.45 + vn2(p*0.11 + 3.1)*0.25 + vn2(q*vec2(0.42, 0.065) + 7.7)*0.3; }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
float sM = snowMacro(vLP.xz);
diffuseColor.rgb *= 0.84 + (sM - 0.5)*0.24;
diffuseColor.rgb *= mix(vec3(1.0), vec3(0.92, 0.96, 1.03), (1.0 - smoothstep(0.3, 0.55, sM)));`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ const float e = 0.45; vec2 p = vLP.xz;
  float fade = 1.0 - smoothstep(15.0, 90.0, length(vViewPosition));
  if (fade > 0.0) { // forward differences against sM (3 evaluations per pixel in all), skipped where the tilt would not show
    float gx = snowMacro(p + vec2(e, 0.0)) - sM, gz = snowMacro(p + vec2(0.0, e)) - sM;
    normal = normalize(normal + mat3(viewMatrix) * vec3(-gx, 0.0, -gz) * (3.2 / e) * fade); } }`)
      .replace('#include <tonemapping_fragment>', 'vec3 vd = normalize(vViewPosition); float g = h13(floor(vLP*38.0) + floor(vd*9.0)); gl_FragColor.rgb += vec3(0.9,0.95,1.0) * smoothstep(.9987,1.,g) * .62 * (1.0-smoothstep(4.0,39.0,length(vViewPosition)));\n#include <tonemapping_fragment>');
  };
  snow.customProgramCacheKey = () => 'snowfield2';
  W.mat = {
    snow,
    bed: M.gravel,
    sleeper: stdMat(TX.wood, { color: 0x6e5e4e }),
    rail: stdMat(TX.steel, { color: 0xc8c8c8, env: 1.4 }),
    tree: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, envMapIntensity: 0.6 }),
    pole: M.wood,
    rock: M.rock,
    wire: new THREE.LineBasicMaterial({ color: 0x2a2c2e, transparent: true, opacity: 0.8 }),
    ice: M.ice,
    cliff: M.rock,
  };


  // shared geometries
  W.geo = {};
  W.geo.sleeper = new THREE.BoxGeometry(2.7, 0.12, 0.26);
  {
    // spruces: card-built, see trees.js
    initTrees();
    const b3 = new Builder();
    b3.add(new THREE.DodecahedronGeometry(1, 1), 'k', new THREE.Color(1.5, 1.5, 1.52), mat4(0, 0, 0, 0, 0, 0, 1.3, 0.7, 1), 0.4);
    b3.add(new THREE.DodecahedronGeometry(0.95, 1), 'k', new THREE.Color(2.6, 2.65, 2.7), mat4(0, 0.3, 0, 0, 0.5, 0, 1.2, 0.42, 0.95), 0.4);
    W.geo.rock = mergeVertices(b3.geometry('k'), 1e-7);
    // dead grass / willow scrub poking through the snow
    const b4 = new Builder(), rs = (() => { let q = 7; return () => (q = (q * 16807) % 2147483647) / 2147483647; })();
    for (let k = 0; k < 14; k++) {
      const a = rs() * 6.28, tilt = 0.15 + rs() * 0.55, h = 0.35 + rs() * 0.75, tone = 0.55 + rs() * 0.5;
      // Each stem has square ends. Two triangles cover each end exactly
      // and keep the original flat cap normals and tapered side profiles.
      const stem=new THREE.CylinderGeometry(.004,.016,h,4);
      const [side,top,base]=stem.groups, ids=stem.index.array;
      const t=ids[top.start],b=ids[base.start+1];
      stem.setIndex([...ids.subarray(0,side.count),t,t+1,t+2,t,t+2,t+3,b,b+2,b+1,b,b+3,b+2]);
      stem.clearGroups();
      b4.add(stem,'k',new THREE.Color(0.36*tone,0.3*tone,0.2*tone),
        mat4(Math.cos(a)*.08,h/2-.05,Math.sin(a)*.08,Math.sin(a)*tilt,0,-Math.cos(a)*tilt));
    }
    // Preserve the 12 x 4 visible hemisphere. Close its buried underside
    // with one ring so a sloping planting surface cannot open a seam.
    const tuft=new THREE.SphereGeometry(.3,12,4,0,Math.PI*2,0,Math.PI/2);
    const underside=new THREE.ConeGeometry(.3,.075,12,1,true).rotateX(Math.PI);
    const snowColor=new THREE.Color(.64,.66,.7);
    b4.add(tuft,'k',snowColor,mat4(0,0,0,0,0,0,1,.25,1));
    b4.add(underside,'k',snowColor,mat4(0,-.0375,0));
    // Each stem and snow tuft repeats hundreds of times. Reuse shared
    // vertices instead of transforming the same endpoints on both triangles.
    const brush = b4.geometry('k');
    brush.deleteAttribute('uv'); // vertex colours only
    W.geo.scrub = mergeVertices(brush, 1e-7);
    W.mat.scrub = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
    W.root.add(trackForest(W.chunks,W.geo,W.mat));
  }

  // snow particles
  makeSnow(QUALITY.high.snow);
  W.snow.geometry.setDrawRange(0, Q.snow);
  makeMountains();
  makeDrift();
  return { renderer, scene, camera };
}

function makeSnow(count) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3), rnd = new Float32Array(count);
  const r = mulberry32(77);
  const box = new THREE.Vector3(70, 36, 110);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (r() - 0.5) * box.x; pos[i * 3 + 1] = (r() - 0.5) * box.y; pos[i * 3 + 2] = (r() - 0.5) * box.z;
    rnd[i] = r();
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aRnd', new THREE.BufferAttribute(rnd, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false,
    uniforms: { uOffset: { value: new THREE.Vector3() }, uCam: { value: new THREE.Vector3() }, uBox: { value: box }, uSize: { value: 0.09 }, uPx: { value: G.renderer?.domElement?.height ?? innerHeight }, uAlpha: { value: 0.9 }, ...IN.u },
    vertexShader: `
      uniform vec3 uOffset; uniform vec3 uCam; uniform vec3 uBox; uniform float uSize; uniform float uPx;
      attribute float aRnd; varying float vA;${IN_GLSL}
      void main(){
        vec3 p = position + uOffset;
        p.x += sin(aRnd*61.0 + uOffset.y*0.21)*0.7;
        p = mod(p - uCam + uBox*0.5, uBox) - uBox*0.5 + uCam;
        vec4 mv = modelViewMatrix * vec4(p,1.0);
        gl_Position = projectionMatrix * mv;
        float dist = -mv.z;
        gl_PointSize = clamp(uSize * uPx * (0.45 + aRnd) / max(dist, 0.3), 1.0, 26.0);
        vA = (1.0 - smoothstep(uBox.z*0.28, uBox.z*0.5, length(p - uCam))) * smoothstep(0.15, 0.9, dist) * (uInN > 0 ? 1.0 - smoothstep(0.02, 0.3, indoorK(p)) : 1.0);
      }`,
    fragmentShader: `
      uniform float uAlpha; varying float vA;
      void main(){ vec2 c = gl_PointCoord - 0.5; float a = (1.0 - smoothstep(0.05, 0.5, length(c*vec2(.86,1.15)))) * vA * uAlpha; if(a<0.01) discard; gl_FragColor = vec4(0.97,0.98,1.0,a); }`,
  });
  W.snow = new THREE.Points(geo, mat);
  W.snow.frustumCulled = false;
  W.snowOffset = new THREE.Vector3();
  W.snowWind = new THREE.Vector3(-2.2, -3.2, 0);
  G.scene.add(W.snow);
}

// Distant relief: two continuous, folded ranges with correlated ridgelines and gullies.
// The outer ring is emitted first. Both fade into the changing horizon from below.
function makeMountains() {
  const rand = mulberry32(404), pos = [], idx = [];
  const N = 896, layers = 15, stride = N + 1, tau = Math.PI * 2;
  for (let ring = 1; ring >= 0; --ring) {
    const start = pos.length / 3;
    const bands = [7, 17, 37, 79, 157, 319, 647].map(n => Array.from({length:n}, () => rand()*2-1));
    function noise(a, k) {
      const b = bands[k], n = b.length, x = (a/tau+2)*n, i = Math.floor(x), u = smooth(x-i);
      return b[i%n]*(1-u) + b[(i+1)%n]*u;
    }
    for (let j = 0; j <= layers; ++j) {
      const v = j / layers;
      for (let i = 0; i <= N; ++i) {
        const a = i/N*tau, t = a + .07 * (1-v)*Math.sin(7*a+2.7*v);
        const shoulder = 145 + 67*noise(t,0) + 51*noise(t,1) + 33*noise(t,2) + 24*noise(t,3);
        const ridge = shoulder + 18*noise(t,4) + 9*noise(t,5) + 4*noise(t,6);
        const h = (ridge*(ring ? 1.58 : .97)+48)*Math.pow(v,1.23)-54;
        const radius = (ring ? 1520 : 1080) - 234*(1-v) - 60*noise(t,2) + 24*noise(t,3) + 12*noise(t,4);
        pos.push(radius * Math.cos(a), h, radius * Math.sin(a));
        if (i < N && j < layers) {
          const k = start + j*stride + i;
          idx.push(k,k+1,k+stride, k+1,k+stride+1,k+stride);
        }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos,3));
  g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.ShaderMaterial({
    side:THREE.DoubleSide, transparent:true, forceSinglePass:true, depthWrite:false, fog:false,
    uniforms:{ fogC:{value:W.fogColor}, vis:{value:.45}, key:{value:W.sunDir} },
    vertexShader:`varying vec3 p,n;
      void main() { p=position; n=normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader:`uniform vec3 fogC,key; uniform float vis; varying vec3 p,n;
      void main(){
        vec3 nor=normalize(n);
        float farRange=smoothstep(1190.,1420.,length(p.xz));
        float ice=smoothstep(.44,.78,nor.y+.22*smoothstep(54.,260.,p.y));
        float sun=max(dot(nor,key),0.);
        vec3 cliff=mix(vec3(.065,.099,.15),vec3(.37,.48,.61),ice);
        cliff+=vec3(.92,.71,.49)*(.25+.7*ice)*sun;
        float clear=vis*smoothstep(3.,164.+80.*farRange,p.y);
        vec3 col=mix(fogC,cliff,clear*(.95-.28*farRange));
        gl_FragColor=vec4(col,(.46+.4*vis)*smoothstep(-18.,80.,p.y));
      }`,
  });
  W.mtn=new THREE.Mesh(g,m); W.mtn.renderOrder=-9; W.mtn.frustumCulled=false;
  G.scene.add(W.mtn);
}

// Windblown spindrift. Short, discontinuous, bent wakes dissolve before the camera
// crosses a ridge. No infinite translucent sheets through walls or people's legs.
function makeDrift() {
  const r=mulberry32(5150), c=document.createElement('canvas');
  c.width=256; c.height=96;
  const ctx=c.getContext('2d');
  for(let i=0;i<160;i++){
    const x=(r()+r())*128, y=(r()+r())*48+7*Math.sin(x*.042);
    ctx.save();ctx.translate(x,y);ctx.scale(9+30*r(),3+r()*13);
    const g=ctx.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,'rgba(255,255,255,.157)');g.addColorStop(1,'rgba(255,255,255,0)');
    ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
  }
  // Close the alpha at every edge, including the strip foot.
  const im=ctx.getImageData(0,0,256,96);
  for(let j=0;j<96;j++)for(let i=0;i<256;i++){
    const a=Math.sin(j*Math.PI/95)*Math.sin(i*Math.PI/255);
    im.data[4*(i+j*256)+3]*=Math.sqrt(Math.max(0,a));
  }
  ctx.putImageData(im,0,0);
  const tex=new THREE.CanvasTexture(c);
  const pos=[],uv=[],indices=[],root=[];
  for(let i=0;i<146;i++){
    const x=(r()-.5)*88,z=(r()-.5)*104,l=2.7+r()*9,h=.31+.93*r()**2;
    const dx=.63+r()*.36,dz=Math.sqrt(1-dx*dx)*(i%2?1:-1);
    const index=pos.length/3;
    for(let k=0;k<=6;k++) {
      const t=k/6,along=(t-.5)*l,curve=Math.sin(Math.PI*t+.7*i)*.93;
      for(let v=0;v<2;v++){
        const bend=curve+v*.53;
        pos.push(along*dx-dz*bend,v*h*(.77+.3*Math.cos(t*5+i))-.07,along*dz+dx*bend);
        uv.push(t,v);root.push(x,z,.7+(i%8)*.06);
      }
      if(k){const n=index+2*k;indices.push(n-2,n-1,n,n,n-1,n+1);}
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setAttribute('root',new THREE.Float32BufferAttribute(root,3));
  geo.setIndex(indices);
  const flow=new THREE.Vector2();
  const m=new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,opacity:.37,
    fog:true,color:0xdce7f3,side:THREE.DoubleSide,forceSinglePass:true});
  m.onBeforeCompile=sh=>{
    sh.uniforms.flow={value:flow};
    sh.vertexShader='attribute vec3 root;uniform vec2 flow;varying float wake;\n'+sh.vertexShader
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        vec2 size=vec2(88.,104.);
        vec2 centre=mod(root.xy+flow*vec2(root.z,1.)-cameraPosition.xz+size*.5,size)-size*.5;
        transformed.xz+=centre+cameraPosition.xz;
        wake=(1.-smoothstep(30.,42.,length(centre)))*smoothstep(1.5,7.,distance(transformed.xz,cameraPosition.xz));`);
    sh.fragmentShader='varying float wake;\n'+sh.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.a*=wake;');
  };
  m.customProgramCacheKey=()=>'spindrift';
  indoorClip(m);
  const d=new THREE.Mesh(geo,m);d.frustumCulled=false;d.renderOrder=1;d.userData.flow=flow;
  G.scene.add(d);W.drift=[d];
}

// ---------- chunked terrain ----------
// The general terrain grid is 20 m across. Add narrow strips around the
// ploughed shoulders so the rendered snow matches the contact height of skis.
const shoulderX = [2.8, 4, 4.55, 5.05, 5.5, 5.9, 6.3, 6.62, 6.91, 7.2,
  7.49, 7.78, 8.1, 8.5, 8.9, 9.35, 9.85, 10.4, 11, 16];
const groundX = [...shoulderX, ...Array.from({ length: 20 }, (_, i) => (i + 1) * 20)];
const groundColumns = [...groundX.map(x => -x).reverse(), 0, ...groundX];
function groundGeo(d0, d1) {
  const coarse = Math.max(1, Math.round((d1 - d0) / 10));
  const xyz = [], uv = [], idx = [];
  let prev = 0, n = 0;
  for (const x of groundColumns) {
    const a = Math.abs(x), m = a >= 4 && a <= 11 ? 4 * coarse : coarse;
    const cur = xyz.length / 3;
    for (let i = 0; i <= m; i++) {
      const d = d0 + (d1 - d0) * i / m;
      xyz.push(x, hill(x, d) - (a < 2.8 ? .02 : 0), -d);
      uv.push(x / 9, d / 9);
    }
    // Stitch each pair of strips, including the two changes of spacing.
    if (n) {
      let j = 0, k = 0;
      while (j < n || k < m) {
        idx.push(prev + j, cur + k, (j + 1) * m <= (k + 1) * n ? prev + ++j : cur + ++k);
      }
    }
    n = m; prev = cur;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

let TSM = null;
function trackside(grp, d0, halt) {
  const b = new Builder(), H = (x, d) => hill(x, d);
  if (!TSM) TSM = { ...M, glass: new THREE.MeshStandardMaterial({ color: 0x1a2226, roughness: 0.08, metalness: 0.6, envMapIntensity: 1.5 }), lampOff: new THREE.MeshStandardMaterial({ color: 0xd8d2c0, emissive: 0xffd9a0, emissiveIntensity: 0.3, roughness: 0.4 }) };
  if (halt) {
    // low platform with a white edge, four lamp posts, two benches
    const da = d0 + 20, db = d0 + 56;
    b.box(2.9, 0.0, -db, 5.8, 0.48, -da, 'concrete', 0x8e8a82); b.box(2.9, 0.48, -db, 3.2, 0.51, -da, 'pWhite', 0xd8d4c8);
    b.box(3.0, 0.5, -db + 0.2, 5.7, 0.56, -da - 0.2, 'snow', 0xffffff);
    for (let d = da + 4; d < db; d += 9) { b.cyl(5.3, 2.6, -d, 0.06, 0.08, 4.2, 'pGrey', 0x5a5e5a, 0, 0, 0, 8); b.boxC(4.9, 4.65, -d, 0.8, 0.08, 0.08, 'pGrey', 0x5a5e5a); b.boxC(4.5, 4.55, -d, 0.3, 0.14, 0.3, 'lampOff', 0); }
    for (const d of [da + 9, db - 13]) { b.boxC(5.2, 0.95, -d, 0.45, 0.06, 1.8, 'wood', 0x6e5a42); b.boxC(5.42, 1.25, -d, 0.06, 0.5, 1.8, 'wood', 0x6e5a42); for (const e of [-0.75, 0.75]) b.boxC(5.2, 0.72, -d + e, 0.4, 0.45, 0.06, 'steel', 0x333333); }
    // station house: plastered and painted, white trim, gabled iron roof along the line, chimney, two doors, windows
    const x0 = 8, x1 = 14.5, dc = d0 + 38, hl = 5.5, g = Math.min(H(x0, dc), H(x1, dc), H(x0, dc - hl), H(x1, dc + hl)) - 0.2, h = 3.6;
    b.box(x0, g, -dc - hl, x1, g + h, -dc + hl, 'pWhite', 0xd9bf86);                                                     // limewashed ochre
    b.box(x0 - 0.06, g - 0.05, -dc - hl - 0.06, x1 + 0.06, g + 0.55, -dc + hl + 0.06, 'concrete', 0x8a7a62);                 // plinth
    b.box(x0 - 0.08, g + h - 0.25, -dc - hl - 0.08, x1 + 0.08, g + h, -dc + hl + 0.08, 'pWhite', 0xe8e2d4);              // cornice
    for (const dz of [-hl, hl]) for (const xx of [x0, x1]) b.boxC(xx, g + h / 2, -dc + dz, 0.3, h, 0.3, 'pWhite', 0xe8e2d4); // corner pilasters
    gable(b, (x0 + x1) / 2, g + h, -dc, x1 - x0, hl * 2, 1.6, 'pWhite', 0xd9bf86, false);
    b.box(11.6, g + h + 0.8, -dc - 2.4, 12.2, g + h + 2.6, -dc - 1.8, 'concrete', 0x7a4a3a);
    for (const dz of [-4.0, -1.6, 1.6, 4.0]) { // windows on the platform side
      b.boxC(x0 - 0.08, g + 1.9, -dc + dz, 0.04, 1.3, 0.85, 'glass', 0); b.boxC(x0 - 0.035, g + 1.9, -dc + dz, 0.08, 1.5, 1.05, 'pWhite', 0xe8e2d4);
      b.boxC(x0 - 0.115, g + 1.9, -dc + dz, 0.04, 1.3, 0.05, 'pWhite', 0xe8e2d4); b.boxC(x0 - 0.12, g + 1.15, -dc + dz, 0.2, 0.06, 1.15, 'pWhite', 0xe8e2d4);
    }
    b.boxC(x0 - 0.10, g + 1.15, -dc, 0.06, 2.3, 1.1, 'pGreen', 0xffffff); b.boxC(x0 - 0.04, g + 1.2, -dc, 0.10, 2.5, 1.3, 'pWhite', 0xe8e2d4);
    b.boxC(x0 - 0.6, g + 2.55, -dc, 1.2, 0.08, 2.0, 'pGrey', 0x8a8e86, 0, 0, 0.18);                                       // door canopy
    b.boxC(x0 - 0.15, g + 2.75, -dc + 2.8, 0.2, 0.14, 0.2, 'lampOff', 0);
    const nm = ['ПЛАТФОРМА 112 КМ', 'РАЗЪЕЗД ТАЁЖНЫЙ', 'ОСТ. ПУНКТ 147 КМ', 'РАЗЪЕЗД КЕДРОВЫЙ'][Math.floor(d0 / 720) % 4];
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 0.62), new THREE.MeshStandardMaterial({ map: labelTex(nm, { bg: '#2a3f6a', fg: '#f0ece0', font: 'bold 64px Arial' }), roughness: 0.6 }));
    sign.position.set(x0 - 0.12, g + h + 0.35, -dc); sign.rotation.y = -Math.PI / 2; grp.add(sign);
    // a picket fence along the back, a woodpile, a water barrel
    for (let d = dc - 14; d < dc + 14; d += 0.35) b.boxC(17.5, H(17.5, d) + 0.55, -d, 0.06, 1.1, 0.1, 'wood', 0x5e4e3c);
    for (const y of [0.35, 0.85]) b.box(17.45, H(17.5, dc) + y, -dc - 14, 17.55, H(17.5, dc) + y + 0.08, -dc + 14, 'wood', 0x5e4e3c);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 7 - i; j++) b.cyl(15.6, H(15.6, dc + 6) + 0.12 + i * 0.19, -(dc + 6.2 - j * 0.22 - i * 0.11), 0.11, 0.11, 1.1, 'wood', 0x6a5238, 0, 0, Math.PI / 2, 8);
    b.cyl(14.9, H(14.9, dc - 4) + 0.45, -dc + 4, 0.32, 0.32, 0.9, 'pRust', 0xffffff, 0, 0, 0, 12);
  } else {
    // linesman's hut: log walls, gabled roof across the line, a stovepipe, a door toward the track, a little porch
    const dc = d0 + 50, x0 = 6.5, x1 = 9.7, g = Math.min(H(x0, dc - 1.8), H(x1, dc + 1.8)) - 0.15, h = 2.5;
    b.box(x0, g, -dc - 1.8, x1, g + h, -dc + 1.8, 'wood', 0x5e4a36);
    for (let y = g + 0.12; y < g + h; y += 0.22) for (const xx of [x0 - 0.03, x1 + 0.03]) b.boxC(xx, y, -dc, 0.06, 0.05, 3.85, 'wood', 0x4e3c2c);
    gable(b, (x0 + x1) / 2, g + h, -dc, x1 - x0, 3.6, 1.1, 'wood', 0x5e4a36, true);
    b.boxC(x0 - 0.045, g + 1.0, -dc + 0.5, 0.12, 2.0, 0.85, 'wood', 0x3e3024); b.boxC(x0 - 0.10, g + 1.55, -dc - 0.9, 0.04, 0.6, 0.6, 'glass', 0);
    b.boxC(x0 - 0.045, g + 1.55, -dc - 0.9, 0.10, 0.72, 0.72, 'pWhite', 0xe0dcd0);
    b.cyl(9.0, g + h + 1.1, -dc - 1.0, 0.07, 0.07, 1.8, 'steel', 0x2e2e2c, 0, 0, 0, 8);
    b.boxC(5.9, g + 0.12, -dc + 0.5, 1.1, 0.12, 1.4, 'wood', 0x6a5640);
  }
  b.build(TSM, grp, { cast: true });
}

function buildChunk(k) {
  const L = W.L, d0 = k * L, d1 = d0 + L;
  const grp = new THREE.Group();
  const r = mulberry32(1000 + k * 7919);
  const gA = gorge.active ? gorge.D : 1e12, gB = gorge.active ? gorge.D + gorge.W : -1e12;
  const inG = (d, pad = 0) => d > gA - pad && d < gB + pad;
  // ground pieces (clip around gorge)
  const pieces = [];
  if (d1 <= gA || d0 >= gB) pieces.push([d0, d1]);
  else { if (d0 < gA) pieces.push([d0, gA]); if (d1 > gB) pieces.push([gB, d1]); }
  for (const [a, b] of pieces) {
    const m = new THREE.Mesh(groundGeo(a, b), W.mat.snow);
    m.receiveShadow = true; grp.add(m);
    // track bed
    const shape = new THREE.Shape([new THREE.Vector2(-2.7, 0), new THREE.Vector2(-1.8, 0.3), new THREE.Vector2(1.8, 0.3), new THREE.Vector2(2.7, 0)]);
    const eg = new THREE.ExtrudeGeometry(shape, { depth: b - a, bevelEnabled: false });
    eg.translate(0, 0, -(b - a) / 2); // centered
    const bed = new Builder().add(eg, 'gravel', 0xe0dcd6, mat4(0, 0, -(a + b) / 2)).geometry('gravel');
    const bm = new THREE.Mesh(bed, W.mat.bed); bm.receiveShadow = true; grp.add(bm);
    // rails
    for (const sx of [-0.76, 0.76]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.1, b - a), W.mat.rail);
      rail.position.set(sx, 0.39, -(a + b) / 2); rail.receiveShadow = true; grp.add(rail);
    }
    // sleepers
    const n = Math.floor((b - a) / 0.65);
    const sl = new THREE.InstancedMesh(W.geo.sleeper, W.mat.sleeper, n);
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < n; i++) { m4.makeTranslation(0, 0.31, -(a + 0.3 + i * 0.65)); sl.setMatrixAt(i, m4); }
    sl.receiveShadow = true; sl.computeBoundingSphere(); grp.add(sl);
  }
  // trackside buildings: every ninth chunk a halt (platform, station house, lamps, name board), else every fourth a
  // linesman's hut; both on the right of the line (the telegraph poles run on the left). Trees and rocks keep clear.
  const halt = k % 9 === 4 && !inG(d0 + 40, 30), hut = !halt && k % 4 === 1 && !inG(d0 + 50, 10);
  const clear = (x, d) => (halt && x > 0 && x < 22 && d > d0 + 12 && d < d0 + 68) || (hut && x > 4 && x < 15 && d > d0 + 42 && d < d0 + 58);
  if (halt || hut) trackside(grp, d0, halt);
  // trees & rocks
  const trees = [[], []], rocks = [];
  const nT = 95;
  for (let i = 0; i < nT; i++) {
    const side = r() < 0.5 ? -1 : 1;
    const x = side * (15 + Math.pow(r(), 1.6) * 300);
    const d = d0 + r() * L;
    if (inG(d, 4)) continue;
    if (Math.abs(x + 9) < 3) continue; // pole line
    if (clear(x, d)) continue;
    const s = 0.75 + r() * 0.9;
    const m = mat4(x, hill(x, d) - 0.3, -d, (r() - 0.5) * 0.06, r() * 6.28, (r() - 0.5) * 0.06, s, s * (0.9 + r() * 0.35), s);
    trees[r() < 0.55 ? 0 : 1].push(m);
  }
  for (let i = 0; i < 14; i++) {
    const side = r() < 0.5 ? -1 : 1, x = side * (5 + r() * 120), d = d0 + r() * L;
    if (inG(d, 3) || clear(x, d)) continue;
    const s = 0.4 + r() * 1.6;
    rocks.push(mat4(x, hill(x, d) - s * 0.25, -d, 0, r() * 6, 0, s, s, s));
  }
  const scrub = [];
  for (let i = 0; i < 70; i++) {
    const side = r() < 0.5 ? -1 : 1, x = side * (3.4 + Math.pow(r(), 1.5) * 45), d = d0 + r() * L;
    if (inG(d, 2)) continue;
    const s = 0.6 + r() * 0.9;
    scrub.push(mat4(x, hill(x, d) - 0.05, -d, 0, r() * 6.28, 0, s, s * (0.7 + r() * 0.6), s));
  }
  trees.push(trees[0].filter((_, i) => i % 3 === 2)); trees[0] = trees[0].filter((_, i) => i % 3 !== 2); // a third, shorter variant
  grp.userData.forest=trackCell(trees,scrub,rocks,W.geo);
  // telegraph poles + wires
  const pb = new Builder();
  const wires = [];
  const poleD = [];
  for (let d = Math.ceil(d0 / 45) * 45; d < d1; d += 45) if (!inG(d, 2)) poleD.push(d);
  for (const d of poleD) {
    const x = -9, lean = Math.sin(d * 0.7) * 0.04;
    pb.cyl(x, 4.2, -d, 0.12, 0.16, 8.4, 'p', 0x5d4c3b, 0, 0, lean, 7);
    pb.boxC(x, 7.9, -d, 1.8, 0.14, 0.14, 'p', 0x544434);
    for (const ox of [-0.75, -0.25, 0.25, 0.75]) pb.cyl(x + ox, 8.07, -d, 0.04, 0.05, 0.16, 'p', 0x9aa3a8, 0, 0, 0, 5);
    pb.boxC(x, 7.98, -d, 1.8, 0.04, 0.16, 'p', 0xf0f4f8);
  }
  for (let i = 0; i < poleD.length; i++) {
    const da = poleD[i], db = da + 45;
    if (inG(db, 2)) continue;
    for (const ox of [-0.75, -0.25, 0.25, 0.75]) {
      let prev = null;
      for (let s = 0; s <= 6; s++) {
        const u = s / 6, d = da + (db - da) * u, y = 8.12 - Math.sin(u * Math.PI) * 0.6;
        const p = [-9 + ox, y, -d];
        if (prev) wires.push(...prev, ...p);
        prev = p;
      }
    }
  }
  const pm = pb.build({ p: W.mat.pole }, grp, { cast: false });
  if (wires.length) {
    const wg = new THREE.BufferGeometry();
    wg.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3));
    grp.add(new THREE.LineSegments(wg, W.mat.wire));
  }
  // km posts & signal boxes occasionally
  if (k % 3 === 0 && !inG(d0 + 30, 5)) {
    const sb = new Builder();
    const d = d0 + 30;
    sb.boxC(4.2, 0.9, -d, 0.14, 1.8, 0.14, 's', 0x333333);
    sb.boxC(4.2, 1.95, -d, 0.5, 0.36, 0.06, 's', 0xe8e8e8);
    sb.boxC(4.2, 1.95, -d + 0.04, 0.4, 0.06, 0.02, 's', 0x222222);
    sb.build({ s: W.mat.pole }, grp, { cast: false });
  }
  grp.userData.k = k;
  return grp;
}

function disposeGroup(g) {
  // Chunk instances own their matrix buffers but share the underlying spruce, sleeper and rock meshes.
  const shared = new Set(Object.values(W.geo));
  g.traverse(o => {
    if (o.isInstancedMesh) o.dispose();
    else if (o.geometry && !shared.has(o.geometry)) o.geometry.dispose();
  });
}

export function rebuildChunks() {
  for (const [, c] of W.chunks) { W.root.remove(c); disposeGroup(c); }
  W.chunks.clear();
  updateChunks(true);
}

export function updateChunks(force = false) {
  const L = W.L;
  // FogExp2 at 2.65 / density transmits less than one part per thousand.
  // Keep the bridge approach resident as the storm clears.
  const reach = Math.min(680, 2.65 / Math.max(.003, W.fogDensity));
  const k0 = Math.floor((G.s - 320) / L), k1 = Math.floor((G.s + (gorge.active ? 650 : 445)) / L);
  for (const [k, c] of W.chunks) if (k < k0 || k > k1) { W.root.remove(c); disposeGroup(c); W.chunks.delete(k); }
  let built = 0;
  for (let k = k0; k <= k1; k++) {
    if (W.chunks.has(k)) continue;
    if (!force && built >= 1) break; // spread work across frames
    const c = buildChunk(k);
    W.root.add(c); W.chunks.set(k, c); built++;
  }
  const eye = G.camera.position, z = eye.z-G.s;
  for (const [k,c] of W.chunks) {
    c.visible = Math.abs((k+.5)*L + z) < reach + L*.5 + 14;
    if (c.visible) c.userData.forest.refresh(eye.x,z);
  }
}

// ---------- gorge & bridge ----------
export function buildGorge() {
  if (W.gorgeGroup) { W.root.remove(W.gorgeGroup); disposeGroup(W.gorgeGroup); }
  const {grp,mid,ice}=makeGorge(gorge.D, gorge.W, gorge.iceY, gorge.span0);
  W.gorgeGroup=grp;W.midSpan=mid;W.ice=ice;W.root.add(grp);
  if(!W.post14){
    W.post14=makePost14();
    W.root.add(W.post14.group);
  }
  W.post14.group.position.set(4.8,0,SPAN_DISTANCE-gorge.D);
  W.post14.group.visible=true;
}
// The remote view from the signalman's gallery uses the same bridge, including
// the span that falls. It owns its transforms and cannot change train physics.
export function makeGorge(D,Wd=90,iy=-34,span0=0){
  const grp = new THREE.Group();
  grp.position.z = -D;
  // cliffs
  const cliff = (near) => {
    const g = new THREE.PlaneGeometry(800, 1, 80, 14);
    const p = g.attributes.position;
    const col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), v = 0.5 - p.getY(i); // 0 top .. 1 bottom
      const dEdge = near ? D : D + Wd;
      const top = hill(x, dEdge);
      const y = top + (iy - 1 - top) * v;
      const n = Math.sin(x * 0.31) * 1.2 + Math.sin(x * 0.07 + v * 9) * 2.2 + Math.sin(v * 23 + x * 0.5) * 0.6;
      const inward = v * 7 + n * (v > 0.03 ? 1 : 0.2);
      const z = near ? -(inward) : -(Wd - inward);
      p.setXYZ(i, x, y, z);
      const snow = (Math.sin(v * 31 + x * 0.2) > 0.55 || v < 0.04) ? 1 : 0;
      const c = snow ? [2.55, 2.6, 2.68] : [1.3 + n * 0.05, 1.3, 1.32];
      col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2];
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 7, p.getY(i) / 7);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, W.mat.cliff); m.receiveShadow = true;
    return m;
  };
  grp.add(cliff(true), cliff(false));
  const ice = new THREE.Mesh(new THREE.PlaneGeometry(800, Wd + 20).rotateX(-Math.PI / 2), W.mat.ice);
  ice.position.set(0, iy, -Wd / 2);
  ice.geometry.attributes.uv.array.forEach((v, i, a) => { a[i] = v * (i % 2 ? (Wd + 20) / 9 : 800 / 9); });
  ice.receiveShadow = true;
  grp.add(ice);

  // bridge spans
  const spanGeo = (z0, z1) => {
    const b = new Builder();
    const steel = 0x4c5552, len = z1 - z0, zc = (z0 + z1) / 2; const SK = 'pBridge';
    for (const sx of [-2.45, 2.45]) {
      b.boxC(sx, 0.05, -zc, 0.32, 0.5, len, SK, steel);
      b.boxC(sx, 6.1, -zc, 0.32, 0.4, len - 4, SK, steel);
      b.boxC(sx, 6.33, -zc, 0.34, 0.06, len - 4, 'snow', 0xeef2f5);
      const nV = Math.round(len / 5);
      for (let i = 0; i <= nV; i++) {
        const z = z0 + (len * i) / nV;
        if (i > 0 && i < nV) b.boxC(sx, 3.1, -z, 0.2, 6.0, 0.24, SK, steel);
        if (i < nV) {
          const za = z, zb = z0 + (len * (i + 1)) / nV, dir = i < nV / 2 ? 1 : -1;
          const ang = Math.atan2(6, zb - za) * dir;
          b.boxC(sx, 3.1, -(za + zb) / 2, 0.18, 0.22, Math.hypot(6, zb - za), SK, steel, ang, 0, 0);
        }
      }
      // end posts slanted
      b.boxC(sx, 3.1, -(z0 + 1.0), 0.28, 6.5, 0.3, SK, steel, -0.32, 0, 0);
      b.boxC(sx, 3.1, -(z1 - 1.0), 0.28, 6.5, 0.3, SK, steel, 0.32, 0, 0);
    }
    for (let z = z0 + 2.5; z < z1 - 2; z += 5) {
      b.boxC(0, 6.15, -z, 4.9, 0.22, 0.22, SK, steel);
      b.boxC(0, -0.15, -z, 4.9, 0.3, 0.3, SK, steel);
    }
    b.boxC(0, 0.22, -zc, 4.62, 0.08, len, 'dark', 0x3a3f3d); // continuous plate between the side beams
    for (let z = z0 + 0.3; z < z1; z += 0.65) b.boxC(0, 0.31, -z, 2.7, 0.1, 0.24, 'wood', 0x3b322b);
    for (const rx of [-0.76, 0.76]) b.boxC(rx, 0.39, -zc, 0.075, 0.1, len, 'dark', 0x8a8d90);
    return b;
  };
  // the span between gorge.span0 and gorge.span1 is the one the Hind blows (its own group so it can fall)
  let mid = null;
  for (const [a, b] of [[0, 30], [30, 60], [60, 90]]) {
    if (a !== span0) { spanGeo(a, b).build(M, grp); continue; }
    mid = new THREE.Group(); mid.position.set(0, 0, -(a + b) / 2);
    for (const m of spanGeo(a, b).build(M, null)) { m.position.z = (a + b) / 2; mid.add(m); }
    grp.add(mid);
  }
  mid.userData = { falling: false, vy: 0, av: 0, done: false };
  // piers & abutments
  const pb = new Builder();
  for (const z of [30, 60]) {
    pb.boxC(0, (iy - 0.4) / 2, -z, 6.4, Math.abs(iy) + 0.2, 3.0, 'concrete', 0x9a9894);
    pb.boxC(0, iy + 2, -z, 7.4, 4, 4.0, 'concrete', 0x8a8884);
    pb.boxC(0, -0.45, -z, 6.8, 0.5, 3.4, 'snow', 0xe8ecef);
  }
  for (const z of [0, 90]) pb.boxC(0, -3, -z, 8, 6, 4, 'concrete', 0x969490);
  pb.build(M, grp);
  return {grp,mid,ice};
}

export function updateWorld(dt) {
  G.sunI = W.sun ? W.sun.intensity : 1.6; // read by FX.flash (daylight exposure)
  W.root.visible = !G.groundFn;
  if (!G.groundFn) {
    W.root.position.z = G.s; updateChunks();
    if(W.post14){
      const here=G.s+SPAN_DISTANCE-gorge.D;
      W.post14.group.visible=gorge.active&&here>-275&&here<140;
      if(W.post14.group.visible)W.post14.show(1,triples(G.t));
    }
  }
  // fog
  W.fogDensity = damp(W.fogDensity, W.fogTarget, 0.5, dt);
  G.scene.fog.density = W.fogDensity;
  // snow
  const cam = G.camera;
  // A long swell and shorter gusts. Snow is integrated in the train frame.
  const gust = .85 + .34*Math.sin(G.t*.56) + .24*Math.sin(G.t*1.46);
  W.snowOffset.x += W.snowWind.x * dt * (G.lvl === 3 ? 2.2 : 1.25) * gust;
  W.snow.material.uniforms.uAlpha.value = .42 + .27*gust;
  W.snowOffset.y += W.snowWind.y * dt;
  W.snowOffset.z += (G.v + W.snowWind.z) * dt;
  W.snowOffset.x %= 70; W.snowOffset.y %= 36; W.snowOffset.z %= 110;
  const u = W.snow.material.uniforms;
  u.uOffset.value.copy(W.snowOffset);
  u.uCam.value.copy(cam.position);
  W.sky.position.copy(cam.position);
  W.sky.material.uniforms.uT.value += dt;
  const fogK = clamp((W.fogDensity - 0.003) / 0.009, 0, 1);
  W.sky.material.uniforms.uNight.value = G.north?.night ?? 0;
  W.sky.material.uniforms.uPolar.value = G.state === 'cine' || G.state === 'end' ? 0 : G.lvl === 3 ? .94 : G.lvl === 5 ? .55 : .32;
  W.sky.material.uniforms.uFog.value = 0.55 + fogK * 0.45;
  if (W.mtn) { W.mtn.position.set(cam.position.x, 0, cam.position.z); W.mtn.material.uniforms.vis.value = 0.86 - fogK * 0.33; }
  if (W.drift) for (const d of W.drift) {
    const flow=d.userData.flow;
    flow.x+=dt*(W.snowWind.x*.6+1.6);flow.y+=dt*(G.v+1.7);
    d.material.opacity=(.28+fogK*.17)*(G.north ? .55 : 1);
    d.material.color.set(G.north?0x9caec3:0xdce7f3);
  }
  IN.cam = IN.boxes.length ? indoorAt(cam.position) : 0;
  // shadow follows camera
  const tgt = W.sun.target.position;
  // Snap the shadow camera to its own light-space texels instead of metre jumps on the world axes.
  const uAxis = W.shadowU ||= new THREE.Vector3(), vAxis = W.shadowV ||= new THREE.Vector3();
  uAxis.set(W.sunDir.z,0,-W.sunDir.x).normalize(); vAxis.crossVectors(W.sunDir,uAxis);
  const grid = 52 / W.sun.shadow.mapSize.x;
  tgt.copy(cam.position); tgt.y -= 1;
  const u0 = tgt.dot(uAxis), v0 = tgt.dot(vAxis);
  tgt.addScaledVector(uAxis, Math.round(u0/grid)*grid-u0).addScaledVector(vAxis, Math.round(v0/grid)*grid-v0);
  W.sun.position.copy(tgt).addScaledVector(W.sunDir, 70);
  // falling mid span
  const ms = W.midSpan;
  if (ms && ms.userData.falling && !ms.userData.done) {
    const ud = ms.userData;
    ud.vy -= 19 * dt;
    ms.position.y += ud.vy * dt;
    ms.rotation.x += ud.av * dt;
    ms.rotation.z += ud.az * dt;
    if (ms.position.y < gorge.iceY + 3) {
      ms.position.y = gorge.iceY + 3; ud.done = true;
      if (G.onSpanLanded) G.onSpanLanded();
    }
  }
}

export function onResize() {
  const r = G.renderer; if (!r) return;
  G.camera.aspect = innerWidth / innerHeight; G.camera.updateProjectionMatrix();
  if (W.snow) W.snow.material.uniforms.uPx.value = G.sceneTarget?.height ?? r.domElement.height; // gl_PointSize is in buffer pixels
}
