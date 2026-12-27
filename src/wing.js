// Optional support for the radar exercise only. The caller retains all
// decisions about cooldowns, damage, friendly fire, score and progression.
import { THREE as T, clamp, yawOf, smooth } from './core.js';
import { gunshipOrbit } from './wing-patrol.js';
import { strikeMonitor } from './wing-feed.js';
import { aircraftKit } from './wing-kit.js';
import { buildJet,buildWingman } from './wing-aircraft.js';
import { strikeEffects, targetBeacon, vaporPair } from './wing-fx.js';
import { flightSound } from './wing-sound.js';

const valid=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&Number.isFinite(p.z);
const PASS=8.5,RELEASE=2.19;
const tmp=()=>new T.Vector3();

function strikePass(kit,world,parent,sound,camera,groundY,strike,effects,random){
  const scene=new T.Group();scene.name='strike flight';scene.visible=false;parent.add(scene);
  const plane=buildJet(kit),mark=targetBeacon(kit,scene),vapor=vaporPair(kit,scene,true);
  scene.add(plane.root);
  const loads=plane.stores.map((store,i)=>{
    const model=store.clone();
    model.name='released store';scene.add(model);
    const ember=kit.halo(model,[0,0,1.42],0xffb247,1.78);
    // The highlight reads against the snow as the package turns downward.
    ember.material.opacity=.8;
    return {store,model,from:tmp(),to:tmp(),release:RELEASE+i*.103,impact:3.53+i*.223};
  });
  const across=tmp(),along=tmp(),target=tmp(),velocity=tmp(),v=tmp();
  const monitor=strikeMonitor(world,plane.root,loads,target,along,across,effects);
  let elapsed=0,turbine=null,distance=0,standOff=0;
  function place(t){
    const y=t-3.561,turn=Math.max(t-4,0);
    plane.root.position.copy(target).addScaledVector(along,86*(t-3.923)).addScaledVector(across,standOff+turn*turn*3.91);
    plane.root.position.y+=29.31+1.23*y*y+2.59*turn*turn;
    velocity.copy(along).multiplyScalar(86).addScaledVector(across,7.82*turn);
    velocity.y=2.46*y+5.18*turn;
    plane.root.rotation.set(Math.atan2(velocity.y,Math.hypot(velocity.x,velocity.z)),
      yawOf(velocity),-.49*smooth(turn*.49)+.09*Math.sin(t*1.36),'YXZ');
    plane.animate(t,.48+.52*smooth((t-3.05)*1.26));
  }
  const escort=new T.Group();escort.name='Ridge / V formation';escort.visible=false;parent.add(escort);
  const flight=[{aircraft:plane,side:0,wake:vapor,dist:0}];
  for(const side of [-1,1]){
    const aircraft=buildWingman(kit,plane,side<0?28:29);
    escort.add(aircraft.root);
    flight.push({aircraft,side,wake:vaporPair(kit,escort,true),dist:0});
  }
  let tracked=null,salute=false;
  function call(pos,armor){
    if(scene.visible||!valid(pos))return false;
    target.copy(pos);
    tracked=armor?.active&&armor.kind==='btr'?armor:null;
    if(tracked?.curve&&tracked.state==='approach'){
      const arrival=loads[2].impact;
      tracked.curve.getPointAt(clamp((tracked.s+arrival*tracked.vmax)/tracked.L,0,1),target);
    }
    target.y=groundY(target.x,target.z);
    if(!Number.isFinite(target.y))return false;
    across.subVectors(target,camera.position);across.y=0;
    // Keep the pass visible above near marks. The stores still converge
    // on the caller's original line; only the aircraft track moves.
    standOff=clamp(47-across.length(),0,24);
    if(across.lengthSq()<.01)across.set(0,0,-1);
    across.normalize();
    along.set(-across.z,0,across.x).multiplyScalar(random()<.5?1:-1);
    for(const [i,b] of loads.entries()){
      b.model.visible=false;b.store.visible=true;
      b.to.copy(target).addScaledVector(along,(i-2)*6.2).addScaledVector(across,[1.6,-1.6,0,1.6,-1.6][i]);
      b.to.y=groundY(b.to.x,b.to.z)+.136;
      // Sample each hardpoint at its exact release time, independent of FPS.
      place(b.release);b.store.getWorldPosition(b.from);
    }
    elapsed=0;place(0);
    distance=plane.root.position.distanceTo(camera.position);
    mark.root.position.copy(target);mark.root.visible=true;
    scene.visible=true;turbine=sound.turbine();monitor.start();
    return true;
  }
  // The same aircraft and materials, unarmed. Stop a pass still in
  // progress so no delayed ordnance survives the end of the exercise.
  function saluteRun(){
    stop();
    salute=true;
    for(const b of loads)b.model.visible=b.store.visible=false;
    mark.root.visible=false;scene.visible=true;
    escort.visible=true;elapsed=0;
    for(const f of flight)f.engine=sound.turbine();
    flyHome(0);
  }
  function flyHome(dt){
    const prev=elapsed;
    elapsed+=dt;
    // Cross above the roof and climb toward the pass. Offset each wing
    // by more than a wingspan. All three follow the same curved centreline.
    const course=.177,dx=Math.sin(course),dz=-Math.cos(course);
    const envelope=smooth(elapsed*.64)*smooth((7.83-elapsed)*.64);
    for(const f of flight){
      const {aircraft,side}=f;
      const u=elapsed-2.58-(side?.357:0);
      const offset=side*(19.4+.59*smooth(u*.63));
      const d=u*54.2,lift=Math.max(0,u-.31);
      const altitude=26.7+.057*d+1.43*lift*lift+(side?-.92:1.8);
      const slope=.057+2.86*lift/54.2,roll=-.12*smooth(u*.47);
      const root=aircraft.root;
      root.position.set(-3.12+d*dx-offset*dz,altitude+side*.37*Math.sin(elapsed*1.8),-6.1+d*dz+offset*dx);
      root.rotation.set(Math.atan(slope),-course,roll+.034*side*Math.sin(u*2.13),'YXZ');
      aircraft.animate(elapsed+side*.283+.34,.79+.174*smooth(u+.18)+side*.018);
      f.wake(root,elapsed+side*.38,.43*envelope,45+Math.max(0,u)*5.41);
      const dist=root.position.distanceTo(camera.position);
      const shift=dt?clamp((f.dist-dist)/(dt*343),-.27,.27):0;
      f.engine?.set(camera,root.position,(side?.63:.81)*envelope,.993+shift+.035*side,41);
      f.dist=dist;
    }
    if(prev<2.49&&elapsed>=2.49)sound.cue('flypast',{pos:plane.root.position,vol:.44,rate:.88,ref:26});
    if(elapsed>=7.85)stop();
  }
  function update(dt){
    if(!scene.visible)return;
    if(salute)return flyHome(dt);
    const prev=elapsed;
    elapsed+=dt;
    place(elapsed);
    const dist=camera.position.distanceTo(plane.root.position);
    const doppler=clamp((distance-dist)/(dt*333),-.325,.325);distance=dist;
    turbine?.set(camera,plane.root.position,1.44*smooth(elapsed)*smooth((PASS-elapsed)*.85),1.06+doppler,47);
    // The middle store is guided. Keep the four flanking releases on
    // their original line, and stop tracking a destroyed or retired target.
    if(tracked){
      if(!tracked.active||prev>=loads[2].impact)tracked=null;
      else{
        const point=loads[2].to;
        point.copy(tracked.pos);
        point.y=groundY(point.x,point.z)+.136;
        mark.root.position.copy(point);
      }
    }
    mark.root.visible=elapsed<3.53;mark.update(elapsed);
    vapor(plane.root,elapsed,.24*smooth(elapsed-.3)*smooth(PASS-elapsed),37);
    if(prev<3.38&&elapsed>=3.38)sound.cue('rocket',{pos:target,vol:.41,rate:.63,ref:36});
    for(const b of loads){
      if(elapsed<b.release||prev>=b.impact)continue;
      b.store.visible=false;
      if(elapsed>=b.impact){
        b.model.visible=false;
        const pos=b.to.clone();
        effects.burst(pos,true);
        sound.cue('explosion',{pos,vol:1.28,ref:29,rate:.91,vary:.12,
          delay:Math.min(.3,pos.distanceTo(camera.position)/343)});
        strike(pos,7.5,500,'bomb');
        continue;
      }
      const u=(elapsed-b.release)/(b.impact-b.release);
      b.model.visible=true;
      b.model.position.lerpVectors(b.from,b.to,u);
      b.model.position.y+=(b.from.y-b.to.y)*u*(1-u)*.91;
      v.subVectors(b.to,b.from);v.y*=.09+1.82*u;
      b.model.rotation.set(Math.atan2(v.y,Math.hypot(v.x,v.z)),yawOf(v),u*1.39,'YXZ');
    }
    if(elapsed>=PASS-1e-7)stop();
  }
  function stop(){
    tracked=null;escort.visible=scene.visible=salute=false;turbine?.stop();turbine=null;
    for(const f of flight){f.engine?.stop();f.engine=null;}
  }
  function render(renderer,escort){
    if(salute)return;
    if(scene.visible)monitor.render(renderer,elapsed);
    else if(escort)monitor.render(renderer,escort.entry,escort.group);
  }
  function warm(renderer){monitor.warm(renderer,parent);}
  function dispose(){stop();monitor.dispose();}
  return {stop,saluteRun,call,update,dispose,render,warm,get active(){return scene.visible;},get formation(){return salute?flight:null;}};
}

