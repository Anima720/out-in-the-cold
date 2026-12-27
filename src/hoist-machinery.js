// Main shaft winder. Only the spool and flanges rotate; brake shoes,
// pillow blocks and service access stay bolted to the plinth.
import { THREE as T } from './core.js';
import { Builder,canvasTex,mat4 } from './geom.js';
import { M } from './mats.js';
import { block,cable,beam } from './industry.js';
import { DRUM_RADIUS } from './hoist-hall.js';

const H=Math.PI*.5,TAU=Math.PI*2;
const silver=0x85827a, oxide=0x824a2c, soot=0x363735, black=0x202221, iron=0x575f61;
const plane=new T.PlaneGeometry(1,1);

// The exposed half of one continuous helix. Shared edges keep highlight
// motion smooth and tight scuffs run along the lay, not across the turns.
export function winding(turns=56,segments=56,steps=5){
  const rings=turns*segments, n=(rings+1)*(steps+1), pitch=3.528/turns;
  const p=new Float32Array(n*3), normal=new Float32Array(n*3), color=new Float32Array(n*3);
  const uv=new Float32Array(n*2), ix=new Uint16Array(rings*steps*6);
  const r=pitch*.5;
  for(let i=0,l=0;i<=rings;i++){
    const a=i*TAU/segments, x=Math.cos(a),y=Math.sin(a),z=i/rings*3.528-1.764;
    for(let j=0;j<=steps;j++){
      const v=i*(steps+1)+j,b=j*Math.PI/steps-H;
      const c=Math.cos(b),s=Math.sin(b),radius=DRUM_RADIUS-r*(1-c);
      p[3*v]=radius*x;p[3*v+1]=radius*y;p[3*v+2]=z+r*s;
      normal[3*v]=c*x;normal[3*v+1]=c*y;normal[3*v+2]=s;
      uv[2*v]=i*6/segments;uv[2*v+1]=.5*z+.034*j;
      const k=(.15+c*.62)*(.77+.16*Math.sin(z*13)+.091*Math.cos(z*2.4));
      color[v*3]=k*.85;color[v*3+1]=k*.875;color[v*3+2]=k;
      if(i===rings||j===steps)continue;
      const other=v+steps+1;
      ix[l++]=v;ix[l++]=other;ix[l++]=v+1;
      ix[l++]=v+1;ix[l++]=other;ix[l++]=other+1;
    }
  }
  const geo=new T.BufferGeometry();
  for(const [key,arr,size] of [['position',p,3],['normal',normal,3],['uv',uv,2],['color',color,3]])
    geo.setAttribute(key,new T.BufferAttribute(arr,size));
  geo.setIndex(new T.BufferAttribute(ix,1));
  geo.computeBoundingSphere();
  return geo;
}

function reel(g){
  const rot=new T.Group(),b=new Builder();
  rot.name='Winder • drum';rot.position.set(-5,3.6,5);g.add(rot);
  const hub=(z,r,d,c,k='steel',seg=48)=>b.cyl(0,0,z,r,r,d,k,c,H,0,0,seg);
  hub(0,1.405,3.58,black);
  for(const s of [-1,1]){
    hub(s*1.85,1.709,.115,0xffffff,'pRust');
    hub(s*1.918,1.515,.031,soot);
    hub(s*1.94,1.41,.022,0x6a4b36);
    const ring=(z,r,t,c)=>b.add(new T.TorusGeometry(r,t,6,56),'steel',c,mat4(0,0,z*s));
    ring(1.852,1.701,.058,silver);
    ring(1.932,1.553,.041,iron);
    ring(1.93,1.446,.038,0x70604a);
    ring(1.98,.566,.05,soot);
    hub(s*1.984,.542,.127,iron,'steel',24);
    hub(s*2.05,.369,.053,black,'steel',24);
    for(let j=0;j<12;j++){
      const angle=TAU*j/12,x=Math.cos(angle),y=Math.sin(angle);
      b.boxC(x*.969,y*.969,s*1.985,.937,.076,.115,'pRust',0xffffff,0,0,angle);
      b.cyl(x*.455,y*.455,s*2.058,.042,.042,.056,'steel',silver,H,0,0,6);
      for(let d=0;d<=1;d++){
        const t=angle+d*TAU/24;
        b.cyl(Math.cos(t)*1.622,Math.sin(t)*1.622,s*1.925,.032,.032,.047,'steel',0x696055,H,0,0,6);
      }
    }
    // Paired white witness marks show actual rotation from the cage.
    for(const t of [.41,.49,2.382]){
      b.boxC(Math.cos(t)*1.61,Math.sin(t)*1.61,s*1.923,.147,.056,.021,'pWhite',0xffffff,0,0,t);
    }
  }
  hub(0,.254,4.873,silver,'steel',24);
  b.build(M,rot);
  const rope=new T.Mesh(winding(),M.steel);rope.castShadow=rope.receiveShadow=true;rot.add(rope);
  return rot;
}

