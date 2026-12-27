import { fitDisplay } from './pacing.js';
import { airMass } from './whiteout.js';
import { WorldScene } from './active-groups.js';
import { makePost14, SPAN_DISTANCE, triples } from './track14.js';
import { G, THREE, mulberry32, clamp, smooth, damp } from './core.js';
import { lunarAtlas } from './polar-light.js';
import { alpineBackdrop } from './alpine.js';
import { Builder, mat4, gable, labelTex } from './geom.js';
import { M, TX, stdMat } from './mats.js';
import { gorge } from './physics.js';
import { IN, GLSL as IN_GLSL, indoorClip, indoorAt } from './indoor.js';
import { cloudLattice, fieldGradient, polarSky } from './atmosphere.js';
import { configureLights } from './sunlight.js';
import { drawWires } from './wire-batch.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { shadeTrackSnow,saplings } from './track-snow.js';
import { initTrees, trackCell, trackForest } from './trees.js';

export const W = { chunks: new Map(), L: 80, fogTarget: 0.0115, fogDensity: 0.0115 };

export const QUALITY = {
  low: { name: 'low', dpr: 0.85, aa: false, shadows: false, shadowSize: 1024, snow: 2500, msaa: 0, ao: false, bloom: false },
  medium: { name: 'medium', dpr: 1, aa: false, shadows: true, shadowSize: 1024, snow: 6000, msaa: 2, ao: true, bloom: true },
  high: { name: 'high', dpr: 1.5, aa: false, shadows: true, shadowSize: 2048, snow: 9000, msaa: 4, ao: true, bloom: true },
};

