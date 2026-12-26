// A camera-space volume shared across both sides of the cut. No scene,
// light, G.camera or post-process target is touched by the transfer.
import { THREE as T, clamp, smooth, mulberry32 } from './core.js';
import { passageWind, prepareWind } from './watch-clouds-wind.js';

// Periodic 32³ lattice. Pack the extinction field and a directional
// self-shadow approximation together so every ray sample is one lookup.
// The immutable bytes are shared between flights. Level 0 is deliberately
// smooth enough for four-step mobile rays.
const n=32;
let lattice;
function cloudVolume(){
  if(!lattice){
    const N=n*n*n,rnd=mulberry32(6308),density=new Float32Array(N);
    const bytes=new Uint8Array(4*N);
    for(const [period,gain] of [[8,.583],[16,.261]]){
      const field=new Float32Array(period**3);
      for(let k=0;k<field.length;k++)field[k]=rnd();
      const low=new Uint8Array(n),high=new Uint8Array(n),frac=new Float32Array(n);
      for(let i=0;i<n;i++){
        const u=i*period/n;
        low[i]=Math.floor(u);high[i]=(low[i]+1)%period;frac[i]=smooth(u-low[i]);
      }
      for(let z=0,k=0;z<n;z++)for(let y=0;y<n;y++){
        const z0=low[z]*period,z1=high[z]*period;
        const a=(z0+low[y])*period,b=(z0+high[y])*period;
        const c=(z1+low[y])*period,d=(z1+high[y])*period;
        const u=frac[y],v=frac[z],A=(1-u)*(1-v),B=u*(1-v),C=(1-u)*v,D=u*v;
        for(let x=0;x<n;x++,k++){
          const f=low[x],g=high[x],t=frac[x];
          density[k]+=gain*((1-t)*(A*field[a+f]+B*field[b+f]+C*field[c+f]+D*field[d+f])
            +t*(A*field[a+g]+B*field[b+g]+C*field[c+g]+D*field[d+g]));
        }
      }
    }
    for(let k=0;k<N;k++)density[k]+=.156*rnd();
    const lookup=(x,y,z)=>density[(x&31)+((y&31)<<5)+((z&31)<<10)];
    for(let z=0,k=0;z<n;z++)for(let y=0;y<n;y++)for(let x=0;x<n;x++,k++){
      const a=density[k],b=lookup(x-1,y+2,z-1),c=lookup(x-3,y+5,z-2);
      bytes[4*k]=a*255;
      bytes[4*k+1]=255*clamp(.505+1.4*(a-.76*b-.24*c),0,1);
      bytes[4*k+2]=255*clamp(.5+1.98*(a-lookup(x+1,y-1,z+1)),0,1);
      bytes[4*k+3]=255;
    }
    lattice=bytes;
  }
  const texture=new T.Data3DTexture(lattice,n,n,n);
  texture.format=T.RGBAFormat;
  texture.minFilter=texture.magFilter=T.LinearFilter;
  texture.wrapR=texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.needsUpdate=true;
  return texture;
}

const volumeVertex=`
varying vec2 screen;
void main(){
  screen=position.xy;
  gl_Position=vec4(position.xy,0.,1.);
}`;
const volumeFragment=`
uniform highp sampler3D field;
uniform vec3 eye;
uniform vec3 squall;
uniform float surge;
uniform float shutter,feather,aspect,roll;
uniform int slices;
uniform vec2 centre;
varying vec2 screen;
void main(){
  vec2 plane=(screen-centre)*vec2(aspect,1.)*.67;
  float si=sin(roll),co=cos(roll);
  vec2 q=mat2(co,si,-si,co)*plane;
  vec3 ray=normalize(vec3(q,1.));
  float light=max(0.,dot(ray,normalize(vec3(-.513,.43,.858))));
  float sun=light*light*light*light;
  float radius=length(q);
  float stepSize=4.08/float(slices);
  float column=0.,energy=0.,detail=0.;
  // Integrate front-to-back with fixed samples in camera space. This
  // maintains the same cloud motion during a renderer/camera hand-off.
  for(int i=0;i<11;i++){
    if(i>=slices)break;
    float dist=.173+(float(i)+.5)*stepSize;
    vec3 p=eye+ray*dist;
    vec4 n=texture(field,(p+vec3(.18*surge,0.,surge))*vec3(.157,.207,.159)+vec3(.39,.14,-.217));
    float belt=smoothstep(3.27,5.26,p.z)*(1.-smoothstep(7.68,9.54,p.z));
    float bulk=smoothstep(.303,.744,n.r+.069*shutter);
    float absorb=stepSize*belt*(.091+1.341*bulk);
    float shade=1.099*n.g+.194*n.b-.369*n.r;
    float w=absorb/(1.+column*1.41);
    energy+=w*shade;
    detail+=w;
    column+=absorb;
  }
  float cloud=1.-exp(-1.277*column);
  float shade=energy/max(.016,detail);
  vec4 tuft=texture(field,.187*eye+ray*vec3(.861,1.071,.972)*(1.-.105*surge));
  float edge=smoothstep(.093,1.29,radius);
  float fibre=.248*(tuft.g-.5)+.211*(tuft.r-.481);
  float value=clamp(.012+1.056*shade+.276*sun-.178*edge+.123*q.y+fibre,.04,.96);
  vec3 c=mix(vec3(.054,.104,.161),vec3(.617,.693,.762),value);
  c+=vec3(.055,.038,.019)*sun;
  c+=vec3(.053,.058,.051)*pow(light,24.);
  float fringe=.571*edge*smoothstep(.356,.802,tuft.r);
  float alpha=shutter+(1.-shutter)*feather*squall.z*clamp(cloud+.31*fringe,0.,1.);
  // A separate low, blue-grey sheet of blown snow crosses the roof.
  // Keep its average luminance close to the exterior at the first cut.
  if(squall.x>.001){
    vec2 drift=q-vec2(.971,-1.329)*squall.y;
    vec2 lane=mat2(.838,.546,-.546,.838)*drift;
    vec3 eddy=texture(field,vec3(lane*vec2(.184,.527),.394+.049*squall.y)).rgb;
    float wall=smoothstep(.218,.829,eddy.r+.36*(eddy.b-.49));
    float mist=squall.x*(.273+.588*wall);
    vec3 snow=mix(vec3(.077,.136,.201),vec3(.319,.413,.514),.49*eddy.g+.51*wall);
    float mixed=alpha+mist*(1.-alpha);
    c=mix(c,snow,mist/max(.001,mixed));
    alpha=mixed;
  }
  gl_FragColor=vec4(c,alpha);
}`;