export function createAirWing({scene,camera,getTargets=()=>[],strike,groundY=()=>0,center=new T.Vector3(0,0,-20),random=Math.random,radio}){
  const kit=aircraftKit(),sound=flightSound(),group=new T.Group();
  group.name='radar • air support';
  const effects=strikeEffects(kit,group,camera,random);
  const jet=strikePass(kit,scene,group,sound,camera,groundY,strike,effects,random);
  const helo=gunshipOrbit(kit,group,sound,camera,groundY,center.clone(),getTargets,strike,effects,random,radio,()=>!disposed&&!paused);
  scene.add(group);
  let paused=false,disposed=false;
  return {
    standDown(){if(!disposed)jet.stop();},
    flyover(){if(!disposed&&!paused)jet.saluteRun();},
    get jetActive(){return jet.active;},
    get formation(){return jet.formation;},
    get heloActive(){return helo.active;},
    get helo(){return helo.unit;},
    // Include hidden aircraft in the station's parallel shader compilation.
    traverse(visit){if(!disposed)group.traverse(visit);},
    warm(renderer){if(!disposed&&!jet.active&&!helo.active){sound.prepare();jet.warm(renderer);}},
    callStrike(pos,armor){return !disposed&&!paused&&jet.call(pos,armor);},
    renderPass(renderer){if(!disposed&&!paused)jet.render(renderer,helo.unit);},
    callHelo(seconds){return !disposed&&!paused&&helo.call(seconds);},
    update(dt){
      if(paused||disposed||!Number.isFinite(dt)||dt<=0)return;
      // Split long steps so no store, burst or arrival can be skipped.
      while(dt>1e-9&&!disposed){
        const step=Math.min(dt,.05);dt-=step;
        jet.update(step);helo.update(step);effects.update(step);
      }
    },
    pause(on=true){paused=!!on;sound.pause(paused);},
    dispose(){
      if(disposed)return;
      disposed=true;jet.dispose();helo.stop();sound.dispose();
      group.removeFromParent();group.clear();kit.dispose();
    }
  };
}
