// A frozen river, built once in route metres. The route moves as a single
// group. A checkpoint jump only changes index ranges and visible stands.
import { THREE as T, G, clamp, smooth, lerp, mulberry32 } from './core.js';
import { W } from './world.js';
import { M } from './mats.js';
import { fieldGradient } from './atmosphere.js';
import { mat4, canvasTex } from './geom.js';
import { trackCell, trackForest } from './trees.js';
import { Panels, H, TAU, sides } from './motor-kit.js';
import { WireBatch } from './wire-batch.js';

const START=-480,END=3360,STEP=2.5,CELL=120;
const offsets=[0,.65,1.48,2.45,3.52,4.65,5.89,7.19,8.96,11.1,13.5,
  16.3,19.7,23.9,29.5,36,43.8,54,68,85,106,131,162,202,256,330,430];
const width=offsets.length;
const ramp=(a,b,x)=>smooth((x-a)/(b-a));
const belt=(d,a,b,c,e)=>ramp(a,b,d)*(1-ramp(c,e,d));
const {abs,sin,cos,max,min}=Math;

// The western sluices, bridge approaches, hanging ice and eastern works
// each cut a different profile into the continuous banks.
function profile(d,side){
  const lake=belt(d,1920,2140,2330,2530);
  const gorge=belt(d,1050,1260,1530,1720);
  const gates=side===-1?belt(d,435,500,580,674):0;
  const mill=side===1?belt(d,1670,1740,1868,1950):0;
  const viaduct=belt(d,885,936,944,1008);
  const headland=side===-1?belt(d,2530,2810,2985,3160):0;
  const reach=22.6+side*2.27*sin(.023*d)+3.8*sin(.014*d+.8*side)+
    1.14*sin(.075*d-side)+.67*sin(.124*d+1.2*side);
  let edge=lerp(reach,17.4+.87*sin(d*.083+side),gorge);
  edge=lerp(edge,20.5,viaduct);
  edge=lerp(edge,21.,gates+mill);
  edge=lerp(edge,18.7,headland);
  edge+=lake*(29+8*sin(.012*d+side)+5.2*cos(.036*d-2*side));
  return {edge:max(16.38,edge),side,gorge,lake,gates,mill,viaduct,headland};
}

function relief(p,d,u){
  const {side,gorge,lake,gates,mill,viaduct,headland}=p;
  const a=d+.41*u+13*side;
  const shelf=.64*sin(.31*a+.28*u)+1.49*sin(.104*a-u*.14)+1.92*sin(.058*a+.047*u);
  const spine=.47*sin(.018*a+side)+.35*cos(.051*d-.18*u)+.24*sin(.16*a);
  const drift=.36+.09*sin(.31*a)+.11*cos(.63*d-.7*u);
  const lip=ramp(0,2.5,u)*drift;
  let h=lip+(1-lake*.7)*(ramp(1.5,13,u)*(2.34+shelf*.37)+
    ramp(6,44,u)*(7.3+spine*4.5+shelf));
  // Rise abruptly at the foot of the gorge, with broken ledges above.
  const rock=u+.54*sin(.34*d)+.9*sin(.143*a)+.4*sin(.61*d);
  h+=gorge*(ramp(2.4,9.2,rock)*(10.2+shelf)+ramp(7.25,15.2,rock)*(9.2+2.65*spine)
    +ramp(14,31,rock)*(13+6*spine+2*shelf));
  h+=viaduct*ramp(5,16,u)*(10.8-shelf*.3);
  h=lerp(h,lip+2.2*ramp(1.8,6,u)+ramp(16,27,u)*(12+shelf),gates+mill);
  h=lerp(h,lip+ramp(3,23,u)*(15.2+2*shelf)+ramp(21,43,u)*9.3,headland);
  h+=ramp(28,119,u)*(27+14*sin(.025*d-side)+6*spine+3*shelf);
  h+=ramp(79,233,u)*(42+24*sin(.014*a+side)+18*spine+3.5*shelf);
  return max(0,h);
}

// A tile of branching tension cracks. Red is the deep fissure, green its
// splintered shoulder, blue trapped air. Mips preserve thin strokes in motion.
function fractureMap(){
  const rand=mulberry32(7409),n=512,bytes=new Uint8Array(n*n*4);
  function chip(x,y,size,gain){
    const r=size*2.3+1;
    for(let j=Math.ceil(y-r);j<=y+r;j++)for(let i=Math.ceil(x-r);i<=x+r;i++){
      const d=Math.sqrt((x-i)**2+(y-j)**2),k=((j&511)*n+(i&511))*4;
      bytes[k]=max(bytes[k],gain*(1-ramp(.11*size,.69*size+.43,d)));
      bytes[k+1]=max(bytes[k+1],gain*(1-ramp(.4*size,r,d)));
    }
  }
  function split(x,y,dir,len,r,depth){
    const base=dir;
    for(let t=0;t<len;){
      const s=min(len-t,4+rand()*17);
      dir=lerp(dir,base,.31)+(rand()-.5)*.81;
      for(let j=0;j<s;j+=.83){
        chip(x+j*cos(dir),y+j*sin(dir),r*(1-.6*t/len),227-rand()*57);
      }
      x+=s*cos(dir);y+=s*sin(dir);t+=s;
      if(depth>0&&rand()<.19)split(x,y,dir+(rand()<.5?-1:1)*(.39+rand()),
        min(len*.38,19+rand()*93),r*.59,depth-1);
    }
  }
  for(let i=0;i<18;i++)split(rand()*n,rand()*n,TAU*rand(),67+rand()*323,.55+rand()*1.44,2);
  for(let i=0;i<710;i++){
    const x=rand()*n,y=rand()*n;
    for(let j=0;j<9;j++){
      const ix=Math.round(x+rand()*8)&511,iy=Math.round(y+rand()*5)&511;
      bytes[(iy*n+ix)*4+2]=50+rand()*201;
    }
  }
  for(let i=3;i<bytes.length;i+=4)bytes[i]=rand()*255;
  const tex=new T.DataTexture(bytes,n,n);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.generateMipmaps=true; tex.anisotropy=4;
  tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;
  tex.needsUpdate=true;
  return tex;
}

