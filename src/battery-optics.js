// Only one inset can be on air. Both sets retain their own moving shadows
// but share their multisampled colour, linearised depth and horizon buffers.
import { THREE as T } from './core.js';
import { prefs } from './preferences.js';
import { batteryFocus,focusUniforms,lensGLSL } from './focus.js';
import { Combustion,resolveFlame } from './combustion.js';
import { HorizonAO,resolveAO } from './horizon.js';
import { renderSunScene } from './sunlight.js';

export function keyLight(scene,kit,naval){
  const sun=scene.getObjectByName('Battery key');
  const dir=sun.position.clone().normalize();
  const centre=sun.target.position;
  centre.set(naval?0:2,naval?3:1,naval?0:-6.5);
  scene.add(sun.target);
  sun.position.copy(centre).addScaledVector(dir,naval?217:49);
  const shadow=sun.shadow;
  const w=naval?104:13.25,h=naval?68:10.48;
  Object.assign(shadow.camera,{left:-w,right:w,bottom:-h,top:h,near:.45,far:naval?421:101});
  shadow.camera.updateProjectionMatrix();
  shadow.normalBias=naval?.112:.017;
  shadow.bias=naval?-.00021:-.000115;
  shadow.autoUpdate=false;
  kit.own(shadow);
  const depth=new Map();
  scene.traverse(o=>{
    const m=o.material;
    if(!o.isMesh||!m?.isMeshStandardMaterial||m.transparent||o.isInstancedMesh)return;
    o.receiveShadow=true;
    if(o.name==='Boreal snowfield')return;
    o.castShadow=true;
    // Isolate depth materials. THREE's shared shadow pass also handles
    // the station behind the feed, which may use a different map layout.
    const key=m.side+'/'+(m.map?.channel??'-');
    if(!depth.has(key))depth.set(key,kit.own(new T.MeshDepthMaterial({
      depthPacking:T.RGBADepthPacking,map:m.map||null
    })));
    o.customDepthMaterial=depth.get(key);
  });
  return {sun,dir,naval,setup(q,renderer){
    const width=naval?(q==='high'?2048:1280):(q==='high'?1536:1024);
    const active=q!=='low'&&renderer.shadowMap.enabled;
    if((!active||width!==shadow.mapSize.x)&&shadow.map){
      shadow.map.dispose();shadow.map=null;
    }
    sun.castShadow=active;
    shadow.mapSize.set(width,naval?Math.round(width*.6875):width);
  }};
}

const fragmentShader=`
  uniform sampler2D feed;
  uniform highp sampler2D zBuf;
  uniform vec2 scenePixels,depthFit;
  uniform float worldScale,occlusion,flash;
  uniform vec4 shock;
  uniform vec2 outputPixels;
  varying vec2 st;
  ${lensGLSL}
  ${resolveAO}
  ${resolveFlame}
  uniform bool hasGas;
  void main(){
    vec2 p=st-.5;
    vec2 uv=st;
    if(shock.z>.0001){
      vec2 d=(st-shock.xy)*vec2(1.77778,1.);
      float radius=length(d);
      float dt=shock.w;
      float edge=radius/shock.z-.31-dt*15.7;
      float band=exp(-edge*edge*5.6);
      float k=exp(-9.*dt);
      uv+=d*vec2(.5625,1.)*(.025*band*k/max(radius,.12));
    }
    vec2 px=clamp(uv*scenePixels,vec2(.5),scenePixels-.5);
    vec3 c=texture2D(feed,uv).rgb;
    c=focalColour(feed,zBuf,px,scenePixels,depthFit,c);
    if(shade){
      float z=texelFetch(zBuf,ivec2(px),0).x;
      float dist=worldScale/max(.000015,depthFit.x*z+depthFit.y);
      float a=occlusion*(1.-smoothstep(.54,2.,dot(c,vec3(.21,.72,.07))));
      vec4 closeLight=contactAt(uv,dist);
      c=c*(1.-min(.8,a*closeLight.x)*vec3(1.,.97,.91))+diffuseReturn(c,closeLight,a);
    }
    if(hasGas){
      vec4 smoke=gasAt(zBuf,scenePixels,depthFit,uv);
      c=c*(1.-smoke.a)+smoke.rgb;
    }
    // Only HDR emitter pixels bloom. The core stays white hot while the
    // expanding plume and ice catch a much softer amber fringe.
    if(flash>.002){
      vec2 dx=1./scenePixels;
      vec2 dir=vec2(.963,.269);
      vec3 halo=vec3(0.);
      for(int i=0;i<9;i++){
        vec3 light=texture2D(feed,uv+dir*dx*(2.6+1.62*float(i))).rgb;
        halo+=max(vec3(0.),min(light,vec3(9.))-vec3(.94));
        dir=mat2(-.737369,.67549,-.67549,-.737369)*dir;
      }
      c+=halo*.026*flash;
    }
    c*=1.074-.72*dot(p,p);
    c=max(c-.0055,vec3(0.))*vec3(.95,1.,1.058);
    gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
    gl_FragColor.rgb+=(grain-.5)*.016;
    // Keep the edge and caption gradient in this draw. A full-width CSS
    // blur otherwise allocates a new backing surface on the first order.
    vec2 edge=min(st,1.-st)*outputPixels;
    float rim=min(edge.x,edge.y);
    float wash=.49*smoothstep(.832,1.,st.y)+.235*(1.-smoothstep(0.,.144,st.y));
    gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.014,.068,.106),wash+.17*exp(-rim*.094));
    float corner=1.-smoothstep(12.,15.,max(edge.x,edge.y));
    gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.745,.866,.886),
      (1.-smoothstep(.41+corner,.99+corner,rim))*(.46+corner*.51));
  }`;

