// Surface of the mine, in metres. The winding house is to the west (-X).
// This scene owns the geometry and materials. The campaign owns its texture
// bank, weather, illumination, camera and clock.
import { THREE as T, V3, clamp, mulberry32 } from './core.js';
import { Builder, mat4, canvasTex } from './geom.js';
import { ridgeExposure, mountainMaterial } from './quarry-ridges.js';
import { M } from './mats.js';
import { block, beam, cable, sign } from './industry.js';

const PI=Math.PI,half=PI/2,sides=[-1,1];
const girder=0x69787e,band=0x9c5139,dull=0x394246,edge=0xa3aeb1;
const ochre=0xe9a442,tar=0x22272a,cast=0xafa99d;
const steel='iron',masonry='cement',winter='rime',live='sodium',blind='cold';
const radius=3.55,axle=28.55,shaftBottom=-92;
const halls=[
  // Centre, wall dimensions, eave height, skirt, number of window courses.
  [-44,0,17,17,10.2,0x944b38,1],[-35,-20,34,14,13.9,0x6a797d,2],
  [-62,-29,13,18,21,0x7b4336,3],[-81,-39,25,22,11,0x65554d,1],
  [30,-36,22,19,15,0x795047,2],[56,-31,20,15,8.2,0x5b6869,1],
  [-9,-63,35,18,11.5,0x566f73,2],[-63,33,22,11,7.6,0x715848,1],
  [21,2,8,13,5.3,0x6b4b3a,1],[-12,11,8.7,7,5.2,0x69554d,1]
];

function palette(){
  // Borrow only texture references. Neither the indoor uniforms nor the
  // shared material settings are allowed to leak across the opening cut.
  function skin(base,tone,rough,metal,scale=1){
    return new T.MeshStandardMaterial({
      color:tone,vertexColors:true,map:base?.map||null,
      normalMap:base?.normalMap||null,normalScale:new T.Vector2(scale,scale),
      roughnessMap:base?.roughnessMap||null,roughness:rough,
      metalness:metal,envMapIntensity:.81
    });
  }
  const p={
    iron:skin(M.steel,0xffffff,.91,.29,.72),
    cement:skin(M.concrete,0xffffff,1,.02,.88),
    rime:skin(M.snow,0xf3f8ff,.96,0,.52),
    fascia:skin(M.pWhite,0xffffff,.92,.13,.41),
    slate:skin(M.rock,0xdeddd7,.98,.04,.9),
    cold:new T.MeshStandardMaterial({color:0x455864,roughness:.24,metalness:.55,envMapIntensity:1.28}),
    sodium:new T.MeshBasicMaterial({color:new T.Color(3.95,2.34,1.05),vertexColors:true,toneMapped:false}),
    west:new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}),
    east:new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}),
    red:new T.MeshBasicMaterial({color:new T.Color(5,.105,.018),toneMapped:false}),
    lining:skin(M.rock,0xd1d4d3,1,0,1.16),
    fastener:skin(M.steel,0xd6d9db,.87,.25,.69),
    pilot:new T.MeshBasicMaterial({vertexColors:true,toneMapped:false,fog:false}),
    dark:new T.MeshBasicMaterial({color:0x010205,fog:false})
  };
  p.lining.fog=p.fastener.fog=false;
  return p;
}

