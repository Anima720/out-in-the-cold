// Independent North Pacific exercise. All cuts and effects are evaluated
// against the same playhead, including when resuming or skipping frames.
import { THREE as T, clamp, smooth } from './core.js';
import { prefs, shockScale } from './preferences.js';
import { aircraftKit } from './wing-kit.js';
import { buildJet } from './wing-aircraft.js';
import { vaporPair } from './wing-fx.js';
import { flightSound } from './wing-sound.js';
import { buildCarrier } from './wing-deck.js';
import { buildOcean } from './wing-ocean.js';
import { duration, launch, run, distance, lift, exitSpeed } from './wing-timing.js';

const eye=new T.Vector3(),focus=new T.Vector3();

function cinematography(t,plane,camera,aspect){
  const p=plane.position;
  let lens,bank=0;
  if(t<3.8){
    // Tracking the bow from the port quarter. Let the bridge break the horizon.
    const u=t/3.8;
    eye.set(-198+83*u,9.2+21*u,-181+49*u);
    focus.set(0,2.43,-4-18*u);
    lens=31.8+5.9*u;bank=.031-.043*u;
  }else if(t<6.9){
    const u=(t-3.8)/3.1;
    eye.set(-22.32+8.55*u,11.263-7.23*u,19.7-29.6*u);
    focus.set(19.02-11.56*u,11.34-8.72*u,31.2-17*u);
    lens=43.6+3.7*u;bank=-.042+.044*u;
  }else if(t<8.4){
    const u=(t-6.9)/1.5;
    eye.set(3.28-.253*u,3.617-.374*u,-7.12+1.704*u);
    focus.set(.051,3.09+.061*u,-5.131+.197*u);
    lens=24.7-1.2*u;bank=-.033;
  }else if(t<9.7){
    const u=(t-8.4)/1.3;
    eye.set(8.145-.719*u,1.491-.24*u,-13.571+.641*u);
    focus.set(2.419+.298*u,1.788-.189*u,-7.697-.357*u);
    lens=34.7;bank=-.019;
  }else if(t<11.75){
    // Nose launch bar and the tensioned catapult shoe.
    const u=(t-9.7)/2.05;
    eye.set(2.215-4.165*u,.621-.266*u,-6.607-.846*Math.sin(Math.PI*u));
    focus.set(.015,.489-.075*u,-5.047-.172*u);
    lens=36.3+.24*u;bank=.038-.072*u;
  }else if(t<15.5){
    const u=(t-11.75)/(launch-11.75),push=Math.max(0,t-launch);
    eye.set(-3.351-3.99*u,1.123+.593*u+1.82*push,10.827+.317*u+p.z*.767);
    focus.set(.17,p.y+.32,p.z+3.72-3.33*push);
    lens=50.48+6.7*u-14*push;bank=.041-.054*u;
  }else if(t<17.38){
    const close=1-smooth(Math.abs(p.z+89.7)/47.3);
    eye.set(10.83,1.15+.314*close,-89.7);
    focus.set(.56,p.y+.46,p.z-.594);
    lens=28.4+29.5*close;bank=.043*close;
  }else if(t<19.45){
    const u=(t-17.38)/2.07;
    eye.set(p.x+13.39+4.78*u,p.y-4.36+11.41*u,p.z-23.7+12.48*u);
    focus.set(p.x-1.166,p.y+.531,p.z+.927);
    lens=34.22+4.3*u;bank=.064-.09*u;
  }else{
    const u=(t-19.45)/(duration-19.45),pull=smooth((u-.49)/.51);
    eye.set(p.x+8.28-18.433*smooth(u),p.y+8.52-7.149*u-5.169*pull,p.z+22.621+7.16*u+18.58*pull);
    focus.set(p.x+5.74+1.43*smooth(u),p.y+1.591+1.46*pull,p.z-1.39);
    lens=39.81-3.96*u+1.17*Math.sin(Math.PI*u);bank=-.053+.127*smooth(u);
  }
  const shake=shockScale()*(.0021+.047*Math.exp(-Math.abs(t-launch)*3.98)+.034*Math.exp(-Math.abs(t-16.788)*5.7));
  eye.y+=shake*Math.sin(43*t);eye.x+=shake*Math.sin(31*t);
  camera.position.copy(eye);
  camera.lookAt(focus);if(!prefs.steady)camera.rotateZ(bank+.00156*Math.sin(1.46*t));
  camera.aspect=aspect;
  camera.fov=Math.min(93,2*Math.atan(Math.tan(lens*Math.PI/360)*Math.max(1,1.595/aspect))*180/Math.PI);
  camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
}

