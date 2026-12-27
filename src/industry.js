// Scenery shared by the mine and the radio room. All dimensions in metres.
// Only small trim goes in this batch; walls, large cover and their colliders stay with the levels.
import { THREE, mulberry32, G } from './core.js';
import { Builder, canvasTex, mat4 } from './geom.js';
import { M } from './mats.js';

const HALF = Math.PI / 2;
const UP = new THREE.Vector3(0, 1, 0);
const rod = new THREE.BoxGeometry(1,1,1);
const steel = 0x646565, black = 0x252526;
export function beam(b, a, c, width, thick, key='steel', tint=steel) {
  const p = new THREE.Vector3(...a), d = new THREE.Vector3(...c).sub(p);
  const mid = p.addScaledVector(d, .5), s = new THREE.Vector3(width,d.length(),thick);
  const q = new THREE.Quaternion().setFromUnitVectors(UP,d.normalize());
  b.add(rod,key,tint,new THREE.Matrix4().compose(mid,q,s));
}
export function cable(b,path,r=.019,key='dark',c=black) {
  const curve = new THREE.CatmullRomCurve3(path.map(v => new THREE.Vector3(...v)));
  b.add(new THREE.TubeGeometry(curve,path.length*5,r,5,false),key,c);
}
export function block(b, x,y,z,w,h,d,k='steel',c=steel,ry=0) {
  b.add(rod,k,c,mat4(x,y,z,0,ry,0,w,h,d));
}
function painted(hex, roughness=.66) {
  return new THREE.MeshStandardMaterial({ color:hex, roughness, metalness:.12 });
}
function lit(color, intensity=1.8) {
  return new THREE.MeshStandardMaterial({ color:0x141616, emissive:color, emissiveIntensity:intensity });
}
export function face(parent,xyz,w,h,map,ry=0,rx=0,emission=0) {
  const mat = new THREE.MeshStandardMaterial({map,roughness:.65,envMapIntensity:.32});
  if (emission) {
    mat.color.setHex(0x112026); mat.emissiveMap=map; mat.emissive.setHex(0xffffff); mat.emissiveIntensity=emission;
  }
  const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),mat);
  m.position.set(...xyz); m.rotation.set(rx,ry,0,'YXZ'); m.receiveShadow=!emission;
  parent.add(m); return m;
}

// Stencilled enamel plates. Use a local seed so cosmetic weathering never advances the encounter RNG.
export function sign(parent, pos, width, height, text, sub='', yRot=0, color='#21413e', ink='#f0dfa6') {
  const map=canvasTex(768, 224, (x,w,h,r)=>{
    x.fillStyle=color; x.fillRect(0,0,w,h); x.strokeStyle=ink; x.lineWidth=4;
    x.strokeRect(10,10,w-20,h-20); x.fillStyle=ink;
    x.textAlign='center'; x.textBaseline='middle'; x.font='bold 112px Arial,sans-serif';
    x.fillText(text,w*.5,sub?86:115,w-70);
    if (sub) { x.font='bold 41px monospace'; x.fillText(sub,w*.5,173,w-65); }
    for(let i=0;i<3300;i++){
      x.fillStyle=r()<.65?'rgba(14,10,8,.28)':'rgba(200,180,126,.34)';
      x.fillRect(r()*w,r()*h,r()*6,r()*3);
    }
    x.fillStyle='#282723';
    for(const X of [22,w-22]) for(const Y of [22,h-22]) {x.beginPath();x.arc(X,Y,5,0,Math.PI*2);x.fill();}
  }, {repeat:false});
  return face(parent,pos,width,height,map,yRot);
}

