// The service housings follow the roof cover boxes exactly. No extra
// colliders for screws, handles, the buried cable bed or the roof ice.
import { THREE as T } from './core.js';
import { Builder, mat4 } from './geom.js';
import { beam, block, cable } from './industry.js';

const half=Math.PI/2,turn=Math.PI*2, sides=[-1,1];
const zinc=0xa5aaab, enamel=0x7e8987, seal=0x1c2024, black=0x353939, ochre=0xe7ae40;

// The tips sweep back and the pitch flattens toward the rim. The blade
// backs are also solid so the stationary wheels read during a blackout.
function impeller(){
  const b=new Builder();
  b.cyl(0,.006,0,.088,.114,.073,'steel',black,0,0,0,16);
  b.cyl(0,.045,0,.047,.074,.021,'steel',zinc,0,0,0,8);
  const g=new T.BoxGeometry(1,1,1,4,1,2),p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const t=p.getX(i)+.5,v=p.getZ(i);
    const a=.34*t*t+(.94-.49*t)*v,r=.075+t*.358;
    p.setXYZ(i,Math.cos(a)*r,p.getY(i)*.009+v*(.071-.019*t),Math.sin(a)*r);
  }
  g.computeVertexNormals();
  for(let i=0;i<7;i++)b.add(g,'steel',0x99a2a0,mat4(0,0,0,0,i*turn/7));
  return b.geometry('steel');
}

// Sheet metal surround between a rectangular folded lip and a round
// cut-out. The rotor lies below a real recess rather than a painted decal.
function housing(b,x,y,z,w,d){
  const shape=new T.Shape(),hole=new T.Path();
  shape.moveTo(-w,-d);shape.lineTo(-w,d);shape.lineTo(w,d);
  shape.lineTo(w,-d);shape.closePath();
  hole.absarc(0,0,.456,0,turn,false);
  shape.holes.push(hole);
  b.add(new T.ShapeGeometry(shape,16),'steel',zinc,mat4(x,y,z,-half));
  const throat=new T.CylinderGeometry(.456,.45,.14,32,1,true).scale(-1,1,1);
  throat.computeVertexNormals();
  b.add(throat,'steel',black,mat4(x,y-.07,z));
  b.cyl(x,y-.14,z,.478,.478,.011,'steel',seal,0,0,0,32);
  for(let i=0;i<7;i++){
    const r=.118+i*.058;
    b.add(new T.TorusGeometry(r,i===6?.017:.0065,4,32),'steel',
      i===6?black:enamel,mat4(x,y+.006,z,half));
  }
  for(let i=0;i<4;i++)block(b,x,y-.008,z,.019,.017,.967,'steel',black,i*half*.5);
  for(let i=0;i<8;i++){
    const t=i*turn/8,c=Math.cos(t),s=Math.sin(t);
    b.cyl(x+c*.487,y+.005,z+s*.487,.019,.019,.015,'steel',black,0,0,0,6);
  }
}