function riverMaterial(cracks){
  const mat=new T.MeshStandardMaterial({
    name:'Wind-scoured ice road',map:M.ice.map,normalMap:M.ice.normalMap,
    roughness:.63,metalness:0,envMapIntensity:.63,
  });
  mat.normalScale.setScalar(.39);
  mat.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,{
      iceBreak:{value:cracks},snowGrain:{value:M.snow.map},
      skyField:W.sky.material.uniforms.lattice,rimFog:{value:W.fogColor},
      zenith:W.sky.material.uniforms.top,
    });
    sh.vertexShader='attribute vec4 river; varying vec4 vRiver; varying vec2 vRun;\n'+sh.vertexShader
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        vRun=vec2(position.x,-position.z);vRiver=river;`);
    sh.fragmentShader=`
      varying vec4 vRiver; varying vec2 vRun;
      uniform sampler2D iceBreak,snowGrain,skyField;
      uniform vec3 rimFog,zenith;
      ${fieldGradient}
      float strip(float x,float w,float aa){
        return 1.-smoothstep(max(0.,w-aa),w+aa,abs(x));
      }
      `+sh.fragmentShader
      .replace('#include <map_fragment>',`#include <map_fragment>
        // The ski cuts, old double tracks, snow and ice are one surface.
        // No decals competing for depth at a grazing angle.
        vec2 p=vRun;
        vec3 bank=fieldSlope(skyField,p*vec2(.17,.079));
        vec3 drift=fieldSlope(skyField,mat2(.71,-.23,.18,.096)*p+bank.x*.68);
        vec2 broken=p*vec2(.044,.037)+vec2(bank.x*.044,drift.x*.007);
        vec4 vein=texture2D(iceBreak,broken);
        vec3 snow=texture2D(snowGrain,p*.135+vec2(0.,bank.x*.18)).rgb;
        float wind=bank.x*.54+drift.x*.46;
        float surface=wind+.25*(vein.a-.5);
        float lane=p.x-vRiver.x;
        float edge=abs(lane)-7.78+1.37*(wind-.5);
        float road=1.-smoothstep(-1.15,.47,edge);
        float piled=strip(edge,.36,.29);
        float crust=smoothstep(.39,.69,surface+vRiver.y+vRiver.z*.38);
        float cover=max(piled,max(crust,road*smoothstep(.01,.53,surface+.13+vRiver.y)));
        float path=abs(lane-.31*(bank.x-.5))-2.46;
        float aa=max(.051,fwidth(lane));
        float trench=abs(path)-.93;
        float marks=strip(trench,.245,aa+.038);
        float plough=strip(abs(trench)-.337,.077,aa);
        float ski=strip(abs(lane+.19)-.56,.055,aa);
        float centre=strip(lane+.19,.21,aa);
        float traction=(.85+.15*cos(26.*p.y+abs(trench)*12.)*
          (1.-smoothstep(.04,.19,fwidth(p.y))));
        float traffic=clamp(marks*traction+.64*centre+.89*ski,0.,1.)*
          (.93-.42*wind)*(1.-smoothstep(.09,.6,aa));
        float glaze=clamp(cover*(1.-.55*traffic),0.,1.);
        vec3 core=vec3(.016,.063,.089)+diffuseColor.rgb*vec3(.11,.192,.23);
        core+=vec3(.28,.43,.52)*(vein.g+.24*vein.b);
        core*=1.-.57*vein.r;
        vec3 powder=snow*mix(vec3(.69,.78,.89),vec3(1.06),wind);
        powder*=1.-.29*traffic+.091*plough;
        diffuseColor.rgb=mix(core,powder,glaze)*vRiver.w;`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=mix(.185+.16*vein.g,.78,glaze);`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        vec2 tilt=vec2(-drift.y,drift.z)*(.021+glaze*.112);
        tilt.x+=.063*sign(trench)*sign(path)*plough;
        normal=normalize(mix(normal,nonPerturbedNormal,.31+.49*glaze)+
          mat3(viewMatrix)*vec3(tilt.x,0.,tilt.y));`)
      .replace('#include <opaque_fragment>',`
        vec3 eye=normalize(vViewPosition);
        vec3 bounce=reflect(-eye,normal)*mat3(viewMatrix);
        float rim=1.-clamp(dot(eye,normal),0.,1.);
        vec3 sky=mix(rimFog,zenith,smoothstep(.08,.77,bounce.y));
        float reflection=(1.-glaze)*rim*rim*rim;
        outgoingLight=mix(outgoingLight,sky*vRiver.w,.53*reflection);
        #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey=()=>'river-ice';
  return mat;
}

function bankMaterial(){
  const mat=new T.MeshStandardMaterial({
    name:'Snow over fractured slate',map:M.snow.map,normalMap:M.snow.normalMap,
    roughness:.86,envMapIntensity:.55,
  });
  mat.normalScale.setScalar(.44);
  mat.onBeforeCompile=sh=>{
    sh.uniforms.slate={value:M.rock.map};
    sh.vertexShader='attribute vec2 shelf; varying vec3 vShelf;\n'+sh.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvShelf=vec3(shelf,normal.y);');
    sh.fragmentShader='varying vec3 vShelf; uniform sampler2D slate;\n'+sh.fragmentShader
      .replace('#include <map_fragment>',`#include <map_fragment>
        vec3 rock=texture2D(slate,vMapUv*.87).rgb;
        float fault=texture2D(slate,vMapUv*vec2(1.39,.32)).g;
        float snow=smoothstep(.49,.86,vShelf.z+.47*(rock.g+fault-.21)+vShelf.x);
        diffuseColor.rgb=mix(rock*vec3(.86,.99,1.12)+.015,
          diffuseColor.rgb*vec3(.84,.89,.957),snow)*vShelf.y;`);
  };
  mat.customProgramCacheKey=()=>'river-banks';
  return mat;
}

