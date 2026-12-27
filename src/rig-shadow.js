// The arms are drawn in a separate 50 degree projection. A 100-metre
// terrain atlas cannot resolve the contact between a fingertip and a
// trigger guard. Draw the actual visible rig into a metre-scale depth map.
// A separate pass keeps muzzle flashes, sight glass, film marks and the
// world shadow atlas out of this light's depth test.
import { THREE as T, V3 } from './core.js';

const center=V3(.036,-.092,-.514),direction=V3(),up=V3(0,1,0);
const scale=new T.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1);
const orientation=new T.Quaternion(),invCamera=new T.Quaternion();
const size=1024;

// The viewmodel camera is independent of the field camera. Use the real
// rotation to sample the environment, including roll on slopes and recoil.
// Three r170 negates the three Euler components for a PMREM render target.
export function orientReflection(view,eye){
  const q=orientation.copy(eye.quaternion).multiply(invCamera.copy(view.cam.quaternion).invert());
  const rotation=view.scene.environmentRotation;
  rotation.setFromQuaternion(q,'YXZ');
  rotation.set(-rotation.x,-rotation.y,-rotation.z,'YXZ');
}

let rig;
function createRig(){
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-.77,.77,.77,-.77,.16,3.16);
  const material=new T.MeshDepthMaterial({colorWrite:false,side:T.DoubleSide});
  const depth=new T.DepthTexture(size,size);
  depth.compareFunction=T.LessEqualCompare;
  depth.minFilter=depth.magFilter=T.LinearFilter;
  const target=new T.WebGLRenderTarget(size,size,{depthTexture:depth});
  target.texture.name='First person / caster surface';
  const pool=[];
  function collect(o){
    if(!o.isMesh||o.isSkinnedMesh||o.isInstancedMesh||!o.geometry?.attributes.position)return;
    const m=o.material;
    if(!m?.isMeshStandardMaterial||m.transparent||m.alphaTest||!m.depthWrite||!m.visible)return;
    // Arms, magazines, bolts and sights are rigid batches. Reuse buffers
    // and transforms without reparenting or walking hidden loadouts.
    const i=scene.children.length;
    let proxy=pool[i];
    if(!proxy){
      proxy=pool[i]=new T.Mesh(o.geometry,material);
      proxy.matrixAutoUpdate=proxy.matrixWorldAutoUpdate=false;
      proxy.frustumCulled=false;
    }
    proxy.geometry=o.geometry;
    // The support hand releases its grip through vertex morphs, even
    // though the rest of the rig consists of rigid parts.
    proxy.morphTargetInfluences=o.morphTargetInfluences;
    proxy.matrixWorld.copy(o.matrixWorld);
    scene.children.push(proxy);
  }
  return {scene,camera,target,collect};
}

// Exercise the depth-only shader for rigid models and every distinct
// finger morph layout during staging, even when the weapon is lowered.
export function primeRigShadow(r,view,uploads){
  const {camera,target,scene,collect}=rig??=createRig();
  const representatives=[],seen=new Set();
  view.scene.traverse(o=>{
    if(!o.isMesh||!o.material?.isMeshStandardMaterial)return;
    const a=o.geometry.morphAttributes;
    const key=(a.position?.length||0)+'/'+(a.normal?.length||0);
    if(seen.has(key))return;
    const n=scene.children.length;
    collect(o);
    if(scene.children.length!==n){representatives.push(o);seen.add(key);}
  });
  try{r.compile(scene,camera);}
  finally{scene.children.length=0;}
  uploads.push({submit(renderer){
    const old=renderer.getRenderTarget();
    try{
      representatives.forEach(collect);
      renderer.setRenderTarget(target);
      renderer.clear(false,true,false);
      renderer.render(scene,camera);
    }finally{
      scene.children.length=0;
      renderer.setRenderTarget(old);
    }
  }});
}

export function drawRigShadow(r,view,binding){
  const {camera,target,scene,collect}=rig??=createRig();
  view.scene.updateMatrixWorld();
  view.scene.traverseVisible(collect);
  if(!scene.children.length)return;
  const light=view.sun;
  direction.subVectors(light.position,light.target.position).normalize();
  camera.position.copy(center).addScaledVector(direction,1.64);
  // Keep a stable roll even as the player looks into the light.
  camera.up.copy(up);
  if(Math.abs(direction.y)>.992)camera.up.set(1,0,0);
  camera.lookAt(center);camera.updateMatrixWorld();
  const out=r.getRenderTarget(),scissor=r.getScissorTest();
  try{
    r.setRenderTarget(target);
    r.setScissorTest(false);
    r.clear(false,true,false);
    r.render(scene,camera);
    binding.rigMatrix.copy(scale).multiply(camera.projectionMatrix)
      .multiply(camera.matrixWorldInverse).multiply(view.cam.matrixWorld);
    binding.rigMap=target.depthTexture;
    binding.rigPitch=1/size;
  }finally{
    scene.children.length=0;
    r.setRenderTarget(out);
    r.setScissorTest(scissor);
  }
}

export const rigSample=`
  float fingerShadow(vec3 p,vec3 n,vec3 l){
    if(carried.rigPitch<=0.)return 1.;
    // Displace the receiver by less than a millimetre. The normal offset
    // grows on oblique surfaces where a single tap crosses several depths.
    vec3 q=(carried.rigMatrix*vec4(p+n*(.00117-.00082*abs(dot(n,l))),1.)).xyz;
    float side=max(abs(q.x-.5),abs(q.y-.5));
    if(side>=.497||q.z<=0.||q.z>=1.)return 1.;
    q.z-=.000174;
    vec2 a=vec2(.75,.39)*carried.rigPitch;
    vec2 b=vec2(-a.y,a.x);
    float s=texture(carried.rigMap,q)*2.;
    s+=texture(carried.rigMap,vec3(q.xy+a,q.z))+texture(carried.rigMap,vec3(q.xy-a,q.z));
    s+=texture(carried.rigMap,vec3(q.xy+b,q.z))+texture(carried.rigMap,vec3(q.xy-b,q.z));
    return mix(1.,s*(1./6.),1.-smoothstep(.423,.497,side));
  }
`;