// Continuous shoulders and snow-filled gullies, with exposed bands of rock.
// A fine flat work yard meets a coarser ring of mountains. Remove the whole
// central face so a camera below the pit collar never crosses a snow plane.
function terrain(parent,mats,random){
  const table=Float32Array.from({length:128*128},()=>random()-.5);
  const ramp=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
  const pick=(i,j)=>table[(i&127)+(j&127)*128];
  function noise(x,z){
    const i=Math.floor(x),j=Math.floor(z);
    const u=ramp(x-i),v=ramp(z-j);
    return (1-v)*((1-u)*pick(i,j)+u*pick(i+1,j))+v*((1-u)*pick(i,j+1)+u*pick(i+1,j+1));
  }
  function land(x,z){
    const apron=Math.max(-x-101,x-71,-z-78,z-65);
    const small=noise(x*.22,z*.22)*.092+noise(x*.066,z*.066)*.13;
    const warp=9.8*noise(x*.031,z*.031);
    const wall=ramp((apron+warp)/62);
    if(wall<=0)return Math.min(-.012,small-.033);
    const north=Math.max(-z-82,-x-99,x-84);
    const alpine=ramp((north+warp)/71);
    const dome=25*Math.cos(x*.037-z*.021)+17*Math.sin(z*.047+x*.061);
    const scree=Math.abs(noise(x*.023,z*.027))*27+Math.abs(noise(x*.062,z*.042))*12;
    // Faults run down the valley wall. Erosion breaks up each rib on
    // several scales, without lifting the level apron under the mill.
    const s=x*.82-z*.54+warp,t=z*.74+x*.58;
    const rib=Math.abs(noise(s*.079,t*.022))*2;
    const cleft=Math.abs(noise(s*.163+rib,t*.06))*2;
    const shale=noise(x*.304,z*.272)*1.93+noise(x*.146,z*.187)*3.66;
    const fin=Math.abs(noise(s*.174+warp*.15,t*.043))*2;
    const fold=noise(s*.084+rib*.74,t*.053+warp*.082);
    const peaks=(1-Math.abs(noise(x*.0081,z*.0091)))*52+dome-scree+
      (rib-.314)*14.7+(cleft-.353)*7.15+shale*1.57+(fin-.28)*5.37+12.41*fold;
    const rim=wall*(15.5+noise(x*.032,z*.037)*12);
    const step=rim/4.27,ledge=4.27*(Math.floor(step)+ramp((step%1-.34)*2.8));
    return small+ledge+alpine*Math.max(8,peaks)+wall*(shale*.57+rib*2.9)-.11;
  }
  function knots(h,bound,far){
    const a=[h];
    while(a[a.length-1]<bound){
      const t=a.at(-1);
      // Reserve the extra cuts for the escarpments. Keep the level apron
      // and the opening of the main shaft exact.
      a.push(t+(t<41?1.2:t<70?2.26:t<182?1.53:t<229?2.83:4.9));
    }
    return [...a.map(v=>-v).reverse(),...a.filter(v=>v<=far)];
  }
  const xs=knots(6.84,314,206),zs=knots(6.31,270,155),w=xs.length;
  const hole=zs.indexOf(-6.31)*w+xs.indexOf(-6.84);
  const points=[],uv=[],idx=[],rgb=[];
  const earth=new T.BufferGeometry();
  for(let j=0;j<zs.length;j++)for(let i=0;i<w;i++){
    let x=xs[i],z=zs[j];
    // Break up the regular diagonal of the triangulation on cliff faces.
    const n=j*w+i,a=ramp((Math.max(Math.abs(x),Math.abs(z))-70)/34);
    x+=a*noise(x*7,z*7)*.93;z+=a*noise(x*7+2,z*7)*.93;
    const y=land(x,z);
    points.push(x,y,z);uv.push((x-y*.51)*.153,(z+y*.87)*.153);
    if(i===w-1||j===zs.length-1||n===hole)continue;
    idx.push(n,n+w,n+1,n+w,n+w+1,n+1);
  }
  earth.setAttribute('position',new T.Float32BufferAttribute(points,3));
  earth.setAttribute('uv',new T.Float32BufferAttribute(uv,2));earth.setIndex(idx);
  earth.computeVertexNormals();
  const normal=earth.attributes.normal,blend=new T.Color(),stone=new T.Color(0x252e36);
  const snow=new T.Color(0xdce8f2),packed=new T.Color(0x596574);
  for(let n=0;n<points.length;n+=3){
    const x=points[n],y=points[n+1],z=points[n+2],ny=normal.getY(n/3);
    const dust=noise(x*.16,z*.158),banding=noise(x*.036,z*.039);
    const relief=ramp(y/8);
    // Blue crevices and warm windward cornices. A sediment seam interrupts
    // the snow on shelves but never runs across the level work yard.
    const seam=Math.sin(y*.88+x*.169-z*.105+banding*5);
    const exposure=ny+relief*(dust*.46+banding*.26+seam*.092-normal.getX(n/3)*.132);
    blend.copy(stone).lerp(snow,ramp((exposure-.495)*4.73));
    let shade=.98+.127*banding+.108*dust;
    if(relief>0&&n>6*w&&n+6*w<points.length&&(n/3)%w>1&&(n/3)%w<w-2){
      const ox=normal.getX(n/3),oz=normal.getZ(n/3);
      const occlusion=(points[n-5]+points[n+7]+points[n-6*w+1]+points[n+6*w+1])*.25-y;
      shade*=1+relief*(clamp(.9-.32*ox-.21*oz-.145*occlusion,.31,1.27)-1);
    }
    if(y<1){
      let ao=1;
      for(const [u,v,a,b,h] of halls){
        const d=Math.max(Math.abs(x-u)-a/2,Math.abs(z-v)-b/2);
        ao=Math.min(ao,.46+.54*ramp(d/(2.5+.14*h)));
      }
      const lanes=Math.min(Math.abs(z-20-Math.sin(x*.063)),Math.abs(x-11.9-1.6*Math.sin(z*.118)),Math.abs(z+9.85));
      const road=ramp((4.12-lanes+.64*dust)/2);
      const rut=ramp((.91-Math.abs(lanes-1.13))/.8);
      blend.lerp(packed,(.34*road+.27*rut)*(.92+.45*dust));
      shade*=ao*(.56+.44*ramp((Math.hypot(x,z)-4)/17));
    }
    blend.multiplyScalar(shade);
    rgb.push(blend.r,blend.g,blend.b);
  }
  earth.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  ridgeExposure(earth,w);
  mats.mountain=mountainMaterial(mats.rime);
  const ground=new T.Mesh(earth,mats.mountain);
  ground.name='Quarry / terraced snowfield';ground.receiveShadow=true;parent.add(ground);

  // Wind-bent spruce crowns. Each drooping bough has a pale snowy ridge
  // and a darker underside. All trees share a single draw.
  const vertices=[],colors=[];
  for(let i=0;i<890;i++){
    const a=random()*PI*2,d=86+random()*69,x=d*Math.cos(a),z=d*Math.sin(a);
    if(x>-98&&x<72&&z>-77&&z<61)continue;
    if(noise(x*.041,z*.041)<-.12||Math.abs(land(x-.9,z)-land(x+.9,z))>1.8)continue;
    const y=land(x,z)-.62,h=2.7+random()**2*7.7,r=h*(.107+random()*.094);
    const top=x+h*(random()-.69)*.083;
    vertices.push(x-r*.14,y-.67,z,x+r*.14,y-.67,z,top,y+h,z);
    colors.push(.03,.04,.05,.03,.04,.05,.17,.19,.21);
    const count=13+Math.floor(h*1.57),frost=.18+random()*.39;
    for(let k=0;k<count;k++){
      const t=k/count,u=k*2.402+a+random()*.601;
      const bottom=y+h*(.087+t*.876),tip=Math.min(y+h,bottom+h*(.126+.244*(1-t)));
      const rad=r*(1-.9*t)*(.68+.53*random()),base=x+(top-x)*t;
      const dx=rad*Math.cos(u),dz=rad*Math.sin(u),s=frost*(.41+.66*random());
      vertices.push(base+dx-dz*.52,bottom,z+dz+dx*.52,base,tip,z,
        base+dx+dz*.57,bottom+h*.048,z+dz-dx*.57);
      colors.push(.02,.037,.046,s*.78,s*.91,s,.043,.059,.081);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();
  const trees=new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  trees.name='Quarry / treeline';trees.receiveShadow=true;parent.add(trees);
}

function pipe(b,x,y,z,r,h,c,key=steel,n=10,rx=0,rz=0){
  b.cyl(x,y,z,r,r,h,key,c,rx,0,rz,n);
}
function guard(b,a,c,h=1.04,tint=ochre){
  const [x,y,z]=a,[tx,ty,tz]=c;
  const count=Math.ceil(Math.hypot(tx-x,tz-z)/1.86);
  for(let j=0;j<=count;j++){
    const k=j/count;
    block(b,x+(tx-x)*k,y+(ty-y)*k+h*.5,z+(tz-z)*k,.054,h,.054,steel,tint);
  }
  for(const lift of [.49*h,h])beam(b,[x,y+lift,z],[tx,ty+lift,tz],.052,.055,steel,tint);
}
function ladder(b,x,z,base,top,wide=.55){
  for(const q of sides)block(b,x+q*wide*.5,(top+base)*.5,z,.052,top-base,.058,steel,edge);
  for(let h=base+.24;h<top;h+=.35)block(b,x,h,z,wide,.049,.053,steel,edge);
}
function bulb(b,lights,x,y,z,k=1){
  block(b,x,y+.1*k,z,.53*k,.21*k,.32*k,steel,dull);
  block(b,x,y-.049*k,z,.431*k,.132*k,.263*k,live,0xffe8c1);
  lights.push(V3(x,y-.115*k,z));
}

// A cast sheave. The flanges stand proud of the wire groove. The hub,
// webs, counterweights and rims turn as one around a fixed bearing axle.
function sheaves(parent,mats){
  const b=new Builder();
  const profile=[[3.21,-.123],[3.33,-.146],[3.571,-.146],[3.61,-.122],
    [3.61,-.095],[3.509,-.064],[3.494,0],[3.509,.064],[3.61,.095],
    [3.61,.122],[3.571,.146],[3.33,.146],[3.21,.123],[3.21,-.123]];
  const rim=new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),96);
  b.add(rim,steel,0xb87856,mat4(0,0,0,half),.85);
  for(const length of [-.152,.152]){
    b.add(new T.TorusGeometry(3.392,.039,6,92),steel,edge,mat4(0,0,length));
    b.add(new T.TorusGeometry(3.236,.047,6,92),steel,band,mat4(0,0,length));
  }
  for(let i=0;i<14;i++){
    const a=i*2*PI/14,c=Math.cos(a),s=Math.sin(a);
    const part=(d,z,w,h,t,tint,offset=0)=>b.boxC(c*d-s*offset,s*d+c*offset,z,w,h,t,steel,tint,0,0,a,.01);
    part(1.876,0,2.842,.119,.164,0xaa6248);
    for(const side of sides){
      part(1.876,side*.087,2.84,.227,.033,band);
      part(3.139,side*.093,.257,.379,.058,band);
      part(.746,side*.116,.487,.314,.069,0x925034);
      for(const k of [-.117,.117])
        pipe(b,c*3.158-s*k,s*3.158+c*k,side*.136,.031,.053,edge,steel,6,half);
    }
    if(i%7===2)part(3.38,.159,.244,.31,.022,ochre);
    if(i%7===4)part(3.38,-.159,.244,.31,.022,ochre);
    if(i%7===0)part(2.969,0,.447,.76,.147,dull);
  }
  pipe(b,0,0,0,.743,.421,band,steel,36,half);
  pipe(b,0,0,0,.54,.632,0x616b73,steel,28,half);
  for(const side of sides){
    pipe(b,0,0,side*.27,.604,.083,0xbb734e,steel,36,half);
    pipe(b,0,0,side*.322,.413,.078,0x34434d,steel,28,half);
    for(let j=0;j<12;j++){
      const a=j*PI/6;
      pipe(b,.512*Math.cos(a),.512*Math.sin(a),side*.329,.042,.073,edge,steel,6,half);
    }
  }
  const front=new T.Group();
  front.name='Quarry / east cage sheave';b.build(mats,front);
  const back=front.clone();back.name='Quarry / balance sheave';
  front.position.set(-radius,axle,1.85);back.position.set(-radius,axle,-1.85);
  parent.add(front,back);
  return [front,back];
}