function plan() {
  return canvasTex(1024,640,(x,w,h,r)=>{
    x.fillStyle='#ccc0a0'; x.fillRect(0,0,w,h);
    x.strokeStyle='#374d5355'; x.lineWidth=1;
    for(let u=0;u<w;u+=32) {x.beginPath();x.moveTo(u,0);x.lineTo(u,h);x.stroke();}
    for(let u=0;u<h;u+=32) {x.beginPath();x.moveTo(0,u);x.lineTo(w,u);x.stroke();}
    x.fillStyle='#2b393c'; x.font='bold 37px monospace'; x.fillText('ШАХТА  07    /    ГОРИЗОНТ  −430',48,63);
    x.strokeStyle='#6b6c5a';x.lineWidth=2;x.strokeRect(22,22,w-44,h-44);
    for(let j=0;j<14;j++) {
      x.beginPath();
      for(let i=0;i<=110;i++) {
        const t=2*Math.PI*i/110, rad=125+j*27+20*Math.sin(t*5+.7)+29*Math.cos(t*3)+r()*5;
        x.lineTo(526+rad*Math.cos(t),337+rad*.52*Math.sin(t));
      } x.stroke();
    }
    x.strokeStyle='#213e48'; x.lineWidth=8;
    for(let i=0;i<6;i++){ x.beginPath();x.moveTo(112+i*141,320);x.lineTo(112+i*141,188+i%3*42); x.lineTo(150+i*141,155+i%3*42);x.stroke(); }
    x.strokeStyle='#9c2f19';x.beginPath();x.moveTo(65,460);x.lineTo(200,320);x.lineTo(840,320);x.lineTo(887,392);x.stroke();
    x.font='bold 29px monospace';x.fillStyle='#802513';x.fillText('СТВОЛ  2',790,433);x.fillText('ШТРЕК   14',90,509);
    for(let i=0;i<80;i++){x.fillStyle='#45230d0d';x.fillRect(r()*w,r()*h,r()*120,r()*21);}
  },{repeat:false});
}

export function laptop(lg) {
  const b=new Builder();
  // Hinge is the origin for both halves. Retrying the checkpoint or
  // releasing the interaction can unfold the same device without rebuilding.
  lg.position.set(8.3,.873,-62.754);
  const lid=new THREE.Group(),frame=new Builder();
  lid.position.y=.011;
  lg.add(lid);
  b.boxC(0,-.028,.154,.47,.035,.325,'dark',0x383a39,0,0,0,.008);
  b.boxC(0,-.008,.265,.11,.004,.066,'steel',0x636b6a,0,0,0,.002);
  for(const s of [-1,1]){
    b.cyl(s*.161,.001,.004,.018,.018,.109,'steel',steel,0,0,HALF,10);
    block(b,s*.209,-.009,.146,.012,.004,.151,'steel',steel);
    for(let i=0;i<5;i++)block(b,s*.192,-.004,.251+i*.009,.043,.004,.005,'steel',0x595b58);
    for(const dz of [.024,.285])b.cyl(s*.196,-.046,dz,.013,.013,.005,'dark',black,0,0,0,8);
  }
  for(let j=0;j<5;j++)for(let i=0;i<13;i++){
    if(j===4&&i>3&&i<9)continue;
    const x=-.18+i*.03,z=.054+j*.032;
    block(b,x,-.006,z,.027,.009,.026,'steel',j===0&&i===0?0x8d4331:0x555957);
    block(b,x-.005,-.001,z-.004,.009,.001,.003,'steel',0x918d79);
  }
  block(b,0,-.006,.182,.141,.009,.026,'steel',0x525552);
  block(b,.186,-.005,.213,.013,.005,.005,'status');
  b.build({...M,status:lit(0x36ebc7)},lg);
  frame.boxC(0,.149,0,.463,.303,.019,'dark',0x363737,0,0,0,.008);
  frame.boxC(0,.147,-.009,.433,.277,.006,'steel',0x45474a,0,0,0,.003);
  frame.cyl(0,.292,.011,.004,.004,.003,'steel',steel,HALF,0,0,10);
  for(const s of [-1,1]){
    for(let j=0;j<6;j++)block(frame,s*.1,.134+j*.011,-.014,.049,.002,.005,'dark',black);
    block(frame,s*.216,.146,-.011,.011,.264,.009,'dark',black);
  }
  frame.build(M,lid);
  const map=canvasTex(512,320,(x,w,h,r)=>{
    x.fillStyle='#0a1e2b';x.fillRect(0,0,w,h);x.fillStyle='#63cbdb';x.fillRect(0,0,w,30);
    x.fillStyle='#09212f';x.font='bold 18px monospace';x.fillText('07:  FREIGHT   //   MANIFEST',12,21);
    x.fillStyle='#ffba51';x.font='bold 58px monospace';x.fillText('ОАЗИС',25,107);x.fillRect(24,125,465,4);
    for(let i=0;i<8;i++)for(let j=0;j<4;j++) {x.fillStyle=i===4?'#ffd876':'#90d0da';x.fillRect(24+120*j,150+20*i,34+r()*60,5);}
    x.strokeStyle='#8de8ef';x.lineWidth=3;x.beginPath();x.moveTo(322,55);x.lineTo(367,86);x.lineTo(453,62);x.stroke();
    for(const [a,b] of [[322,55],[367,86],[453,62]]){x.fillStyle='#ffbe4d';x.fillRect(a-5,b-5,10,10);}
  },{repeat:false});
  const screen=face(lid,[0,.148,.0106],.422,.263,map,0,0,1.9);
  lg.name='Mine manifest';
  return k=>{
    const t=Math.max(0,Math.min(1,(k-.045)*1.41));
    const eased=t*t*(3-2*t);
    lid.rotation.x=-.145+eased*(HALF+.132);
    screen.material.emissiveIntensity=1.78*(1-eased*eased);
    const lift=Math.max(0,Math.min(1,(k-.786)/.214));
    lg.position.set(8.3,.873+lift*lift*.107,-62.754+lift*.132);
    lg.rotation.z=-lift*lift*.1;
  };
}

