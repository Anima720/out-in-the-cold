import { THREE, G, mulberry32 } from './core.js';

// Tracers and short-lived incandescent chips share a dynamic ribbon batch.
// The transverse extent is projected in view space to stay visible at range.
const MAX_ROUNDS=96, MAX_CHIPS=672;
const random=mulberry32(287124);
const cameraNear=.055;
const a=new THREE.Vector3(),b=new THREE.Vector3();
export class Streaks {
  constructor() {
    const geo=this.geo=new THREE.InstancedBufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute([0,-1,0,1,-1,0,1,1,0,0,1,0],3));
    geo.setIndex([0,1,2,0,2,3]);
    geo.instanceCount=0;
    const attribute=(name,n)=>{
      const attr=new THREE.InstancedBufferAttribute(new Float32Array((MAX_ROUNDS+MAX_CHIPS)*n),n).setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute(name,attr);
      return attr;
    };
    this.head=attribute('iHead',3);
    this.tail=attribute('iTail',3);
    this.light=attribute('iLight',4);
    this.upload=[this.tail,this.head,this.light];
    const mat=new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
      uniforms:{pixel:{value:1/360},mist:{value:.01}},
      vertexShader:`
        uniform float pixel,mist;
        attribute vec3 iHead,iTail;
        attribute vec4 iLight;
        varying vec2 st;
        varying vec3 light;
        void main(){
          vec3 a=(viewMatrix*vec4(iTail,1.)).xyz,b=(viewMatrix*vec4(iHead,1.)).xyz;
          const float nearZ=-${cameraNear};
          if(a.z>nearZ && b.z>nearZ){gl_Position=vec4(2.,2.,2.,1.);return;}
          if(a.z>nearZ) a=mix(a,b,(nearZ-a.z)/(b.z-a.z));
          if(b.z>nearZ) b=mix(b,a,(nearZ-b.z)/(a.z-b.z));
          vec2 delta=a.xy/a.z-b.xy/b.z;
          float len=length(delta);
          vec2 dir=len>1.e-6?delta/len:vec2(1.,0.);
          vec3 p=mix(a,b,position.x);
          float px=-p.z*pixel/projectionMatrix[1][1];
          float w=clamp(iLight.w,.74*px,3.4*px);
          p.xy+=w*(dir*(position.x*2.-1.)*1.54+vec2(-dir.y,dir.x)*position.y*2.4);
          st=position.xy;
          light=iLight.rgb*sqrt(min(1.,iLight.w/w))*exp(-.66*p.z*p.z*mist*mist);
          gl_Position=projectionMatrix*vec4(p,1.);
        }`,
      fragmentShader:`
        varying vec2 st;
        varying vec3 light;
        void main(){
          float advance=smoothstep(.0,.82,st.x);
          float r2=st.y*st.y;
          float core=exp2(-r2*32.);
          float falloff=(.058+.942*advance)*smoothstep(.0,.24,st.x)*(1.-smoothstep(.85,1.,st.x));
          vec3 tint=mix(vec3(1.,.32,.08),vec3(1.),advance);
          vec3 radiance=tint*core+vec3(.097,.044,.014)*exp2(-r2*5.);
          gl_FragColor=vec4(light*radiance*falloff,1.);
        }`,
    });
    this.mesh=new THREE.Mesh(geo,mat);
    this.mesh.renderOrder=4;
    this.mesh.frustumCulled=false;
    this.rounds=[];
    this.chips=Array.from({length:MAX_CHIPS},()=>({p:new THREE.Vector3(),v:new THREE.Vector3()}));
    this.count=this.reuse=0;
  }
  tracer(from,to,o) {
    const d=a.subVectors(to,from),L=d.length();
    if(L<.5) return;
    if(this.rounds.length>=MAX_ROUNDS) this.rounds.shift();
    this.rounds.push({from:from.clone(),dir:d.clone().multiplyScalar(1/L),L,
      d:Math.min(L*.33,o.start??1.5),speed:o.speed||420,len:o.len||3.2,w:o.width||.025,first:true});
  }
  spark(p,vx,vy,vz,life,width,heat=1,wind=0) {
    const i=this.count<MAX_CHIPS?this.count++:this.reuse++%MAX_CHIPS;
    const s=this.chips[i];
    s.p.copy(p);
    s.v.set(vx,vy,vz);
    s.t=0; s.life=life; s.width=width; s.heat=heat; s.wind=wind;
    s.shutter=.007+random()*.016;
    s.drag=.8+random()*2.65;
  }
  line(i,start,end,w,r,g,b) {
    this.tail.setXYZ(i,start.x,start.y,start.z);
    this.head.setXYZ(i,end.x,end.y,end.z);
    this.light.setXYZW(i,r,g,b,w);
  }
  update(dt) {
    let n=0;
    for(let k=this.rounds.length-1;k>=0;k--){
      const t=this.rounds[k];
      const d=t.d+t.speed*dt;
      // Retain a single exposure on close shots that finish inside one tick.
      t.d=t.first?Math.min(d,t.L+t.len*.12):d;
      t.first=false;
      const head=Math.min(t.d,t.L),tail=Math.max(0,t.d-t.len);
      if(tail>=head) { this.rounds.splice(k,1);continue; }
      a.copy(t.from).addScaledVector(t.dir,tail);
      b.copy(t.from).addScaledVector(t.dir,head);
      this.line(n++,a,b,t.w*.53,9,3.66,.83);
    }
    for(let j=this.count-1;j>=0;j--) {
      const s=this.chips[j];
      s.t+=dt;
      if(s.t>=s.life) {
        this.chips[j]=this.chips[--this.count];
        this.chips[this.count]=s;
        continue;
      }
      s.v.multiplyScalar(Math.max(0,1-s.drag*dt));
      s.v.y-=12.4*dt;
      s.p.addScaledVector(s.v,dt);
      s.p.z+=G.v*s.wind*dt;
      const u=s.t/s.life,k=1-u;
      const shutter=Math.min(s.t,s.shutter*(1-.48*u));
      a.copy(s.p).addScaledVector(s.v,-shutter);
      a.z-=G.v*s.wind*shutter;
      const r=s.heat*(6.9*k+1.7*k*k);
      this.line(n++,a,s.p,s.width*(1-.49*u),r,r*(.084+.39*k*k),r*.116*k*k*k);
    }
    this.geo.instanceCount=n;
    if(n===0) return;
    const uniforms=this.mesh.material.uniforms;
    uniforms.pixel.value=2/(G.sceneTarget?.height ?? G.renderer.domElement.height);
    uniforms.mist.value=G.scene.fog?.density??0;
    for(const attr of this.upload){
      attr.clearUpdateRanges();
      attr.addUpdateRange(0,n*attr.itemSize);
      attr.needsUpdate=true;
    }
  }
  clear() {
    this.rounds.length=this.geo.instanceCount=this.count=this.reuse=0;
  }
}
