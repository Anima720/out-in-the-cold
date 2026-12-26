// Instruments are projectable surfaces in the cockpit. The combiner is
// collimated on the same optical axis and vertical field as the chase camera.
import { THREE as T, clamp } from './core.js';
import { Skin, TAU } from './airframe-kit.js';

const mint='#89ffb4',bright='#dbffcb',cream='#fff1c7',cyan='#6ce6ea',warning='#ffb64d';
const ink='#051c20',dim='#4a9e89',red='#ff7465';
const axisX=384,axisY=337,HUD_W=768,HUD_H=512,opticalDepth=.707;
const scale=HUD_W/.804;
const rad=Math.PI/180;
const two=n=>String(Math.round(n)).padStart(2,'0');
const compass=n=>String((Math.round(n)%360+360)%360).padStart(3,'0');

function text(c,s,x,y,size,col=bright,align='center',weight=600){
  c.fillStyle=col;c.font=weight+' '+size+'px Consolas, "Lucida Console", monospace';
  c.textAlign=align;c.textBaseline='middle';c.fillText(s,x,y);
}
function path(c,color,width,...points){
  c.beginPath();c.moveTo(points[0],points[1]);
  for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
  c.strokeStyle=color;c.lineWidth=width;c.stroke();
}
function fill(c,color,x,y,w,h){
  c.fillStyle=color;c.fillRect(x,y,w,h);
}
function rect(c,color,width,x,y,w,h){
  c.strokeStyle=color;c.lineWidth=width;c.strokeRect(x,y,w,h);
}
function arc(c,x,y,r,color,width=1,a=0,z=TAU){
  c.beginPath();c.arc(x,y,r,a,z);c.lineWidth=width;c.strokeStyle=color;c.stroke();
}

function compassTape(c,heading){
  const y=67,delta=8.9;
  c.save();c.beginPath();c.rect(140,12,488,113);c.clip();
  for(let n=Math.floor(heading/5)*5-30;n<=heading+30;n+=5){
    const x=axisX+(n-heading)*delta;
    path(c,mint,n%10?1.35:2,x,y,x,y+(n%10?8:14));
    if(!(n%10)&&Math.abs(x-axisX)>33&&Math.abs(x-axisX)<225)text(c,compass(n),x,y+30,18);
  }
  const x=axisX;
  fill(c,'rgba(3,28,22,.58)',x-34,y-36,68,34);
  rect(c,mint,2,x-34,y-36,68,34);
  text(c,compass(heading),x,y-18,26);
  path(c,mint,2,x-8,y+2,x,y+14,x+8,y+2);
  c.restore();
}

function flightTape(c,value,left){
  const x=left?119:HUD_W-119,s=left?1:-1,step=left?5:10;
  c.save();c.translate(x,axisY);
  for(let i=Math.floor(value/step)-5;i<Math.floor(value/step)+6;i++){
    const y=(value/step-i)*25;
    if(i<0||Math.abs(y)<19||Math.abs(y)>116)continue;
    const main=i%2===0;
    path(c,mint,main?2:1.5,0,y,-s*(main?13:7),y);
    if(main&&Math.abs(y)>28)text(c,String(step*i),-19*s,y,18,mint,left?'right':'left');
  }
  path(c,mint,1.5,0,-113,0,-19);path(c,mint,1.5,0,19,0,113);
  fill(c,'rgba(2,23,18,.61)',left?-81:-3,-18,84,36);
  path(c,mint,2,-s*80,-18,0,-18,s*12,0,0,18,-s*80,18,-s*80,-18);
  text(c,String(Math.round(value)),-s*38,1,27);
  text(c,left?'M/S':'M',-s*32,-134,17,mint);
  c.restore();
}

function pitchLadder(c,d,widthFactor,aspect){
  const {pitch,bank}=d;
  // The physical cockpit remains at 78° while the world camera can be
  // magnified. Project the horizon with that camera's true angular scale.
  const half=39*rad,ndcY=opticalDepth*scale*Math.tan(half)/widthFactor;
  const focal=ndcY/Math.tan(half*clamp(d.zoom,.5,1));
  const degrees=pitch/rad;
  c.save();
  c.beginPath();c.rect(166,132,436,334);
  // Keep a clear central area for the game's world-space reticle.
  c.moveTo(axisX+39,axisY);c.arc(axisX,axisY,39,0,TAU);c.clip('evenodd');
  if(d.weapon===2&&(d.targetX||d.targetY)){
    const x=axisX+clamp(d.targetX,-.38,.38)*ndcY*aspect;
    const y=axisY-clamp(d.targetY,-.27,.48)*ndcY;
    // A second even-odd clip preserves the intersection of the cutouts.
    c.beginPath();c.rect(166,132,436,334);
    c.moveTo(x+29,y);c.arc(x,y,29,0,TAU);c.clip('evenodd');
  }
  c.translate(axisX,axisY);c.rotate(-bank);
  for(let n=Math.floor(degrees/5)*5-30;n<=degrees+30;n+=5){
    if(Math.abs(n)>90)continue;
    const y=focal*Math.tan(pitch-n*rad);
    if(Math.abs(y)>325)continue;
    const size=n===0?188:n%10===0?90:67,sign=n<0?-1:1;
    if(n<0)c.setLineDash([8,5]);
    for(const s of [-1,1]){
      path(c,n===0?bright:mint,n===0?2.4:1.75,37*s,y,size*s,y);
      if(n!==0)path(c,mint,1.5,size*s,y,size*s,y+8*sign);
      if(n%10===0&&n!==0)text(c,String(n),s*(size+23),y,16,mint);
    }
    c.setLineDash([]);
  }
  c.restore();
}

