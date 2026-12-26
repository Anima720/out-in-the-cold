// Lighting for the submerged pumping station. All emitters live in this room.
// The changing emergency circuit and the dominant incident direction share a
// pair of small trilinear volumes. No added lights in the exterior scene.
import { THREE, G, clamp, mulberry32, V3 } from './core.js';
import { TX } from './mats.js';

const W=112,H=24,D=124,DX=13,DY=.4,DZ=38,STEP=.4;
const xCell=x=>(x+DX)/STEP, yCell=y=>(y+DY)/STEP, zCell=z=>(z+DZ)/STEP;
function volumes(sources,boxes) {
  const count=W*H*D, r=new Float32Array(count*4), d=new Float32Array(count*4);
  for (const [x,y,z,tint,power,reach,alarm] of sources) {
    const c=new THREE.Color(tint),fall=1/(reach*reach);
    const x0=Math.max(0,Math.floor(xCell(x-reach))),x1=Math.min(W-1,Math.ceil(xCell(x+reach)));
    const z0=Math.max(0,Math.floor(zCell(z-reach))),z1=Math.min(D-1,Math.ceil(zCell(z+reach)));
    for(let k=z0;k<=z1;k++)for(let j=0;j<H;j++) {
      const dz=z+DZ-k*STEP,dy=y+DY-j*STEP,yz=dy*dy+dz*dz;
      if(yz>=reach*reach)continue;
      for(let i=x0,p=4*(x0+W*(j+H*k));i<=x1;i++,p+=4) {
        const dx=x+DX-i*STEP,l2=dx*dx+yz;
        if(l2>=reach*reach)continue;
        const a=1-l2*fall,e=power*a*a/(1.12+l2),v=e/Math.sqrt(.02+l2);
        r[p]+=c.r*e;r[p+1]+=c.g*e;r[p+2]+=c.b*e;
        if(alarm)r[p+3]+=e;
        d[p]+=dx*v; d[p+1]+=dy*v; d[p+2]+=dz*v;
      }
    }
  }
  // Wide contact shadows around capitals, equipment footings and service wells.
  for (const [x,y,z,X,Y,Z] of boxes) {
    const l=Math.max(0,Math.floor(xCell(x-.86))),h=Math.min(W-1,Math.ceil(xCell(X+.86)));
    for(let k=Math.max(0,Math.floor(zCell(z-.86)));k<=Math.min(D-1,zCell(Z+.86));k++) {
      const f=k*STEP-DZ,dz=Math.max(0,z-f,f-Z);
      for(let j=Math.max(0,Math.floor(yCell(y-.86)));j<=Math.min(H-1,yCell(Y+.86));j++){
        const g=j*STEP-DY,dy=Math.max(0,y-g,g-Y),yz=dy*dy+dz*dz;
        for(let i=l;i<=h;i++) {
          const w=i*STEP-DX,dx=Math.max(0,x-w,w-X);
          const a=Math.max(0,1-(yz+dx*dx)*1.33);
          d[4*(i+W*(j+H*k))+3]+=a*a;
        }
      }
    }
  }
  const light=new Uint8Array(count*4),normal=new Uint8Array(count*4);
  for(let i=0;i<count*4;i+=4){
    const len=Math.sqrt(.0005+d[i]*d[i]+d[i+1]**2+d[i+2]**2);
    for(let j=0;j<3;j++) {
      light[i+j]=Math.min(255,103*Math.sqrt(r[i+j]));
      normal[i+j]=128+127*d[i+j]/len;
    }
    light[i+3]=Math.min(255,255*r[i+3]/Math.max(.01,r[i]));
    normal[i+3]=255/(1+.66*d[i+3]);
  }
  const texture=pixels=>{
    const t=new THREE.Data3DTexture(pixels,W,H,D);
    t.magFilter=t.minFilter=THREE.LinearFilter;t.needsUpdate=true;
    return t;
  };
  return [texture(light),texture(normal)];
}
const probes=`
  uniform highp sampler3D field,ray;
  uniform float clock, pulse, waterY, fogK, clipY;
  uniform vec3 fogTint;
  vec3 coord(vec3 p) {
    return ((p+vec3(13.,.4,38.))*2.5+.5)/vec3(112.,24.,124.);
  }
  vec3 lamp(vec4 probe){
    return probe.rgb*probe.rgb*6.13*(1.-probe.a*.78*(1.-pulse));
  }
  vec3 haze(vec3 c,float dist){
    return mix(fogTint,c,exp(-dist*dist*fogK*fogK));
  }
`;
const vertex=`
  varying vec3 pos,fac,tone;
  varying vec2 st;
  void main(){
    pos=(modelMatrix*vec4(position,1.)).xyz;
    fac=mat3(modelMatrix)*normal; tone=color; st=uv;
    gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
  }`;