function windingGear(b,parent,lights,reds){
  const levels=[.44,6.74,11.13,15.56,19.85,24.33];
  const leg=(y,out)=>out?-5.5-1.89*y/24.33:5.54-6.37*y/24.33;
  const width=y=>4.91-.944*y/24.33;
  function strut(from,to,w,h,k,trim){
    beam(b,from,to,w,h,steel,k);
    if(trim)for(const s of sides)
      beam(b,[from[0],from[1],from[2]+s*h*.52],[to[0],to[1],to[2]+s*h*.52],w*1.44,.066,steel,trim);
  }
  for(const side of sides){
    const at=(y,k)=>[leg(y,k),y,side*width(y)];
    for(const outside of [true,false]){
      const foot=at(.44,outside);
      block(b,foot[0],.389,foot[2],1.65,.988,1.74,masonry,cast);
      block(b,foot[0],.937,foot[2],1.26,.142,1.43,steel,dull);
      for(const i of sides)for(const j of sides)
        pipe(b,foot[0]+i*.488,1.041,foot[2]+j*.57,.067,.193,edge,steel,6);
      strut(foot,at(24.33,outside),.488,.55,0x815544,band);
    }
    // The long buttress transfers the pull of the diagonal line back to
    // the outlying concrete footing, rather than a vertical tower alone.
    const back=y=>[-20.43+13.05*y/24.33,y,side*(5.48-1.51*y/24.33)];
    block(b,-20.43,.43,side*5.48,2.01,1.03,1.81,masonry,cast);
    block(b,-20.43,.948,side*5.48,1.63,.15,1.37,steel,dull);
    strut(back(.52),back(24.33),.532,.57,0x774a3d,band);
    for(let j=1;j<levels.length;j++){
      const bottom=levels[j-1],top=levels[j];
      const left=at(top,true),right=at(top,false);
      strut(left,right,.225,.268,girder,edge);
      strut(left,back(top),.202,.249,girder);
      if(j>1){
        strut(left,at(bottom,false),.167,.148,0x8b5746);
        const foot=at(bottom,true);
        strut([right[0],top,right[2]+side*.161],[foot[0],bottom,foot[2]+side*.161],.135,.13,girder);
      }
      strut(j%2?left:back(top),j%2?back(bottom):at(bottom,true),.158,.17,girder);
      for(const p of [left,right]){
        const face=p[2]+.329*side;
        block(b,p[0],top,face,.816,.634,.076,steel,band);
        for(const x of [-.27,.266])for(const y of [-.203,.203])
          pipe(b,p[0]+x,top+y,face+.069*side,.041,.092,edge,steel,6,half);
      }
      if(j===levels.length-1)continue;
      // Lateral bracing on the inclined rear buttress.
      const a=back(top),c=back(bottom);
      strut(a,[c[0],bottom,-c[2]],.176,.15,dull);
    }
    // A fixed bearing on each side of each independently wound sheave.
    for(const local of [-.826,.826]){
      const z=side*1.85+local;
      for(const dx of [-2.444,2.444]){
        strut([-radius+dx,24.61,z],[-radius,axle-.073,z],.33,.327,band);
        block(b,-radius+dx,24.622,z,.633,.155,.509,steel,dull);
      }
      block(b,-radius,axle-.413,z,1.221,.388,.748,steel,dull);
      pipe(b,-radius,axle,z,.461,.629,girder,steel,22,half);
      pipe(b,-radius,axle,z+.337*Math.sign(local),.33,.081,edge,steel,22,half);
      for(const s of sides)block(b,-radius+s*.45,axle-.123,z,.136,.179,.398,steel,ochre);
    }
    pipe(b,-radius,axle,side*1.85,.206,2.72,0x374450,steel,24,half);
    // True tangent to the sheave. The wire leaves the groove exactly
    // vertically and never sweeps across the central camera corridor.
    const x=-35.43,y=8.49,z=side*1.85;
    const dx=x+radius,dy=y-axle;
    const angle=PI*2+Math.atan2(dy,dx)-Math.acos(radius/Math.hypot(dx,dy));
    const tx=-radius+radius*Math.cos(angle),ty=axle+radius*Math.sin(angle);
    b.add(new T.TorusGeometry(radius,.065,7,52,angle),steel,tar,mat4(-radius,axle,z));
    cable(b,[[tx,ty,z],[(tx+x)*.5,(ty+y)*.5-.131,z],[x,y,z]],.064,steel,tar);
    block(b,-35.482,y,z,.37,1.53,1.27,steel,dull);
    block(b,-35.278,y,z,.06,1,.657,steel,tar);
    pipe(b,0,axle*.5,z,.063,axle,tar,steel,9);
    pipe(b,0,shaftBottom*.5,z,.063,-shaftBottom,0x1c2026,'fastener',8);
    for(const h of [5.85,12.4,17.23,22.9]){
      block(b,-7.78,h,side*4.22,2.32,.135,1.61,steel,0x505963);
      for(const z of [3.59,4.76]){
        const p=[-8.79,h-.098,z*side];
        strut(at(h,true),p,.14,.151,girder);
        strut(at(h-1.26,true),p,.13,.124,dull);
      }
      if(side<0)guard(b,[-8.89,h,side*5],[-6.62,h,side*5]);
      else guard(b,[-7.219,h,5],[-6.62,h,5]);
      bulb(b,lights,-7.12,h-.209,side*4.91,.86);
    }
  }
  // Rear tower face, open front, continuous rail at the platform perimeter.
  for(const y of levels.slice(1)){
    const x=leg(y,true);
    strut([x,y,-width(y)],[x,y,width(y)],.288,.271,band);
    if(y<24)strut([x,y,-width(y)],[leg(y+4.4,true),y+4.4,width(y+4.4)],.16,.164,dull);
  }
  block(b,-4.506,24.39,0,7.963,.308,8.989,steel,girder);
  block(b,-4.506,24.559,0,8.051,.057,9.044,winter,0xffffff);
  for(const q of sides){
    const z=4.39*q;
    guard(b,[q>0?-7.214:-8.428,24.59,z],[-.594,24.59,z]);
    block(b,-4.49,24.18,z,8.066,.35,.274,steel,band);
    block(b,-4.49,24.038,z,8.163,.059,.353,steel,edge);
    for(const x of [-7.998,-1.07])bulb(b,lights,x,23.823,z,.97);
  }
  guard(b,[-8.346,24.59,-4.398],[-8.346,24.59,4.398]);
  guard(b,[-.673,24.59,-4.398],[-.673,24.59,4.398]);
  block(b,-7.864,.067,4.947,1.178,.324,.845,masonry,cast);
  ladder(b,-7.864,4.952,.064,25.63,.7);
  for(let h=1.05;h<25;h+=1.73){
    for(const s of sides)block(b,-7.864+s*.33,h,4.815,.069,.058,.33,steel,dull);
    block(b,-7.864,h,4.658,.782,.067,.079,steel,dull);
    strut([leg(h,true),h,width(h)],[-7.571,h,4.661],.085,.092,girder);
    if(h>4)b.add(new T.TorusGeometry(.551,.025,5,14,PI),steel,ochre,mat4(-7.864,h,4.917,half));
  }
  for(const dx of [-.437,0,.437])block(b,-7.864+dx,14.159,4.917+Math.sqrt(.551**2-dx**2),.027,20.24,.027,steel,ochre);
  // Obstruction beacon, lightning rod and a bolted enamel mine number.
  pipe(b,-8.161,28.579,-3.653,.095,8.19,girder);
  for(const dz of [-2.52,1.71])beam(b,[-8.161,29.98,-3.653],[-8.18,24.58,dz],.052,.054,steel,girder);
  pipe(b,-8.161,32.683,-3.653,.209,.191,tar);
  pipe(b,-8.161,32.943,-3.653,.166,.368,0xffffff,'red');
  reds.push(V3(-8.161,33.061,-3.653));
  for(const x of [-6.1,-2.26])block(b,x,23.399,4.301,.158,1.83,.24,steel,dull);
  block(b,-4.18,23.049,4.461,4.684,1.375,.169,steel,girder);
  sign(parent,[-4.18,23.049,4.555],4.584,1.285,'ШАХТА   07','ПОДЪЁМНАЯ  УСТАНОВКА  ·  СТВОЛ  2',0,'#703328','#ebdfbc');
  block(b,-4.18,23.775,4.508,4.742,.104,.292,winter,0xffffff);
}

