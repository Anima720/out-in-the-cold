// Flood lamps and snow detail are anchored to the collision layout.
// The beams share one mesh. Ground light is part of the existing terrain mask
// so it follows the snow even when a player digs a fighting position.
import { THREE as T, mulberry32 } from './core.js';
import { beam, block, cable, sign } from './industry.js';
import { lampGrid } from './relay-lamps.js';
import { mat4 } from './geom.js';
import { section } from './station-sections.js';

const steel=0x465458, dark=0x212b30, yellow=0xc18335;
const gateZ=-30.08;
// Base, fixture height, footprint centre and beam radius. No posts in gaps.
export const lamps=[
  [-5.196,gateZ,5.1,-1.5,-25,3.77],
  [ 5.196,gateZ,5.1, 1,-33.2,3.63],
  [-15,-30,4.5,-17.7,-23.6,3.55],
  [ 18,-30,4.5, 15.4,-23.1,3.7],
  [-30,-9.4,4.6,-23.4,-11.8,3.6],
  [ 30,-9.4,4.6, 24.1,-7.8,3.6],
  [-6,26,4.15,-1.4,22.6,3.3],
  [ 6,26,4.15, 2.3,28.3,3.15],
];

// Compression straightens the contact faces. A gathered end and a
// sewn hem remain visible above and below the dark edge of each course.
export function firingLine(b,mats,x0,x1){
  const halves=[{rows:[{},{},{}]},{rows:[{},{},{}]}];
  if(!mats.sacking){
    mats.sacking=(mats.burlap||mats.tarp||mats.concrete).clone();
    delete mats.sacking.userData.indoor;
    mats.sacking.userData.snowCov=false;
    mats.sacking.vertexColors=true;
    mats.sacking.name='Relay / oilcloth and twine';
  }
  const rng=mulberry32(x0>0?275:1834),light=new T.Color();
  const half=12,shape=v=>Math.sign(v)*Math.abs(v)**.49;
  const cloth=new T.SphereGeometry(1,half,6),p=cloth.attributes.position;
  const rgb=new T.BufferAttribute(new Float32Array(p.count*3),3);
  cloth.setAttribute('color',rgb);
  const seed=Array.from({length:p.count},(_,i)=>[shape(p.getX(i)),shape(p.getY(i)),shape(p.getZ(i))]);
  const hems=Array.from({length:half},()=>new T.Vector3());
  for(let row=0;row<3;row++){
    const spans=row===1?[.4,.71,.76,.33,.36,.79,.665,.385]:[.723,.79,.687,.727,.755,.718];
    let edge=x0;
    for(let i=0;i<spans.length;i++){
      const width=i===spans.length-1?x1-edge:spans[i];
      const phase=rng()*6.28;
      light.set([0xe2d5ad,0xd9d1b9,0xe6dec6,0xbdb99e][rng()*4|0]);
      for(let i=0;i<p.count;i++){
        const [x,y,z]=seed[i],end=x**8;
        const wrinkle=.046*Math.sin(x*16+y*2+phase)+.026*Math.sin(22*x-5*z);
        const gather=1-end*.261+wrinkle;
        const v=y*gather+.089*Math.sin(x*4+phase)+.071*end;
        p.setXYZ(i,x+.023*y*z,v,z*(gather+.047*Math.sin(y*10-3*x+phase)));
        const ao=(.95-.35*Math.abs(y)**3-.24*end)*(1+2.86*wrinkle);
        rgb.setXYZ(i,light.r*ao,light.g*ao,light.b*ao);
      }
      cloth.computeVertexNormals();
      const m=mat4(edge+width/2,.144+row*.322+.025*rng(),-7.25+.069*(rng()-.5),
        .077*(rng()-.5),.149*(rng()-.5),.074*(rng()-.5),width*.55,.197,.344);
      const group=edge+width*.5<(x0+x1)*.5?0:1;
      const finish=section(b,halves[group].rows[row]);
      b.add(cloth,'sacking','keep',m,1.89);
      for(let j=0;j<half;j++){
        const v=hems[j].fromBufferAttribute(p,(half+1)*3+j).applyMatrix4(m);
        v.y+=.008*Math.cos(3*j+phase);
      }
      const tape=new T.TubeGeometry(new T.CatmullRomCurve3(hems,true),16,.0087,3,true);
      b.add(tape,'sacking',0xb6a388,null,2.5);
      finish();
      edge+=width;
    }
  }
  return halves;
}