// Only the smooth optical depth and lighting need to be ray-marched.
// Composite in the output color space at native resolution, with the
// sharp windblown ice drawn directly above it.
const compositeFragment=`
varying vec2 screen;
uniform sampler2D veil;
void main(){
  gl_FragColor=texture2D(veil,screen*.5+.5);
  #include <colorspace_fragment>
}`;

// The sparse ice particles are reconstructed from a deterministic flight
// distance rather than integrated, so seeking and resuming leave no jump.
const frostVertex=`
uniform float travel,aspect,strength,roll;
uniform vec3 squall;
uniform vec2 centre;
attribute vec4 seed;
varying vec2 local;
varying float opacity;
void main(){
  local=position.xy;
  if(seed.x>=1.){
    float side=seed.x-1.;
    vec2 axis=normalize(vec2(.563+.391*side,-1.+.241*seed.w));
    vec2 crosswind=vec2(-axis.y,axis.x);
    vec2 p=axis*(squall.y*(1.94+seed.z)+(seed.w-.5)*1.561)
        +crosswind*(side-.5)*(2.+1.912*aspect);
    float w=.00271+.0157*seed.y*seed.y;
    float h=.012+.094*seed.z*seed.y;
    p+=crosswind*w*position.x+axis*h*position.y;
    gl_Position=vec4(p*vec2(1./aspect,1.),0.,1.);
    opacity=squall.x*(.227+.563*seed.w);
    return;
  }
  float u=fract(seed.z+travel*(.683+.284*seed.w));
  float a=6.28318531*seed.x-roll;
  vec2 radial=vec2(cos(a),sin(a));
  float r=(.18+.583*seed.y)/(1.149-u);
  float w=.00148+.00272*seed.w*r;
  float d=.006+(.019+.094*seed.w)*r*r;
  vec2 v=radial*(r+position.y*d)+vec2(-radial.y,radial.x)*position.x*w;
  gl_Position=vec4(v*vec2(1./aspect,1.)+centre,0.,1.);
  opacity=strength*smoothstep(.05,.39,u)*(1.-smoothstep(.84,.998,u))*(.186+.318*seed.y);
}`;
const frostFragment=`
varying vec2 local;
varying float opacity;
void main(){
  float amount=max(0.,1.-abs(local.y))*(1.-local.x*local.x);
  gl_FragColor=vec4(.75,.88,.984,amount*opacity);
  #include <colorspace_fragment>
}`;