function dressOffice(b,g) {
  // Shift superintendent's desk: files, a battered mug, power strip, binders, a pinned mine survey.
  const r=mulberry32(117);
  block(b,8.3,.761,-62.6,2.67,.078,1.67,'steel',0x555050);
  for(const x of [7.09,9.51]) block(b,x,.42,-61.78,.07,.78,.05,'dark',black);
  for(let i=0;i<11;i++) {
    const x=i<7?7.48:9.16,z=i<7?-62.53:-62.24;
    block(b,x+r()*.12,.827+(i<7?i:i-7)*.004,z+r()*.1,.31,.005,.38,i%4?'paper':'file',0,r()*.8-.4);
  }
  for(let i=0;i<5;i++) {
    block(b,8.75+i*.116,1.04,-63.13,.11,.43,.27,i===1?'file':'pGreen',0xffffff);
    block(b,8.75+i*.116,1.07,-62.99,.072,.16,.01,'paper');
  }
  b.cyl(7.38,.913,-62.06,.072,.064,.177,'paper',0,0,0,0,16);
  b.cyl(7.38,1.004,-62.06,.065,.065,.005,'dark',black);
  b.add(new THREE.TorusGeometry(.043,.009,6,12),'paper',0,mat4(7.462,.931,-62.06));
  block(b,8.034,.837,-62.704,.062,.019,.023,'dark',black);
  b.cyl(8.05,.837,-62.704,.006,.006,.073,'steel',0xb9ae8e,0,0,HALF,7);
  cable(b,[[8.029,.837,-62.704],[7.909,.838,-62.813],[7.83,.838,-63.24],[7.774,.832,-63.405],[7.79,.75,-63.48],[7.58,.1,-63.63],[9,.07,-64.1],[10.95,.51,-63.5]],.009);
  for (const z of [-67.1,-66.2,-65.3]) {
    for(let j=0;j<5;j++) block(b,10.38,1.36-j*.046,z,.05,.02,.54,'dark',black);
    block(b,10.345,.85,z+.27,.09,.23,.035,'steel',steel);
    block(b,10.39,1.05,z,.04,.07,.21,'paper');
  }
  for(const z of [-67.8,-56.2]) block(b,7.3,.19,z,7.3,.22,.09,'pGreen',0xffffff);
  block(b,10.91,.19,-62,.14,.22,11.8,'pGreen',0xffffff);
  block(b,10.92,1.81,-61.9,.09,1.65,2.55,'pGreen',0xffffff);
  face(g,[10.866,1.81,-61.9],2.45,1.54,plan(),-HALF);
  for(let i=0;i<7;i++) {
    block(b,6.42+i*.29,1.89+.2*(r()-.5),-67.91,.24,.39,.008,'paper');
    block(b,6.42+i*.29,2.05,-67.898,.023,.024,.012,'file');
  }
  block(b,7.5,3.08,-62,1.58,.065,.32,'steel',0xb4baba);
  for(const z of [-62.08,-61.92]) b.cyl(7.5,3.026,z,.036,.036,1.52,'strip',0,0,0,HALF,8);
  sign(g,[3.456,2.82,-61.45],2.4,.56,'ДИСПЕТЧЕР','07   /   СМЕНА  3',-HALF,'#823421');
  block(b,3.48,2.82,-61.45,.04,.58,2.42,'dark',steel);
  for(const z of [-59.42,-63.58]) block(b,3.45,1.5,z,.14,3,.19,'pRust',0xffffff);
}

