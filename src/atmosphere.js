// Linear HDR sky and participating dust. Render the latter in the existing resolve pass,
// before the weapon. The resolved scene depth stops shafts at solid walls and actors.
import { G, THREE } from './core.js';

// Preserve the transparent ridges' original (far-to-near) triangle order.
// Contiguous ranges can be dropped only when their full AABB is outside
// the eye frustum. The index buffer changes only as a new range crosses it.
export class RidgeView {
  constructor(mesh,stride=384){
    this.mesh=mesh;
    this.transform=new THREE.Matrix4();
    this.frustum=new THREE.Frustum();
    this.blocks=[];
    const {index,attributes}=mesh.geometry;
    this.source=index.array.slice();
    this.range={...mesh.geometry.drawRange};
    index.setUsage(THREE.DynamicDrawUsage);
    const p=new THREE.Vector3();
    for(let begin=0;begin<index.count;begin+=stride){
      const end=Math.min(begin+stride,index.count),box=new THREE.Box3();
      for(let i=begin;i<end;i++)box.expandByPoint(p.fromBufferAttribute(attributes.position,this.source[i]));
      this.blocks.push({box:box.expandByScalar(.04),indices:this.source.subarray(begin,end),visible:true});
    }
  }
  restore(){
    // A replay can show this surface without another preflight pass.
    if(!this.blocks.some(b=>!b.visible))return;
    const g=this.mesh.geometry;
    g.index.array.set(this.source);g.index.clearUpdateRanges();g.index.needsUpdate=true;
    g.setDrawRange(this.range.start,this.range.count);
    for(const b of this.blocks)b.visible=true;
  }
  update(camera){
    const {mesh,transform,frustum,blocks}=this;
    if(!mesh.visible)return;
    mesh.updateWorldMatrix(true,false);
    transform.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(mesh.matrixWorld);
    frustum.setFromProjectionMatrix(transform);
    let changed=false;
    for(const b of blocks){
      const show=frustum.intersectsBox(b.box);
      if(show!==b.visible){b.visible=show;changed=true;}
    }
    if(!changed)return;
    const g=mesh.geometry,index=g.index;
    let count=0;
    for(const b of blocks)if(b.visible){
      index.array.set(b.indices,count);
      count+=b.indices.length;
    }
    g.setDrawRange(0,count);
    if(count){
      index.clearUpdateRanges();
      index.addUpdateRange(0,count);
      index.needsUpdate=true;
    }
  }
}

// The cloud field is smooth value noise. Store its repeating lattice once
// and do each octave's four-way interpolation in the texture unit.
export function cloudLattice() {
  const n=512, bytes=new Uint8Array(n*n), f=Math.fround;
  const fract=x=>f(x-Math.floor(x));
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=i-n/2, y=j-n/2;
    const a=fract(f(x*f(.1031))), b=fract(f(y*f(.103))), c=fract(f(x*f(.0973)));
    const k=f(f(f(a*f(b+f(33.33)))+f(b*f(c+f(33.33))))+f(c*f(a+f(33.33))));
    bytes[j*n+i]=Math.round(255*fract(f(f(f(a+k)+f(b+k))*f(c+k))));
  }
  const tex=new THREE.DataTexture(bytes,n,n,THREE.RedFormat);
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
  tex.minFilter=tex.magFilter=THREE.LinearFilter;
  tex.needsUpdate=true;
  return tex;
}

