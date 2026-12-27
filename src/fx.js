import { G, THREE, clamp, mulberry32 } from './core.js';
import { groundY } from './physics.js';
import { initBlood, updateBlood, clearBlood, BLOOD } from './blood.js';
import { Streaks } from './streaks.js';
import { plumeMap } from './plume.js';
import { BattleClouds } from './combustion.js';
import { firelight } from './firelight.js';
import { snowTraces } from './snow-traces.js';
import { indoorAt } from './indoor.js';

// Effects have their own random stream. Particle counts never steer AI, aim or recoil.
const random=mulberry32(731347);
const rr=(a,b)=>a+(b-a)*random();

const uWind=t=>Math.min(1,t*1.8);
// Billboard particle pool rendered as one instanced quad mesh.
class Pool {
  constructor(cap, blending, tex) {
    this.cap = cap; this.n = 0;
    this.p = new Float32Array(cap * 3); this.v = new Float32Array(cap * 3);
    this.life = new Float32Array(cap); this.max = new Float32Array(cap);
    this.s0 = new Float32Array(cap); this.s1 = new Float32Array(cap);
    this.col = new Float32Array(cap * 3); this.a0 = new Float32Array(cap);
    this.grav = new Float32Array(cap); this.drag = new Float32Array(cap); this.wind = new Float32Array(cap);
    this.rot = new Float32Array(cap); this.rv = new Float32Array(cap); this.fadeIn = new Float32Array(cap);
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    this.iPos = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.iCol = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.iSR = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.iFlow = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.heat = new Float32Array(cap); this.stretch = new Float32Array(cap);
    this.hot = blending === THREE.AdditiveBlending;
    geo.setAttribute('iPos', this.iPos); geo.setAttribute('iCol', this.iCol); geo.setAttribute('iSR', this.iSR);
    geo.setAttribute('iFlow',this.iFlow);
    geo.instanceCount = 0;
    this.upload=[this.iPos,this.iCol,this.iSR,this.iFlow];
    this.fields=[this.life,this.max,this.s0,this.s1,this.a0,this.grav,this.drag,this.wind,this.rot,this.rv,this.fadeIn,this.heat,this.stretch];
    this.vectors=[this.p,this.v,this.col];
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthTest:false, depthWrite: false, blending,
      defines:this.hot?{RADIANT:1}:{},
      uniforms: {
        map:{value:tex},fogK:{value:.01},ambient:{value:new THREE.Vector3(1,1,1)},
        sceneDepth:{value:null},projectionInv:{value:G.camera.projectionMatrixInverse},
        source:{value:Array.from({length:3},()=>new THREE.Vector4())},
      },
      vertexShader: `
        attribute vec3 iPos;
        attribute vec4 iCol,iSR,iFlow;
        uniform float fogK;
        uniform vec3 ambient;
        uniform vec4 source[3];
        varying vec4 vCol;
        varying vec2 vUv,state,vDepth;
        void main(){
          vUv=uv;
          state=iSR.zw;
          vCol=iCol;
          vec4 mvPosition=viewMatrix*vec4(iPos,1.);
          float depth=-mvPosition.z;
          vDepth=vec2(depth,1./max(.021,.61*iSR.x));
          // Dissolve before a passing billboard can fill the camera.
          vCol.a*=smoothstep(.055,max(.25,.53*iSR.x),depth)*exp(-depth*depth*fogK*fogK);
          #ifndef RADIANT
            // One scattering estimate per vertex rather than per transparent pixel.
            float spill=0.;
            for(int j=0;j<3;++j){
              vec3 delta=iPos-source[j].xyz;
              spill+=source[j].w/(1.+dot(delta,delta));
            }
            float afterglow=iSR.z*max(0.,1.-5.*iSR.w);
            vCol.rgb=iCol.rgb*ambient+vec3(1.,.37,.098)*(min(.57,spill*.011)+afterglow);
          #endif
          if(iFlow.w>0.){
            vec3 motion=mat3(viewMatrix)*iFlow.xyz;
            vec2 dir=motion.xy+mvPosition.xy*motion.z/max(depth,.01);
            float len=length(dir);
            vec2 axis=len>.001?dir/len:vec2(1.,0.);
            float trail=min(iSR.x*3.12,len*iFlow.w);
            mvPosition.xy+=axis*((position.x-.42)*trail+position.x*iSR.x)
                          +vec2(-axis.y,axis.x)*position.y*iSR.x;
            if(iSR.y>3.14) vUv.y=1.-vUv.y;
          }else{
            float c=cos(iSR.y), s=sin(iSR.y);
            mvPosition.xy+=mat2(c,s,-s,c)*position.xy*iSR.x;
          }
          gl_Position=vCol.a<.001 ? vec4(2.,2.,2.,1.) : projectionMatrix*mvPosition;
        }`,
      fragmentShader: `
        uniform sampler2D map,sceneDepth;
        uniform mat4 projectionInv;
        varying vec4 vCol;
        varying vec2 vUv,state,vDepth;
        void main(){
          vec2 p=vUv*2.-1.;
          float z=texelFetch(sceneDepth,ivec2(gl_FragCoord.xy),0).x;
          float surface=1./(projectionInv[2][3]*(z*2.-1.)+projectionInv[3][3]);
          float alpha=vCol.a*smoothstep(.0,1.,(surface-vDepth.x)*vDepth.y);
          #ifdef RADIANT
            if(state.x<=0.){
              float body=max(0.,1.-dot(p,p));
              gl_FragColor=vec4(vCol.rgb*3.,alpha*body*body*body);
            } else {
              vec4 billow=texture2D(map,vUv);
              vec2 flow=texture2D(map,vUv*1.43+vec2(.17,.53)*state.y).rg;
              float fuel=.69-state.y*.86+(billow.r-.5)*1.04+(flow.x-.5)*.88+(flow.y-.5)*.51;
              float hot=smoothstep(.19,.98,fuel);
              float front=billow.a*smoothstep(-.06,.48,fuel);
              vec3 col=mix(vec3(.86,.069,.004),vCol.rgb*2.27,hot);
              gl_FragColor=vec4(col*(.38+1.46*hot)*state.x,alpha*front);
            }
          #else
            vec4 t=texture2D(map,vUv);
            gl_FragColor=vec4(vCol.rgb*(t.b*1.33),alpha*t.a);
          #endif
        }`,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = blending === THREE.AdditiveBlending ? 3 : 2;
    this.geo = geo;
  }
  spawn(x, y, z, vx, vy, vz, o) {
    let i = this.n;
    if (i >= this.cap) { i = (random() * this.cap) | 0; } else this.n++;
    this.p[i * 3] = x; this.p[i * 3 + 1] = y; this.p[i * 3 + 2] = z;
    this.v[i * 3] = vx; this.v[i * 3 + 1] = vy; this.v[i * 3 + 2] = vz;
    this.life[i] = 0; this.max[i] = o.life || 1;
    this.s0[i] = o.size || 0.3; this.s1[i] = o.size1 ?? (o.size || 0.3) * (o.grow || 1);
    const c = o.c || [1, 1, 1];
    this.col[i * 3] = c[0]; this.col[i * 3 + 1] = c[1]; this.col[i * 3 + 2] = c[2];
    this.a0[i] = o.alpha ?? 1; this.grav[i] = o.grav || 0; this.drag[i] = o.drag ?? 0.5; this.wind[i] = o.wind || 0;
    this.rot[i]=o.rotation??random()*6.28;
    this.rv[i]=o.stretch ? 0 : o.rv??rr(-.75,.75);
    this.fadeIn[i]=o.fadeIn||0;
    this.heat[i]=o.heat??(this.hot&&o.size>.48&&o.life>.21 ? 1 : 0);
    this.stretch[i]=o.stretch||0;
  }
  update(dt) {
    let n = this.n;
    if(!n) return;
    const u=this.mesh.material.uniforms;
    u.fogK.value=G.scene.fog?.density??0;
    if(!this.hot){
      const daylight=clamp((G.sunI??1.6)/1.95,0,1);
      u.ambient.value.set(.34+.63*daylight,.39+.59*daylight,.46+.54*daylight);
      for(let k=0;k<3;k++) {
        const l=FX.lights[k].l,p=l.position;
        u.source.value[k].set(p.x,p.y,p.z,l.intensity);
      }
    }
    const ip = this.iPos.array, ic = this.iCol.array, is = this.iSR.array;
    for (let i = 0; i < n; i++) {
      this.life[i] += dt;
      if (this.life[i] >= this.max[i]) { // swap-remove
        n--; this.copy(n, i); i--; continue;
      }
      const k = i * 3, dr = Math.max(0, 1 - this.drag[i] * dt);
      this.v[k] *= dr; this.v[k + 1] = this.v[k + 1] * dr - this.grav[i] * dt; this.v[k + 2] *= dr;
      this.p[k]+=(this.v[k]+(G.crosswind||0)*this.wind[i]*.26*uWind(this.life[i]))*dt; this.p[k + 1] += this.v[k + 1] * dt; this.p[k + 2] += (this.v[k + 2] + G.v * this.wind[i]) * dt;
      this.rot[i] += this.rv[i] * dt;
      const u = this.life[i] / this.max[i];
      let a = this.a0[i] * (1 - u) * (1 - u * 0.3);
      if (this.fadeIn[i] > 0) a *= clamp(this.life[i] / this.fadeIn[i], 0, 1);
      ip[k] = this.p[k]; ip[k + 1] = this.p[k + 1]; ip[k + 2] = this.p[k + 2];
      ic[i * 4] = this.col[k]; ic[i * 4 + 1] = this.col[k + 1]; ic[i * 4 + 2] = this.col[k + 2]; ic[i * 4 + 3] = a;
      is[i*4]=this.s0[i]+(this.s1[i]-this.s0[i])*Math.sqrt(u);
      is[i*4+1]=this.rot[i]; is[i*4+2]=this.heat[i]; is[i*4+3]=u;
      this.iFlow.setXYZW(i,this.v[k],this.v[k+1],this.v[k+2],Math.min(this.life[i],this.stretch[i]));
    }
    this.n = n;
    this.geo.instanceCount = n;
    if(n) for(const attr of this.upload) {
      attr.clearUpdateRanges();
      attr.addUpdateRange(0,n*attr.itemSize);
      attr.needsUpdate=true;
    }
  }
  copy(src, dst) {
    if (src === dst) return;
    for (const arr of this.vectors) { arr[dst * 3] = arr[src * 3]; arr[dst * 3 + 1] = arr[src * 3 + 1]; arr[dst * 3 + 2] = arr[src * 3 + 2]; }
    for (const arr of this.fields) arr[dst] = arr[src];
  }
  clear() { this.n = 0; this.geo.instanceCount = 0; }
}