export function dressMine(b,g) {
  const r=mulberry32(8818);
  const fault=lit(0xffb465,5);
  // Trussed timber portals, ventilation trunk, cable runs and rail fastenings.
  for(let i=0;i<20;i++) {
    const z=-2-5*i;
    for(const s of [-1,1]) {
      if(s===1 && z < -55 && z > -69) continue;
      beam(b,[s*3.24,3.19,z],[s*2.14,4.35,z],.18,.21,'wood',0x796650);
      block(b,s*3.25,.24,z,.31,.42,.31,'pRust',0xffffff);
      block(b,s*3.25,3.34,z,.3,.35,.3,'steel',steel);
      block(b,s*3.23,1.28,z,.29,.18,.29,'file');
      for(const y of [3.25,3.4]) b.cyl(s*3.25,y,z+.16,.04,.04,.03,'dark',black,HALF,0,0,6);
    }
    b.cyl(-2.13,3.57,z-.54,.338,.338,5.04,'pBridge',0xffffff,HALF,0,0,14);
    for (const dz of [-2.47,-.4,1.66]) b.cyl(-2.13,3.57,z+dz,.365,.365,.056,'steel',0x959895,HALF,0,0,16);
    for(const x of [-2.51,-1.74]) block(b,x,3.82,z,.028,1.27,.045,'dark',steel);
    block(b,-2.13,3.18,z,.89,.045,.05,'dark',steel);
    for (const k of [0,1]) {
      const y=3.1+k*.12,x=2.9-k*.09;
      cable(b,[[x,y,z],[x-.15,y-.21-r()*.51,z-2.6],[x,y,z-5]],k?.013:.036,k?'file':'dark',black);
    }
  }
  for(const z of [-24,-74]) {
    b.cyl(-3.03,1.04,z,.069,.069,49.9,'pRust',0xffffff,HALF);
    b.cyl(-3.04,1.29,z,.043,.043,49.9,'steel',steel,HALF);
  }
  for(let z=0;z>-119;z-=1.8) for(const x of [-.62,.62]) {
    block(b,x,.087,z,.27,.03,.155,'pRust',0xffffff);
    block(b,x,.135,z,.108,.029,.74,'steel',0xa8abb0);
  }
  // Dust-covered work lights. Geometry and the resolve shader use the same 10 m rhythm.
  for(let z=-6;z>-124;z-=10) {
    const top=z<-100?7:4.48;
    b.cyl(1.5,(top+4.12)/2,z,.019,.019,top-4.12,'dark',black);
    b.cyl(1.5,4.09,z,.09,.245,.141,'pRust',0xffffff,0,0,0,14);
    b.cyl(1.5,4.012,z,.235,.2,.015,'paper',0);
    b.cyl(1.5,3.942,z,.097,.087,.131,z===-26?'fault':'lamp',0,0,0,0,12);
    b.cyl(1.5,3.868,z,.098,.085,.024,'steel',steel);
    for(let i=0;i<5;i++) {
      const a=i*Math.PI*2/5;
      block(b,1.5+.097*Math.sin(a),3.94,z+.097*Math.cos(a),.009,.137,.009,'dark',black);
    }
  }
  for(let z=-11;z>-107;z-=20) {
    block(b,-3.42,2.38,z,.19,.78,.43,'pGreen',0xffffff);
    block(b,-3.308,2.42,z,.05,.51,.155,'strip');
    for(const dy of [-.26,0,.26]) block(b,-3.255,2.42+dy,z,.04,.023,.27,'dark',black);
    cable(b,[[-3.35,2.02,z],[-3.23,1.59,z-.4],[-3.14,1.35,z-1.3]]);
    block(b,-2.98,2.32,z+.31,.78,.33,.034,'steel',black);
    sign(g,[-2.98,2.32,z+.331],.756,.31,'↑   '+(14+Math.floor((-z-11)/20)),'−430 М');
  }
  // A fractured surface that follows the collision envelope instead of a row of spheres.
  for(let i=0;i<280;i++) {
    const z=-r()*99, s=r()>.5?1:-1, h=r()*4.25;
    if(s>0 && z<-55 && z>-69) continue;
    const size=.14+r()*.58, depth=h>3.5?.65:.24;
    b.add(new THREE.DodecahedronGeometry(1,0),'rock',0x8f877e,
      mat4(s*3.55,h,z,r(),r()*.22,0,depth*r()+.04,size,1.3*size));
  }
  for(let i=0;i<350;i++) {
    const z=-r()*99,x=(.95+r()*2.3)*(r()>.5?1:-1), a=.021+r()*.084;
    b.add(new THREE.IcosahedronGeometry(1,0),'rock',0x8f877e,mat4(x,.06,z,r(),r(),r(),a,.6*a,1.4*a));
  }
  for(const [x,z] of [[-1,-38],[1,-47],[-.6,-84],[.8,-92]]) {
    for (const s of [-1,1]) {
      block(b,x+s*.649,1.29,z,.075,.1,2.3,'steel',steel);
      block(b,x,1.29,z+s*1.1,1.39,.1,.07,'steel',steel);
      for(const dz of [-1,0,1]) block(b,x+s*.65,.8,z+dz,.065,1,.065,'steel',steel);
      for(const dx of [-.4,.4]) block(b,x+dx,.83,z+s*1.125,.055,.99,.055,'steel',steel);
      block(b,x,.54,z+s*1.12,1.3,.12,.05,'file');
    }
    for(let i=0;i<24;i++) b.add(new THREE.DodecahedronGeometry(1,0),'ore',0xffffff,mat4(x+(r()-.5),1.3+r()*.1,z+(r()-.5)*1.79,r(),r(),r(),.17,.13,.18));
  }
  for(const s of [-1,1]) {
    block(b,s*2.33,2.56,-121.5,.29,5.12,.31,'pRust',0xffffff);
    block(b,s*1.99,3.31,-119.77,.28,.27,.22,'strip');
    for(let j=0;j<7;j++) block(b,s*2.33,.64+j*.57,-121.32,.3,.22,.048,'file');
  }
  block(b,0,3.69,-119.86,5.3,.5,.22,'pRust',0xffffff);
  sign(g,[0,3.69,-119.735],2.56,.46,'СТВОЛ   2    ↑','',0,'#352522');
  dressOffice(b,g);
  dust(g);
  return {fault,lamp:lit(0xffb561,5),strip:lit(0x99efff,2.35),paper:painted(0xc2bc9e),file:painted(0xe19c35)};
}