function collar(b,parent,lights){
  // The concrete lip ends at x +/- 4.3 and z +/- 3.8. All guide rails,
  // clips, landing gates and kerbs sit on the outside of those faces.
  for(const s of sides){
    block(b,0,-.399,5.241*s,14.32,1.081,2.882,masonry,cast);
    block(b,5.73*s,-.399,0,2.86,1.081,7.6,masonry,cast);
    for(const side of sides){
      block(b,side*5.243,.177,s*2.36,1.66,.1,2.33,steel,girder);
      block(b,side*4.318,-.11,s*3.797,.253,.769,.183,steel,dull);
    }
    block(b,0,.166,3.953*s,8.889,.152,.342,steel,tar);
    block(b,4.434*s,.166,0,.292,.152,7.762,steel,tar);
    for(let n=0;n<16;n++){
      const t=(n-7.5)*.481;
      b.boxC(t,.251,s*3.956,.239,.019,.302,steel,ochre,0,.402,0,0);
      b.boxC(s*4.441,.25,t,.219,.019,.216,steel,ochre,0,.386,0,0);
    }
    // Grated kerbing, chain guard and amber bulkhead lamps.
    guard(b,[s*4.862,.227,-3.78],[s*4.862,.227,3.78],1.02);
    for(const t of sides){
      const x=t*4.071,z=s*4.11;
      block(b,x,.86,z,.203,1.433,.211,steel,dull);
      block(b,x,.68,z,.227,.182,.237,steel,ochre);
      bulb(b,lights,x,1.585,z,.81);
      guard(b,[t*1.451,.2,z],[x,.2,z],.909);
      block(b,t*1.451,.759,z,.216,1.24,.228,steel,band);
      for(const y of [.519,.884,1.222])block(b,t*1.451,y,z,.218,.104,.24,steel,ochre);
      // Landing dogs and their pins.
      const u=t*2.77;
      block(b,u,.26,4.255*s,.414,.21,.741,steel,girder);
      pipe(b,u,.4,4.107*s,.128,.542,tar,steel,12,0,half);
      block(b,u,.462,3.964*s,.231,.081,.432,steel,ochre);
    }
    cable(b,[[-1.454,1.14,4.1*s],[0,.783,4.1*s],[1.454,1.14,4.1*s]],.023,steel,ochre);
    for(let k=0;k<7;k++)block(b,5.904*s,.228,-2.87+k*.95,1.214,.026,.056,steel,edge);
  }
  block(b,-.469,6.692,4.883,5.387,1.211,.199,steel,dull);
  sign(parent,[-.469,6.692,4.992],5.245,1.12,'СТВОЛ    2','ОПАСНО   ·   ВХОД ЗАПРЕЩЁН',0,'#263a42','#ebd5a3');
  for(const s of sides){
    block(b,s*1.995,6.461,4.732,.133,.83,.512,steel,girder);
    block(b,s*3.817,6.532,4.637,.267,.739,.415,steel,dull);
    block(b,s*3.817,6.542,4.833,.435,.97,.302,steel,tar);
    for(const k of [-1,0,1])
      pipe(b,s*3.817,6.53+.267*k,5.018,.097,.108,0xffffff,k===1?'red':blind,12,half);
    bulb(b,lights,s*2.007,6.027,4.982,1.04);
  }
}

