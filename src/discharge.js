import { G, THREE, clamp, mulberry32 } from './core.js';
import { plumeMap } from './plume.js';

// Each vent gets one tapered sheet with its own extent, temperature and
// turbulence. Give the forward jet depth so it foreshortens with the barrel.
function blastMesh() {
  const positions=[],uv=[],params=[],indices=[];
  function sheet(kind,angle,r0,r1,width0,width1,z0,z1,heat) {
    const first=positions.length/3,c=Math.cos(angle),s=Math.sin(angle);
    for (let i=0;i<4;i++) {
      const end=i>1, sign=i%2 ? 1 : -1;
      const r=end?r1:r0,w=sign*(end?width1:width0);
      positions.push(c*r-s*w,s*r+c*w,end?z1:z0);
      uv.push(end?1:0,sign);
      params.push(kind,heat,first*.1315);
    }
    indices.push(first,first+2,first+1,first+1,first+2,first+3);
  }
  sheet(0,0,-.112,.112,.112,.112,-.046,-.046,1);
  sheet(1,0,.001,.038,.022,.109,-.015,-.394,.94);
  sheet(1,1.57,.001,.042,.015,.088,-.018,-.31,.75);
  for (const [a,d,w,z,k] of [[.11,.148,.045,.058,1.03],[.94,.091,.039,.085,.64],
       [1.69,.089,.032,.078,.72],[2.54,.108,.046,.071,.78],[3.12,.155,.052,.09,1.13],
       [3.67,.109,.027,.103,.47],[4.98,.083,.031,.063,.61],[5.83,.097,.033,.071,.62]]) {
    sheet(1,a,.002,d,.009,w,-.006,-z,k);
  }
  const rnd=mulberry32(291468);
  for(let i=0;i<21;i++){
    const radius=.035+rnd()*.105;
    sheet(2,6.283*rnd(),radius,radius+.007+rnd()*.04,.00054,.00132,-.048,-.103,.23+rnd());
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geometry.setAttribute('params',new THREE.Float32BufferAttribute(params,3));
  geometry.setIndex(indices);
  const material=new THREE.ShaderMaterial({
    uniforms:{gas:{value:plumeMap()},age:{value:0},seed:{value:0},gain:{value:1}},
    side:THREE.DoubleSide,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:`
      uniform float age,seed;
      attribute vec3 params;
      varying vec2 st;
      varying vec3 sheet;
      void main(){
        st=uv;
        sheet=params;
        vec3 p=position;
        if(params.x>.5){
          float a=sin((params.z+seed)*73.4);
          float b=cos((params.z-seed)*41.2);
          float turn=a*(params.x>1.5?2.3:.18);
          float size=params.x>1.5?(.7+age*.99):(.95+a*.19+age*.32);
          p.xy=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*p.xy*size;
          p.z*=size;
          sheet.y*=.87+.32*b;
        }
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform sampler2D gas;
      uniform float age,seed,gain;
      varying vec2 st;
      varying vec3 sheet;
      void main(){
        vec3 fire;
        if(sheet.x>1.5){
          float trail=smoothstep(.0,.87,st.x)*(1.-smoothstep(.79,1.,st.x));
          fire=vec3(5.5,1.55,.19)*(1.-abs(st.y))*trail*sheet.y;
        } else {
          vec2 n=texture2D(gas,st*vec2(.57,.22)+vec2(seed-age*.23,sheet.z+seed*.31)).rg;
          vec2 fine=texture2D(gas,st*vec2(1.17,.59)+vec2(-age*.31,sheet.z*1.2)).rg;
          float wr=(n.x-.5)*1.28+(n.y-.5)*.63+(fine.x-.5)*.52;
          if(sheet.x<.5){
            vec2 p=vec2(st.x*2.-1.,st.y);
            float r=dot(p,p);
            float core=exp2(-r*28.)*4.4;
            float aura=max(0.,1.-r);
            fire=vec3(1.,.62,.26)*core + vec3(1.,.31,.051)*aura*aura*max(0.,.45+wr);
          } else {
            float u=st.x, v=abs(st.y+.26*wr*u);
            float envelope=(1.-u*u)*(1.-smoothstep(.0,.99,v))*(1.-smoothstep(.75,.99,abs(st.y)));
            float heat=max(0.,.97+wr-age*.49)*envelope*sheet.y;
            float flame=smoothstep(.11,.58,heat);
            vec3 tint=mix(vec3(2.2,.24,.017),vec3(4.5,2.6,.82),smoothstep(.41,.91,heat));
            fire=tint*(flame*heat+.016*envelope);
          }
        }
        gl_FragColor=vec4(fire*gain,1.);
      }`
  });
  material.forceSinglePass=true;
  const m=new THREE.Mesh(geometry,material);
  m.visible=false;
  return m;
}

// Profiles run from the dimpled primer, through the extractor groove, up
// the shoulder to the rolled lip, then back inside the spent case.
function shellBody(kind) {
  const hull=kind==='hull', pistol=kind==='pistol';
  const end=hull?64:pistol?23:45,radius=hull?10:pistol?6:4.85,lip=pistol||hull?radius:3.2;
  const brass=0xba823e, rim=0xebbd6b, shadow=0x513018,red=0x96241a;
  const profile=[
    [0,.35,shadow],[.65,.35,shadow],[1,0,0x9c7f5a],[2.1,0,rim],[2.2,.23,shadow],[2.4,0,brass],
    [radius,0,brass],[radius+.23,.23,rim],[radius+.23,1.2,rim],[radius-.9,1.4,shadow],[radius-.9,2.3,shadow],[radius,3.1,rim]
  ];
  if(hull) profile.push([radius,13,brass],[radius,13.4,rim],[radius-.1,13.5,red],[radius-.1,end-.5,red]);
  else if(!pistol) profile.push([radius-.26,35,brass],[lip,38.5,0x88582c]);
  profile.push([lip,end-.3,hull?red:brass],[lip,end,hull?0xd94728:rim],[lip-.48,end,hull?red:brass],
    [lip-.55,end-1,shadow],[lip-.6,end-7,0x140b04],[0,end-7,0x090704]);
  const points=profile.map(([r,y])=>new THREE.Vector2(r*.001,(y-end*.5)*.001));
  const g=new THREE.LatheGeometry(points,14),colors=[],c=new THREE.Color();
  for(let j=0;j<g.attributes.position.count;j++) {
    c.setHex(profile[j%profile.length][2]);
    colors.push(c.r,c.g,c.b);
  }
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  g.rotateX(-Math.PI/2);
  return g;
}

export function initDischarge(W) {
  W.flash=blastMesh();
  W.cases={rifle:shellBody('rifle'),pistol:shellBody('pistol'),hull:shellBody('hull')};
  const metal=new THREE.MeshStandardMaterial({vertexColors:true,metalness:.84,roughness:.34});
  W.shells=Array.from({length:12},()=>{
    const m=new THREE.Mesh(W.cases.rifle,metal);
    m.visible=false;
    W.scene.add(m);
    return {m,v:new THREE.Vector3(),av:new THREE.Vector3(),t:9};
  });
  W.shellI=0;
  W.shellView=G.camera.quaternion.clone();
}

const random=mulberry32(773183);
const between=(a,b)=>a+(b-a)*random();
export function ejectShell(W) {
  const s=W.shells[W.shellI];
  W.shellI=(W.shellI+1)%W.shells.length;
  const side=W.m.ejectL?-1:1,body=W.cur==='pistol'?'pistol':W.cur==='saiga'?'hull':'rifle';
  s.m.geometry=W.cases[body];
  s.t=0;
  s.m.visible=true;
  W.m.g.localToWorld(s.m.position.copy(W.m.eject));
  // Bound apparent size at the very close ejection port in the ADS camera.
  const length=W.cur==='svd'||W.cur==='pkm'?1.19:W.m.ak&&body==='rifle' ? .89 : 1;
  s.m.scale.setScalar(length*clamp(-2.87*s.m.position.z,.32,.88));
  s.v.set(side*between(.98,1.52),between(1.09,1.56),between(-.32,.11));
  s.m.rotation.set(between(-.3,.32),side*between(-.22,.28),between(-.23,.23));
  s.av.set(between(12,29),-side*between(27,51),side*between(7,24));
}

const local=new THREE.Vector3(),world=new THREE.Vector3(),rot=new THREE.Quaternion(),forward=new THREE.Vector3();
const frameDelta=new THREE.Quaternion(),gravity=new THREE.Vector3();
const YELLOW=new THREE.Color(0xffbc6a),AMBER=new THREE.Color(0xff6c22);
function gas(W,scale) {
  // Match the world-space smoke origin to the muzzle projected by the 50° weapon camera.
  const camera=G.camera,f=W.cam.projectionMatrix.elements[5]/camera.projectionMatrix.elements[5];
  world.set(local.x*f,local.y*f,local.z).applyQuaternion(camera.quaternion).add(camera.position);
  forward.set(0,0,-1).applyQuaternion(W.m.g.getWorldQuaternion(rot)).applyQuaternion(camera.quaternion);
  const density=(1-.72*W.adsT)*scale;
  for(let i=0;i<3;i++){
    const speed=between(.6,1.25)+i*.88;
    G.fx.alpha.spawn(world.x,world.y,world.z,forward.x*speed+between(-.34,.26),
      forward.y*speed+between(.18,.42),forward.z*speed+between(-.1,.11),{
        size:between(.045,.10)*scale,size1:between(.31,.47)*scale,life:between(.32,.58),
        drag:3.6,rv:between(-2.45,2.12),alpha:.17*density,c:[.43,.45,.48],fadeIn:.045,wind:.18
      });
  }
}

export function updateDischarge(W,dt) {
  const flash=W.flash,light=W.flashLight;
  const barrel=W.st[W.cur];
  const heat=(barrel.temp||0)-Math.max(0,G.t-(barrel.lastShot??G.t))*.088;
  if(heat>.52&&G.t>(W.ventAt||0)&&!W.hidden&&!W.sw&&W.reloadT<0){
    W.ventAt=G.t+.083;
    flash.getWorldPosition(local);
    world.copy(local).applyQuaternion(G.camera.quaternion).add(G.camera.position);
    const drift=.045*Math.sin(G.t*12);
    G.fx.alpha.spawn(world.x,world.y,world.z,drift,.23,-.12,{
      life:.45,size:.022,size1:.101,wind:.04,rv:.58,fadeIn:.12,
      alpha:(heat-.52)*.16*(1-.83*W.adsT),c:[.55,.61,.69]});
  }
  const first=W.flashT>0&&!flash.visible;
  const firing=W.flashT>0&&!W.hidden;
  W.flashT=Math.max(0,W.flashT-(first?Math.min(.0167,dt):dt));
  flash.visible=firing&&W.flashT>0;
  light.intensity=0;
  if(flash.visible){
    const ub=W.ubOn&&W.cur===W.prim;
    const heavy=W.cur==='pkm'||W.cur==='saiga'||W.cur==='svd';
    const scale=ub?1.18:W.cur==='pistol' ? .48 : heavy?1.24:W.cur==='smg' ? .86 : 1;
    const uniforms=flash.material.uniforms;
    flash.getWorldPosition(local);
    if(first){
      uniforms.seed.value=between(0,32);
      flash.rotation.z=between(-.18,.18);
      flash.scale.setScalar(scale*between(.86,1.11)*(1-.33*W.adsT));
      gas(W,scale);
    }
    const age=clamp(1-W.flashT/.045,0,1),pulse=1-.97*age*age;
    uniforms.age.value=age;
    uniforms.gain.value=pulse*(1-W.adsT*.51);
    light.position.copy(local);
    light.position.z-=.042;
    light.position.y+=.047;
    light.distance=W.cur==='pistol' ? .37 : .85-.32*W.adsT;
    light.color.copy(YELLOW).lerp(AMBER,age*age);
    light.intensity=(W.cur==='pistol' ? .67 : 1.76)*pulse*scale;
  } else {
    // The model lives in another scene. Relay the strongest nearby flash
    // onto the hands without adding a new light permutation.
    light.distance=2.5;
    let best=.025;
    for(const L of G.fx.lights) {
      if(!L.l.intensity) continue;
      const d2=G.camera.position.distanceToSquared(L.l.position);
      if(d2<1.6&&L.I<=10) continue;
      const weight=L.l.intensity/(2+d2);
      if(weight<=best) continue;
      best=weight;
      light.position.copy(L.l.position).sub(G.camera.position).normalize().applyQuaternion(rot.copy(G.camera.quaternion).invert()).multiplyScalar(1.65);
      light.color.copy(L.l.color);
      light.intensity=Math.min(3.8,weight*1.6);
    }
  }
  // Once released, cases keep their inertia when the camera turns or tilts.
  rot.copy(G.camera.quaternion).invert();
  frameDelta.copy(rot).multiply(W.shellView);
  gravity.set(0,-9.81,0).applyQuaternion(rot);
  W.shellView.copy(G.camera.quaternion);
  for(const s of W.shells){
    if(!s.m.visible) continue;
    if(s.t>0) {
      s.m.position.applyQuaternion(frameDelta);
      s.m.quaternion.premultiply(frameDelta);
      s.v.applyQuaternion(frameDelta);
    }
    s.t+=dt;
    if(s.t>.4||s.m.position.y<-.35||Math.abs(s.m.position.x)>.5){s.m.visible=false;continue;}
    s.v.addScaledVector(gravity,dt);
    s.m.position.addScaledVector(s.v,dt);
    s.m.rotation.x+=dt*s.av.x;
    s.m.rotation.y+=dt*s.av.y;
    s.m.rotation.z+=dt*s.av.z;
  }
}