function hud(c,d,widthFactor,aspect){
  c.clearRect(0,0,HUD_W,HUD_H);
  c.save();c.lineCap='round';c.lineJoin='round';
  const heading=((d.heading%360)+360)%360;
  compassTape(c,heading);
  flightTape(c,d.speed,true);flightTape(c,d.alt,false);
  pitchLadder(c,d,widthFactor,aspect);
  text(c,d.g.toFixed(1)+' G',185,484,19,d.g>5?warning:mint);
  text(c,Math.round(d.throttle*100)+' %',587,484,19,mint);
  // Keep the release cue and steering arrow clear even at their lower
  // limit. Both warnings can appear at once above their respective scales.
  if(d.heat>.84)text(c,d.heat>=.99?'HOT':'TEMP',91,166,20,d.heat>.96?red:warning);
  if(d.alt<60)text(c,'LOW ALT',674,166,20,warning);
  c.restore();
}

function backdrop(c,x,y,width,height){
  const g=c.createLinearGradient(x,y,x+width*.35,y+height);
  g.addColorStop(0,'#103331');g.addColorStop(.54,'#082122');g.addColorStop(1,'#06181d');
  c.fillStyle=g;c.fillRect(x,y,width,height);
  for(let i=0;i<height;i+=4)fill(c,'rgba(50,172,134,.045)',x,y+i,width,1);
}

// Rasterise the faceplate and scan lines only once. Dynamic symbols can
// then clear their own display by copying half of this shared plate.
function missionPlate(){
  const plate=document.createElement('canvas');
  plate.width=864;plate.height=432;
  const c=plate.getContext('2d',{alpha:false,willReadFrequently:true});
  backdrop(c,0,0,432,432);backdrop(c,432,0,432,432);
  text(c,'RDR',18,25,26,cyan,'left');text(c,'1450 M',414,25,23,bright,'right');
  text(c,'SEA  /  GND',216,24,19,dim);
  c.save();c.translate(216,216);
  const r=161;
  for(let i=0;i<36;i++){
    const a=i*TAU/36,l=i%3?5:12;
    path(c,i%3?dim:mint,1.9,r*Math.sin(a),-r*Math.cos(a),(r+l)*Math.sin(a),-(r+l)*Math.cos(a));
  }
  c.beginPath();c.arc(0,0,r+1,0,TAU);c.clip();
  for(let j=1;j<=3;j++)arc(c,0,0,r*j/3,j===3?mint:dim,j===3?3:1.4);
  c.setLineDash([5,7]);path(c,dim,1.3,-r,0,r,0);path(c,dim,1.3,0,-r,0,r);c.setLineDash([]);
  c.restore();
  return plate;
}
function radar(c,d,plate){
  c.drawImage(plate,0,0,432,432,0,0,432,432);
  c.save();c.translate(216,216);
  const r=161;
  c.beginPath();c.arc(0,0,r+1,0,TAU);c.clip();
  const angle=d.time*1.92;
  c.save();c.rotate(angle);
  for(let j=0;j<20;j++){
    c.fillStyle='rgba(58,254,145,'+(.154*(1-j/20))+')';
    c.beginPath();c.moveTo(0,0);c.arc(0,0,r-2,-Math.PI*.5-(j+1)*.032,-Math.PI*.5-j*.032);c.fill();
  }
  path(c,'#8af3a9',2.17,0,0,0,-r+2);c.restore();
  const azimuth=-d.heading*rad;
  text(c,'N',Math.sin(azimuth)*(r-18),-Math.cos(azimuth)*(r-18),23,cyan);
  for(const p of d.contacts){
    if(!Number.isFinite(p.x)||!Number.isFinite(p.y))continue;
    const x=p.x*(r-6),y=-p.y*(r-6),a=(angle-Math.atan2(p.x,p.y)+TAU)%TAU;
    if(x*x+y*y>r*r)continue;
    const glow=Math.exp(-a*2.033);
    c.fillStyle='rgba(255,171,52,'+(.21+.22*glow)+')';
    c.beginPath();c.arc(x,y,12+glow*5,0,TAU);c.fill();
    fill(c,warning,x-4,y-4,8,8);
    path(c,cream,1.9,x-7,y-2,x-7,y-8,x+7,y-8,x+7,y-2);
  }
  // Ownship is hollow; a contact directly underneath stays visible.
  path(c,bright,3,-12,9,0,-12,12,9,0,5,-12,9);
  c.restore();
  text(c,'TRK '+two(d.contacts.length),18,405,23,warning,'left');
  text(c,'H '+compass(d.heading),414,405,23,bright,'right');
}