function mineShaft(b,lights,random){
  const liner='lining',metal='fastener',amber=new T.Color(),pitch=3.84;
  for(let j=0;j<24;j++){
    const h=-j*pitch,t=h-pitch*.5,k=Math.max(.004,Math.pow(1-j/24,1.83));
    const rock=new T.Color(0x536170).multiplyScalar(k);
    const iron=new T.Color(0x596067).multiplyScalar(k);
    const dullMetal=new T.Color(0x262a32).multiplyScalar(k);
    const copper=new T.Color(0x944e30).multiplyScalar(k);
    for(const side of sides){
      const x=side*4.3,z=side*3.8;
      block(b,0,t,z+.259*side,9.22,pitch+.024,.517,liner,rock);
      block(b,x+.25*side,t,0,.501,pitch+.024,7.609,liner,rock);
      for(const y of [h-.086,h-.362]){
        block(b,0,y,z-.133*side,8.525,.085,.305,metal,iron);
        block(b,x-.133*side,y,0,.305,.085,7.471,metal,iron);
      }
      block(b,0,h-.221,z-.147*side,8.517,.278,.103,metal,dullMetal);
      block(b,x-.149*side,h-.221,0,.098,.278,7.565,metal,dullMetal);
      // Primary guides straddle the active cage cables. Staggered
      // diagonal stays disappear into the unlit levels of the shaft.
      for(const s of sides){
        const u=side*3.62,v=s*3.18;
        block(b,u,t,v,.211,pitch,.197,metal,iron);
        block(b,u,t,v-s*.119,.298,pitch,.072,metal,iron);
        block(b,side*3.856,h-.23,v,.865,.32,.42,metal,dullMetal);
        if(j<16)for(const dx of [-.122,.122])
          pipe(b,u+dx,h-.226,v-.26*s,.055,.096,iron,metal,6,half);
      }
      beam(b,[-3.56,h-.384,z-side*.256],[3.56,h-pitch,z-side*.256],.149,.13,metal,dullMetal);
      beam(b,[x-side*.253,h-.295,3.311],[x-side*.253,h-pitch,-3.317],.128,.131,metal,dullMetal);
      for(let i=0;i<3;i++){
        const u=side*3.843,v=-1.8+i*.46,r=i===0?.196:.115;
        pipe(b,u,t,v,r,pitch,i===1?copper:iron,metal,9);
        pipe(b,u,h-.283,v,r+.034,.135,dullMetal,metal,9);
      }
      block(b,side*3.865,t,1.72,.194,pitch,.087,metal,dullMetal);
      block(b,side*3.865,t,2.422,.194,pitch,.087,metal,dullMetal);
      if(j<16)for(let i=0;i<11;i++)
        block(b,side*3.75,h-.35*i,2.071,.06,.052,.774,metal,iron);
      if(j%3===0){
        block(b,side*3.456,h-.561,1.938,1.075,.112,2.172,metal,iron);
        block(b,side*2.983,h+.036,1.938,.049,.069,2.089,metal,copper);
        for(const s of sides)block(b,side*2.983,h-.234,1.938+s*1.023,.048,.581,.049,metal,copper);
      }
    }
    if(j<20){
      const side=j%2===1?-1:1,u=side*3.751;
      const y=h-1.223;
      block(b,u,y,0,.302,.683,.521,metal,copper);
      block(b,u-.2*side,y,0,.133,.477,.329,'pilot',amber.setRGB(5.7*k,2.26*k,.55*k));
      for(const dy of [-.1,.1])block(b,u-.273*side,y+dy,0,.033,.028,.378,metal,dullMetal);
      if(j<13)lights.push(V3(u-.302*side,y,0));
      // A little reflected sodium colour on iron surrounding each light.
      for(let n=0;n<5;n++){
        const dz=.067*random();
        block(b,u-.205*side,y+.256-.113*n,.248+dz,.053,.052,.031,'pilot',
          amber.setRGB(.108*k,.042*k,.012*k));
      }
    }
  }
  block(b,0,shaftBottom-.265,0,10.1,.52,8.23,'dark',0x000000);
}

// A wind-scoured sheet with a raised lee edge. Colour the folds and
// the pooled slush around the clerestory into the existing snow batch.
function cornice(b,x,y,z,w,d,random){
  const cols=Math.ceil(w/1.56),rows=Math.ceil(d/1.43),stride=cols+1;
  const points=[],rgb=[],idx=[];
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const u=i/cols-.5,v=j/rows-.5,k=i+j*stride;
    const rim=Math.min(i,j,rows-j,cols-i),wave=Math.sin(u*14+v*3+x)+Math.sin(u*6-z*.1);
    const drift=Math.max(0,wave*.082+.111)*Math.exp(-(rows-j)*.502);
    const ice=y>7&&Math.abs(u)<.36&&Math.abs(v)<.21;
    const shade=ice?.51:(rim?.91:.73)+.11*random();
    points.push(x+w*u+random()*.088,y+(rim?.266:.133)+random()*.109+drift,z+d*v+random()*.129);
    rgb.push(shade*.95,shade*.98,shade);
    if(j<rows&&i<cols)idx.push(k,k+stride,k+1,k+stride,k+stride+1,k+1);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.setIndex(idx);
  g.computeVertexNormals();
  b.add(g,winter,'keep',null,.175);
}

