// Flight hardware and animation shared by the finale and campaign.
// The scene owns the searchlight target and the shaft of scattered light.
// The aircraft owns every moving mechanism and both flight deck cameras.
import { THREE,clamp,smooth } from './core.js';
import { canvasTex,TEX } from './geom.js';
import { Skin,finishes,mount,TAU,LR,X,Y,Z,add,mid,unit,sub,times,ink,seal,rim,nickel,amber } from './airframe-kit.js';
import { transportHull,assaultHull } from './airframe.js';
import { flightDeck,crewMotion,tandemCrew } from './flightdeck.js';

function fan(g,o,r,tail,rescue){
  const group=mount(g,tail?'tail rotor':'main rotor',o),b=new Skin(rescue);
  const blades=tail?3:5,axis=tail?X:Y,rad=tail?.025:.081;
  const point=(a,t,w=0,y=0)=>{
    const u=Math.sin(a)*r*t+w*Math.cos(a),v=Math.cos(a)*r*t-w*Math.sin(a);
    return tail?[y,v,u]:[u,y+t*t*.39,v];
  };
  const shaft=tail?.138:.394,thick=tail?.122:.192;
  b.lathe([0,0,0],axis,[[-thick,.018],[-.68*thick,shaft*.84],[-.457*thick,shaft],[.41*thick,shaft],[.649*thick,shaft*.68],[thick,.018]],
    [rim,0x393f3d,seal,nickel,rim],'metal',12);
  for(let i=0;i<blades;i++){
    const a=i*TAU/blades,P=(t,w,h)=>point(a,t,w,h),root=tail?.158:.108;
    b.tube(P(.016),P(root+.009),rad,0x38413f,'metal',8);
    b.tube(P(.042),P(.071),rad*1.33,rim,'metal',8);
    if(!tail){
      b.tube(P(.032,-.29,-.082),P(.088,-.11,-.082),.042,seal,'metal',6);
      b.tube(P(.061,-.205,-.082),P(.092,-.12,-.082),.027,nickel,'metal',6);
      b.tube(P(.052,-.186,-.093),P(.032,-.065,-.219),.022,nickel,'metal',6);
      b.tube(P(.083),P(.137),.113,0x353c3b,'metal',9,.069);
      b.tube(P(.101,0,-.09),P(.101,0,.109),.047,nickel,'metal',7);
    }
    const width=tail?.119:.247,tip=tail?-.031:-.158;
    const stops=[root,.21,.903,.945,.977,1];
    const colors=[0x474c47,0x30373a,0x242927,rescue?0xffaf4b:0xc1b477,0xc04626];
    const edge=(t,d)=>P(t,(t>.9?(t-.9)*10:0)*tip+d*width*(t>root?1:.55),d*(tail?.012:.035));
    for(let j=1;j<stops.length;j++){
      const p=stops[j-1],q=stops[j];
      b.quad(edge(p,-1),edge(p,1),edge(q,1),edge(q,-1),colors[j-1],'rotor');
      const a0=edge(p,1),a1=edge(q,1);
      b.quad(a0,a1,add(a1,axis,-rad*.62),add(a0,axis,-rad*.62),colors[j-1],'rotor');
    }
    // Several swept sectors leave clear gaps between blades. At a shallow
    // viewing angle the hinged, coned blade profile still reads edge-on.
    const spread=tail?.61:.297;
    for(let k=0;k<4;k++){
      const u=a+spread*(k/2-1),v=u+spread*.5;
      for(const [p,q,c] of [[root,.55,0x333b3d],[.55,.948,0x252c2d],[.948,1,rescue?0xad632c:0x716944]])
        b.quad(point(u,p),point(v,p),point(v,q),point(u,q),c,'smear',null,
          [[k*.25,p],[(k+1)*.25,p],[(k+1)*.25,q],[k*.25,q]]);
    }
  }
  b.build(group,finishes(rescue),false);return group;
}
function rotors(g,f,hind=false,rescue=false){
  const rotor=fan(g,f.hub,hind?8.48:10.46,false,rescue);
  const tail=fan(g,f.rotor,hind?1.576:1.798,true,rescue);
  return {rotor,tail};
}