const fragment=probes+`
  uniform sampler2D paint,bump,wear,grit;
  uniform vec4 flare[3];
  uniform vec3 tint;
  uniform float finish;
  varying vec3 pos,fac,tone;
  varying vec2 st;
  vec3 mapped(vec3 n,vec3 t){
    vec3 l=cross(dFdy(pos),n),r=cross(n,dFdx(pos));
    vec2 a=dFdx(st),b=dFdy(st);
    vec3 u=l*a.x+r*b.x,v=l*a.y+r*b.y;
    float scale=inversesqrt(max(1e-12,max(dot(u,u),dot(v,v))));
    return normalize(n*t.z+(t.x*u+t.y*v)*scale);
  }
  void main(){
    if(pos.y<clipY)discard;
    vec3 view=cameraPosition-pos;
    float dist=length(view);
    if(finish>2.5){
      float flicker=finish>3.5?.13+.87*pulse:1.;
      gl_FragColor=vec4(haze(tone*tint*flicker,dist),1.);
      return;
    }
    vec3 face=normalize(fac),eye=view/max(.01,dist);
    vec3 sampleP=coord(pos+face*.23);
    vec4 q=texture(ray,sampleP);
    vec3 l=normalize(q.rgb-.5+vec3(0.,.0001,0.));
    vec3 radiance=lamp(texture(field,sampleP));
    vec3 base=texture2D(paint,st).rgb*tone;
    if(finish>1.5){
      // Semi-matte enamel. Ink remains legible next to a hot work light.
      vec3 ink=base*(vec3(.52,.57,.62)+.25/(1.+dist*dist*.19)
                     +.87*radiance/(1.+radiance*.67));
      gl_FragColor=vec4(haze(ink,dist),1.);
      return;
    }
    float edge=smoothstep(.1,.9,1.-abs(dot(eye,face)));
    float steel=step(.5,finish);
    vec3 t=texture2D(bump,st).xyz*2.-1.;
    t.xy*=mix(1.3,.82,steel);
    vec3 n=mapped(face,t);
    float grain=texture2D(wear,st).g;
    float contact=.253+.747*q.a;
    float soaked=1.-smoothstep(.06,.98,pos.y-waterY+(grain-.55)*.78);
    float rim=1.-smoothstep(.0,.08,abs(pos.y-waterY));
    if(steel<.5) {
      vec2 tile=st*vec2(1.,.41+.59*abs(face.y));
      float dust=texture2D(grit,tile*.79).g;
      float lime=smoothstep(.57,.86,dust)*smoothstep(.24,.64,pos.y);
      base*=mix(.47,1.63,dust);
      base+=lime*vec3(.032,.022,.014);
      if(face.y>.96&&pos.y<.01) {
        // Integral slab cuts avoid coplanar line geometry on the flooded floor.
        vec2 m=pos.xz*.4+vec2(.2,0.);
        vec2 line=abs(fract(m+.5)-.5);
        vec2 aa=max(vec2(.00001),fwidth(m));
        vec2 cuts=1.-smoothstep(vec2(.002),aa+.002,line);
        cuts*=.009/(aa+.009);
        base*=1.-.68*max(cuts.x,cuts.y);
        base*=.8+.2*fract(dot(floor(m),vec2(.932,.433)));
      }
    } else {
      base=mix(base,tone,.081);
    }
    base*=mix(1.14,1.75,steel)*(1.-.39*soaked+.13*rim);
    float nl=max(0.,dot(n,l));
    float rough=mix(.94,.48,steel)*(grain+.35)*(1.-.38*soaked);
    vec3 h=normalize(l+eye);
    float shine=pow(max(0.,dot(h,n)),mix(116.,8.,min(rough,1.)));
    vec3 amb=vec3(.107,.163,.216)*(.94+.35*n.y);
    vec3 color=base*(amb+radiance*(.11+.86*nl));
    color+=radiance*shine*(.044+.21*steel+.16*soaked+edge*.08)*nl;
    color+=vec3(.041,.07,.084)*edge*(.17+.36*steel+.46*soaked);
    color*=contact;
    // Head torch and the transient flashes from this frame only.
    vec3 coneDir=-vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]);
    float beam=smoothstep(.79,.975,-dot(eye,coneDir));
    color+=base*vec3(.85,.94,1.)*(.82+beam*1.41)*max(.11,dot(n,eye))/(1.+.51*dist*dist);
    for(int i=0;i<3;i++)if(flare[i].w>.0){
      vec3 delta=flare[i].xyz-pos;
      float gain=flare[i].w*max(.04,dot(normalize(delta),n))/(1.+dot(delta,delta));
      color+=gain*vec3(1.,.4,.114)*(base+.04);
    }
    gl_FragColor=vec4(haze(color,dist),1.);
  }`;