// Index rows in mileage order. Advancing downriver changes only the two
// draw ranges. Normals are continuous even across vegetation cell borders.
function landscape(group,materials){
  const count=(END-START)/STEP+1,riverWidth=11,banks=2*width;
  function strip(n,channels,key,material){
    const g=new T.BufferGeometry(),points=new Float32Array(3*n*count);
    const uv=new Float32Array(2*n*count),data=new Float32Array(channels*n*count);
    g.setAttribute('position',new T.BufferAttribute(points,3));
    g.setAttribute('uv',new T.BufferAttribute(uv,2));
    g.setAttribute(key,new T.BufferAttribute(data,channels));
    const m=new T.Mesh(g,material);
    m.name=material.name;m.frustumCulled=false;m.receiveShadow=true;group.add(m);
    const rowCount=(n-(n===banks?2:1))*6;
    const index=new (n*count>65535?Uint32Array:Uint16Array)(rowCount*(count-1));
    let k=0;
    for(let j=0;j<count-1;j++)for(let i=0;i<n-1;i++){
      if(n===banks&&i===width-1)continue;
      const a=j*n+i;
      // Always use the same diagonal. Trees use these exact triangles too.
      const back=n===banks&&i<width;
      index[k++]=a; index[k++]=back?a+n:a+1; index[k++]=back?a+1:a+n;
      index[k++]=a+n+1; index[k++]=back?a+1:a+n; index[k++]=back?a+n:a+1;
    }
    g.setIndex(new T.BufferAttribute(index,1));
    return {g,points,uv,data,rowCount};
  }
  const ice=strip(riverWidth,4,'river',materials.river);
  const bank=strip(banks,2,'shelf',materials.bank);
  for(let j=0;j<count;j++){
    const d=START+j*STEP,L=profile(d,-1),R=profile(d,1);
    // A shallow winding track through a wide flat channel. The full
    // +/-14 metre riding envelope stays on the horizontal water plane.
    const xrow=[-L.edge,.57-L.edge,-15,-8.45,-3.4,0,3.4,8.45,15,R.edge-.57,R.edge];
    const wander=.52*sin(d*.031)+.32*sin(d*.074)+.19*sin(.14*d+.8);
    const flurry=.058*sin(.069*d)+.042*sin(.028*d+1.63)-.175*L.lake-.069*L.gorge;
    const span=1-.31*belt(d,928,934,945,951)-.19*belt(d,1801,1808,1814,1821);
    for(let i=0;i<xrow.length;i++){
      const k=j*riverWidth+i,x=xrow[i],edge=x<0?L.edge:R.edge;
      const lip=ramp(edge-3.2,edge,abs(x));
      ice.points.set([x,0,-d],k*3);
      ice.uv.set([x*.104,d*.104],k*2);
      ice.data.set([wander,flurry,lip,span*(1-.19*lip)],k*4);
    }
    for(const p of [L,R])for(let i=0;i<width;i++){
      const u=offsets[i],x=p.side*(u+p.edge),y=relief(p,d,u);
      const k=j*banks+(p.side===1?width:0)+i;
      bank.points.set([x,y,-d],k*3);
      bank.uv.set([d*.127+y*.013,(x+p.side*y)*.126],k*2);
      const ribs=.073*sin(.55*d+.49*u)+.072*cos(.35*d-.82*u);
      const shade=.79+.16*ramp(0,4,u)+ribs*.46-.12*p.gorge*(1-ramp(0,28,u));
      bank.data.set([ribs-.086*p.gorge,shade],k*2);
    }
  }
  ice.g.computeVertexNormals();bank.g.computeVertexNormals();
  // Interpolate from the actual strip, including the bend between rows.
  // This avoids hovering roots on the steep shelves near the falls.
  function height(x,d,shade=0){
    const row=clamp((d-START)/STEP,0,count-1);
    const j=min(count-2,Math.floor(row)),v=row-j;
    const base=j*banks+(x<0?0:width),p=bank.points;
    const u=abs(x)-abs(lerp(p[3*base],p[3*(base+banks)],v));
    if(u<=0)return 0;
    let i=0;
    while(i<width-2&&offsets[i+1]<u)i++;
    const t=min(1,(u-offsets[i])/(offsets[i+1]-offsets[i])),k=base+i;
    if(shade){
      for(let a=0;a<2;a++)for(let b=0;b<2;b++){
        const id=2*(k+a+b*banks)+1;
        const dx=offsets[i+a]-u,dz=(b-v)*STEP;
        bank.data[id]=min(bank.data[id],.93-shade/(1+.39*(dx*dx+dz*dz)));
      }
    }
    const y0=p[k*3+1],y1=p[(k+1)*3+1],y2=p[(k+banks)*3+1],y3=p[(k+banks+1)*3+1];
    return t+v<1?y0+(y1-y0)*t+(y2-y0)*v:y3+(y2-y3)*(1-t)+(y1-y3)*(1-v);
  }
  function window(a,b){
    const lo=clamp(Math.floor((a-START)/STEP),0,count-1);
    const hi=clamp(Math.ceil((b-START)/STEP),lo,count-1);
    for(const s of [ice,bank])s.g.setDrawRange(lo*s.rowCount,(hi-lo)*s.rowCount);
  }
  return {height,window};
}

function clearing(side,d,u){
  if(u>64)return false;
  if(abs(d-940)<13||abs(d-1810)<8)return true;
  for(const line of powerRuns)for(const [at,bank,x] of line)
    if(bank===side&&abs(d-at)<5&&abs(u-x)<5)return true;
  return side<0?
    abs(d-540)<50||abs(d-1506)<29||abs(d-2920)<58:
    abs(d-84)<24||abs(d-1310)<25||abs(d-1800)<76;
}

