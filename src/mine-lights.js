// Suspended lamps, warm points, fog cones and the viewmodel share one
// state. Only two instanced draws for the entire shaft, no per-hit meshes.
import { THREE as T, clamp, smooth, G } from './core.js';
import { Builder,mat4 } from './geom.js';
import { block } from './industry.js';
import { shatterLight } from './relay-lamps.js';

const count=12,anchorY=4.48,wire=.538,rest=anchorY-wire;
function fixture(parent){
  const b=new Builder(),key='shade',copper=0x95674a,iron=0x574f44;
  b.cyl(0,.381,0,.011,.014,.318,key,iron);
  b.cyl(0,.218,0,.045,.049,.084,key,iron);
  b.cyl(0,.149,0,.076,.235,.14,key,copper,0,0,0,20);
  b.cyl(0,.074,0,.242,.245,.016,key,iron,0,0,0,20);
  b.cyl(0,.064,0,.225,.194,.012,key,0xd3c5a3,0,0,0,18);
  b.cyl(0,-.108,0,.109,.083,.023,key,iron,0,0,0,12);
  b.cyl(0,-.126,0,.049,.028,.016,key,copper,0,0,0,9);
  for(let j=0;j<8;j++){
    const a=j*Math.PI/4;
    block(b,.112*Math.sin(a),-.016,.112*Math.cos(a),.009,.179,.009,key,iron,a);
  }
  for(const y of [-.074,.036])b.add(new T.TorusGeometry(.113,.0055,4,12),key,iron,mat4(0,y,0,Math.PI*.5));
  const shell=new T.InstancedMesh(b.geometry(key),new T.MeshStandardMaterial({
    vertexColors:true,roughness:.59,metalness:.295}),count);
  shell.name='Mine / enamel shades';
  shell.castShadow=true;shell.receiveShadow=true;
  const lamp=new T.InstancedMesh(new T.CylinderGeometry(.096,.087,.155,14),
    new T.MeshBasicMaterial({toneMapped:false}),count);
  lamp.name='Mine / bulbs';
  parent.add(shell,lamp);
  return {shell,lamp};
}
export function mineLamps(parent,builder,lights){
  const {shell,lamp}=fixture(parent);
  const pose=new T.Matrix4(),ink=new T.Color(),down=new T.Vector3(0,-1,0);
  const heads=[],field=new Float32Array(count*4);
  for(let n=0;n<count;n++){
    const z=-6-n*10;
    const h={z,at:new T.Vector3(1.5,rest,z),power:1,broken:false,
      box:null,angle:0,speed:0};
    heads.push(h);
    // Longer fixed suspension above the joint at the high landing.
    if(n>9){
      builder.cyl(1.5,5.738,z,.018,.018,2.561,'steel',0x484042);
      for(let j=0;j<5;j++)builder.cyl(1.5,4.58+j*.56,z,.032,.032,.068,'pRust',0xffffff);
    }
    builder.cyl(1.5,anchorY-.015,z,.038,.046,.06,'steel',0x766b5b);
  }
  function setOutput(i,power){
    const h=heads[i];h.power=power;
    field[i*4+3]=power;
    ink.setRGB(.028+power*5.44,.032+power*2.62,.03+power*.784);
    lamp.setColorAt(i,ink);
    lamp.instanceColor.needsUpdate=true;
  }
  function rotate(i){
    const h=heads[i],s=Math.sin(h.angle),p=h.at;
    p.set(1.5+wire*s,anchorY-wire*Math.cos(h.angle),h.z);
    pose.makeRotationZ(h.angle).setPosition(p);
    lamp.setMatrixAt(i,pose);shell.setMatrixAt(i,pose);
    lamp.instanceMatrix.needsUpdate=shell.instanceMatrix.needsUpdate=true;
    field[i*4]=p.x;field[i*4+1]=p.y+.06;field[i*4+2]=s;
    if(h.box){
      // Glass, guard and bell. No ray blocker beneath the guard.
      h.box.min.set(p.x-.151,p.y-.139,p.z-.151);
      h.box.max.set(p.x+.151,p.y+.165,p.z+.151);
    }
  }
  function hit(i){
    const h=heads[i];
    if(!h||h.broken)return false;
    h.broken=true;
    h.speed+=i%2?-.41:.44;
    setOutput(i,0);
    for(let j=0;j<4;j++)if(lights[j]?.position.z===h.z)lights[j].intensity=0;
    down.set(Math.sin(h.angle),-Math.cos(h.angle),0);
    shatterLight(h.at,down);
    return true;
  }
  function shock(at,size){
    const reach=Math.min(6.3,size*3.14);
    for(let i=0;i<count;i++){
      const h=heads[i],d=h.at.distanceTo(at);
      if(d<reach*3.6){
        const force=Math.min(1.72,11*size/(1.6+d*d*.57));
        h.speed+=h.at.x<at.x?-force:force;
        if(d<reach)hit(i);
      }
    }
  }
  function reset(addBox){
    for(let i=0;i<count;i++){
      const h=heads[i];h.broken=false;
      h.angle=i<2?.288/(1+i*2):0;h.speed=i<2?-.62/(1+i):0;
      if(addBox){
        h.box=addBox(0,0,0,0,0,0,'metal','mineLamp');
        h.box.noStand=true;
        h.box.breakLamp=()=>hit(i);
      }
      setOutput(i,1);rotate(i);
    }
  }
  function update(t,dt){
    for(let i=0;i<count;i++){
      const h=heads[i];
      if(h.speed||h.angle){
        // Semi-implicit small steps keep the pendulum stable at low fps.
        const n=Math.max(1,Math.ceil(dt*90)),step=dt/n;
        for(let j=0;j<n;j++){
          h.speed-=(18.24*Math.sin(h.angle)+.309*h.speed)*step;
          h.angle+=step*h.speed;
          if(Math.abs(h.angle)>.47){h.angle=Math.sign(h.angle)*.47;h.speed*=-.29;}
        }
        if(Math.abs(h.angle)+Math.abs(h.speed)<.0032)h.angle=h.speed=0;
        rotate(i);
      }
    }
    if(!heads[2].broken){
      const arc=Math.max(0,Math.sin(t*2.8)*Math.sin(t*5.9));
      setOutput(2,.96+.04*Math.sin(t*9)-.6*arc**8);
    }
  }
  reset();
  return {heads,field,lights,hit,shock,reset,update};
}