export function pumpMaterials(sources,boxes,atlas) {
  const [field,ray]=volumes(sources,boxes);
  const common={
    clock:{value:0},pulse:{value:0},waterY:{value:.47},clipY:{value:-100},
    field:{value:field},ray:{value:ray},fogK:{value:.031},fogTint:{value:new THREE.Color(0x203641)},
    flare:{value:Array.from({length:3},()=>new THREE.Vector4())}
  };
  const surface=(kind,tex=TX.pWhite)=>{
    const m=new THREE.ShaderMaterial({
      vertexColors:true, vertexShader:vertex,fragmentShader:fragment,
      uniforms:{...common,paint:{value:tex.map},bump:{value:tex.normalMap},wear:{value:tex.orm},
        grit:{value:TX.rock.orm},finish:{value:kind},tint:{value:new THREE.Color(1,1,1)}}
    });
    return m;
  };
  const main=surface(1);
  const trim=surface(1);
  const cards=surface(2,{...TX.pWhite,map:atlas});
  return { common, stone:surface(0,TX.concrete),alloy:main,trim,cards,
    lamp:surface(3),red:surface(4), head:surface(3), a:surface(3), b:surface(3), c:surface(3),door:surface(3) };
}
export function lightFrame(u,t){
  u.clock.value=t;
  u.pulse.value=Math.pow(.5+.5*Math.cos(t*3.68),3);
  const fog=G.scene.fog;
  if (fog?.isFogExp2) {u.fogTint.value.copy(fog.color);u.fogK.value=fog.density;}
  for(let i=0;i<3;i++) {
    const light=G.fx?.lights[i]?.l, q=u.flare.value[i]; q.w=0;
    if(light?.intensity)q.set(light.position.x,light.position.y,light.position.z,light.intensity*.33);
  }
}

// Camera-facing pendants, vapor around the cage lights and distant glints.
// One transparent batch for the entire level.
export function glare(root,u,sources) {
  const pos=[],uv=[],rgb=[],params=[],axes=[],index=[];
  for(const [x,y,z,tint,size,opacity,alarm=0,axis=[0,0,0]] of sources) {
    const c=new THREE.Color(tint),k=pos.length/3;
    for(let i=0;i<4;i++) {
      const v=i&2?1:0;
      pos.push(x+axis[0]*v,y+axis[1]*v,z+axis[2]*v);
      uv.push(i&1?1:-1,v?1:-1);rgb.push(c.r,c.g,c.b);axes.push(...axis);
      params.push(size,opacity,alarm);
    }
    index.push(k,k+1,k+2,k+1,k+3,k+2);
  }
  const geo=new THREE.BufferGeometry();geo.setIndex(index);
  for(const [key,arr,n] of [['position',pos,3],['uv',uv,2],['color',rgb,3],['params',params,3],['axis',axes,3]])
    geo.setAttribute(key,new THREE.Float32BufferAttribute(arr,n));
  const mat=new THREE.ShaderMaterial({
    uniforms:u, transparent:true, vertexColors:true, depthWrite:false,
    blending:THREE.AdditiveBlending,
    vertexShader:`
      uniform float pulse,fogK;
      attribute vec3 params,axis;
      varying vec2 st;
      varying vec3 gain;
      varying float beam;
      void main(){
        st=uv;
        vec4 p=viewMatrix*vec4(position,1.);
        gain=color*(params.y*mix(1.,pulse,params.z)*exp(-p.z*p.z*fogK*fogK));
        beam=step(.01,dot(axis,axis));
        if(beam>.5){
          vec2 slope=normalize(mat3(viewMatrix)*axis).xy;
          float span=length(slope);
          p.xy+=vec2(slope.y,-slope.x)*st.x*params.x*(1.+.4*st.y)/max(.01,span);
          gain*=smoothstep(.25,.72,span)*smoothstep(.4,1.9,-p.z);
        } else p.xy+=st*params.x;
        p.z+=.12;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec2 st;
      varying vec3 gain;
      varying float beam;
      void main(){
        if(beam>.5){
          float fall=smoothstep(-1.,-.69,st.y)*(1.-smoothstep(-.52,1.,st.y));
          float bands=(.7+.18*cos(st.x*16.)+.12*cos(st.x*34.));
          gl_FragColor=vec4(gain*bands*fall*(1.-smoothstep(.14,1.,abs(st.x))),1.);
          return;
        }
        float d=dot(st,st), a=max(0.,1.-d);
        float soft=a*a/(1.+d*12.);
        float line=a*a*.18/(1.+st.y*st.y*280.);
        gl_FragColor=vec4(gain*(soft+line),1.);
      }`
  });
  const mesh=new THREE.Mesh(geo,mat);
  mesh.renderOrder=3;root.add(mesh);
}