function populate(terrain,start){
  const random=mulberry32(29023+start*37),trees=[[],[],[]],rocks=[],scrub=[];
  const ground=terrain.height;
  for(const side of sides){
    // Stands grow in irregular pockets, with a few younger trees near
    // the ice and denser groups along the high ridgeline.
    for(let i=0;i<168;i++){
      const d=start+CELL*random(),p=profile(d,side);
      const u=2.3+random()**1.54*112;
      if(clearing(side,d,u)||(p.gorge>.46&&u<23))continue;
      const grove=.63+.28*sin(.085*d+.068*u)+.28*cos(.176*d-.34*u);
      if(random()>grove*(u<12?.55:1)*(1-.48*p.lake))continue;
      const x=side*(u+p.edge),k=random();
      const h=ground(x,d);
      if(abs(ground(x+1,d)-h)>1.24)continue;
      const s=(u<7?.58:.86)+random()*.83;
      ground(x,d,.41);
      trees[k<.46?0:k<.76?1:2].push(mat4(x,h-.25*s,-d,
        (random()-.5)*.082,random()*TAU,(random()-.5)*.097,s,s*(.84+.33*random()),s));
    }
    for(let i=0;i<25;i++){
      const d=start+CELL*random(),p=profile(d,side),u=random()**2*17;
      if(clearing(side,d,u))continue;
      const s=.28+random()**2*(2.3+3.56*p.gorge);
      const x=side*max(14.65+1.52*s,p.edge+u-.51);
      const y=ground(x,d,.29);
      rocks.push(mat4(x,y-.27*s,-d,random()*.24,TAU*random(),(random()-.5)*.25,
        s,s*(.76+.66*random()),s));
    }
    for(let i=0;i<18;i++){
      const d=start+CELL*random(),p=profile(d,side),u=.28+random()**2*7;
      if(clearing(side,d,u)||p.gorge>.76)continue;
      const x=side*(p.edge+u),s=.62+random()*.79;
      scrub.push(mat4(x,ground(x,d)-.052,-d,0,random()*TAU,0,s,s,s));
    }
  }
  return trackCell(trees,scrub,rocks,W.geo);
}

const charcoal=0x263239,steel=0x566266,rust=0x894834,oxide=0xaf5031,cream=0xe3ded2;
const slate=0x737e81,cement=0x9b9c96,pine=0x315653,snow=0xeff7ff,safety=0xe3a23c;
const lantern=new T.Color(1.92,.86,.231),red=new T.Color(2.42,.092,.023);
const windowBlue=new T.Color(.131,.218,.283);
const beamBox=new T.BoxGeometry(),plaque=new T.PlaneGeometry();
const vertical=new T.Vector3(0,1,0),dir=new T.Vector3(),rotation=new T.Quaternion();

function enamel(){
  return canvasTex(1024,512,(c,w,h,r)=>{
    const labels=['ЛЕДОВАЯ ТРАССА','ВОДОСБРОС','МОСТ  07','НАСОСНАЯ','РАДИОПОСТ','110 кВ','ОПАСНО','СЕВЕР'];
    for(const [i,t] of labels.entries()){
      const x=i%2*512,y=Math.floor(i/2)*128;
      c.save();c.translate(x,y);
      c.fillStyle=i===6?'#8f331f':i%2?'#264844':'#253e52';
      c.fillRect(0,0,512,128);c.strokeStyle=c.fillStyle='#f0e9d5';c.lineWidth=4;
      c.strokeRect(9,9,494,110);
      c.textAlign='center';c.textBaseline='middle';c.font='bold 73px Arial';
      c.fillText(t,256,68,455);
      c.fillStyle='#111c21';
      for(const a of [20,492])for(const b of [20,108])c.fillRect(a-3,b-3,6,6);
      c.restore();
    }
    for(let i=0;i<3200;i++){
      c.fillStyle=i%3?'#17233144':'#f0e9d529';
      c.fillRect(r()*w,r()*h,r()*9,r()*4);
    }
  },{repeat:false,seed:532});
}

function finishes(fractures,plates){
  return {
    river:riverMaterial(fractures),bank:bankMaterial(),
    shell:new T.MeshStandardMaterial({
      name:'Riverside steel and enamel',vertexColors:true,roughness:.7,metalness:.16,
      map:M.pWhite.map,normalMap:M.pWhite.normalMap,normalScale:new T.Vector2(.48,.48),
      color:new T.Color(3.1,3.52,4.28),envMapIntensity:.58,
    }),
    light:new T.MeshBasicMaterial({name:'Station glazing',vertexColors:true}),
    sign:new T.MeshStandardMaterial({name:'Number plates',map:plates,roughness:.71}),
    ice:new T.MeshStandardMaterial({
      name:'Hanging ice',vertexColors:true,map:M.ice.map,
      normalMap:M.ice.normalMap,normalScale:new T.Vector2(.43,.43),
      roughness:.31,metalness:.027,envMapIntensity:.88,
    }),
  };
}

// Use the shared indexed primitive writer, with local finishes so disposing
// this chapter never touches another level's vehicle or scenery resources.
class Works extends Panels {
  beam(a,b,size,color=steel,depth=size){
    dir.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
    const h=dir.length();
    rotation.setFromUnitVectors(vertical,dir.normalize());
    this.add(beamBox,(a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5,
      size,h,depth,color,0,0,0,'shell',rotation);
  }
  light(x,y,z,w,h,d,c=lantern){this.block(x,y,z,w,h,d,c,0,0,0,0,'light');}
  plate(i,x,y,z,w,angle=0){
    this.block(x,y,z,w+.12,w*.25+.105,.09,charcoal,0,angle);
    this.add(plaque,x+.052*sin(angle),y,z+.052*cos(angle),w,w*.25,1,0xffffff,
      0,angle,0,'sign',null,[i%2*512,Math.floor(i/2)*256,512,256]);
  }
  finish(group,mats){
    for(const [key,b] of this.batch){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(b.p,3));
      if(key!=='sign')g.setAttribute('color',new T.Float32BufferAttribute(b.c,3));
      if(key!=='light'){
        g.setAttribute('normal',new T.Float32BufferAttribute(b.n,3));
        if(key!=='sign')for(let i=0;i<b.uv.length;i++)b.uv[i]*=key==='ice'?.22:.43;
        g.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2));
      }
      g.setIndex(b.idx);g.computeBoundingSphere();
      const mesh=new T.Mesh(g,mats[key]);
      mesh.name=group.name+' / '+key;
      mesh.castShadow=key==='shell'||key==='ice';
      mesh.receiveShadow=key!=='light';
      group.add(mesh);
    }
    this.batch.clear();
  }
}

function rail(b,x,y,z,length,alongZ=false){
  for(const h of [.49,.98])
    b.block(x,y+h,z,alongZ?.059:length,.06,alongZ?length:.059,safety);
  const n=Math.ceil(length/2.38);
  for(let i=0;i<=n;i++){
    const offset=(i/n-.5)*length;
    b.block(x+(alongZ?0:offset),y+.51,z+(alongZ?offset:0),.073,1.02,.073,steel);
  }
}

