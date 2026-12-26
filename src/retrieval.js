// Epilogue search pass. All shots sample the same absolute-time flight.
// The camera, crew, beam, winch and snow plume can be scrubbed independently
// of render frequency, including a chapter replay that skips the first city.
import { THREE as T, V3, lerp, smooth, mulberry32 } from './core.js';
import { makeSky } from './cinematic-sky.js';
import { animateRescueHeli } from './rotorcraft.js';

const aim=V3(),look=V3(),hook=V3(),hinge=V3();
const ease=(t,a,b)=>smooth((t-a)/(b-a));
const roof=4.30;
const add=(parent,obj,x,y,z)=>{
  obj.position.set(x,y,z);parent.add(obj);return obj;
};
function light(root,radius,height,x,y,z,colour) {
  const lens=add(root,new T.Mesh(
    new T.CylinderGeometry(radius*.86,radius,height,14),
    new T.MeshBasicMaterial({color:colour})),x,y,z);
  const metal=new T.MeshStandardMaterial({color:0x35434c,roughness:.42,metalness:.64});
  for(const k of [-1,1])add(lens,new T.Mesh(new T.CylinderGeometry(radius*1.11,radius*1.25,.042,16),metal),0,k*height*.5,0);
  const glow=add(lens,new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
    uniforms:{ tint:{value:new T.Color(colour)},strength:{value:.37} },
    depthWrite:false,transparent:true,blending:T.AdditiveBlending,
    vertexShader:`varying vec2 xy;
      void main(){
        xy=uv*2.-1.;
        vec4 v=modelViewMatrix*vec4(0.,0.,0.,1.);
        v.xy+=position.xy*min(7.,1.62-.048*v.z);
        v.z+=.17;gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:`uniform vec3 tint;uniform float strength;varying vec2 xy;
      void main(){
        float r=length(xy);
        float a=exp(-r*6.)+.55*exp(-r*25.);
        a+=.055*exp(-abs(xy.y)*98.-abs(xy.x)*2.8);
        gl_FragColor=vec4(tint,a*strength*(1.-smoothstep(.76,1.,r)));
      }`
  })),0,0,0);
  glow.renderOrder=9;glow.frustumCulled=false;
  const base=new T.Color(colour);
  return k=>{
    lens.material.color.copy(base).multiplyScalar(.16+4.2*k);
    glow.material.uniforms.strength.value=.015+1.6*k;
  };
}

function rotorWash(root) {
  const geo=new T.BufferGeometry(),rand=mulberry32(9708),seeds=[];
  for(let i=0;i<1240;i++)seeds.push(rand(),rand(),rand());
  geo.setAttribute('position',new T.Float32BufferAttribute(seeds,3));
  const time={value:0},power={value:0},beam={value:V3()},centre={value:V3()};
  const mat=new T.ShaderMaterial({
    uniforms:{time,power,beam,centre},transparent:true,depthWrite:false,
    vertexShader:`uniform float time,power;uniform vec3 beam,centre;
      varying vec4 tint;
      void main(){
        float k=fract(position.x+time*(.58+.41*position.z));
        float a=position.y*6.283185+time*.73-k*.57;
        float r=.18+k*(4.4+2.01*position.z);
        vec2 p=centre.xz+vec2(cos(a),sin(a))*r;
        float cloud=step(.81,position.z);
        float h=(.2+position.z*position.z)*sin(3.14159*k)*(.44+.22*r);
        float roof=1.-smoothstep(4.3,5.04,abs(p.y));
        vec3 w=vec3(p.x-.49*k,4.345+h,p.y);
        float flash=1.-smoothstep(.71,3.9,length(w.xz-beam.xz));
        vec4 eye=viewMatrix*vec4(w,1.);
        float alpha=power*roof*smoothstep(.0,.33,k)*(1.-smoothstep(.54,1.,k));
        tint=vec4(mix(vec3(.22,.36,.54),vec3(1.09,1.34,1.64),flash),alpha*mix(.42,.056,cloud));
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp(mix(12.,360.,cloud)/max(1.,-eye.z),1.,103.);
      }`,
    fragmentShader:`varying vec4 tint;
      void main(){
        float a=1.-smoothstep(.05,.5,length(gl_PointCoord-.5));
        gl_FragColor=vec4(tint.rgb,tint.a*a*a);
      }`
  });
  const plume=new T.Points(geo,mat);
  plume.frustumCulled=false;plume.renderOrder=3;root.add(plume);
  return (t,at,target)=>{
    power.value=ease(t,4.3,9.8);time.value=t;
    centre.value.copy(at);beam.value.copy(target);
    plume.visible=power.value>.01;
  };
}

let rig;
export function rescueSet(){
  if(rig)return rig;
  const root=new T.Group(),sky=makeSky(true);
  root.name='East Station / night intercept';root.add(sky);
  const mast=light(root,.083,.26,16,15.25,-13,0xff3118);
  const beacon=light(root,.076,.21,-.82,5.64,1.614,0xff631e);
  const amber=add(root,new T.PointLight(0xff681a,2.35,5.7,1.7),-.85,5.82,1.92);
  const dash=add(root,new T.PointLight(0xffab69,1.25,2.8,1.72),0,0,0);
  const work=add(root,new T.PointLight(0xffae65,4.41,4.72,1.95),0,0,0);
  const wash=rotorWash(root);
  rig={root,sky,mast,beacon,amber,dash,work,wash};
  return rig;
}

function track(cam,plane,x,y,z,tx,ty,tz,fov){
  cam.position.set(x,y,z).applyMatrix4(plane.matrixWorld);
  cam.lookAt(look.set(tx,ty,tz).applyMatrix4(plane.matrixWorld));
  cam.fov=fov;
}
export const signalTimes=[5.675,6.04,6.445];
function distress(t) {
  const blink=(a)=>ease(t,a,a+.082)-ease(t,a+.165,a+.297);
  return blink(signalTimes[0])+blink(signalTimes[1])+blink(signalTimes[2])+blink(10.54)+blink(10.945)+blink(11.35);
}

export function searchPass(H,t,cam,world) {
  const {sky,mast,beacon,amber,dash,work,wash}=rescueSet();
  const g=H.g, run=ease(t,-2.86,9.04), recover=ease(t,5.6,11.87);
  const bank=Math.sin(t*.83+.78)*.038*(1-recover);
  g.position.set(lerp(7.13,.482,run)+.267*Math.sin(t*1.42)*(1-recover),
    lerp(23.7,14.92,run)-2.153*recover+.115*Math.sin(t*1.62),
    lerp(-34.1,-.826,run)+.15*Math.sin(t*1.14));
  g.rotation.set(-.062+.148*run-.076*recover,2.886-.356*run+.023*Math.sin(t*.91),bank,'YXZ');
  g.updateWorldMatrix(true,false);
  const pulse=distress(t);
  sky.userData.time.value=t;
  beacon(.109+.85*pulse);amber.intensity=.79+pulse*6.4;
  mast(.08+.67*Math.pow(.5+.5*Math.cos(t*3.11),5));
  dash.position.set(-.193,.57,-4.784).applyMatrix4(g.matrixWorld);
  work.position.set(-1.77,.675,-1.55).applyMatrix4(g.matrixWorld);
  const hatch=ease(t,6.79,8.82);
  work.intensity=1.06+2.87*hatch;
  // Follow the beam over the antenna and roof before locking on to the
  // weak signal. Swing over to the hoist at the end of the pass.
  const find=ease(t,.35,6.63), winch=ease(t,7.9,11.12);
  hinge.copy(H.winch.position).applyMatrix4(g.matrixWorld);
  aim.set(lerp(10.42,-.82,find)+1.86*Math.sin(t*1.7)*(1-find),
    lerp(2.5,5.26,find)+.52*Math.sin(t)*find*(1-find),
    lerp(-1.81,1.59,find)+1.82*Math.cos(t*.94)*(1-find));
  aim.lerp(look.set(hinge.x,roof+.021,hinge.z),winch);
  // Reel to a measured height above the roof. The hook extends 34 cm below
  // its swivel. The vertical cable stays under the moving port-side winch.
  const drop=(hinge.y-roof-1.023)*ease(t,8.15,12.02);
  animateRescueHeli(H,t,aim,{door:hatch,drop,
    signal:ease(t,5.74,6.51)-ease(t,7.63,8.64),
    power:lerp(1.76,.682,ease(t,3.,10.66))});
  H.hook.getWorldPosition(hook);
  wash(t,hinge,aim);
  // Suppress exterior flakes in the sealed cockpit.
  const cabin=t>=5.06&&t<7.83;
  world.snow.visible=!cabin;
  if(world.drift)for(const drift of world.drift)drift.visible=!cabin;
  if(t<3.48){
    const k=t/3.48;
    cam.position.set(-24.83+k*6.4,8.927-k*1.37,22.492-k*4.18);
    cam.lookAt(look.set(1.38,11.58-k*1.18,-7.53+k*.86));cam.fov=44-3*k;
  }else if(!cabin&&t<5.06){
    const k=(t-3.48)/1.58;
    track(cam,g,-9.38+.44*k,-1.394+.437*k,-11.3+3.98*k,-.62,.014,-2.86,39);
  }else if(cabin){
    const k=(t-5.06)/2.77;
    track(cam,g,-1.136-.018*k,.357-.024*k,-5.036+.065*k,-.487,.313,-4.105,41-k*2.2);
  }else if(t<9.34){
    const k=(t-7.83)/1.51;
    track(cam,g,-3.977-.878*k,.082-.85*k,-1.222-.74*k,-.958,.008,-1.957,41+k*7);
  }else{
    const k=ease(t,9.34,12.14);
    cam.position.set(4.92-2.687*k,5.83-.954*k,7.517-2.687*k);
    const y=lerp(10.26,5.44,k);
    cam.lookAt(look.set(.46-k*.81,Math.min(y,hook.y+1.05),1.28+.51*k));
    cam.fov=56-k*9;
  }
}
