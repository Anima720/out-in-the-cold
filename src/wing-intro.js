// North Pacific exercise. A dedicated timeline, camera, lighting rig and
// scene keep this skippable sortie independent of the campaign simulation.
import { THREE as T, clamp, lerp, smooth } from './core.js';
import { aircraftKit } from './wing-kit.js';
import { buildJet } from './wing-aircraft.js';
import { vaporPair } from './wing-fx.js';
import { flightSound } from './wing-sound.js';
import { buildCarrier } from './wing-deck.js';
import { buildOcean } from './wing-ocean.js';

const duration=12.8,launch=5.1,run=2.68,distance=101.4;
const lift=launch+run,exitSpeed=2*distance/run;
const eye=new T.Vector3(),focus=new T.Vector3();

function cinematography(t,plane,camera,aspect){
  const p=plane.position;
  let lens,bank=0;
  if(t<2.51){
    // Bow to island. Leave open sky for the location caption.
    const u=t/2.51;
    eye.set(-131+51*u,24-6*u,-173+49*u);
    focus.set(2,1.77,-14-13*u);
    lens=34.2;bank=.025-.021*u;
  }else if(t<4.91){
    const u=(t-2.51)/2.4;
    eye.set(7.989-1.84*u,1.608-.439*u,-14.496+1.517*u);
    focus.set(1.27+.411*u,1.882-.213*u,-5.219-.841*u);
    lens=35.7;bank=-.019;
  }else if(t<6.639){
    const u=(t-4.91)/1.729;
    eye.set(-4.876-1.64*u,1.329+2.052*u,p.z+11.454+7.7*u*u);
    focus.set(.328,2.616-u*.176,p.z+3.526-4.81*u);
    lens=55.86-12.4*u;bank=.036-.057*u;
  }else if(t<8.603){
    // Fixed camera at the bow; pan through the aircraft's closest pass.
    const close=1-smooth(Math.abs(p.z+89.7)/47.3);
    eye.set(10.813,.925+.438*close,-89.7);
    focus.set(.55,p.y+.459,p.z-.594);
    lens=30.8+28.5*close;bank=.031*close;
  }else{
    const u=(t-8.603)/(duration-8.603);
    const pull=smooth((u-.56)/.44);
    eye.set(p.x+10.81-20.25*smooth(u),p.y+7.81-6.15*u-3.71*pull,p.z+19.97+6.68*u+14.42*pull);
    focus.set(p.x+1.26+3.72*smooth(u),p.y+1.1+1.59*pull,p.z-1.39);
    lens=40.27-4.357*u+1.722*Math.sin(Math.PI*u);bank=-.046+.116*smooth(u);
  }
  const shake=.003+.047*Math.exp(-Math.abs(t-launch)*3.98)+.034*Math.exp(-Math.abs(t-7.624)*5.7);
  eye.y+=shake*Math.sin(43*t);eye.x+=shake*Math.sin(31*t);
  camera.position.copy(eye);
  camera.lookAt(focus);camera.rotateZ(bank+.00156*Math.sin(1.46*t));
  camera.aspect=aspect;
  camera.fov=Math.min(93,2*Math.atan(Math.tan(lens*Math.PI/360)*Math.max(1,1.595/aspect))*180/Math.PI);
  camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
}

export function startWingIntro({renderer}){
  const kit=aircraftKit(),scene=new T.Scene(),camera=new T.PerspectiveCamera(48,16/9,.081,4290);
  scene.name='Pacific • catapult exercise';camera.name='deck camera';
  const ocean=buildOcean(kit,scene);
  const jet=buildJet(kit,{gear:true}),plane=jet.root,trail=vaporPair(kit,scene);
  const deck=buildCarrier(kit,scene,camera,plane);
  const escort=plane.clone(true);
  escort.name='28 • wingman';
  for(const part of escort.children)if(part.name==='carrier strut'||part.name==='tow link')part.visible=false;
  scene.add(plane,escort);
  const sound=flightSound(),wind=sound.bed('wind'),turbine=sound.turbine();
  const size=new T.Vector2();
  let time=0,paused=false,stopped=false;
  function audio(t,prior,power){
    const fade=smooth(t/.66)*smooth((duration-t)/.63);
    const pass=smooth((t-7.29)/.641);
    turbine?.set(camera,plane.position,(.32+power*.814)*fade,
      .64+.459*power+.236*Math.exp(-(((t-7.326)*2.93)**2))-.233*pass+.129*smooth(t-8.48),27);
    wind?.set((.229+.093*Math.sin(.85*t)+.167*pass)*fade,.86+.231*pass);
    const hit=(at,name,vol,rate,lp=15500)=>{
      if(prior<at&&t>=at)sound.cue(name,{vol,rate,lp,vary:.015});
    };
    hit(2.64,'clink',.137,.724);
    hit(3.876,'clang',.226,.794);
    hit(4.74,'rocket',.342,.666,8570);
    hit(5.081,'clang',.464,.563);
    hit(5.122,'rocket',.376,1.123);
    hit(5.692,'clack',.212,1.429);
    hit(6.973,'rocket',.367,.79);
    hit(7.616,'clack',.342,.49,1810);
    hit(7.765,'rocket',.471,.758,4240);
    hit(9.547,'clack',.115,.646);
  }
  function update(dt,render=true){
    if(stopped)return true;
    const prev=time;
    if(!paused&&Number.isFinite(dt)&&dt>0)time=Math.min(duration,time+dt);
    const t=time,flying=Math.max(0,t-lift);
    const travel=distance*clamp((t-launch)/run,0,1)**2+exitSpeed*flying+3.51*flying*flying;
    const pitch=.146*smooth((t-lift+.262)/.723)+.114*smooth((flying-1.25)/2.84);
    const power=.063+.93*smooth((t-3.044)/1.807)-.218*smooth((t-9.2)/2.24);
    const turn=Math.max(0,flying-1.739);
    plane.position.set(1.774*turn*turn,2.092+pitch*1.66+
      (10.265+1.46*flying)*flying*smooth(flying/.441),-travel);
    plane.rotation.set(pitch,-.047*turn,-.482*smooth((flying-1.8)/2.716),'YXZ');
    jet.animate(t,power,(t-8.247)/1.515);
    escort.visible=t>=8.603;
    if(escort.visible){
      const u=smooth((t-8.603)/3.866);
      escort.position.copy(plane.position).add(eye.set(28.41-10*u,3.89+1.05*u,-27.929+16*u));
      escort.rotation.copy(plane.rotation);escort.rotation.z+=.11*Math.sin(flying);
    }
    renderer.getSize(size);
    cinematography(t,plane,camera,Math.max(.32,size.x/Math.max(1,size.y)));
    trail(plane,t,.292*smooth((t-7.42)/1.18),26+.247*flying);
    deck(t,travel,power);ocean(t,camera);
    if(!paused)audio(t,prev,power);
    if(render){
      renderer.clear();renderer.render(scene,camera);
    }
    return t>=duration-1e-7;
  }
  function pause(on=true){if(!stopped){paused=!!on;sound.pause(paused);}}
  function stop(){
    if(stopped)return;
    stopped=true;sound.dispose();scene.clear();kit.dispose();
  }
  update(0,false);
  return {scene,camera,duration,get time(){return time;},update,pause,stop};
}
