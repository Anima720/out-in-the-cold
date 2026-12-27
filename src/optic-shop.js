import { G, THREE, clamp } from './core.js';
import { glassLight,glassUniforms } from './scene-probe.js';
import { IN } from './indoor.js';
import { mat4 } from './geom.js';
import { finish as F, H, assembly, turned, band, screw, side, plate, mark, ribs, mergeInto } from './armory.js';

// Laminated sight glass. The edge of the coating catches a little of the sky at
// hip level. Looking straight down the axis leaves the central image clear.
export function coated(g,shape,x,y,z,round){
  const material=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{...glassUniforms(),roundLens:{value:round?1:0},daylight:{value:1}},
    vertexShader:`varying vec2 v;
      varying vec3 ray;
      varying vec3 incoming,curvature;
      void main(){
        v=uv*2.-1.;
        ray=normalize((vec4(-modelViewMatrix[3].xyz,0.)*modelViewMatrix).xyz);
        incoming=(modelViewMatrix*vec4(position,1.)).xyz;
        curvature=normalMatrix*vec3(v*vec2(.114,.094),1.);
        gl_Position=projectionMatrix*vec4(incoming,1.);
      }`,
    fragmentShader:`varying vec2 v;
      varying vec3 ray;
      varying vec3 incoming,curvature;
      ${glassLight}
      uniform float roundLens,daylight;
      float hash(vec2 p){
        vec3 u=fract(p.xyx*vec3(.102,.138,.123));
        u+=dot(u,u.yzx+33.55);
        return fract((u.x+u.y)*u.z);
      }
      void main(){
        float r=mix(max(abs(v.x),abs(v.y)),length(v),roundLens);
        float angle=smoothstep(.0,.47,length(ray.xy));
        float border=smoothstep(.57,1.,r);
        vec2 p=v+ray.xy*.68;
        float f=dot(p,vec2(.22,.86));
        float ridge=abs(f-.13-daylight*.052*sin(p.x*8.));
        vec3 low=vec3(.009,.026,.04);
        vec3 high=mix(vec3(.096,.046,.019),vec3(.082,.235,.288),daylight);
        vec3 c=mix(low,high,smoothstep(-.12,.45,f));
        c+=mix(vec3(.135,.062,.022),vec3(.082,.124,.125),daylight)*exp(-ridge*12.)*angle;
        c+=vec3(.26,.122,.036)*smoothstep(.34,.99,r)*(.5+.5*cos(f*5.+angle*2.));
        c+=vec3(.52,.52,.39)*exp(-90.*abs(length(p+vec2(.14,-.21))-.97))*angle;
        float dust=smoothstep(.977,1.,hash(floor(v*73.)))*(.1+.45*border);
        float a=min(.72,.025+.214*border+(.24+.124*daylight)*angle+.145*dust);
        // The straight optical axis remains neutral. Tilt the housing to
        // see the scene slide across the meniscus and the dielectric rim.
        float rim=max(.8*border,angle);
        vec3 radiance=glazing(incoming,curvature);
        vec3 flare=vec3(.824,.964,1.036)+vec3(.131,-.055,-.106)*cos(7.*f);
        c*=1.-.394*reflectSite*rim;
        c+=radiance*flare*rim*(.893+.578*angle);
        a=min(.805,a+reflectSite*rim*.132);
        gl_FragColor=vec4(c+vec3(.64,.53,.35)*dust,a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const m=new THREE.Mesh(shape,material);m.position.set(x,y,z);m.renderOrder=10;
  // Match the eye's light adaptation in the mine and inside the train.
  m.onBeforeRender=()=>{
    material.uniforms.daylight.value=clamp((G.sunI??1.6)*.625,0,1)*(1-.88*(IN.cam||0));
  };
  g.add(m);
}
function glass(g,r,z){
  coated(g,new THREE.CircleGeometry(r,56),0,0,z,true);
}

// Two machined side webs sit on a cross-bolt saddle. The negative space and the
// two small screw heads remain visible from behind after adapting to a host rail.
function bridge(g,R,w,len){
  const unit=new THREE.Group(), [holder,b]=assembly();
  const end=len/2,h=.032,left=w*.5;
  const outline=[[-end+.003,-.011],[-end*.6,.006],[-end+.003,.012],[end-.003,.012],
    [end*.64,.006],[end-.004,-.011]];
  const hole=[[-end*.46,-.006],[-end*.38,.003],[-end*.28,.006],[end*.28,.006],[end*.46,-.006]];
  for(const s of [-1,1]){
    side(b,outline,.0035,s*(left-.0023),F.receiver,'anodized',.00061,[hole]);
    b.boxC(s*(left-.0013),-.0133,0,.0075,.0068,len-.002,'anodized',F.iron,0,0,.17*s,.0008);
    for(const j of [-1,1])screw(b,s*(left+.00258),-.0127,j*end*.61,.0031,s,.61*j);
    b.boxC(s*(left-.0019),.0109,end*.39,.002,.002,.011,'chrome',F.parker);
  }
  b.boxC(0,-.0099,0,w+.002,.004, len,'anodized',F.graphite,0,0,0,.0006);
  // Bevel the saddle ends and keep the gap under the tube open.
  const t=left+.0015;
  plate(b,[[-t,.0118],[-t+.0012,.0104],[t-.0012,.0104],[t,.0118],
    [t,.0146],[t-.0015,.016],[-t+.0015,.016],[-t,.0146]],
    len-.0036,mat4(0,0,0),F.receiver,'anodized',.00032);
  b.boxC(0,.0094,0,w-.001,.002,len-.008,'grip',F.black);
  for(const k of [-1,1]){
    b.cyl(0,-.012,k*end*.61,.0023,.0023,w+.004,'anodized',F.dark,0,0,H,12);
    screw(b,k*w*.285,.0131,end-.0012,.00165,0,-.3,false);
  }
  // Cam lever and spring catch nested into the outboard clamp.
  side(b,[[-end*.76,-.0119],[-end*.61,-.0159],[-end*.39,-.0161],
    [-end*.18,-.0134],[end*.72,-.0118],[end*.77,-.0096],[-end*.35,-.0087]],
    .0029,-left-.00468,F.iron,'anodized',.00046);
  screw(b,-left-.0066,-.0122,-end*.54,.00286,-1,.67);
  for(let i=0;i<4;i++)b.boxC(-left-.00677,-.0109,end*(.14+i*.113),
    .0006,.00243,.00065,'chrome',F.parker,-.28,0,0,0);
  mergeInto(b,R,holder);
  holder.scale.y=1/h;unit.add(holder);g.add(unit);g.userData.riser=unit;
}
function dial(b,x,y,z,r,length,axis,material=F.iron){
  // Lathe axis is local +Z. Bases and the cap have different surface treatments.
  const M=mat4(x,y,z,axis===0?-H:0,axis*H);
  turned(b,[[0,r*.85],[.0007,r],[length*.28,r],[length*.31,r*.83],
    [length*.41,r*.83],[length*.46,r*.965],[length-.001,r*.965],[length,r*.887,F.grey],
    [length,r*.78,material],[length-.00048,r*.7],[length-.00048,.0001]],material,'anodized',M,30);
  // One scalloped collar gives the knob a rolled edge and a continuous rim.
  const outline=[];
  for(let i=0;i<16;i++)for(const [a,q] of [[0,.947],[.18,1.015],[.62,1.015],[.80,.947]]){
    const t=(i+a)*Math.PI/8;
    outline.push([q*r*Math.cos(t),q*r*Math.sin(t)]);
  }
  plate(b,outline,length*.335,M.clone().multiply(mat4(0,0,length*.705)),F.parker,'anodized',.00017);
  b.add(new THREE.BoxGeometry(.97*r,r*.163,.0003).translate(0,0,length-.000285),'grip',F.black,M.clone().multiply(mat4(0,0,0,0,0,.57)));
  for(let i=-3;i<=3;i++){
    const a=i*.51;
    const q=mat4(-Math.sin(a)*r*.694,Math.cos(a)*r*.694,length-.00025,0,0,a);
    b.add(new THREE.BoxGeometry(.00035,.00112,.00042),'anodized',i?F.worn:0xe99251,q.premultiply(M));
  }
}

export function microSight(R,ret,L){
  const [g,b]=assembly(),e=L*.5;
  // Blackened bore, eyepiece lip, flared bell, retaining steps and two recessed seals.
  turned(b,[[-e,.0133],[-e,.0164],[-e+.001,.0177,F.grey],[-e+.007,.0177,F.iron],
    [-e+.008,.0169],[-.0239,.0169],[-.0231,.0161],[-.019,.0161],[-.018,.0168],
    [.011,.0168],[.012,.0161],[.017,.0161],[.018,.0173],[e-.006,.0173],[e-.005,.0169],
    [e-.0012,.0169,F.receiver],[e,.01624,F.grey],[e,.01465,F.receiver],[e-.00034,.0142,F.dark],
    [e-.0023,.0142,F.shadow],[e-.0026,.01382,F.lip],[e-.005,.01382,F.shadow],
    [e-.0052,.0133,F.grey],[-e+.003,.0133,F.shadow],[-e,.0133,F.dark]],F.iron,'anodized',null,56);
  band(b,-.0246,.00134,.01688,.01742,F.dark,'grip',null,44);
  band(b,.0158,.00144,.01602,.01659,F.copper,'chrome',null,44);
  band(b,.019,.00231,.01712,.01768,F.dark,'grip',null,44);
  band(b,.0304,.00065,.01684,.01724,F.parker,'chrome',null,44);
  band(b,.024,.00471,.01711,.01775,F.shadow,'grip',null,48);
  ribs(b,mat4(0,0,.024),.01777,.00076,.00361,48,F.iron,'grip',.00054);
  for(let i=0;i<3;i++)band(b,.0246-.0021*i,.0009,.01295,.01347,i?F.shadow:F.parker,'grip',null,44);
  // Small witness marks stamped into the back of the ring.
  for(const a of [.16,1.57,2.99,3.3,4.7,6.12]){
    b.boxC(.01548*Math.sin(a),.01548*Math.cos(a),e+.00004,.00068,.00117,.00008,
      'anodized',a===1.57?F.copper:0xb2afa0,0,0,-a,0);
  }
  b.boxC(0,-.0148,-.001,.022,.007,.042,'anodized',F.iron,0,0,0,.00139);
  // The recessed emitter stays below the aiming window.
  plate(b,[[-.0094,-.0153],[-.0081,-.0127],[-.0046,-.0106],
    [.0046,-.0106],[.0081,-.0127],[.0094,-.0153]],
    .0091,mat4(0,0,.0185),F.shadow,'grip',.00028);
  b.boxC(0,-.01157,.0234,.0047,.00073,.00032,'anodized',F.parker,0,0,0,0);
  // Offset rheostat, locking cap and windage knob.
  dial(b,.0146,0,-.004,.0083,.0103,1);
  dial(b,0,.0155,-.005,.0079,.0094,0);
  dial(b,-.0156,.00012,-.003,.0113,.0095,-1);
  mark(b,5,-.02528,.0037,-.003,.0145,.0058);
  mark(b,8,0,.02502,-.004,.0124,.0031,0,-H);
  b.boxC(-.0168,-.004,.011,.0016,.008,.00115,'anodized',0xc8863d);
  for(const s of [-1,1])screw(b,s*.0113,-.014,.012,.00179,s,.3);
  mergeInto(b,R,g);bridge(g,R,.0252,.043);
  glass(g,.01345,e-.0058);g.add(ret);
  return {g,ret};
}

// A hard guard and an elastomer lens carrier sit on separate shoulders. The
// aperture, lower sill and sight axis stay clear of the reticle at full ADS.
export function windowSight(R,ret,L){
  const [g,b]=assembly(),e=L/2;
  const hood=[[-.023,-.016],[-.023,.008],[-.0219,.0118],[-.0173,.0186],[-.014,.0205],
    [.014,.0205],[.0173,.0186],[.0219,.0118],[.023,.008],[.023,-.016]];
  const cut=[[-.019,-.013],[-.019,.008],[-.0155,.0145],[-.011,.0164],
    [.011,.0164],[.0155,.0145],[.019,.008],[.019,-.013]];
  const glassWindow=[[-.0164,-.011],[-.0164,.008],[-.012,.0136],[.012,.0136],
    [.0164,.008],[.0164,-.011]];
  plate(b,hood,.036,mat4(0,0,.001),F.parker,'anodized',.00073,[cut]);
  plate(b,cut,.007,mat4(0,0,-.006),F.dark,'grip',.00046,[glassWindow]);
  // Recessed wiper seal and narrow wear line on the eyepiece.
  const seal=cut.map(([x,y])=>[x*1.042,y*1.058]);
  plate(b,seal,.00056,mat4(0,0,.01966),F.dark,'grip',.00013,[cut]);
  for(const s of [-1,1]){
    screw(b,s*.02147,-.009,.01975,.00156,0,-.54*s);
    screw(b,s*.01476,.01719,.01975,.00115,0,.41*s);
    b.boxC(.019*s,.0125,.01978,.00069,.0032,.00018,'anodized',F.worn,0,0,s*.59,0);
  }
  b.boxC(0,-.022,0,.042,.018,L,'grip',F.graphite,0,0,0,.0042);
  b.boxC(0,-.031,0,.037,.005,L-.01,'anodized',F.iron,0,0,0,.0012);
  const key=(x,y,z,w,h,ch,d,c,mat)=>{
    const outline=[[-w,-h+ch],[-w,h-ch],[-w+ch,h],[w-ch,h],[w,h-ch],[w,-h+ch],
      [w-ch,-h],[-w+ch,-h]];
    plate(b,outline,d,mat4(x,y,z),c,mat,.00021);
  };
  key(0,-.022,e-.00024,.0188,.0078,.0023,.0032,F.iron,'anodized');
  key(0,-.022,e+.0012,.0179,.007,.0018,.0015,F.black,'grip');
  for(const s of [-1,1]){
    const x=s*.00755;
    key(x,-.022,e+.00224,.0068,.00555,.0014,.0016,F.graphite,'grip');
    key(x,-.022,e+.00314,.0059,.00456,.001,.00077,F.receiver,'grip');
    for(const j of [-1,1]){
      b.boxC(x+j*.00148,-.022,e+.0038,.00091,.00485,.00031,'grip',0xbdb8a8,0,0,-j*s*.8,0);
      b.boxC(x+.00445*j,-.022,e+.00372,.00038,.00455,.00039,'grip',F.parker,0,0,0,0);
    }
    screw(b,.01614*s,-.022,e+.00204,.00134,0,.58*s);
    screw(b,s*.0228,-.007,.009,.0029,s,.28);
    screw(b,s*.0228,-.01,-.013,.00231,s,.67);
    b.cyl(s*.009,-.02,-.029,.009,.009,.026,'anodized',F.dark,H,0,0,22);
    band(b,-.041,.0032,.00865,.0094,F.iron,'anodized',mat4(s*.009,-.02,0),20);
  }
  // Windage control and engraved index at the front corner of the hood.
  dial(b,-.022,-.003,-.006,.0076,.0082,-1);
  mark(b,0,-.02386,.006,.004,.027,.0055);
  mark(b,5,-.0239,-.0017,.0107,.011,.0045);
  b.boxC(-.02386,-.003,.0033,.00044,.00077,.00268,'anodized',F.copper,0,0,0,0);
  mergeInto(b,R,g);bridge(g,R,.031,.049);
  coated(g,new THREE.PlaneGeometry(.033,.025),0,.001,-.006,false);
  g.add(ret);return {g,ret};
}

export function prismSight(R,ret,chev,L){
  const [g,b]=assembly(),e=L*.5;
  turned(b,[[-e,.0169],[-e,.0206],[-e+.002,.022],[-e+.031,.022],[-.028,.0175],
    [-.023,.0175],[-.018,.0193],[.026,.0193],[.031,.0181],[.043,.0217],[.056,.0217],
    [.057,.0206],[e-.003,.0206],[e,.0197],[e,.01685,F.parker],[e-.005,.01685,F.dark],
    [e-.006,.01608,F.parker],[-.025,.0156,F.shadow],[-e,.0169,F.shadow]],F.iron,'anodized',null,48);
  band(b,.066,.015,.0199,.0222,F.dark,'grip',null,48);
  band(b,e,.0027,.01686,.02175,F.graphite,'grip',null,48);
  ribs(b,mat4(0,0,.066),.0223,.0013,.0098,42,F.graphite,'grip');
  band(b,.053,.0025,.02133,.022,F.parker,'chrome');
  dial(b,-.017,0,-.002,.0093,.009,-1);
  dial(b,.017,0,.003,.0083,.0088,1);
  b.boxC(0,.02,-.004,.013,.009,.092,'anodized',F.graphite,0,0,0,.0014);
  for(let s of [-1,1])b.boxC(s*.004,.0241,-.004,.002,.004,.09,'grip',F.iron,0,0,0,.00061);
  b.cyl(0,.0248,-.004,.0021,.0021,.086,'fiber',0xffffff,H,0,0,12);
  b.boxC(0,-.019,.001,.026,.011,.069,'anodized',F.receiver,0,0,0,.0017);
  mark(b,13,-.0194,-.004,.016,.019,.007);
  mergeInto(b,R,g);bridge(g,R,.031,.069);glass(g,.01633,e-.008);
  g.add(ret,chev);return {g,ret};
}
