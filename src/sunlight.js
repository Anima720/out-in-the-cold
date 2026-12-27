// Each scene has at most one sun shadow. A cinematic set has its own depth
// map and frustum. The mine's spot shadow retains Three's stock packing.
import { G, THREE } from './core.js';
import { drawRigShadow, orientReflection, rigSample } from './rig-shadow.js';
import { cloudLight, transmission } from './cloud-filter.js';

function sunReceiver(w,h) {
  const depth=new THREE.DepthTexture(w,h);
  depth.compareFunction=THREE.LessEqualCompare;
  depth.minFilter=depth.magFilter=THREE.LinearFilter;
  return depth;
}
// UniformsUtils shallow-copies real arrays. An array-like sampler keeps this
// binding shared between all material clones, including pooled vehicles.
const sunlight={0:sunReceiver(1,1),length:1};
const filter = `
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
${transmission}
uniform highp sampler2DShadow sunDepth[1];
float sunVisibility(vec2 size, float strength, float bias, vec4 clip) {
  vec3 p=clip.xyz/clip.w;
  vec2 edge=.5-abs(p.xy-.5);
  float border=min(edge.x,edge.y);
  float incident=overhead(p.xy);
  if (border<=.0 || p.z>1.) return incident;
  // Three's soft PCF assigns [1-f, 1, 1, f] to each axis of a 4x4
  // footprint. Pair adjacent taps and let the sampler interpolate their
  // depth tests. The weights still sum to nine, independent of phase.
  vec2 f=fract(p.xy*size+.5);
  vec2 a=2.-f, b=1.+f;
  vec2 lo=p.xy-(f+(1.-f)/a)/size, hi=p.xy+(1.-f+f/b)/size;
  float z=p.z+bias;
  float sum=a.y*(a.x*texture(sunDepth[0],vec3(lo,z))
                +b.x*texture(sunDepth[0],vec3(hi.x,lo.y,z)))
           +b.y*(a.x*texture(sunDepth[0],vec3(lo.x,hi.y,z))
                +b.x*texture(sunDepth[0],vec3(hi,z)));
  // The last four metres used to be cut off on a moving square.
  return incident*mix(1.,sum/9.,strength*smoothstep(.002,.078,border));
}
#endif
`;

// The arms are rendered after the world and use a 50 degree projection.
// Receiving an existing shadow in *view metres* is independent of either
// camera's field of view. This binding is shared through material clones,
// but is live only during the first-person pass.
// Even an untaken sampler2DShadow branch needs an allocated comparison
// texture on ANGLE. A null binding can invalidate the entire weapon draw
// in a mine, during quality changes, or if the sun has no shadow yet.
const unlit=new THREE.DepthTexture(1,1);
unlit.compareFunction=THREE.LessEqualCompare;
unlit.needsUpdate=true;
const carried={lightSpace:new THREE.Matrix4(),map:unlit,mixK:0,pitch:0,
  rigMatrix:new THREE.Matrix4(),rigMap:unlit,rigPitch:0};
const viewmodel=`
#if NUM_DIR_LIGHTS == 2 && NUM_POINT_LIGHTS == 2 && NUM_DIR_LIGHT_SHADOWS == 0
  #define CARRIED_LIGHT
  ${transmission}
  struct FirstPersonSun {
    mat4 lightSpace;
    highp sampler2DShadow map;
    float mixK;
    float pitch;
    mat4 rigMatrix;
    highp sampler2DShadow rigMap;
    float rigPitch;
  };
  uniform FirstPersonSun carried;
  ${rigSample}
  float localSun(vec3 eye){
    if(carried.mixK<.001)return 1.;
    vec3 p=(carried.lightSpace*vec4(eye,1.)).xyz;
    if(max(abs(p.x-.5),abs(p.y-.5))>.489||p.z<=0.||p.z>=1.)return 1.;
    p.z-=.000121;
    vec2 d=vec2(carried.pitch,0.);
    float vis=texture(carried.map,p)*2.;
    vis+=texture(carried.map,p+d.xyy)+texture(carried.map,p-d.xyy);
    vis+=texture(carried.map,p+d.yxy)+texture(carried.map,p-d.yxy);
    return overhead(p.xy)*mix(1.,vis/6.,carried.mixK);
  }
#endif
`;
export function illuminateCarried(renderer,world,eye,view,amount=1,rigShadow=true){
  const shadow=world.sun.shadow,depth=shadow.map?.depthTexture;
  orientReflection(view,eye);
  if(!hardwarePCF || amount<=0)return renderer.render(view.scene,view.cam);
  try{
    if(G.quality==='high'&&rigShadow)drawRigShadow(renderer,view,carried);
    if(world.sun.visible && world.sun.castShadow && world.sky.visible &&
       depth?.compareFunction && renderer.shadowMap.enabled){
      carried.lightSpace.multiplyMatrices(shadow.matrix,eye.matrixWorld);
      carried.map=depth;carried.mixK=amount;
      carried.pitch=1.142/shadow.mapSize.x;
    }
    return renderer.render(view.scene,view.cam);
  }finally{
    carried.mixK=carried.rigPitch=0;
    carried.map=carried.rigMap=unlit;
  }
}

