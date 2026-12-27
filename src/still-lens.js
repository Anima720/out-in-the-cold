// Offline thin-lens integration, used only while the simulation is paused.
// All samples render the actual scene. Newly uncovered background, specular
// highlights and foreground silhouettes contribute their own radiance.
import { THREE as T,G,clamp } from './core.js';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { PP } from './post.js';
import { gearContact } from './optic-contact.js';

const deg=Math.PI/180;
export const stops=[Infinity,16,11,8,5.6,4,2.8,2,1.4,1];
export const lensMM=c=>12/Math.tan(c.fov*deg*.5);
export const frameCount=iris=>!iris?9:
  (G.quality==='high'?iris>6?145:73:G.quality==='medium'?iris>6?97:49:25);

function screen(uniforms,fragment){
  return new T.ShaderMaterial({
    uniforms,toneMapped:false,depthTest:false,depthWrite:false,
    vertexShader:'varying vec2 tex; void main(){tex=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:'varying vec2 tex;\n'+fragment,
  });
}
const printFilm=`
  uniform sampler2D image;
  uniform int stock;
  float grain(vec2 p){
    vec3 v=fract(p.xyx*vec3(.1031,.103,.0973));v+=dot(v,v.yxz+33.33);
    return fract((v.x+v.y)*v.z);
  }
  void main(){
    vec3 c=texture2D(image,tex).rgb;
    float y=dot(c,vec3(.2126,.7152,.0722));
    if(stock==1){
      // Cold reversal stock. Protect skin and the warm core of a flare.
      vec3 dark=vec3(.71,.942,1.104),light=vec3(1.102,1.004,.887);
      c=mix(vec3(y),c,.881)*mix(dark,light,smoothstep(.11,.92,y));
      c+=vec3(.008,.014,.024)*(1.-y);
      c=mix(c,smoothstep(-.032,1.02,c),.25);
    }else if(stock==2){
      // Colour negative on old paper. Chromatic dye loss and light dust
      // are stable across samples and use the final print's coordinates.
      vec2 p=tex*vec2(1760.,1120.);
      vec2 pos=tex-.5;
      float paper=grain(floor(p))-.5;
      float salt=step(.9996,grain(floor(p*.76)));
      float x=p.x+.17*sin(p.y*.018);
      float score=pow(grain(vec2(floor(x),2.)),240.)*(1.-smoothstep(.08,.45,abs(fract(x)-.5)));
      c=mix(vec3(y),c,.785)*vec3(.959,.907,.791)+vec3(.079,.061,.06);
      c=pow(max(vec3(.0),c),vec3(.979,1.01,1.048))*(1.-dot(pos,pos)*.268);
      c+=paper*.051+.09*salt+.105*score*smoothstep(.18,.45,grain(vec2(floor(x),8.)));
    }else if(stock==3){
      vec3 hot=mix(vec3(.84,.911,.955),vec3(1.141,.991,.802),smoothstep(.15,.79,y));
      c=mix(vec3(y),c,1.057)*hot;
      c=mix(c,c*c*(3.-2.*c),.224);
      c+=vec3(.022,.011,.009)*(1.-y);
    }
    gl_FragColor=vec4(clamp(c,0.,1.),1.);
  }
`;

// One readback on an explicit focus pull. The gear camera has different
// clipping planes, so deproject into view metres before packing the result.
const groundGlass=`
  uniform highp sampler2D field,arms;
  uniform vec4 ab;
  uniform ivec2 at;
  void main(){
    float z=ab.z==0.?1.:texelFetch(arms,at,0).r;
    float iz=z<1.?ab.z*z+ab.w:ab.x*texelFetch(field,at,0).r+ab.y;
    float code=floor(clamp((log2(max(iz,1./4096.))+12.)/17.,0.,1.)*65535.+.5);
    gl_FragColor=vec4(floor(code/256.),mod(code,256.),step(z,.999999),255.)/255.;
  }
`;
const shift=new T.Vector3(),turn=new T.Euler(),rot=new T.Quaternion();
function view(cam,s,x,y,jx,jy,hand){
  const fov=cam.fov,position=cam.position.clone(),pose=cam.quaternion.clone();
  const zoom=hand?s.mm/lensMM(G.camera):1;
  cam.fov=2*Math.atan(12/(hand?lensMM(cam)*zoom:s.mm))/deg;
  turn.set(hand?0:s.pitch,hand?0:s.yaw,s.roll*deg,'YXZ');
  cam.quaternion.multiply(rot.setFromEuler(turn));
  cam.position.add(shift.set(x,y,0).applyQuaternion(cam.quaternion));
  cam.updateProjectionMatrix();
  // Parallel optical axes, displaced principal point. A point on the
  // chosen focal plane projects to exactly the same pixel in every view.
  const m=cam.projectionMatrix.elements;
  m[8]-=x*m[0]/s.distance+jx;
  m[9]-=y*m[5]/s.distance+jy;
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  cam.updateMatrixWorld(true);
  return ()=>{
    cam.position.copy(position);cam.quaternion.copy(pose);cam.fov=fov;
    cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
  };
}

function halton(index,base){
  let i=index,f=1,value=0;
  while(i>0){
    f/=base;value+=f*(i%base);i=Math.floor(i/base);
  }
  return value;
}