// Periodic slope field. Two advecting samples form capillary waves without a
// screen copy. A different frequency band controls puddles when the pumps stop.
function waveMap(){
  const N=192,pixels=new Uint8Array(N*N*4),rng=mulberry32(421);
  const h=new Float32Array(N*N),r=new Float32Array(N*N);
  for(let i=0;i<25;i++){
    let a=(rng()-.5)*6.28,f=i<8?2+rng()*4:9+rng()*24;
    const dx=Math.round(f*Math.cos(a))*6.2831853/N,dy=Math.round(f*Math.sin(a))*6.2831853/N;
    const table=i<8?h:r;
    for(let y=0;y<N;y++){
      let c=Math.cos(dy*y+a),s=Math.sin(dy*y+a);
      const u=Math.cos(dx),v=Math.sin(dx);
      for(let x=0;x<N;x++){
        table[x+y*N]+=s;
        const prev=c;c=u*c-v*s;s=v*prev+u*s;
      }
    }
  }
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const i=x+y*N,j=4*i;
    pixels[j]=clamp(128+(r[y*N+(x+1)%N]-r[i])*47,0,255);
    pixels[j+1]=clamp(128+(r[(i+N)%(N*N)]-r[i])*47,0,255);
    pixels[j+2]=clamp(128+h[i]*28,0,255);
    pixels[j+3]=255;
  }
  const tex=new THREE.DataTexture(pixels,N,N);
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
  tex.magFilter=THREE.LinearFilter;tex.minFilter=THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps=tex.needsUpdate=true;return tex;
}
const waterVertex=`
  uniform mat4 bounce;
  varying vec4 mirror;
  varying vec3 pos;
  void main(){
    vec4 p=modelMatrix*vec4(position,1.);
    pos=p.xyz;mirror=bounce*p;
    gl_Position=projectionMatrix*viewMatrix*p;
  }`;
const waterFragment=probes+`
  uniform sampler2D image, waves;
  uniform vec3 ripple[4];
  varying vec4 mirror;
  varying vec3 pos;
  void main(){
    vec3 eye=cameraPosition-pos;
    float dist=length(eye);
    eye/=max(.001,dist);
    vec2 p=pos.xz;
    vec2 a=texture2D(waves,p*.124+clock*vec2(.013,-.016)).xy;
    vec2 b=texture2D(waves,p.yx*.28+clock*vec2(.03,.021)).xy;
    float tide=smoothstep(.012,.134,waterY);
    float puddle=texture2D(waves,p*.102).z;
    vec2 slope=(a-.5+(b-.5)*.47)*(.31+.69*tide);
    vec2 spot=p/3.;
    vec2 q=floor(spot);
    float seed=fract(dot(q,vec2(.3521,.2397)));
    vec2 f=fract(spot)-.5+vec2(seed-.5,fract(seed*11.)-.5)*.51;
    float dt=fract(clock*.67+seed);
    float ring=(length(f)-dt*.22)*132.;
    slope+=f*6.*cos(ring)*max(0.,1.-abs(ring)*.11)*tide*(1.-dt);
    for(int j=0;j<4;j++){
      vec2 delta=p-ripple[j].xy;
      float age=clock-ripple[j].z;
      if(age>=0.&&age<1.4){
        float r=length(delta);
        float s=r-age*1.24;
        float w=max(0.,1.-abs(s)*2.5);
        slope+=delta/max(.12,r)*sin(s*34.)*w*w*tide*(1.-age*.7)*1.8;
      }
    }
    float fresnel=pow(1.-clamp(eye.y+.048*slope.x,.0,1.),3.);
    vec2 st=mirror.xy/max(.01,mirror.w)*.5+.5;
    st+=vec2(.011,.031)*slope*(.47+.53*(1.-fresnel));
    vec3 reflection=texture2D(image,clamp(st,.001,.999)).rgb;
    vec3 tint=lamp(texture(field,coord(pos)))*vec3(.021,.052,.059)+vec3(.004,.016,.021);
    float gain=.4+fresnel*.49+waterY*.18;
    vec3 col=mix(haze(tint,dist),reflection,gain);
    float coverage=mix(.63*smoothstep(.49,.69,puddle),1.,tide);
    gl_FragColor=vec4(col,coverage*(.62+.32*fresnel+.17*waterY));
  }`;

