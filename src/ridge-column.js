// Far-side staging area. Three draw calls for a line of trucks, their
// headlamps and the shafts of scattered light in the blowing snow.
// Past the playable rim, no bodies or tickets until the road wave spawns.
import { THREE as T,smooth } from './core.js';

const posts=[-42,-30,-22,-14,-5,9,17,26,34,45];
const color=new T.Color(),origin=new T.Vector3(),scale=new T.Vector3();
const rotation=new T.Quaternion(),local=new T.Vector3(),m=new T.Matrix4(),angles=new T.Euler();
const vtx=`
  varying vec2 vCoord; varying float range;
  uniform float strength;
  void main(){
    vec4 center = modelViewMatrix * vec4(instanceMatrix[3].xyz,1.);
    vCoord=uv*2.-1.;
    float d=max(1.,-center.z);
    range=strength*(1.-smoothstep(96.,212.,d));
    #ifdef SHAFT
      vec4 eye=modelViewMatrix*instanceMatrix*vec4(position.x*(.41+2.87*uv.y),-.78*uv.y,uv.y*8.9,1.);
    #else
      vec4 eye=center+vec4(position.xy*vec2(6.6,5.82),0.,0.);
    #endif
    gl_Position=projectionMatrix*eye;
  }`;
const pix=`
  varying vec2 vCoord; varying float range;
  void main(){
    #ifdef SHAFT
      float light=.17*(1.-smoothstep(0.,1.,abs(vCoord.x)))*(1.-smoothstep(-1.,.96,vCoord.y));
    #else
      float a=length(vCoord);
      float light=3.6*(1.-smoothstep(.04,.112,a))+.92*exp(-7.1*a)+.23*exp(-10.*abs(vCoord.y)-2.3*abs(vCoord.x));
      light*=1.-smoothstep(.6,1.,a);
    #endif
    gl_FragColor=vec4(vec3(1.,.74,.37)*light*range,1.);
  }`;
export function ridgeColumn(parent,ground){
  const node=new T.Group();node.name='Pass / forming column';node.visible=false;parent.add(node);
  const light={value:0},quad=new T.PlaneGeometry(1,1);
  function glow(shaft){
    const mat=new T.ShaderMaterial({uniforms:{strength:light},defines:shaft?{SHAFT:1}:{},
      vertexShader:vtx,fragmentShader:pix,transparent:true,depthWrite:false,
      blending:T.AdditiveBlending,toneMapped:false});
    return new T.InstancedMesh(quad,mat,posts.length*2);
  }
  const body=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({roughness:.85}),posts.length*10);
  const lamps=glow(false),cones=glow(true);
  for(const mesh of [body,lamps,cones]){
    mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);node.add(mesh);
  }
  let count=0,pairs=0;
  function block(x,y,z,w,h,d,tint){
    local.set(x,y,z).applyQuaternion(rotation).add(origin);
    body.setMatrixAt(count,m.compose(local,rotation,scale.set(w,h,d)));
    body.setColorAt(count++,color.set(tint));
  }
  function update(progress,level,side=0){
    node.visible=level>.005;
    if(!node.visible)return;
    let n=0;count=pairs=0;
    light.value=level;
    for(const end of posts){
      const i=n++;
      if(side!==0&&end*side<0)continue;
      const k=smooth((progress*1.25-.025*i));
      const x=end+(end<0?-1:1)*(1-k)*(6.7+2.9*(i%2));
      const z=-85-(1-k)*20-(i%3)*5.6-.24*Math.abs(end);
      const y=ground(x,z);
      const pitch=Math.atan2(ground(x,z-1.5)-ground(x,z+1.5),3);
      const roll=Math.atan2(ground(x+1.28,z)-ground(x-1.28,z),2.56);
      rotation.setFromEuler(angles.set(pitch,-Math.atan2(x,91),roll,'YXZ'));
      origin.set(x,y,z);
      block(0,.74,0,2.35,.77,6.4,0x242521);
      block(0,1.63,1.61,2.27,1.39,2.12,0x4a5140);
      block(0,2.,2.66,1.91,.57,.083,0x151e23);
      block(0,1.57,-1.29,2.43,1.83,3.74,0x56594b);
      block(0,2.51,-1.31,2.52,.12,3.82,0xbabfc1);
      for(const f of [-1,1]){
        block(f*1.04,.54,1.88,.55,1.08,1.13,0x1b1b19);
        block(f*1.04,.54,-1.97,.55,1.08,1.66,0x1b1b19);
        local.set(f*.88,1.23,3.24).applyQuaternion(rotation).add(origin);
        m.compose(local,rotation,scale.set(1,1,1));
        lamps.setMatrixAt(pairs,m);cones.setMatrixAt(pairs++,m);
      }
    }
    body.count=count;lamps.count=cones.count=pairs;
    for(const mesh of [body,lamps,cones])mesh.instanceMatrix.needsUpdate=true;
    if(count)body.instanceColor.needsUpdate=true;
  }
  update(0,1);node.visible=false;
  return {node,update,get pairs(){return node.visible?pairs:0;}};
}
