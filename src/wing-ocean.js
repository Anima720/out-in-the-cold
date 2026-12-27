import { THREE as T, mulberry32 } from './core.js';
import { escorts } from './wing-hull.js';

// The fleet remains in deck coordinates. Both waves and turbulence advect
// past it, so a cut never resets the wake or the direction of the moon.
const weather=`
uniform sampler2D grains;
uniform vec3 moon;
uniform float seconds;
float n(vec2 p){return texture2D(grains,(p+.5)/128.).r;}
float fractal(vec2 p){
  mat2 m=mat2(1.81,-.86,.86,1.81);
  float v=.51*n(p);p=m*p;v+=.255*n(p);p=m*p;v+=.134*n(p);
  p=m*p;v+=.071*n(p);p=m*p;return v+.03*n(p);
}
vec3 horizon(float s){
  return vec3(.042,.083,.142)+vec3(.092,.152,.211)*pow(s,6.);
}
`;
const finish=`
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const sky=weather+`
varying vec3 ray;
void main(){
  vec3 d=normalize(ray);
  float h=max(.001,d.y),a=max(0.,dot(moon,d));
  vec3 c=mix(horizon(a),vec3(.003,.008,.031),smoothstep(0.,.48,h));
  vec2 drift=vec2(seconds*.037,-seconds*.024);
  vec2 p=d.xz*vec2(3.1,5.4)/(h+.114)+drift;
  float cl=fractal(p);
  float rim=fractal(p+vec2(.074,-.17));
  float open=pow(a,23.);
  float cover=smoothstep(.351,.623,cl+.06*smoothstep(.04,.29,h)-.186*open);
  vec3 billow=mix(vec3(.092,.137,.214),vec3(.008,.017,.049),smoothstep(.24,.69,cl));
  billow+=vec3(.21,.33,.46)*max(0.,rim-cl+.023)*(.39+1.75*open);
  float line=.167+.064*sin(6.4*d.x-.31*d.z+.12*seconds)+.061*n(vec2(d.x*5.,d.z*3.));
  float veil=h-line;
  float curtains=exp(-13.*abs(veil))*smoothstep(-.021,.007,veil);
  float folds=.24+.51*n(vec2(21.*d.x,23.*d.z)+drift)+.25*n(vec2(137.*d.x,169.*d.z));
  c+=vec3(.012,.116,.091)*curtains*folds;
  vec2 st=d.xz*489./(h+.35);
  vec2 star=texture2D(grains,(floor(st)+.5)/128.).gb;
  float point=1.-smoothstep(.01,.29,length(fract(st)-.52));
  c+=vec3(.51,.72,1.)*point*step(.979,star.r)*star.g*smoothstep(.12,.41,h);
  c=mix(c,billow,cover*smoothstep(.009,.085,h));
  vec3 silver=vec3(.54,.788,1.);
  c+=silver*(.121*open+.32*pow(a,174.)+.43*pow(a,1640.))*(1.-.93*cover)*smoothstep(.003,.137,h);
  float orb=1.-smoothstep(.0161,.0177,length(d-moon));
  c+=silver*orb*(1.94+1.44*n(d.xy*240.))*(1.-.92*cover);
`+finish;

const water=weather+`
varying vec3 wp;
varying vec3 slope;
#ifdef GUNLINE
  uniform vec4 pressure[3];
  uniform int mirrorMode;
  uniform sampler2D mirrorImage;
  uniform mat4 mirrorVP;
#endif
float trail(vec2 p,float size,float noise){
  p/=size;
  float off=abs(p.x)-3.-max(p.y+47.,0.)*.102;
  float track=1.-smoothstep(.6,4.,abs(off+noise*2.6));
  track+=smoothstep(35.,51.,p.y)*(1.-smoothstep(2.,14.,abs(p.x+noise*3.)));
  return track*smoothstep(-57.,-28.,p.y)*(1.-smoothstep(61.,304.,p.y));
}
void main(){
  vec3 view=normalize(cameraPosition-wp);
  float dist=length(cameraPosition-wp);
  vec2 p=wp.xz;
  vec2 wind=vec2(seconds*.63,seconds*3.22);
  vec2 w=texture2D(grains,(p*vec2(.56,1.27)-wind)/128.).rg-.5;
  vec2 r=texture2D(grains,(p*vec2(1.36,4.23)+wind)/128.).gb-.5;
  vec2 wr=(w*.227+r*.138)*(1.-.85*smoothstep(72.,860.,dist));
  vec3 norm=normalize(slope+vec3(wr.x,0.,wr.y));
  vec3 refl=reflect(-view,norm);
  float spec=max(0.,dot(refl,moon)),a=max(0.,dot(-view,moon));
  float fresnel=pow(clamp(1.-dot(view,norm),0.,1.),3.18);
  vec3 fog=horizon(a);
  vec3 c=mix(vec3(.003,.014,.028),vec3(.008,.043,.061),clamp(wp.y+16.38,0.,1.));
  c=mix(c,fog*.63,.062+.679*fresnel);
  c+=vec3(.41,.744,.99)*(.067*pow(spec,16.)+.344*pow(spec,138.)+2.72*pow(spec,1171.));
  // Orange and cool work lights broken up by near-field chop.
  vec2 rays=p+refl.xz*12./max(.09,refl.y);
  float hit=1.-smoothstep(2.,17.,abs(abs(rays.x)-21.));
  float pools=pow(max(0.,cos(.257*rays.y)),5.);
  c+=hit*smoothstep(.043,.154,refl.y)*(1.-smoothstep(100.,153.,abs(rays.y)))*
     mix(vec3(.013,.081,.131),vec3(.284,.126,.037),pools)*(.47+w.y);
  #ifdef GUNLINE
    if(mirrorMode==1){
      vec4 image=mirrorVP*vec4(wp.x,-16.,wp.z,1.);
      vec2 loc=image.xy/max(.001,image.w)*.5+.5;
      vec2 bend=(mat3(viewMatrix)*vec3(norm.x,0.,norm.z)).xy;
      // Fragment the waterline horizontally. Long vertical glints follow
      // the swell; the broad lobe remains stable on distant wave crests.
      loc+=bend*vec2(.105,.474)+vec2(wr.x*.036,wr.y*.192);
      vec2 border=min(loc,1.-loc);
      float bounds=smoothstep(.005,.063,min(border.x,border.y));
      vec3 reflected=textureLod(mirrorImage,loc,1.17+length(wr)*4.65).rgb;
      c=mix(c,reflected*vec3(.81,.894,.962),(.217+.511*fresnel)*bounds);
    }
    // Use the ignition positions, not the recoiling barrels. The flash
    // travels with the reflection vector. Pressure reaches the surface
    // later and kicks a thin, broken scarf of spray off the swells.
    float wash=0.;
    for(int i=0;i<3;i++){
      float age=pressure[i].w;
      if(age<0.||age>.68)continue;
      vec3 delta=pressure[i].xyz-wp;
      float range=max(1.,length(delta));
      float cover=smoothstep(9.,18.,wp.x);
      float glint=max(0.,dot(refl,delta/range));
      float profile=pow(glint,29.)*.51+pow(glint,194.)*2.5+pow(glint,540.)*5.3;
      float lit=exp(-age*7.4)*cover*min(1.,644./(range*range));
      c+=vec3(1.,.349,.076)*lit*(.18+profile);
      float front=abs(range-age*123.+w.x*.68);
      wash+=cover*(1.-smoothstep(.46,4.8,front))*(1.-smoothstep(.155,.57,age));
    }
  #endif
  float bow=max(0.,p.y+99.);
  float curl=abs(p.x)-min(13.5,.7+bow*.44)-bow*.082;
  float churn=(1.-smoothstep(1.,8.+.025*bow,abs(curl+w.x*3.7)))*smoothstep(-104.,-82.,p.y);
  churn*=1.-smoothstep(42.,269.,p.y);
  churn+=smoothstep(127.,146.,p.y)*(1.-smoothstep(7.,32.+bow*.038,abs(p.x)+r.y*5.))*(1.-smoothstep(199.,583.,p.y));
  ${escorts.map(([x,z,k])=>'churn+=trail(p-vec2('+x.toFixed(1)+','+z.toFixed(1)+'),'+k.toFixed(3)+',w.x);').join('\n  ')}
  float foam=smoothstep(.201,.81,fractal(p*vec2(.39,.17)-wind*.51)+r.x*.172);
  float crest=smoothstep(.57,.89,wp.y+16.+w.x*.371);
  #ifdef GUNLINE
    c=mix(c,vec3(.364,.47,.55),min(.91,wash*(.15+.79*foam+.21*crest)));
  #endif
  c=mix(c,vec3(.217,.372,.491),clamp((churn*1.39+.43*crest)*foam,0.,1.));
  c=mix(c,fog,smoothstep(246.,1640.,dist));
`+finish;

const surge=`
varying vec3 wp;
varying vec3 slope;
uniform float seconds;
void main(){
  wp=position;
  vec4 kx=vec4(.074,.23,.32,.75),kz=vec4(-.105,.11,-.48,.48);
  vec4 a=kx*wp.x+kz*wp.z+vec4(.93,-1.36,2.21,-3.48)*seconds;
  vec4 amp=vec4(.371,.279,.151,.081);
  wp.y+=dot(sin(a),amp);
  vec4 wave=amp*cos(a);
  slope=vec3(-dot(kx,wave),1.,-dot(kz,wave));
  gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}
`;

export function buildOcean(kit,scene,gunline=false,pressure=null){
  const rnd=mulberry32(31767),data=Uint8Array.from({length:128*128*4},()=>rnd()*256);
  const field=kit.own(new T.DataTexture(data,128,128));
  field.wrapS=field.wrapT=T.RepeatWrapping;
  field.minFilter=field.magFilter=T.LinearFilter;field.needsUpdate=true;
  const moon=(gunline?new T.Vector3(-.62,.135,.79):new T.Vector3(.236,.269,-.945)).normalize();
  const uniforms={grains:{value:field},moon:{value:moon},seconds:{value:0}};
  const dome=new T.Mesh(kit.own(new T.SphereGeometry(3630,28,15)),kit.own(new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms,
    vertexShader:'varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:sky
  })));
  dome.name='Pacific • moonrise';dome.renderOrder=22;scene.add(dome);
  const shape=kit.own(new T.PlaneGeometry(2,2,166,194).rotateX(-Math.PI/2));
  const attr=shape.attributes.position;
  const curve=x=>x*(126+2974*x*x*x*x);
  for(let i=0;i<attr.count;i++)attr.setXYZ(i,curve(attr.getX(i)),-16,curve(attr.getZ(i))-127);
  if(pressure)uniforms.pressure={value:pressure};
  const sea=new T.Mesh(shape,kit.own(new T.ShaderMaterial({
    uniforms,defines:pressure?{GUNLINE:1}:{},fragmentShader:water,vertexShader:surge
  })));
  sea.name='swell and bow wake';scene.add(sea);
  scene.fog=new T.FogExp2(0x3e5471,.00223);
  scene.background=new T.Color(0x3e5471);
  if(gunline)scene.fog.density=.00142;
  const light=new T.DirectionalLight(0xa4d6ff,2.41);
  if(gunline)light.name='Battery key';
  light.position.copy(moon);light.position.y+=.17;
  const rim=new T.DirectionalLight(0xffbc81,1.29);
  rim.position.set(-.66,.248,.85);
  if(gunline){rim.position.set(.86,.47,-.38);rim.intensity=.86;}
  const work=new T.PointLight(0xffbb78,99,19,2);
  work.position.set(5.63,5.15,-7.07);
  const thrust=new T.PointLight(0xff7230,0,14,2);
  scene.add(light,rim,work,thrust,new T.HemisphereLight(0xa8d5ff,0x626e84,gunline?1.15:1.48));
  return function update(t,camera,plane,power){
    uniforms.seconds.value=t;dome.position.copy(camera.position);
    thrust.position.set(0,-.18,9.433).applyQuaternion(plane.quaternion).add(plane.position);
    thrust.intensity=power*power*(53+6*Math.sin(43*t));
  };
}