// A small planar capture of the masonry, machinery silhouettes and lamps.
// Reuse the reflected view between captures and reproject it in world space.
// It never submits characters, fog sprites, world shadows or the post chain.
export function floodSurface(root,proxies,u) {
  const room=new THREE.Scene(), cam=new THREE.PerspectiveCamera();
  for(const mesh of proxies)room.add(mesh.clone());
  room.background=u.fogTint.value;
  const rt=new THREE.WebGLRenderTarget(400,224,{type:THREE.HalfFloatType});
  const bounce=new THREE.Matrix4(),eye=V3(1e4,0,0),dir=V3(),target=V3();
  const rings=Array.from({length:4},()=>V3(0,0,-9));
  const mat=new THREE.ShaderMaterial({
    transparent:true, depthWrite:false,
    uniforms:{...u,bounce:{value:bounce},image:{value:rt.texture},waves:{value:waveMap()},ripple:{value:rings}},
    vertexShader:waterVertex,fragmentShader:waterFragment
  });
  const water=new THREE.Mesh(new THREE.PlaneGeometry(44,46),mat);
  water.rotation.x=-Math.PI*.5;water.position.set(8,0,-14);
  water.renderOrder=-3;
  root.add(water);
  let stamp=-9,y=-1,ripple=0;
  const last=V3();
  water.onBeforeRender=(r,scene,camera)=>{
    if(scene.overrideMaterial||camera!==G.camera)return;
    const tick=u.clock.value;
    const depth=water.position.y;
    camera.getWorldDirection(target);
    const moved=camera.position.distanceToSquared(eye);
    const elapsed=tick-stamp;
    if(elapsed>=0 && elapsed<.17 && Math.abs(y-depth)<.005 && target.dot(dir)>.984 &&
        (moved<.0001||moved<.061&&elapsed<(G.quality==='low'?.055:.032))) return;
    stamp=tick;y=depth;
    dir.copy(target);eye.copy(camera.position);
    cam.position.copy(eye);cam.position.y=2*y-eye.y;
    dir.y*=-1;
    cam.up.set(0,1,0).applyQuaternion(camera.quaternion);cam.up.y*=-1;
    cam.lookAt(target.copy(cam.position).add(dir));
    dir.y*=-1;
    cam.projectionMatrix.copy(camera.projectionMatrix);
    cam.projectionMatrix.elements[0]*=.81;cam.projectionMatrix.elements[5]*=.81;
    cam.updateMatrixWorld();
    bounce.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
    const before=r.getRenderTarget();
    try{
      u.clipY.value=y;
      r.setRenderTarget(rt);r.clear();r.render(room,cam);
    } finally {
      r.setRenderTarget(before);u.clipY.value=-100;
    }
  };
  return {
    reset(){
      stamp=-9;last.set(0,0,7);
      for(const v of rings)v.z=-9;
    },
    set(flood){
      water.position.y=u.waterY.value=.009+.48*clamp(flood,0,1);
      const p=G.camera.position;
      if((last.x-p.x)**2+(last.z-p.z)**2>.24) {
        if(p.y<1.99&&water.position.y>.05)rings[ripple++%4].set(p.x,p.z,u.clock.value);
        last.copy(p);
      }
    }
  };
}
