// Road-going command wagon. Wheel centres, door frames, gauges and sidewalls
// are in cabin space. No part of the body is rebuilt during a tracking shot.
import { THREE as T } from './core.js';
import { Panels, sides, H, fitWheels, runWheels, contact } from './motor-kit.js';
import { canvasTex } from './geom.js';

const silver=0xc0b3a5,iron=0x434345,edge=0x181a1e,red=0x8f2618,paint=0x343840;
function display(g,x,y,z,w,h,tex,angle=-.19){
  const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex,transparent:true,alphaTest:.05}));
  m.position.set(x,y,z);m.rotation.x=angle;g.add(m);
}
function instruments(g,b){
  const nav=canvasTex(512,288,(c,w,h,r)=>{
    c.fillStyle='#182530';c.fillRect(0,0,w,h);
    c.save();c.translate(256,128);c.rotate(-.41);
    for(let i=-5;i<=8;i++){
      for(let j=-4;j<=5;j++){
        c.fillStyle=['#283946','#413d38','#273d45'][Math.floor(r()*3)];
        c.fillRect(i*42,j*47,38,42);
      }
    }
    c.fillStyle='#144462';c.fillRect(-235,-300,123,650);
    c.strokeStyle='#81b5be';c.lineWidth=5;
    c.beginPath();c.moveTo(-102,390);c.lineTo(-102,-11);c.lineTo(302,-11);c.stroke();
    c.strokeStyle='#ffb049';c.lineWidth=9;
    c.beginPath();c.moveTo(-61,225);c.lineTo(-61,-11);c.lineTo(113,-11);c.stroke();c.restore();
    c.fillStyle='#fafff6';c.beginPath();c.moveTo(239,157);c.lineTo(260,130);c.lineTo(271,164);c.lineTo(256,157);c.fill();
    c.fillStyle='#fa6034';c.beginPath();c.arc(354,74,14,0,2*Math.PI);c.fill();
    c.fillStyle='#101b20';c.fillRect(0,232,512,56);c.fillRect(0,0,512,46);
    c.font='bold 32px Arial';c.fillStyle='#ffeeb1';c.fillText('14     OASIS HOTEL',18,35);
    c.font='26px monospace';c.fillStyle='#e9faf5';c.fillText('NE      54 km/h         17:42',18,271);
  },{repeat:false});
  b.block(.06,.951,-.708,.327,.201,.029,edge,-.19,0,0,.008);
  display(g,.06,.952,-.686,.3,.17,nav);
  for(const s of sides){
    const dial=canvasTex(256,256,c=>{
      c.fillStyle='#090c11';c.beginPath();c.arc(128,128,128,0,Math.PI*2);c.fill();
      c.font='bold 21px Arial';c.textAlign='center';
      for(let i=0;i<=40;i++){
        const a=2.38+4.66*(i/40),x=Math.cos(a),y=Math.sin(a);
        c.lineWidth=i%4?2:4;c.strokeStyle=c.fillStyle=i>34?'#eb491d':'#fff7df';
        c.beginPath();c.moveTo(128+115*x,128+115*y);c.lineTo(128+(i%4?110:99)*x,128+(i%4?110:99)*y);c.stroke();
        if(i%4===0)c.fillText(s===1?i*5:i/4,128+81*x,135+81*y);
      }
      c.fillStyle='#ffab34';c.fillText(s===1?'km/h':'x1000',128,192);
      const a=s===1?3.64:3.34;
      c.strokeStyle='#ff542c';c.lineWidth=7;c.beginPath();c.moveTo(128,128);c.lineTo(128+98*Math.cos(a),128+98*Math.sin(a));c.stroke();
    },{repeat:false});
    const dx=-.45+s*.094;
    b.rod(dx,1.089,-.682,.085,.072,edge,H-.22,0,28);
    b.hoop(dx,1.089,-.644,.079,.004,silver,-.22,0,32);
    display(g,dx,1.09,-.637,.146,.146,dial,-.22);
    b.rod(.06+s*.12,.81,-.674,.025,.035,iron,H);
    b.hoop(.06+s*.12,.81,-.655,.023,.003,silver,0,0,14);
  }
  for(let k=-2;k<=2;k++)b.block(.06+.035*k,.812,-.667,.026,.022,.025,k?0x676767:red);
}
function fittings(b){
  // Outboard wheel arch lips hide the joins between the stamped sections.
  for(const s of sides){
    const x=s*1.005;
    const panel=(a,c,y,h)=>b.block(s*.983,y,(a+c)/2,.039,h,c-a,paint,0,0,0,.008);
    panel(-2.314,-2.018,.605,.588);panel(-1.073,1.073,.605,.588);panel(2.017,2.31,.605,.588);
    for(const z of [-1.549,1.546]){
      b.rod(s*.741,.417,z,.451,.029,edge,0,H,32);
      for(let j=0;j<24;j++){
        const a=j*Math.PI/24,f=(j+1)*Math.PI/24;
        const skin=t=>[s*1.003,.422+.471*Math.sin(t),z+.471*Math.cos(t)];
        const u=skin(a),v=skin(f);
        b.quad(u,v,[v[0],.909,v[2]],[u[0],.909,u[2]],paint,'plate');
        const o=p=>[p[0]+s*.027,p[1],p[2]];
        const outer=t=>[s*1.03,.422+.506*Math.sin(t),z+.506*Math.cos(t)];
        const inner=p=>[p[0]-.27*s,p[1],p[2]];
        b.quad(o(u),o(v),outer(f),outer(a),iron,'plate');
        b.quad(o(v),o(u),inner(u),inner(v),edge,'plate');
      }
    }
    for(const z of [-1.031,.382,1.075]){
      b.block(x,.701,z,.008,.718,.014,edge);
      b.block(.965*s,1.399,z,.082,.678,.048,edge,z<0?.4:0);
    }
    b.block(x,.363,0,.103,.11,2.12,edge,0,0,0,.015);
    b.block(x,.431,0,.094,.03,2.09,silver);
    b.block(x,.996,.055,.027,.037,4.38,iron);
    b.block(x,1.047,.372,.024,.017,2.94,silver);
    b.block(x,.58,.021,.023,.053,2.13,iron);
    for(const z of [.084,.858]){
      b.block(x,.924,z,.039,.072,.217,edge,0,0,0,.012);
      b.block(x+s*.022,.928,z-.007,.054,.036,.191,silver,0,0,0,.013);
    }
    b.block(s*.763,1.912,.333,.046,.035,2.527,iron,0,0,0,.012);
    for(const z of [-.765,1.457])b.block(s*.763,1.863,z,.079,.106,.219,edge);
    b.link([.955*s,1.083,-.89],[1.169*s,1.212,-.836],.045,edge);
    b.block(1.156*s,1.219,-.816,.272,.151,.166,iron,0,-s*.22,0,.048);
    b.block(1.156*s,1.219,-.73,.224,.122,.018,silver,0,-s*.22,0,.008);
    b.block(1.161*s,1.23,-.902,.224,.016,.016,silver,0,-s*.22);
    b.block(.684*s,1.065,-1.782,.04,.023,1.016,iron,-.046);
    // Profiles continue over the cargo area to the raked rear screen.
    b.block(.94*s,1.387,1.934,.125,.727,.397,paint,-.34,0,0,.022);
    b.block(.931*s,1.366,2.114,.098,.681,.136,edge,-.325);
    for(const [z,sg] of [[-2.396,-1],[2.395,1]]){
      b.block(.678*s,.868,z,.541,.236,.087,edge,0,0,0,.026);
      b.block(.66*s,.973,z+sg*.049,.47,.029,.024,sg>0?red:silver);
      b.block(.655*s,.452,z,.528,.112,.073,edge,0,0,0,.012);
      b.block(.631*s,.454,z+sg*.043,.143,.059,.022,sg===1?red:silver);
    }
    for(const q of [-1,1]){
      b.rod(.674*s+.096*q,.862,-2.446,.068,.053,0x979b9b,H,0,20);
      b.rod(.674*s+.096*q,.862,-2.481,.046,.028,0xffedc6,H,0,16,1,'light');
    }
    for(const y of [.811,.866,.924])b.block(.672*s,y,2.457,.406,.028,.042,0xfc2f12,0,0,0,0,'light');
    b.rod(s*.657,.272,2.335,.059,.32,iron,H,0,16);
    b.rod(s*.657,.272,2.502,.048,.016,edge,H,0,16);
    b.block(s*.494,.89,2.39,.105,.145,.039,red);
  }
  b.block(0,1.755,1.94,1.94,.086,.487,paint,.019,0,0,.024);
  b.block(0,1.698,2.163,.627,.034,.046,red);
  b.block(0,1.373,2.091,1.827,.709,.051,0x242d35,-.331);
  b.block(0,1.097,2.241,1.938,.071,.113,iron,-.331);
  for(const sign of sides){
    b.block(0,.332,sign*2.322,1.976,.142,.196,edge,0,0,0,.04);
    b.block(0,.612,sign*2.413,.492,.132,.048,0xe1dbbf);
    b.block(0,.525,sign*2.45,1.121,.031,.034,iron);
  }
  b.block(0,.867,-2.421,.831,.288,.059,edge);
  for(let j=-8;j<=8;j++)b.block(j*.045,.864,-2.457,.016,.227,.013,silver);
  b.block(0,.914,2.426,.798,.039,.041,silver);
  b.block(0,.879,2.423,.2,.051,.027,edge);
  const license=canvasTex(384,96,c=>{
    c.fillStyle='#e6dfcc';c.fillRect(0,0,384,96);c.fillStyle='#272c37';c.font='bold 28px Arial';c.fillText('DUBAI',9,46);c.fillText(' دبي',19,77);
    c.font='bold 71px Consolas,monospace';c.fillText('K 0714',112,73);
  },{repeat:false});
  return license;
}

