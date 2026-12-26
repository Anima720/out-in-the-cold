// Assisted flight in a bounded exercise area. Units are metres and seconds.
// Heading grows clockwise from north (-Z); positive bank is right wing down.
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const rad=Math.PI/180;
const damp=(x,t,w,dt)=>t+(x-t)*Math.exp(-w*dt);
const turn=(a,b)=>Math.atan2(Math.sin(b-a), Math.cos(b-a));
export const CENTRE_Z=-17;
export function readyFlight(){
  return {
    x:-26,z:614,alt:152,speed:76,throttle:.34,heading:2.35,pitch:-.231,bank:0,
    stickX:0,stickY:0,yawRate:0,pitchRate:0,g:1,vx:0,vy:0,vz:-76,
    trimX:0,trimY:0,rollCommand:0,guard:false,extend:false,setting:false,pull:false,warning:'',range:631,
  };
}
export function fly(f,incoming,dt){
  if(!(dt>0))return;
  const steps=Math.ceil(dt*75);
  f.trimX=clamp(f.trimX+incoming.mouseX*1.49,-.43,.43);
  f.trimY=clamp(f.trimY-incoming.mouseY*1.34,-.33,.33);
  for(let step=0;step<steps;step++)integrate(f,incoming,dt/steps);
}
function integrate(f,i,dt){
  let yaw=f.heading*rad;
  const home=Math.atan2(-f.x,f.z-CENTRE_Z);
  const radial=Math.hypot(f.x,f.z-CENTRE_Z);
  f.throttle=clamp(f.throttle+i.thrust*dt*.62,0,1);
  const fast=f.throttle*86+48;
  f.speed=damp(f.speed,clamp(fast-Math.sin(f.pitch)*19-Math.abs(f.bank)*5.2,48,134),.88,dt);
  const outward=Math.abs(turn(yaw,home))>Math.PI*.47;
  // Initiate a bank early enough to leave room for the radius at full power.
  if(radial>982&&outward)f.guard=true;
  if(f.guard&&Math.abs(turn(yaw,home))<.11)f.guard=false;
  const align=i.rejoin||f.guard;
  const target=align&&!f.guard&&i.track?i.track:null;
  const az=target?Math.atan2(target.x-f.x,f.z-target.z):home;
  const length=target?Math.hypot(target.x-f.x,target.z-f.z):radial;
  // A close pass needs space for another run. Keep the current heading through
  // the merge, then climb and bank back. Releasing R immediately hands back
  // pitch and bank. The boundary guard always takes priority.
  const error=turn(yaw,az);
  const recovery=49+Math.max(0,-f.vy)*.72;
  if(f.alt<recovery)f.pull=true;
  if(f.alt>recovery+10)f.pull=false;
  if(!i.rejoin||f.guard)f.extend=f.setting=false;
  else {
    if(length<110||radial<112||(radial<300&&outward)||
       (f.pull&&length<380&&Math.abs(error)<.39))f.extend=true;
    if(f.extend&&radial>414)f.extend=false;
    if(f.extend||Math.abs(error)>.79)f.setting=true;
    if(!f.extend&&Math.abs(error)<.38)f.setting=false;
  }
  const gain=clamp(90/f.speed,.86,1.19);
  const yawDemand=align?(f.extend?0:clamp(error*2.55,-.74,.74)):
    clamp(f.trimX*8.5+i.right*.599+i.rudder*.214,-.682,.682)*gain;
  const guide=clamp(yawDemand/.57,-1,1);
  const up=clamp(f.trimY*6+i.up,-1,1);
  const climb=f.guard||f.setting;
  const targetPitch=climb?clamp((164-f.alt)/192,-.22,.34):
    Math.atan2((target?.y??1)+.64-f.alt,length);
  let pitchRate=align?clamp((targetPitch-f.pitch)*2.65,-.6,.69):up*.715;
  // Pull-up assistance preserves the gun run as long as there is room to recover.
  const lower=f.pull, upper=f.alt>354;
  if(lower)pitchRate=Math.max(pitchRate,clamp((recovery+6-f.alt)*.038-f.pitch*1.65,0,.96));
  if(upper)pitchRate=Math.min(pitchRate,-clamp((f.alt-354)*.025+f.pitch,0,.71));
  f.warning=f.guard?'空域边界　·　正在返航':upper?'高度上限':
    f.extend?'拉起脱离　·　保持 R 回攻':f.setting?'转弯切入　·　保持 R 回攻':
    lower?'低空　·　自动拉起':i.rejoin?'辅助瞄准　·　自行开火':'';
  f.stickX=damp(f.stickX,guide,10,dt);f.stickY=damp(f.stickY,pitchRate/.85,10,dt);
  f.trimX*=Math.exp(-11.6*dt);f.trimY*=Math.exp(-11.5*dt);
  // Roll and pitch have different inertia. A small rudder input can correct
  // the sight without putting the jet through a full bank.
  f.bank=damp(f.bank,guide*1.089,3.87,dt);
  f.yawRate=damp(f.yawRate,yawDemand,align?5.7:9.7,dt);
  f.pitchRate=damp(f.pitchRate,pitchRate,lower?11.7:8.2,dt);
  f.pitch=clamp(f.pitch+f.pitchRate*dt,-1.11,.93);
  yaw+=f.yawRate*dt;
  f.heading=((yaw/rad)%360+360)%360;
  const forward=f.speed*Math.cos(f.pitch);
  f.g=damp(f.g,clamp(Math.hypot(.96+f.speed*f.pitchRate/10,forward*f.yawRate/10),.22,8.55),6.5,dt);
  f.vx=Math.sin(yaw)*forward;f.vy=Math.sin(f.pitch)*f.speed;f.vz=-Math.cos(yaw)*forward;
  f.x+=f.vx*dt;f.z+=f.vz*dt;
  f.alt=clamp(f.alt+f.vy*dt,45,390);
  f.range=Math.hypot(f.x,f.z-CENTRE_Z);
}
export function bombFlight(f,y=0){
  const drop=f.alt-y;
  // Released bombs keep the forward velocity of the aircraft.
  const v=f.vy-6;
  const t=(v+Math.sqrt(Math.max(0,v*v+19.62*drop)))/9.81;
  return {x:f.x+f.vx*t,y,z:f.z+f.vz*t,seconds:t};
}
export function relative(f,x,z,scale=1450){
  const a=f.heading*rad,c=Math.cos(a),s=Math.sin(a);
  const east=x-f.x,north=f.z-z;
  return {x:(east*c-north*s)/scale,y:(east*s+north*c)/scale};
}
