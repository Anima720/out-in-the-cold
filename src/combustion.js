// One bounded ray march per blast, not per sprite. The analytic intersection
// is clipped to the opaque scene before the first density lookup. All sets
// share the same field, but own their history-free, premultiplied targets.
import { THREE as T,clamp,smooth } from './core.js';
import { billowField } from './billow-field.js';

const vertex=`
  attribute vec4 sphere,phase;
  uniform vec4 gasLamp[2];
  varying vec4 gas,shell,flashA,flashB;
  varying vec3 ray;
  void main(){
    vec3 centre=(viewMatrix*vec4(sphere.xyz,1.)).xyz;
    float radius=sphere.w;
    shell=vec4(centre,radius);
    gas=phase;
    flashA=vec4(gasLamp[0].xyz-sphere.xyz,gasLamp[0].w);
    flashB=vec4(gasLamp[1].xyz-sphere.xyz,gasLamp[1].w);
    float d=max(.01,-centre.z);
    vec2 focal=vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
    vec2 middle=centre.xy/d;
    vec2 extent=(1.+abs(middle))*radius/max(d-radius,.001);
    vec2 screen=clamp((middle+position.xy*extent*2.)*focal,-1.,1.);
    if(radius>=d)screen=position.xy*2.;
    ray=vec3(screen/focal,-1.);
    gl_Position=vec4(screen,0.,1.);
  }`;

const fragment=`
  precision highp sampler3D;
  uniform sampler3D smokeField;
  uniform sampler2D sceneDepth;
  uniform vec2 pixels,depthFit;
  uniform vec3 keyDir;
  uniform float day,steps,gasKind;
  varying vec4 gas,shell,flashA,flashB;
  varying vec3 ray;

  // Dense soot absorbs the light of the core. A ridge inside the volume
  // burns at a different rate from the oxygen-rich boundary around it.
  float scattering(vec4 emitter,vec3 pt){
    vec3 delta=emitter.xyz-pt;
    return emitter.w/(1.6+dot(delta,delta));
  }
  vec3 radiance(float temperature,vec3 dust){
    vec3 c=mix(dust,vec3(.641,.053,.0037),smoothstep(.046,.39,temperature));
    c=mix(c,vec3(3.38,.471,.022),smoothstep(.323,.693,temperature));
    c=mix(c,vec3(7.57,2.48,.282),smoothstep(.626,.977,temperature));
    return mix(c,vec3(9.2,6.33,2.03),smoothstep(.98,1.388,temperature));
  }

  void main(){
    vec3 rd=normalize(ray);
    float dist=dot(shell.xyz,rd);
    float r=shell.w;
    vec3 miss=shell.xyz-rd*dist;
    float det=r*r-dot(miss,miss);
    if(det<=0.)discard;
    float h=sqrt(det);
    float z=texelFetch(sceneDepth,ivec2(gl_FragCoord.xy*pixels),0).x;
    float wall=1./max(.00001,depthFit.x*z+depthFit.y);
    float start=max(.075,dist-h),end=min(wall/(-rd.z),dist+h);
    if(end<=start)discard;
    // Work in a unit sphere in world axes so camera motion does not turn
    // the eddies or flip the direction of the light inside the cloud.
    float age=gas.x,heat=gas.y,seed=gas.z;
    float len=(end-start)/r;
    float taps=clamp(ceil(len*steps*.5),4.,steps);
    float ds=len/taps;
    float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    vec3 dp=(rd*mat3(viewMatrix))*ds;
    vec3 p=((rd*start-shell.xyz)*mat3(viewMatrix))/r+dp*(.18+.64*jitter);
    vec3 offset=vec3(seed+.042*age,seed*.785-age*.145,seed*1.61);
    float speed=1.-exp(-3.1*age);
    float radial=.681+.159*speed;
    vec3 sum=vec3(0.);
    float pass=1.;
    for(int j=0;j<24;j++){
      if(float(j)>=taps||pass<.027)break;
      float q=dot(p,p);
      vec3 adv=p*(.794+.186*speed)+offset;
      adv.y+=.177*q*speed;
      vec4 curl=textureLod(smokeField,adv,0.);
      vec3 shift=vec3(curl.b-.5,curl.a-.5,curl.g-.54);
      vec3 w=p+shift*(.384+.141*speed);
      vec3 k=adv*1.82+shift*.29+vec3(.059*age,-.261*age,-.111*age);
      vec4 plume=textureLod(smokeField,k,0.);
      float boundary=dot(w,w)+.144*p.y*p.y;
      float d=radial-boundary+(curl.r-.5)*.916+(plume.r-.5)*.53+(plume.g-.53)*.32;
      float rho=smoothstep(.129,.66,d)*(1.-smoothstep(.618,.998,q));
      if(rho>.003){
        float nearKey=textureLod(smokeField,adv+keyDir*.137,0.).r;
        float ndl=dot(w,keyDir);
        float sky=smoothstep(-.511,.624,ndl+1.61*(curl.r-nearKey));
        float rim=smoothstep(.322,.86,boundary);
        float lit=.134+.173*(p.y+.72)+(.33+.59*day)*sky+.246*rim;
        vec3 soot=mix(vec3(.041,.035,.033),vec3(.108,.123,.15),day)*lit;
        vec3 powder=mix(soot,vec3(.31,.334,.365)*(.423+lit*.776),gasKind);
        float fuel=.816-1.089*boundary-.13*p.y+(plume.g-.547)*1.163+(plume.a-.5)*.735
                   +.827*(curl.r-.51)-.816*(curl.g-.522);
        float temp=heat*(fuel*1.39-.206)-.283*(1.-heat);
        vec3 colour=radiance(temp,powder);
        colour+=vec3(.247,.046,.003)*heat*heat*heat*(1.-sky)*rho;
        vec3 samplePos=p*r;
        float light=scattering(flashA,samplePos)+scattering(flashB,samplePos);
        float spill=min(1.67,light*.051)*(.17+.93*gasKind);
        colour+=vec3(1.,.361,.089)*spill*(1.37-.56*rho);
        float absorb=1.-exp(-ds*rho*(4.38+1.7*curl.g));
        sum+=colour*(absorb*pass);
        pass*=1.-absorb;
      }
      p+=dp;
    }
    gl_FragColor=vec4(sum,1.-pass)*gas.w;
  }`;