export function darkroom(){
  const quad=new FullScreenQuad(null),{scene,vm,bloom,output,film,composer}=PP;
  const hdr=composer.renderTarget1,ldr=composer.renderTarget2;
  const armEye=new T.PerspectiveCamera();
  const meter=new T.WebGLRenderTarget(1,1,{depthBuffer:false}),bytes=new Uint8Array(4);
  const pick=screen({field:{value:scene.rt.depthTexture},arms:{value:hdr.depthTexture},
    ab:{value:new T.Vector4()},at:{value:new T.Vector2()}},groundGlass);
  const total=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false});
  const add=screen({sampleTex:{value:hdr.texture},weight:{value:1},
    gearDepth:output.uniforms.gearDepth,gear:output.uniforms.gear},`
    uniform sampler2D sampleTex;
    uniform float weight;
    ${gearContact}
    void main(){
      vec3 light=nearSurface(texture2D(sampleTex,tex).rgb);
      if(any(isnan(light))||any(isinf(light)))light=vec3(0.);
      gl_FragColor=vec4(clamp(light,0.,128.),weight);
    }
  `);
  add.transparent=true;
  const print=screen({image:{value:hdr.texture},stock:{value:0}},printFilm);

  function draw(r,mat,dst){
    r.setRenderTarget(dst);
    quad.material=mat;quad.render(r);
  }
  function measure(r,point,hand){
    const p=G.camera.projectionMatrixInverse.elements;
    const q=hand&&hand.cam.projectionMatrixInverse.elements;
    pick.uniforms.ab.value.set(p[11]*2,p[15]-p[11],q?2*q[11]:0,q?q[15]-q[11]:0);
    pick.uniforms.at.value.set(clamp(Math.floor(hdr.width*point.x),0,hdr.width-1),
      clamp(Math.floor(hdr.height*(1-point.y)),0,hdr.height-1));
    draw(r,pick,meter);r.readRenderTargetPixels(meter,0,0,1,1,bytes);
    return clamp(2**(12-17*(bytes[0]*256+bytes[1])/65535),.1,1500);
  }
  function capture(r,s,i){
    // Each mirrored pair cancels lens-centroid motion. Progressive
    // low-discrepancy sampling keeps the first few frames representative.
    const k=Math.ceil(i*.5),sign=i%2?1:-1;
    const pairs=(frameCount(s.iris)-1)*.5;
    const j=(k*5)%pairs,theta=j*1.199981615;
    const radius=!i?0:Math.min(.034,.0005*s.mm/stops[s.iris])*Math.sqrt((j+.5)/pairs)*sign;
    const x=radius*Math.cos(theta),y=radius*Math.sin(theta);
    const jx=i?(halton(k,3)*2-1)*sign/hdr.width:0;
    const jy=i?(halton(k,5)*2-1)*sign/hdr.height:0;
    // Every held object is parented to the weapon camera. Keep that
    // camera motionless and look into its scene with a detached eye.
    const base=s.hands&&vm.get();
    const hand=base&&{cam:armEye.copy(base.cam,false),scene:base.scene,sun:base.sun};
    const restoreHand=hand&&view(hand.cam,s,x,y,jx,jy,true);
    const restore=view(G.camera,s,x,y,jx,jy,false);
    const ac=r.autoClear;
    try{
      scene.render(r,hdr);
      if(hand)vm.draw(r,hdr,hand);
      else output.uniforms.gear.value.w=0;
      if(s.pick)s.distance=measure(r,s.pick,hand);
      if(!i)total.setSize(hdr.width,hdr.height);
      add.uniforms.weight.value=1/(i+1);
      r.autoClear=false;
      draw(r,add,total);
    }finally{
      r.autoClear=ac;
      restore();if(restoreHand)restoreHand();
    }
  }
  function present(r,s){
    // Average in linear HDR *before* the glow pyramid or the tone curve.
    // Keep contact on each separate exposure to avoid a second sharp outline.
    const ev=r.toneMappingExposure;
    const old=film.renderToScreen,flags=output.renderToScreen;
    try{
      output.renderToScreen=film.renderToScreen=false;
      r.toneMappingExposure=ev*2**s.ev;
      output.uniforms.toneMappingExposure.value=r.toneMappingExposure;
      output.uniforms.gear.value.w=0;
      output.uniforms.handLens.value.set(0,0,0,0);
      if(bloom.enabled)bloom.render(r,null,total);
      output.render(r,ldr,total);
      const u=film.uniforms;
      u.uPixel.value.set(1/hdr.width,1/hdr.height);
      u.uLow.value=u.uSlow.value=u.uThermal.value=0;
      r.setRenderTarget(hdr);r.clearDepth();
      film.render(r,hdr,ldr);
      print.uniforms.stock.value=s.stock;
      draw(r,print,null);
    }finally{
      r.toneMappingExposure=output.uniforms.toneMappingExposure.value=ev;
      film.renderToScreen=old;output.renderToScreen=flags;
    }
  }
  function dispose(){
    for(const item of [pick,add,print,meter,total,quad])item.dispose();
    // Do not pin the attachment in a dormant composer.
    output.uniforms.tDiffuse.value=hdr.texture;
    bloom.step.uniforms.base.value=hdr.texture;
  }
  return {capture,present,dispose};
}