function watchHouse(b,x,y,z,w,h,depth,paint=pine){
  b.block(x,y+h*.5,z,w,h,depth,paint);
  b.block(x,y+.29,z,w+.14,.58,depth+.12,cement);
  const front=z+depth*.5,top=y+h;
  for(const side of sides){
    const slope=-side*.274;
    b.block(x+side*w*.25,top+.07*w,z,w*.54+.5,.185,depth+.93,rust,0,0,slope);
    b.block(x+side*w*.25,top+.07*w+.144,z,w*.54+.52,.14,depth+.89,snow,0,0,slope);
    b.block(x+side*(w*.5-.13),top-.5*h,front+.06,.21,h+.16,.16,cream);
    b.block(x+side*w*.5,top-.186,z,.17,.22,depth+.45,steel);
    // Narrow end windows catch light as the bank slides past the rider.
    for(let k=0;k<3;k++){
      const dz=z+depth*(k-1)*.28;
      b.block(x+side*w*.505,top-1.42,dz,.095,1.5,depth*.214,charcoal);
      b.light(x+side*(w*.505+.061),top-1.42,dz,.048,1.23,depth*.185,k===1?lantern:windowBlue);
    }
  }
  b.block(x,top+.14*w+.12,z,.21,.19,depth+1.01,snow);
  b.block(x,top+.038*w,front,.75*w,.083*w,.13,paint);
  b.block(x,top+.098*w,front,.36*w,.05*w,.13,paint);
  b.block(x,top-.12,front,w+.21,.24,.18,cream);
  const bays=Math.floor(w/2.35);
  for(let i=0;i<bays;i++){
    const a=x+((i+.5)/bays-.5)*w;
    b.block(a,top-1.43,front+.05,1.94,1.47,.12,charcoal);
    b.light(a,top-1.43,front+.135,1.68,1.25,.065,i%3?windowBlue:lantern);
    b.block(a,top-1.43,front+.198,.062,1.38,.085,steel);
    b.block(a,top-1.22,front+.193,1.77,.059,.07,steel);
    b.block(a,top-2.19,front+.17,2.04,.092,.35,snow);
  }
  b.rod(x-w*.31,top+.88,z-.23*depth,.19,2.9,charcoal);
  b.rod(x-w*.31,top+2.28,z-.23*depth,.34,.31,steel,0,0,9,.39);
}

const powerRuns=[
  [[-160,-1,16],[19,-1,7],[168,-1,10],[342,-1,13],[464,-1,26],[606,-1,25],
    [747,-1,8],[885,-1,21],[1046,-1,18],[1172,-1,31]],
  [[1650,1,20],[1753,1,29],[1901,1,26],[2055,1,9],[2177,1,7],
    [2298,-1,9],[2441,-1,9],[2592,-1,9],[2760,-1,13],[2875,-1,17]],
];
const conductors=[[-3.94,15.14],[3.94,15.14],[-2.88,19.12],[2.88,19.12],[0,22.7]];

function pylon(b){
  const rows=[[0,2.48],[4.7,1.84],[9.1,1.18],[13.28,.72],[16.35,.61],[20.27,.52]];
  for(const a of sides)for(const c of sides){
    const x=a*2.48,z=c*2.48;
    b.block(x,-2.31,z,1.26,5.41,1.26,cement);
    b.block(x,.44,z,.85,.2,.85,charcoal);
    for(let i=1;i<rows.length;i++){
      const [y,w]=rows[i-1],[top,r]=rows[i];
      const foot=[a*w,y,c*w],head=[a*r,top,c*r];
      b.beam(foot,head,.154,steel);
      if(a===1)b.beam(head,[-a*r,top,c*r],.103,steel);
      else b.beam([c*r,top,a*r],[c*r,top,-a*r],.103,steel);
      b.beam(foot,[-a*r,top,c*r],.085,slate);
      b.beam(foot,[a*r,top,-c*r],.085,slate);
    }
    b.beam([a*.52,20.27,c*.52],[0,22.7,0],.107,steel);
  }
  for(const [x,y] of conductors){
    if(!x)continue;
    b.block(x*.5,y+1.18,0,abs(x)+.32,.17,.65,steel);
    b.beam([x,y+1.18,0],[.6*Math.sign(x),y-.18,0],.12,steel);
    b.rod(x,y+.65,0,.061,1.31,charcoal,0,0,6);
    for(let k=0;k<5;k++)b.rod(x,y+.16+k*.158,0,.172,.076,0x386061,0,0,7,.74);
  }
  b.plate(5,0,4.05,2.02,1.58);
}

function electricity(terrain,materials,put,wires){
  const prototype=new T.Group(),b=new Works();
  prototype.name='110 kV / lattice';pylon(b);b.finish(prototype,materials);
  for(const run of powerRuns){
    let last;
    for(const [d,side,u] of run){
      const x=side*(profile(d,side).edge+u),y=terrain.height(x,d,.58)+.92;
      const tower=prototype.clone();
      tower.position.set(x,y,-d);put(tower,d,8);
      if(last)for(const [dx,dy] of conductors){
        const path=[],sag=min(4.02,(d-last.d)*.022)*(dx?1:.72);
        for(let i=0;i<=16;i++){
          const t=i/16;
          path.push([lerp(last.x,x,t)+dx,lerp(last.y,y,t)+dy-4*t*(1-t)*sag,-lerp(last.d,d,t)]);
        }
        wires.path(path,dx?.033:.024);
      }
      last={x,y,d};
    }
  }
}