function factory(b,lights,spec,random){
  const [x,z,w,d,h,tint,rows]=spec;
  const feeder=x<0?'west':'east';
  block(b,x,h*.5-.166,z,w,h+.332,d,masonry,cast);
  block(b,x,h*.5+1.24,z,w+.074,h-2.4,d+.074,'fascia',tint);
  block(b,x,h,z,w+.61,.27,d+.64,steel,dull);
  block(b,x,h+.149,z,w+.638,.203,d+.651,winter,0xb6c3cf);
  cornice(b,x,h,z,w+.584,d+.581,random);
  block(b,x,.303,z,w+.181,.755,d+.186,masonry,0x7a8792);
  // Sunken window bands with a scattering of occupied bays. Varied
  // brightness across each run keeps distant halls from reading as grids.
  for(const east of [false,true]){
    const span=east?d:w,n=Math.max(2,Math.round(span/3.7)),bay=span/n;
    const face=(u,y,out,len,height,depth,key,col)=>block(b,
      x+(east?w*.5+out:u),y,z+(east?-u:d*.5+out),len,height,depth,key,col,east?half:0);
    for(let j=0;j<rows;j++){
      const height=h-1.916-j*3.252;
      face(0,height,.066,span-.23,1.897,.121,steel,dull);
      face(0,height-.89,.159,span+.215,.179,.276,steel,girder);
      let previous=false;
      const shift=Math.floor(random()*n);
      for(let i=0;i<n;i++){
        const u=(i+.5)*bay-span*.5;
        const on=!previous&&(i===shift&&(!east||random()<.49)||random()<.266);
        previous=on;
        const colour=new T.Color(1,.597+.339*random(),.413+random()*.42);
        const backedUp=random()<.23;
        const bright=backedUp?.071+.133*random():.175+.434*random();
        const circuit=backedUp?live:feeder;
        const blank=!on&&random()<.205;
        if(blank)face(u,height,.143,bay-.335,1.484,.119,'fascia',0x687072);
        else{
          const shade=on&&random()<.327;
          const part=shade?bay*.485:0;
          face(u-part*.5,height,.147,bay-.394-part,1.39,.085,on?circuit:blind,
            on?colour.multiplyScalar(bright):0xffffff);
          if(shade)face(u+bay*.245,height,.148,part-.182,1.426,.09,blind,0xffffff);
          face(u,height,.219,.108,1.536,.086,steel,tar);
          if(h>10)face(u,height+.316,.223,bay-.37,.084,.073,steel,dull);
          if(random()<.43)face(u,height+.602,.24,bay-.37,.347,.07,steel,girder);
        }
        if(random()<.77)face(u+.05,height-.778,.194,bay*(.61+.29*random()),.08+.074*random(),.359,winter,0xdbe4e6);
      }
    }
    for(let i=0;i<=n;i++){
      const u=i*bay-span*.5;
      face(u,h*.489,.198,.168,h*.979,.374,steel,girder);
      if(i<n){
        const t=u+bay*.5;
        face(t,1.6,.068,bay-.126,1.835,.102,masonry,0x858e90);
        const spanY=h-3.094-(rows-1)*3.252-2.526;
        if(spanY>.39)face(t,2.511+spanY*.5,.092,bay-.192,spanY,.095,'fascia',
          new T.Color(tint).multiplyScalar(.687+.58*random()));
      }
    }
    if(h>7&&span>10){
      // Two flanged waste pipes and a weathered rainwater head.
      const u=span*.5-.729;
      for(const dx of [u,u-.417]){
        face(dx,h*.491,.393,.212,h*.979,.196,steel,dx===u?band:girder);
        for(let y=1.174;y<h;y+=3.567)face(dx,y,.327,.282,.151,.517,steel,dull);
      }
      face(u-.208,h-.254,.332,1.012,.613,.727,steel,girder);
      face(u-.208,h+.081,.352,1.016,.155,.76,winter,0xc2cfda);
      if(east){
        const v=-span*.141;
        face(v,2.913,.257,2.112,1.664,.396,steel,tar);
        for(let i=0;i<5;i++)face(v,2.309+i*.306,.522,2.128,.144,.236,steel,girder);
        face(v,3.809,.383,2.394,.198,.786,winter,0xdce4ec);
      }
    }
    if(h>7&&!east){
      const u=-w*.246;
      face(u,2.33,.39,4.741,4.71,.159,steel,tar);
      for(let i=0;i<11;i++)face(u,i*.398+.29,.516,4.38,.348,.109,'fascia',0x4f625e);
      face(u,4.978,.916,5.27,.18,1.63,steel,girder);
      face(u,5.089,.948,5.33,.123,1.66,winter,0xffffff);
      bulb(b,lights,x+u,4.784,z+d*.5+1.465,1.49);
    }
  }
  if(h>7){
    block(b,x,h+.91,z,w*.687,1.47,d*.354,'fascia',girder);
    block(b,x,h+1.728,z,w*.703,.208,d*.381,winter,0xffffff);
    const n=Math.max(3,Math.floor(w/3.45));
    for(let j=0;j<n;j++){
      const u=x+((j+.5)/n-.5)*w*.67;
      block(b,u,h+1.06,z+d*.178,w*.612/n,.664,.092,j%2&&random()>.57?feeder:blind,0x9f744d);
      block(b,u,h+1.043,z+d*.178+.071,.123,.726,.088,steel,dull);
    }
    // Extraction ducts, low access gantry and the maintenance hatch.
    const vx=x-w*.263,vz=z+d*.299;
    if(w>16){
      const len=w*.327;
      pipe(b,vx+len*.5,h+.818,vz,.384,len,girder,steel,8,0,half);
      for(let i=0;i<4;i++)pipe(b,vx+i*len/3,h+.818,vz,.472,.151,dull,steel,8,0,half);
      block(b,vx+len*.5,h+1.207,vz,len+.155,.124,.379,winter,0xe8eeef);
      block(b,vx+len,h+.745,vz,.87,1.128,1.217,steel,band);
      block(b,vx+len,h+1.371,vz,1.011,.18,1.273,winter,0xc9d6e2);
      block(b,x+w*.241,h+.385,vz,w*.266,.216,1.667,steel,dull);
      guard(b,[x+w*.119,h+.479,vz+.695],[x+w*.362,h+.479,vz+.695],.933,band);
      block(b,x+w*.227,h+.597,vz,1.636,.303,1.17,steel,girder);
    }
    for(const side of sides){
      const u=x+side*w*.36;
      pipe(b,u,h+.864,z+d*.297,.26,1.507,girder);
      b.cyl(u,h+1.714,z+d*.297,.231,.38,.301,steel,edge);
    }
  }
}

