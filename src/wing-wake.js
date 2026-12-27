import { THREE as T, clamp } from './core.js';
import { billowField } from './billow-field.js';

// Retain arc length rather than frames. A bank leaves two slightly different
// curves and a monitor cut cannot rotate existing vapour with the camera.
const slots=100,pitch=.88;
function makeTrace(){
  const ring=Array.from({length:slots},()=>new T.Vector3());
  let head=0,used=0,rem=0;
  const tip=new T.Vector3();
  return {
    extend(matrix,side,reset){
      tip.set(6.95*side,.127,4.043).applyMatrix4(matrix);
      rem=tip.distanceTo(ring[head]);
      if(reset||!used||rem>36){
        ring[0].copy(tip);head=0;used=1;rem=0;
      }
      while(rem>=pitch){
        const next=(head+1)%slots;
        ring[next].lerpVectors(ring[head],tip,pitch/rem);
        head=next;used=Math.min(slots,used+1);rem-=pitch;
      }
      return (used-1)*pitch+rem;
    },
    sample(p,d){
      if(!used||d<=0)return p.copy(tip);
      if(d<rem)return p.lerpVectors(tip,ring[head],d/rem);
      const f=(d-rem)/pitch,i=Math.min(Math.floor(f),used-1);
      const j=(head+slots-i)%slots;
      if(i===used-1)return p.copy(ring[j]);
      return p.lerpVectors(ring[j],ring[(j+slots-1)%slots],f-i);
    }
  };
}

// Expand in the plane normal to the local view ray, including on the small
// strike feed. The noise field travels with the wind, not the airframe.
function vapourMaterial(){
  const mat=new T.MeshBasicMaterial({color:0xe6f1ff,transparent:true,depthWrite:false,side:T.DoubleSide});
  const time={value:0},field={value:billowField()};
  mat.forceSinglePass=true;
  mat.customProgramCacheKey=()=> 'wing-vortex-2';
  mat.onBeforeCompile=shader=>{
    shader.uniforms.wakeField=field;
    shader.uniforms.wakeTime=time;
    shader.vertexShader=`
      attribute vec3 wakeCoord;
      attribute vec3 wakeAxis;
      varying vec3 vWakePoint;
      varying vec3 vWakeUV;
    `+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 lateral=cross(wakeAxis,normalize(cameraPosition-position));
      if(dot(lateral,lateral)<.00004)lateral=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);
      transformed+=normalize(lateral)*wakeCoord.x*(.115+1.54*wakeCoord.y);
      vWakePoint=transformed;
      vWakeUV=wakeCoord;
    `);
    shader.fragmentShader=`
      precision highp sampler3D;
      uniform sampler3D wakeField;
      uniform float wakeTime;
      varying vec3 vWakePoint;
      varying vec3 vWakeUV;
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float age=vWakeUV.y;
      vec3 advected=vWakePoint+vec3(.94,.23,.31)*wakeTime;
      vec4 drift=texture(wakeField,advected*.057);
      vec4 wisp=texture(wakeField,advected*.145+.105*(drift.rba-.5));
      float shift=(drift.b-.5)*.99+(wisp.a-.5)*.34;
      float x=vWakeUV.x+age*shift*vWakeUV.z;
      float core=exp(-51.*x*x)*(.59-.37*age);
      float veil=exp(-5.9*x*x)*(.99+(.56*drift.r+.44*wisp.g-.5)*1.55);
      float edge=1.-smoothstep(.73,.998,abs(vWakeUV.x));
      float envelope=smoothstep(0.,.031,age)*pow(max(0.,1.-age),1.27);
      diffuseColor.a*=edge*envelope*(core+veil)*(.85+.32*wisp.r);
      diffuseColor.rgb*=vec3(.89,.96,1.)+vec3(.42,.23,.095)*(drift.g+core);
    `);
  };
  return {mat,time};
}

export function vaporPair(kit,parent,cinema=false){
  const n=cinema?56:22,count=4*n,geo=kit.own(new T.BufferGeometry()),indices=[];
  const stream=()=>new T.BufferAttribute(new Float32Array(3*count),3).setUsage(T.DynamicDrawUsage);
  const coords=stream(),axis=stream();
  const uv=new T.BufferAttribute(new Float32Array(3*count),3);
  for(let side=0;side<2;side++)for(let i=0;i<n;i++){
    const k=2*(i+side*n),sign=side?1:-1,u=i/(n-1);
    uv.setXYZ(k,-1,u,sign);uv.setXYZ(k+1,1,u,sign);
    if(i)indices.push(k-2,k-1,k,k,k-1,k+1);
  }
  geo.setAttribute('position',coords);geo.setAttribute('wakeCoord',uv);geo.setAttribute('wakeAxis',axis);geo.setIndex(indices);
  const {mat,time}=vapourMaterial(),mesh=new T.Mesh(geo,kit.own(mat));
  mesh.name='wingtip condensation';mesh.frustumCulled=false;mesh.visible=false;
  parent.add(mesh);
  const traces=[makeTrace(),makeTrace()],p=new T.Vector3(),next=new T.Vector3();
  let previous=-1e5;
  return function update(aircraft,t,opacity,length){
    mesh.visible=opacity>.002;
    if(!mesh.visible){previous=-1e5;return;}
    const reset=t<previous||t>previous+.32;
    previous=t;time.value=t;
    aircraft.updateWorldMatrix(true,false);
    let fade=1;
    for(let side=0;side<2;side++){
      const sign=side?1:-1,trace=traces[side];
      const size=Math.min(length,trace.extend(aircraft.matrixWorld,sign,reset));
      fade=Math.min(fade,size/6);
      for(let i=0;i<n;i++){
        const k=2*(i+side*n),d=size*i/(n-1),age=d/54;
        trace.sample(p,d);
        const swirl=.105*age*Math.sin(p.z*.46+p.x*.21+side-1.81*t);
        p.x+=age*(-.94+.33*sign+swirl);
        p.y-=age*(.64+.433*age+swirl*sign);
        p.z-=.31*age;
        coords.setXYZ(k,p.x,p.y,p.z);coords.setXYZ(k+1,p.x,p.y,p.z);
      }
      for(let i=0;i<n;i++){
        const k=2*(i+side*n);
        p.fromBufferAttribute(coords,i?k-2:k);
        next.fromBufferAttribute(coords,i<n-1?k+2:k);
        p.sub(next).normalize();
        axis.setXYZ(k,p.x,p.y,p.z);axis.setXYZ(k+1,p.x,p.y,p.z);
      }
    }
    mat.opacity=clamp(opacity*fade,0,1);
    coords.needsUpdate=axis.needsUpdate=true;
  };
}
