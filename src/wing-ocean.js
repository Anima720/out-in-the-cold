import { THREE as T, mulberry32 } from './core.js';

// An overcast front breaking at sunrise. Both horizon and surface reflection
// use the same direction, colour and moving fractal noise lattice.
const weather=[
  'uniform sampler2D grains;',
  'uniform vec3 sunlight;',
  'uniform float seconds;',
  'float n(vec2 p){return texture2D(grains,(p+.5)/128.).r;}',
  'float noise5(vec2 p){',
  '  mat2 m=mat2(1.81,-.86,.86,1.81);',
  '  float v=.51*n(p);p=m*p;v+=.255*n(p);p=m*p;v+=.134*n(p);',
  '  p=m*p;v+=.071*n(p);p=m*p;return v+.03*n(p);',
  '}',
  'vec3 horizon(float sun){return vec3(.536,.67,.796)+vec3(.78,.311,.085)*pow(sun,5.);}',
  '#define finishWingColor(c) gl_FragColor=vec4(c,1.)'
];
const finish=['#include <tonemapping_fragment>','#include <colorspace_fragment>','}'];
const sky=[
  ...weather,
  'varying vec3 ray;',
  'void main(){',
  ' vec3 d=normalize(ray);float sun=max(0.,dot(d,sunlight)),h=max(.001,d.y);',
  ' float angle=pow(sun,8.);vec3 gold=vec3(.97,.536,.19);',
  ' vec3 sky=mix(horizon(sun),vec3(.042,.127,.232),smoothstep(0.,.67,h));',
  ' vec2 drift=vec2(seconds*.057,-seconds*.038);',
  ' vec2 p=d.xz*vec2(2.18,3.65)/(h+.113)+drift;',
  ' float cloud=noise5(p),light=noise5(p+vec2(.071,-.18));',
  ' float band=smoothstep(.14,.55,h+.217*(1.-angle));',
  ' float cover=smoothstep(.216,.527,cloud-.12+.206*band-.09*angle);',
  ' vec3 waterVapour=mix(vec3(.255,.332,.425),vec3(.089,.143,.208),smoothstep(.18,.78,cloud));',
  ' waterVapour+=vec3(.42,.357,.34)*max(0.,light-cloud+.084);',
  ' waterVapour+=vec3(.73,.381,.161)*angle*(.98-smoothstep(.225,.656,cloud));',
  ' sky=mix(sky,waterVapour,cover*smoothstep(.008,.106,h));',
  ' sky+=gold*(.34*angle+1.55*pow(sun,157.)+5.*pow(sun,2330.))*(1.-.86*cover);',
  ' sky+=vec3(15.,10.,4.)*smoothstep(.99981,.99991,sun)*(1.-.986*cover);',
  ' finishWingColor(sky);',...finish
].join('\n');

const water=[
  ...weather,
  'varying vec3 wp;varying vec3 slope;',
  'void main(){',
  ' vec3 view=normalize(cameraPosition-wp);float dist=length(cameraPosition-wp);',
  ' vec2 p=wp.xz;vec2 wind=vec2(seconds*.57,seconds*1.93);',
  ' vec2 w=texture2D(grains,(p*vec2(.49,1.14)-wind)*.0078125).rg-.5;',
  ' vec2 r=texture2D(grains,(p*vec2(1.24,3.75)+wind)*.0078125).gb-.5;',
  ' vec2 wr=(w*.192+r*.136)*(1.-.845*smoothstep(65.,860.,dist));',
  ' vec3 norm=normalize(slope+vec3(wr.x,0.,wr.y));',
  ' vec3 reflected=reflect(-view,norm);float spec=max(0.,dot(reflected,sunlight));',
  ' float fresnel=pow(1.-max(0.,dot(view,norm)),3.35);',
  ' vec3 base=mix(vec3(.013,.067,.088),vec3(.022,.145,.174),clamp(wp.y+16.1,0.,1.));',
  ' float sun=max(0.,dot(-view,sunlight));',
  ' vec3 foam=vec3(.661,.802,.849);vec3 sky=horizon(sun);',
  ' vec3 c=mix(base,sky*.654,.112+.597*fresnel);',
  ' c+=vec3(1.,.543,.21)*(.51*pow(spec,18.)+6.*pow(spec,416.));',
  ' float curl=abs(p.x)-min(13.5,1.74+(p.y+102.)*.236)-max(0.,p.y+99.)*.089;',
  ' float churn=(1.-smoothstep(1.,9.,abs(curl+w.x*3.1)))*smoothstep(-106.,-66.,p.y);',
  ' churn+=smoothstep(121.,142.,p.y)*(1.-smoothstep(6.,26.,abs(p.x)+r.y*5.));',
  ' float froth=smoothstep(.14,.84,noise5(p*vec2(.58,.24)-wind*1.51)+.196);',
  ' c=mix(c,foam,clamp(churn*froth+.49*smoothstep(.49,.72,wp.y+16.+w.x*.37)*froth,0.,1.));',
  ' finishWingColor(mix(c,sky,smoothstep(244.,1830.,dist)));',...finish
].join('\n');

export function buildOcean(kit,scene){
  const rnd=mulberry32(31767),data=Uint8Array.from({length:128*128*4},()=>rnd()*256);
  const field=kit.own(new T.DataTexture(data,128,128));
  field.wrapS=field.wrapT=T.RepeatWrapping;
  field.minFilter=field.magFilter=T.LinearFilter;field.needsUpdate=true;
  const sun=new T.Vector3(.386,.153,-.908).normalize();
  const uniforms={grains:{value:field},sunlight:{value:sun},seconds:{value:0}};
  const dome=new T.Mesh(kit.own(new T.SphereGeometry(3630,28,15)),kit.own(new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms,
    vertexShader:'varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:sky
  })));
  dome.name='Pacific dawn';dome.renderOrder=22;scene.add(dome);
  const shape=kit.own(new T.PlaneGeometry(2,2,148,180).rotateX(-Math.PI/2));
  const attr=shape.attributes.position;
  const curve=x=>x*(126+2974*x*x*x*x);
  for(let i=0;i<attr.count;i++)attr.setXYZ(i,curve(attr.getX(i)),-16,curve(attr.getZ(i))-127);
  const sea=new T.Mesh(shape,kit.own(new T.ShaderMaterial({
    uniforms,fragmentShader:water,
    vertexShader:[
      'varying vec3 wp;varying vec3 slope;uniform float seconds;',
      'void main(){wp=position;',
      ' vec3 a=vec3(.23*wp.x+.11*wp.z+1.36*seconds,.32*wp.x-.48*wp.z-2.21*seconds,.75*wp.x+.48*wp.z+3.48*seconds);',
      ' vec3 amp=vec3(.361,.157,.109);wp.y+=dot(sin(a),amp);',
      ' vec3 wave=amp*cos(a);slope=vec3(-dot(vec3(.23,.32,.75),wave),1.,-dot(vec3(.11,-.48,.48),wave));',
      ' gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}'
    ].join('\n')
  })));
  sea.name='swell and bow wake';scene.add(sea);
  scene.fog=new T.FogExp2(0xb1c5d4,.00275);
  scene.background=new T.Color(0x9bb5ca);
  const light=new T.DirectionalLight(0xffd5a3,3.225);
  light.position.copy(sun);light.position.y+=.23;
  const rim=new T.DirectionalLight(0x94cdea,.719);
  rim.position.set(-.67,.184,.71);
  scene.add(light,rim,new T.HemisphereLight(0xdcefff,0x8497a8,2.057));
  return function update(t,camera){
    uniforms.seconds.value=t;dome.position.copy(camera.position);
  };
}