export function createRenderer(canvas, Q) {
  configureLights();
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

  const scene = new WorldScene();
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
    uniforms: { uShift:{value:new THREE.Vector2()},lattice:{value:cloudLattice()},lunar:{value:lunarAtlas()},uDawn:{value:0},uStormSky:{value:0}, top: { value: new THREE.Color(0x39516e) }, bot: { value: W.fogColor.clone() }, sunDir: { value: new THREE.Vector3(.63, .36, -.84).normalize() }, uT: { value: 0 }, uFog: { value: 1 }, uPolar: { value: .32 }, uNight:{value:0} },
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
  sc.updateProjectionMatrix();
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
  W.crystals={value:1};
  // Snowfield: one albedo value reads as a white void, so the shader adds what real snow has at walking scale:
  // soft drifts (tens of metres), wind-stretched sastrugi bands, and their slopes tilting the normal so the overcast sun
  // and the blue sky fill split them into lit and shaded sides; plus view-dependent glitter up close.
  snow.onBeforeCompile = (sh) => {
    sh.uniforms.crystals=W.crystals;
    sh.uniforms.snowSun={value:W.sunDir};
    sh.uniforms.snowField=W.sky.material.uniforms.lattice;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLP = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vLP;
uniform float crystals;
uniform vec3 snowSun;
uniform sampler2D snowField;
${fieldGradient}
vec3 snowMacro(vec2 p,float footprint){
  const mat2 wind=mat2(.94,-.342,.342,.94);
  vec3 a=fieldSlope(snowField,p*.035), b=fieldSlope(snowField,p*.11+3.1);
  // Bend shorter ripples along the shelves of the long drifts. Account
  // for that bend in the gradient too, so that the lit side follows it.
  vec2 uv=wind*p;
  uv.x+=2.86*a.x+1.87*b.x;
  vec3 c=fieldSlope(snowField,uv*vec2(.42,.065)+7.7);
  vec3 d=fieldSlope(snowField,uv*vec2(1.62,.21)+3.32);
  float fine=.029*(1.-smoothstep(.085,.41,footprint));
  vec2 slope=c.yz*vec2(.42,.065)*.275+d.yz*vec2(1.62,.21)*fine;
  vec2 grad=a.yz*(.445+2.86*slope.x)*.035+b.yz*(.28+1.87*slope.x)*.11;
  return vec3(.445*a.x+.28*b.x+.275*c.x+fine*(d.x-.5),grad+slope*wind); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
float snowPixel=length(fwidth(vLP.xz));
vec3 field=snowMacro(vLP.xz,snowPixel);
float sM=field.x;
diffuseColor.rgb *= .83 + (sM-.5)*.31;
diffuseColor.rgb *= mix(vec3(.86,.935,1.025),vec3(1.02,1.01,1.),smoothstep(.21,.68,sM));`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor=max(roughnessFactor,.71-.077*sM);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ float fade=1.-smoothstep(19.,94.,length(vViewPosition));
  normal=mix(normal,nonPerturbedNormal,.18+.43*smoothstep(.035,.205,snowPixel));
  normal=normalize(normal+mat3(viewMatrix)*vec3(-field.y,0.,-field.z)*2.64*fade); }`)
      .replace('#include <tonemapping_fragment>', `
// A crystal belongs to the terrain, not to a quantized viewing direction.
// Feather its response as it falls below one pixel or streaks past the eye.
vec2 cells=vLP.xz*30.;
float grain=texelFetch(snowField,ivec2(floor(cells))&ivec2(511),0).r;
float sparkle=smoothstep(.992,1.,grain)*(1.-smoothstep(.06,.47,length(fract(cells)-.5)));
sparkle*=(1.-smoothstep(.009,.033,snowPixel))*smoothstep(.013,.14,reflectedLight.directDiffuse.g);
vec3 look=normalize(vViewPosition)*mat3(viewMatrix);
float flash=smoothstep(.13,.91,dot(look,snowSun*vec3(-1.,1.,-1.)));
gl_FragColor.rgb+=vec3(.94,.975,1.)*sparkle*(.07+.31*flash)*crystals;
#include <tonemapping_fragment>`);
  };
  snow.customProgramCacheKey = () => 'snowfield4';
  W.mat = {
    snow,
    bed: M.gravel,
    sleeper: stdMat(TX.wood, { color: 0x6e5e4e }),
    rail: stdMat(TX.steel, { color: 0xc8c8c8, env: 1.4 }),
    tree: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, envMapIntensity: 0.6 }),
    pole: M.wood,
    rock: M.rock,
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
  W.mtn=alpineBackdrop(W); G.scene.add(W.mtn);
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
    name:'Snowfall',
    uniforms: { uOffset: { value: new THREE.Vector3() }, uSway: { value: 0 }, uCam: { value: new THREE.Vector3() }, uBox: { value: box }, uSize: { value: 0.078 }, uStorm:{value:0},uVelocity:{value:new THREE.Vector3()}, uPx: { value: G.renderer?.domElement?.height ?? innerHeight }, uAlpha: { value: 0.9 }, ...IN.u },
    vertexShader: `
      uniform vec3 uOffset; uniform vec3 uCam; uniform vec3 uBox; uniform float uSize; uniform float uPx, uSway;
      attribute float aRnd; varying float vA; varying vec3 vSweep; uniform vec3 uVelocity;uniform float uStorm;${IN_GLSL}
      void main(){
        vec3 p = position + uOffset;
        p.x += sin(aRnd*61.0 + uSway)*0.7;
        vec3 relative = mod(p - uCam + uBox*0.5, uBox) - uBox*0.5;
        p = relative + uCam;
        vec4 mv = modelViewMatrix * vec4(p,1.0);
        gl_Position = projectionMatrix * mv;
        float dist = -mv.z;
        float size = uSize*uPx*(.45+aRnd)/max(dist,.3);
        vec2 motion=(mat3(viewMatrix)*uVelocity).xy;
        float velocity=length(motion);
        float line=1.+(.22+uStorm)*smoothstep(2.,13.,velocity)*(.9+.87*aRnd);
        vSweep=vec3(motion/max(.03,velocity),line);
        if(velocity<.03)vSweep.xy=vec2(1.,0.);
        gl_PointSize=clamp(size*line,1.6,max(1.6,uPx*.027));
        // Fade at all wrap planes, including the closer ceiling and sides.
        // Spread subpixel flakes while preserving their integrated opacity.
        vec2 edge=abs(relative.xy)/uBox.xy;
        float coverage=min(1.,size*line/gl_PointSize)/sqrt(line);
        vA=coverage*coverage*(1.-smoothstep(.43,.5,max(edge.x,edge.y)))
          *(1.-smoothstep(uBox.z*.28,uBox.z*.5,length(relative)))*smoothstep(.45,1.65,dist);
        if(vA>0. && uInN>0)vA*=1.-smoothstep(.02,.3,indoorK(p));
        if(vA<.001)gl_Position=vec4(2.,2.,2.,1.);
      }`,
    fragmentShader: `
      uniform float uAlpha,uNight; varying float vA;varying vec3 vSweep;
      void main(){
        vec2 c=gl_PointCoord-.5;
        c.y=-c.y;
        vec2 oriented=vec2(dot(c,vSweep.xy),dot(c,vec2(-vSweep.y,vSweep.x))*vSweep.z);
        float a=(1.-smoothstep(.05,.5,length(oriented*vec2(.94,1.13))))*vA*uAlpha;
        if(a<.005)discard;
        gl_FragColor=vec4(mix(vec3(.84,.9,.97),vec3(.21,.32,.46),uNight),a);
      }`,
  });
  mat.uniforms.uNight=W.sky.material.uniforms.uNight;
  W.snow = new THREE.Points(geo, mat);
  W.snow.frustumCulled = false;
  W.snowOffset = new THREE.Vector3();
  W.snowWind = new THREE.Vector3(-2.2, -3.2, 0);
  G.scene.add(W.snow);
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
    sh.uniforms.whiteout=W.snow.material.uniforms.uStorm;
    sh.vertexShader='attribute vec3 root;uniform vec2 flow;uniform float whiteout;varying float wake;\n'+sh.vertexShader
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        vec2 size=vec2(88.,104.);
        vec2 centre=mod(root.xy+flow*vec2(root.z,1.)-cameraPosition.xz+size*.5,size)-size*.5;
        transformed.xz+=centre+cameraPosition.xz;
        transformed.y*=1.+whiteout*(.7+root.z);
        wake=(1.-smoothstep(30.,42.,length(centre)))*smoothstep(1.5,7.,distance(transformed.xz,cameraPosition.xz));`);
    sh.fragmentShader='varying float wake;\n'+sh.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      vec2 tuft=abs(vMapUv-.5)*2.;
      diffuseColor.a*=wake*(1.-smoothstep(.46,.98,max(tuft.x,tuft.y)))*.64;`);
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
const groundX = [...shoulderX, ...Array.from({ length: 15 }, (_, i) => 20 + i*4), ...Array.from({ length: 16 }, (_, i) => 100 + i*20)];
const groundColumns = [...groundX.map(x => -x).reverse(), 0, ...groundX];
function groundGeo(d0, d1) {
  const coarse = Math.max(1, Math.round((d1 - d0) / 10));
  const xyz = [], uv = [], idx = [];
  let prev = 0, n = 0;
  for (const x of groundColumns) {
    const a = Math.abs(x), m = a >= 4 && a <= 11 ? 4 * coarse : a <= 80 ? 2 * coarse : coarse;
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
// A distant halt has over 150 separate building parts. Advance one short
// section per frame behind the fog, and always finish it before rendering
// the cell. Initial loads and checkpoint jumps still get complete scenery.
const pendingBuildings=new WeakMap();
function advanceBuilding(grp,complete){
  const job=pendingBuildings.get(grp);
  if(!job)return;
  do{
    if(job.next().done){pendingBuildings.delete(grp);return;}
  }while(complete);
}

function* trackside(grp, d0, halt) {
  const b = new Builder(), H = (x, d) => hill(x, d);
  if (!TSM) TSM = { ...M, glass: new THREE.MeshStandardMaterial({ color: 0x1a2226, roughness: 0.08, metalness: 0.6, envMapIntensity: 1.5 }), lampOff: new THREE.MeshStandardMaterial({ color: 0xd8d2c0, emissive: 0xffd9a0, emissiveIntensity: 0.3, roughness: 0.4 }) };
  if (halt) {
    // low platform with a white edge, four lamp posts, two benches
    const da = d0 + 20, db = d0 + 56;
    b.box(2.9, 0.0, -db, 5.8, 0.48, -da, 'concrete', 0x8e8a82); b.box(2.9, 0.48, -db, 3.2, 0.51, -da, 'pWhite', 0xd8d4c8);
    b.box(3.0, 0.5, -db + 0.2, 5.7, 0.56, -da - 0.2, 'snow', 0xffffff);
    for (let d = da + 4; d < db; d += 9) { b.cyl(5.3, 2.6, -d, 0.06, 0.08, 4.2, 'pGrey', 0x5a5e5a, 0, 0, 0, 8); b.boxC(4.9, 4.65, -d, 0.8, 0.08, 0.08, 'pGrey', 0x5a5e5a); b.boxC(4.5, 4.55, -d, 0.3, 0.14, 0.3, 'lampOff', 0); }
    for (const d of [da + 9, db - 13]) { b.boxC(5.2, 0.95, -d, 0.45, 0.06, 1.8, 'wood', 0x6e5a42); b.boxC(5.42, 1.25, -d, 0.06, 0.5, 1.8, 'wood', 0x6e5a42); for (const e of [-0.75, 0.75]) b.boxC(5.2, 0.72, -d + e, 0.4, 0.45, 0.06, 'steel', 0x333333); }
    yield;
    // station house: plastered and painted, white trim, gabled iron roof along the line, chimney, two doors, windows
    const x0 = 8, x1 = 14.5, dc = d0 + 38, hl = 5.5, g = Math.min(H(x0, dc), H(x1, dc), H(x0, dc - hl), H(x1, dc + hl)) - 0.2, h = 3.6;
    b.box(x0, g, -dc - hl, x1, g + h, -dc + hl, 'pWhite', 0xd9bf86);                                                     // limewashed ochre
    b.box(x0 - 0.06, g - 0.05, -dc - hl - 0.06, x1 + 0.06, g + 0.55, -dc + hl + 0.06, 'concrete', 0x8a7a62);                 // plinth
    b.box(x0 - 0.08, g + h - 0.25, -dc - hl - 0.08, x1 + 0.08, g + h, -dc + hl + 0.08, 'pWhite', 0xe8e2d4);              // cornice
    for (const dz of [-hl, hl]) for (const xx of [x0, x1]) b.boxC(xx, g + h / 2, -dc + dz, 0.3, h, 0.3, 'pWhite', 0xe8e2d4); // corner pilasters
    gable(b, (x0 + x1) / 2, g + h, -dc, x1 - x0, hl * 2, 1.6, 'pWhite', 0xd9bf86, false);
    b.box(11.6, g + h + 0.8, -dc - 2.4, 12.2, g + h + 2.6, -dc - 1.8, 'concrete', 0x7a4a3a);
    yield;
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
    sign.userData.stationLabel=true;
    yield;
    // a picket fence along the back, a woodpile, a water barrel
    for (let d = dc - 14,i=0; d < dc + 14; d += 0.35) {
      b.boxC(17.5, H(17.5, d) + 0.55, -d, 0.06, 1.1, 0.1, 'wood', 0x5e4e3c);
      if(++i%16===0)yield;
    }
    for (const y of [0.35, 0.85]) b.box(17.45, H(17.5, dc) + y, -dc - 14, 17.55, H(17.5, dc) + y + 0.08, -dc + 14, 'wood', 0x5e4e3c);
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 7 - i; j++) b.cyl(15.6, H(15.6, dc + 6) + 0.12 + i * 0.19, -(dc + 6.2 - j * 0.22 - i * 0.11), 0.11, 0.11, 1.1, 'wood', 0x6a5238, 0, 0, Math.PI / 2, 8);
      yield;
    }
    b.cyl(14.9, H(14.9, dc - 4) + 0.45, -dc + 4, 0.32, 0.32, 0.9, 'pRust', 0xffffff, 0, 0, 0, 12);
  } else {
    // linesman's hut: log walls, gabled roof across the line, a stovepipe, a door toward the track, a little porch
    const dc = d0 + 50, x0 = 6.5, x1 = 9.7, g = Math.min(H(x0, dc - 1.8), H(x1, dc + 1.8)) - 0.15, h = 2.5;
    b.box(x0, g, -dc - 1.8, x1, g + h, -dc + 1.8, 'wood', 0x5e4a36);
    for (let y = g + 0.12; y < g + h; y += 0.22) for (const xx of [x0 - 0.03, x1 + 0.03]) b.boxC(xx, y, -dc, 0.06, 0.05, 3.85, 'wood', 0x4e3c2c);
    yield;
    gable(b, (x0 + x1) / 2, g + h, -dc, x1 - x0, 3.6, 1.1, 'wood', 0x5e4a36, true);
    b.boxC(x0 - 0.045, g + 1.0, -dc + 0.5, 0.12, 2.0, 0.85, 'wood', 0x3e3024); b.boxC(x0 - 0.10, g + 1.55, -dc - 0.9, 0.04, 0.6, 0.6, 'glass', 0);
    b.boxC(x0 - 0.045, g + 1.55, -dc - 0.9, 0.10, 0.72, 0.72, 'pWhite', 0xe0dcd0);
    b.cyl(9.0, g + h + 1.1, -dc - 1.0, 0.07, 0.07, 1.8, 'steel', 0x2e2e2c, 0, 0, 0, 8);
    b.boxC(5.9, g + 0.12, -dc + 0.5, 1.1, 0.12, 1.4, 'wood', 0x6a5640);
  }
  yield;
  b.build(TSM, grp, { cast: true });
}

