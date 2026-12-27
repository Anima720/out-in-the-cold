// Geometry is shared by all tread marks. The stamp contains a pressed
// bottom, shaded sides and a narrow displaced rim. Only the footprints on
// this patch of snow are clipped when a shell replaces the surface.
import { G,THREE as T,V3,clamp,mulberry32,smooth,lerp } from './core.js';
import { groundY } from './physics.js';
import { indoorAt } from './indoor.js';
import { visitRunningGear } from './mobile-collision.js';

const count=2048,cell=128;
function imprint(){
  const seed=mulberry32(26287),pixels=new Uint8Array(cell*cell*4*2);
  for(let tile=0;tile<2;tile++){
    const depth=new Float32Array(cell*cell);
    for(let j=0;j<cell;j++)for(let i=0;i<cell;i++){
      const u=(i+.5)/cell,v=(j+.5)/cell,x=2*u-1,z=2*v-1,a=Math.abs(x);
      let edge,pattern;
      if(tile===0){
        const toe=.98*Math.hypot((a+.021*z)/.63,(z+.344)/.54);
        const heel=Math.pow((a/.529)**4+((z-.493)/.38)**4,.25);
        edge=Math.min(toe,heel,Math.hypot((x-.116)/.37,(z-.054)/.39));
        const sole=Math.sin(28*z-6*a);
        pattern=(a>.504?.58:.61+.39*smooth((sole-.06)*6))*lerp(.97,.31,smooth(.85-49*Math.abs(z-.122)));
        pattern*=.89+.11*Math.cos(28*x);
      }else{
        const row=z*5.5+1.12*a;
        edge=Math.max(a*1.36,Math.abs(z)*1.06);
        pattern=.526+.474*smooth((Math.cos(row*3.14159)+.06)*4.6);
        if(a<.051||Math.abs(a-.42)<.038)pattern*=.52;
      }
      const d=edge+.055*(seed()-.5)+.018*Math.sin(v*53);
      depth[j*cell+i]=pattern*(1-smooth((d-.916)/.11))-.116*Math.exp(-((d-1.068)**2)*220);
    }
    for(let j=1;j<cell-1;j++)for(let i=1;i<cell-1;i++){
      const k=j*cell+i,p=(j*cell*2+tile*cell+i)*4;
      pixels[p]=clamp(56+depth[k]*184,0,255);
      pixels[p+1]=clamp(128+176*(depth[k+1]-depth[k-1]),0,255);
      pixels[p+2]=clamp(128+286*(depth[k+cell]-depth[k-cell]),0,255);
      pixels[p+3]=seed()*255;
    }
  }
  const t=new T.DataTexture(pixels,cell*2,cell);
  t.generateMipmaps=true;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;
  t.anisotropy=4;t.needsUpdate=true;
  return t;
}
export function snowTraces(){
  const geo=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  const attr=new T.InstancedBufferAttribute(new Float32Array(count*4),4);
  attr.setUsage(T.DynamicDrawUsage);geo.setAttribute('stamp',attr);
  const clock={value:0},material=new T.ShaderMaterial({
    uniforms:{clock,ink:{value:imprint()}},depthWrite:false,transparent:true,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2,toneMapped:false,
    blending:T.CustomBlending,blendEquation:T.AddEquation,
    blendSrc:T.DstColorFactor,blendDst:T.ZeroFactor,
    vertexShader:`attribute vec4 stamp;uniform float clock;
      varying vec2 st;varying float weight;varying vec2 lightAxis;
      void main(){
        st=vec2((stamp.w<0.?1.-uv.x:uv.x)*.475+.0125+.5*stamp.y,1.-uv.y*.97-.015);
        vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);
        float edge=clock-stamp.x;
        weight=(1.-smoothstep(8.,44.,length(p.xyz)))*abs(stamp.w)*
          (1.-smoothstep(stamp.z*.39,stamp.z,edge));
        lightAxis=normalize(instanceMatrix[2].xz);
        gl_Position=weight>.004?projectionMatrix*p:vec4(2.,2.,2.,1.);
      }`,
    fragmentShader:`uniform sampler2D ink;varying vec2 st,lightAxis;varying float weight;
      void main(){
        vec4 a=texture2D(ink,st);float pit=a.r-56./255.;
        vec2 n=a.gb-vec2(128./255.);
        float shade=dot(n,vec2(.72*lightAxis.y-.4*lightAxis.x,.72*lightAxis.x+.4*lightAxis.y));
        vec3 f=vec3(1.)+(vec3(.72,.61,.49)*(-pit)*(.81+.39*a.a)+.52*shade)*weight;
        gl_FragColor=vec4(max(vec3(.32),f),1.);
      }`
  });
  const mesh=new T.InstancedMesh(geo,material,count);
  mesh.frustumCulled=false;mesh.count=0;mesh.renderOrder=-4;mesh.name='Snow / live tread';
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);G.scene.add(mesh);
  const matrix=new T.Matrix4(),front=V3(),side=V3(),pt=V3();
  let index=0,dirty=false,feet=0,wheels=0,cold=0,sweep=0;
  let people=new WeakMap(),vehicles=new WeakMap(),lastP=null;
  function stamp(x,z,a,width,span,tire,amount,mirror=1){
    const y=groundY(x,z),sn=Math.sin(a),cs=Math.cos(a);
    const dx=groundY(x+.14,z)-groundY(x-.14,z);
    const dz=groundY(x,z+.14)-groundY(x,z-.14);
    if(!Number.isFinite(y+dx+dz+a)||Math.max(Math.abs(dx),Math.abs(dz))>.209)return;
    side.set(cs,(cs*dx-sn*dz)/.28,-sn).multiplyScalar(width);
    front.set(sn,(sn*dx+cs*dz)/.28,cs).multiplyScalar(span);
    // Mirror only the tread texture, never the vertex winding.
    matrix.makeBasis(side,pt.set(0,1,0),front).setPosition(x,y+.007,z);
    mesh.setMatrixAt(index,matrix);
    attr.setXYZW(index,clock.value,tire?1:0,tire?99:58,amount*mirror);
    if(tire)wheels++;else feet++;
    mesh.count=Math.min(count,mesh.count+1);index=(index+1)%count;dirty=true;
  }
  function cut(x,z,r){
    const a=mesh.instanceMatrix.array;
    for(let i=0;i<mesh.count;i++){
      const dx=a[i*16+12]-x,dz=a[i*16+14]-z;
      if(dx*dx+dz*dz<r*r){attr.setW(i,0);dirty=true;}
    }
  }
  function tread(v){
    if(!v.pos||v.pos.distanceToSquared(G.camera.position)>62*62)return;
    const bike=v.type==='bike',layout=v.rig?.layout;
    if(!bike&&!layout)return;
    const track=bike?0:layout.tread,axle=bike?.78:layout.axles.at(-1);
    const sn=Math.sin(v.yaw),cs=Math.cos(v.yaw);
    const x=v.pos.x+axle*sn,z=v.pos.z+axle*cs;
    let prev=vehicles.get(v);
    if(!prev){vehicles.set(v,{x,z});return;}
    const dx=x-prev.x,dz=z-prev.z,len=Math.hypot(dx,dz);
    if(len<.485)return;
    if(len<4){
      const a=Math.atan2(dx,dz),steps=Math.ceil(len/.825),width=bike?.185:v.kind==='btr'?.549:.41;
      for(let i=0;i<steps;i++){
        const f=(i+.5)/steps;
        for(let n=bike?0:-1;n<=1;n+=2){
          const ox=prev.x+f*dx+cs*n*track,oz=prev.z+f*dz-sn*n*track;
          stamp(ox,oz,a,width,len/steps*1.105,true,v.braking?1:.71);
        }
      }
    }
    prev.x=x;prev.z=z;
  }
  function step(p,yaw,sign,force){
    const x=p.x+.108*Math.cos(yaw)*sign,z=p.z-.108*Math.sin(yaw)*sign;
    if(Math.abs(groundY(x,z)-p.y)>.123||indoorAt(p)>.25)return;
    stamp(x,z,yaw+.083*sign,.246,.358,false,force,sign);
  }
  function update(dt){
    if(!(dt>0)||G.state!=='play')return;
    const P=G.player;
    const fixed=!!G.groundFn&&!G.coldRoad?.riding;
    const outdoors=G.lvl!==1&&G.north?.zone!=='pump';
    mesh.visible=fixed&&outdoors;
    clock.value+=dt*(1+(G.storm||0)*.97);
    if(!outdoors)return;
    if(fixed){
      visitRunningGear(tread);
      if(P.alive&&!G.sortie&&lastP!==P.foot){
        if(lastP!==null)step(P.pos,P.yaw,P.foot?1:-1,P.sprinting?.98:.83);
        lastP=P.foot;
      }
    }
    if((sweep-=dt)<=0){
      sweep=.055;
      const cam=G.camera.position;
      for(const h of G.humans){
        if(!h.alive||h.removed||h.hidden||h.sit||h.inTransport||h.noSteps||h.pos.distanceToSquared(cam)>38**2)continue;
        const ph=Math.floor(2*(h.phase||0));
        let prev=people.get(h);
        if(!prev){
          prev={ph,exhale:G.t+.34+(cold++%17)*.129};
          people.set(h,prev);
        }
        if(ph!==prev.ph){
          prev.ph=ph;
          if(fixed&&h.spd>.48&&!h.vault&&!h.stumble)step(h.pos,h.yaw,(ph&1)?-1:1,.86);
        }
        if(G.t>=prev.exhale&&h.pos.distanceToSquared(cam)<16**2){
          prev.exhale=G.t+(h.spd>2?1.34:2.56)+.19*Math.sin(ph);
          const head=h.j?.[0];if(!head||indoorAt(head)>.19)continue;
          const sx=-Math.sin(h.yaw),sz=-Math.cos(h.yaw);
          pt.copy(head);pt.x+=.14*sx;pt.z+=.14*sz;pt.y-=.048;
          G.fx.smoke(pt,{vx:sx*.51,vz:sz*.51,vy:.125,size:.082,grow:.45,life:.7,
            alpha:.23,drag:.8,wind:.04,color:0xe4f0fa});
        }
      }
    }
    if(dirty){mesh.instanceMatrix.needsUpdate=attr.needsUpdate=true;dirty=false;}
  }
  function reset(){
    mesh.visible=dirty=false;mesh.count=index=feet=wheels=clock.value=sweep=cold=0;
    people=new WeakMap();vehicles=new WeakMap();lastP=null;
  }
  return {mesh,update,cut,reset,get feet(){return feet;},get wheels(){return wheels;}};
}
