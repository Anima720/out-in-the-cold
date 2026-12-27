import { THREE as T, clamp } from './core.js';
import { Skin, mount, TAU } from './airframe-kit.js';

// One dynamic draw per blend mode. A fixed particle budget covers every
// simultaneous drop in the five-store salvo and a passing cannon burst.
export function billboards(kit,root,camera,n,bright=false){
  const plane=kit.own(new T.PlaneGeometry());
  const fades=new T.InstancedBufferAttribute(new Float32Array(n),1).setUsage(T.DynamicDrawUsage);
  plane.setAttribute('alphaPerCloud',fades);
  const mat=kit.own(new T.MeshBasicMaterial({
    transparent:true,depthWrite:false,map:bright?kit.glow:kit.mist,
    blending:bright?T.AdditiveBlending:T.NormalBlending
  }));
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float alphaPerCloud;\nvarying float cloudOpacity;\n'+
      shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncloudOpacity=alphaPerCloud;');
    shader.fragmentShader='varying float cloudOpacity;\n'+
      shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.a*=cloudOpacity;');
  };
  mat.customProgramCacheKey=()=> 'wing-clouds';
  const mesh=kit.own(new T.InstancedMesh(plane,mat,n));
  mesh.name=bright?'flare and debris':'drifting spray';
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  // Three derives its shader variant from the presence of instanceColor.
  // Allocate it before the first draw, even when the particle pool is empty.
  mesh.setColorAt(0,new T.Color());
  mesh.instanceColor.setUsage(T.DynamicDrawUsage);
  mesh.frustumCulled=false;mesh.renderOrder=bright?4:2;
  mesh.count=0;mesh.visible=false;
  root.add(mesh);
  const dummy=new T.Object3D(),tint=new T.Color();
  let lens=camera;
  return {
    begin(view=camera){mesh.count=0;lens=view;},
    add(pos,size,opacity,color,spin=0,ratio=1){
      if(mesh.count===n||opacity<=.002)return;
      const i=mesh.count++;
      dummy.position.copy(pos);
      dummy.quaternion.copy(lens.quaternion);dummy.rotateZ(spin);
      dummy.scale.set(size*ratio,size,1);dummy.updateMatrix();
      mesh.setMatrixAt(i,dummy.matrix);mesh.setColorAt(i,tint.set(color));fades.setX(i,opacity);
    },
    end(){
      mesh.visible=mesh.count>0;
      if(!mesh.visible)return;
      mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;fades.needsUpdate=true;
    }
  };
}

export function strikeEffects(kit,root,camera,random){
  const clouds=billboards(kit,root,camera,128);
  const sparks=billboards(kit,root,camera,192,true);
  const particles=[],pool=[];
  for(let i=0;i<246;i++)pool.push({pos:new T.Vector3(),velocity:new T.Vector3()});
  function burst(pos,heavy){
    const n=heavy?42:8;
    for(let i=0;i<n&&pool.length;i++){
      const a=TAU*(i/n+random()*.148),size=heavy?1:.24,p=pool.pop();
      const smoke=i<n*.38,fire=i<n*.6&&!smoke;
      const speed=(.3+random())*(smoke?4:fire?4.9:12)*size;
      p.pos.copy(pos);p.pos.y+=.321;
      p.velocity.set(Math.cos(a)*speed,(smoke?1.7+random()*4.1:fire?2+random()*6.4:4+random()*15)*size,Math.sin(a)*speed);
      p.bright=!smoke;p.gravity=smoke||fire?0:17*size;p.age=0;
      p.life=(smoke?1.72+random()*1.54:fire?.23+random()*.52:.32+random()*.93)*(heavy?1:.47);
      p.spin=TAU*random();p.size=(smoke?4.35:fire?8.62:1.4)*size*(1+random()*.535);
      p.ratio=smoke?1.34:fire?1:.35;
      p.color=smoke?(i%3?0x464448:0xa5acaf):fire?(i%2?0xff6815:0xffbe36):0xffcc71;
      p.opacity=smoke?.59:1;
      particles.push(p);
    }
  }
  // Reuse the strike pool for the damaged engine trail. Reserve space for
  // bomb splashes, even during a simultaneous salvo and rotor failure.
  function exhaust(pos,drift,severity){
    if(pool.length<27)return;
    const p=pool.pop();
    p.pos.copy(pos);p.age=0;p.life=.918+random()*.77+severity*.66;
    p.velocity.copy(drift).multiplyScalar(.11);
    p.velocity.x+=random()*1.08-1.47;p.velocity.z+=random()*1.22-.61;
    p.velocity.y=1.88+random()*1.96;
    p.gravity=0;p.bright=false;p.ratio=1.191;p.spin=TAU*random();
    p.opacity=.38+.42*severity;p.size=(1.69+random())*(.76+severity);
    p.color=severity>.71?0x2a2528:severity>.36?0x484849:0x8e928e;
    particles.push(p);
    if(severity<.73||!pool.length)return;
    const flame=pool.pop();
    flame.pos.copy(pos);flame.age=0;flame.life=.21+.21*random();
    flame.velocity.copy(p.velocity).multiplyScalar(1.69);
    flame.gravity=0;flame.spin=p.spin;flame.bright=true;flame.opacity=1;
    flame.size=2.21+2.56*random();flame.ratio=.76;
    flame.color=random()<.5?0xff7025:0xffb039;
    particles.push(flame);
  }
  function update(dt,view=camera){
    if(!particles.length&&!wasLive)return;
    clouds.begin(view);sparks.begin(view);
    for(let i=particles.length-1;i>=0;i--){
      const p=particles[i];
      p.age+=dt;
      const u=p.age/p.life;
      if(u>=1){particles.splice(i,1);pool.push(p);continue;}
      p.pos.addScaledVector(p.velocity,dt);
      p.velocity.y-=p.gravity*dt;
      if(!p.bright){p.velocity.x-=.82*dt;p.velocity.z*=1-dt*.51;}
      const size=p.size*(p.bright?(1-.48*u):(.57+u*1.78));
      (p.bright?sparks:clouds).add(p.pos,size,p.opacity*(1-u*u),p.color,p.spin+u*.9,p.ratio);
    }
    clouds.end();sparks.end();wasLive=particles.length>0;
  }
  let wasLive=false;
  return {burst,exhaust,update};
}

export function targetBeacon(kit,parent){
  const g=mount(parent,'strike zone'),b=new Skin();
  for(let i=0;i<36;i++){
    const a=TAU*i/36;
    const pt=(d,r=4.176)=>[r*Math.cos(d),.121,r*Math.sin(d)];
    if(i%3!==0)b.tube(pt(a),pt(a+TAU/36),.057,0xffab35,'lit',4);
    if(i%9===0)b.tube(pt(a,3.34),pt(a,5.25),.095,0xffcc71,'lit',4);
  }
  b.tube([0,.13,0],[0,4.74,0],.049,0xff6514,'lit',6,.021);
  kit.finish(b,g);
  const spot=kit.halo(g,[0,1.062,0],0xff4e16,4.97);
  return {root:g,update(time){
    g.rotation.y=time*.59;spot.material.opacity=.64+.34*Math.sin(time*14);
  }};
}

export { vaporPair } from './wing-wake.js';