function carrierSound(){
  const sound=flightSound(),wind=sound.bed('wind'),turbine=sound.turbine(),sea=sound.sea();
  const cues=[
    [3.91,'clink',.117,.669,3100],[5.26,'clang',.138,.657,3800],
    [8.519,'clink',.137,.751],[9.82,'clack',.155,.73],[10.06,'clang',.284,.849],
    [10.67,'clink',.133,.84],[11.37,'clack',.23,.591],
    [11.907,'rocket',.193,.566,4920],[12.558,'rocket',.272,.743,6570],
    [launch-.015,'clang',.464,.563],[launch+.024,'rocket',.395,1.123],
    [launch+.58,'clack',.212,1.429],[16.427,'rocket',.327,.81],
    [16.796,'clack',.324,.481,1810],[lift,'rocket',.416,.756,4240],
    [18.129,'clack',.11,.646],[19.139,'clink',.12,.737,2600]
  ];
  function update(t,prior,power,camera,plane){
    const fade=smooth(t/.66)*smooth((duration-t)/.63);
    const pass=smooth((t-16.521)/.54);
    const deck=smooth((t-3.45)/1.03),air=smooth((t-17.2)/1.83);
    turbine?.set(camera,plane.position,(.291+power*.779)*fade,
      .61+.52*power+.219*Math.exp(-(((t-16.574)*2.75)**2))-.246*pass+.156*air,31);
    wind?.set((.202+.067*Math.sin(.85*t)+.163*pass)*fade,.856+.243*pass);
    sea?.set((.774-.412*deck)*(1-air)*fade,1+.09*power);
    // A diagnostic seek or a recovered tab should not stack missed cues.
    for(const [at,name,vol,rate,lp=15500] of cues){
      if(prior<at&&t>=at&&t-at<.35)sound.cue(name,{vol,rate,lp,vary:.012});
    }
  }
  return {update,pause:sound.pause,dispose:sound.dispose};
}

export function startWingIntro({renderer,defer=false}){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(48,16/9,.049,4290);
  scene.name='Pacific • catapult exercise';camera.name='deck camera';
  const size=new T.Vector2();
  let kit,ocean,jet,plane,trail,deck,escort,secondTrail,sound;
  let time=0,paused=false,stopped=false;
  // Only build after the staging card can paint. Each step owns what it
  // creates, so skipping even partway through allocation is safe.
  function prepare(){
    if(stopped||sound)return '';
    if(!kit){
      kit=aircraftKit();ocean=buildOcean(kit,scene);
      return '装配舰载机';
    }
    if(!jet){
      jet=buildJet(kit,{gear:true});plane=jet.root;trail=vaporPair(kit,scene,true);
      return '铺设飞行甲板';
    }
    if(!deck){
      deck=buildCarrier(kit,scene,camera,plane);
      return '编组护航机';
    }
    escort=plane.clone(true);secondTrail=vaporPair(kit,scene,true);
    escort.name='28 • wingman';
    for(const part of escort.children)if(part.name==='carrier strut'||part.name==='tow link')part.visible=false;
    scene.add(plane,escort);
    sound=carrierSound();
    if(paused)sound.pause(true);
    update(0,false);
    return '';
  }
  function update(dt,render=true){
    if(stopped)return true;
    if(!sound)while(prepare()){}
    const prev=time;
    if(!paused&&Number.isFinite(dt)&&dt>0)time=Math.min(duration,time+dt);
    const t=time,flying=Math.max(0,t-lift);
    const travel=distance*clamp((t-launch)/run,0,1)**2+exitSpeed*flying+3.51*flying*flying;
    const pitch=.146*smooth((t-lift+.262)/.723)+.114*smooth((flying-1.25)/2.84);
    const power=.059+.212*smooth((t-8.43)/2.7)+.722*smooth((t-11.639)/1.777)-.238*smooth((t-18.7)/2.24);
    const turn=Math.max(0,flying-1.739);
    plane.position.set(1.774*turn*turn,2.092+pitch*1.66+
      (10.265+1.46*flying)*flying*smooth(flying/.441),-travel);
    plane.rotation.set(pitch,-.047*turn,-.482*smooth((flying-1.8)/2.716),'YXZ');
    const rolling=Math.min(travel,distance)+exitSpeed*.43*(1-Math.exp(-flying/.43));
    jet.animate(t,power,(t-lift-.467)/1.515,rolling);
    escort.visible=t>=19.45;
    if(escort.visible){
      const u=smooth((t-19.45)/3.866);
      escort.position.copy(plane.position).add(eye.set(20.69-3.68*u,3.89+2.05*u,-21.86+10.73*u));
      escort.rotation.copy(plane.rotation);escort.rotation.z+=.11*Math.sin(flying);
      for(let i=0;i<escort.children.length;i++){
        const part=escort.children[i];
        if(part.name==='afterburner')part.scale.copy(plane.children[i].scale);
      }
    }
    renderer.getSize(size);
    cinematography(t,plane,camera,Math.max(.32,size.x/Math.max(1,size.y)));
    trail(plane,t,.324*smooth((t-lift+.36)/1.18),28+2.16*flying);
    secondTrail(escort,t,escort.visible ? .231 : 0,34);
    deck(t,travel,power);ocean(t,camera,plane,power);
    if(!paused)sound.update(t,prev,power,camera,plane);
    if(render){renderer.clear();renderer.render(scene,camera);}
    return t>=duration-1e-7;
  }
  function pause(on=true){if(!stopped){paused=!!on;sound?.pause(paused);}}
  function stop(){
    if(stopped)return;
    stopped=true;sound?.dispose();scene.clear();kit?.dispose();
  }
  if(!defer)while(prepare()){}
  return {scene,camera,duration,get time(){return time;},prepare,update,pause,stop};
}