function lightVolume(root,power,heads){
  const pos=[],angle=[],fade=[],indices=[],dots=[],bank=[],order=[];
  const ax=new T.Vector3(),ay=new T.Vector3(),up=new T.Vector3(0,1,0);
  const sides=20;
  for(const [p,target,axis,r] of heads){
    const slot=order.length;order.push(slot);
    dots.push(...p.toArray());
    const base=pos.length/3,len=p.distanceTo(target);
    ax.crossVectors(axis,up).normalize();ay.crossVectors(axis,ax).normalize();
    for(let j=0;j<=sides;j++){
      const a=Math.PI*2*j/sides;
      const outward=ax.clone().multiplyScalar(Math.cos(a)).addScaledVector(ay,Math.sin(a));
      const normal=outward.clone().addScaledVector(axis,-r/len).normalize();
      // End below the surface. Actual snow depth terminates the beam.
      for(const v of [0,1.24]){
        const w=p.clone().addScaledVector(axis,len*v).addScaledVector(outward,.16+r*v*.81);
        pos.push(...w.toArray());angle.push(...normal.toArray());fade.push(v);bank.push(slot);
      }
      const k=base+j*2;
      if(j<sides)indices.push(k,k+1,k+2,k+1,k+3,k+2);
    }
  }
  const geometry=new T.BufferGeometry();
  for(const [key,data,width] of [['position',pos,3],['normal',angle,3],['distanceAlong',fade,1],['slot',bank,1]])
    geometry.setAttribute(key,new T.Float32BufferAttribute(data,width));
  geometry.setIndex(indices);
  const optics={transparent:true,forceSinglePass:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false};
  // Aim through the covered samples. Interpolating at the centre of an edge
  // pixel on a nearly edge-on triangle can extrapolate far past the lamp.
  const air=new T.Mesh(geometry,new T.ShaderMaterial({...optics,side:T.DoubleSide,uniforms:{power,pools:power.pools},
    vertexShader:`attribute float distanceAlong,slot;
      uniform vec4 pools[8];
      centroid varying vec3 vNormal,vRay;centroid varying float dist;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        vRay=-p.xyz;vNormal=normalMatrix*normal;
        dist=distanceAlong;gl_Position=pools[int(slot)].w>.5?projectionMatrix*p:vec4(2.,2.,2.,1.);
      }`,
    fragmentShader:`uniform float power;
      centroid varying vec3 vNormal,vRay;centroid varying float dist;
      void main(){
        if(!(dist>=0.&&dist<=1.25))discard;
        float d=length(vRay);
        float f=abs(dot(normalize(vRay),normalize(vNormal)));
        float local=smoothstep(.4,3.7,d)*(1.-smoothstep(32.,96.,d));
        float halo=.038*exp(-1.86*dist)+.14*exp(-13.*dist);
        gl_FragColor=vec4(1.,.62,.28,halo*f*f*power*local);
      }`}));
  air.name='Relay • suspended snow';air.renderOrder=3;root.add(air);
  const lights=new T.BufferGeometry();
  lights.setAttribute('position',new T.Float32BufferAttribute(dots,3));
  lights.setAttribute('slot',new T.Float32BufferAttribute(order,1));
  const lens=new T.Points(lights,new T.ShaderMaterial({...optics,uniforms:{power,pools:power.pools,res:{value:720}},
    vertexShader:`uniform float res; varying float am; attribute float slot; uniform vec4 pools[8];
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*p;
        gl_PointSize=clamp(1.88*res*projectionMatrix[1][1]/max(1.,-p.z),2.,94.);
        am=pools[int(slot)].w*smoothstep(1.,3.,-p.z)*(1.-smoothstep(28.,145.,-p.z));
      }`,
    fragmentShader:`uniform float power;varying float am;
      void main(){
        vec2 xy=gl_PointCoord-.5;
        float d=length(xy);
        float glint=exp(-15.*d)*2.+.063*exp(-d*5.)+.123*exp(-abs(xy.y)*68.-abs(xy.x)*8.);
        gl_FragColor=vec4(1.,.61,.25,power*am*glint*(1.-smoothstep(.19,.5,d)));
      }`}));
  lens.name='Relay • floodlight lenses';lens.renderOrder=4;
  lens.onBeforeRender=r=>{lens.material.uniforms.res.value=r.getRenderTarget()?.height||r.domElement.height;};
  root.add(lens);
}

