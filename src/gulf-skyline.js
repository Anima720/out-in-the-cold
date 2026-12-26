// A waterfront district. Glass is shaded per bay on a continuous strip of
// windows. The skyline and its mirror use the same indexed building mesh.
import { THREE, mulberry32 } from './core.js';
import { Builder, canvasTex } from './geom.js';
import { GULF_SUN, grade, noiseMap } from './cinematic-sky.js';

const TAU=Math.PI*2,H=Math.PI/2;
export const OASIS={x:120,z:-420,deck:231};
const sun={value:GULF_SUN};
function strip(){
  const position=[],normal=[],uv=[],data=[],index=[];
  function section(cx,cz,y0,y1,rx,rz,n,angle,scale,seed,style=0,move=0){
    const ring=(k,upper)=>{
      const a=angle+TAU*k/n,s=upper?scale:1;
      return [cx+Math.cos(a)*rx*s+(upper?move:0),upper?y1:y0,cz+Math.sin(a)*rz*s];
    };
    let u=17*seed;
    const center=position.length/3;
    position.push(cx+move,y1,cz);normal.push(0,1,0);uv.push(0,0);data.push(seed,-1,1);
    for(let i=0;i<n;i++){
      const a=ring(i,false),b=ring(i,true),c=ring(i+1,true),d=ring(i+1,false);
      const span=Math.hypot(d[0]-a[0],d[2]-a[2]);
      const nx=(d[2]-a[2])/span,nz=(a[0]-d[0])/span;
      const dx=-(nx*(b[0]-a[0])+nz*(b[2]-a[2]))/(y1-y0);
      const l=position.length/3;
      for(const v of [a,b,c,d]) {
        position.push(...v);normal.push(nx,dx,nz);
        data.push(seed,style,Math.min(1,(v[1]+10)/38));
      }
      const U=u+Math.max(1,Math.round(span/(1.73+seed*.84)));
      const v=y0/3.84,V=v+Math.max(1,Math.round((y1-y0)/3.84));
      uv.push(u,v,u,V,U,V,U,v);
      index.push(l,l+1,l+2,l,l+2,l+3,center,l+2,l+1);
      u=U;
    }
  }
  function mesh(){
    const geometry=new THREE.BufferGeometry();
    for(const [a,arr,size] of [['position',position,3],['normal',normal,3],['uv',uv,2],['block',data,3]]){
      geometry.setAttribute(a,new THREE.Float32BufferAttribute(arr,size));
    }
    geometry.setIndex(index);
    const material=new THREE.ShaderMaterial({
      name:'Heat haze / curtain wall',
      uniforms:{salt:{value:noiseMap()},sun},side:THREE.FrontSide,
      vertexShader:`
        attribute vec3 block;
        varying vec2 bay;varying vec3 point,face,id;
        void main(){
          vec4 p=modelMatrix*vec4(position,1.);
          point=p.xyz;face=normal;bay=uv;id=block;
          gl_Position=projectionMatrix*viewMatrix*p;
        }`,
      fragmentShader:`
        uniform sampler2D salt;uniform vec3 sun;
        varying vec2 bay;varying vec3 point,face,id;
        void main(){
          float y=abs(point.y);
          vec3 v=point-cameraPosition;
          float dist=length(v);v/=dist;
          vec3 n=normalize(face),r=reflect(v,n);
          float k=id.x;
          float style=id.y;
          vec2 f=fract(bay),aa=max(vec2(.005),fwidth(bay)*.61);
          vec2 rim=smoothstep(vec2(.035,.128)-aa,vec2(.035,.128)+aa,abs(f-.5)*-1.+.5);
          float frame=mix(rim.x*rim.y,.67,smoothstep(.25,1.,max(aa.x,aa.y)));
          vec4 tile=texture2D(salt,(floor(bay)+floor(k*450.)+.5)/256.,-7.);
          float floorRand=texture2D(salt,vec2(.227,(floor(bay.y)+.5)/256.),-6.).g;
          float warm=max(dot(n,sun),0.);
          float fres=pow(1.-clamp(abs(dot(n,v)),0.,1.),3.);
          vec3 stone=mix(vec3(.069,.047,.044),vec3(.29,.172,.102),k);
          vec3 glass=mix(vec3(.031,.061,.093),vec3(.086,.048,.037),k);
          glass+=vec3(.075,.092,.132)*fres;
          glass+=vec3(.14,.047,.009)*smoothstep(.10,.45,r.y);
          glass*=.74+floorRand*.25+tile.a*.22;
          float fire=max(0.,dot(r,sun));
          glass+=vec3(3.4,1.07,.285)*(pow(fire,64.)+.12*pow(fire,8.));
          vec3 c=mix(stone*(.44+warm*1.8),glass,frame);
          float line=1.-smoothstep(.018-aa.y,.018+aa.y,min(f.y,1.-f.y));
          float lit=smoothstep(.75,.855,tile.r+.13*(floorRand-.55));
          vec3 litColor=mix(vec3(1.63,.723,.203),vec3(.56,.7,.86),smoothstep(.64,.95,tile.g));
          float quality=1.-smoothstep(.2,1.28,max(aa.x,aa.y));
          c+=litColor*mix(.045,lit*frame*(.27+.59*tile.b),quality);
          if(style>.5)c+=vec3(.34,.12,.036)*line*(.16+.68*k)*quality;
          if(style>1.5){
            c+=vec3(.22,.114,.036)*smoothstep(.9,.99,floorRand);
            c+=vec3(.47,.2,.034)*smoothstep(.67,1.,abs(sin(bay.x*.56)))*.18;
          }
          if(style<-.5)c=stone*.54;
          c*=mix(.46,1.,id.z);
          float reach=1.-exp(-max(0.,dist-78.)*.00094);
          float mist=exp(-y*.013);
          float dust=reach*(.8+mist*.49);
          vec3 air=mix(vec3(.713,.266,.103),vec3(1.27,.56,.21),mist);
          air+=vec3(.93,.285,.041)*pow(max(0.,dot(v,sun)),19.);
          c=mix(c,air,clamp(dust,0.,.93));
          if(point.y<0.)c*=vec3(.54,.65,.74);
          gl_FragColor=vec4(c,1.);
          ${grade}
        }`
    });
    return new THREE.Mesh(geometry,material);
  }
  return {section,mesh};
}

