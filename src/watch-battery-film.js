// Two live cameras in separate parts of the same theatre. The station keeps
// running behind this viewport. Only the small caption lives in the DOM.
import { G, THREE as T, V3, smooth, mulberry32 } from './core.js';
import { key, input } from './input.js';
import { aircraftKit } from './wing-kit.js';
import { buildOcean } from './wing-ocean.js';
import { plumeMap } from './plume.js';
import { billboards } from './wing-fx.js';
import { howitzers } from './watch-howitzers.js';
import { BatteryView,keyLight } from './battery-optics.js';
import { navalFinish } from './naval-finish.js';
import { battleship } from './watch-battleship.js';

const {sin,cos,exp,max,sqrt}=Math;
function offshore(kit,scene,camera){
  const pressure=Array.from({length:3},()=>new T.Vector4(0,0,0,-1));
  const sea=buildOcean(kit,scene,true,pressure),rig=battleship(kit,scene),ship=rig.root;
  const aim=V3();
  function pose(t){
    const shock=[.95,1.27,1.59].reduce((j,k)=>max(j,t<k?0:exp(-10*(t-k))),0);
    ship.position.y=-16+.22*sin(.95*t);
    ship.rotation.z=.008*cos(t*.81);
    ship.rotation.x=.0021*sin(t*1.33);
    const p=camera.position;
    if(t<.78){
      const u=t/.78;
      p.set(217-13*u,28-5*u,-147+10*u);
      aim.set(0,0,-22);
      camera.fov=32.8;
    }else if(t<2.08){
      const u=(t-.78)/1.3;
      p.set(23+8*u,2.7+3*u,-113+11*u);
      aim.set(10,.23,-62);
      camera.fov=45.3+2*u;
    }else{
      const u=t-2.08;
      p.set(118+24*u,4.8+5*u,33+19*u);
      aim.set(0,-1,-20);
      camera.fov=37+3*u;
    }
    p.y+=.34*shock*sin(86*t);
    camera.lookAt(aim);camera.rotateZ(shock*.012*cos(94*t));
    camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
    sea(t+23,camera,ship,0);
    ship.updateMatrixWorld(true);
    return rig.pose(t);
  }
  return {pose,pressure,reflect:navalFinish(kit,scene,ship),dispose:rig.dispose};
}