function checkpoint(b,s,brush,power){
  const heads=[],fixture=new T.BoxGeometry(1,1,1);
  for(const [x,z,h,tx,tz,r] of lamps){
    const at=new T.Vector3(x,h,z),to=new T.Vector3(tx,-.05,tz);
    const axis=to.clone().sub(at).normalize();
    const rot=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(at,to,new T.Vector3(0,1,0)));
    function metal(a,dy,f,w,height,d,key,color){
      const p=new T.Vector3(a,dy,-f).applyQuaternion(rot).add(at);
      b.add(fixture,key,color,new T.Matrix4().compose(p,rot,new T.Vector3(w,height,d)));
    }
    b.cyl(x,h*.5,z,.068,.092,h,'steel',steel,0,0,0,8);
    b.cyl(x,.4,z,.117,.122,.8,'steel',dark,0,0,0,8);
    for(const y of [.42,.65,2.29,h-.51])b.cyl(x,y,z,.127,.127,.105,'paint',y<1?yellow:steel,0,0,0,8);
    block(b,x,h-.45,z,.22,.36,.195,'paint',steel);
    metal(0,0,0,.68,.435,.24,'steel',dark);
    metal(0,0,.128,.597,.339,.037,'steel',0x909087);
    const face=new T.Matrix4().compose(at.clone().addScaledVector(axis,.158),rot,new T.Vector3(1,1,1));
    metal(0,.227,.116,.707,.042,.47,'steel',steel);
    for(let i=-2;i<=2;i++)metal(i*.119,0,.189,.014,.335,.018,'dark',dark);
    for(const side of [-1,1]){
      metal(side*.359,0,.04,.026,.47,.312,'paint',steel);
      const p=new T.Vector3(side*.38,0,0).applyQuaternion(rot).add(at);
      beam(b,p.toArray(),[x,h-.53,z],.069,.046,'steel',steel);
    }
    const p=at.clone().addScaledVector(axis,.225);
    heads.push([p,to,axis,r,at,face]);
    const yaw=Math.atan2(tx-x,tz-z);
    brush.paint(1,tx,tz,r*1.26,r*1.81,1,.98,yaw,true);
    brush.paint(1,x*.34+tx*.66,z*.34+tz*.66,r*.8,r*1.37,1,.49,yaw,true);
    brush.paint(0,x,z,.135,.14,.55,.64,0,true);
  }
  s.lampGrid=lampGrid(s.root,power,heads);
  lightVolume(s.root,power,heads);
  for(const side of [-1,1]){
    const x=5.196*side,far=side<0?-15:18;
    // Clip each feed to the lamp posts on its own side of the opening.
    for(const [px,py,pz] of [[x,4.57,gateZ],[far,3.98,-30]])
      block(b,px,py,pz,.252,.204,.209,'pGrey');
    cable(b,[[x,4.57,gateZ],[(x+far)/2,3.62,-30.04],[far,3.98,-30]],.019);
    // Hinges, pin plates and a white edge on the open leaves.
    for(const y of [.38,1.89])block(b,x,y,-30.2,.21,.148,.317,'steel',dark);
    block(b,x,2.31,-31.55,.117,.042,3.04,'snow',0xffffff);
  }
  block(b,6.6,2.701,-31.2,2.62,.074,2.63,'snow',0xffffff);
  block(b,6.6,2.278,-30.151,1.84,.431,.169,'paint',steel);
  sign(s.root,[6.6,2.28,-30.059],1.768,.393,'КПП   07','',0,'#283939','#ffe6b1');
  for(let i=0;i<4;i++){
    block(b,6.6+(i-1.5)*.327,1.604,-30.014,.305,.126,.017,'pilot',0);
  }
  // Service gate leaf seen from the west.
  block(b,5.471,1.165,-31.25,.071,2.24,1.019,'paint',0x4e6262);
  for(const dz of [-.5,.5])block(b,5.427,1.165,-31.25+dz,.057,2.21,.044,'steel',dark);
  block(b,5.404,1.172,-31.532,.05,.04,.168,'steel',0xa6a8a3);
}
export function stairRail(b,steps,rise){
  // Measure the rail between posts fixed to tread centres. Its landing
  // section is level and no end projects back across the entrance.
  const x=9.631,low=3.35,high=low-(steps-1)*.5,roof=steps*rise;
  function upright(z,y){
    block(b,x,y+.017,z,.127,.042,.147,'steel',dark);
    b.cyl(x,y+.5,z,.032,.033,1,'steel',steel,0,0,0,7);
  }
  for(let i=0;i<steps;i++){
    const y=(i+1)*rise;
    if(i%2===0||i===steps-1)upright(low-i*.5,y);
    block(b,8.986,y+.006,3.551-i*.5,1.307,.015,.069,'steel',0x957144);
    for(const dz of [.142,.221,.293])block(b,8.966,y+.005,3.6-i*.5-dz,1.22,.013,.017,'steel',0x45484a);
  }
  upright(-4.56,roof);
  for(const dy of [.529,1]){
    beam(b,[x,rise+dy,low],[x,roof+dy,high],.06,.06,'steel',steel);
    beam(b,[x,roof+dy,high],[x,roof+dy,-4.56],.06,.06,'steel',steel);
  }
}

