// One pattern for the canvas bags in the defences and at the gun post.
// The weathered course is still a single draw per material. Its individual
// vertices belong to the same destructible rows as the twine and bindings.
import { THREE as T,mulberry32 } from './core.js';
import { mat4,canvasTex } from './geom.js';
import { crust } from './winter-crust.js';
import { section } from './station-sections.js';

const tan=[0xe1d9ba,0xe8d8ad,0xcccbac,0xd6c7a2,0xbabc99];
const clamp=v=>Math.min(1,Math.max(0,v));
const point=(x,y,z)=>new T.Vector3(x,y,z);

// A rectangular pattern gives both broad faces enough vertices for folds.
// Blend the duplicate normal at a seam, without welding across its UV cut.
function pattern(){
  const geo=new T.BoxGeometry(2,2,2,10,4,6);
  const {position:p,normal:n}=geo.attributes;
  geo.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(3*p.count),3));
  const grid=[],links=new Map();
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    grid.push([x,y,z,n.getX(i),n.getY(i),n.getZ(i)]);
    const key=Math.round((x+1)*5)+11*Math.round((y+1)*2)+55*Math.round((z+1)*3);
    if(!links.has(key))links.set(key,[]);
    links.get(key).push(i);
  }
  const blend=[...links.values()].filter(v=>v.length>1),avg=new T.Vector3(),u=new T.Vector3();
  const finish=()=>{
    geo.computeVertexNormals();
    for(const group of blend){
      avg.set(0,0,0);
      for(const i of group)avg.add(u.fromBufferAttribute(n,i));
      avg.normalize();
      for(const i of group)n.setXYZ(i,avg.x,avg.y,avg.z);
    }
  };
  return {geo,grid,finish};
}

function bag(b,form,rng,m,top,roof){
  const {geo,grid,finish}=form;
  const {position:p,uv,color}=geo.attributes;
  const phase=rng()*6.283, end=rng()<.5?1:-1;
  const lean=.076*(rng()-.5),tilt=.09*(rng()-.5);
  const light=new T.Color(tan[Math.floor(rng()*tan.length)]);
  const printed=rng(),moss=roof?.77:1;
  const press=top?.109:.045, wave=top?.085:.038;
  const fold=(x,y,z,v)=>{
    const w=end*x, mouth=clamp((w-.3)*1.43),tip=mouth*mouth;
    const support=1/(x**4+y**4+z**4)**.25;
    const pinch=1-.36*tip-.116*x**6;
    const ripple=Math.sin(11*x+phase+1.3*y+z)+.55*Math.sin(23*x+2*y+2*z+phase);
    const fan=Math.sin(13*z-2*y+phase+3*w);
    const ridge=.023*ripple+.082*tip*fan;
    const sag=press*(1-x*x)*(1-z*z);
    const a=x*support*(1+.026*fan-.038*y*y)+.018*z*y;
    const h=y*support*(pinch+.043*ripple+.132*tip*fan-sag)
      +tip*.087+wave*Math.sin((z+x)*3.57+phase)+lean*x+tilt*z;
    const c=z*support*(1-.119*tip+ridge+.064*Math.cos(y*4.8+phase+x*2));
    v.set(a,h,c);
    return Math.max(.146,.963-(top?.118:.28)*Math.abs(y)**3-.178*x**6-.165*tip+ridge*1.87);
  };
  const v=new T.Vector3();
  for(let i=0;i<p.count;i++){
    const [x,y,z,sx,sy,sz]=grid[i],occlusion=fold(x,y,z,v);
    p.setXYZ(i,v.x,v.y,v.z);
    color.setXYZ(i,light.r*occlusion*moss,light.g*occlusion,light.b*occlusion);
    // Two separate print variants and an unprinted back. The integer
    // part selects a print, the repeating cloth follows the same grain.
    const serial=sz!==0&&printed<.78?(printed<.438?1:2):0;
    const u=sx?-z*sx:sz?x*sz:x;
    uv.setXY(i,serial+.5+.483*u,.5+.469*(sy?-z*sy:y));
  }
  finish();
  b.add(geo,'sacking','keep',m,0);
  const path=[];
  function tuck(x,z){
    const v=new T.Vector3();
    fold(x,.082*Math.cos(7*x+z*1.69+phase)-.107,z,v);
    v.x*=1.009;v.z*=1.009;path.push(v.applyMatrix4(m));
  }
  for(let i=0;i<8;i++)tuck(-1+i*.25,-1);
  for(let i=0;i<5;i++)tuck(1,-1+i*.4);
  for(let i=0;i<8;i++)tuck(1-i*.25,1);
  for(let i=0;i<5;i++)tuck(-1,1-i*.4);
  const welt=new T.TubeGeometry(new T.CatmullRomCurve3(path,true),30,.006,3,true);
  b.add(welt,'sacking',0xbdb398,null,0);

  // Folded mouth, with a cord cinched across it. The lower edge sinks
  // into the course, rather than leaving a bright gap under the tongue.
  const tie=[];
  for(let i=0;i<7;i++){
    const v=point(0,0,0);
    fold(end,.087,i/3-1,v);
    tie.push(v.setX(v.x*1.008).applyMatrix4(m));
  }
  b.add(new T.TubeGeometry(new T.CatmullRomCurve3(tie),9,.014,4),'sacking',0x988664,null,0);
  if(top){
    const tip=tie[3];
    b.add(new T.SphereGeometry(.021,6,4),'sacking',0xb3a68c,mat4(tip.x,tip.y,tip.z,0,phase,0,1.12,.87,1.22),0);
  }
}