export class BatteryView {
  constructor(r){
    this.panel=new T.Scene();
    this.flat=new T.OrthographicCamera(-1,1,1,-1,0,1);
    this.tile=new T.Vector4();
    this.gas=new Combustion(1);
    this.u={
      hasGas:{value:false},volume:this.gas.u.volume,
      shock:{value:new T.Vector4()},outputPixels:{value:new T.Vector2(32,18)},
      ...focusUniforms(),tile:{value:this.tile},feed:{value:null},zBuf:{value:null},flash:{value:0},
      worldScale:{value:1},scenePixels:{value:new T.Vector2()},projectionInv:{value:new T.Matrix4()},
      depthFit:{value:new T.Vector2()},occlusion:{value:1},shade:{value:false},contact:{value:null},
      reflected:{value:null},bounce:{value:false}
    };
    this.relief=new HorizonAO({...this.u,t:this.u.feed},r.extensions.has('EXT_color_buffer_float'));
    const material=new T.ShaderMaterial({uniforms:this.u,depthTest:false,depthWrite:false,fragmentShader,
      vertexShader:`
        uniform vec4 tile;
        varying vec2 st;
        void main(){st=uv;gl_Position=vec4(tile.xy+tile.zw*position.xy,0.,1.);}`
    });
    this.plane=new T.Mesh(new T.PlaneGeometry(2,2),material);
    this.plane.frustumCulled=false;this.panel.add(this.plane);
  }
  setQuality(q){
    if(q===this.quality)return;
    this.quality=q;
    const low=q==='low',high=q==='high';
    const h=low?396:high?810:648,w=h*16/9;
    this.period=1/(low?18:high?48:32);
    this.target?.dispose();
    const rt=this.target=new T.WebGLRenderTarget(w,h,{
      type:low?T.UnsignedByteType:T.HalfFloatType,samples:low?0:2
    });
    if(!low)rt.depthTexture=new T.DepthTexture(w,h);
    this.u.zBuf.value=rt.depthTexture;
    this.u.feed.value=rt.texture;
    this.u.scenePixels.value.set(w,h);
    this.relief.quality(q,!low);this.relief.setSize(w,h);
  }
  capture(r,scene,camera,key,t,frame){
    const {target,u}=this;
    const {sun,naval,dir}=key;
    const low=this.quality==='low';
    sun.shadow.needsUpdate=sun.castShadow;
    key.reflect?.(r,camera,sun,this.quality,t);
    r.setRenderTarget(target);r.clear();
    renderSunScene(r,scene,camera,sun);
    // The naval establishing shot spans 240 m. Scale only contact
    // distances. Depth of field always uses physical view metres.
    const scale=u.worldScale.value=naval?(t>=.78&&t<2.08?.155:.047):.86;
    const e=u.projectionInv.value.copy(camera.projectionMatrixInverse).elements;
    u.depthFit.value.set(2*e[11],e[15]-e[11]);
    e[11]/=scale;e[15]/=scale;
    u.flash.value=low?0:frame.flash;
    u.shock.value.copy(frame.shock);
    if(low)u.shock.value.z=0;
    if(low)u.aperture.value.set(0,0,0,0);
    else batteryFocus(u,camera,target.height,naval,t,frame.barrels);
    this.gas.u.keyDir.value.copy(dir);
    this.gas.u.day.value=naval?.427:.82;
    u.hasGas.value=this.gas.render(r,camera,target,target.width,target.height,this.quality);
    this.relief.render(r,camera,dir,sun.castShadow?1:0,prefs.occlusion*.0096,scene);
  }
  blit(r,rect){
    this.u.outputPixels.value.set(rect.width,rect.height);
    this.tile.set((rect.left+rect.right)/innerWidth-1,1-(rect.top+rect.bottom)/innerHeight,
      rect.width/innerWidth,rect.height/innerHeight);
    r.render(this.panel,this.flat);
  }
  prime(r){
    // Submit the actual output shader to the canvas behind the curtain.
    // A degenerate off-screen triangle can be culled before rasterization.
    this.tile.set(-.99,-.99,.008,.008);
    r.setRenderTarget(null);r.autoClear=false;r.render(this.panel,this.flat);
  }
  dispose(){
    this.gas.dispose();this.relief.dispose();this.target?.dispose();
    this.plane.material.dispose();this.plane.geometry.dispose();
  }
}
