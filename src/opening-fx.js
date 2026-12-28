import { THREE as T, mulberry32, G } from './core.js';
import { Combustion,resolveFlame } from './combustion.js';
import { HorizonAO,resolveAO } from './horizon.js';
import { prefs, shockScale } from './preferences.js';
import { lensGLSL, focusUniforms, openingFocus } from './focus.js';
import { TEX } from './geom.js';
import { noiseMap, noise } from './cinematic-sky.js';

// View-space quads. Steam, rock dust and the light in suspended snow are
// separate batches, kept out of the live level's particle pools.
export function plumes(scene,count,add=false){
  const geo=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1));
  const data=new T.InstancedBufferAttribute(new Float32Array(count*4),4);
  const tint=new T.InstancedBufferAttribute(new Float32Array(count*4),4);
  geo.setAttribute('centerSize',data);
  geo.setAttribute('rgba',tint);
  geo.instanceCount=count;
  const m=new T.ShaderMaterial({
    uniforms:{map:{value:add?TEX.soft:TEX.smoke}},
    transparent:true,depthWrite:false,blending:add?T.AdditiveBlending:T.NormalBlending,
    vertexShader:`
      attribute vec4 centerSize,rgba;
      varying vec2 vUv;
      varying vec4 light;
      void main(){
        vec4 p=modelViewMatrix*vec4(centerSize.xyz,1.);
        vUv=uv;light=rgba;
        light.a*=smoothstep(.07,.60,-p.z);
        p.xy+=position.xy*centerSize.w;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      uniform sampler2D map;
      varying vec2 vUv;
      varying vec4 light;
      void main(){gl_FragColor=vec4(light.rgb,light.a*texture2D(map,vUv).a);}`
  });
  const mesh=new T.Mesh(geo,m);
  mesh.frustumCulled=false;
  mesh.renderOrder=add?6:4;
  scene.add(mesh);
  return {
    mesh,
    set(i,x,y,z,d,r,g,b,a){data.setXYZW(i,x,y,z,d);tint.setXYZW(i,r,g,b,a);},
    flush(){data.needsUpdate=tint.needsUpdate=true;}
  };
}

export function blizzard(scene,stacks){
  const rnd=mulberry32(327),time={value:0};
  const sky=new T.Mesh(new T.SphereGeometry(480,32,16),new T.ShaderMaterial({
    uniforms:{grainMap:{value:noiseMap()},time},side:T.BackSide,depthWrite:false,
    vertexShader:`
      varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+position,1.);
      }`,
    fragmentShader:`
      uniform float time;
      varying vec3 ray;
      ${noise}
      void main(){
        vec3 d=normalize(ray);
        float h=max(d.y,0.);
        float q=clamp(dot(d,normalize(vec3(-.71,.104,-.69))),0.,1.);
        vec2 p=d.xz/(h+.064)*1.15+vec2(time*.0067,65.);
        float n=clouds(p+clouds(p*.64)*.45)*.84+.16*clouds(3.82*p);
        vec3 cloud=mix(vec3(.08,.13,.20),vec3(.65,.74,.83),smoothstep(.25,.78,n));
        cloud+=vec3(1.23,.64,.26)*(pow(q,28.)+.72*pow(q,132.))*smoothstep(.28,.64,n);
        cloud+=vec3(4.,2.6,1.6)*pow(q,2280.);
        vec3 haze=vec3(.24,.32,.44)+vec3(.60,.23,.076)*pow(q,10.);
        gl_FragColor=vec4(mix(haze,cloud,smoothstep(-.04,.19,d.y)),1.);
      }`
  }));
  sky.frustumCulled=false;sky.renderOrder=-10;scene.add(sky);
  const n=3800,p=new Float32Array(n*3),g=new T.BufferGeometry();
  for(let i=0;i<p.length;i++)p[i]=(rnd()-.5)*62;
  g.setAttribute('position',new T.BufferAttribute(p,3));
  const flakes=new T.Points(g,new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{time},
    vertexShader:`
      uniform float time;varying float a;
      void main(){
        float seed=fract(position.z*4.17);
        vec3 dp=vec3(-5.7+seed,-2.56+seed,.65)*time;
        dp.x+=.4*sin(position.y+time*1.5);
        vec3 v=mod(position+dp-cameraPosition+31.,62.)-31.;
        vec4 eye=viewMatrix*vec4(v+cameraPosition,1.);
        gl_Position=projectionMatrix*eye;
        a=(.27+seed*.66)*(1.-smoothstep(20.,31.,length(v)))*smoothstep(.4,2.2,-eye.z);
        a*=1.-smoothstep(9.34,9.97,time);
        gl_PointSize=clamp((12.+seed*29.)/max(-eye.z,.1),1.25,10.);
      }`,
    fragmentShader:`
      varying float a;
      void main(){
        vec2 p=gl_PointCoord-.5;
        p.y=(p.y-.46*p.x)*2.3;
        gl_FragColor=vec4(.94,.97,1.,a*(1.-smoothstep(.06,.49,length(p))));
      }`
  }));
  flakes.frustumCulled=false;flakes.renderOrder=7;scene.add(flakes);
  const steam=plumes(scene,stacks.length*16);
  return t=>{
    time.value=t;
    for(let i=0;i<stacks.length;i++){
      const s=stacks[i];
      for(let j=0;j<16;j++){
        const f=(j/16+t*.093+i*.31)%1;
        const c=.096+.29*f;
        steam.set(16*i+j,s.x-59*f*f,s.y+28*f+f*Math.sin(f*10+i+t),
          s.z+7*f+f*Math.sin(19*f+i),7+35*f,c,c+.056,c+.11,.57*(1-f));
      }
    }
    steam.flush();
  };
}