function buildings(group){
  const r=mulberry32(14718), s=strip();
  const accents=new Builder(),plan=new Builder();
  const city=new THREE.MeshStandardMaterial({color:0xcccccc,roughness:.83,vertexColors:true});
  const glow=new THREE.MeshBasicMaterial({color:new THREE.Color(1.52,.74,.292),vertexColors:true});
  const trim=new THREE.MeshBasicMaterial({color:new THREE.Color(.077,.057,.062)});
  const peg=(x,y,z,w,h,d,key='trim')=>accents.boxC(x,y,z,w,h,d,key,0xffffff,0,0,0,0);
  for(let row=0;row<13;row++){
    const front=row===0;
    for(let col=-12;col<=12;col++){
      const x=col*63+(r()-.5)*18,z=-259-row*70+(r()-.5)*13;
      if(Math.abs(x-60)<27||Math.hypot(x-120,z+420)<90||Math.hypot(x+28,z+922)<83)continue;
      const nearSea=Math.abs(x-120)<70 && z>-410;
      const k=r(),type=r(),sides=type<.39?4:type<.64?8:type<.91?6:14;
      const ang=Math.PI/sides+(r()-.5)*.37;
      const rx=11+r()*17,rz=14+r()*14;
      const quiet=Math.abs(x)<165&&z>-650?.59:1;
      const h=nearSea?19+r()*15:front?13+r()**2*68:18+quiet*(245*r()**2.11);
      const steps=h>96?2+Math.floor(r()*4):1;
      const f=1-r()*.105,style=type>.56?1:0;
      s.section(x,z,.45,9.5,rx*1.18,rz*1.21,sides,ang,1,k);
      for(let j=0;j<steps;j++){
        const a=j/steps,b=(j+1)/steps,sz=1-.44*a;
        s.section(x,z,9.5+(h-9.5)*a,9.5+(h-9.5)*b,rx*sz,rz*sz,sides,ang,f,k,style);
      }
      peg(x,h+1.15,z,rx*.64,2.3,rz*.52);
      if(h>95){
        const extra=r()*19+3;
        accents.cyl(x,h+extra/2,z,.26,.58,extra,'trim',0xffffff,0,0,0,5);
        peg(x,h+extra,z,.68,.58,.68,'glow');
        if(k>.65)peg(x,h*.52,z+rz*.74,.51,h*.96,.48,'glow');
      }
      if(front){
        const py=2.64+3*r();
        plan.boxC(x,py/2,-219,48,py,14,'base',0xb1a48e,0,0,0,0);
        for(let b=-4;b<5;b++)peg(x+b*5.16,py*.75,-211.88,4.08,.48,.21,'glow');
      }
    }
  }
  // Radial buttresses and a sequence of setbacks break up the skyline.
  for(let j=0;j<14;j++){
    const y=j*28,k=1-j/15,rad=26*k;
    const x=-28,z=-922;
    s.section(x,z,y,y+28,rad,rad,12,.18,.922,.25,2);
    for(let a=0;a<3;a++){
      if(j>10-a)continue;
      const theta=TAU*a/3+.48;
      s.section(x+Math.cos(theta)*rad,z+Math.sin(theta)*rad,y,y+28,
        rad*.6,rad*.64,9,.21,.95,.17,1);
    }
  }
  accents.cyl(-28,430,-922,.29,2.9,82,'trim',0xffffff,0,0,0,8);
  peg(-28,469,-922,.48,1.5,.48,'glow');
  const shell=s.mesh();
  const reflected=shell.clone();reflected.scale.y=-1;
  group.add(shell,reflected);
  const lights=accents.build({trim,glow},group,{cast:false});
  for(const x of [-866,986])plan.boxC(x,-.48,-822,1824,1.3,1210,'base',0x7b726a,0,0,0,0);
  plan.boxC(60,-.4,-212,1990,1.04,6,'base',0xad8974,0,0,0,0);
  plan.build({base:city},group,{cast:false});
  return {reflected,lights};
}