export function firingLine(b,mats,x0,x1){
  const halves=[{rows:[{},{},{}]},{rows:[{},{},{}]}];
  if(!mats.sacking){
    mats.sacking=(mats.burlap||mats.tarp||mats.concrete).clone();
    delete mats.sacking.userData.indoor;
    mats.sacking.userData.snowCov=false;
    mats.sacking.vertexColors=true;
    mats.sacking.name='Relay / oilcloth and twine';
  }
  const rng=mulberry32(x0>0?275:1834),form=pattern();
  for(let row=0;row<3;row++){
    const spans=row===1?[.4,.71,.76,.33,.36,.79,.665,.385]:[.723,.79,.687,.727,.755,.718];
    let edge=x0;
    for(let i=0;i<spans.length;i++){
      const w=i===spans.length-1?x1-edge:spans[i],cx=edge+w*.5;
      const m=mat4(cx,.15+row*.322+.009*rng(),-7.25+.084*(rng()-.5),
        .117*(rng()-.5),.154*(rng()-.5),.096*(rng()-.5),w*.555,.203,.351);
      const finish=section(b,halves[cx<(x0+x1)*.5?0:1].rows[row]);
      bag(b,form,rng,m,row===2,false);
      finish();edge+=w;
    }
  }
  return halves;
}

export function sandbagRing(b,y){
  const rng=mulberry32(974),form=pattern();
  for(let i=0;i<6;i++){
    const a=-1.264+i*.506;
    const m=mat4(1.5+Math.sin(a)*.887,y+.138,-3.75-Math.cos(a)*.887,
      .053*(rng()-.5),-a+.072*(rng()-.5),.053*(rng()-.5),.258,.177,.201);
    bag(b,form,rng,m,true,true);
  }
}

// The field breastwork uses the same compressed pattern as the relay.
// Retain a single form and one RNG for a complete course of bags.
export function fieldPattern(b){
  const rng=mulberry32(12793),form=pattern();
  return (matrix,top)=>bag(b,form,rng,matrix,top,false);
}

export function clothFinish(mat,stamps,field=false){
  mat.onBeforeCompile=sh=>{
    sh.uniforms.wovenIce={value:crust()};
    sh.uniforms.bagPrint={value:stamps};
    sh.vertexShader='varying vec4 vBag;\n'+sh.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvBag=vec4(position,normal.y);');
    sh.fragmentShader='varying vec4 vBag;uniform sampler2D wovenIce,bagPrint;\n'+sh.fragmentShader
      .replace('#include <lights_physical_fragment>',`
        vec4 fleck=texture2D(wovenIce,(vBag.xz+vBag.y*.22)*.68);
        vec4 large=texture2D(wovenIce,vBag.xz*.184+vBag.y*.07);
        float ridges=texture2D(roughnessMap,vRoughnessMapUv*1.46).g;
        float nest=step(4.,vBag.y),hBag=vBag.y-nest*4.3;
        float pile=hBag+.098*(large.b-.5)+.061*(fleck.b-.5);
        float snowLine=mix(${field?'.469':'.851'},.186,nest);
        float exposed=smoothstep(snowLine-.051,snowLine+.085,pile)*smoothstep(.27,.861,vBag.w);
        float frost=.281*sin(vBag.x*15.67+vBag.z*7.11)+.156*sin(vBag.z*36.89-vBag.x*9.);
        float ice=smoothstep(.23,.856,exposed*(.723+frost+.32*fleck.b)+.128*ridges);
        float grime=smoothstep(.01,.503,hBag)+.137*sin(3.17*vBag.x);
        float n=floor(vMapUv.x);
        float ink=texture2D(bagPrint,vec2((vMapUv.x-1.)*.5,vMapUv.y)).r*min(n,1.);
        vec3 stencil=mix(vec3(.199,.239,.167),vec3(.364,.164,.104),step(2.,n));
        diffuseColor.rgb*=mix(vec3(.532,.479,.396),vec3(1.23,1.271,1.213),grime);
        diffuseColor.rgb*=mix(vec3(1.),stencil,clamp(ink*(.72+.352*fleck.b),0.,1.));
        float fray=(large.b-.48)*.433+(fleck.b-.51)*.412;
        diffuseColor.rgb*=1.+fray;
        vec3 frostColor=vec3(.57,.616,.687)*(.724+.31*ridges+fray*.85);
        diffuseColor.rgb=mix(diffuseColor.rgb,frostColor,ice);
        normal=normalize(mix(normal,nonPerturbedNormal,ice*.78)
           +mat3(viewMatrix)*vec3(fleck.r-.5,0.,fleck.g-.5)*ice*.29);
        roughnessFactor=mix(roughnessFactor,.76,ice);
        #include <lights_physical_fragment>
      `);
  };
  mat.customProgramCacheKey=()=> field?'field-woven-2':'relay-woven-2';
}

export function sackMarkings(){
  return canvasTex(512,160,(c,w,h,r)=>{
    c.fillStyle='#000';c.fillRect(0,0,w,h);
    for(let i=0;i<2;i++){
      c.save();
      c.translate(i*256,0);
      c.fillStyle='#ae0201';
      for(const x of i?[53,206]:[52]){
        c.fillRect(x,0,7,160);
        c.fillRect(x+11,0,2,160);
      }
      c.translate(130,49);c.rotate(i?-.057:.033);
      c.fillStyle='#ef0014';c.textAlign='center';
      c.font='bold 24px "Courier New",monospace';
      c.fillText(i?'23-04':'№ 07',0,0);
      c.fillRect(-39,4,78,2);
      c.restore();
    }
    c.fillStyle='#00000080';
    for(let i=0;i<3401;i++)c.fillRect(r()*w,r()*h,1+4*r()**4,1+3*r()**3);
  },{repeat:false,srgb:false,seed:25689});
}