// One linear HDR target for both sets. Resolve the lens, highlights and
// print grain just once, without changing the gameplay post chain.
export function lens(renderer){
  const gas=new Combustion();
  const size=renderer.getDrawingBufferSize(new T.Vector2());
  const target=new T.WebGLRenderTarget(size.x,size.y,{type:T.HalfFloatType});
  target.depthTexture=new T.DepthTexture(size.x,size.y);
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const u={
    volume:gas.u.volume,hasGas:{value:false},...focusUniforms(),zBuf:{value:target.depthTexture},depthFit:{value:new T.Vector2()},
    source:{value:target.texture},pixel:{value:new T.Vector2()},time:{value:0},fade:{value:0},shock:{value:0},
    scenePixels:{value:size},projectionInv:{value:new T.Matrix4()},
    reflected:{value:null},bounce:{value:false},
    shade:{value:false},contact:{value:null},occlusion:{value:1},worldScale:{value:1}
  };
  const relief=new HorizonAO(u,renderer.extensions.has('EXT_color_buffer_float'));
  const key=new T.Vector3(-76,47,-68).normalize();
  let quality;
  const plane=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:u,depthTest:false,depthWrite:false,
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
      varying vec2 v;uniform sampler2D source;
      uniform vec2 pixel;uniform float time,fade,shock;
      uniform highp sampler2D zBuf;
      uniform vec2 depthFit;
      ${lensGLSL}
      ${resolveFlame}
      uniform bool hasGas;
      ${resolveAO}
      uniform float occlusion,worldScale;
      void main(){
        vec2 p=v-.5;
        float shake=shock*(exp(-3.*abs(time-8.8))+.9*exp(-4.*abs(time-12.55)));
        vec2 uv=v+.018*p*dot(p,p)-p*.006;
        vec3 rgb=texture2D(source,uv).rgb;
        vec3 glow=vec3(0.);
        for(int i=0;i<8;i++){
          float a=float(i)*.785398;
          vec2 d=vec2(sin(a),cos(a));
          vec3 b=texture2D(source,uv+pixel*d*(.67+shake*2.7)).rgb;
          rgb+=.175*b;
          vec3 h=texture2D(source,uv+d*pixel*(4.+mod(float(i),2.)*6.)).rgb;
          glow+=max(min(h,vec3(6.))-.69,0.);
        }
        vec2 viewport=vec2(textureSize(source,0));
        vec2 px=clamp(uv*viewport,vec2(.5),viewport-.5);
        rgb=focalColour(source,zBuf,px,viewport,depthFit,rgb/2.4);
        if(shade){
          float z=texelFetch(zBuf,ivec2(px),0).r;
          float metres=1./max(.00001,depthFit.x*z+depthFit.y);
          float ambient=1.-smoothstep(.63,1.87,dot(rgb,vec3(.23,.68,.09)));
          vec4 light=contactAt(px/viewport,metres*worldScale);
          float ao=min(.74,light.x*ambient*occlusion);
          rgb=rgb*(1.-ao*vec3(1.,.975,.918))+diffuseReturn(rgb,light,ambient*occlusion);
        }
        if(hasGas){
          vec4 vapour=gasAt(zBuf,viewport,depthFit,uv);
          rgb=rgb*(1.-vapour.a)+vapour.rgb;
        }
        rgb+=glow*.052;
        rgb*=mix(vec3(.86,.965,1.09),vec3(1.04,1.,.957),smoothstep(.03,.87,rgb.g));
        rgb*=1.12-.86*dot(p,p);
        gl_FragColor=vec4(rgb,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        float grain=fract(52.982*fract(dot(gl_FragCoord.xy+floor(time*28.),vec2(.06711,.00584))));
        gl_FragColor.rgb=(gl_FragColor.rgb+.036*(grain-.5))*fade;
      }`
  }));
  plane.frustumCulled=false;
  scene.add(plane);
  return {target,gas,layer:{scene,camera,target:null},size,
    resize(){
      renderer.getDrawingBufferSize(size);
      target.setSize(size.x,size.y);
      if(quality!==G.quality){quality=G.quality;relief.quality(quality,quality!=='low');}
      if(relief.width!==size.x||relief.height!==size.y)relief.setSize(size.x,size.y);
      u.pixel.value.set(1/size.x,1/size.y);
    },
    finish(t,fade,view,bird,set){
      const p=view.projectionMatrixInverse.elements;
      u.depthFit.value.set(2*p[11],p[15]-p[11]);
      openingFocus(u,view,t,size.y,bird);
      // The long exterior establishing shot needs a wider contact radius.
      // Scale the linearised view distances, leaving lens focus in metres.
      const scale=u.worldScale.value=t<6.6?.425:1;
      const inv=u.projectionInv.value.copy(view.projectionMatrixInverse).elements;
      inv[11]/=scale;inv[15]/=scale;
      gas.u.keyDir.value.copy(key);
      u.hasGas.value=gas.render(renderer,view,target,size.x,size.y,quality);
      relief.render(renderer,view,key,t<9.24?1:0,prefs.occlusion*.009,set);
      u.time.value=t;u.fade.value=fade;u.shock.value=shockScale();
      renderer.setRenderTarget(null);renderer.clear();renderer.render(scene,camera);
    },
    dispose(){gas.dispose();relief.dispose();plane.geometry.dispose();plane.material.dispose();target.dispose();}
  };
}