// A few pairs of painted depth poles still trace the old winter road.
// Shoved-up slabs of ice stay right under the waterline of either bank.
function shoreline(b,start){
  const rand=mulberry32(695763+start*3);
  for(const side of sides){
    for(let i=0;i<2;i++){
      const z=-10-60*i-rand()*25,d=start-z;
      if(rand()<.26||abs(d-940)<14||abs(d-1810)<8)continue;
      const x=side*(15.32+rand()*.56),h=1.56+rand()*.52;
      b.block(x,.5*h-.08,z,.118,h,.12,cream);
      for(let j=0;j<3;j++)b.block(x,h-.396*j-.134,z,.124,.19,.126,oxide);
      b.light(x,h-.23,z+.074,.098,.06,.019);
    }
    for(let i=0;i<6;i++){
      const d=start+CELL*rand(),p=profile(d,side);
      const x=side*(p.edge-rand()*min(p.edge-16.3,1.9+p.lake*26));
      const s=(.54+rand()**2*1.14)*min(1,(abs(x)-14.4)/2.53);
      for(let j=0;j<4;j++){
        const ox=x+s*(rand()-.5)*1.32,z=start-d+s*(j-1.5)*.64;
        const h=s*(.15+.19*rand()),r=s*(.5+.89*rand());
        const tilt=.18+.39*rand(),rz=side*(rand()-.5)*1.31;
        b.rod(ox,0,z,r,h,j===0?0x739aa6:0xc5e5e6,tilt,rz,5,.87,'ice');
        b.rod(ox,.475*h,z,r*.86,.11*h,snow,tilt,rz,5,1,'ice');
      }
    }
  }
}

function landing(b){
  for(const x of [-9,-4.5,0,4.5,9])for(const z of [-3,2,7]){
    b.rod(x,.72,z,.22,2.65,rust);
    b.rod(x,1.82,z,.28,.24,steel);
    b.rod(x,2.07,z,.24,.07,snow);
    if(x<9)b.beam([x,.14,z],[x+4.5,1.43,z],.15,steel);
  }
  b.block(0,1.54,1.8,19.1,.44,11.7,slate);
  b.block(0,1.8,1.8,19.2,.096,11.82,snow);
  watchHouse(b,-3.6,1.83,.18,8.31,3.66,6.57,oxide);
  rail(b,-3.78,1.86,7.1,10.58);rail(b,9.08,1.86,1,10,true);
  b.plate(0,-3.67,2.56,7.25,4.82);
  // A hand winch, with a suspended hook and an angled trussed jib.
  b.rod(5,2.27,4,.83,.93,charcoal);
  b.rod(5,4.6,4,.37,4.39,safety);
  b.rod(5,6.82,4,.51,.25,rust);
  b.beam([5,5.82,2.37],[5,6.27,9.17],.26,safety,.37);
  b.beam([5,3.52,4],[5,6.01,7.5],.19,safety);
  b.link([5,6.88,4],[5,6.38,9.14],.036,charcoal);
  b.link([5,6.13,9.14],[5,3.42,9.14],.036,charcoal);
  b.hoop(5,3.15,9.14,.26,.07,oxide,0,H);
  b.rod(5,4.15,3.69,.43,1.04,steel,0,H);
}

function sluice(b){
  b.block(0,5.59,-2.3,66.6,12.93,11.75,cement);
  b.block(0,11.75,.58,67.4,1.07,12.37,slate);
  b.block(0,12.34,.58,67.52,.17,12.55,snow);
  for(let i=-2;i<=2;i++){
    const x=12.4*i;
    b.block(x,5.17,3.69,11.67,11.45,.51,charcoal);
    b.block(x,5.26,4.09,9.67,10.93,.48,pine);
    for(let k=0;k<8;k++)b.block(x,1.21+k*1.27,4.42,9.86,.36,.23,steel);
    for(const side of sides){
      b.block(x+side*4.48,5.33,4.62,.37,10.94,.28,pine);
      b.block(x+side*5.14,5.33,4.39,.54,10.82,.27,rust);
      b.beam([x,.54,4.73],[x+side*4.51,5.24,4.73],.25,slate);
      b.beam([x+side*4.51,5.24,4.73],[x,10.41,4.73],.25,slate);
      b.light(x+side*4.56,11.82,6.84,.49,.21,.22);
    }
    for(let k=0;k<14;k++){
      const h=.49+(.5+.5*sin(k*2.85+i))**2*(i===1?6.3:1.29);
      b.rod(x+(k-6.5)*.713,.47*h,4.86,.68,h,0x93c5ce,.13,0,5,.17,'ice');
    }
    b.block(x,.07,6.05,10,.24,3.38,snow,.087);
  }
  for(let i=-3;i<3;i++){
    const x=(i+.5)*12.4;
    b.block(x,5.01,5.18,2.36,12.26,3.96,cement);
    b.block(x,2.76,7.03,2.09,7.24,2.27,slate,-.22);
    b.block(x,10.48,7.26,2.34,.52,.23,oxide);
    b.block(x,7.59,7.27,2.34,.15,.24,cream);
  }
  rail(b,0,12.45,6.41,65.8);
  watchHouse(b,-23.47,12.44,.16,13.82,4.77,8.24,0x4d706b);
  b.plate(1,-23.47,11.75,6.92,7.65);
  for(const x of [-7,8]){
    for(const z of [-2.5,4.46]){
      b.block(x,12.77,z,1.95,.78,.87,steel);
      b.beam([x,13,z],[x,20,.5+.38*z],.63,safety);
    }
    b.block(x,18.3,1,.46,.32,3.9,safety);
  }
  b.block(.5,20.36,1,18.6,1.11,3.68,safety);
  b.block(.5,21,1,18.74,.19,3.75,snow);
  rail(b,.5,21.13,2.59,18.3);
  b.block(4,18.86,2.83,2.74,2.35,2.1,oxide);
  b.light(4,19.22,3.89,2.42,1.19,.11,windowBlue);
  for(const x of [-2.6,-1.6])b.link([x,19.91,1],[x,14.49,1],.047,charcoal);
  b.block(-2.1,14.43,1,1.53,.56,.7,charcoal);
}