let transport,assault;
function reuse(template){
  const g=template.clone(true);
  g.userData={rotor:g.getObjectByName('main rotor'),tail:g.getObjectByName('tail rotor')};
  return g;
}
export function buildTransportHeli(){
  if(!transport){
    const g=new THREE.Group(),b=new Skin(),f=transportHull(b,g);
    flightDeck(b,g);rotors(g,f);
    b.ball(f.red,.075,0xff2512,'lit',7,4);
    b.ball(f.white,.051,0xe7ccb0,'lit',7,4);
    b.build(g);transport=g;
  }
  return reuse(transport);
}

export function buildHindHeli(){
  if(!assault){
    const g=new THREE.Group(),b=new Skin(),f=assaultHull(b);
    tandemCrew(b);rotors(g,f,true);
    b.ball(f.red,.062,0xf52312,'lit',7,4);
    b.ball(f.white,.041,0xdadfc8,'lit',7,4);
    b.build(g);assault=g;
  }
  return reuse(assault);
}

let haloMap;
function glow(parent,pos,color,size,brightness=.78) {
  const map=TEX.soft || (haloMap ||= canvasTex(64,64,(c,w)=>{
    const h=w/2,rad=c.createRadialGradient(h,h,0,h,h,h);
    rad.addColorStop(0,'#ffffffff');rad.addColorStop(.18,'#ffffff8f');rad.addColorStop(.47,'#ffffff30');rad.addColorStop(1,'#ffffff00');
    c.fillStyle=rad;c.fillRect(0,0,w,w);
  },{repeat:false}));
  const m=new THREE.SpriteMaterial({map,color,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true,opacity:brightness});
  const sprite=new THREE.Sprite(m);
  sprite.position.fromArray(pos);sprite.scale.setScalar(size);sprite.renderOrder=4;
  parent.add(sprite);return sprite;
}

function lights(g,b,f) {
  const beacon=mount(g,'anti-collision'),tailW=mount(g,'tail strobe');
  for(const s of LR){
    const pos=[s*1.334,.672,2.709],c=s<0?0xff2817:0x21ff98;
    b.tube([s*1.223,.672,2.709],pos,.124,seal,'metal',10,.079);
    b.ball(pos,.059,c,'lit',10,6);
    glow(g,add(pos,X,s*.042),c,.75);
  }
  const red=new Skin(true),white=new Skin(true);
  for(const pos of [f.red,[0,-1.354,.684]]){
    red.ball(pos,[.098,.113,.098],0xff2917,'lit');
    glow(beacon,pos,0xff240d,1.48);
  }
  white.ball(f.white,.076,0xe4faff,'lit');
  glow(tailW,f.white,0xd5ecff,.91);
  red.build(beacon);white.build(tailW);
  const bl=new THREE.PointLight(0xff240c,0,8.5,1.64);
  bl.position.fromArray(add(f.red,Y,.27));g.add(bl);
  return {beacon,tailW,bl};
}