function stores(c,d,plate){
  c.save();c.translate(432,0);c.drawImage(plate,432,0,432,432,0,0,432,432);
  text(c,'STORES',18,25,25,cyan,'left');
  text(c,'HIT '+two(d.hits),414,25,23,bright,'right');
  const current=d.weapon,engine=clamp(d.throttle,0,1);
  // Top view of the same double-fin, swept-wing attack aircraft.
  c.save();c.translate(216,136);
  for(const s of [-1,1]){
    path(c,dim,2.8,0,-89,s*9,-69,s*18,-25,s*74,15,s*74,28,s*23,18,s*18,43,s*49,65,
      s*47,73,s*5,65,0,82);
    path(c,dim,2,s*9,-19,s*9,64);path(c,dim,2,s*18,46,s*25,65);
    fill(c,engine>.89?warning:cyan,s*12-3,67,6,3+engine*13);
    for(let j=0;j<2;j++){
      const x=s*(28+29*j);
      const left=j?d.rockets:d.bombs,highlight=current===(j?1:2);
      rect(c,left>0?(highlight?warning:mint):dim,2.2,x-5,-6,10,41);
      if(left>0)fill(c,highlight?warning:mint,x-2,-3,4,35*clamp(left/(j?18:6),0,1));
    }
  }
  rect(c,current===0?warning:mint,2.1,-5,-66,10,31);
  c.restore();
  text(c,'L',34,79,20,dim);text(c,'R',398,79,20,dim);
  for(const [i,[code,n,max]] of [['GUN',d.gun,560],['RKT',d.rockets,18],['BMB',d.bombs,6]].entries()){
    const y=251+44*i,active=i===current;
    const col=n===0?red:active?cream:mint;
    if(active){fill(c,'#36422b',12,y-20,408,40);rect(c,warning,2.15,12,y-20,408,40);}
    text(c,code,27,y,26,col,'left');
    for(let j=0;j<13;j++)fill(c,j<Math.ceil(n*13/max)?col:'#204239',121+j*13.9,y-6,9.03,12);
    text(c,String(n),400,y,28,col,'right');
  }
  const hot=d.heat>.78?red:d.heat>.55?warning:cyan;
  text(c,'TEMP',17,400,20,hot,'left');
  rect(c,dim,1.65,98,393,229,14);
  fill(c,hot,101,396,223*clamp(d.heat,0,1),8);
  text(c,Math.round(d.heat*100)+'%',414,400,21,hot,'right');
  c.restore();
}

function attitude(c,d){
  c.clearRect(0,0,256,256);c.save();c.translate(128,128);
  c.beginPath();c.arc(0,0,123,0,TAU);c.clip();
  c.save();c.rotate(-d.bank);c.translate(0,clamp(d.pitch*162,-182,182));
  const sky=c.createLinearGradient(0,-180,0,0);
  sky.addColorStop(0,'#143858');sky.addColorStop(1,'#4697b5');
  c.fillStyle=sky;c.fillRect(-141,-325,282,325);
  const ground=c.createLinearGradient(0,0,0,163);
  ground.addColorStop(0,'#ac6a36');ground.addColorStop(1,'#422e27');
  c.fillStyle=ground;c.fillRect(-141,0,282,325);
  path(c,cream,3,-135,0,135,0);
  for(let i=-70;i<=70;i+=5){
    if(!i)continue;
    const w=i%10===0?39:22,y=i*rad*162;
    path(c,cream,2,-w,y,w,y);
    if(!(i%20))text(c,String(Math.abs(i)),w+16,y,15,cream);
  }
  c.restore();
  for(let j=-6;j<=6;j++){
    const f=j*Math.PI/18,l=j%3?101:93;
    path(c,cream,3,111*Math.sin(f),-111*Math.cos(f),l*Math.sin(f),-l*Math.cos(f));
  }
  c.save();c.rotate(-d.bank);
  path(c,warning,5,-8,-80,0,-93,8,-80,-8,-80);c.restore();
  for(const s of [-1,1]){
    path(c,ink,12,92*s,0,38*s,0,38*s,13);
    path(c,warning,6,92*s,0,38*s,0,38*s,13);
  }
  rect(c,ink,7,-5,-5,10,10);rect(c,cream,3,-5,-5,10,10);
  c.restore();
}

