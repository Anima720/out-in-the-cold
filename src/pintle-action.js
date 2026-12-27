// Visual motion only. Clocked by confirmed shots from either user of the
// mount. A fresh link rises out of the can as the next one leaves the guide.
// Casings and loops inherit the firing orientation, not later gun traverse.
import { THREE as T,smooth } from './core.js';
import { Builder,mat4 } from './geom.js';
import { gunWear } from './mats.js';
import { paintWear } from './fleet-finish.js';

const tau=2*Math.PI,H=Math.PI*.5;

// The train and road share the same metal finish. Keep the receiver
// material private so tweaks never affect another gun or the railings.
export function mountedFinishes(source){
  const finish={...source};
  for(const key of ['gun','gunW','poly']){
    const coat=source[key].clone(),bright=key==='gunW';
    coat.name='Pintle / '+key;
    coat.color.setRGB(bright?1.73:2.14,bright?1.84:2.25,bright?1.99:2.36);
    coat.envMapIntensity=2.12;
    coat.metalness=key==='poly'?.11:bright?.71:.554;
    if(coat.roughnessMap)gunWear(coat,key==='poly'?.29:.937);
    finish[key]=coat;
  }
  const steel=finish.blued=new T.MeshStandardMaterial({
    name:'Pintle / gunmetal',roughness:.521,metalness:.521,vertexColors:true,envMapIntensity:1.87
  });
  steel.onBeforeCompile=sh=>{
    sh.uniforms.scores={value:paintWear()};
    sh.vertexShader='varying vec3 metalPos;\n'+sh.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nmetalPos=position;');
    sh.fragmentShader='varying vec3 metalPos;uniform sampler2D scores;\n'+sh.fragmentShader
      .replace('#include <lights_physical_fragment>',`
        vec2 plate=metalPos.xy+vec2(-.34,.62)*metalPos.z;
        vec4 grain=texture2D(scores,plate*7.419);
        vec4 oxide=texture2D(scores,plate*2.116);
        float scrape=smoothstep(.643,.87,grain.g);
        float bright=1.-smoothstep(.925,1.834,length(vViewPosition));
        float facet=clamp(2.12*length(fwidth(normal))-.113,0.,1.);
        float edge=clamp(.66*scrape+.734*facet*oxide.r,0.,1.)*bright;
        vec3 finish=diffuseColor.rgb*(.76+.59*grain.r+.26*(oxide.r-.5));
        diffuseColor.rgb=mix(finish,vec3(.233,.242,.241),edge);
        normal=normalize(normal+vec3(grain.ba-.5,0.)*.117*bright);
        roughnessFactor=clamp(.457+.218*(oxide.r-.394)+.19*(grain.g-.33)-edge*.266,.244,.91);
        #include <lights_physical_fragment>`);
  };
  steel.customProgramCacheKey=()=> 'pintle aged nickel';
  return finish;
}

function linkGeometry(kind){
  const b=new Builder(),brown=0xa28351,brass=0xd3a95d;
  if(kind!=='link'){
    const shell=[[0,.049],[.005,.049],[.007,.05],[.007,.054],[.0088,.054],[.0088,.051],
      [.0079,.049],[.0079,.047],[.0087,.046],[.0083,-.015],[.0064,-.023],[.0064,-.032],
      [.0053,-.032],[.0053,-.022],[0,-.021]];
    const casing=new T.LatheGeometry(shell.reverse().map(([r,y])=>new T.Vector2(r,y)),12).rotateX(H);
    b.add(casing,'blued',brass,null,0);
    b.cyl(0,0,.05447,.00313,.00313,.0011,'blued',brown,H,0,0,9);
    if(kind==='round'){
      b.cyl(0,0,-.039,.006,.006,.019,'blued',0xb77043,H,0,0,10);
      b.cyl(0,0,-.058,.0061,.00083,.0191,'blued',0xb37049,H,0,0,10);
    }else b.cyl(0,0,-.028,.0052,.0052,.001,'blued',0x231d15,H,0,0,10);
  }
  if(kind!=='shell'){
    for(const z of [.001,.028]){
      const strip=new T.CylinderGeometry(.0104,.0104,.012,12,1,true,.38,5.516);
      b.add(strip,'blued',0x474643,mat4(0,0,z,H));
      const back=strip.clone().scale(.86,1,.86);
      const index=back.index.array;
      for(let j=0;j<index.length;j+=3)[index[j+1],index[j+2]]=[index[j+2],index[j+1]];
      back.attributes.normal.array.forEach((a,i)=>{back.attributes.normal.array[i]=-a;});
      b.add(back,'blued',0x242825,mat4(0,0,z,H));
      b.boxC(.0092,-.007,z,.012,.004,.008,'blued',0x303330);
    }
    b.boxC(-.002,-.009,.0135,.011,.0036,.024,'blued',0x535451);
  }
  return b.geometry('blued');
}
function instances(kind,n,mat,parent){
  const mesh=new T.InstancedMesh(linkGeometry(kind),mat,n);
  mesh.name='Pintle / '+kind;
  mesh.frustumCulled=false;mesh.receiveShadow=true;mesh.castShadow=kind==='round';
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.count=0;mesh.visible=false;parent.add(mesh);
  return mesh;
}