export const polarSky = `
uniform vec3 top, bot, sunDir;
uniform float uT, uFog, uPolar, uNight;
uniform sampler2D lattice;
varying vec3 vP;
float hash(vec2 p) {
  vec3 q = fract(p.xyx * vec3(.1031,.1030,.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(vec2 p) {
  vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return texture2D(lattice,(i+f+256.5)/512.).r;
}
float fbm(vec2 p) {
  float a=.52,s=0.;
  for (int i=0;i<5;i++) { s+=a*noise(p); p=mat2(1.62,1.22,-1.22,1.62)*p+2.4; a*=.5; }
  return s;
}
void main() {
  vec3 d=normalize(vP);
  float h=max(d.y,0.), sd=max(dot(d,sunDir),0.);
  vec2 wind=vec2(.012,.004)*uT;
  vec2 p=d.xz/(h+.14)*vec2(1.,1.45);
  float cloud=fbm(p*1.35+wind), veil=fbm(p*3.2-wind*.58+cloud*.7);
  float n=cloud*.74+veil*.35;
  float cut=smoothstep(.35,.75,n);
  vec3 col=mix(bot,top,pow(min(h*2.2,1.),.8));
  if(uNight>.5){
    vec3 pole=normalize(vec3(-.35,.32,-.9));
    float radius=length(d-pole);
    vec2 cell=p*135., fp=fwidth(cell);
    float footprint=max(fp.x,fp.y);
    float st=hash(floor(cell));
    float star=(1.-smoothstep(.3,1.25,footprint))*
      (1.-smoothstep(.29-.24*footprint,.51+.24*footprint,length(fract(cell)-.5)));
    float veilWind=p.x*.67+sin(p.y*1.54+uT*.055)*.38+uT*.047;
    float ribbons=pow(max(0.,1.-abs(d.y-.36-.1*sin(veilWind*3.6))*4.4),2.);
    float striations=noise(vec2(veilWind*23.,d.y*2.1));
    col=mix(bot,top,smoothstep(-.02,.32,h));
    col+=smoothstep(.9988,1.,st)*.79*star*smoothstep(.12,.33,h);
    col+=vec3(.035,.137,.117)*ribbons*(.59+.41*striations);
    col+=vec3(.34,.48,.73)*(.12*exp(-radius*6.)+.35*exp(-radius*20.));
    col+=vec3(1.87,2.12,2.22)*(.6+.48*noise(d.xz*140.))*(1.-smoothstep(.027,.029,radius));
    col=mix(col,vec3(.091,.143,.201),smoothstep(.32,.72,n)*.7*smoothstep(.03,.17,h));
    col+=vec3(.13,.045,.019)*exp(-h*12.)*pow(max(0.,-d.z),5.);
    col=mix(bot,col,smoothstep(.0,.132,h));
  } else if(uPolar>0.) {
    float bright=pow(sd,7.);
    float haze=exp(-abs(h-.09)*6.);
    vec3 warm=vec3(1.,.61,.32);
    col+=vec3(.22,.22,.22)*haze+warm*bright*.28;
    float lining=smoothstep(.36,.6,n)*(1.-smoothstep(.58,.78,n));
    vec3 ice=mix(top*1.1,bot*1.18,.27+veil*.56);
    ice+=warm*(.7*bright+.28*haze)*lining;
    ice*=1.32-.78*cut;
    float cover=smoothstep(.34,.71,n+.16*uPolar);
    col=mix(col,ice,cover*smoothstep(.01,.21,h)*.92);
    float t=1.-cover*.85;
    float a=length(d-sunDir);
    col+=warm*t*(1.05*pow(sd,15.)+.7*pow(sd,100.)+1.35*pow(sd,850.));
    col+=vec3(5.,3.8,2.15)*t*(1.-smoothstep(.019,.026,a));
    col=mix(bot,col,smoothstep(-.015,.16,d.y));
  } else {
    // Preserve the epilogue's own palettes.
    col=mix(col,mix(vec3(.42,.46,.52),vec3(.86,.88,.9),smoothstep(.4,.9,veil)),cut*smoothstep(.02,.25,h)*.75);
    col+=vec3(1.,.86,.68)*(pow(sd,18.)*.35+pow(sd,3.)*.08)*(1.-cut*.6);
    col=mix(col,bot,(1.-smoothstep(0.,.22,h))*uFog);
  }
  gl_FragColor=vec4(col,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function airShader(rt) {
  const cam=G.camera;
  return new THREE.ShaderMaterial({
    uniforms: {
      t:{value:rt.texture}, zBuf:{value:rt.depthTexture},
      scenePixels:{value:new THREE.Vector2()},
      projectionInv:{value:cam.projectionMatrixInverse}, cameraWorld:{value:cam.matrixWorld},
      dust:{value:0}, flicker:{value:1},
      pressure:{value:new THREE.Vector4()},refraction:{value:0},
    },
    depthTest:false, depthWrite:false,
    vertexShader:`
      varying vec2 vUv;
      void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}
    `,
    fragmentShader:`
      uniform sampler2D t, zBuf;
      uniform vec2 scenePixels;
      uniform mat4 projectionInv, cameraWorld;
      uniform float dust, flicker;
      uniform vec4 pressure;
      uniform float refraction;
      varying vec2 vUv;
      void main(){
        if(refraction<=0. && dust<=0.) {
          gl_FragColor=texelFetch(t,ivec2(gl_FragCoord.xy),0);
          return;
        }
        vec2 screenUv=vUv;
        // A short-lived compression front refracts only the background.
        // Read depth for the affected annulus; foreground cover remains still.
        if(refraction>0.){
          vec2 slope=vec2(projectionInv[0][0],projectionInv[1][1]);
          vec2 delta=((vUv*2.-1.)*slope*(-pressure.z)-pressure.xy)/pressure.w;
          float d2=dot(delta,delta);
          if(d2>.37&&d2<1.78){
            float z=texelFetch(zBuf,ivec2(gl_FragCoord.xy),0).x;
            float depth=1./(projectionInv[2][3]*(z*2.-1.)+projectionInv[3][3]);
            float visible=smoothstep(-.24,.32,depth+pressure.z);
            float phase=(sqrt(d2)-1.)*7.8;
            screenUv+=delta/slope*(refraction*visible*phase*exp(-phase*phase));
          }
        }
        vec2 uv=clamp(screenUv*scenePixels,vec2(.5),scenePixels-.5)/vec2(textureSize(t,0));
        vec3 c=texture2D(t,uv).rgb;
        if(dust>0.){
          float z=texelFetch(zBuf,ivec2(gl_FragCoord.xy),0).x;
          vec4 v=projectionInv*vec4(vUv*2.-1.,z*2.-1.,1.);
          vec3 delta=mat3(cameraWorld)*(v.xyz/v.w);
          vec3 origin=cameraWorld[3].xyz;
          float dist=length(delta);
          vec3 dir=delta/max(.001,dist);
          // The repeating 10 m bays give a constant cost independent of gallery length.
          float stride=min(19.,dist)/26.;
          vec3 seed=fract(gl_FragCoord.xyx*vec3(.1031,.1313,.1378));
          seed+=dot(seed,seed.yzx+33.33);
          float dither=fract((seed.x+seed.y)*seed.z);
          vec3 p=origin+dir*(stride*dither);
          float air=0.;
          for(int i=0;i<26;++i) {
            float h=4.-p.y;
            vec2 offset=vec2(p.x-1.5,mod(p.z+11.,10.)-5.);
            float r=.2+clamp(h,0.,4.)*.51;
            float cone=max(0.,1.-dot(offset,offset)/(r*r));
            float volume=cone*cone*smoothstep(-.05,.25,h)*smoothstep(-.5,.75,p.y);
            float lit=(abs(p.z+26.)<4.?flicker:1.)*step(-120.,p.z)*step(p.z,-2.);
            air+=volume*lit/(1.+h*h*.43);
            p+=dir*stride;
          }
          c+=vec3(1.,.49,.18)*air*stride*dust*.063;
          // Cool backscatter within the outer edge of the player's lamp.
          float beam=smoothstep(.88,.995,-normalize(v.xyz).z);
          c+=vec3(.010,.016,.022)*beam*(1.-exp(-dist*.1))*dust;
        }
        gl_FragColor=vec4(c,1.);
      }`,
  });
}