function conveyor(b,from,to,lights){
  const [x,y,z]=from,dx=to[0]-x,dz=to[2]-z,dy=to[1]-y;
  const span=Math.hypot(dx,dz),n=Math.ceil(span/3.4);
  const p=(u,v=0,off=0)=>[x+dx*u-dz/span*off,y+dy*u+v,z+dz*u+dx/span*off];
  const run=(v,off,width,height,col,key=steel)=>beam(b,p(0,v,off),p(1,v,off),width,height,key,col);
  // The conveyor deck follows the same grade as the open web truss.
  // A local orthonormal frame keeps the roof horizontal across its width.
  const along=V3(dx,dy,dz).normalize(),side=V3(-dz,0,dx).normalize();
  const above=side.clone().cross(along),axes=new T.Matrix4().makeBasis(along,above,side);
  for(const [v,key,thick,tint] of [[0,steel,.314,dull],[1.951,steel,.257,girder],[2.149,winter,.162,0xffffff]]){
    const m=axes.clone().scale(V3(Math.hypot(span,dy),thick,2.683));
    m.setPosition(...p(.5,v));
    b.add(new T.BoxGeometry(1,1,1),key,tint,m);
  }
  for(const s of sides){
    run(.25,1.169*s,.121,.135,band);
    run(.993,1.25*s,.051,.056,ochre);
    for(let j=0;j<n;j++){
      const t=j/n,u=(j+1)/n,edge=s*1.179;
      beam(b,p(t,0,edge),p(t,2,edge),.14,.154,steel,girder);
      beam(b,p(t,j%2?.163:1.89,edge),p(u,j%2?1.89:.163,edge),.147,.126,steel,band);
    }
  }
  for(let j=1;j<n;j++){
    if(j%3===1)bulb(b,lights,...p(j/n,1.747,.91),.954);
    if(j%4!==2)continue;
    const a=p(j/n,-.021,1.061),c=p(j/n,-.021,-1.061);
    for(const u of [a,c]){
      const v=u===a?c:a;
      block(b,u[0],u[1]*.5,u[2],.36,u[1],.36,steel,band);
      block(b,u[0],.381,u[2],1,.936,1,masonry,cast);
      beam(b,u,[v[0],.36,v[2]],.144,.165,steel,girder);
    }
  }
}

function stacksAndSilos(b,stacks,reds,lights){
  for(const [i,p] of stacks.entries()){
    const {x,y,z}=p,r=i===2?1.49:1.137,N=7;
    for(let k=0;k<N;k++){
      const lo=(k/N)*y,hi=(k+1)/N*y,taper=a=>r*(1.44-.55*a/N);
      b.cyl(x,(hi+lo)*.5,z,taper(k+1),taper(k),hi-lo+.012,'fascia',
        k%2===0?0x994632:0xdbd8ce,0,0,0,16);
      pipe(b,x,hi-.103,z,taper(k+1)+.067,.13,girder,steel,16);
    }
    for(const a of [.451,.87]){
      const r0=r*(1.44-a*.55),h=y*a;
      pipe(b,x,h,z,r0+.514,.15,dull,steel,20);
      for(let k=0;k<10;k++){
        const phi=k*PI*.2;
        pipe(b,x+Math.cos(phi)*(r0+.41),h+.49,z+Math.sin(phi)*(r0+.41),.041,1,girder,steel,5);
      }
      b.add(new T.TorusGeometry(r0+.411,.045,5,24),steel,ochre,mat4(x,h+.983,z,half));
    }
    pipe(b,x,y+.014,z,r*.803,.073,tar,'dark',20);
    pipe(b,x+r*.903,y+.223,z,.132,.326,0xffffff,'red');
    reds.push(V3(x+r*.903,y+.307,z));
  }
  for(const [x,z,h,r] of [[2,-31,14,3.37],[9.41,-31,14,3.37],[-26,5,8,2.55],[-31.42,5,8,2.55],[43,-16,11,2.71]]){
    b.cyl(x,1.89,z,r,.77,3.27,steel,girder,0,0,0,18);
    pipe(b,x,h*.5+1.71,z,r,h-3.42,0x97a8a8,'fascia',24);
    b.cyl(x,h+.567,z,.66,r+.27,1.143,winter,0xffffff,0,0,0,24);
    for(const y of [3.58,h*.76,h-.246])pipe(b,x,y,z,r+.067,.163,band,steel,24);
    for(const dx of sides)for(const dz of sides)
      block(b,x+dx*r*.614,1.92,z+dz*r*.614,.262,4.2,.262,steel,band);
    ladder(b,x,z+r+.116,.325,h+.273,.726);
    bulb(b,lights,x+r*.449,h-.437,z+r*.937,1.24);
  }
}

// Oil-cooled switchgear below the two surface flashes. The ceramic
// bushings meet the incoming armoured cable at just over three metres.
function substation(b,x,z,west){
  const paint=west?0x53645d:0x666f76;
  block(b,x,.102,z,5.65,.426,3.752,masonry,0x848689);
  block(b,x,.33,z,5.731,.106,3.816,winter,0xcbd3d7);
  block(b,x,1.372,z,3.83,2.085,2.11,'fascia',paint);
  for(const y of [.491,2.302])
    block(b,x,y,z,4.217,.165,2.434,steel,dull);
  block(b,x,2.421,z,4.309,.124,2.494,winter,0xd3dfe5);
  for(const s of sides){
    for(let j=0;j<11;j++){
      const dx=x+(j-5)*.284;
      block(b,dx,1.363,z+s*1.188,.143,1.46,.547,steel,girder);
    }
    for(const y of [.713,1.995])block(b,x,y,z+s*1.325,3.261,.159,.302,steel,dull);
  }
  block(b,x+1.856,1.299,z+1.089,.885,1.727,.718,steel,band);
  block(b,x+1.856,1.596,z+1.479,.457,.372,.112,steel,ochre);
  for(let j=0;j<3;j++){
    const u=x-1.182+j*.989;
    pipe(b,u,2.888,z,.116,.985,tar,steel,8);
    for(let k=0;k<3;k++)
      b.cyl(u,2.612+k*.215,z,.125,.214,.127,'fascia',0xb09c85,0,0,0,8);
    pipe(b,u,3.321,z,.126,.162,ochre);
    const tx=u+(west?-1.36:1.36);
    cable(b,[[u,3.355,z],[u,3.512,z-.71],[tx,3.24,z-1.407],[tx,2.51,z-1.503],[tx,.211,z-1.53]],.058,steel,tar);
  }
  if(west){
    pipe(b,x-2.269,1.244,z,.384,1.731,girder);
    pipe(b,x-2.269,2.135,z,.422,.149,0xcfdce5,winter);
  }else{
    block(b,x+2.256,1.025,z,.702,1.357,1.658,steel,dull);
    block(b,x+2.256,1.764,z,.814,.149,1.885,winter,0xced6db);
  }
}

