// The overcast reference remains the common energy level for lenses,
// polished steel and diffuse IBL. At high quality we also photograph the
// actual site from the first playable camera, under its own sun shadow.
// Six HDR faces and GGX filtering happen behind the staging curtain only.
import { THREE as T, G, clamp, smooth } from './core.js';
import { placeSun } from './sunlight.js';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

let kit,site;
export const probeLight={map:{value:null},active:{value:0},axes:{value:new T.Matrix3()}};
export function glassUniforms(){
  return {district:probeLight.map,reflectSite:probeLight.active,eyeToSite:probeLight.axes};
}
// The convex cover glass sees the unfiltered scene, while the underlying
// materials use the prefiltered version. The player can turn freely.
export const glassLight=`
  uniform samplerCube district;
  uniform float reflectSite;
  uniform mat3 eyeToSite;
  vec3 glazing(vec3 eyeRay,vec3 n){
    vec3 direction=eyeToSite*reflect(normalize(eyeRay),normalize(n));
    vec3 light=max(vec3(0.),textureCube(district,direction).rgb);
    return min(vec3(1.78),light/(1.+.443*light))*reflectSite;
  }
`;
function sampler(n){
  const cube=new T.WebGLCubeRenderTarget(n,{type:T.HalfFloatType,generateMipmaps:false});
  const camera=new T.CubeCamera(.32,3500,cube);
  return {camera,cube,filtered:null};
}
function makeKit(renderer,sky){
  const n=sky.image.height>>2;
  const pm=new T.PMREMGenerator(renderer);
  pm.compileCubemapShader();
  const cache=new T.WebGLRenderTarget(sky.image.width,sky.image.height,{
    type:T.HalfFloatType,depthBuffer:false,generateMipmaps:false
  });
  cache.texture.name='Scene / filtered local radiance';
  cache.texture.mapping=T.CubeUVReflectionMapping;
  const weight={value:new T.Vector4()};
  const quad=new FullScreenQuad(new T.ShaderMaterial({
    uniforms:{original:{value:sky},site:{value:null},measuredGain:{value:1},weight},
    depthWrite:false,depthTest:false,toneMapped:false,
    vertexShader:`varying vec2 st;
      void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 st;
      uniform vec4 weight;
      uniform float measuredGain;
      uniform sampler2D original,site;
      void main(){
        vec3 inherited=texture2D(original,st).rgb;
        vec3 measured=max(vec3(0.),texture2D(site,st).rgb*measuredGain);
        // Replace the static reflection of the amber sun below ground
        // while retaining a broad sky contribution on rough surfaces.
        float smoothSide=smoothstep(.704,.95,st.y);
        vec3 field=inherited*weight.xyz;
        vec3 tint=mix(field,measured,weight.w*(.76+.24*smoothSide));
        gl_FragColor=vec4(tint,1.);
      }`
  }));
  return {...sampler(n),pm,cache,quad,weight,day:null};
}

export function forgetProbe(){
  if(site){
    const {world,arms,original}=site;
    if(world.environment===kit.cache.texture)world.environment=original;
    if(arms?.environment===kit.cache.texture)arms.environment=original;
  }
  site=null;
  probeLight.active.value=0;
  probeLight.map.value=null;
}

export function scheduleProbe(r,sky,vm){
  forgetProbe();
  if(G.quality!=='high'||G.state!=='play'||!sky?.image?.height||
     !r.extensions?.has('EXT_color_buffer_float')||sky.image.width>r.capabilities.maxTextureSize)return;
  kit??=makeKit(r,sky);
  site={world:G.scene,arms:vm?.scene,original:sky,pending:true,last:-2};
}

function record(r,eye){
  const {world}=site,{camera,cube,pm}=kit;
  const old=r.getRenderTarget(),shadows=r.shadowMap,auto=shadows.autoUpdate;
  const waiting=shadows.needsUpdate,clear=r.autoClear;
  const hidden=[];
  camera.position.copy(eye.position);
  // Don't freeze a soldier or a shower of sparks into the steel for
  // the rest of the mission. Keep opaque room light fixtures and glass.
  world.traverseVisible(o=>{
    if(o.isSkinnedMesh||o.isPoints||o.isSprite||o.isLine||
       (o.isInstancedMesh&&o.name.includes('@'))||
       (o.material?.transparent&&(o.material.blending===T.AdditiveBlending||!o.material.depthWrite))){
      o.visible=false;hidden.push(o);
    }
  });
  try{
    shadows.autoUpdate=shadows.needsUpdate=false;
    r.autoClear=true;
    camera.update(r,world);
    kit.filtered=pm.fromCubemap(cube.texture,kit.filtered);
    if(G.lvl===3&&world.environmentIntensity<.65&&G.hoist?.daylight){
      // A sunlit destination also needs a local environment. Both
      // surveys are complete before the ride starts. At the surface,
      // reuse a single colour pass instead of capturing the world again.
      const day=kit.day??=sampler(cube.width);
      G.hoist.daylight((position,w)=>{
        day.camera.position.copy(position);
        const frustum=w.sun.shadow.getFrustum(),previous=frustum.intersectsObject;
        try{
          frustum.intersectsObject=T.Frustum.prototype.intersectsObject;
          placeSun(w,day.camera);
          shadows.needsUpdate=true;
          day.camera.update(r,world);
          day.filtered=pm.fromCubemap(day.cube.texture,day.filtered);
          site.day=day;
        }finally{
          frustum.intersectsObject=previous;
          placeSun(w,eye);
        }
      });
    }
  }finally{
    for(const o of hidden)o.visible=true;
    shadows.autoUpdate=auto;shadows.needsUpdate=waiting;
    r.autoClear=clear;r.setRenderTarget(old);
  }
  site.start=world.environmentIntensity;
  site.lvl=G.lvl;
  site.pending=false;
}

export function exposeProbe(r,eye,initial){
  if(!site)return;
  probeLight.axes.value.setFromMatrix4(eye.matrixWorld);
  const {cache,weight,quad}=kit;
  if(site.pending){
    if(!initial)return;
    record(r,eye);
  }
  const {world,arms,start,lvl}=site;
  // During the ascent and at dawn the reference sky gradually returns.
  // Re-combine just two already filtered atlases in small increments;
  // there are no further scene renders or new lighting permutations.
  const env=world.environmentIntensity, day=site.day&&env>.46;
  const change=day ? .74-env : env-start;
  const fade=smooth(clamp(Math.abs(change)/(site.day?.28:.436),0,1));
  const step=Math.round(36*(1-fade)), key=day?37+step:step;
  if(key===site.last)return;
  site.last=key;
  const {filtered,cube}=day?site.day:kit;
  quad.material.uniforms.site.value=filtered.texture;
  const strength=step/36;
  const cave=lvl===1||lvl===3&&start<.31&&!day;
  const nocturnal=!cave&&!day&&start<.5;
  const w=cave?.65:.526;
  const gain=cave?2.65:nocturnal?2.05:1.08;
  const tint=cave?[1.22,.987,.755]:nocturnal?[.82,.987,1.18]:[.94,.98,1.04];
  weight.value.set(1+(tint[0]-1)*strength,1+(tint[1]-1)*strength,1+(tint[2]-1)*strength,strength*w);
  quad.material.uniforms.measuredGain.value=gain;
  const old=r.getRenderTarget();
  try{
    r.setRenderTarget(cache);quad.render(r);
  }finally{r.setRenderTarget(old);}
  world.environment=cache.texture;
  if(arms)arms.environment=cache.texture;
  probeLight.map.value=cube.texture;
  probeLight.active.value=strength;
}