function dust(g) {
  const r=mulberry32(196), pos=[];
  for(let i=0;i<2350;i++) pos.push((r()-.5)*6.7, r()*4.25, -r()*122);
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  const m=new THREE.ShaderMaterial({
    transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
    uniforms:{ t:{value:0}, px:{value:720} },
    vertexShader:`uniform float t,px; varying float fade;
      void main(){
        vec3 p=position;
        p.x+=.22*sin(t*.91+p.z*3.); p.y=mod(p.y-t*.047+.07*sin(t+p.x),4.25);
        p.z+=.29*cos(.54*t+p.y*3.);
        vec4 v=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*v;
        gl_PointSize=clamp(px*.01/max(.05,-v.z),1.,4.);
        float glow=1.-smoothstep(.25,2.,length(vec2(p.x-1.5,mod(p.z+11.,10.)-5.)));
        fade=smoothstep(.25,1.,-v.z)*(1.-smoothstep(6.,14.,-v.z))*(.13+.4*glow);
      }`,
    fragmentShader:`varying float fade;
      void main(){ gl_FragColor=vec4(1.,.81,.52,fade*(1.-smoothstep(.05,.5,length(gl_PointCoord-.5)))); }`,
  });
  const p=new THREE.Points(geo,m);
  p.onBeforeRender=()=>{m.uniforms.t.value=G.t; m.uniforms.px.value=G.sceneTarget?.height ?? G.renderer.domElement.height;};
  g.add(p);
}

// Work light and a visibly latched supply case just inside the hoist-house doors.
export function dressHoist(b,g) {
  block(b,5.3,.65,-4.385,1.76,.045,.05,'steel',0x848773);
  block(b,5.3,.114,-4.385,1.76,.049,.052,'steel',0x646653);
  for(const x of [4.522,6.075]){
    block(b,x,.37,-4.372,.102,.63,.07,'pGrey');
    block(b,x,.559,-4.312,.118,.161,.061,'steel',0xa29574);
    block(b,x,.559,-4.271,.062,.103,.026,'dark');
  }
  sign(g,[5.3,.389,-4.347],.79,.23,'РПГ – 7','',0,'#343c2f');
  sign(g,[5.25,1.673,-5.66],1.59,.484,'СКЛАД     02','БОЕПРИПАСЫ',0,'#662f21');
  for(let j=0;j<2;j++) b.cyl(4.03+j*.098,2.11,-5.624,.032,.032,4.12,'steel',0x674739);
  cable(b,[[4.03,3.54,-5.56],[4.4,3.21,-5.55],[4.93,3.23,-5.57],[5.27,3.03,-5.33]],.025);
  block(b,5.3,3.016,-5.315,1.29,.095,.255,'pGrey');
  for(const x of [4.901,5.7])block(b,x,3.06,-5.51,.043,.087,.52,'pGrey');
  const bulb=new THREE.Mesh(new THREE.BoxGeometry(1.193,.055,.169),lit(0xffcd83,3.6));
  bulb.position.set(5.3,2.951,-5.29);g.add(bulb);
  const lamp=new THREE.PointLight(0xffd490,15.3,6.6,1.71);
  lamp.position.set(5.32,2.67,-4.925);g.add(lamp);
}