function viaduct(b){
  for(const side of sides){
    for(const x of [20.7,32.9]){
      b.block(x*side,4.93,0,2.79,11.14,9.36,cement);
      b.block(x*side,1.21,0,3.26,3.16,10.03,slate);
      b.block(x*side,9.82,0,3.36,.81,10.36,slate);
      b.block(x*side,6.27,4.79,2.88,.27,.2,oxide);
    }
    const z=side*4.16;
    b.block(0,11.29,z,79,.93,.81,rust);
    b.block(0,18.46,z,33.33,.45,.54,oxide);
    b.block(0,18.74,z,33.4,.15,.58,snow);
    for(let i=-5;i<5;i++){
      const x=4.16*i,y=abs(i)%2===1?11.75:18.46;
      b.beam([x,y,z],[x+4.16,30.21-y,z],.47,oxide,.38);
      b.block(x,y,z,.93,.82,.51,rust);
      if(i%2===0){
        b.block(x,15.03,z,.28,6.59,.29,oxide);
        if(side===1)b.block(x,18.4,0,.46,.39,8.56,rust);
      }
    }
    for(let i=-9;i<10;i++){
      const x=4.16*i;
      b.block(x,10.84,z,.51,1.13,.98,oxide);
      b.block(x,10.35,z,.86,.22,1.16,steel);
      if(side===1)b.block(x,11.35,0,.35,.59,8.34,steel);
    }
    rail(b,0,12.16,side*3.74,72);
    for(const x of [-20.8,-8.32,8.32,20.8])b.light(x,12.21,z,.45,.25,.38);
    b.block(0,11.46,side*1.72,72,.68,.35,steel);
  }
  b.block(0,11.86,0,79,.41,8.6,slate);
  b.block(0,12.13,0,79,.14,8.78,snow);
  for(let i=-2;i<2;i++)for(const side of sides)
    b.beam([8.32*i,18.29,side*4.05],[8.32*(i+1),18.29,-side*4.05],.17,steel);
  b.plate(2,0,11.24,4.82,6.6);
}

function cascade(b,seed,width){
  const rand=mulberry32(seed);
  const shades=[0x568695,0x71a1ad,0x9cc4ce,0xb6dee1,0xd8f6f5];
  for(let i=0;i<width;i++){
    const x=i-(width-1)*.5,peak=1-(x*1.79/width)**2;
    const height=6.2+peak*(16+2.67*sin(x*.51)+2.4*rand());
    const z=.57+1.92*rand()+.56*sin(x*.57);
    const r=1.1+rand()*1.28;
    b.rod(x,height*.46,z-1.14,r*1.1,height*1.02,steel,-.14,0,5,.74);
    b.rod(x,height*.9,z-2.54,r,.52,snow,0,0,6,.74);
    for(let j=0;j<3;j++){
      const h=height*(.52+.47*rand()),a=x+j*.39-.34,dz=z+j*.36;
      const y=height-h*.5;
      b.rod(a,y,dz,.36+rand()*.59,h,shades[j+1],-.12,0,6,1.42,'ice');
      b.rod(a,y-h*.51,dz+h*.061,.025,h*.32,shades[j+2],0,0,5,13,'ice');
    }
    const h=2.5+peak*(1.4+rand()*5.31);
    b.rod(x,h*.446,z+2.76,r,h,shades[i%3],-.117,0,7,.42,'ice');
    b.rod(x,h*.83,z+2.35,r*.54,h*.32,snow,-.068,0,7,.46,'ice');
    b.rod(x,.51,z+3.22,r*1.28,1.79,0xd2e7ed,-.15,.11,6,.66,'ice');
  }
}

function pipeway(b){
  for(const side of sides){
    const x=side*22.35;
    for(const z of [-2.1,2.1]){
      b.block(x,5.07,z,1.18,11.56,1.18,cement);
      b.block(x,.67,z,1.86,2.04,1.86,slate);
      b.block(x,8.8,z,1.23,.61,1.23,oxide);
    }
    b.beam([x,2.34,-2.1],[x,7.63,2.1],.32,rust);
    b.beam([x,2.34,2.1],[x,7.63,-2.1],.32,rust);
    b.block(x,10.92,0,2.09,.89,6.3,steel);
    const z=side*2.35;
    b.block(0,10.65,z,65,.27,.31,steel);
    b.block(0,12.24,z,65,.27,.31,rust);
    for(let j=-13;j<13;j++){
      const y=abs(j)%2?10.65:12.24;
      b.beam([j*2.5,y,z],[(j+1)*2.5,22.89-y,z],.146,rust);
      if(side>0)b.block(j*2.5,12.26,0,.22,.28,5.05,steel);
    }
    const offset=side*.96;
    b.rod(0,13.31,offset,.86,60,side>0?pine:oxide,0,H,16);
    b.rod(0,14.046,offset,.19,59.88,snow,0,H,9);
    for(let x=-28;x<=28;x+=4)
      b.rod(x,13.31,offset,.953,.19,x%8?slate:safety,0,H,14);
    b.rod(-30,7.34,offset,.86,12.09,steel,0,0,16);
    b.rod(-30,13.31,offset,.88,1.73,steel,0,0,16);
    b.rod(-30,13.44,offset,.94,1.2,slate,0,H,12);
    rail(b,0,12.47,z,56);
  }
  b.plate(6,-10,11.72,2.7,4.66);
  for(const x of [-21,21])b.light(x,13.71,2.37,.29,.34,.29);
}

function pumpHouse(b){
  b.block(0,1,-1,55,4.31,15.51,cement);
  b.block(0,3.23,-1,55.17,.21,15.64,snow);
  for(const u of [-12.7,0]){
    b.block(u,8.48,0,12.61,10.34,11.47,pine);
    b.block(u,7.06,5.78,12.61,6.54,.15,slate);
    for(let j=-2;j<=2;j++){
      const x=u+j*2.34;
      b.block(x,11.04,5.95,2.16,3.16,.31,charcoal);
      b.light(x,11.04,6.13,1.92,2.88,.13,(j+3)%3?windowBlue:lantern);
      b.block(x,11.12,6.24,2.15,.11,.12,steel);
      b.block(x,11.04,6.23,.085,3.1,.14,steel);
      b.block(x,7.1,5.95,.25,6.74,.23,cement);
    }
    b.block(u,13.49,0,13.12,.58,12.73,oxide);
    b.block(u,13.91,0,13.13,.28,12.84,snow);
    b.block(u-6.16,8.36,6.11,.51,10.25,.48,cement);
    b.block(u,5.64,6.11,12.47,.32,.52,rust);
  }
  b.plate(3,-6.27,13.4,6.68,8.14);
  for(const x of [12.18,21.79]){
    b.rod(x,8.53,-.13,4.13,10.4,steel,0,0,18);
    for(let k=0;k<5;k++)b.rod(x,3.79+k*2.42,-.13,4.23,k===3?1.24:.22,k===3?oxide:slate,0,0,18);
    b.rod(x,13.93,-.13,4.31,.47,cream,0,0,18,.87);
    b.rod(x,14.34,-.13,3.97,.54,snow,0,0,18,.13);
    b.rod(x,15.07,-.13,.58,1.73,pine);
    b.rod(x,15.93,-.13,.77,.25,snow);
    b.rod(x,6.58,4,.49,7.38,rust);
    b.hoop(x,5.81,4.65,.53,.071,safety);
    b.rod(x,5.81,4.26,.11,.77,steel,H);
  }
  for(const x of [-14.6,-6.4]){
    for(let j=0;j<7;j++)b.rod(x,16.11+2.64*j,-2.48,1.22-j*.06,2.64,j%2?cream:oxide,0,0,14,.95);
    b.rod(x,33.44,-2.48,.91,.44,charcoal,0,0,14);
    b.light(x,33.89,-2.48,.27,.47,.27,red);
  }
  rail(b,-7,3.37,6.64,40.16);
}