export function mechanism(mats,root,yaw,pitch,action,detail,gloves){
  const rounds=instances('round',9,mats.blued,pitch);
  const shells=instances('shell',9,mats.blued,root);
  const links=instances('link',9,mats.blued,root);
  const dummy=new T.Object3D(),basis=new T.Quaternion(),bend=new T.Quaternion(),spin=new T.Euler();
  const pool=Array.from({length:9},()=>({time:-9,pos:new T.Vector3(),v:new T.Vector3(),pose:new T.Quaternion()}));
  let epoch=-9,tick=0,last=-1,near=false;
  const pivot=new T.Vector3();
  function visibility(camera){
    // Use projected scale so the feed is readable through a scope, too.
    const range=near?9:7;
    const close=yaw.visible&&(gloves.visible||
      yaw.getWorldPosition(pivot).distanceToSquared(camera.position)*
        Math.tan(camera.fov*Math.PI/360)**2 < range*range*.49);
    if(near!==close){
      near=close;
      rounds.visible=near;
      for(const mesh of detail)mesh.visible=near;
    }
    shells.visible=near&&shells.count>0;
    links.visible=near&&links.count>0;
  }
  function feed(phase,lift){
    for(let j=0;j<9;j++){
      const s=(j+phase)/9;
      const t=Math.min(1,Math.max(0,(s-.146)/.713));
      // The two ends disappear inside the can and the receiver.
      const x=-.208+s*.148;
      const y=.096+.024*Math.sin(Math.PI*t)+lift*.009*(.39+t)
        -.04*smooth((.225-s)/.225)-.041*smooth((s-.748)/.252);
      dummy.position.set(x,y,.061+.002*lift*Math.cos(s*5.61));
      dummy.rotation.set(0,.036*lift*Math.sin(Math.PI*s),.49*Math.cos(Math.PI*t)+.107*lift);
      dummy.updateMatrix();
      rounds.setMatrixAt(j,dummy.matrix);
    }
    rounds.count=9;rounds.instanceMatrix.needsUpdate=true;
  }
  function reset(){
    epoch=-9;tick=0;last=-1;
    for(const p of pool)p.time=-9;
    shells.count=links.count=0;
    shells.visible=links.visible=false;
    action.position.z=0;feed(0,0);
  }
  function shot(at){
    const slot=pool[tick%pool.length];
    const k=++tick*2.392;
    epoch=slot.time=at;
    slot.pose.copy(yaw.quaternion).multiply(pitch.quaternion);
    slot.pos.set(.098,.039,.049).applyQuaternion(slot.pose).add(yaw.position);
    slot.v.set(1.95+.44*Math.cos(k),1.09+.413*Math.sin(k),.68+.24*Math.sin(k*1.87)).applyQuaternion(slot.pose);
    slot.roll=19+9*Math.sin(k*.57);slot.seed=k;
    last=-1;
  }
  function animate(now){
    if(now===last||epoch<0)return;
    const t=now-epoch;last=now;
    if(t<0||!yaw.visible){reset();return;}
    if(t>.86){
      reset();return;
    }
    const lift=Math.sin(t*70)*Math.exp(-21*t);
    const impulse=smooth(t/.016)*(1-smooth((t-.021)/.069));
    action.position.z=impulse*.022;
    feed(smooth((t-.009)/.061)%1,lift);
    let n=0,m=0;
    for(const p of pool){
      const a=now-p.time-.006;
      if(a<0||a>.77)continue;
      dummy.position.copy(p.pos).addScaledVector(p.v,a);
      dummy.position.y-=4.905*a*a;
      spin.set(.41+p.roll*a,15.47*a,p.seed+6*a);
      dummy.quaternion.copy(p.pose).multiply(bend.setFromEuler(spin));
      dummy.updateMatrix();shells.setMatrixAt(n++,dummy.matrix);
      if(a>.64)continue;
      dummy.position.copy(p.pos).addScaledVector(p.v,a*.648);
      dummy.position.y-=5.276*a*a+.041;
      dummy.position.z+=.263*a;
      spin.set(a*39,.6+a*53,Math.sin(p.seed)+tau*a);
      dummy.quaternion.copy(p.pose).multiply(bend.setFromEuler(spin));
      dummy.updateMatrix();links.setMatrixAt(m++,dummy.matrix);
    }
    shells.count=n;links.count=m;
    if(n)shells.instanceMatrix.needsUpdate=true;
    if(m)links.instanceMatrix.needsUpdate=true;
  }
  reset();
  return {shot,animate,reset,visibility,rounds,shells,links,action};
}