function condenser(b,print,x,z,y,w,h,d){
  const top=y+h;
  b.boxC(x,y+(h-.176)*.5+.033,z,w-.083,h-.176,d-.09,'steel',enamel,0,0,0,.026);
  block(b,x,y+.074,z,w,.139,d,'steel',black);
  block(b,x,y+.144,z,w-.022,.039,d-.024,'pRust');
  block(b,x,top-.154,z,w-.032,.047,d-.033,'steel',seal);
  housing(b,x,top-.016,z,w*.5,d*.5);
  for(const s of sides){
    const faceZ=z+s*(d*.5-.02),faceX=x+s*(w*.5-.016);
    const ny=h-.353;
    block(b,x,top-.087,faceZ,w,.143,.04,'steel',enamel);
    block(b,faceX,top-.087,z,.035,.143,d-.043,'steel',zinc);
    block(b,x,top-.052,faceZ+s*.021,w-.009,.031,.013,'steel',black);
    block(b,faceX+s*.019,top-.052,z,.013,.031,d-.043,'steel',black);
    // Deep return-air vanes sit behind the pillars.
    block(b,faceX-s*.024,y+h*.5,z,.023,ny+.027,d-.166,'steel',seal);
    const count=Math.round(ny/.059);
    for(let j=0;j<count;j++)
      b.boxC(faceX-.009*s,y+.194+j*(ny/count),z,.053,.02,d-.18,
        'steel',zinc,0,0,-.5*s,0);
    block(b,faceX+.002*s,y+h*.5,z,.034,ny+.034,.046,'steel',enamel);
    block(b,x,y+h*.5,faceZ-s*.017,w-.19,ny+.049,.027,'steel',black);
    block(b,x,y+h*.5,faceZ,w-.249,ny-.006,.028,'pGrey');
    const rot=s===1?0:Math.PI;
    print(7,x-s*.156,y+h*.496,faceZ+s*.0155,.277,.225,rot);
    print(6,x+s*.165,y+h*.491,faceZ+s*.016,.25,.112,rot);
    for(const k of sides){
      const cx=x+k*(w*.5-.068);
      block(b,cx,y+h*.504,faceZ,.099,h-.241,.045,'steel',zinc);
      block(b,cx,top-.099,faceZ+s*.024,.098,.058,.009,'steel',ochre);
      const tx=cx-k*.142;
      for(const l of sides){
        b.cyl(cx,y+h*.5+ny*.431*l,faceZ+s*.024,.017,.017,.022,'steel',seal,half,0,0,6);
        block(b,tx,y+h*.5+l*.062,faceZ+s*.028,.047,.037,.055,'steel',black);
      }
      block(b,tx,y+h*.5,faceZ+s*.048,.025,.135,.026,'steel',zinc);
    }
    // The hot grille stays clear. Powder survives in the lee of the rim.
    const k=w>d?1:-1;
    const dx=x+k*(w*.5-.101),dz=z+s*(d*.5-.087);
    b.sphere(dx,top-.017,dz,.148,'snow',0xffffff,.756,.199,.625,10);
    b.sphere(dx-.071*k,top-.017,dz+s*.017,.147,'snow',0xffffff,1.043,.148,.472,9);
    if(s<0)b.sphere(dx,top-.017,dz+.091,.161,'snow',0xffffff,.573,.171,1.24,11);
    b.sphere(x-s*(w*.5-.05),y-.007,z+s*.129,.189,'snow',0xffffff,1.167,.57,2.42,10);
    b.sphere(x-s*(w*.5+.068),y-.008,z+s*.225,.177,'snow',0xffffff,.687,.291,1.71,10);
  }
}

const handlers=[[4.25,-2.4,1.5,.9,1.2],[2.6,2.7,1.2,.7,1.4]];
export function roofBoxes(y,solid){
  for(const [x,z,w,h,d] of handlers)
    solid(x-w*.5,y,z-d*.5,x+w*.5,y+h,z+d*.5,'steel',zinc,'metal',false);
}

export function roofPlant(b,root,mats,y,print){
  const rotor=impeller(),wheels=[],metal=mats.steel.clone();
  metal.name='Relay / ventilator blades';
  metal.userData.snowCov=false;metal.roughness=.57;
  for(const [x,z,w,h,d] of handlers){
    condenser(b,print,x,z,y,w,h,d);
    const fan=new T.Mesh(rotor,metal);
    fan.name='Relay / air handler';
    fan.position.set(x,y+h-.091,z);
    fan.receiveShadow=true;
    wheels.push(fan);root.add(fan);
  }
  for(const s of sides){
    const p=2.54+s*.065;
    cable(b,[[p,y+.269,2.019],[p,y+.257,1.92],[p,y+.095,1.774],
      [p,y+.056,1.589],[p,y+.036,.44]],.032,'steel',s===1?black:0x7f5b37);
    b.cyl(p,y+.269,2.006,.053,.053,.052,'steel',black,half,0,0,10);
  }
  block(b,2.54,y+.059,.452,.333,.119,.212,'steel',black);
  block(b,2.54,y+.119,.452,.355,.031,.233,'pGrey');
  for(const dz of [.81,1.51])block(b,2.54,y+.049,dz,.291,.094,.041,'steel',zinc);
  let speed=0;
  return (dt,on)=>{
    speed+=((on?1:0)-speed)*(1-Math.exp(-dt*(on?1.56:.746)));
    if(speed<.0001)return;
    wheels[0].rotation.y+=dt*speed*5.7;
    wheels[1].rotation.y+=dt*speed*7.4;
  };
}