export function radarTruss(b,cols,x,z,h){
  const point=(a,c,j)=>[x+a*(1.19-.065*j),.5+(h-.5)*j/7,z+c*(1.19-.065*j)];
  for(const a of [-1,1])for(const c of [-1,1]){
    const [px,,pz]=point(a,c,0);
    beam(b,point(a,c,0),point(a,c,7),.133,.133,'steel',steel);
    block(b,px,.558,pz,.326,.125,.326,'steel',dark);
    block(b,px,.749,pz,.167,.327,.167,'pRust');
    // The lattice is open through the centre. Only the four actual legs
    // impede a person. The upper braces stay permeable to small arms.
    cols.push([px-.083,.5,pz-.083,px+.083,2.57,pz+.083,'metal','mast']);
    for(let i=0;i<7;i++){
      const u=i%2?a:-a,v=i%2?c:-c;
      if(a===1){
        beam(b,point(-1,c,i+1),point(1,c,i+1),.077,.077,'steel',steel);
        if(i)beam(b,point(u,c,i),point(-u,c,i+1),.059,.055,'steel',steel);
      }
      if(c===1){
        beam(b,point(a,-1,i+1),point(a,1,i+1),.077,.077,'steel',steel);
        beam(b,point(a,v,i),point(a,-v,i+1),.059,.055,'steel',steel);
      }
    }
  }
  block(b,x,h,z,1.784,.154,1.784,'pGrey');
}
// Wind shaves the windward edge and leaves small overhangs on the lee
// face. Both sides of the slab remain legible without another decal.
export function snowLip(b,x,y,z,width,depth,a){
  const g=new T.BoxGeometry(width+.041,.09,depth+.047,14,1,2);
  const p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const u=p.getX(i),v=p.getZ(i);
    const phase=x*3.14+z*.73+u*10.1;
    const ice=Math.sin(phase*.59)+.52*Math.sin(2.123*phase+.93*v);
    const top=.065+.032*ice+.013*Math.cos(phase*.73+5.33*v);
    const bottom=-.026-.069*Math.pow(Math.max(0,Math.sin(phase+3*v)),7);
    p.setXYZ(i,u,p.getY(i)>0?top:bottom,v*(1+.044*ice+.019*Math.sin(phase*2.71)));
  }
  g.computeVertexNormals();
  b.add(g,'snow',0xffffff,mat4(x,y,z,0,a));
}

function equipment(b){
  // Layered snow lips and worn identification bands on the concrete stops.
  for(const [x,z,west] of [[3,-15],[-3.5,-17],[11,-21],[-17,-8,1],[17,-4,1],[-7,-26],[7.5,-27]]){
    const a=west?Math.PI*.5:0;
    function trim(u,v,y,w,h,d,key,c,tilt=0){
      b.boxC(x+u*Math.cos(a)+v*Math.sin(a),y,z-u*Math.sin(a)+v*Math.cos(a),w,h,d,key,c,0,a,tilt,0);
    }
    snowLip(b,x,.94,z,2,.6,a);
    for(const side of [-1,1]){
      for(const face of [-1,1]){
        if(side!==face*Math.sign(x)){
          trim(side*.805,face*.308,.714,.176,.114,.022,'steel',0x414035);
          trim(side*.805,face*.324,.714,.141,.061,.012,'hazard',0xe47d50);
          continue;
        }
        trim(side*.759,face*.307,.669,.324,.213,.02,'steel',0x383839);
        for(const k of [-1,1]){
          trim(side*.759+k*.064,face*.32,.667,.054,.189,.01,'hazard',0xffc255,-.47*face);
          trim(side*(.88+k*.022),face*.304,.28,.022,.064,.016,'steel',0x454134);
        }
        trim(side*.762,face*.303,.511,.329,.032,.012,'hazard',0xe4dfc7);
      }
      trim(side*.68,0,1.067,.174,.031,.031,'steel',dark);
      for(const k of [-1,1])trim(side*.68+.068*k,0,1.004,.029,.131,.031,'steel',dark);
    }
  }
}

// Keep the trim in the same batch as its wooden core. A destroyed stack
// leaves no floating snow caps, straps or boards.
export function crateStack(b,x,z){
  for(const i of [0,1]){
    const w=i?.8:1.2,y=i?1.6:.6,cx=x+.1*i;
    const buried=i?0:.05;
    b.boxC(cx,y-buried*.5,z,w,w+buried,w,'crate',0xffffff);
    snowLip(b,cx,y+w*.5-.004,z,w,w,0);
    for(const f of [-1,1])for(const j of [-1,1]){
      block(b,cx,y+j*(w*.5-.08),z+f*(w*.5+.019),w,.078,.051,'wood',0xa28b63);
      block(b,cx+f*(w*.5+.019),y+j*(w*.5-.08),z,.048,.078,w,'wood',0x917e5b);
      block(b,cx+j*w*.346,y,z+f*(w*.5+.049),.042,w,.018,'steel',0x364342);
    }
  }
}
export function yardDetail(b,s,brush,power){
  checkpoint(b,s,brush,power);
  equipment(b);
}