const hex = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };

const ND = 320; // bullet holes kept
// A single 4×2 atlas for punctures, chipped material and ground scars.
function holeAtlas() {
  const S = 128, c = document.createElement('canvas'); c.width=S*4; c.height=S*2; const g = c.getContext('2d');
  let q = 9; const r = () => (q = (q * 16807) % 2147483647) / 2147483647;
  const cell = (ix, iy, fn) => { g.save(); g.translate(ix * S + S / 2, (1 - iy) * S + S / 2); fn(); g.restore(); };
  const blob = (rad, col, n = 14, jag = 0.35) => { g.fillStyle = col; g.beginPath(); for (let i = 0; i <= n; i++) { const a = i / n * 6.283, rr2 = rad * (1 - jag / 2 + r() * jag); g.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2); } g.fill(); };
  const splinters=(count,start,end,color,scale=1)=>{
    g.fillStyle=color;
    for(let i=0;i<count;i++){
      const a=r()*Math.PI*2,t=start+r()*(end-start),length=scale*(r()*10+2);
      g.save(); g.rotate(a); g.beginPath(); g.moveTo(t,-scale); g.lineTo(t+length,r()*scale*3);
      g.lineTo(t+1.4,scale*(r()+.5)); g.fill(); g.restore();
    }
  };
  cell(0, 0, () => { // metal: punched hole, bright torn rim, scorched ring
    const gr = g.createRadialGradient(0, 0, 4, 0, 0, 40); gr.addColorStop(0, 'rgba(20,18,16,0.85)'); gr.addColorStop(0.5, 'rgba(40,34,28,0.35)'); gr.addColorStop(1, 'rgba(40,34,28,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 40, 0, 7); g.fill();
    splinters(34,10,29,'rgba(24,19,14,.64)');
    splinters(21,11,17,'rgba(204,197,185,.53)',.74);
    blob(16,'#999389',16,.6); blob(12,'#e9e6dc',11,.24); blob(10,'#100d0b',10,.25);
    g.translate(.5,2); blob(8,'#030201',9,.31);
  });
  cell(1, 0, () => { // concrete: pale dust halo, rough crater with chipped edge, dark core
    const gr = g.createRadialGradient(0, 0, 10, 0, 0, 60); gr.addColorStop(0, 'rgba(200,196,188,0.55)'); gr.addColorStop(1, 'rgba(200,196,188,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 60, 0, 7); g.fill();
    splinters(19,20,40,'rgba(38,33,28,.8)',1.2);
    splinters(25,20,41,'rgba(237,228,206,.74)',.93);
    blob(30, 'rgba(120,116,110,0.95)', 18, 0.55); blob(20, 'rgba(85,82,78,1)', 14, 0.5); blob(9, 'rgba(25,23,22,1)', 10, 0.4);
    for (let i = 0; i < 9; i++) { const a = r() * 6.28, d = 24 + r() * 22; g.fillStyle = 'rgba(110,106,100,0.8)'; g.beginPath(); g.arc(Math.cos(a) * d, Math.sin(a) * d, 1.5 + r() * 3, 0, 7); g.fill(); }
  });
  cell(0, 1, () => { // wood: splintered hole, pale fibres torn along the grain (x)
    blob(22, 'rgba(205,170,120,0.9)', 16, 0.6);
    for (let i = 0; i < 10; i++) { g.strokeStyle = `rgba(${215 + r() * 30},${180 + r() * 30},${125 + r() * 30},0.95)`; g.lineWidth = 2 + r() * 2; const y = (r() - 0.5) * 22, l = 18 + r() * 26, sx = r() < 0.5 ? -1 : 1; g.beginPath(); g.moveTo(sx * 6, y); g.lineTo(sx * l, y + (r() - 0.5) * 6); g.stroke(); }
    blob(10, 'rgba(18,12,8,1)', 10, 0.4);
  });
  cell(1, 1, () => { // rock: chipped light scar, no hole
    splinters(19,17,33,'rgba(53,43,39,.87)',1.54);
    blob(26, 'rgba(150,146,140,0.85)', 16, 0.6); blob(14, 'rgba(110,106,100,0.9)', 12, 0.5); blob(6, 'rgba(50,48,46,0.9)', 8, 0.4);
  });
  cell(2,0,()=>{
    splinters(38,11,36,'rgba(218,232,255,.55)',1.48);
    blob(29,'rgba(228,237,244,.79)',25,.54);
    blob(20,'rgba(95,124,152,.91)',21,.5);
    g.translate(-2.5,2);
    blob(14,'#36516b',14,.58); blob(9,'#182634',11,.31);
  });
  cell(2,1,()=>{
    splinters(55,7,41,'rgba(51,42,34,.61)',1.2);
    blob(22,'rgba(79,67,57,.84)',15,.67); blob(14,'#271f1b',14,.64);
  });
  for(let row=0;row<2;row++) cell(3,row,()=>{
    const gr=g.createRadialGradient(0,0,4,0,0,60);
    gr.addColorStop(0,'rgba(15,13,11,.9)');
    gr.addColorStop(.46,'rgba(33,28,25,.64)');
    gr.addColorStop(1,'rgba(56,52,49,0)');
    g.fillStyle=gr; g.fillRect(-60,-60,120,120);
    splinters(155,5,39,'rgba(32,27,25,.32)',1.65);
    splinters(72,15,46,row?'rgba(129,109,89,.32)':'rgba(170,196,208,.32)',.85);
    blob(20,'rgba(16,14,13,.68)',24,.72);
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
export const FX = {};
export function initFX() {
  const gas=plumeMap();
  G.renderer.initTexture(gas);
  FX.add = new Pool(1800, THREE.AdditiveBlending, gas);
  FX.alpha = new Pool(2400, THREE.NormalBlending, gas);
  FX.streaks=new Streaks();
  FX.tracerMesh=FX.streaks.mesh;
  FX.tracers=FX.streaks.rounds;
  FX.wave={p:new THREE.Vector3(),age:1,size:0,wind:0};
  FX.vapor=new THREE.Scene();
  FX.clouds=new BattleClouds();
  FX.vapor.add(FX.add.mesh, FX.alpha.mesh,FX.clouds.resolve);
  G.scene.add(FX.tracerMesh);
  // Permanent marks share one material and a rolling instance buffer.
  const dg = new THREE.PlaneGeometry(1, 1);
  FX.decalCell = new THREE.InstancedBufferAttribute(new Float32Array(ND), 1); dg.setAttribute('aCell', FX.decalCell);
  const dm = new THREE.MeshStandardMaterial({ map: holeAtlas(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, roughness: 0.95, metalness: 0 });
  dm.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aCell;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = (vMapUv + vec2(mod(aCell,4.),floor(aCell/4.))) * vec2(.25,.5);');
  };
  dm.customProgramCacheKey = () => 'decalAtlas2';
  FX.decalMesh = new THREE.InstancedMesh(dg, dm, ND);
  FX.decalMesh.frustumCulled = false; FX.decalN = 0; FX.decalCount = 0;
  FX.decalMesh.count=0;
  G.scene.add(FX.decalMesh);
  FX.snow=snowTraces();
  // Sheared, chipped fragments, with flat facets to catch the blast light.
  const bg = new THREE.BoxGeometry(1,1,1).toNonIndexed();
  const bp=bg.getAttribute('position');
  for(let i=0;i<bp.count;i++){
    const x=bp.getX(i),y=bp.getY(i),z=bp.getZ(i);
    bp.setXYZ(i,x*(1+y*.58)-.21*z,y*(1+z*.45)+.26*x,z*(1-.48*x)+y*.21);
  }
  bg.computeVertexNormals();
  FX.debrisMesh = new THREE.InstancedMesh(bg, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 }), 220);
  FX.debrisMesh.setColorAt(0, new THREE.Color(0x3a3632));
  FX.debrisMesh.frustumCulled = false; FX.debris = [];
  FX.debrisMesh.count=0;
  FX.debrisMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  FX.debrisMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
  FX.debrisMesh.castShadow = true;
  G.scene.add(FX.debrisMesh);
  // Keep a fixed number of lights in the scene to avoid shader permutations.
  FX.lights = [];
  for(let i=0;i<3;i++) {
    const l=new THREE.PointLight(0xffb060,0,18,2);
    G.scene.add(l);
    FX.lights.push({l,t:1,max:.05,I:0,wind:0});
  }
  FX.embers=firelight(FX.lights);
  initBlood(); FX.bloodPool = BLOOD.bloodPool; FX.bloodCar = BLOOD.bindCar; FX.bloodSplat = BLOOD.bloodSplat;
  G.fx = FX;
  FX.shakeCB = null;
}

const _v = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _s = new THREE.Vector3(), _z = new THREE.Vector3(0, 0, 1), _dc = new THREE.Color(0x3a3632);

function priority(pos,intensity){
  return intensity/(4+pos.distanceToSquared(G.camera.position));
}

FX.flash = (pos, color = 0xffb060, I = 30, dist = 16, dur = 0.06, wind = 0, burst = 0) => {
  const sun=G.sunI??0, exposure=clamp(1.2-(sun/1.9)*.8,.45,1);
  const strength=I*exposure;
  // A volley of distant rifles must not evict a nearby explosion.
  let best=null,least=priority(pos,strength);
  for(const L of FX.lights){
    if(L.t>=L.max){best=L;break;}
    const score=priority(L.l.position,L.l.intensity);
    if(score<=least){least=score;best=L;}
  }
  if(!best) return;
  best.l.position.copy(pos); best.l.color.set(color); best.l.distance=dist;
  best.burst=burst;best.baseY=pos.y;
  best.t=0; best.max=dur; best.wind=wind; best.I=best.l.intensity=strength;
};

FX.smoke = (pos, o = {}) => {
  const c = hex(o.color ?? 0x8a8a8a);
  FX.alpha.spawn(pos.x + rr(-0.1, 0.1), pos.y, pos.z + rr(-0.1, 0.1), (o.vx || 0) + rr(-0.4, 0.4), (o.vy ?? 0.8) + rr(-0.2, 0.3), (o.vz || 0) + rr(-0.4, 0.4),
    { life: o.life || 2, size: o.size || 0.6, grow: o.grow || 3, c, alpha: o.alpha ?? 0.45, drag: o.drag ?? 0.6, wind: o.wind ?? 1, fadeIn: 0.08, rv: rr(-0.6, 0.6) });
};

FX.muzzle = (pos,dir,scale=1,smoke=1) => {
  const k=scale*rr(.84,1.21);
  // The mounted gun and actor muzzle sockets are already in world space.
  for(let i=0;i<3;i++){
    const offset=(.036+i*.126)*k;
    FX.add.spawn(pos.x+dir.x*offset,pos.y+dir.y*offset,pos.z+dir.z*offset,dir.x*1.8,dir.y*1.8,dir.z*1.8,
      {life:.064,size:(.254-.041*i)*k,grow:1.16,c:[1,.46,.096],heat:i?1.6:0,alpha:1,drag:7,stretch:.052});
  }
  if(smoke>0) for(let i=0;i<2;i++){
    const v=rr(1.4,2.7);
    FX.alpha.spawn(pos.x,pos.y,pos.z,dir.x*v+rr(-.2,.2),dir.y*v+.34,dir.z*v,
      {life:rr(.42,.78),size:.119*k,grow:4,c:[.56,.57,.61],alpha:.22*smoke,heat:.24,drag:3,wind:.42,fadeIn:.046,stretch:.11});
  }
};

FX.tracer = (from,to,o={}) => FX.streaks.tracer(from,to,o);

const CELL = {metal:0,concrete:1,snow:2,ice:2,scorch:3,wood:4,rock:5,ore:5,gravel:6,soot:7};
FX.decal = (point, normal, size = 0.09, mat = 'metal') => {
  const i = FX.decalN; FX.decalN = (FX.decalN + 1) % ND;
  const ground=mat==='snow'||mat==='gravel'||mat==='scorch'||mat==='soot';
  _v.copy(point).addScaledVector(normal,ground ? .004 : .009);
  // Keep scars in ice coordinates, not next to the moving lorry.
  if(G.coldRoad?.riding)_v.z-=G.s;
  _q.setFromUnitVectors(_z, normal).multiply(_q2.setFromAxisAngle(_z, rr(0, 6.283)));   // each hole turned its own way
  const k = size * (mat === 'concrete'||mat==='rock'||mat==='ore' ? rr(1.6, 2.3) : rr(.98,1.28));
  _m.compose(_v, _q, _s.set(k, k, k));
  FX.decalMesh.setMatrixAt(i, _m);
  FX.decalMesh.count=FX.decalCount=Math.min(ND,FX.decalCount+1);
  FX.decalMesh.instanceMatrix.needsUpdate=true;
  FX.decalCell.array[i]=CELL[mat]??0; FX.decalCell.needsUpdate=true;
};

const groundPos=new THREE.Vector3(),groundNormal=new THREE.Vector3();
function groundScar(p,size,mat) {
  // Terrain scrolls through train-space. Only leave persistent ground
  // marks on static levels, and avoid unsupported quads over a drop.
  if(!G.groundFn||G.camera.position.distanceToSquared(p)>2800) return;
  const h=size*.44,x=p.x,z=p.z,y=groundY(x,z);
  const l=groundY(x-h,z),r=groundY(x+h,z),f=groundY(x,z-h),b=groundY(x,z+h);
  if(Math.abs(l+r-2*y)+Math.abs(f+b-2*y)>.035) return;
  groundNormal.set(l-r,2*h,f-b).normalize();
  groundPos.set(x,y,z);
  FX.decal(groundPos,groundNormal,size,mat);
}

const DEBRIS_C = { concrete: 0x8a8782, rock: 0x5a5650, wood: 0x9a7a52, metal: 0x3a3a3c, glass: 0xb8d4dc };
FX.debrisBurst = (pos, n = 6, o = {}) => {
  for (let i = 0; i < n; i++) {
    if (FX.debris.length >= 220) FX.debris.shift();
    const sp = o.speed || 8, dir = o.dir;
    const v = dir ? new THREE.Vector3(dir.x * sp * rr(0.4, 1) + rr(-0.5, 0.5) * sp, dir.y * sp * rr(0.4, 1) + rr(0.1, 0.8) * sp, dir.z * sp * rr(0.4, 1) + rr(-0.5, 0.5) * sp)
      : new THREE.Vector3(rr(-1, 1) * sp, rr(0.4, 1.2) * sp, rr(-1, 1) * sp);
    FX.debris.push({ p: pos.clone(), v, r: new THREE.Euler(rr(0, 6), rr(0, 6), 0), av: rr(-12, 12), s: rr(o.min || 0.05, o.size || 0.25), t: 0, life: o.life?o.life*rr(.83,1.16):rr(2,4), wind: o.wind ?? 0,
      c: new THREE.Color(o.color ?? DEBRIS_C[o.mat] ?? 0x3a3632).multiplyScalar(rr(0.8, 1.15)), sh: o.shape || null });
  }
};

const UP=new THREE.Vector3(0,1,0),AX=new THREE.Vector3(1,0,0);
const origin=new THREE.Vector3(),along=new THREE.Vector3(),across=new THREE.Vector3(),speed=new THREE.Vector3();
const snow=[.92,.965,1.03],gravel=[.36,.318,.276],concrete=[.54,.51,.47],wood=[.48,.34,.19];
const sparkColor=[1,.56,.15];
function detail(pos) {
  const d=G.camera.position.distanceToSquared(pos);
  return (G.quality==='low' ? .62 : G.quality==='medium' ? .83 : 1)*(d>3600 ? .44 : d>900 ? .66 : 1);
}
function fan(n,angle,r,axial) {
  return speed.copy(n).multiplyScalar(axial).addScaledVector(along,r*Math.cos(angle)).addScaledVector(across,r*Math.sin(angle));
}

// Short, directional fibres and powdered frost on winter equipment.
// No decals on the floor and no extra particle pools or draw calls.
function kitStrike(p,n,kind) {
  along.crossVectors(n,Math.abs(n.y)>.88?AX:UP).normalize();
  across.crossVectors(n,along);
  const armored=kind==='plateHit'||kind==='helmetHit';
  const k=detail(p),count=Math.max(3,Math.round(k*(armored?8:6)));
  for(let i=0;i<count;i++){
    const v=fan(n,rr(0,6.28),rr(.8,3.4),rr(.44,2.27));
    if(armored&&i<2)FX.streaks.spark(p,v.x*1.45,v.y+1,v.z*1.45,rr(.048,.092),.006,.66);
    FX.alpha.spawn(p.x,p.y,p.z,v.x,v.y+.42,v.z,{
      life:rr(.074,.18),size:rr(.023,.055),grow:rr(1.7,3.6),
      c:i%3===0?gravel:snow,alpha:rr(.36,.75),grav:6,drag:5
    });
  }
  FX.alpha.spawn(p.x,p.y,p.z,n.x,.32,n.z,{life:.14,size:.14,grow:1.25,c:concrete,alpha:.4,grav:0,drag:4});
}

FX.impact = (p,n,mat) => {
  if(mat==='webbing'||mat==='plateHit'||mat==='helmetHit')return kitStrike(p,n,mat);
  if(mat==='flesh') {
    for (let i = 0; i < 4; i++) FX.alpha.spawn(p.x, p.y, p.z, n.x * 1.5 + rr(-1, 1), rr(-0.5, 1.2), n.z * 1.5 + rr(-1, 1), { life: rr(0.25, 0.5), size: 0.08, grow: 3.5, c: [0.45, 0.06, 0.04], alpha: 0.75, grav: 3, drag: 3 });
    return;
  }
  // The static-level ground query reports snow inside the mine as well.
  if(mat==='snow'&&(G.lvl===1||indoorAt(p)>.1)) mat='gravel';
  const metal=mat==='metal',rock=mat==='concrete'||mat==='rock'||mat==='ore';
  const frozen=mat==='snow'||mat==='ice',chips=mat==='wood';
  const k=detail(p),angle=rr(0,6.283);
  origin.copy(p).addScaledVector(n,.037);
  along.crossVectors(n,Math.abs(n.y)>.88?AX:UP).normalize();
  across.crossVectors(n,along);
  if(metal||rock&&random()<.28){
    const count=metal?Math.round(rr(14,24)*k):3;
    // Reflected fan plus a handful of slower, cooling chips.
    for(let i=0;i<count;i++){
      const tail=i%3===0;
      const v=fan(n,angle+rr(-1,1)*(tail?3.14:1.1),tail?rr(1.7,6):rr(4.7,17),rr(1.7,7.6));
      FX.streaks.spark(origin,v.x,v.y+(tail ? .96 : 0),v.z,tail?rr(.18,.46):rr(.082,.244),
        rr(.004,.011),metal?rr(.8,1.52):.51);
    }
    if(metal){
      FX.add.spawn(origin.x,origin.y,origin.z,n.x,n.y,n.z,{life:.067,size:.49,grow:.32,c:sparkColor});
      origin.addScaledVector(n,.12);
      FX.flash(origin,0xffb469,1.36,2.6,.068);
      origin.addScaledVector(n,-.12);
    }
  }
  const tint=frozen?snow:chips?wood:mat==='concrete'?concrete:gravel;
  const powder=mat==='gravel'||frozen;
  if(powder&&n.y>.9&&Math.abs(p.y-groundY(p.x,p.z))<.04) groundScar(p,.174,mat);
  const count=Math.ceil((metal?3:powder?10:7)*k);
  for(let i=0;i<count;i++){
    const fine=i%3===0;
    const v=fan(n,angle+rr(-2.7,2.7),fine?rr(.2,.8):rr(.8,2.3),fine?rr(3,7):rr(.4,3.1));
    FX.alpha.spawn(origin.x,origin.y,origin.z,v.x,v.y+.14,v.z,{
      life:fine?rr(.23,.49):rr(.45,1.02),size:fine ? .056 : .118,
      size1:(fine?rr(.16,.3):rr(.29,.63))*(powder?1.24:.93),
      c:tint,alpha:(fine ? .84 : .52)*(metal ? .55 : 1),drag:powder?3.4:4.2,grav:fine?5.1:1.6,
      wind:powder ? .93 : .43,heat:metal ? .21 : 0,stretch:fine ? .14 : .1,
    });
  }
  const physical=rock||chips||frozen||mat==='gravel';
  if(physical) {
    FX.debrisBurst(origin,Math.ceil((frozen?7:5)*k),{
      speed:powder?4.1:3.4,size:chips ? .059 : frozen ? .026 : .043,min:.012,mat,dir:n,
      color:frozen?0xe6f2ff:undefined,shape:chips?'splinter':mat==='ice'?'shard':null,
      wind:powder ? .78 : 0,life:powder ? .69 : 1.28
    });
  }
};

// A fast, low pressure front strips the loose powder. Denser snow plates
// and soil leave the crater in coherent jets and then fall through the mist.
function frozenEjecta(x,y,z,size,k){
  const scale=Math.sqrt(size),n=Math.ceil(28*k),jets=Math.ceil(7*k);
  for(let i=0;i<n;i++){
    const a=6.283*i/n,ux=Math.cos(a),uz=Math.sin(a),v=rr(21,25)*scale;
    FX.alpha.spawn(x+ux*size*.48,y+.13,z+uz*size*.48,ux*v,rr(.25,1.3),uz*v,
      {life:rr(.57,.94),size:.42*scale,size1:3.1*scale,c:snow,alpha:.48,
        drag:3.8,grav:.37,rv:rr(-2,2),fadeIn:.064});
  }
  for(let i=0;i<jets;i++){
    const a=6.283*i/jets+rr(-.32,.32),ux=Math.cos(a),uz=Math.sin(a);
    const speed=rr(4.8,10)*scale,rise=rr(7.8,15.7)*scale;
    const deep=i%3!==1,tint=deep?[.087,.068,.055]:[.69,.78,.89];
    for(let j=0;j<5;j++){
      const f=.32+.16*j;
      FX.alpha.spawn(x+size*ux*.31,y+.18,z+size*uz*.31,ux*speed*f,rise*f,uz*speed*f,
        {life:rr(.86,1.7),size:.23*scale,size1:(1.97-f)*scale,c:tint,alpha:.84,
          drag:1.58,grav:7.8*f,stretch:.31,fadeIn:.042});
    }
    FX.debrisBurst(new THREE.Vector3(x+ux*.37,y+.2,z+uz*.37),3,
      {dir:{x:ux,y:rise/speed*.78,z:uz},speed,min:.051,size:scale*.24,
        color:deep?0x554536:0xb3cbd9,life:3.17,shape:deep?null:'shard'});
  }
}

FX.explosion = (pos,size=1,o={}) => {
  const close=G.camera.position.distanceToSquared(pos)<9*size*size;
  const k=detail(pos)*(close ? .67 : 1),wind=o.wind??.28;
  const volume=size>=.41&&G.renderQuality!=='low'&&!!FX.clouds;
  if(volume)FX.clouds.ignite(pos,size,wind);
  FX.flash(pos,0xff9a40,120*size,30*size,volume?.672:.25,wind,volume?size:0);
  const shock=FX.wave;
  if(shock.age>.18 || priority(pos,size)>priority(shock.p,shock.size*(1-shock.age/.2))) {
    shock.p.copy(pos); shock.age=0; shock.size=size; shock.wind=wind;
  }
  const {x,y,z}=pos;
  FX.add.spawn(x,y,z,0,.85,0,{life:.084,size:1.54*size,grow:1.45,heat:0,c:[1,.78,.42],alpha:1,wind});
  FX.add.spawn(x,y,z,0,1,0,{life:.19,size:3.76*size,grow:1.54,heat:0,c:[1,.39,.07],alpha:.16,wind});
  // Build a connected core and several lobes travelling along different
  // axes. Burning gas breaks apart faster than the rising soot.
  const lobes=Math.ceil((9+3*size)*k);
  for(let i=0;i<lobes;i++){
    const a=i*2.4+rr(-.41,.41),r=rr(2.3,9)*size;
    const dx=Math.cos(a)*r,dz=Math.sin(a)*r,dy=rr(1.23,8.6)*size;
    const life=rr(.38,.77),width=rr(.57,1.17)*size;
    FX.add.spawn(x,y,z,dx,dy,dz,{
      life,size:width,grow:rr(1.76,2.37),heat:rr(.96,1.76),c:[1,rr(.19,.34),.046],alpha:volume?.433:.69,
      drag:3.3,rv:rr(-1.7,1.7),wind
    });
    if(i%2===0){
      FX.add.spawn(x,y,z,dx*1.62,dy*1.48,dz*1.62,{
        life:life*.83,size:width*.41,grow:1.58,heat:1.54,c:[1,.24,.036],drag:2.8,wind,stretch:.18
      });
    }
    const gray=rr(.016,.065);
    FX.alpha.spawn(x,y,z,dx*.79,dy*.68+1.4,dz*.79,{
      life:rr(2.5,4.2),size:width*1.18,size1:rr(2.6,4.4)*size,c:[gray,gray*.94,gray*.91],
      alpha:rr(.79,1),heat:rr(.03,.15),fadeIn:rr(.09,.24),drag:1.84,grav:-.76,wind:o.wind??.66
    });
  }
  // Spark groups share a heading so the blast breaks into jets.
  const jets=Math.ceil((6+size*2.6)*k);
  for(let i=0;i<jets;i++){
    const a=i*2.4+rr(-.22,.22),r=rr(7,19)*size;
    const vx=Math.cos(a)*r,vz=Math.sin(a)*r,vy=rr(.4,17)*size;
    for(let j=0;j<7;j++){
      const f=rr(.55,1.3);
      FX.streaks.spark(pos,vx*f+rr(-2.4,2.4),vy*f+rr(-2.3,2.3),vz*f+rr(-2.4,2.4),
        rr(.23,.89),rr(.006,.017)*Math.sqrt(size),rr(.62,1.73),wind);
    }
    FX.alpha.spawn(x,y,z,vx*.71,vy*.74,vz*.71,{
      life:rr(.51,1.1),size:.18*size,grow:4,c:[.11,.102,.096],alpha:.74,heat:.23,drag:2.76,wind,stretch:.2
    });
  }
  const floor=groundY(x,z);
  // A shell beside a lamp head can break glass well above the snow.
  // Keep the ground cut and its particle budget strictly terrain-bound.
  if(G.lvl===1&&size>=.38)G.mineLamps?.shock(pos,size);
  if(G.lvl===5&&(G.survival||G.stationBattle)&&size>=.38)G.relayLighting?.shock(pos,size);
  if(o.snow!==false&&y-floor<3){
    const frozen=G.lvl!==1&&indoorAt(pos)<.1;
    const run=G.survival||G.stationBattle;
    if(frozen)FX.snow?.cut(x,z,Math.min(6,size*2+.32));
    const crater=run&&['combat','prepare','station'].includes(run.phase)&&run.battlefield?.impact(pos,size);
    if(crater)frozenEjecta(x,floor,z,size,k);
    else if(y-floor<1.2*size) groundScar(pos,2.84*size,frozen?'scorch':'soot');
    const count=Math.ceil(26*k);
    FX.alpha.spawn(x,floor+.22,z,0,.49,0,{life:1.22,size:2.3*size,grow:3.2,c:frozen?snow:gravel,alpha:.17,wind,fadeIn:.11});
    for(let i=0;i<count;i++){
      const a=i*6.283/count+rr(-.14,.14),r=rr(7,17)*size;
      const jet=i%3===0;
      const v=jet?r*.39:r;
      FX.alpha.spawn(x,floor+.1,z,Math.cos(a)*v,jet?rr(4.3,8.9)*size:rr(.36,2.7),Math.sin(a)*v,{
        life:rr(.68,1.68),size:.32*size,grow:rr(4.1,7.4),c:frozen?snow:gravel,alpha:jet ? .41 : .32,
        grav:jet?6.4:1.44,drag:jet?2.2:3.25,wind:o.wind??.7,fadeIn:.067,stretch:.27
      });
    }
  }
  FX.debrisBurst(pos,Math.round(13*size*k),{speed:8*size,min:.024,size:.14*size,wind:o.wind??0});
};

FX.splash = (pos, size = 1) => { // ice & water burst
  for (let i = 0; i < 40 * size; i++) FX.alpha.spawn(pos.x + rr(-3, 3) * size, pos.y, pos.z + rr(-3, 3) * size, rr(-7, 7) * size, rr(4, 16) * size, rr(-7, 7) * size, { life: rr(1.5, 3), size: rr(0.8, 2.2) * size, grow: 2.5, c: [0.9, 0.94, 0.97], alpha: 0.85, grav: 7, drag: 0.6, wind: 1 });
  FX.debrisBurst(pos, Math.round(14 * size), { speed: 10 * size, size: 0.6 * size, wind: 1 });
};

export function updateFX(dt) {
  FX.snow?.update(dt);
  FX.clouds?.update(dt,G.v||0,G.crosswind||0);
  FX.decalMesh.position.z=G.coldRoad?.riding?G.s:0;
  for(const L of FX.lights){
    if(L.t>=L.max) continue;
    // Keep an initial exposure at low frame rates, then let the hot gas cool.
    L.t+=L.t===0?Math.min(.017,dt):dt;
    L.l.position.z+=L.wind*G.v*dt;
    const u=Math.min(1,L.t/L.max),tail=1-u;
    if(L.burst){
      // A brief flash gives way to red light from the rising fireball.
      // Reuse the same slot so simultaneous flashes keep the fixed budget.
      const t=L.t,flare=Math.max(0,1-t/.226);
      const burn=tail*tail*(.331+.037*Math.sin(t*67)+.029*Math.sin(t*91));
      L.l.position.y=L.baseY+L.burst*(.467*(1-Math.exp(-10*t))+1.742*t);
      L.l.color.setRGB(1,.071+flare*.296,.009+flare*.052);
      L.l.intensity=L.I*(.689*flare+burn);
    }else L.l.intensity=L.I*tail*(L.max>=.19?(.74+.26*tail):1);
  }
  FX.embers?.resolve(dt);
  if(FX.wave.age<.26){
    FX.wave.age+=dt;
    FX.wave.p.z+=G.v*FX.wave.wind*dt;
  }
  FX.add.update(dt); FX.alpha.update(dt); FX.streaks.update(dt); updateBlood(dt);
  // debris
  let n = 0;
  for (let k = FX.debris.length - 1; k >= 0; k--) {
    const d = FX.debris[k];
    d.t += dt;
    if (d.t > d.life) { FX.debris.splice(k, 1); continue; }
    d.v.y -= 18 * dt; d.p.addScaledVector(d.v, dt); d.p.z += G.v * d.wind * dt;
    const gy = groundY(d.p.x, d.p.z);
    if (d.p.y < gy + d.s * 0.5) { d.p.y = gy + d.s * 0.5; d.v.y *= -0.3; d.v.x *= 0.6; d.v.z = d.v.z * 0.6; d.wind = 1; d.av *= 0.6; }
    d.r.x += d.av * dt; d.r.y += d.av * 0.7 * dt;
  }
  for (const d of FX.debris) {
    _q.setFromEuler(d.r);
    if (d.sh === 'splinter') _s.set(d.s * 0.25, d.s * 0.18, d.s * 1.6); else if (d.sh === 'shard') _s.set(d.s, d.s * 0.04, d.s * 0.7); else _s.set(d.s, d.s * 0.6, d.s * 0.8);
    _m.compose(d.p, _q, _s);
    if (d.c) FX.debrisMesh.setColorAt(n, d.c); else FX.debrisMesh.setColorAt(n, _dc);
    FX.debrisMesh.setMatrixAt(n++, _m);
  }
  FX.debrisMesh.count = n;
  if(n) for(const attr of [FX.debrisMesh.instanceMatrix,FX.debrisMesh.instanceColor]) {
    attr.clearUpdateRanges();
    attr.addUpdateRange(0,n*attr.itemSize);
    attr.needsUpdate=true;
  }
}

export function clearFX() {
  FX.snow?.reset(); FX.embers?.reset();
  G.airScene=null;G.crosswind=G.storm=0;
  FX.clouds?.clear();
  FX.add.clear(); FX.alpha.clear(); FX.streaks.clear();
  FX.debris.length=FX.debrisMesh.count=0;
  FX.decalN=FX.decalCount=FX.decalMesh.count=0;
  FX.decalMesh.position.z=0;
  FX.wave.age=1;
  for(const L of FX.lights) { L.t=L.max; L.I=L.l.intensity=0; }
  clearBlood();
}
