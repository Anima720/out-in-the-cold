// Surface and undercarriage detail specific to the carrier wing.
// All rigid pieces use metre coordinates, including the cabin and the
// wheel wells. Skinning the airframe never tints an animated rotor or pilot.
import {THREE as T} from './core.js';
import {paintWear} from './fleet-finish.js';
import {shadeFleet} from './fleet-shade.js';
import {X,Z,LR,TAU,ink,seal,rim,nickel} from './airframe-kit.js';

const alloy=0x718893,steel=0x5b6d78,silver=0xb0c0c6,black=0x303e44;
const orange=0xe67c27,ceramic=0x8e999d,blue=0x3a6773;

function plating(base,kit){
  const m=kit.own(base.clone());
  m.name='Flight line / anodised panels';
  m.customProgramCacheKey=()=> 'carrier panels 2';
  m.onBeforeCompile=sh=>{
    sh.uniforms.grainField={value:paintWear()};
    const vary='varying vec3 hullPoint,hullNormal;\n';
    sh.vertexShader=vary+sh.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      hullPoint=position;hullNormal=normal;
    `);
    sh.fragmentShader=vary+'uniform sampler2D grainField;\n'+sh.fragmentShader
      .replace('#include <lights_physical_fragment>',`
        {
          // The longitudinal plates sweep aft on the outer wing.
          vec3 ab=abs(hullNormal);
          vec2 uv=ab.y>=max(ab.x,ab.z)?hullPoint.xz:
                  (ab.x>=ab.z?hullPoint.yz:hullPoint.xy);
          float airfoil=step(1.923,abs(hullPoint.x))*smoothstep(.63,.911,ab.y);
          uv.y-=.196*airfoil*abs(uv.x);
          vec4 enamel=texture2D(grainField,uv*.371);
          vec4 streak=texture2D(grainField,uv*vec2(.417,.078));
          vec4 rivet=texture2D(grainField,uv*.976);
          vec2 panel=uv*vec2(1.359,.853)+vec2(.19,.15);
          vec2 footprint=fwidth(panel);
          float loss=1.-smoothstep(.019,.118,max(footprint.x,footprint.y));
          vec2 seams=abs(fract(panel+.5)-.5);
          vec2 edge=1.-smoothstep(.0025+footprint*.07,.011+footprint*1.16,seams);
          float joint=max(edge.x,edge.y)*loss;
          vec2 stepper=abs(fract(panel.yx*vec2(13.,9.))-.5);
          vec2 fastener=abs(seams-.022)*vec2(54.,47.)+stepper*3.83;
          float dots=(1.-smoothstep(.48,1.124,min(fastener.x,fastener.y)))*loss;
          float index=fract(dot(floor(panel),vec2(.3049,.7385)));
          float discolour=.917+.117*streak.r+.052*enamel.g+loss*(index-.45)*.112;
          float chafe=smoothstep(.743,.964,.76*rivet.g+.26*streak.g)*loss;
          float crease=1.-.36*joint-.29*dots-.112*chafe;
          float paint=smoothstep(.071,.288,max(diffuseColor.g,diffuseColor.r));
          diffuseColor.rgb*=discolour*mix(1.,crease,paint);
          // A thin oil wash darkens trailing metal on the nacelles.
          float cowl=1.-smoothstep(.49,.785,abs(abs(hullPoint.x)-1.23));
          float baked=smoothstep(3.83,6.94,hullPoint.z+.726*(streak.r-.5))*cowl;
          diffuseColor.rgb*=vec3(1.)-vec3(.29,.307,.318)*baked;
          metalnessFactor=clamp(metalnessFactor+.324*chafe+.213*baked,0.,.852);
          roughnessFactor=clamp(roughnessFactor-.113+.136*joint+.137*(enamel.g-.5)
             +.236*(streak.r-.5)-.217*dots,.173,.917);
          vec2 relief=(rivet.ba-.5)*.086*loss;
          normal=normalize(normal+vec3(relief,0.));
        }
        #include <lights_physical_fragment>
      `);
  };
  return m;
}

// Bake only the stationary airframe. Stores, landing gear, tracking
// cannon and pilot's head move independently and are assembled separately.
export function finishHull(b,root,kit,id){
  const start=root.children.length;
  kit.finish(b,root,true);
  const surfaces=new T.Group();
  for(const o of root.children.slice(start)){
    if(!o.material?.isMeshStandardMaterial||o.material.transparent)continue;
    if(o.name==='coat'||o.name==='metal'){
      const k=o.name+'Panels';
      kit[k]??=plating(o.material,kit);
      o.material=kit[k];
    }
    o.userData.airframe=id;
    surfaces.children.push(o);
  }
  shadeFleet(surfaces,id);
}

export function belly(b,s,landed){
  const X=(x,y,z)=>[s*x,y,z];
  // Engine access rings and flush doors, fitted to the lower half of
  // the elliptical nacelle. Each station is interpolated on the skin.
  const sizes=[[-2.745,-.164,.61,.628],[-1.37,-.089,.668,.787],
    [1.241,-.014,.704,.803],[4.66,.017,.655,.687],[6.23,.027,.546,.579]];
  const at=(a,z,add=.013)=>{
    let i=1;
    while(i+1<sizes.length&&sizes[i][0]<z)i++;
    const p=sizes[i-1],q=sizes[i],t=(z-p[0])/(q[0]-p[0]);
    const lerp=k=>p[k]+(q[k]-p[k])*t;
    return X(1.23+(lerp(2)+add)*Math.sin(a),lerp(1)-(lerp(3)+add)*Math.cos(a),z);
  };
  for(const z of [-2.52,-1.37,-.711,.846,1.241,2.86,4.66,5.722]){
    const wire=[];
    for(let j=-3;j<7;j++)wire.push(at(j*.269,z));
    b.pipe(wire,.0117,steel,'coat',5);
    if(z>0)for(const a of [-.254,.24,1.073])b.ball(at(a,z,.024),.034,nickel,'metal',5,4);
  }
  for(const a of [-.51,.49])b.pipe(sizes.map(([z])=>at(a,z)),.016,alloy,'coat',5);
  for(let j=0;j<5;j++){
    const z=.086*j-2.262;
    b.tube(at(-.16,z),at(.274,z),.025,black,'coat',5);
  }
  // Lip, spinner, guide vanes and recessed annulus inside the intake.
  const hub=X(1.23,-.18,-2.985);
  b.ring(hub,Z,.469,.034,alloy,'metal',20);
  b.ring(hub,Z,.372,.018,black,'metal',20);
  b.tube(X(1.23,-.18,-2.976),X(1.23,-.18,-3.056),.114,seal,'metal',13,.036);
  for(let i=0;i<18;i++){
    const a=i*TAU/18;
    const point=(r,d)=>X(1.23+r*Math.cos(a+d),-.18+r*Math.sin(a+d),-2.994);
    b.quad(point(.106,0),point(.369,.224),point(.369,.393),point(.106,.097),
      i%2?black:0x233239,'metal',[0,0,-1]);
  }
  // Brackets and release lugs beneath the hardpoints.
  for(const x of [2.72,4.14]){
    for(const z of [.926,1.981]){
      b.box(X(x,-.453,z),[.277,.111,.211],steel,'metal');
      for(const k of LR)b.tube(X(x+.138*k,-.513,z),X(x+.068*k,-.37,z),.024,nickel,'metal',6);
    }
    b.tube(X(x,-.478,.623),X(x,-.478,2.124),.033,seal,'metal',7);
  }
  if(!landed){
    // Closed undercarriage doors and staggered cooling slots.
    b.pipe([at(.39,-.759),at(.12,-.759),at(.12,.941),at(.43,1.327),at(.68,1.317),
      at(.67,-.732),at(.39,-.759)],.018,rim,'coat',5);
    for(const z of [-.44,.326,1.082]){
      b.tube(at(.558,z,.036),at(.658,z,.037),.043,steel,'metal',7);
    }
    const bay=(u,z,away)=>X(u,-.53-(z+4.74)*.109+.35*u*u-away,z);
    const skin=(u,v,za,zb,d,tint)=>b.quad(bay(u,za,d),bay(v,za,d),bay(v,zb,d),bay(u,zb,d),
      tint,'coat',[0,-1,0]);
    skin(.002,.287,-4.737,-3.66,.014,steel);
    skin(.028,.253,-4.686,-3.72,.023,ceramic);
    skin(.047,.223,-4.592,-4.531,.029,orange);
  }
  for(let i=0;i<6;i++)b.tube(at(.192,3.2+i*.121),at(.574,3.231+i*.12),.041,seal,'coat',6);
}

// The escort's gimbal and rotor are articulated separately. The turbine
// nacelles, cockpit surrounds and the tail transmission are all rigid.
export function gunshipTrim(b,s){
  const p=(x,y,z)=>[s*x,y,z];
  const dark=0x344e54;
  for(const [z,h] of [[-3.289,.156],[-1.728,.649]]){
    const a=(x,y,d)=>p(x,y+h,z+d);
    // Windshield seal, hinge, lever and emergency latch.
    b.pipe([a(.59,-.163,-.847),a(.672,-.131,-.326),a(.68,-.119,.363),
       a(.683,-.16,.753),a(.584,.841,.771)],.037,dark,'coat',6);
    b.tube(a(.566,.904,.034),a(.679,-.135,.034),.025,black,'metal',6);
    b.tube(a(.537,.938,.253),a(.678,-.122,.436),.029,rim,'coat',6);
    b.tube(a(.512,.83,-.411),a(.657,.053,-.485),.016,nickel,'metal',5);
    for(const i of [-1,1]){
      b.box(a(.622,.859,.632*i+.073),[.092,.053,.103],steel,'metal');
      b.box(a(.686,-.197,.283*i+.087),[.069,.078,.137],alloy,'metal');
    }
    b.box(a(.678,-.089,.25),[.059,.069,.214],black);
    b.tube(a(.714,-.08,.168),a(.712,-.071,.326),.022,orange,'metal',6);
    b.tube(a(.521,.878,-.379),a(.524,.865,-.546),.025,ink);
    b.box(a(.525,.867,-.562),[.104,.131,.061],rim);
    b.box(a(.527,.872,-.529),[.093,.117,.027],nickel,'metal');
    b.tube(a(.301,.037,-.883),a(.21,.778,-.402),.014,black,'coat',6);
    b.tube(a(.17,.271,-.746),a(.216,.856,-.351),.013,ink,'coat',6);
  }
  // Intake vanes, annular exhaust petals and segmented access straps.
  const x=1.013;
  b.tube(p(x,.657,-.835),p(x,.657,-.948),.118,black,'metal',16,.026);
  for(let j=0;j<17;j++){
    const a=TAU*j/17;
    const r=(v,d,z)=>p(x+v*Math.sin(a+d),.658+v*Math.cos(a+d),z);
    b.quad(r(.095,0,-.844),r(.275,.311,-.844),r(.275,.428,-.844),r(.095,.142,-.844),
      j%2?steel:black,'metal',[0,0,-1]);
    b.tube(r(.32,0,1.97),r(.371,0,1.587),.013,steel,'metal',4);
  }
  b.ring(p(x,.658,-.837),Z,.293,.017,nickel,'metal',20);
  b.ring(p(x,.658,1.997),Z,.303,.026,alloy,'metal',16);
  for(const z of [-.446,.052,.693,1.245]){
    const radius=.453+(z+.46)*.023;
    b.ring(p(x,.658,z),Z,radius,.018,steel,'coat',18);
    b.box(p(x+radius,.667,z),[.053,.117,.117],dark);
    b.box(p(x+radius+.019,.672,z),[.058,.056,.063],nickel,'metal');
  }
  for(let j=0;j<9;j++){
    const z=.078+j*.062;
    b.tube(p(1.342,1,z),p(1.479,.741,z+.072),.021,black,'coat',5);
  }
  // Twin blade roots, swashplate links and guide wires.
  b.tube(p(.278,1.405,.08),p(.299,1.936,.104),.046,ink,'metal',7);
  b.tube(p(.299,1.918,.104),p(.319,2.213,.179),.029,nickel,'metal',7);
  b.ball(p(.315,2.22,.18),.065,steel,'metal',7,5);
  b.tube(p(.23,1.683,.699),p(.313,2.189,.579),.031,nickel,'metal',7);
  b.tube(p(.364,1.461,.38),p(.248,1.913,.73),.042,steel,'metal',7);
  b.tube(p(.179,1.709,.198),p(.336,1.763,.637),.053,rim,'metal',7);
  for(const u of [1.649,2.687]){
    for(const z of [-1.061,-.582,.421,.721])b.ring(p(u,-.494,z),Z,.25,.026,
      z< -1?orange:steel,'metal',12);
    b.tube(p(u,-.494,.812),p(u,-.494,.853),.208,seal,'metal',12);
    b.ring(p(u,-.494,.856),Z,.166,.016,nickel,'metal',12);
    for(let i=0;i<6;i++){
      const a=i*TAU/6;
      b.tube(p(u+.19*Math.cos(a),-.494+.19*Math.sin(a),.835),
        p(u+.19*Math.cos(a),-.494+.19*Math.sin(a),.867),.019,ink,'metal',5);
    }
  }
  // Access steps and the actual two shock struts under the crew.
  b.pipe([p(.648,-.412,-3.174),p(.878,-.661,-3.135),p(.893,-.65,-2.423),
      p(.736,-.354,-2.367)],.023,nickel,'metal',7);
  b.tube(p(.93,-.841,-1.488),p(1.16,-1.213,-1.637),.101,dark,'metal',9);
  for(const u of [1.403,1.159])b.ring(p(u,-1.349,-1.666),X,.128,.018,nickel,'metal',12);
  b.tube(p(1.379,-1.35,-1.666),p(1.442,-1.35,-1.666),.096,blue,'metal',8);
  for(let i=0;i<6;i++){
    const a=i*TAU/6;
    b.ball(p(1.413,-1.349+.112*Math.sin(a),-1.666+.112*Math.cos(a)),.019,alloy,'metal',5,3);
  }
  for(let i=0;i<5;i++){
    const z=3.39+.72*i,w=.49-(z-2.89)*.071;
    b.tube(p(w,.26,z-.08),p(w,.58,z+.086),.029,dark,'coat',6);
  }
  b.pipe([p(.361,.656,2.42),p(.261,.796,3.71),p(.196,.772,5.172),p(.102,.697,7.7)],.027,steel,'metal',7);
  b.tube(p(.114,.237,5.37),p(.134,-.281,5.607),.024,ink);
  b.tube(p(.218,.478,7.319),p(.252,.614,8.773),.017,black);
}
