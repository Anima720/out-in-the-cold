// Linear HDR sky and participating dust. Render the latter in the existing resolve pass,
// before the weapon. The resolved scene depth stops shafts at solid walls and actors.
import { G, THREE } from './core.js';
import { polarLights } from './polar-light.js';
import { focusUniforms,lensGLSL } from './focus.js';
import { volumeBindings,volumeResolve } from './sun-volume.js';
import { sootBindings,sootGLSL } from './soot-shadow.js';
import { resolveAO } from './horizon.js';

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

// The same lattice drives the sky, ridges and snow. The red channel still
// interpolates as scalar noise. The other channels carry the three adjacent
// values, so a height and both derivatives need just one texel fetch.
export function cloudLattice() {
  const n=512, bytes=new Uint8Array(4*n*n), f=Math.fround;
  const fract=x=>f(x-Math.floor(x));
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=i-n/2, y=j-n/2;
    const a=fract(f(x*f(.1031))), b=fract(f(y*f(.103))), c=fract(f(x*f(.0973)));
    const k=f(f(f(a*f(b+f(33.33)))+f(b*f(c+f(33.33))))+f(c*f(a+f(33.33))));
    bytes[4*(j*n+i)]=Math.round(255*fract(f(f(f(a+k)+f(b+k))*f(c+k))));
  }
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const k=4*(j*n+i),right=(i+1)%n,above=(j+1)%n*n;
    bytes[k+1]=bytes[4*(j*n+right)];
    bytes[k+2]=bytes[4*(above+i)];
    bytes[k+3]=bytes[4*(above+right)];
  }
  const tex=new THREE.DataTexture(bytes,n,n,THREE.RGBAFormat);
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
  tex.minFilter=tex.magFilter=THREE.LinearFilter;
  tex.needsUpdate=true;
  return tex;
}

export const fieldGradient = `
vec3 fieldSlope(sampler2D grid,vec2 p){
  ivec2 i=(ivec2(floor(p))+ivec2(256))&ivec2(511);
  vec4 z=texelFetch(grid,i,0);
  vec2 f=fract(p),s=f*f*(3.-2.*f);
  vec2 q=mix(z.rb,z.ga,s.x);
  vec2 grad=vec2(mix(z.g-z.r,z.a-z.b,s.y),q.y-q.x);
  return vec3(mix(q.x,q.y,s.y),grad*(6.*f*(1.-f)));
}`;

