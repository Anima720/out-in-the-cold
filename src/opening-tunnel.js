import { THREE as T, mulberry32, smooth } from './core.js';
import { Builder, triUV } from './geom.js';
import { M } from './mats.js';
import { plumes } from './opening-fx.js';

// Looking back up the track from the surviving end of the gallery. Match
// the live mine's 1.24 m gauge, timber spacing and off-centre work lights.
export function tunnel(scene){
  const random=mulberry32(4168),between=(a,b)=>a+(b-a)*random();
  const b=new Builder(),materials={};
  for(const key of ['rock','mfloor','steel','wood','pRust']){
    const base=M[key];
    materials[key]=new T.MeshStandardMaterial({map:base.map,normalMap:base.normalMap,
      vertexColors:true,roughness:key==='steel'?.46:.88,metalness:key==='steel'?.73:.02});
  }
  const timber=0x735a40,iron=0x626365,rust=0xb97032;
  b.box(-4,-.3,-37,4,0,7,'mfloor',0x958374);
  b.box(-4,4.68,-37,4,5,7,'rock',0x756859);
  for(let z=-35;z<7;z+=.9)b.boxC(0,.023,z,1.93,.084,.205,'wood',timber,0,between(-.021,.021));
  const stone=new T.DodecahedronGeometry(1,0);
  for(const s of [-1,1]){
    for(const [y,w,h] of [[.077,.148,.037],[.12,.048,.074],[.168,.084,.045]]){
      b.boxC(s*.62,y,-15,w,h,44,'steel',0x918981);
    }
    b.boxC(s*3.95,2,-15,1,6,44,'rock',0x897e73);
    for(let z=-33;z<6;z+=1.54){
      for(let y=0;y<5;y+=1.25){
        const rock=stone.clone().scale(between(.41,.85),between(.7,1.5),between(.82,1.62));
        rock.rotateY(between(-.42,.42)).translate(s*3.7,y,z);
        b.add(rock,'rock',random()<.5?0xab967c:0x827462);
      }
      for(let i=0;i<7;i++){
        const scale=between(.07,.42);
        b.add(stone.clone().scale(scale,.7*scale,scale*1.4).rotateZ(random()).translate(
          s*between(1.62,3.3),0,z+random()),'rock',0x927e6a);
      }
    }
    for(let z=4;z>=-32;z-=5){
      b.boxC(s*3.02,2.17,z,.25,4.43,.28,'wood',timber);
      b.boxC(s*2.55,3.87,z,.206,1.48,.25,'wood',timber,0,0,-s*.785);
      for(const y of [.32,3.39,4.12]){
        b.boxC(s*3.02,y,z,.274,.23,.31,'steel',iron);
        b.cyl(s*3.02,y,z+.158,.063,.063,.055,'steel',rust,Math.PI/2,0,0,6);
      }
      if(s===1)b.boxC(0,4.36,z,6.46,.29,.29,'wood',timber);
      const y=s<0?2.44:3.57;
      for(let k=0;k<2;k++){
        const r=k?.038:.078;
        b.cyl(s*2.73,y-.21*k,z-2.5,r,r,5,k?'steel':'pRust',iron,Math.PI/2);
        b.cyl(s*2.73,y-.21*k,z,r+.053,r+.053,.11,'steel',iron,Math.PI/2);
      }
    }
  }
  for(let z=-32;z<=5;z++){
    for(const x of [-2,0,2]){
      b.add(stone.clone().scale(1.87,between(.45,.84),1.35).rotateX(.16).translate(x,4.95,z),'rock',0x766851);
    }
  }
  scene.background=new T.Color(0x11171e);
  scene.fog=new T.FogExp2(0x283546,.058);
  scene.add(new T.HemisphereLight(0xcce4ff,0x866653,.39));
  const lamps=[],air=plumes(scene,11,true),dust=plumes(scene,50);
  for(let i=0;i<5;i++){
    const z=1-i*7.5,x=i%2?1.36:-1.36;
    b.cyl(x,4.14,z,.019,.019,1.19,'steel',iron);
    b.cyl(x,3.65,z,.138,.39,.19,'steel',0x474445);
    b.cyl(x,3.46,z,.059,.13,.062,'steel',iron);
    for(let k=0;k<5;k++)b.cyl(x+.128*Math.cos(1.256*k),3.53,z+.128*Math.sin(1.256*k),.009,.009,.21,'steel',iron);
    const bulb=new T.Mesh(new T.SphereGeometry(.102,10,8),new T.MeshBasicMaterial());
    bulb.position.set(x,3.52,z);scene.add(bulb);
    const light=new T.PointLight(i===2?0x79cdff:0xffac5e,32,14);
    light.position.set(x,3.26,z);scene.add(light);
    lamps.push({bulb,light,x,z});
  }
  const arc=new T.PointLight(0x68cfff,0,13);
  arc.position.set(-2.37,2.51,-6);scene.add(arc);
  b.build(materials,scene,{cast:false,receive:false});
  const pivot=new T.Object3D();
  const shard=triUV(new T.IcosahedronGeometry(1,0),.48);
  const rockMat=materials.rock.clone();rockMat.vertexColors=false;
  const pieces=new T.InstancedMesh(shard,rockMat,288);
  const falls=Array.from({length:pieces.count},(_,i)=>{
    const z=between(-21,1),s=i<72?between(.41,1.15):between(.054,.31);
    pieces.setColorAt(i,new T.Color().setScalar(between(.14,.53)));
    return {x:between(-3.2,3.2),y:4.65+s,z,s,dx:between(-1.84,1.84),dz:between(.12,2.9),
      at:11.9+.045*(z+21)+between(-.13,.27),spin:between(-4,5)};
  });
  const splinters=new T.InstancedMesh(new T.BoxGeometry(.012,.012,1),
    new T.MeshBasicMaterial({color:new T.Color(6,2.5,.52)}),148);
  const sparks=Array.from({length:splinters.count},()=>({
    at:11.7+random()**2*.37,x:between(.3,7),y:between(-2,3.44),z:between(-4.2,3.78)
  }));
  pieces.frustumCulled=splinters.frustumCulled=false;
  scene.add(pieces,splinters);
  const grains=Array.from({length:50},(_,i)=>({x:between(-3,3),y:between(.5,4),z:between(-18,1),
    at:i<15?10:between(12.38,13.26),s:between(1.9,4.5)}));
  return t=>{
    const pulse=(a,w)=>Math.exp(-Math.abs(t-a)/w);
    const flash=pulse(11.7,.036)+.65*pulse(11.87,.026)+.85*pulse(12.015,.048)+pulse(12.54,.036);
    arc.intensity=flash*123;
    air.set(10,-2.38,2.46,-5.87,2.84,.52,1.1,2.3,flash);
    lamps.forEach(({light,bulb,x,z},i)=>{
      const power=(1-smooth((t-13.36+i*.27)/.13))*(1-.93*pulse(11.24+.04*i,.087)-.8*pulse(11.89,.08));
      light.intensity=power*39;
      const c=light.color;
      bulb.material.color.copy(c).multiplyScalar(8*power);
      air.set(i,x,3.48,z,.88,c.r,c.g,c.b,power*.88);
      air.set(i+5,x,2.93,z,3.92,c.r,c.g,c.b,power*.139);
    });
    air.flush();
    for(let i=0;i<falls.length;i++){
      const f=falls[i],age=Math.max(0,t-f.at),h=f.s*.8;
      const hit=Math.sqrt((f.y-h)/4.9),after=Math.max(0,age-hit),u=Math.min(age,hit+.23);
      const y=after>0?h+Math.max(0,1.62*after-4.9*after*after):f.y-4.9*age*age;
      pivot.position.set(f.x+u*f.dx,y,f.z+u*f.dz);
      pivot.rotation.set(f.x+f.spin*u,f.z,f.spin-u*3.2);
      pivot.scale.set(f.s*1.25,h,f.s);
      pivot.updateMatrix();pieces.setMatrixAt(i,pivot.matrix);
    }
    pieces.instanceMatrix.needsUpdate=true;
    let j=0;
    for(const s of sparks){
      const d=t-s.at;
      if(d<0||d>.83)continue;
      const y=2.47+s.y*d-4.9*d*d;
      if(y<.02)continue;
      pivot.position.set(-2.51+s.x*d,y,-6+s.z*d);
      pivot.scale.set(1,1,.023*Math.hypot(s.x,s.y-9.8*d,s.z));
      pivot.lookAt(pivot.position.x+s.x,y+s.y-9.8*d,pivot.position.z+s.z);
      pivot.updateMatrix();splinters.setMatrixAt(j++,pivot.matrix);
    }
    splinters.count=j;splinters.instanceMatrix.needsUpdate=true;
    grains.forEach((a,i)=>{
      const d=Math.max(0,t-a.at),mist=i<15;
      const light=.11+.28*flash+.13*(1-smooth((t-12.8)*1.2));
      dust.set(i,a.x+Math.sin(i+d),a.y-.48*d,a.z+d*(mist?.3:4.84),a.s*(mist?1.2:.6+d),
        light,light*.87,light*.72,mist?.08:.78*smooth(d/.5));
    });
    dust.flush();
  };
}