// Beam geometry's +Z axis goes from the aperture to the spot on the roof.
// Integrate across the round section and extinguish toward its distal end.
// It shares the real spotlight's field angle so the two cannot drift apart.
function shaft(halfAngle) {
  const shape=new THREE.ConeGeometry(Math.tan(halfAngle),1,36,1,true).translate(0,-.5,0).rotateX(-Math.PI/2);
  const shader=new THREE.ShaderMaterial({
    transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,
    uniforms:{power:{value:1},time:{value:0}},
    vertexShader:`varying vec3 vN;varying vec3 vV;varying vec3 vP;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        vN=normalMatrix*normal;vV=-p.xyz;vP=position;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`uniform float power;uniform float time;
      varying vec3 vN;varying vec3 vV;varying vec3 vP;
      void main(){
        float z=vP.z,edge=abs(dot(normalize(vN),normalize(vV)));
        float falloff=smoothstep(.004,.021,z)*(1.-smoothstep(.76,1.,z));
        float ribbon=sin(vP.x*48.+vP.z*27.+time*2.)*sin(vP.y*99.+z*10.+time*1.2);
        float cone=pow(edge,.94)*(.074+.118*exp(-z*8.))*(.97+.083*ribbon);
        gl_FragColor=vec4(.585,.769,.955,power*cone*falloff);
      }`
  });
  shader.forceSinglePass=true;
  const cone=new THREE.Mesh(shape,shader);cone.renderOrder=3;return cone;
}

function searchlight(g,b) {
  const pivot=[0,-1.413,-4.935];
  b.box([0,-1.202,-4.89],[.465,.163,.476],seal,'metal');
  b.tube([0,-1.333,-4.935],[0,-1.123,-4.935],.203,rim,'metal',14);
  b.ball(pivot,.238,0x253238,'metal',14,8);
  const gimbal=mount(g,'stabilised searchlight',pivot),lamp=new Skin(true);
  lamp.lathe([0,0,0],Z,[[.095,.196],[.169,.197],[.182,.219],[.282,.218],[.292,.192],[.271,.163]],
    [0x263338,seal,0x475966,rim,seal],'metal',18);
  lamp.tube([0,0,.241],[0,0,.273],.183,0xe4f4ff,'lit',20);
  for(let i=0;i<8;i++){
    const a=TAU*i/8,q=[Math.cos(a)*.194,Math.sin(a)*.194,.284];
    lamp.tube(q,add(q,Z,.019),.013,nickel,'metal',6);
  }
  const finishesHere=finishes(true),emitter=finishesHere.lit.clone();
  lamp.build(gimbal,{...finishesHere,lit:emitter});
  const flare=glow(gimbal,[0,0,.292],0xbfe5ff,2.14,.83);
  const spot=new THREE.SpotLight(0xe0eeff,900,0,.125,.635,1.2);
  spot.position.fromArray(pivot);g.add(spot);
  return {spot,cone:shaft(spot.angle),gimbal,flare,emitter};
}

function hoist(g,b){
  const steel=0x53646a,body=0xe48224;
  const doorway=mount(g,'port hatch',[-1.26,0,-2.1]);
  const winch=mount(g,'fairlead',[-2.02,1.1,-2.1]);
  for(const z of [-2.428,-1.777]){
    b.tube([-1.124,.913,z],[-1.85,1.178,-2.075],.057,steel,'metal');
    b.tube([-.826,1.332,z],[-1.85,1.178,-2.075],.043,rim,'metal');
    b.box([-1.114,.962,z],[.227,.172,.16],seal,'metal');
    b.box([-1.29,.877,z],[.11,.11,.089],nickel,'metal');
  }
  b.box([-1.733,1.106,-2.118],[.653,.177,.331],body);
  b.lathe([-1.879,1.322,-2.1],Z,[[-.317,.021],[-.28,.152],[-.22,.19],[-.171,.19],[-.126,.152],[.185,.152],[.198,.19],[.28,.189],[.31,.121],[.317,.011]],
    [body,body,seal,rim,steel,ink,body,body,steel],'metal',16);
  for(let i=0;i<8;i++)b.ring([-1.879,1.322,-2.224+i*.037],Z,.151,.012,nickel,'metal',14,4);
  b.tube([-2.02,1.017,-2.1],[-2.02,1.126,-2.1],.083,seal,'metal',10);
  b.box([-1.952,1.011,-2.292],[.126,.037,.08],0xffc36c,'lit');
  b.pipe([[-1.081,1.018,-2.363],[-1.272,1.231,-2.471],[-1.694,1.407,-2.456],[-1.798,1.358,-2.27]],.017,ink,'metal');
  glow(g,[-1.952,.989,-2.294],0xffad54,.464,.55);
  const rope=mount(g,'hoist wire'),wire=new Skin(true);
  wire.tube([0,0,0],[0,1,0],.013,nickel,'metal',6);
  wire.build(rope);
  const hook=mount(g,'rescue hook'),metal=new Skin(true);
  metal.lathe([0,0,0],Y,[[-.178,.033],[-.152,.056],[-.091,.056],[-.085,.066],[.047,.066],[.075,.035],[.079,.016]],
    [seal,rim,ink,body,amber,ink],'coat',12);
  metal.tube([0,-.021,0],[0,-.008,0],.069,seal,'metal',12);
  metal.tube([0,-.17,-.049],[0,-.17,.049],.048,nickel,'metal');
  const points=[[0,-.16,0],[-.037,-.218,0],[-.05,-.266,0],[-.028,-.319,0],[.022,-.327,0],[.066,-.287,0],[.067,-.247,0]];
  metal.pipe(points,.018,nickel,'metal',8);
  metal.tube([0,-.179,0],[.067,-.25,0],.008,body,'coat',6);
  metal.build(hook);
  return {doorway,winch,rope,hook};
}

let saved;
export function buildRescueHeli(){
  if(saved&&!saved.g.parent&&!saved.cone.parent)return saved;
  const b=new Skin(true),g=new THREE.Group();g.name='Arctic rescue 17';
  const f=transportHull(b,g);
  const H={g,door:f.door,...flightDeck(b,g),...rotors(g,f,false,true),...lights(g,b,f),...searchlight(g,b),...hoist(g,b)};
  b.build(g);
  return saved=H;
}

const up=new THREE.Vector3(0,1,0),wire=new THREE.Vector3(),q=new THREE.Quaternion(),targetLocal=new THREE.Vector3();
// Call once after positioning H.g. Seconds are local to this shot. target
// is a world-space Vector3. door/signal and lamp power are unit gains,
// drop is the length of suspended cable below the stowed position in m.
export function animateRescueHeli(H,t,target,{
  door=smooth((t-4.8)/2.32),drop=3.68*smooth((t-7.28)/3.9),
  signal=smooth((t-6.06)/.786)*(1-smooth((t-9.624)/.762)),power=1
}={}){
  const {g,spot,cone}=H;
  H.rotor.rotation.y=t*22.64;H.tail.rotation.x=t*61.2;
  H.door.position.z=1.54*clamp(door,0,1);
  const pulse=(t+.094)%1.196;
  const flash=Math.max(0,1-Math.abs(pulse-.107)/.107);
  const s=t%1.625;
  H.beacon.visible=flash>.08;H.bl.intensity=16*flash;
  H.tailW.visible=s<.066||(s>.157&&s<.224);
  g.updateWorldMatrix(true,false);
  spot.target.position.copy(target);spot.target.updateMatrixWorld();
  spot.getWorldPosition(cone.position);
  const length=cone.position.distanceTo(target);
  H.gimbal.lookAt(target);cone.lookAt(target);
  cone.scale.setScalar(Math.max(.1,length*1.043));
  power=Math.max(0,power);
  spot.intensity=900*power;H.flare.material.opacity=Math.min(.98,.81*power);
  H.emitter.color.setScalar(.015+3.285*power);
  cone.material.uniforms.power.value=power;
  cone.material.uniforms.time.value=t;
  targetLocal.copy(target);g.worldToLocal(targetLocal);
  const look=clamp(Math.atan2(-targetLocal.x,Math.max(.74,-targetLocal.z)),-.72,.72);
  crewMotion(H,t,look,clamp(signal,0,1));
  // Gravity remains world vertical when the airframe banks. The load
  // swings through a slower arc as the winch pays out.
  const meters=.313+Math.max(0,drop),swing=.054*smooth(meters/1.27);
  g.getWorldQuaternion(q).invert();
  const phase=t/(1+.024*meters);
  wire.set(Math.cos(phase*1.61)*swing,-1,Math.sin(phase*1.232)*swing).normalize().applyQuaternion(q);
  H.rope.position.copy(H.winch.position);H.rope.scale.y=meters;
  H.rope.quaternion.setFromUnitVectors(up,wire);
  H.hook.position.copy(H.rope.position).addScaledVector(wire,meters);
  H.hook.quaternion.setFromUnitVectors(up,wire.negate());
  H.hook.rotateY(.38*Math.sin(t*1.57));
}