// At silhouettes, weight the closest depth matches instead of bleeding
// orange from behind a post or from the far side of a crate.
export const resolveFlame=`
  uniform sampler2D volume;
  float boundaryDepth(sampler2D sceneDepth,vec2 viewPx,vec2 depthFit,ivec2 p){
    float z=texelFetch(sceneDepth,clamp(p,ivec2(0),ivec2(viewPx)-1),0).x;
    return 1./max(.00001,depthFit.x*z+depthFit.y);
  }
  vec4 gasAt(sampler2D sceneDepth,vec2 viewPx,vec2 depthFit,vec2 uv){
    vec2 cells=vec2(textureSize(volume,0));
    vec2 ij=uv*cells-.5,cell=floor(ij),s=fract(ij);
    vec4 mid=textureLod(volume,uv,0.);
    if(mid.a<.0005)return vec4(0.);
    float centre=boundaryDepth(sceneDepth,viewPx,depthFit,ivec2(uv*viewPx));
    vec4 sum=vec4(0.);
    float total=0.;
    for(int i=0;i<4;i++){
      vec2 corner=vec2(float(i%2),float(i/2));
      vec2 pos=(cell+corner+.5)/cells;
      float other=boundaryDepth(sceneDepth,viewPx,depthFit,ivec2(pos*viewPx));
      float delta=abs(centre-other)/(.119+.0065*centre);
      vec2 f=1.-abs(s-corner);
      float wt=(f.x*f.y+.002)/(1.+delta*delta);
      sum+=textureLod(volume,pos,0.)*wt;total+=wt;
    }
    return sum/max(.007,total);
  }`;

const compose=resolveFlame+`
  uniform sampler2D sceneDepth;
  uniform vec2 viewPx,depthFit;
  void main(){gl_FragColor=gasAt(sceneDepth,viewPx,depthFit,gl_FragCoord.xy/viewPx);}`;