function relay(b,top){
  const mast=top+.34;
  b.block(0,top-5.4,0,22,10.81,16.6,cement);
  b.block(0,top+.14,0,22.36,.31,16.87,snow);
  watchHouse(b,-5.63,mast,2,8.9,3.91,7.7,oxide);
  b.plate(4,-5.63,mast+4.07,6.09,5.74);
  rail(b,0,mast,8.06,21.5);
  for(let i=0;i<8;i++){
    const y=mast+4.85*i,w=2.66-.26*i,r=w-.26,c=i%2?cream:oxide;
    for(const a of sides)for(const k of sides){
      const toe=[2+a*w,y,k*w],head=[2+a*r,y+4.85,k*r];
      b.beam(toe,head,.235,c);
      b.beam(toe,[2-a*r,y+4.85,k*r],.127,c);
      b.beam(toe,[2+a*r,y+4.85,-k*r],.127,c);
      if(a>0)b.beam(head,[2-r,y+4.85,k*r],.181,steel);
      else b.beam([2+k*r,y+4.85,r],[2+k*r,y+4.85,-r],.181,steel);
    }
  }
  for(const [y,x,r] of [[9,-.91,2.29],[18,4.73,2.88],[30,1,1.82]]){
    const h=mast+y;
    b.link([2,h,0],[x,h,2.62],.22,steel);
    b.rod(x,h,2.85,r*.38,.92,cream,H,0,20,2.64);
    b.hoop(x,h,3.31,r,.119,steel);
    for(let j=0;j<3;j++){
      const a=j*TAU/3;
      b.link([x+r*sin(a),h+r*cos(a),3.32],[x,h,3.31+r*.78],.058,steel);
    }
    b.rod(x,h,3.31+r*.78,.21,.63,charcoal,H);
  }
  b.rod(2,mast+42,0,.23,7.9,oxide);
  b.light(2,mast+46.21,0,.63,.73,.63,red);
  for(const a of sides){
    b.block(2+a*1.53,mast+35.29,0,2.97,.15,.16,steel);
    b.block(2+a*2.94,mast+35.63,0,.55,3.31,.36,cream);
    b.light(2+a*1.93,mast+14.95,0,.38,.47,.38,red);
  }
}

export function buildIceValley(root){
  const route=new T.Group();
  route.name='Winter road / frozen river';
  const cracks=fractureMap(),plates=enamel(),materials=finishes(cracks,plates);
  const terrain=landscape(route,materials),chunks=new Map(),segments=[];
  const wires=new WireBatch();
  function put(group,d,radius){
    route.add(group);segments.push({group,d,radius});
  }
  function site(name,d,x,angle,radius,build){
    const group=new T.Group(),b=new Works();
    group.name=name;group.position.set(x,0,-d);group.rotation.y=angle;
    build(b);b.finish(group,materials);put(group,d,radius);
  }
  for(let s=START;s<END;s+=CELL){
    chunks.set(s,{visible:true,userData:{forest:populate(terrain,s)}});
    site('Pressure ice',s,0,0,CELL+3,b=>shoreline(b,s));
  }
  const forest=trackForest(chunks,W.geo,W.mat);
  route.add(forest);
  electricity(terrain,materials,put,wires);
  site('Winch landing',84,26,-H,12,landing);
  site('Western spillway',540,-26,H,35,sluice);
  site('Bridge 07',940,0,0,7,viaduct);
  site('Icefall / east',1310,24,-H,22,b=>cascade(b,5703,34));
  site('Icefall / west',1506,-24,H,28,b=>cascade(b,7103,46));
  site('Heating mains',1810,0,0,4,pipeway);
  site('Pump house',1826,31,-H,30,pumpHouse);
  const top=terrain.height(-56,2920)+2.1;
  site('Hilltop relay',2920,-56,H,13,b=>relay(b,top));
  for(const x of [-32,-74])for(const z of [2887,2956])
    wires.path([[-56,top+29.55,-2922],[x,terrain.height(x,z),-z]],.046);
  wires.build(route);root.add(route);
  let disposed=false;
  function update(distance,dt){
    if(disposed)return;
    route.position.z=distance;
    const range=clamp(2.75/(W.fogDensity||.008),176,475);
    const lo=distance-range,hi=distance+range;
    terrain.window(lo,hi);
    const x=G.camera?.position.x??0,z=(G.camera?.position.z??2)-distance;
    for(const [s,cell] of chunks){
      cell.visible=s<hi&&s+CELL>lo;
      if(cell.visible)cell.userData.forest.refresh(x,z);
    }
    for(const {group,d,radius} of segments)group.visible=abs(d-distance)<range+radius;
  }
  function dispose(){
    if(disposed)return;
    disposed=true;
    route.removeFromParent();route.remove(forest);
    // The forest shares its tree and rock geometries with the main world.
    forest.traverse(o=>{if(o.isInstancedMesh)o.dispose();});
    const owned=new Set();
    route.traverse(o=>{if(o.geometry)owned.add(o.geometry);});
    for(const g of owned)g.dispose();
    for(const m of Object.values(materials))m.dispose();
    cracks.dispose();plates.dispose();
    route.clear();chunks.clear();segments.length=0;
  }
  update(G.s||0,0);
  return {update,dispose};
}