// Keep attachments in the frames that actually move. An offset dish can
// be shot out and realigned without any static struts left in mid-air.
export function dishBase(b,y,print){
  const x=-3.5,z=-.5;
  for(const [h,r,f] of [[.224,.571,.049],[.319,.553,.033],[1.271,.499,.045],
      [1.892,.47,.058],[2.016,.526,.06]]){
    b.cyl(x,y+h,z,r,r+.008,f,'steel',h===1.271?black:zinc,0,0,0,20);
  }
  for(let i=0;i<8;i++){
    const a=i*turn/8,c=Math.cos(a),s=Math.sin(a),r=i%2?.783:.691;
    const at=(w,h)=>[x+c*w,y+h,z+s*w];
    beam(b,at(r-.035,.168),at(.476,.71),.091,.045,'steel',enamel);
    b.cyl(...at(r,.193),.037,.049,.089,'steel',black,0,0,0,6);
    b.cyl(...at(.528,2.043),.028,.028,.051,'steel',black,0,0,0,6);
  }
  for(const k of sides){
    const dx=x-.511;
    block(b,dx,y+.973,z+k*.147,.128,.513,.168,'steel',seal);
    block(b,dx-.066,y+.973,z+k*.147,.041,.47,.154,'pGrey');
    for(let j=0;j<6;j++)block(b,dx-.092,y+1.017+j*.026,z+k*.147,.026,.013,.118,'steel',black);
    const px=x-k*.093;
    cable(b,[[px,y+.614,z-.479],[px,y+.736,z-.564],[px-k*.089,y+1.206,z-.524],
      [px-k*.11,y+1.496,z-.446],[px-k*.086,y+1.917,z-.409]],.028,'steel',black);
    for(const h of [.784,1.341,1.785])
      block(b,px-k*(h<1?.025:.103),y+h,z-(h<1?.518:h<1.4?.457:.373),
        .119,.036,.188,'steel',zinc);
  }
  block(b,x,y+1.481,z-.468,.336,.249,.058,'steel',seal);
  print(7,x,y+1.476,z-.499,.284,.206,Math.PI);
  print(6,-2.972,y+.862,-.512,.273,.173,half);
  block(b,x,y+.723,z+.493,.333,.301,.061,'steel',seal);
  print(6,x,y+.722,z+.528,.287,.222);
  // Hinge strip, insulated conduits and the rear of the alignment unit.
  block(b,-.8,y+.577,1.295,.896,.962,.033,'steel',black);
  block(b,-.8,y+.557,1.269,.836,.868,.027,'pGrey');
  print(10,-.866,y+.731,1.253,.556,.311,Math.PI);
  for(let i=0;i<7;i++)block(b,-.914,y+.241+i*.039,1.247,.492,.017,.028,'steel',black);
  block(b,-.483,y+.562,1.248,.048,.286,.067,'steel',black);
  for(const s of sides){
    for(const d of [.296,.852])
      block(b,-.8+s*.483,y+d,1.358,.061,.117,.089,'steel',zinc);
    block(b,-.8+s*.501,y+.622,1.61,.026,.74,.511,'steel',black);
    block(b,-.8+s*.516,y+.622,1.61,.024,.682,.459,'pGrey');
    print(s===1?7:6,-.8+s*.531,y+.703,1.61,.367,.226,s*half);
    for(let i=0;i<4;i++)
      block(b,-.8+s*.539,y+.341+.048*i,1.61,.027,.022,.293,'steel',black);
  }
}