const cap=6;
const attribute=()=>new T.InstancedBufferAttribute(new Float32Array(cap*4),4).setUsage(T.DynamicDrawUsage);
export class Combustion {
  constructor(kind=0){
    this.u={
      gasLamp:{value:[new T.Vector4(0,0,0,0),new T.Vector4(0,0,0,0)]},
      smokeField:{value:billowField()},sceneDepth:{value:null},
      pixels:{value:new T.Vector2()},viewPx:{value:new T.Vector2()},depthFit:{value:new T.Vector2()},
      keyDir:{value:new T.Vector3(.46,.52,-.69).normalize()},day:{value:.8},steps:{value:18},
      gasKind:{value:kind},volume:{value:null}
    };
    this.pending=[];this.pool=Array.from({length:32},()=>({position:new T.Vector3(),r:0}));
    const geom=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1));
    geom.setAttribute('sphere',this.sphere=attribute());
    geom.setAttribute('phase',this.phase=attribute());
    const options={depthWrite:false,depthTest:false,premultipliedAlpha:true,transparent:true};
    this.fog=new T.Mesh(geom,new T.ShaderMaterial({...options,uniforms:this.u,
      vertexShader:vertex,fragmentShader:fragment}));
    this.fog.name='Burning gas';this.fog.frustumCulled=false;
    this.scene=new T.Scene();this.scene.add(this.fog);
    this.resolve=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({...options,
      uniforms:this.u,vertexShader:'void main(){ gl_Position=vec4(position.xy,0.,1.); }',fragmentShader:compose}));
    this.resolve.name='Blast resolve';this.resolve.frustumCulled=false;
    this.resolve.renderOrder=2.5;this.resolve.visible=false;
  }
  begin(){
    this.resolve.visible=false;
    this.pending.length=0;
    this.rank=this.second=0;
    const lights=this.u.gasLamp.value;
    lights[0].w=lights[1].w=0;
  }
  illuminate(light,camera){
    if(!light?.visible||light.intensity<=.01)return;
    const p=light.position;
    const weight=light.intensity/(24+(camera?p.distanceToSquared(camera.position):0));
    if(weight<=this.second)return;
    const [a,b]=this.u.gasLamp.value;
    if(weight>this.rank){
      b.copy(a);this.second=this.rank;
      a.set(p.x,p.y,p.z,light.intensity);this.rank=weight;
    }else{
      b.set(p.x,p.y,p.z,light.intensity);this.second=weight;
    }
  }
  add(x,y,z,r,age,heat,alpha,seed){
    if(r<=0||alpha<.002||this.pending.length===this.pool.length)return;
    const item=this.pool[this.pending.length];
    item.position.set(x,y,z);item.r=r;item.age=age;item.heat=heat;
    item.alpha=alpha;item.seed=seed;
    this.pending.push(item);
  }
  quality(q,w,h){
    const high=q==='high';
    if(q==='low'){
      this.target?.dispose();this.target=null;
      this.u.volume.value=null;return;
    }
    const k=high?.5:.333333;
    const width=Math.ceil(w*k),height=Math.ceil(h*k);
    if(this.target?.width===width&&this.target.height===height)return;
    this.target?.dispose();
    this.target=new T.WebGLRenderTarget(width,height,{type:T.HalfFloatType,depthBuffer:false});
    this.target.texture.name='Hot gas layer';
    this.u.volume.value=this.target.texture;
  }
  render(r,camera,rt,w,h,q,prime=false){
    const {u,pending,fog,resolve}=this;
    resolve.visible=false;
    this.quality(q,rt.width,rt.height);
    const target=this.target;
    if(!target||(!pending.length&&!prime))return false;
    const high=q==='high';
    const v=camera.matrixWorldInverse.elements;
    let selected=0;
    for(let index=0;index<pending.length;index++){
      const item=pending[index];
      const {x,y,z}=item.position;
      const d=-(v[2]*x+v[6]*y+v[10]*z+v[14]);
      const extent=item.r/Math.max(.01,d);
      if(d<item.r*.237||extent<.006)continue;
      const a=(v[0]*x+v[4]*y+v[8]*z+v[12])*camera.projectionMatrix.elements[0];
      const b=(v[1]*x+v[5]*y+v[9]*z+v[13])*camera.projectionMatrix.elements[5];
      if(Math.max(Math.abs(a),Math.abs(b))>d+item.r*4.17)continue;
      item.d=d;item.extent=extent;
      item.gain=item.alpha*smooth((d/item.r-.237)/.773);
      item.weight=item.gain*(1+item.heat*2)*Math.min(.65,extent);
      const tmp=pending[selected];
      pending[selected]=item;
      if(item!==tmp)pending[index]=tmp;
      selected++;
    }
    pending.length=selected;
    if(!selected&&!prime)return false;
    pending.sort((a,b)=>b.weight-a.weight);
    let fill=0;
    const budget=high?1.69:1.26;
    for(let j=0;j<Math.min(selected,high?cap:3);j++){
      const obj=pending[j];
      const area=Math.min(1,obj.extent*obj.extent*2.43);
      if(fill+area>budget&&fill>.74){pending.length=j;break;}
      fill+=area;
    }
    pending.length=Math.min(pending.length,high?cap:3);
    pending.sort((a,b)=>b.d-a.d);
    let count=0;
    for(const obj of pending){
      const {x,y,z}=obj.position;
      this.sphere.setXYZW(count,x,y,z,obj.r);
      this.phase.setXYZW(count++,obj.age,obj.heat,obj.seed,obj.gain);
    }
    if(!count){
      // Exercise the complete shader and blend during scene preflight,
      // well inside the viewport but with zero opacity.
      const e=camera.matrixWorld.elements;
      this.sphere.setXYZW(0,e[12]-e[8],e[13]-e[9],e[14]-e[10],.038);
      this.phase.setXYZW(0,.23,.63,.46,0);
    }
    fog.geometry.instanceCount=count||1;
    this.sphere.needsUpdate=this.phase.needsUpdate=true;
    u.steps.value=high?(fill>1.38?16:22):12;
    const e=camera.projectionMatrixInverse.elements;
    u.depthFit.value.set(2*e[11],e[15]-e[11]);
    u.sceneDepth.value=rt.depthTexture;
    u.viewPx.value.set(w,h);u.pixels.value.set(w/target.width,h/target.height);
    const auto=r.autoClear,previous=r.getRenderTarget();
    this.saved??=new T.Color();
    r.getClearColor(this.saved);const alpha=r.getClearAlpha();
    try{
      r.autoClear=false;
      r.setRenderTarget(target);r.setClearColor(0,0);r.clear(true,false,false);
      r.render(this.scene,camera);
      resolve.visible=true;
    }finally{
      r.setClearColor(this.saved,alpha);r.setRenderTarget(previous);r.autoClear=auto;
    }
    return true;
  }
  dispose(){
    this.target?.dispose();this.target=null;
    for(const part of [this.resolve,this.fog]){
      part.removeFromParent();part.geometry.dispose();part.material.dispose();
    }
  }
}