// Curved painted panels pick up the warm horizon and long vertical strips
// of window light as the car passes the waterfront.
export function paintwork(){
  const mat=new T.MeshStandardMaterial({color:0x333740,roughness:.33,metalness:.52,envMapIntensity:.59});
  mat.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 R=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
      float edge=pow(1.-abs(dot(normalize(vViewPosition),normal)),3.);
      float stripe=smoothstep(.25,.92,sin(15.*R.x+R.z*4.)+.22*sin(28.*R.z));
      float sky=smoothstep(-.11,.13,R.y);
      vec3 shimmer=mix(vec3(.031,.027,.024),vec3(.317,.135,.052),sky);
      shimmer=mix(shimmer,vec3(.15,.172,.259),smoothstep(.18,.83,R.y));
      outgoingLight+=shimmer*(.24+.59*edge)*(.46+.54*stripe);
      #include <opaque_fragment>`);
  };
  return mat;
}
export function trimWagon(g){
  const b=new Panels(),plate=fittings(b);
  display(g,0,.612,2.439,.465,.117,plate,0);
  const front=new T.Mesh(new T.PlaneGeometry(.465,.117),new T.MeshBasicMaterial({map:plate}));
  front.position.set(0,.612,-2.439);front.rotation.y=Math.PI;g.add(front);
  // Polished inserts catch the warm skyline but never create a second sun.
  const horizon=canvasTex(512,128,(c,w,h,r)=>{
    const sky=c.createLinearGradient(0,0,0,h);
    sky.addColorStop(0,'#584441');sky.addColorStop(.51,'#daa477');sky.addColorStop(.52,'#4c4141');
    sky.addColorStop(1,'#23262a');c.fillStyle=sky;c.fillRect(0,0,w,h);
    for(let j=0;j<43;j++){
      const height=r()*38;
      c.fillStyle=r()<.56?'#725348':'#926f53';c.fillRect(r()*512,66-height,12,height);
    }
    for(const s of sides){
      c.beginPath();c.moveTo(256+s*65,66);c.lineTo(256+s*173,128);c.strokeStyle='#c79b6e';c.lineWidth=4;c.stroke();
    }
  },{repeat:false});
  display(g,0,1.61,-.78,.243,.056,horizon,.1);
  for(const s of sides){
    const mirror=new T.Mesh(new T.PlaneGeometry(.205,.105),new T.MeshBasicMaterial({map:horizon}));
    mirror.position.set(s*1.156,1.219,-.719);mirror.rotation.y=-s*.22;g.add(mirror);
  }
  instruments(g,b);b.build(g,'wagon trim');
  const layout={radius:.422,width:.279,tread:.912,axles:[-1.549,1.546],color:0x8d9293};
  const rig={layout,wheels:fitWheels(g,layout)};
  contact(g,2.18,5.32,0,layout);
  const courtesy=new T.PointLight(0xff9654,.85,2.24,1.77);
  courtesy.position.set(-.046,1.617,-.282);g.add(courtesy);
  const light=new T.PointLight(0xffaa60,11,8.7,1.67);
  light.position.set(-2.03,2.49,-1.52);g.add(light);
  return (t,z)=>{
    runWheels(rig,240-z,.005*Math.sin(t*2));
    light.intensity=9.3+1.6*Math.sin(z*.198);
    courtesy.intensity=.53+.13*Math.sin(t*.77);
  };
}