// Lock the cloud origin at ignition. Later recoil and roll move the gun
// underneath it. Gas initially follows the bore, then curls up and downwind.
function discharge(kit,scene,camera,rig,spec,gas){
  const naval=spec.pattern.length===3,k=naval?3.82:1;
  const fire=billboards(kit,scene,camera,128,true);
  // The common plume packs two independent noise fields into R/G.
  // Use only its shaded blue and opacity channels as billboard colour.
  const atlas=plumeMap(),{width,height,data}=atlas.image;
  const mono=data.slice();
  for(let j=0;j<mono.length;j+=4)mono[j]=mono[j+1]=mono[j+2];
  const ash=kit.own(new T.DataTexture(mono,width,height));
  ash.generateMipmaps=true;ash.minFilter=T.LinearMipmapLinearFilter;
  ash.magFilter=T.LinearFilter;ash.needsUpdate=true;
  const flame=billboards({...kit,glow:ash},scene,camera,72,true);
  const haze=billboards({...kit,mist:ash},scene,camera,288);
  const lamp=new T.PointLight(0xff9947,0,k*15,1.8);
  scene.add(lamp);
  const rnd=mulberry32(28831),temp=V3(),shade=new T.Color();
  const velocity=V3(),right=V3(),up=V3(),shock=new T.Vector4();
  const rounds=Array.from({length:spec.pattern.length},(_,i)=>{
    const at=spec.fire+i*spec.interval;
    const {pos,dir}=rig.pose(at)[i%3];
    const smoke=Array.from({length:23},()=>({
      a:rnd()*6.283,b:rnd(),s:.65+rnd(),v:.6+rnd()*.64,spin:rnd()*5
    }));
    return {at,pos:pos.clone(),dir:dir.clone(),smoke,id:i%3};
  });
  function pose(t){
    const barrels=rig.pose(t);lamp.intensity=0;
    right.setFromMatrixColumn(camera.matrixWorld,0);
    up.setFromMatrixColumn(camera.matrixWorld,1);
    shock.set(0,0,0,0);
    gas.begin();fire.begin();flame.begin();haze.begin();
    for(const {pos,dir,at,smoke,id} of rounds){
      const age=t-at;
      if(naval)rig.pressure[id].set(pos.x,pos.y,pos.z,age);
      if(age<0||age>2.16)continue;
      const kick=exp(-12*age),travel=k*(.32+2.52*(1-exp(-5.3*age)));
      temp.copy(pos).addScaledVector(dir,travel);
      if(age<.37){
        lamp.position.copy(temp);lamp.intensity=kick*(naval?5900:225);
        fire.add(temp,k*9.7,kick*.97,0xff6a12);
        fire.add(temp,k*2.34,kick*2.8,0xffd372);
        fire.add(temp,k*.41,kick*.86,0xffb546,0,11);
        // A hot throat adheres to the retreating barrel until pressure
        // drops. Irregular, cooler lobes roll out of its turbulent edges.
        const tip=k*(.26+1.68*smooth(age/.116));
        const neck=barrels[id].pos;
        for(let j=0;j<6;j++){
          const f=j*.178;
          temp.lerpVectors(neck,pos,f).addScaledVector(dir,f*tip);
          fire.add(temp,k*(.61+.57*f),kick*3.55,0xffdf92);
        }
        for(let j=0;j<15;j++){
          const {s,a,b}=smoke[j],r=b*tip*.57;
          temp.copy(pos).addScaledVector(dir,tip*s);
          temp.x-=dir.z*cos(a)*r;temp.z+=dir.x*cos(a)*r;temp.y+=sin(a)*r;
          flame.add(temp,s*k*(.6+age*2.2),kick*(.78+s),j%3===0?0xff3906:0xff771c,a-age*4);
        }
        if(!naval){
          // Lateral vents on the brake split the flame into two short,
          // opposing cones. They emerge behind the moving muzzle face.
          const span=.13+1.91*smooth(age/.164);
          for(const s of [-1,1])for(let j=0;j<8;j++){
            const f=j/8,r=smoke[j+(s>0?9:0)];
            temp.copy(neck).addScaledVector(dir,-.24+f*.36);
            temp.z+=s*span*f;temp.y+=(r.b-.48)*span*f*.55;
            flame.add(temp,(.17+.79*f)*r.s,kick*1.43,j%2?0xffac4c:0xff601c,r.spin);
          }
        }
        // A continuous luminous streak, projected onto the camera plane.
        // A shot along the optical axis contracts to a hot dot.
        velocity.copy(dir).multiplyScalar(k*176);
        const sx=velocity.dot(right),sy=velocity.dot(up);
        const long=Math.hypot(sx,sy);
        temp.copy(pos).addScaledVector(velocity,age);
        fire.add(temp,k*.246,2.61,0xfff8c9);
        temp.addScaledVector(velocity,-Math.min(age*.5,.0027));
        fire.add(temp,k*.242,1.87,0xffdf88,Math.atan2(sy,sx),1+long*.041/k);
        temp.copy(pos).addScaledVector(dir,.63*k);
        const d=-temp.applyMatrix4(camera.matrixWorldInverse).z;
        if(d>.24){
          temp.applyMatrix4(camera.projectionMatrix);
          shock.set(temp.x*.5+.5,temp.y*.5+.5,k*camera.projectionMatrix.elements[5]/(2*d),age);
        }
      }
      const puff=sqrt(age),spread=travel*.2+puff*k;
      const opacity=smooth(age/.093)*smooth((2.16-age)/1.52);
      temp.copy(pos).addScaledVector(dir,travel);
      const curl=k*(.137+1.435*(1-exp(-age*5.1))+1.16*puff);
      gas.add(temp.x+k*.64*age,temp.y+k*age*1.48,temp.z+1.42*age,
        curl,age*1.41,1.32*exp(-age*7.92),.784*smooth(age/.042)*smooth((2.16-age)/1.43),id*.391+at);
      for(const {a,b,s,v,spin} of smoke){
        const r=spread*b*1.52;
        temp.copy(pos).addScaledVector(dir,travel*v);
        temp.x+=k*.64*age-dir.z*cos(a)*r;temp.y+=k*age*1.48+sin(a)*r;
        temp.z+=dir.x*cos(a)*r+age*1.42;
        shade.setRGB(.155+b*.18+kick,.167+b*.19+kick*.42,.18+b*.21);
        haze.add(temp,(.34+puff*2.8)*s*k,opacity*.52,shade,spin+age*(s-1));
      }
      if(!naval&&age<1.5){
        for(let j=0;j<14;j++){
          const f=j%7/7,r=smoke[j];
          temp.copy(pos).addScaledVector(dir,.19+age*.31+f*.68);
          temp.z+=(j<7?-1:1)*(.282+f*(.52+2.78*smooth(age/.42)));
          temp.y+=age*.79+(r.b-.45)*.76;
          temp.x+=age*.78;
          shade.setRGB(.234+kick*1.52,.259+kick*.49,.282);
          haze.add(temp,(.352+puff*1.34)*r.s,opacity*.43,shade,r.spin+age*.631);
        }
      }
      // Blast pressure scours the snow, or strikes the water under the muzzle.
      const base=naval?-15.78:.12;
      for(let j=0;j<14;j++){
        const a=j*6.283/14,r=(1-exp(-3.2*age))*k*4.8;
        temp.set(pos.x+cos(a)*r,base+k*age*.39,pos.z+sin(a)*r);
        if(!naval||temp.x>17)haze.add(temp,k*(.42+puff*1.7),opacity*.38,0xcce4f2,0,1.78);
      }
    }
    gas.illuminate(lamp);
    fire.end();flame.end();haze.end();
    return {barrels,shock,flash:Math.min(1,lamp.intensity/(naval?1950:69))};
  }
  return pose;
}