let hardwarePCF=false;
export function configureLights() {
  const chunks=THREE.ShaderChunk;
  if(hardwarePCF || THREE.REVISION!=='170')return;
  // Compile once per stock material variant. The muzzle-flash slots stay
  // allocated for the entire chapter, even when no light reaches a pixel.
  const point=/getPointLightInfo\( pointLight, geometryPosition, directLight \);([\s\S]*?)RE_Direct\( directLight, ([^;]+);/;
  const spot=/(getSpotLightInfo\( spotLight, geometryPosition, directLight \);[\s\S]*?)RE_Direct\( directLight, ([^;]+);/;
  const directional=/(getDirectionalLightInfo\( directionalLight, directLight \);[\s\S]*?RE_Direct\( directLight, [^;]+;)/;
  const direct=/getShadow\( directionalShadowMap\[ i \], (\w+)\.shadowMapSize, \1\.shadowIntensity, \1\.shadowBias, \1\.shadowRadius, vDirectionalShadowCoord\[ i \] \)/;
  if(!direct.test(chunks.lights_fragment_begin) || !direct.test(chunks.shadowmask_pars_fragment))return;
  // The stock range window is exactly zero at and beyond the cutoff.
  // Reject before normalization and pow(). A zero radius means unbounded.
  // Keep the spot cookie lookup outside all pixel-dependent branches.
  chunks.lights_fragment_begin=chunks.lights_fragment_begin.replace(point,
    `if (pointLight.color != vec3(0.)) {
       vec3 toLamp=pointLight.position-geometryPosition;
       if(pointLight.distance<=0. || dot(toLamp,toLamp)<pointLight.distance*pointLight.distance){
         getPointLightInfo( pointLight, geometryPosition, directLight );$1
         if (directLight.visible) RE_Direct( directLight, $2;
       }
     }`).replace(spot,
    `if (spotLight.color != vec3(0.)) {
       $1
       if (directLight.visible) RE_Direct( directLight, $2;
     }`).replace(directional,'if (directionalLight.color != vec3(0.)) { $1 }');
  for(const name of ['lights_fragment_begin','shadowmask_pars_fragment']){
    chunks[name]=chunks[name].replace(direct,
      'sunVisibility( $1.shadowMapSize, $1.shadowIntensity, $1.shadowBias, vDirectionalShadowCoord[ i ] )');
  }
  chunks.shadowmap_pars_fragment+=filter;
  chunks.lights_pars_begin+=viewmodel;
  const sample='getDirectionalLightInfo( directionalLight, directLight );';
  chunks.lights_fragment_begin=`
    #ifdef CARRIED_LIGHT
      float rigVisibility=1.;
    #endif
  `+chunks.lights_fragment_begin.replace(sample,sample+`
    #ifdef CARRIED_LIGHT
      #if UNROLLED_LOOP_INDEX == 0
        rigVisibility=fingerShadow(geometryPosition,geometryNormal,directLight.direction);
        directLight.color*=localSun(geometryPosition)*mix(.095,1.,rigVisibility);
      #endif
    #endif
    `);
  chunks.lights_fragment_end+=`
    #ifdef CARRIED_LIGHT
      reflectedLight.indirectDiffuse*=mix(.876,1.,rigVisibility);
      reflectedLight.indirectSpecular*=mix(.714,1.,rigVisibility);
    #endif
  `;
  for(const {uniforms} of Object.values(THREE.ShaderLib)){
    if(uniforms.directionalShadowMap){
      uniforms.sunDepth={value:sunlight};
      uniforms.carried={value:carried};
      uniforms.cloudLight={value:cloudLight};
    }
  }
  hardwarePCF=true;
}

// Bind an independent light while drawing a cinematic set. No light texture
// from this set can survive the handoff to the playable scene.
export function renderSunScene(renderer,scene,camera,sun){
  if(!hardwarePCF||!sun?.castShadow||!renderer.shadowMap.enabled)
    return renderer.render(scene,camera);
  const s=sun.shadow,previous=sunlight[0];
  if(!s.map?.depthTexture?.compareFunction) {
    s.map?.dispose();
    const {x,y}=s.mapSize,depth=sunReceiver(x,y);
    s.map=new THREE.WebGLRenderTarget(x,y,{format:THREE.RedFormat,depthTexture:depth});
    s.needsUpdate=true;s.camera.updateProjectionMatrix();
  }
  const weight=cloudLight.weight;cloudLight.weight=0;
  sunlight[0]=s.map.depthTexture;
  try{return renderer.render(scene,camera);}
  finally{sunlight[0]=previous;cloudLight.weight=weight;}
}

// A caster outside the view can still be important. Sweep its bounding
// sphere down the sun ray. Only reject if no point along that ray can
// intersect the padded eye frustum. Never change the object's visibility.
const eye=new THREE.Frustum(), clip=new THREE.Matrix4(), ball=new THREE.Sphere();
const rate=new Float64Array(6);
function castsIntoView(object) {
  if(object.boundingSphere!==undefined) {
    if(object.boundingSphere===null)object.computeBoundingSphere();
    ball.copy(object.boundingSphere);
  } else {
    const g=object.geometry;
    if(g.boundingSphere===null)g.computeBoundingSphere();
    ball.copy(g.boundingSphere);
  }
  ball.applyMatrix4(object.matrixWorld);
  if(!this.intersectsSphere(ball))return false;
  let enter=0,exit=Infinity;
  for(let i=0;i<6;i++){
    // Includes filter support, normal bias and the texel snap.
    const d=eye.planes[i].distanceToPoint(ball.center)+ball.radius+.24;
    const v=rate[i];
    if(v<0)exit=Math.min(exit,-d/v);
    else if(d<0){
      if(!v)return false;
      enter=Math.max(enter,-d/v);
    }
    if(enter>exit)return false;
  }
  return true;
}

const xAxis=new THREE.Vector3(),yAxis=new THREE.Vector3();
export function placeSun({sun,sunDir},camera){
  const shadow=sun.shadow, ortho=shadow.camera, target=sun.target.position;
  target.copy(camera.position);
  target.y-=1;
  if(sun.castShadow){
    if(hardwarePCF && !shadow.map) {
      const {x,y}=shadow.mapSize;
      // The renderer still attaches a colour target. Only the depth is read.
      // The old target owns its depth image. Keep the shared sampler,
      // never its disposed image, when changing shadow resolution.
      sunlight[0]=sunReceiver(x,y);
      shadow.map=new THREE.WebGLRenderTarget(x,y,{format:THREE.RedFormat,depthTexture:sunlight[0]});
      ortho.updateProjectionMatrix();
    }
    xAxis.set(sunDir.z,0,-sunDir.x).normalize();
    yAxis.crossVectors(sunDir,xAxis);
    const grid=(ortho.right-ortho.left)/shadow.mapSize.x;
    const x=Math.round(target.dot(xAxis)/grid)*grid;
    const y=Math.round(target.dot(yAxis)/grid)*grid;
    const z=Math.round(target.dot(sunDir)/grid)*grid;
    // Lock all three light-space coordinates, including the depth origin.
    target.copy(xAxis).multiplyScalar(x).addScaledVector(yAxis,y).addScaledVector(sunDir,z);
  }
  sun.position.copy(target).addScaledVector(sunDir,70);
}

export function prepareSunCull({sun,sunDir},camera) {
  if(!sun.castShadow)return;
  eye.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  for(let i=0;i<6;i++)rate[i]=-eye.planes[i].normal.dot(sunDir);
  sun.shadow.getFrustum().intersectsObject=castsIntoView;
}
