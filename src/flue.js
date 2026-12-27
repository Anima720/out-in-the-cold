// Steam condensing in the cold crosswind. The density moves through
// a curved stream tube, with a tight core at the lip and a broad wake.
// Render only the rays through the volume above the boiler house.
import { G,THREE as T } from './core.js';
import { billowField } from './billow-field.js';

const vertex=`
  varying vec3 head,ray;
  void main(){
    vec3 world=(modelMatrix*vec4(position,1.)).xyz;
    head=position;
    ray=world-cameraPosition;
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
  }`;
const fragment=`
  precision highp sampler3D;
  uniform sampler3D curl;
  uniform vec3 sun;
  uniform float time,haze;
  varying vec3 head,ray;
  void main(){
    vec3 dir=normalize(ray);
    vec3 wall=(sign(dir)*vec3(32.,14.,12.)-head)/(dir+vec3(.000001));
    float stop=min(min(wall.x,wall.y),wall.z);
    if(stop<=0.)discard;
    float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    float dist=.117+.395*jitter;
    vec3 sum=vec3(0.);
    float through=1.;
    vec3 origin=head+vec3(-29.,14.,0.);
    float scatter=pow(max(0.,dot(dir,sun)),9.);
    for(int i=0;i<33;++i){
      if(dist>stop||through<.033)break;
      vec3 p=origin+dir*dist;
      float s=max(0.,-.9*p.x+.43589*p.y);
      float h=.43589*p.x+.9*p.y;
      float loft=11.67*(1.-exp(-s*.185))-.369*s;
      float run=sin(.267*s-.62*time);
      float width=1.29+.249*sqrt(s)+.087*s;
      vec2 crossFlow=vec2(h-loft,p.z);
      crossFlow.y+=.187*width*run+.051*s;
      float r=length(crossFlow);
      float beyond=r-1.52*width;
      float stride=.398+.026*s;
      if(beyond>0.){
        dist+=max(stride,beyond*.488);continue;
      }
      // The coordinates travel with the gas, including the broad rolls.
      vec3 uv=vec3(s-time*4.32,crossFlow.x+.415*run,crossFlow.y)*.047;
      vec4 eddy=textureLod(curl,uv,0.);
      vec4 filaments=textureLod(curl,uv*2.46+eddy.bag*.186+vec3(time*.046,0.,.12),0.);
      vec2 core=crossFlow/width+(eddy.ba-.5)*mix(.123,.92,smoothstep(.35,9.,s));
      float d=1.-length(core)+.84*(eddy.r-.5)+.467*(filaments.r-.5)+.192*(filaments.g-.511);
      float rho=smoothstep(-.077,.563,d)*(1.-smoothstep(5.,59.,s));
      rho*=1.-smoothstep(1.24,1.52,r/width);
      if(rho>.001){
        vec3 key=vec3(-.9*sun.x+.43589*sun.y,.43589*sun.x+.9*sun.y,sun.z);
        float lit=textureLod(curl,uv+key*.117,0.).r;
        float slope=dot(key.yz,core)+1.61*(eddy.r-lit);
        float edge=smoothstep(-.36,.73,slope);
        vec3 vapor=mix(vec3(.087,.102,.124),vec3(.464,.432,.382),edge);
        vapor+=vec3(.77,.597,.435)*scatter*(.14+.77*edge)*(1.-.54*rho);
        float lambert=.289+1.46/(1.+width);
        float alpha=1.-exp(-stride*rho*lambert*.596);
        float fog=haze*(dist+length(ray));
        float weight=through*alpha*exp(-.65*fog*fog);
        sum+=vapor*weight;
        through-=weight;
      }
      dist+=stride;
    }
    if(through>.998)discard;
    gl_FragColor=vec4(sum,1.-through);
  }`;

export function flue(group,x,y,z,sun){
  const uniforms={curl:{value:billowField()},time:{value:0},sun:{value:sun},haze:{value:0}};
  const mat=new T.ShaderMaterial({
    uniforms,vertexShader:vertex,fragmentShader:fragment,
    depthWrite:false,premultipliedAlpha:true,transparent:true
  });
  const plume=new T.Mesh(new T.BoxGeometry(64,28,24),mat);
  plume.position.set(x-29,y+14,z);
  plume.name='Concentrator / steam';
  plume.onBeforeRender=(renderer,scene)=>{
    uniforms.time.value=G.t;
    uniforms.haze.value=scene.fog?.density||0;
  };
  group.add(plume);
  return plume;
}