export const polarSky = `
uniform vec3 top, bot, sunDir;
uniform float uT, uFog, uPolar, uNight;
uniform sampler2D lattice;
varying vec3 vP;
${fieldGradient}
float hash(vec2 p) {
  vec3 q = fract(p.xyx * vec3(.1031,.1030,.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(vec2 p) {
  vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return texture2D(lattice,(i+f+256.5)/512.).r;
}
${polarLights}
const mat2 turn=mat2(1.62,1.22,-1.22,1.62);
// The broad bank casts its own shadow. Limit the finer layer to the
// available angular resolution, especially close to the horizon.
float detail(vec2 p,float footprint){
  float sum=0.,a=.56;
  for(int i=0;i<3;++i){
    sum+=(noise(p)-.5)*a*(1.-smoothstep(.42,1.35,footprint));
    a*=.5; footprint*=2.03; p=turn*p+2.4;
  }
  return .5+sum;
}
void main() {
  vec3 d=normalize(vP);
  float h=max(d.y,0.), sd=clamp(dot(d,sunDir),0.,1.);
  vec2 wind=vec2(.012,.004)*uT;
  vec2 p=d.xz/(h+.14)*vec2(1.,1.45);
  vec2 footprint=fwidth(p),bank=p*1.35+wind;
  float stepPx=max(footprint.x,footprint.y);
  vec3 loft=fieldSlope(lattice,bank);
  bank=turn*bank+2.4;
  vec3 roll=fieldSlope(lattice,bank);
  float cloud=loft.x*.52+roll.x*.26+.22*detail(turn*bank+2.4,5.55*stepPx);
  float veil=detail(p*3.2-wind*.58+cloud*.7,3.2*stepPx);
  float wisps=(noise(p*vec2(14.,24.)+wind*3.1+veil*1.73)-.5)*
    (1.-smoothstep(.36,1.04,stepPx*24.));
  float n=cloud*.74+veil*.35+wisps*.083;
  vec3 col=mix(bot,top,pow(min(h*2.2,1.),.8));
  float pixel=clamp(length(fwidth(d))*.525, .00006,.019);
  float optical=clamp(n+.114*uPolar+.092*uStormSky,0.,1.);
  float cover=smoothstep(.34,.716,optical);
  float core=smoothstep(.51,.898,optical);
  vec2 slope=loft.yz*.52+(roll.yz*turn)*.26;
  float face=clamp(.49-.85*dot(slope,sunDir.xz),0.,1.);
  // Sample the bank above and ahead of the illuminated edge. Grazing
  // light is screened farther into the cloud at sunrise.
  vec2 incident=sunDir.xz*vec2(1.,1.45)*(.19+.21*uDawn);
  vec2 base=p*1.35+wind;
  float upstream=.6*noise(base+incident)+.4*noise(turn*(base+.35*incident)+2.4);
  float silver=clamp(.45+(cloud-upstream)*1.61+.62*(face-.5),.012,1.);
  float feather=smoothstep(.32,.57,n)*(1.-smoothstep(.56,.79,n));
  float through=1.-cover*(.476+.507*core);
  if(uPolar>0.) {
    float bright=pow(sd,6.);
    float haze=exp(-abs(h-.079)*7.56);
    float altitude=smoothstep(.019,.21,h);
    vec3 warm=mix(vec3(1.,.769,.563),vec3(1.,.476,.163),uDawn);
    vec3 vapour=mix(1.14*top,bot,.17+.45*veil);
    vapour*=1.24-.823*core+.38*silver+.21*wisps;
    vapour*=mix(vec3(1.),vec3(.81,.889,1.03),core);
    vapour+=warm*(.514*bright+.192*haze)*feather*(.236+1.1*silver);
    vec3 high=mix(top,vec3(.054,.123,.232),.42*uDawn);
    vec3 air=mix(bot,high,pow(min(h*1.991,1.),.82));
    air+=vec3(.171,.17,.169)*haze+warm*bright*(.13+.108*uDawn);
    air+=warm*exp(-abs(h-.151)*8.)*uDawn*(.085+.34*bright);
    float sweep=detail((p+wind*.54)*vec2(3.14,17.2),stepPx*14.);
    air+=vec3(.124,.144,.159)*smoothstep(.41,.8,sweep)*smoothstep(.16,.46,h);
    col=mix(air,vapour,cover*altitude*.964);
    vec3 edge=warm*(.48+.53*silver)*pow(sd,14.)*feather;
    col+=edge*(.49+.57*uDawn);
    float a=length(d-sunDir);
    col+=lowSun(d,pixel,a,sd,core,through)*(1.-.51*uStormSky);
    col=mix(bot,col,smoothstep(-.021,.144,d.y));
  } else {
    // Preserve the epilogue's own palettes.
    float cut=smoothstep(.35,.75,n);
    col=mix(col,mix(vec3(.42,.46,.52),vec3(.86,.88,.9),smoothstep(.4,.9,veil)),cut*smoothstep(.02,.25,h)*.75);
    col+=vec3(1.,.86,.68)*(pow(sd,18.)*.35+pow(sd,3.)*.08)*(1.-cut*.6);
    col=mix(col,bot,(1.-smoothstep(0.,.22,h))*uFog);
  }
  // Keep the moon above the ridge until it fades. The sun emerges
  // separately, instead of the moon itself changing colour and falling.
  if(uNight>.105){
    vec3 axis=uDawn>.001?normalize(vec3(.395,.524,-.78)):sunDir;
    float a=length(d-axis);
    float phase=pow(clamp(dot(d,axis),0.,1.),10.);
    vec3 sky=mix(bot,top,smoothstep(-.009,.365,h));
    float open=clamp(1.-.89*cover-.31*uStormSky,0.,1.);
    sky+=constellations(d,pixel)*open*smoothstep(.133,.378,h);
    if(d.y>.04&&d.y<.83)
      sky+=curtain(d,pixel)*smoothstep(.044,.189,h)*(.24+.69*open)*(1.-.78*uStormSky);
    vec3 reflected=vec3(.36,.59,.87);
    vec3 halo=reflected*(.112*exp(-a*5.3)+.342*exp(-a*28.)+.018*exp(-abs(a-.382)*93.));
    vec3 ice=mix(vec3(.046,.085,.145),vec3(.071,.143,.224),face*.46+.34*veil);
    ice*=1.19-.91*core+.26*silver+.27*wisps;
    ice+=reflected*feather*(.01+.129*phase)*(.31+.86*silver);
    float cloudEnd=smoothstep(.024,.183,h);
    sky=mix(sky,ice,cover*cloudEnd*.72);
    float moonlight=1.-smoothstep(.24,.94,uDawn);
    sky+=halo*(.342+.62*through)*moonlight;
    sky+=lunarDisc(d,axis,pixel,a)*(.21+.79*through)*(1.-.71*uStormSky)*moonlight;
    sky+=vec3(.109,.044,.018)*exp(-h*11.)*pow(max(0.,-d.z),5.);
    col=mix(col,mix(bot,sky,smoothstep(.0,.136,h)),smoothstep(.105,.602,uNight));
  }
  gl_FragColor=vec4(col,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function airShader(rt) {
  const cam=G.camera;
  return new THREE.ShaderMaterial({
    uniforms: {
      ...focusUniforms(), ...volumeBindings(),...sootBindings(),
      t:{value:rt.texture}, zBuf:{value:rt.depthTexture},
      scenePixels:{value:new THREE.Vector2()},
      projectionInv:{value:cam.projectionMatrixInverse}, cameraWorld:{value:cam.matrixWorld},
      contact:{value:null},shade:{value:false},occlusion:{value:1},
      reflected:{value:null},bounce:{value:false},
      dust:{value:0}, mineHeads:{value:new Float32Array(48)},
      pressure:{value:new THREE.Vector4()},refraction:{value:0},
    },
    depthTest:false, depthWrite:false,
    vertexShader:`
      varying vec2 vUv;
      void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}
    `,
    fragmentShader:`
      uniform sampler2D t;
      uniform highp sampler2D zBuf;
      uniform vec2 scenePixels;
      uniform mat4 projectionInv, cameraWorld;
      uniform float dust, occlusion;
      uniform vec4 mineHeads[12];
      uniform vec4 pressure;
      uniform float refraction;
      varying vec2 vUv;
      ${resolveAO}
      ${sootGLSL}
      ${volumeResolve}
      ${lensGLSL}
      void main(){
        if(!shade && sootCount==0 && scattering.w<=0. && refraction<=0. && dust<=0. && aperture.z<.48) {
          gl_FragColor=texelFetch(t,ivec2(gl_FragCoord.xy),0);
          return;
        }
        vec2 screenUv=vUv;
        // A short-lived compression front refracts only the background.
        // Read depth for the affected annulus; foreground cover remains still.
        if(refraction>0.){
          vec2 slope=vec2(projectionInv[0][0],projectionInv[1][1]);
          vec2 delta=(((vUv*2.-1.)*slope+projectionInv[3].xy)*(-pressure.z)-pressure.xy)/pressure.w;
          float d2=dot(delta,delta);
          if(d2>.37&&d2<1.78){
            float z=texelFetch(zBuf,ivec2(gl_FragCoord.xy),0).x;
            float depth=1./(projectionInv[2][3]*(z*2.-1.)+projectionInv[3][3]);
            float visible=smoothstep(-.24,.32,depth+pressure.z);
            float phase=(sqrt(d2)-1.)*7.8;
            screenUv+=delta/slope*(refraction*visible*phase*exp(-phase*phase));
          }
        }
        vec2 px=clamp(screenUv*scenePixels,vec2(.5),scenePixels-.5);
        vec3 c=texture2D(t,px/vec2(textureSize(t,0))).rgb;
        float az=projectionInv[2][3];
        c=focalColour(t,zBuf,px,scenePixels,vec2(2.*az,projectionInv[3][3]-az),c);
        if(shade){
          float z=texelFetch(zBuf,ivec2(px),0).x;
          float depth=1./(projectionInv[2][3]*(z*2.-1.)+projectionInv[3][3]);
          // Light emitted by a lamp or a fire isn't ambient illumination.
          float l=dot(c,vec3(.23,.68,.09));
          float ambient=(1.-.38*smoothstep(.37,1.52,l))*(1.-smoothstep(1.51,3.1,l));
          vec4 light=contactAt(screenUv,depth);
          float ao=min(.82,light.x*ambient*occlusion);
          c=c*(1.-ao*vec3(1.,.968,.906))+diffuseReturn(c,light,ambient*occlusion);
        }
        if(sootCount>0){
          float z=texelFetch(zBuf,ivec2(px),0).r;
          vec4 hit=projectionInv*vec4(screenUv*2.-1.,z*2.-1.,1.);
          vec3 pos=cameraWorld[3].xyz+mat3(cameraWorld)*(hit.xyz/hit.w);
          float ambient=1.-smoothstep(.396,1.948,dot(c,vec3(.217,.712,.071)));
          c*=mix(1.,extinction(pos),ambient);
        }
        if(scattering.w>.0001){
          float z=texelFetch(zBuf,ivec2(px),0).x;
          float depth=1./(az*(z*2.-1.)+projectionInv[3][3]);
          c=sunlightInAir(c,screenUv,depth,vec2(projectionInv[0][0],projectionInv[1][1]));
        }
        if(dust>0.){
          float z=texelFetch(zBuf,ivec2(gl_FragCoord.xy),0).x;
          vec4 v=projectionInv*vec4(vUv*2.-1.,z*2.-1.,1.);
          vec3 delta=mat3(cameraWorld)*(v.xyz/v.w);
          vec3 origin=cameraWorld[3].xyz;
          float dist=length(delta);
          vec3 dir=delta/max(.001,dist);
          // Only a narrow strip of the mine intersects the amber light
          // cones. Clip the sample range but keep the same integration
          // lattice so that crossing its bounds never changes the phase.
          vec3 inv=mix(vec3(-1.),vec3(1.),step(vec3(0.),dir))/max(abs(dir),vec3(.00001));
          vec3 ta=(vec3(-2.84,-.5,-120.)-origin)*inv;
          vec3 tb=(vec3(5.73,4.1,-2.)-origin)*inv;
          vec3 lo=min(ta,tb),hi=max(ta,tb);
          float entry=max(0.,max(lo.x,max(lo.y,lo.z)));
          float exitDist=min(min(dist,19.),min(hi.x,min(hi.y,hi.z)));
          float stride=min(19.,dist)/26.;
          vec3 seed=fract(gl_FragCoord.xyx*vec3(.1031,.1313,.1378));
          seed+=dot(seed,seed.yzx+33.33);
          float dither=fract((seed.x+seed.y)*seed.z);
          float first=clamp(ceil(entry/stride-dither),0.,26.);
          float last=clamp(floor(exitDist/stride-dither)+1.,0.,26.);
          vec3 p=origin+dir*(stride*(dither+first));
          float air=0.;
          for(int i=int(first);i<int(last);++i) {
            float index=clamp(floor((-p.z-1.)*.1),0.,11.);
            vec4 head=mineHeads[int(index)];
            float h=head.y-p.y;
            vec2 offset=vec2(p.x-head.x-head.z*h,p.z+6.+index*10.);
            float r=.2+clamp(h,0.,4.)*.51;
            float cone=max(0.,1.-dot(offset,offset)/(r*r));
            float volume=cone*cone*smoothstep(-.05,.25,h)*smoothstep(-.5,.75,p.y);
            air+=volume*head.w/(1.+h*h*.43);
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