function buildChunk(k,defer=false) {
  const L = W.L, d0 = k * L, d1 = d0 + L;
  const grp = new THREE.Group();
  const r = mulberry32(1000 + k * 7919);
  const gA = gorge.active ? gorge.D : 1e12, gB = gorge.active ? gorge.D + gorge.W : -1e12;
  const inG = (d, pad = 0) => d > gA - pad && d < gB + pad;
  // ground pieces (clip around gorge)
  const pieces = [];
  if (d1 <= gA || d0 >= gB) pieces.push([d0, d1]);
  else { if (d0 < gA) pieces.push([d0, gA]); if (d1 > gB) pieces.push([gB, d1]); }
  const fields=[];
  for (const [a, b] of pieces) {
    const m = new THREE.Mesh(groundGeo(a, b), W.mat.snow);
    fields.push(m);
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
  if (halt || hut) {
    pendingBuildings.set(grp,trackside(grp,d0,halt));
    if(!defer)advanceBuilding(grp,true);
  }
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
  saplings(trees,k,d0,d1,hill,(x,d)=>inG(d,4)||clear(x,d));
  grp.userData.forest=trackCell(trees,scrub,rocks,W.geo);
  // telegraph poles + wires
  const pb = new Builder();
  const wires = [];
  const poleD = [];
  for (let d = Math.ceil(d0 / 45) * 45; d < d1; d += 45) if (!inG(d, 2)) poleD.push(d);
  if(fields.length){
    const local=grp.userData.shelter=shadeTrackSnow(W.mat.snow,d0,d1,trees,rocks,poleD,halt,hut);
    for(const m of fields){m.material=local.material;m.userData.snowSurface=true;}
  }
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
  if(wires.length)drawWires(grp,wires,.018);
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
  const shelter=g.userData.shelter;
  if(shelter){shelter.tex.dispose();shelter.material.dispose();}
  // Chunk instances own their matrix buffers but share the underlying spruce, sleeper and rock meshes.
  const shared = new Set(Object.values(W.geo));
  pendingBuildings.delete(g);
  g.traverse(o => {
    if(o.userData.stationLabel){o.material.map.dispose();o.material.dispose();}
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
    const c = buildChunk(k,!force);
    W.root.add(c); W.chunks.set(k, c); built++;
  }
  const eye = G.camera.position, z = eye.z-G.s;
  for (const [k,c] of W.chunks) {
    c.visible = Math.abs((k+.5)*L + z) < reach + L*.5 + 14;
    advanceBuilding(c,force||c.visible);
    if (c.visible) c.userData.forest.refresh(eye.x,z);
  }
}

// ---------- gorge & bridge ----------
export function clearGorge() {
  if (W.gorgeGroup) { W.root.remove(W.gorgeGroup); disposeGroup(W.gorgeGroup); }
  W.gorgeGroup=W.midSpan=W.ice=null;
  if(W.post14)W.post14.group.visible=false;
}
export function buildGorge() {
  clearGorge();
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
  const gust=airMass(dt,W.snowWind);
  const storm=G.sortie?0:G.storm;
  G.scene.fog.density=W.fogDensity+(G.lvl===5?.0046:.0015)*storm;
  // snow
  const cam = G.camera;
  // A long swell and shorter gusts. Snow is integrated in the train frame.
  W.crystals.value=1-.84*smooth(Math.abs(G.v)/13);
  W.snowOffset.x+=G.crosswind*dt;
  W.snow.material.uniforms.uAlpha.value=.47+.28*gust+.32*storm;
  W.snow.material.uniforms.uStorm.value=storm;
  W.snow.material.uniforms.uVelocity.value.set(G.crosswind,W.snowWind.y,W.snowWind.z+G.v);
  W.snowOffset.y += W.snowWind.y * dt;
  W.snowOffset.z += (G.v + W.snowWind.z) * dt;
  W.snowOffset.x %= 70; W.snowOffset.y %= 36; W.snowOffset.z %= 110;
  const u = W.snow.material.uniforms;
  // The falling volume wraps every 36 m. Its lateral oscillation has a
  // different period, so it must never jump when the volume wraps.
  u.uSway.value=(u.uSway.value+W.snowWind.y*.21*dt)%(2*Math.PI);
  u.uOffset.value.copy(W.snowOffset);
  W.sky.material.uniforms.uT.value += dt;
  const fogK = clamp((W.fogDensity - 0.003) / 0.009, 0, 1);
  const night=G.north?.night ?? G.survival?.night ?? G.coldRoad?.night ?? 0;
  const sky=W.sky.material.uniforms;
  sky.uNight.value=night;
  if(sky.uDawn)sky.uDawn.value=G.survival?.sunrise?.air??0;
  if(sky.uStormSky)sky.uStormSky.value=storm||0;
  W.sky.material.uniforms.uPolar.value = G.state === 'cine' || G.state === 'end' ? 0 : G.lvl === 3 ? .94 : G.lvl === 5 ? .55 : .32;
  W.sky.material.uniforms.uFog.value = 0.55 + fogK * 0.45;
  if(W.mtn) {
    const range=W.mtn.material.uniforms;
    range.vis.value=.86-fogK*.33;
    range.night.value=Math.max(night,1-smooth((W.fogColor.g-.055)/.19));
  }
  if (W.drift) for (const d of W.drift) {
    const flow=d.userData.flow;
    flow.x+=dt*G.crosswind*.77;flow.y+=dt*(G.v+W.snowWind.z+.42);
    d.material.opacity=(.25+fogK*.14+.42*storm)*(G.north ? .55 : 1);
    d.material.color.set(G.north?0x9caec3:G.survival?0xbad2ee:0xdce7f3);
  }
  IN.cam = IN.boxes.length ? indoorAt(cam.position) : 0;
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
