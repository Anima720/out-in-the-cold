import { G, THREE as T, mulberry32, smooth } from './core.js';
import { noiseMap, noise } from './cinematic-sky.js';
import { plumes } from './opening-fx.js';

// [east, elevation, south, ignition, scale]. A failure on each side
// of the winder, then smaller flashes on the far side of the works.
const events=[
  [-22,3,1,5.18,1.05],[12,3,-9,5.72,.84],
  [-41,12,-10,6.90,.67],[-53,11,-17,7.16,.65],[-61,10,-25,7.44,.69]
];

export function surfaceBlasts(scene,gas){
  const random=mulberry32(4419),pi2=Math.PI*2;
  const glows=plumes(scene,events.length*2,true);
  const billows=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1));
  const per=54,centers=new T.InstancedBufferAttribute(new Float32Array(events.length*per*4),4);
  const forms=new T.InstancedBufferAttribute(new Float32Array(events.length*per*4),4);
  billows.setAttribute('anchor',centers);billows.setAttribute('shape',forms);
  const uniforms={grainMap:{value:noiseMap()},seconds:{value:0}};
  const m=new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec4 anchor,shape;
      varying vec2 v; varying vec4 param;
      void main(){
        vec4 eye=viewMatrix*vec4(anchor.xyz,1.);
        eye.xy+=position.xy*anchor.w;
        gl_Position=projectionMatrix*eye;
        v=uv*2.-1.;
        param=shape;
      }`,
    fragmentShader:`
      ${noise}
      uniform float seconds; varying vec2 v; varying vec4 param;
      void main(){
        float r=length(v);
        if(r>1.)discard;
        vec2 p=v*2.41+vec2(param.y,31.7-.71*seconds);
        float n=clouds(p+clouds(p*1.3));
        float ash=clouds(p*4.8+n+seconds*.31);
        float d=r-.50*n-.18*ash;
        float a=(1.-smoothstep(.13,.61,d))*(1.-smoothstep(.67,1.,r))*param.z;
        float h=clamp(param.x*(1.40-.49*r-.54*n-.40*ash-.19*v.y),0.,1.);
        vec3 smoke=mix(vec3(.017,.016,.017),vec3(.145,.121,.103),n*n+.24*v.y);
        smoke=mix(smoke,vec3(.58,.64,.72),param.w);
        vec3 fire=mix(smoke,vec3(.61,.074,.009),smoothstep(.045,.32,h));
        fire=mix(fire,vec3(4.7,.71,.034),smoothstep(.24,.53,h));
        fire=mix(fire,vec3(8.1,3.64,.85),smoothstep(.51,.85,h));
        gl_FragColor=vec4(fire,a);
      }`
  });
  const fire=new T.Mesh(billows,m);
  fire.frustumCulled=false;fire.renderOrder=5;scene.add(fire);
  const fragments=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),
    new T.MeshBasicMaterial(),events.length*128);
  const pivot=new T.Object3D(),color=new T.Color();
  fragments.frustumCulled=false;
  scene.add(fragments);
  const lights=events.slice(0,2).map(([x,y,z])=>{
    const l=new T.PointLight(0xff8126,0,62);
    l.position.set(x,y+3,z);scene.add(l);return l;
  });
  const pieces=Array.from({length:fragments.count},(_,i)=>{
    const a=random()*pi2,s=3+random()*22;
    const hot=random()>.35;
    fragments.setColorAt(i,hot?color.setRGB(7,1.82,.19):color.setScalar(.042));
    return {x:Math.cos(a)*s,y:5+random()*25,z:Math.sin(a)*s,
      at:random()*.23,hot,s:.026+random()**3*(hot?.064:.32)};
  });
  const puff=Array.from({length:per*events.length},(_,i)=>{
    const j=i%per,a=random()*pi2;
    // A thin wave of pulverised snow spreads out ahead of the slower
    // flame lobes. Hot gases rise and cool to soot in the crosswind.
    const snow=j<15,jet=j>=15&&j<35,core=j>=43;
    const v=(snow?25:core?2.6:jet?11:7)*(.37+.63*random());
    return {s:snow?8:jet?8+random()*8:core?7:17,x:v*Math.cos(a),z:v*Math.sin(a),
      y:snow?0:core?random()*6:jet?9+random()*11:7+random()*7,
      snow,core,at:random()*(core?.4:.18),seed:random()*63};
  });
  return t=>{
    uniforms.seconds.value=t;
    const detailed=G.renderQuality!=='low';
    let n=0,k=0;
    for(let i=0;i<events.length;i++){
      const [x,y,z,at,q]=events[i],age=t-at;
      const flash=age<0?0:Math.exp(-age*9);
      const life=smooth(age/.08)*(1-smooth((age-2.2)/1.7));
      const flicker=.95+.064*Math.cos(38*t+i)+.057*Math.sin(27*t);
      const power=life*flicker*(.28+Math.exp(-Math.max(0,age)*1.57));
      if(lights[i])lights[i].intensity=(flash*13400+power*3100)*q;
      glows.set(2*i,x,y+2,z,51*q,4.8,2.13,.55,flash*.89);
      glows.set(2*i+1,x,y+3.15,z,32*q,1.48,.26,.04,power*.29);
      if(age<0||age>4.6)continue;
      const hot=1.-smooth((age-.206)/1.23);
      const lift=1.-Math.exp(-age*4.19);
      gas.add(x-1.6*age*age,y+q*(1.17+6.54*age),z,
        q*(1.45+8.25*lift+1.49*Math.sqrt(age)),age*.674,
        hot*(1.002+.34*flash),.84*(1-smooth((age-.876)/2.08)),.156+.472*i);
      for(let j=0;j<per;j++){
        const p=puff[i*per+j],d=age-p.at;
        if(d<0)continue;
        const radius=p.s*q*(p.snow?.77+Math.min(1,d*1.85):p.core?flicker:(.3+Math.min(1,Math.sqrt(d))));
        const lift=Math.log(1+2.34*d)*.68;
        const drift=p.snow?1.53*Math.sqrt(d):p.core?.76:lift;
        const cx=x+q*p.x*drift-(p.core?.27:1.6)*d*d;
        const cy=p.snow?1+d*1.65:y+q*p.y*(p.core?.62:lift);
        const cz=z+q*p.z*drift;
        const alpha=smooth(d/.064)*(1-smooth(p.snow?d:(d-2.08)/2));
        const heat=p.snow?0:p.core?flicker*(.87-.22*smooth(d)):Math.max(0,1.47-d*1.17-.0145*p.y);
        centers.setXYZW(n,cx,cy,cz,radius);
        const dim=detailed&&!p.core&&!p.snow;
        forms.setXYZW(n++,heat*(dim?.79:1),p.seed,alpha*(p.snow?.65:dim?.686:.97),p.snow?1:0);
      }
      for(let j=0;j<128;j++){
        const p=pieces[i*128+j],d=age-p.at;
        if(d<0||d>(p.hot?.99:2.72))continue;
        const travel=q*d/(1+.22*d);
        const height=y+p.y*travel-4.905*d*d;
        if(height<.12)continue;
        pivot.position.set(x+p.x*travel,height,z+p.z*travel);
        const s=p.s*(p.hot?1-smooth((d-.48)/.53):1);
        pivot.scale.set(s,s,p.hot?s*6.8:s*1.68);
        pivot.lookAt(pivot.position.x+p.x,height+p.y-9.81*d,pivot.position.z+p.z);
        pivot.updateMatrix();
        fragments.setColorAt(k,p.hot?color.setRGB(7,1.82,.19):color.setScalar(.042));
        fragments.setMatrixAt(k++,pivot.matrix);
      }
    }
    for(const light of lights)gas.illuminate(light);
    glows.flush();billows.instanceCount=n;fragments.count=k;
    centers.needsUpdate=forms.needsUpdate=true;
    fragments.instanceMatrix.needsUpdate=fragments.instanceColor.needsUpdate=true;
  };
}