function freightLine(b,lights,random){
  // Frozen sidings south of the shaft, with a gap in front of the gate.
  for(const z of [27.5,33.1]){
    for(const s of sides){
      block(b,-14,.078,z+s*.79,161,.126,.095,steel,edge);
      block(b,-14,.029,z+s*.79,161,.098,.18,steel,dull);
    }
    for(let j=0;j<121;j++)block(b,-92+j*1.305,.008,z,.214,.083,2.215,steel,0x676059);
  }
  for(const [i,x] of [-48,-35.46,-22.92,-10.38].entries()){
    const z=27.5;
    block(b,x,1.108,z,11.736,.287,2.842,steel,dull);
    for(const u of [-4.813,-3.274,3.274,4.813]){
      for(const q of sides)pipe(b,x+u,.555,z+q*.782,.495,.212,tar,steel,9,half);
    }
    block(b,x,2.466,z,11.307,2.593,2.609,'fascia',i%2?0x56615a:0x714638);
    block(b,x,3.761,z,11.377,.188,2.758,winter,0xffffff);
    for(let k=0;k<9;k++){
      block(b,x+(k-4)*1.372,2.474,z+1.355,.133,2.599,.186,steel,girder);
      const a=x-4.82+random()*9.626;
      b.add(new T.IcosahedronGeometry(1,0),'slate',0x3d4044,mat4(a,3.622,z,.12,random(),.22,1.043,.313+random()*.573,1.02));
    }
    block(b,x+5.926,.943,z,.984,.192,.268,steel,tar);
  }
  // Power poles, insulators, sagging feeder lines and yard work lamps.
  let prev;
  for(let i=0;i<8;i++){
    const x=-89+i*21.814,z=15.7;
    pipe(b,x,4.738,z,.155,9.676,girder,steel,8);
    block(b,x,9.05,z,.17,.169,2.574,steel,dull);
    for(const dz of [-1.042,0,1.042]){
      pipe(b,x,9.274,z+dz,.081,.382,edge,steel,7);
      if(prev!==undefined)cable(b,[[prev,9.44,z+dz],[(prev+x)*.5,8.19,z+dz],[x,9.44,z+dz]],.031,steel,tar);
    }
    block(b,x,7.239,z+.76,.126,.107,1.624,steel,girder);
    beam(b,[x,6.511,z],[x,7.235,z+1.336],.094,.077,steel,dull);
    bulb(b,lights,x,7.086,z+1.532,1.34);
    prev=x;
  }
}

function haloes(parent,lights,reds){
  const map=canvasTex(64,64,g=>{
    const glow=g.createRadialGradient(32,32,0,32,32,32);
    for(const [x,k] of [[0,1],[.13,.51],[.38,.18],[.72,.037],[1,0]])
      glow.addColorStop(x,'rgba(255,255,255,'+k+')');
    g.fillStyle=glow;g.fillRect(0,0,64,64);
  },{repeat:false});
  function group(points,color,size,opacity){
    const material=new T.PointsMaterial({color,size,map,transparent:true,opacity,
      blending:T.AdditiveBlending,depthWrite:false,toneMapped:false});
    const dots=new T.Points(new T.BufferGeometry().setFromPoints(points),material);
    parent.add(dots);
    return dots;
  }
  group(lights,0xffb362,1.93,.54);
  return group(reds,0xff350c,3.53,1);
}

export function buildQuarry(scene){
  const root=new T.Group(),mats=palette(),b=new Builder(),random=mulberry32(684217);
  const lights=[],reds=[],stacks=[V3(-42,27,-31),V3(-49,22,-31),V3(31,32,-51),V3(-86,24,-53)];
  root.name='Mine 07 / surface';
  scene.add(root);
  terrain(root,mats,random);
  const wheels=sheaves(root,mats);
  windingGear(b,root,lights,reds);
  collar(b,root,lights);
  mineShaft(b,lights,random);
  for(const spec of halls)factory(b,lights,spec,random);
  conveyor(b,[-18.2,9,-20],[19.6,12.6,-34],lights);
  conveyor(b,[-56,15.75,-28],[-12,9,-60],lights);
  conveyor(b,[5,10,-61],[29,11,-45],lights);
  stacksAndSilos(b,stacks,reds,lights);
  substation(b,-22,1,true);
  substation(b,12,-9,false);
  freightLine(b,lights,random);
  for(const mesh of b.build(mats,root))if(mesh.material.isMeshBasicMaterial)mesh.castShadow=false;
  const beacons=haloes(root,lights,reds);
  const marks=new Builder();
  for(let j=0;j<3;j++)pipe(marks,0,j*.17,0,.079,.116,ochre,steel,10);
  const [clampA]=marks.build(mats,root),clampB=clampA.clone();
  root.add(clampB);
  // Independent branch circuits. Work lamps, emergency windows and
  // obstacle beacons stay on. Seeking backwards restores both feeders.
  function feed(m,f){
    f=clamp(f,0,1);
    m.color.setRGB(.041+2.42*f,.116+1.41*f,.217+.508*f);
  }
  function update(t){
    feed(mats.west,(5.298-t)/.083);
    feed(mats.east,(5.9-t)/.18);
    const angle=.52*t;
    wheels[0].rotation.z=-angle;
    wheels[1].rotation.z=angle;
    clampA.position.set(0,27-radius*angle,1.85);
    clampB.position.set(0,-9+radius*angle,-1.85);
    clampA.visible=clampA.position.y>shaftBottom;
    clampB.visible=clampB.position.y<axle-.5;
    const k=.061+.939*Math.pow(Math.max(0,Math.cos(t*4.1)),12);
    mats.red.color.setRGB(k*6,k*.089,k*.021);
    beacons.material.opacity=k;
  }
  function dispose(){
    root.removeFromParent();
    const owned=new Set(Object.values(mats));
    root.traverse(obj=>{
      if(obj.geometry)owned.add(obj.geometry);
      if(obj.material&&!owned.has(obj.material)){
        if(obj.material.map)owned.add(obj.material.map);
        owned.add(obj.material);
      }
    });
    for(const resource of owned)resource.dispose();
  }
  update(0);
  return {root,stacks,wheels,update,dispose};
}