// One atlas: cabinet data, analogue manometers, warning enamel, switch labels.
function dials(){
  const map=canvasTex(1024,1024,(c,W,H,r)=>{
    for(let i=0;i<8;i++){
      c.save();
      c.translate(i%2*512,(i>>1)*256);
      const fill=['#d6b451','#172520','#d4ccab','#7e3327','#e6d6b1','#d8bb52','#303a36','#214e4e'][i];
      const ink=i===0||i===2||i===4||i===5?'#272926':'#ede0be';
      c.fillStyle=fill;c.fillRect(0,0,512,256);
      c.strokeStyle=ink;c.lineWidth=5;c.strokeRect(12,12,488,232);
      c.textAlign='center';c.textBaseline='middle';c.fillStyle=ink;
      if(i===0||i===5){
        c.translate(256,121);
        c.beginPath();c.moveTo(0,-98);c.lineTo(-176,93);c.lineTo(176,93);c.closePath();c.lineWidth=13;c.stroke();
        c.beginPath();c.moveTo(12,-56);c.lineTo(-38,12);c.lineTo(4,9);c.lineTo(-11,61);
        c.lineTo(42,-12);c.lineTo(-1,-7);c.closePath();c.fill();
      }else if(i===2||i===4){
        c.save();c.translate(256,118);c.scale(1.91,1);
        for(let n=0;n<=40;n++){
          const a=(n-20)*.116;c.save();c.rotate(a);
          c.fillStyle=n>33?'#a92e1d':ink;
          c.fillRect(-1.7,-87,3.4,n%5===0?16:7);
          if(n%10===0){
            c.font='bold 15px Arial';c.fillText(n/10,0,-58);
          }
          c.restore();
        }
        c.font='bold 18px Arial';c.fillText(i===2?'МПа':'кА',0,46);
        c.rotate(i===2?-.71:.54);c.fillStyle='#882e21';c.fillRect(-2,-78,4,88);
        c.fillStyle=ink;c.beginPath();c.arc(0,0,7,0,TAU);c.fill();c.restore();
      }else{
        const [txt,sub]=({1:['ПМ  2×4','ЗАВОД   1984'],3:['СТОЙ!','НАПРЯЖЕНИЕ'],6:['ЛЕБЁДКА','ТОРМОЗ   •   02'],7:['ВЫСОКОЕ','ДАВЛЕНИЕ']})[i];
        c.font='bold 106px Arial';c.fillText(txt,256,99,440);
        c.font='bold 44px monospace';c.fillText(sub,256,187,428);
      }
      c.restore();
    }
    for(let j=0;j<12200;j++){
      c.fillStyle=r()<.55?'rgba(57,49,39,.27)':'rgba(226,214,186,.25)';
      c.fillRect(r()*W,r()*H,r()*6,r()*4);
    }
  },{repeat:false,seed:413});
  return new T.MeshStandardMaterial({map,metalness:.25,roughness:.52});
}
function decal(b,id,x,y,z,w,h,ry=0){
  const geo=plane.clone(),uv=geo.attributes.uv;
  for(let i=0;i<uv.count;i++)
    uv.setXY(i,(id%2+.011+uv.getX(i)*.978)*.5,(3-(id>>1)+.025+uv.getY(i)*.95)*.25);
  b.add(geo,'dials',0xffffff,mat4(x,y,z,0,ry,0,w,h,1),0);
}

function bearings(b){
  for(const s of [-1,1]){
    const z=5+s*2.267;
    block(b,-5,1.872,z,2.68,.172,.418,'pGrey');
    block(b,-5,2.62,z,.428,1.593,.29,'steel',iron);
    for(const k of [-1,1]){
      beam(b,[-5+1.115*k,1.876,z],[-5+k*.177,3.628,z],.21,.29,'pRust',0xffffff);
      block(b,-5+k*1.115,1.954,z,.378,.13,.411,'steel',iron);
      for(const a of [-1,1])b.cyl(-5+k*1.115+.121*a,2.026,z,.049,.049,.107,'steel',silver,0,0,0,6);
    }
    b.cyl(-5,3.6,z,.482,.482,.324,'pGrey',0xffffff,H,0,0,24);
    block(b,-5,3.59,z,1.146,.104,.45,'steel',iron);
    for(const a of [-1,1])b.cyl(-5+a*.492,3.616,z,.054,.054,.195,'steel',silver,0,0,0,6);
    for(const [offset,r,c] of [[.187,.36,iron],[.235,.314,soot],[.266,.24,silver],[.318,.156,oxide]])
      b.cyl(-5,3.6,z+s*offset,r,r,.058,'steel',c,H,0,0,20);
    // Hydraulic caliper on the outer rim with captive hoses. The fanned
    // braces behind it are clear of the rotating flange.
    const x=-3.565;
    block(b,x,2.218,z,.171,.708,.249,'pGrey');
    block(b,x,2.598,z-s*.105,.25,.312,.541,'pRust');
    block(b,x,2.81,z-s*.116,.24,.16,.429,'steel',soot);
    block(b,x,2.644,z+s*.213,.326,.322,.232,'steel',iron);
    b.cyl(x,2.64,z+s*.357,.124,.124,.13,'pGrey',0xffffff,H);
    cable(b,[[x,2.666,z+s*.431],[x+.183,2.493,z+s*.44],[x+.222,1.942,z+s*.229],[x+.056,1.62,z+.093*s]],.03);
    for(const k of [0,1]){
      const tx=-5+s*(.08+.124*k);
      cable(b,[[tx,3.995,z],[tx+.113,4.128,z+.05*s],[-4.28,3.48,z+.154*s],[-4.18,2.443,z+.131*s],[-4.287+.085*k,1.751,z]],.018,'steel',k?oxide:soot);
    }
  }
}