export function batteryFilm(kind,spec,shared){
  if(!G.hud?.root||!G.renderer?.render)return null;
  const naval=kind==='naval',kit=aircraftKit();
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(40,16/9,.11,4500);
  scene.environment=G.scene.environment;
  scene.environmentIntensity=.44;
  const rig=naval?offshore(kit,scene,camera):howitzers(kit,scene,camera);
  const view=shared.view??=new BatteryView(G.renderer);
  const pose=discharge(kit,scene,camera,rig,spec,view.gas);
  const keySun=keyLight(scene,kit,naval);
  keySun.reflect=rig.reflect;
  const label=document.createElement('div');
  label.className='battery-film';label.dataset.kind=kind;
  label.innerHTML='<b>'+(naval?'北海舰队　/　战列舰 27':'雪线阵地　/　野战炮连')+'</b><span>按住 Z 放大</span>';
  let captured=-1;
  function prime(r){
    const target=r.getRenderTarget(),clear=r.autoClear;
    const q=G.renderQuality||G.quality;
    captured=-1;
    try{
      view.setQuality(q);
      keySun.setup(q,r);
      const t=spec.fire+.09;
      const frame=pose(t);
      r.setRenderTarget(view.target);
      r.compile(scene,camera);
      view.capture(r,scene,camera,keySun,t,frame);
      view.prime(r);
    }finally{r.setRenderTarget(target);r.autoClear=clear;}
  }
  function hide(){label.remove();}
  function start(){captured=-1;label.hidden=true;G.hud.root.append(label);}
  function render(r,t){
    const hide=G.paused||G.state!=='play'||input.rmb||input.waiting||G.survival?.building;
    label.hidden=!!hide;
    if(hide)return;
    label.classList.toggle('wide',key('KeyZ'));
    const rect=label.getBoundingClientRect();
    if(!rect.width)return;
    if(!view.target)prime(r);
    const previous=r.getRenderTarget(),clear=r.autoClear;
    try{
      r.autoClear=false;
      if(t-captured>=view.period){
        view.capture(r,scene,camera,keySun,t,pose(t));
        r.setRenderTarget(previous);captured=t;
      }
      view.blit(r,rect);
    }finally{
      if(r.getRenderTarget()!==previous)r.setRenderTarget(previous);
      r.autoClear=clear;
    }
  }
  function dispose(){label.remove();rig.dispose?.();kit.dispose();}
  return {start,render,hide,prime,dispose};
}