function screen(kit,width,height,key,transparent=false){
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext('2d',{alpha:transparent,willReadFrequently:true});
  const map=kit.own(new T.CanvasTexture(canvas));
  map.colorSpace=T.SRGBColorSpace;map.generateMipmaps=false;
  map.minFilter=map.magFilter=T.LinearFilter;
  kit.mats[key]=kit.own(new T.MeshBasicMaterial({map,transparent,depthWrite:!transparent,toneMapped:false}));
  return {ctx,map};
}

// Apply the charcoal edge once to the complete glass projection. Giving
// each Canvas2D character, pitch mark and tick its own blur creates dozens
// of offscreen passes per refresh on a hardware-accelerated 2D canvas.
function shadeProjection(material){
  material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 px=vec2(1.32/${HUD_W}.0,1.32/${HUD_H}.0);
      vec2 uv0=vMapUv+vec2(0.,.56*px.y);
      float shade=texture2D(map,uv0+vec2(px.x,0.)).a+
                  texture2D(map,uv0-vec2(px.x,0.)).a+
                  texture2D(map,uv0+vec2(0.,px.y)).a+
                  texture2D(map,uv0-vec2(0.,px.y)).a;
      float alpha=diffuseColor.a+(1.-diffuseColor.a)*min(.78,shade*.29);
      diffuseColor.rgb=mix(vec3(.001,.008,.004),diffuseColor.rgb,diffuseColor.a/max(alpha,.0001));
      diffuseColor.a=alpha;
    `);
  };
  material.customProgramCacheKey=()=> 'sortie-optical-shadow';
}

export function displays(kit,scene){
  const hudMap=screen(kit,HUD_W,HUD_H,'combiner symbology',true);
  const mfd=screen(kit,864,432,'mission displays'),adi=screen(kit,256,256,'attitude',true);
  const plate=missionPlate();
  shadeProjection(kit.mats['combiner symbology']);
  const display=new T.Group(),b=new Skin();
  display.name='HUD optical projection';scene.add(display);
  b.card([0,(axisY-HUD_H/2)/scale,-opticalDepth],[HUD_W/scale,0,0],[0,HUD_H/scale,0],0xffffff,'combiner symbology');
  kit.finish(b,display);
  display.children[0].renderOrder=10;
  let prevHUD=-Infinity,prevMFD=-Infinity,prevADI=-Infinity,prevWidth=-1,prevWeapon=-1,prevHit=-1;
  let lastTime=-Infinity,bank=0,pitch=0,gun=0,rockets=0,bombs=0,thrust=0,heat=0;
  return function refresh(d,widthFactor,aspect){
    display.scale.set(widthFactor,widthFactor,1);
    const restart=d.time<lastTime||lastTime===-Infinity;
    const change=d.weapon!==prevWeapon;
    const project=restart||d.time-prevHUD>=.028||widthFactor!==prevWidth||change;
    // Interleave display uploads. At a low frame rate the upper bounds
    // guarantee that the radar and attitude indicator keep up with flight.
    if(project){
      hud(hudMap.ctx,d,widthFactor,aspect);hudMap.map.needsUpdate=true;
      prevHUD=d.time;prevWidth=widthFactor;
    }
    const moved=Math.abs(d.pitch-pitch)>.002||Math.abs(d.bank-bank)>.003;
    const spaceUploads=project&&d.time-lastTime<.028;
    if(restart||moved&&d.time-prevADI>=(spaceUploads?.045:.028)){
      attitude(adi.ctx,d);adi.map.needsUpdate=true;
      bank=d.bank;pitch=d.pitch;prevADI=d.time;
    }
    if(restart||d.time-prevMFD>=(spaceUploads?.082:.061)||change||d.hits!==prevHit){
      radar(mfd.ctx,d,plate);
      const temp=Math.round(d.heat*100);
      if(restart||change||d.hits!==prevHit||gun!==d.gun||rockets!==d.rockets||bombs!==d.bombs||
        heat!==temp||Math.abs(d.throttle-thrust)>.04||(thrust>.89)!==(d.throttle>.89)){
        stores(mfd.ctx,d,plate);
        gun=d.gun;rockets=d.rockets;bombs=d.bombs;thrust=d.throttle;heat=temp;
      }
      mfd.map.needsUpdate=true;
      prevMFD=d.time;prevWeapon=d.weapon;prevHit=d.hits;
    }
    lastTime=d.time;
  };
}