function body(b){
  for(const y of [.185,1.708]) {
    block(b,-5,y,5,3.127,.148,5.109,'pGrey');
    block(b,-5,y+.077,5,3.148,.046,5.145,'steel',iron);
  }
  for(const s of [-1,1]){
    for(const z of [2.59,7.411,4.231,5.811]){
      block(b,-5+1.536*s,.972,z,.125,1.494,.127,'pGrey');
      for(const y of [.32,1.51])b.cyl(-5+1.612*s,y,z,.035,.035,.037,'steel',silver,0,0,H,6);
    }
    const x=-5+1.519*s;
    for(const z of [3.412,5.022,6.631]){
      b.boxC(x,.948,z,.06,1.294,1.377,'pBridge',0xffffff);
      block(b,x+s*.034,1.18,z,.026,.519,1.11,'steel',black);
      for(let i=0;i<7;i++)b.boxC(x+s*.064,1+i*.061,z,.079,.043,1.077,'steel',0x606960,0,0,.24*s);
      block(b,x+.057*s,.542,z-.464,.105,.079,.069,'steel',iron);
      block(b,x+.105*s,.618,z-.464,.039,.171,.047,'steel',silver);
      for(const y of [.404,.798])block(b,x+.068*s,y,z+.627,.042,.115,.067,'steel',iron);
    }
  }
  decal(b,5,-3.437,.616,3.51,.44,.405,H);
  decal(b,1,-3.437,.65,5.02,.59,.297,H);
  for(const x of [-6.294,-5.746,-4.726,-3.704]){
    block(b,x,.94,2.456,.108,1.404,.119,'steel',iron);
    for(const y of [.388,.931,1.486])b.cyl(x,y,2.387,.039,.039,.048,'steel',silver,H,0,0,6);
  }
  for(const [x,id] of [[-5.359,2],[-5.068,4]]){
    block(b,x,1.312,2.42,.293,.302,.142,'pGrey');
    decal(b,id,x,1.312,2.346,.244,.25,Math.PI);
    for(const k of [-1,1]){
      b.cyl(x+k*.065,1.033,2.414,.044,.044,.096,'steel',black,H);
      b.cyl(x+k*.065,1.033,2.362,.033,.033,.038,k>0?'pRed':'pGreen',0xffffff,H);
    }
  }
  for(const x of [-6.01,-4.2]){
    block(b,x,.849,2.451,.386,.934,.12,'pGrey');
    for(const y of [.47,.565,.66,1.024,1.119,1.214])
      b.boxC(x,y,2.374,.316,.055,.054,'steel',iron,.225,0,0);
  }
  decal(b,6,-5.22,.643,2.485,.774,.338,Math.PI);
  decal(b,0,-4.2,1.49,2.443,.238,.209,Math.PI);
}

// Retrofit the four old distribution cabinets. Labelled disconnects,
// ceramic isolators and slotted doors remain behind the collision plane.
function switchgear(b){
  for(let i=0;i<4;i++){
    const z=-5+i*.85;
    b.boxC(7.339,1.144,z,.066,1.889,.728,'pBridge',0xffffff);
    block(b,7.309,.326,z,.05,.238,.542,'steel',soot);
    for(let j=0;j<4;j++)block(b,7.275,.248+j*.051,z,.045,.034,.515,'steel',0x6b6c62);
    block(b,7.28,1.49,z,.064,.402,.41,'pGrey');
    decal(b,0,7.246,1.487,z,.282,.314,-H);
    block(b,7.275,.996,z-.221,.086,.345,.12,'steel',soot);
    block(b,7.222,1.024,z-.222,.103,.159,.097,'pRed');
    for(const a of [-1,1]){
      block(b,7.281,1.899,z+.158*a,.055,.083,.204,'pWhite');
      block(b,7.284,1.11+.669*a,z+.341,.064,.135,.05,'steel',iron);
      b.cyl(7.661,2.271,z+.17*a,.064,.064,.32,'steel',iron);
      for(let k=0;k<3;k++)b.cyl(7.661,2.173+.068*k,z+.17*a,.091,.093,.034,'pWhite',0xffffff);
      const h=2.74+i*.183;
      cable(b,[[7.661,2.39,z+.17*a],[7.559,h,z+.141*a],[7.725,3.424,-2.09+i*.093],[7.781,3.599,-1.9+i*.089]],.021);
    }
    block(b,7.661,.103,z,.656,.16,.822,'steel',0x434543);
  }
}

export function hoistEquipment(g){
  const b=new Builder();
  bearings(b);body(b);switchgear(b);
  b.build({...M,dials:dials()},g);
  return reel(g);
}