function water(group){
  const time={value:0};
  const mat=new THREE.ShaderMaterial({
    name:'Breakwater',transparent:true,depthWrite:false,uniforms:{time,sun,salt:{value:noiseMap()}},
    vertexShader:`varying vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader:`
      uniform float time;uniform vec3 sun;uniform sampler2D salt;varying vec3 p;
      void main(){
        vec3 look=normalize(p-cameraPosition);
        vec2 uv=p.xz*vec2(.017,.074);
        vec2 gust=vec2(.043,.096)*time;
        vec3 waves=texture2D(salt,(uv*7.43+gust*3.)/256.).xyz-.5;
        waves+=.82*(texture2D(salt,(uv*38.2-5.*gust)/256.).xyz-.5);
        waves+=.39*(texture2D(salt,(uv*133.3+9.*gust)/256.).xyz-.5);
        vec3 n=normalize(vec3(.113*waves.x,1.,.177*waves.y));
        vec3 ray=reflect(look,n);
        float spec=max(dot(sun,ray),.0);
        float haze=exp(-abs(look.y)*5.4);
        vec3 c=mix(vec3(.029,.052,.076),vec3(.432,.196,.105),haze);
        c*=(.68+.5*waves.z+.31*waves.y);
        c+=vec3(2.25,.671,.126)*(pow(spec,58.)*.66+pow(spec,425.)*2.7);
        c+=vec3(.052,.07,.083)*waves.y;
        gl_FragColor=vec4(c,clamp(.83-.127*waves.x+.044*waves.z,.62,.99));
        ${grade}
      }`
  });
  const surface=new THREE.Mesh(new THREE.PlaneGeometry(3600,1570).rotateX(-H),mat);
  surface.position.set(0,-.15,579);surface.renderOrder=1;group.add(surface);return time;
}

function crown(group){
  const {x,z,deck}=OASIS;
  const g=new THREE.Group();g.position.set(x,0,z);group.add(g);
  const shell=strip(),b=new Builder();
  const dark=new THREE.MeshStandardMaterial({color:0xa89a90,metalness:.58,roughness:.38,vertexColors:true});
  const alloy=new THREE.MeshStandardMaterial({color:0xffd5aa,metalness:.64,roughness:.32,vertexColors:true});
  const ember=new THREE.MeshBasicMaterial({color:new THREE.Color(3.4,1.48,.424)});
  const ice=new THREE.MeshBasicMaterial({color:new THREE.Color(.79,1.56,1.48)});
  const beam=(a,c,r,key,tint=0xffffff,n=7)=>{
    const v=new THREE.Vector3(...a),end=new THREE.Vector3(...c),d=end.clone().sub(v);
    const m=new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.clone().normalize()));
    b.add(new THREE.CylinderGeometry(r,r,d.length(),n),key,tint,m.setPosition(v.lerp(end,.5)));
  };
  for(let i=0;i<6;i++){
    const x0=-i*1.1,h=i*38;
    shell.section(x0,0,h,h+38,37-i*1.5,25-i*.78,44,.03,.985,.225,2);
    for(const offset of [.43,36.7]){
      const ring=new THREE.CylinderGeometry(1,1,.54,44,true).scale(37-i*1.5+.19,1,25-i*.78+.19);
      b.add(ring,'ember',0xffffff,new THREE.Matrix4().makeTranslation(x0,h+offset,0));
    }
  }
  for(let i=0;i<24;i++){
    const a=TAU*i/24,dx=Math.cos(a),dz=Math.sin(a);
    beam([37.7*dx,0,25.7*dz],[-5.5+30.2*dx,228,21.8*dz],.48,'alloy');
    const reach=13+(1-dx)*13.5;
    beam([-5.5+30.1*dx,227.4,21.7*dz],[-11+22.4*dx,228+reach,16*dz],.315,'alloy');
    if(i%2===0)beam([-5.5+30.3*dx,225.4,21.9*dz],[-11+22.5*dx,228+reach,16.1*dz],.136,'ember');
  }
  shell.section(-8,0,228,239,26,17,40,0,.865,.35,1);
  g.add(shell.mesh());
  for(let i=0;i<56;i++){
    const p=a=>[-11+22.42*Math.cos(a),241+(1-Math.cos(a))*13.5,16*Math.sin(a)];
    beam(p(TAU*i/56),p(TAU*(i+1)/56),.32,'ember');
  }
  b.cyl(-29,267,0,.25,.82,59,'alloy',0xffffff,0,0,0,10);
  b.cyl(-29,296,0,.28,.28,2.2,'ember',0xffffff);
  // Cantilevered arrival deck, navigation lights, painted landing circle and rails.
  const X=33;
  for(const side of [-1,1]){
    beam([15,215,side*5],[41,deck-1,side*5],.83,'alloy');
    beam([21,209,side*3.3],[40,deck-1,side*5],.37,'dark');
  }
  b.cyl(X,deck-1,0,13.45,11.87,1.66,'dark',0x666b70,0,0,0,48);
  b.cyl(X,deck-.44,0,13.49,13.49,.15,'ember',0xffffff,0,0,0,48);
  b.add(new THREE.RingGeometry(9.6,10.02,46).rotateX(-H),'mark',0xffffff,new THREE.Matrix4().makeTranslation(X,deck-.119,0));
  for(let i=0;i<32;i++){
    const a=TAU*i/32;
    b.cyl(X+12.66*Math.cos(a),deck-.026,12.66*Math.sin(a),.136,.16,.28,i%8?'ice':'ember',0xffffff,0,0,0,6);
  }
  for(const side of [-1,1])b.boxC(X+side*1.72,deck-.108,0,.76,.08,6.55,'mark',0xffffff,0,.0,0,0);
  b.boxC(X,deck-.108,0,3,.08,.86,'mark',0xffffff,0,0,0,0);
  b.build({dark,alloy,ember,ice,mark:new THREE.MeshBasicMaterial({color:0xffdfa9})},g,{cast:false});
  const logo=canvasTex(1024,256,(ctx,w,h)=>{
    ctx.fillStyle='white';ctx.textAlign='center';
    ctx.font='600 162px Georgia,serif';ctx.fillText('O A S I S',w/2,149);
    ctx.font='500 46px Arial,sans-serif';ctx.fillText('H O T E L     •     D U B A I',w/2,224);
    ctx.fillRect(106,205,134,3);ctx.fillRect(784,205,134,3);
  },{repeat:false});
  const letters=new THREE.Mesh(new THREE.PlaneGeometry(37.8,9.45),new THREE.MeshBasicMaterial({
    map:logo,color:new THREE.Color(4.2,2.4,1.21),transparent:true,depthWrite:false
  }));
  letters.position.set(-5.5,220.41,22.71);g.add(letters);
  return g;
}
export function skyline(g){
  const dist=buildings(g),t=water(g);
  const hotel=crown(g);
  return time=>{
    t.value=time;
    dist.reflected.visible=time<16.05;
    hotel.visible=true;
  };
}