// The model of the hands uses a short-lens camera. Project the local
// incident field into its two existing directional lights, keeping the
// amber and cold lobes separate as the player passes beneath a fixture.
const warm=new T.Vector3(),cool=new T.Vector3(),ray=new T.Vector3();
const bounce=new T.Color(0xd9e8ff),key=new T.Color(0xffb771),rim=new T.Color(0x84dbff);
export function lightArmsInMine(w,receiver,inverse){
  const bank=G.mineLamps?.lights;
  if(!bank?.length)return;
  const room=smooth((receiver.x-3.21)/1.92)*smooth((6.88-Math.abs(receiver.z+62))/.95);
  let a=0,b=0;
  warm.set(0,.027,0);cool.set(0,.047,0);
  for(let i=0;i<6;i++){
    const l=bank[i];
    if(!l?.intensity)continue;
    ray.subVectors(l.position,receiver);
    const d=Math.max(.27,ray.length());
    if(d>=l.distance)continue;
    const office=l.position.x>5;
    const leak=office ? .096+.904*room : 1-.934*room;
    const energy=l.intensity*leak*(1-(d/l.distance)**4)**2/(.67+d**1.7);
    if(i<4){warm.addScaledVector(ray,energy/d);a+=energy;}
    else {cool.addScaledVector(ray,energy/d);b+=energy;}
  }
  w.sun.position.copy(warm).normalize().applyQuaternion(inverse).multiplyScalar(5);
  w.rim.position.copy(cool).normalize().applyQuaternion(inverse).multiplyScalar(5);
  w.sun.color.copy(key);w.rim.color.copy(rim).lerp(bounce,room);
  const k=clamp(a*.053+b*.047,0,1);
  w.sun.intensity=.037+3.24*(1-Math.exp(-.212*a));
  w.rim.intensity=.15+3.09*(1-Math.exp(-.262*b));
  w.hemi.intensity=.292+.156*k;
  w.fill.color.copy(bounce);w.fill.intensity=.187+.158*k+.192*(w.checkMix || 0);
  w.scene.environmentIntensity=.326+.176*k;
}