export function crossingClouds(mode,quality='medium'){
  const [slices,count,flakesNear]=quality==='high'?[11,236,243]:quality==='low'?[4,76,94]:[7,149,169];
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const size=new T.Vector2(),texture=cloudVolume(),volume=new T.Scene();
  const layerTarget=new T.WebGLRenderTarget(1,1,{depthBuffer:false,stencilBuffer:false});
  layerTarget.texture.name='Crossing • optical depth';
  const [scale,limit]=quality==='high'?[.6,1024]:quality==='low'?[.45,484]:[.51,768];
  let wind=passageWind(mode);
  let jet=mode===9,gunship=mode===10;
  const uniforms={
    field:{value:texture},slices:{value:slices},
    eye:{value:new T.Vector3()},centre:{value:new T.Vector2()},
    squall:{value:new T.Vector3()},surge:{value:0},
    shutter:{value:0},feather:{value:0},aspect:{value:16/9},
    strength:{value:0},travel:{value:0},roll:{value:0}
  };
  function layer(name,geometry,vertexShader,fragmentShader,order,dest=scene,inputs=uniforms){
    const mat=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:inputs,transparent:dest===scene,
      blending:dest===volume?T.NoBlending:T.NormalBlending,
      depthWrite:false,depthTest:false,toneMapped:false});
    const mesh=new T.Mesh(geometry,mat);
    mesh.name=name;mesh.frustumCulled=false;mesh.renderOrder=order;
    dest.add(mesh);
  }
  const tri=new T.BufferGeometry();
  tri.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
  layer('crossing • cloud volume',tri,volumeVertex,volumeFragment,0,volume);
  layer('crossing • cloud composite',tri,volumeVertex,compositeFragment,1,scene,{veil:{value:layerTarget.texture}});
  const flakes=new T.InstancedBufferGeometry(),rnd=mulberry32(331);
  flakes.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));
  // Screen X follows the axis's left normal while Y follows its tangent.
  // This reverses orientation in clip space for both particle families.
  flakes.setIndex([0,2,1,0,3,2]);
  const seeds=Float32Array.from({length:(count+flakesNear)*4},rnd);
  for(let i=count;i<count+flakesNear;i++)seeds[4*i]+=1;
  flakes.setAttribute('seed',new T.InstancedBufferAttribute(seeds,4));
  flakes.instanceCount=count;
  layer('crossing • suspended ice',flakes,frostVertex,frostFragment,2);
  let disposed=false,paused=false,visible=false;
  function reset(next){
    if(disposed)return;
    wind.dispose();paused=visible=false;
    mode=next;wind=passageWind(mode);
    jet=mode===9;gunship=mode===10;
  }
  function draw(r,warm=false,compileOnly=false){
    r.getSize(size);
    uniforms.aspect.value=clamp(size.x/Math.max(1,size.y),.23,5);
    r.getDrawingBufferSize(size);
    const resolution=Math.min(scale,limit/Math.max(1,size.x,size.y));
    layerTarget.setSize(Math.max(1,Math.round(size.x*resolution)),Math.max(1,Math.round(size.y*resolution)));
    const target=r.getRenderTarget(),face=r.getActiveCubeFace(),level=r.getActiveMipmapLevel();
    const auto=r.autoClear;
    try{
      r.autoClear=false;
      layerTarget.scissorTest=warm;
      if(warm)layerTarget.scissor.set(0,0,1,1);
      try{
        r.setRenderTarget(layerTarget);
        if(compileOnly)r.compile(volume,camera);
        else r.render(volume,camera);
      }finally{
        r.setRenderTarget(target,face,level);
      }
      if(compileOnly)r.compile(scene,camera);
      else r.render(scene,camera);
    }finally{r.autoClear=auto;}
  }
  function compile(r){
    if(disposed)return;
    prepareWind();
    draw(r,true,true);
  }
  function submit(r){
    if(!disposed&&!visible)draw(r,true);
  }
  function update(u,returning=false,dt=0){
    if(disposed||paused||!Number.isFinite(u))return;
    u=clamp(u,0,1);
    visible=u>0&&u<1;
    const sign=returning?-1:1;
    const bow=Math.sin(Math.PI*u);
    const crest=smooth((u-.031)/.323)*smooth((.966-u)/.348);
    const speed=jet?1.39:gunship?1.121:1;
    const altitude=returning?1-u:u;
    const gust=sign*(altitude-.115)/.086,weight=1-smooth(Math.abs(gust));
    uniforms.squall.value.set(weight,gust,.639+.361*smooth((altitude-.278)/.166));
    flakes.instanceCount=count+(weight>.001?flakesNear:0);
    uniforms.surge.value=(smooth((u-.174)/.638)-.5)*speed*2.849;
    uniforms.shutter.value=u>=.45&&u<=.55?1:smooth((u-.228)/.222)*smooth((.772-u)/.222);
    uniforms.feather.value=smooth(u/.247)*smooth((1-u)/.241);
    uniforms.strength.value=crest*(jet?1:.827);
    uniforms.travel.value=speed*(1.657*u+1.943*smooth(u));
    uniforms.roll.value=sign*(gunship?-.269:jet ? .178 : .091)*bow;
    uniforms.centre.value.set((gunship?-.203:jet ? .123 : 0)*bow,.127*sign*Math.cos(u*Math.PI));
    uniforms.eye.value.set((jet ? .33 : gunship?2.31:4.14)+(gunship?-.941:.487)*u,
      sign*(1.21*u+.193*bow),12*u-1);
    wind.update(u,returning,Number.isFinite(dt)?Math.max(0,dt):0,weight,gust);
  }
  function render(renderer){
    if(disposed||!visible)return;
    draw(renderer);
  }
  function pause(on=true){if(!disposed){paused=!!on;wind.pause(paused);}}
  function dispose(){
    if(disposed)return;
    disposed=true;wind.dispose();texture.dispose();
    tri.dispose();flakes.dispose();layerTarget.dispose();
    for(const root of [scene,volume]){
      for(const mesh of root.children)mesh.material.dispose();
      root.clear();
    }
  }
  return {compile,submit,reset,update,render,pause,dispose};
}