// Runtime bursts move with the same train scroll and crosswind as the
// debris. This fixed pool never consumes the gameplay or spark RNG.
export class BattleClouds extends Combustion {
  constructor(){
    super();
    this.events=Array.from({length:24},()=>({age:5}));
    this.sequence=0;
  }
  ignite(p,size,wind){
    const evt=this.events[this.sequence++%this.events.length];
    evt.age=0;evt.size=size;evt.wind=wind;
    evt.x=p.x;evt.y=p.y;evt.z=p.z;
    evt.seed=(this.sequence*.618034)%1;
  }
  clear(){
    this.begin();this.sequence=0;
    for(const evt of this.events)evt.age=5;
    this.resolve.visible=false;
  }
  update(dt,velocity,crosswind){
    for(const e of this.events)if(e.age<2.65){
      e.age+=dt;
      e.z+=velocity*dt*e.wind;
      e.x+=crosswind*.14*dt*smooth(e.age);
    }
  }
  collect(ambient,direction){
    this.begin();
    this.u.day.value=clamp(ambient,0,1);
    if(direction)this.u.keyDir.value.copy(direction);
    for(const e of this.events){
      const {age:t,seed,x,y,z,size:s}=e;
      if(t>=2.65)continue;
      const rise=1-Math.exp(-5.17*t);
      const radius=(.386+1.487*rise+.462*Math.sqrt(t))*s;
      const heat=(1.039+.358*Math.exp(-14*t))*(1-smooth((t-.08)/.764));
      const drift=s*(.15+seed*.15)*t;
      const alpha=(1-smooth((t-.473)/2.15))*.842;
      this.add(x+drift,y+s*(.224+.547*rise+t*2.02),z-.51*drift,radius,t,heat,alpha,seed);
    }
  }
}