export function dishDrive(yoke,dish,skin,zAt){
  // Bearings and a bank of air-cooled fins at the rear of the gearmotor.
  for(let i=0;i<28;i++){
    const a=(i+.5)*turn/28,c=Math.cos(a),s=Math.sin(a);
    yoke.cyl(.551*c,.079,.551*s,.026,.026,.034,'steel',black,0,0,0,6);
    if(!(i%2))block(yoke,.623*c,.019,.623*s,.023,.084,.044,'steel',i%4?ochre:seal,-a);
  }
  for(const k of sides){
    yoke.cyl(.813*k,.85,.05,.143,.143,.089,'steel',zinc,0,0,half,16);
    yoke.cyl(.861*k,.85,.05,.072,.087,.025,'steel',black,0,0,half,8);
    for(let i=0;i<6;i++){
      const a=turn*i/6;
      yoke.cyl(.865*k,.85+Math.cos(a)*.111,.05+Math.sin(a)*.111,
        .014,.014,.025,'steel',seal,0,0,half,6);
    }
    const x=k*.689;
    beam(yoke,[x,.182,.505],[x,.771,.235],.066,.055,'steel',enamel);
    block(yoke,x,.185,.423,.163,.121,.281,'steel',black);
    block(yoke,x,.551,.312,.093,.602,.049,'steel',zinc);
    for(const side of sides)
      block(yoke,x+side*.055,.514,.313,.025,.636,.082,'steel',black);
    // Service loops are captured at the elevation pivot and termination box.
    const v=k*.528;
    cable(yoke,[[v,.85,.052],[v,.842,.213],[v*.674,.615,.432],
      [v*.56,.337,.564],[v*.91,.233,.275]],.027,'steel',black);
    for(let j=0;j<5;j++)block(yoke,.976+k*.169,.323+.055*j,.215,.024,.015,.26,'steel',black);
  }
  for(let i=0;i<6;i++)
    yoke.cyl(.976,.45,.443+i*.036,.15,.15,.014,'steel',enamel,half,0,0,16);
  yoke.cyl(.977,.45,.659,.124,.124,.064,'steel',black,half,0,0,14);
  yoke.cyl(.977,.45,.692,.079,.079,.009,'steel',zinc,half,0,0,12);
  cable(yoke,[[.98,.751,.121],[.913,.797,.333],[.766,.612,.46],
    [.666,.403,.564],[.542,.19,.437]],.022,'steel',seal);
  cable(yoke,[[-.747,.627,.174],[-.834,.406,.326],[-.653,.186,.584],
    [-.316,.144,.512],[-.243,.069,.406]],.021,'steel',seal);
  // Spokes pin the reflector skin to the rings. Front face seams are
  // rendered in reflector coordinates so they travel through both axes.
  for(let i=0;i<12;i++){
    const a=i*turn/12, c=Math.cos(a), s=Math.sin(a);
    for(const r of [.58,1.21,1.846]){
      dish.cyl(c*r,s*r,zAt(r)+.048,.028,.032,.108,'steel',zinc,half,0,0,6);
      dish.cyl(c*r,s*r,zAt(r)+.112,.024,.024,.031,'steel',black,half,0,0,6);
    }
    const at=(angle,r,d)=>[Math.cos(angle)*r,Math.sin(angle)*r,zAt(r)+d];
    beam(dish,at(a,1.19,.103),at(a+turn/12,1.831,.056),.023,.018,'steel',enamel);
    beam(dish,at(a,.358,.219),at(a,1.23,.095),.044,.022,'steel',zinc);
  }
  for(const r of [.404,1.817])
    dish.add(new T.TorusGeometry(r,.023,5,40),'steel',black,mat4(0,0,zAt(r)+.085));
  const feed=zAt(0)-1.25;
  for(let i=0;i<4;i++)
    dish.cyl(0,0,feed-.068+i*.047,.166+i*.016,.166+i*.016,.016,'steel',
      i===3?black:enamel,half,0,0,16);
  dish.cyl(0,0,feed+.136,.172,.172,.016,'steel',seal,half,0,0,16);
  dish.cyl(0,0,feed+.15,.068,.084,.022,'steel',ochre,half,0,0,12);
  // The thin transition at patch seams softens when projected below a pixel.
  skin.onBeforeCompile=sh=>{
    sh.vertexShader='varying vec2 reflector;\n'+sh.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nreflector=position.xy;');
    sh.fragmentShader='varying vec2 reflector;\n'+sh.fragmentShader.replace(
      '#include <lights_physical_fragment>',`
        float r=length(reflector);
        float angle=atan(reflector.y,reflector.x+.00001)*1.9098593;
        float strip=abs(fract(angle+.5)-.5)*r*.523599;
        float edge=min(strip,abs(r-1.203));
        float px=clamp(length(fwidth(reflector)),.001,.052);
        float seam=(1.-smoothstep(.003,.006+px,edge))*(1.-.69*smoothstep(.007,.042,px));
        float guard=smoothstep(1.847,1.879,r)*step(.5,fract((angle+.85)*.25));
        float sheet=fract(floor(angle)*.732+step(1.2,r)*.414);
        float rim=1.-smoothstep(1.968,2.,r);
        float oxidation=smoothstep(.47,.651,diffuseColor.r);
        diffuseColor.rgb*=mix(vec3(1.11,1.174,1.189),vec3(.846,.811,.744),sheet);
        diffuseColor.rgb*=1.-seam*.64;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.319,.039,.021),guard*rim*(.93-.52*oxidation));
        roughnessFactor=clamp(.384+oxidation*.226+seam*.149+guard*.18,.39,.863);
        metalnessFactor=.584-.49*guard;
        #include <lights_physical_fragment>
      `);
  };
  skin.customProgramCacheKey=()=> 'relay-reflector-v1';
}
