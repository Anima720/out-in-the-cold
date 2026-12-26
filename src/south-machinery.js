// South gate winding room, in metres. All parts below shoulder height stay
// inside the two machinery footprints used by the south-bank collision map.
import { THREE as T, clamp, mulberry32, smooth } from './core.js';
import { Panels, pivot, H, TAU, sides } from './motor-kit.js';

const iron=0x444e4f, black=0x1b252a, charcoal=0x293537, tin=0x899591;
const brass=0xbc8b4b, steel=0x657476, nickel=0xc0c8bd, red=0xb73c21;
const green=0x416562, paint=0x547975, amber=0xe2a632, cream=0xffdda1;
const cabinetX=7.64, drumX=11.1, drumY=1.23, drumZ=-11.667, radius=.56;
const pitch=.059, turns=25, steps=30, radial=6;
const first=-.762, atRest=20, wheel=.224, topY=3.367;
const v=(x,y,z)=>new T.Vector3(x,y,z);
const limit=x=>clamp(x,0,1);

function bolt(b,x,y,z,r=.019){
  b.rod(x,y,z,r,.013,black,H,0,8);
  b.rod(x,y,z+.009,r*.75,.012,tin,H,0,6);
}
function cable(b,points,r,col=black,n=7){
  for(let j=1;j<points.length;j++)b.link(points[j-1],points[j],r,col,n);
}
function surface(w,h){
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  return canvas.getContext('2d');
}
function texture(c,own){
  const map=own(new T.CanvasTexture(c.canvas));
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return map;
}
function text(c,msg,x,y,size,color,w){
  c.font='bold '+size+'px Arial, sans-serif';
  c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';
  c.fillText(msg,x,y,w);
}
function line(c,col,width,x,y,X,Y){
  c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);
  c.strokeStyle=col;c.lineWidth=width;c.stroke();
}

function flooring(room,b,own,rnd){
  // The top skin is 16 mm above the gameplay datum. A shallow threshold
  // covers the snow boundary at each opening without a collision step.
  const c=surface(512,512);
  c.fillStyle='#737c79';c.fillRect(0,0,512,512);
  for(let i=0;i<220;i++){
    c.fillStyle=i%3?'#2c373417':'#90745618';
    c.beginPath();c.arc(rnd()*512,rnd()*512,3+rnd()*33,0,TAU);c.fill();
  }
  for(let i=0;i<2;i++)for(let j=0;j<2;j++){
    c.save();c.translate(256*i,256*j);
    c.lineWidth=4;c.strokeStyle='#242f30';c.strokeRect(0,0,256,256);
    c.lineWidth=1.3;c.strokeStyle='#9b9f8b';c.strokeRect(3,3,250,250);
    for(const x of [12,244])for(const y of [12,244]){
      c.fillStyle='#2b3332';c.beginPath();c.arc(x,y,4,0,TAU);c.fill();
      line(c,'#a5a48f',1.5,x-2,y-2,x+2,y+2);
    }
    for(let a=0;a<12;a++)for(let d=0;d<12;d++){
      const x=18+a*20,y=18+d*20,k=(a+d)%2?1:-1;
      if((!a||a===11)&&(!d||d===11))continue;
      line(c,'#3e494b',4.6,x-4,y-k*5+1,x+4,y+k*5+1);
      line(c,rnd()<.13?'#958772':'#aab0a1',2.6,x-4,y-k*5-.5,x+4,y+k*5-.5);
    }
    c.restore();
  }
  for(let j=0;j<1750;j++){
    const x=512*rnd(),y=512*rnd(),l=rnd()**4*42;
    line(c,j%4?'#2229293d':'#ede7cd47',.35+rnd(),x,y,x+l,y+(rnd()-.5)*l);
  }
  const map=texture(c,own);map.wrapS=map.wrapT=T.RepeatWrapping;
  map.repeat.set(4,4);
  const material=own(new T.MeshStandardMaterial({
    map,bumpMap:map,bumpScale:.009,metalness:.23,roughness:.76,vertexColors:true
  }));
  const geo=own(new T.PlaneGeometry(8.6,9.052,50,52));
  geo.rotateX(-H);geo.translate(9.5,.016,-9.51);
  const pos=geo.attributes.position,colors=[];
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i);
    const dist=Math.min(x-5.23,13.75-x,z+13.97,-4.99-z,
      Math.max(Math.abs(x-7.64)-1.02,Math.abs(z+10.42)-.39),
      Math.max(Math.abs(x-11.56)-1.62,Math.abs(z+11.79)-1.26));
    const oil=Math.exp(-1.65*((x-11.22)**2+(z+10.59)**2));
    const value=(.31+.66*limit(dist*1.51))*(1-.54*oil)*(.91+.116*rnd());
    colors.push(value,value*.978,value*.96);
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const deck=new T.Mesh(geo,material);deck.name='chequered shop floor';deck.receiveShadow=true;room.add(deck);
  b.block(9.5,-.021,-9.51,8.59,.055,9.035,iron);
  b.block(8.37,.011,-5.014,3.24,.032,.141,tin);
  b.block(5.219,.011,-7.37,.141,.032,3.13,tin);
  for(const x of [6.36,8.98])b.block(x,.02,-7.64,.054,.005,4.43,0xb58743);
  b.block(7.67,.02,-8.93,2.62,.005,.07,0xb58743);
  for(let i=0;i<16;i++){
    const x=9.916+i*.22;
    b.block(x,.023,-10.322,.129,.009,.288,0xd5a23a,0,.497);
  }
  for(let i=0;i<5;i++){
    const x=7.62+i*.39;
    b.block(x,.024,-5.353,.27,.009,.061,tin);
  }
  // Slotted drain at the back wall, with an uninterrupted maintenance aisle.
  b.block(9.49,.023,-13.619,8.36,.016,.242,charcoal);
  for(let i=0;i<93;i++)b.block(5.376+i*.0895,.034,-13.62,.039,.014,.24,steel);
}

// Dials, stamped instructions and the cabinet marks share one small atlas.
// Only the three actual needles move. No canvas is repainted at runtime.
function silkScreen(room,own,rnd){
  const c=surface(1024,1024),verts=[],uv=[],indices=[];
  function card(x,y,z,w,h,s,t,width,height){
    const i=verts.length/3,U=(s+1)/1024,V=1-(t+1)/1024;
    const S=(s+width-1)/1024,Q=1-(t+height-1)/1024;
    verts.push(x-w/2,y-h/2,z,x+w/2,y-h/2,z,x+w/2,y+h/2,z,x-w/2,y+h/2,z);
    uv.push(U,Q,S,Q,S,V,U,V);indices.push(i,i+1,i+2,i,i+2,i+3);
  }
  const ink='#283337',fade='#736348',white='#eadfbd';
  for(let j=0;j<3;j++){
    const max=[500,6,120][j],div=[10,6,6][j],sweep=4.52,start=-sweep*.5;
    c.save();c.translate(164+336*j,164);
    const gradient=c.createRadialGradient(-21,-31,22,0,0,157);
    gradient.addColorStop(0,'#fff4cd');gradient.addColorStop(.76,'#e7dfbd');gradient.addColorStop(1,'#ae9d7e');
    c.fillStyle=gradient;c.beginPath();c.arc(0,0,156,0,TAU);c.fill();
    c.beginPath();c.arc(0,0,139,start-H,-start-H);c.strokeStyle=fade;c.lineWidth=2;c.stroke();
    c.beginPath();c.arc(0,0,131,start-H+sweep*(j===1?.97:.84),-start-H);
    c.strokeStyle=j===1?'#367556':'#ad341f';c.lineWidth=8;c.stroke();
    for(let k=0;k<=div*5;k++){
      const a=start+sweep*k/(div*5),x=Math.sin(a),y=-Math.cos(a),d=k%5?119:109;
      line(c,ink,k%5?1.9:3.7,x*130,y*130,x*d,y*d);
      if(!(k%5))text(c,String(k*max/(div*5)),x*93,y*93,21,ink,42);
    }
    text(c,['V','м','A'][j],0,-36,32,ink,63);
    text(c,['СЕТЬ','ВЫСОТА','ТОК'][j],0,59,17,fade,114);
    text(c,'1,5   ◆   07',0,88,13,fade,101);
    c.beginPath();c.arc(-2,3,143,3.85,5.12);c.strokeStyle='#fffced70';c.lineWidth=9;c.stroke();
    c.restore();
    card(cabinetX+(j-1)*.621,2.176,-9.856,.335,.335,2+j*336,2,324,324);
  }
  let stamp=0;
  function plaque(s,x,y,z,w,h,bg=ink,fg=white){
    const a=(stamp%4)*256,t=344+Math.floor(stamp/4)*81;stamp++;
    c.fillStyle=bg;c.fillRect(a+2,t+2,252,76);
    c.strokeStyle=fg;c.lineWidth=2;c.strokeRect(a+7,t+7,242,66);
    text(c,s,a+128,t+42,38,fg,224);card(x,y,z,w,h,a,t,256,80);
  }
  const x=cabinetX;
  plaque('ПИТАНИЕ',x-.69,1.739,-9.917,.41,.094);
  plaque('ПРИВОД',x+.69,1.739,-9.917,.41,.094);
  plaque('ВКЛ   ↓',x+.64,1.073,-9.917,.303,.086,'#823c29');
  plaque('380 В',x-.651,1.073,-9.917,.262,.092,'#d4aa4f',ink);
  plaque('ЩУ-07   № 481',x,.296,-9.931,.52,.088,'#423c32');
  plaque('ЛЕБЁДКА   07',11.127,.303,-10.51,1.29,.212);
  plaque('СТОП',x-.667,1.236,-9.919,.24,.066);
  plaque('ПУСК',x+.667,1.236,-9.919,.24,.066);
  for(let i=0;i<3;i++)plaque(['F1','F2','F3'][i],x-.137+.137*i,.619,-9.925,.098,.06);
  for(let i=0;i<3;i++)plaque(['L1','L2','L3'][i],x-.59+i*.59,2.485,-9.946,.132,.054,'#394e4e');
  plaque('М-45  •  15 кВт',12.663,1.163,-10.647,.468,.091,'#4a4436');
  for(let j=0;j<8200;j++){
    const x=rnd()*1024,y=rnd()*678;
    c.fillStyle=j%3?'#42231432':'#fcf7ea61';
    c.fillRect(x,y,.6+rnd()*2,.6+rnd()*2);
  }
  // The outer pixels are transparent. Flecks are well below alphaTest.
  const geometry=own(new T.BufferGeometry());
  geometry.setAttribute('position',new T.Float32BufferAttribute(verts,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geometry.setIndex(indices);
  const mat=own(new T.MeshBasicMaterial({map:texture(c,own),alphaTest:.43,toneMapped:false,color:0xe2dbc5}));
  const mesh=new T.Mesh(geometry,mat);mesh.name='winch panel markings';room.add(mesh);
}

function switchGear(room,b,sign,practical,own){
  const x=cabinetX,y=1.373;
  b.block(x,.127,-10.391,2.194,.221,.861,charcoal);
  b.block(x,1.366,-10.43,2.139,2.43,.782,green,0,0,0,.026);
  b.block(x,2.572,-10.431,2.19,.066,.823,iron);
  b.block(x,2.609,-10.425,2.221,.021,.841,tin);
  b.block(x,1.367,-10.023,2.044,2.362,.075,black);
  b.block(x,1.365,-9.99,2.001,2.334,.066,paint,0,0,0,.014);
  b.block(x,2.155,-9.949,1.893,.571,.03,charcoal);
  b.block(x,2.153,-9.93,1.863,.542,.018,green);
  for(const s of sides){
    b.block(x+s*1.03,1.374,-10.004,.041,2.376,.052,steel);
    b.block(x+s*.989,1.365,-9.957,.012,2.299,.009,tin);
    for(let j=0;j<9;j++)bolt(b,x+s*.945,.281+j*.266,-9.951,.014);
    for(let j=0;j<3;j++){
      const h=.381+.959*j;
      b.block(x+s*1.006,h,-9.943,.081,.128,.036,steel);
      b.rod(x+s*1.026,h,-9.916,.021,.161,tin);
      b.rod(x+s*1.026,h,-9.916,.023,.069,charcoal);
    }
  }
  const needles=[];
  for(let j=0;j<3;j++){
    const xx=x+(j-1)*.621;
    b.rod(xx,2.176,-9.906,.231,.05,black,H,0,26);
    b.rod(xx,2.176,-9.881,.211,.036,steel,H,0,26);
    b.rod(xx,2.176,-9.865,.191,.012,black,H,0,30);
    b.hoop(xx,2.176,-9.859,.173,.009,brass,0,0,26);
    for(const s of sides)for(const a of sides)bolt(b,xx+s*.16,2.176+a*.161,-9.878,.013);
    b.rod(xx,2.176,-9.841,.022,.031,charcoal,H,0,12);
    b.rod(xx,2.176,-9.824,.011,.009,brass,H,0,10);
    const needle=pivot(room,'dial '+j,xx,2.176,-9.846),n=new Panels();
    n.block(0,.051,0,.008,.177,.008,0x982419,0,0,0,0,'light');
    n.block(0,-.031,0,.021,.021,.008,black,0,0,0,0,'light');
    n.build(needle,'needle');needles.push(needle);
    // Feed conductors and ceramic gland rings above the control cabinet.
    const ax=x+(j-1)*.477,z=-10.538;
    b.rod(ax,3.048,z,.046,.86,black);
    for(let k=0;k<3;k++)b.rod(ax,2.646+k*.049,z,.087-k*.009,.033,tin);
    b.rod(ax,3.177,z,.056,.092,brass);
    cable(b,[[ax,3.448,z],[ax,3.698,z-.107],[ax,3.78,z-.31],[ax,3.78,-13.777]],.047,charcoal);
  }
  for(const s of sides){
    const xx=x+s*.664;
    b.block(xx,1.421,-9.951,.507,.889,.039,iron);
    b.block(xx,1.423,-9.929,.471,.849,.017,steel);
    for(const a of sides)for(const t of sides)bolt(b,xx+a*.21,1.426+t*.394,-9.918,.012);
    for(let i=0;i<2;i++){
      const xx2=xx+(i-.5)*.192;
      b.rod(xx2,1.577,-9.895,.082,.068,charcoal,H,0,14);
      b.rod(xx2,1.577,-9.855,.067,.022,tin,H,0,14);
      b.rod(xx2,1.577,-9.836,.055,.031,i?0x334044:s<0?0xffa72d:0x18503b,H,0,14,.87,i?'shell':'light');
      if(i||s<0)b.rod(xx2,1.578,-9.819,.039,.006,i?0x4b5457:0xffdf86,H,0,14,1,'light');
    }
    b.rod(xx,1.377,-9.901,.107,.064,charcoal,H,0,20);
    b.rod(xx,1.377,-9.861,.094,.034,s<0?amber:tin,H,0,18);
    b.rod(xx,1.377,-9.82,.068,.064,s<0?red:0x236145,H,0,18,1.07);
    for(let i=0;i<4;i++)b.block(xx+(i-1.5)*.022,1.371,-9.783,.009,.061,.009,s<0?0xc4452e:0x437a54);
    b.block(xx,.607,-9.94,.504,.545,.042,black);
    for(let j=0;j<7;j++){
      const h=.411+.063*j;
      b.block(xx,h,-9.892,.438,.033,.085,paint,-.314);
      b.block(xx,h+.023,-9.853,.441,.007,.012,tin,-.31);
    }
  }
  for(let i=-1;i<=1;i++){
    const xx=x+.137*i;
    b.block(xx,.535,-9.946,.101,.302,.036,iron);
    b.rod(xx,.485,-9.905,.046,.054,black,H);
    b.rod(xx,.485,-9.863,.031,.035,cream,H,0,8);
  }
  b.block(x,1.348,-9.936,.728,.941,.049,charcoal);
  b.block(x,1.349,-9.906,.682,.893,.024,iron);
  b.block(x,y,-9.888,.133,.794,.018,black);
  for(const s of sides){
    b.block(x+s*.281,1.344,-9.885,.063,.861,.031,black);
    for(let j=0;j<8;j++)b.block(x+s*.281,.979+.102*j,-9.864,.068,.052,.011,amber,0,0,s*.479);
    for(const a of sides)bolt(b,x+s*.185,1.344+a*.386,-9.887);
    b.block(x+s*.122,y,-9.853,.058,.293,.105,charcoal);
    b.rod(x+s*.123,y,-9.804,.076,.063,steel,0,H,14);
  }
  b.rod(x,y,-9.806,.038,.418,tin,0,H,14);
  const handle=pivot(room,'lever',x,y,-9.806),h=new Panels();
  h.block(0,0,.17,.079,.083,.35,amber,0,0,0,.018);
  h.block(0,.041,.17,.029,.008,.254,0xf6bc47);
  h.rod(0,0,.331,.055,.485,0xfabb26,0,H,18);
  h.rod(0,0,.331,.062,.102,iron,0,H,12);
  for(const s of sides){
    h.rod(s*.228,0,.331,.067,.058,charcoal,0,H,16);
    h.rod(s*.244,0,.331,.058,.047,0xfab729,0,H,16);
    for(let j=0;j<4;j++)h.rod(s*(.076+j*.036),0,.331,.056,.008,0xd18d19,0,H,18);
  }
  h.build(handle,'yellow safety handle');
  b.block(x,2.752,-10.268,1.882,.277,.063,iron);
  for(const s of sides)b.block(x+s*.71,2.64,-10.339,.044,.281,.046,charcoal);
  sign('ЛЕБЁДКА   07',x,2.754,-10.231,1.846,.25,'#1c3437','#ffdc91');
  const light=practical(x,1.377,-9.871,.264),pilot=practical(x-.759,1.58,-9.944,.122);
  pilot.opacity=.42;
  const run=practical(x+.568,1.578,-9.944,.152,0x4cff9e);
  const lens=new T.Mesh(own(new T.CircleGeometry(.04,16)),own(new T.MeshBasicMaterial({toneMapped:false})));
  lens.position.set(x+.568,1.577,-9.816);lens.name='drive telltale';room.add(lens);
  return (time,power,open,load)=>{
    handle.rotation.x=(power*2-1)*1.119;
    needles[0].rotation.z=2.26-4.52*(.762-.031*load+.004*Math.sin(12*time));
    needles[1].rotation.z=2.26-4.52*open;
    needles[2].rotation.z=2.26-4.52*(.016+load*(.648+.043*Math.sin(14*time)));
    light.color.set(power>=.998?0x78e6a1:0xffb136);
    light.opacity=.26+.025*Math.sin(time*6.74)+.06*load;
    const moving=power>=.998&&open<1;
    lens.material.color.setHex(moving?0xabffc7:0x264639);
    run.opacity=moving?.43+.064*Math.cos(time*6):0;
  };
}

// The lay of the six outer wire strands stays at a fixed world scale.
// The painted witness bands on the taut section travel down into the drum.
function steelCable(own,fall){
  const w=512,h=96,texels=new Uint8Array(w*h*4);
  for(let i=0;i<w;i++)for(let j=0;j<h;j++){
    const u=i/w,v=j/h,a=TAU*((fall?34:9)*u+6*v);
    const fleck=Math.sin(i*3.47+j*6.14)*7;
    const grain=84+95*(.5+.5*Math.cos(a))**.39+10*Math.sin(a*5+v*TAU)+fleck;
    const mark=fall&&((u>.125&&u<.175)||(u>.192&&u<.206));
    const k=(w*j+i)*4;
    texels[k]=mark?226+fleck:grain*.89;
    texels[k+1]=mark?153+fleck:grain*.957;
    texels[k+2]=mark?51+fleck:grain;
    texels[k+3]=255;
  }
  const map=own(new T.DataTexture(texels,w,h));
  map.wrapS=map.wrapT=T.RepeatWrapping;map.colorSpace=T.SRGBColorSpace;
  map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
  map.anisotropy=2;map.needsUpdate=true;
  if(!fall)map.repeat.x=TAU*radius*turns/.536;
  return own(new T.MeshStandardMaterial({map,metalness:.36,roughness:.56}));
}

// Two cable lengths are taken up for each metre lifted. The wound length,
// drum angle and guide wheel all follow gate travel, including on reload.
function hoist(room,b,own,practical){
  const sx=11.543,baseZ=-11.812;
  b.block(sx,.223,baseZ,3.24,.392,2.447,charcoal);
  b.block(sx,.425,baseZ,3.273,.078,2.514,iron);
  b.block(sx,.111,-10.568,3.202,.077,.066,tin);
  b.block(11.127,.304,-10.551,1.364,.244,.063,brass);
  for(let i=0;i<13;i++){
    const x=10.015+i*.255;
    b.block(x,.428,-10.548,.16,.074,.022,i%2?amber:black,0,0,-.386);
    if(i%3===0)bolt(b,x,.206,-10.58,.032);
  }
  const drum=pivot(room,'haul drum',drumX,drumY,drumZ),w=new Panels();
  w.rod(0,0,0,.521,1.651,steel,0,H,30);
  w.rod(0,0,0,.146,2.133,iron,0,H,20);
  for(const s of sides){
    const x=s*.804,foot=drumX+s*.976;
    w.rod(x,0,0,.714,.083,0xbc792f,0,H,32);
    w.rod(x+s*.032,0,0,.584,.044,iron,0,H,28);
    w.hoop(x+s*.05,0,0,.657,.026,tin,0,H,26);
    for(let i=0;i<12;i++){
      const a=TAU*i/12,cy=Math.cos(a),cz=Math.sin(a);
      w.rod(x+s*.062,.46*cy,.46*cz,.059,.043,black,0,H,8);
      w.rod(x+s*.083,.46*cy,.46*cz,.033,.031,nickel,0,H,6);
      if(i%2===0){
        w.block(x,.715*cy,.715*cz,.087,.018,.131,i===0?cream:charcoal,a);
        w.block(x+s*.054,.296*cy,.296*cz,.049,.441,.067,brass,a);
      }
    }
    // Both bearings sit on separate gusseted castings, clear of the flanges.
    b.block(foot,.541,drumZ,.248,.181,1.93,green);
    for(const a of sides){
      b.link([foot,.571,drumZ+a*.714],[foot,drumY,drumZ+a*.041],.1,green,7);
      b.rod(foot,.644,drumZ+a*.85,.047,.081,tin,0,0,6);
    }
    b.block(foot,1.018,drumZ,.211,.497,.331,green);
    b.rod(foot,drumY,drumZ,.238,.214,paint,0,H,14);
    b.rod(foot+s*.094,drumY,drumZ,.178,.071,tin,0,H,14);
    b.rod(foot+s*.128,drumY,drumZ,.092,.072,black,0,H,10);
    b.rod(foot,drumY+.272,drumZ,.038,.101,brass);
    b.rod(foot,drumY+.334,drumZ,.055,.039,red);
  }
  w.build(drum,'flanges');
  const ropePath=new T.Curve();
  ropePath.getPoint=ropePath.getPointAt=(t,out=v(0,0,0))=>{
    const u=t*turns,a=TAU*u;
    return out.set(first+pitch*u,radius*Math.sin(a),radius*Math.cos(a));
  };
  const coil=own(new T.TubeGeometry(ropePath,turns*steps,.029,radial,false));
  const takeup=new T.Mesh(coil,steelCable(own,false));takeup.name='wound cable';drum.add(takeup);
  const feed=new T.Mesh(own(new T.CylinderGeometry(.028,.028,1,8)),steelCable(own,true));
  const uv=feed.geometry.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getY(i),uv.getX(i));
  feed.name='moving fall';room.add(feed);

  const hx=11.621,hz=drumZ+radius-wheel;
  const wheelGroup=pivot(room,'guide wheel',hx,topY,hz),p=new Panels();
  p.rod(0,0,0,wheel,.116,iron,0,H,22);
  for(const s of sides){
    p.rod(s*.059,0,0,.258,.032,amber,0,H,20);
    p.rod(s*.084,0,0,.163,.034,charcoal,0,H,18);
    p.rod(s*.102,0,0,.077,.05,tin,0,H,14);
    p.block(s*.097,.127,0,.019,.129,.034,cream);
    p.block(0,s*.245,0,.182,.022,.08,black);
    b.block(hx+s*.154,3.652,hz,.056,.754,.117,iron);
    b.block(hx+s*.154,4.001,hz,.174,.106,.51,steel);
    b.rod(hx+s*.155,topY,hz,.091,.091,green,0,H,12);
  }
  p.build(wheelGroup,'return sheave');
  const route=[];
  for(let i=0;i<=10;i++){
    const a=i*H/10;
    route.push([hx,topY+wheel*Math.sin(a),hz+wheel*Math.cos(a)]);
  }
  route.push([hx,topY+wheel,-13.941]);cable(b,route,.029,tin);
  b.block(hx,topY+wheel,-13.862,.546,.481,.075,iron);
  b.rod(hx,topY+wheel,-13.811,.154,.147,brass,H,0,14);
  b.rod(hx,topY+wheel,-13.726,.089,.039,black,H,0,14);

  // Ribbed wound-field motor, reduction housing, brake and lubricator.
  const mx=12.663;
  b.block(mx,.644,drumZ,.909,.412,1.1,green);
  b.rod(mx,drumY,drumZ,.431,.86,green,0,H,18);
  for(let i=0;i<17;i++){
    const a=TAU*i/17;
    b.block(mx,drumY+.432*Math.cos(a),drumZ+.432*Math.sin(a),.701,.067,.036,paint,a);
  }
  for(const s of sides){
    b.rod(mx+s*.389,drumY,drumZ,.459,.092,steel,0,H,18);
    b.rod(mx+s*.454,drumY,drumZ,.343,.083,green,0,H,18);
    b.block(mx,.484,drumZ+s*.58,.937,.076,.112,steel);
  }
  b.rod(12.137,drumY,drumZ,.27,.197,brass,0,H,16);
  b.block(mx,1.711,drumZ,.514,.193,.402,green,0,0,0,.021);
  b.block(mx,1.815,drumZ,.55,.041,.445,tin);
  for(let i=0;i<4;i++)bolt(b,mx-.16+i*.107,1.727,drumZ+.214);
  // A kick rail and the service brake run along the front of the skid.
  for(const x of [10.038,12.038,13.014]){
    b.rod(x,.615,-10.671,.038,.352,brass);
    b.rod(x,.449,-10.671,.081,.067,steel,0,0,8);
  }
  b.link([10.038,.794,-10.67],[13.014,.794,-10.67],.039,amber,10);
  b.block(mx,.967,-10.828,.672,.612,.275,green,0,0,0,.023);
  b.block(mx,.972,-10.681,.553,.501,.048,iron);
  for(let j=0;j<5;j++)b.block(mx,.839+.067*j,-10.642,.378,.029,.072,black,-.23);
  b.rod(12.488,1.406,-10.851,.043,.279,brass);
  b.rod(12.488,1.531,-10.851,.089,.064,steel);
  b.rod(12.488,1.624,-10.851,.074,.142,0xa34319,0,0,13);
  b.rod(12.488,1.703,-10.851,.087,.027,iron);
  for(const s of sides)b.rod(12.488+s*.06,1.622,-10.796,.009,.157,tin);
  const beacon=practical(12.488,1.626,-10.902,.226,0xff8c26);
  cable(b,[[12.889,1.735,-11.613],[13.152,1.671,-11.575],[13.155,.76,-11.551],[12.883,.638,-10.946]],.039);

  return (height,time,load)=>{
    const travel=height*5.97*2,theta=travel/radius;
    drum.rotation.x=theta;wheelGroup.rotation.x=travel/wheel;
    const count=atRest+theta/TAU;
    coil.setDrawRange(0,Math.ceil(count*steps)*radial*6);
    const x=drumX+first+pitch*count,dx=hx-x,dy=topY-drumY;
    feed.position.set((hx+x)*.5,(topY+drumY)*.5,drumZ+radius);
    feed.rotation.z=-Math.atan2(dx,dy);feed.scale.y=Math.hypot(dx,dy);
    feed.material.map.offset.x=travel/2.018;
    feed.material.map.repeat.x=feed.scale.y/2.018;
    beacon.opacity=load*(.64+.27*Math.cos(5*time));
  };
}

function plantRoom(b,practical,sign){
  const darkWall=0x384d4e;
  // Dado, seam covers and removable cable trunking. Side and front
  // openings keep their full clear width and their original lintels.
  b.block(9.54,.628,-13.887,8.35,1.243,.047,darkWall);
  b.block(13.653,.628,-9.495,.05,1.243,8.818,darkWall);
  b.block(5.331,.628,-11.446,.045,1.243,5.011,darkWall);
  for(const y of [.105,1.282]){
    b.block(9.51,y,-13.838,8.361,.088,.07,iron);
    b.block(13.615,y,-9.5,.07,.088,8.78,iron);
    b.block(5.364,y,-11.458,.059,.088,5.009,iron);
  }
  for(let j=0;j<6;j++){
    const x=5.62+j*1.542;
    b.block(x,2.095,-13.793,.114,4.136,.118,iron);
    b.block(x,2.095,-13.723,.162,4.124,.031,steel);
  }
  for(const z of [-13.64,-11.14,-8.742,-5.243]){
    b.block(13.603,2.17,z,.137,4.101,.129,iron);
    b.block(13.53,2.17,z,.026,4.098,.157,tin);
  }
  // Shallow conduit and the junction box fit against the solid west wall.
  // Nothing extends into either of the two access paths.
  for(const s of sides){
    const z=-10.064+s*.138;
    cable(b,[[5.413,2.281,z],[5.413,3.12+s*.058,z],[5.413,3.293+s*.058,z-.161],
      [5.413,3.293+s*.058,-13.812]],.025,s>0?black:tin);
    b.rod(5.413,2.37,z,.051,.079,iron);
    b.rod(5.413,2.714,z,.032,.063,brass);
  }
  b.block(5.375,1.969,-10.065,.126,.741,.633,green);
  b.block(5.441,1.969,-10.065,.031,.696,.58,charcoal);
  b.block(5.466,1.969,-10.065,.032,.659,.546,steel);
  b.block(5.418,2.352,-10.065,.204,.047,.702,iron);
  for(const s of sides)for(const t of sides)b.rod(5.494,1.969+s*.296,-10.065+t*.237,.018,.042,tin,0,H,6);
  b.block(5.49,2.012,-10.065,.021,.361,.364,black);
  b.block(5.504,2.012,-10.065,.012,.334,.338,amber);
  cable(b,[[5.52,2.14,-10.123],[5.52,2.002,-10.008],[5.52,2.038,-10.114],[5.52,1.879,-10.028]],.018,black,5);
  for(let j=0;j<4;j++)b.block(5.49,1.727+j*.028,-10.065,.028,.013,.387,charcoal);
  b.block(5.346,2.116,-9.018,.083,4.22,.097,iron);
  for(let j=0;j<7;j++)b.block(5.393,.272+j*.221,-9.018,.021,.113,.099,j%2?black:amber);
  for(let j=0;j<2;j++){
    const y=2.612+.348*j,z=-13.62+j*.096,r=j?.053:.092;
    const col=j?0x995538:0x819491;
    cable(b,[[5.408,y,z],[12.952,y,z],[13.292,y,-13.291],[13.292,y,-5.212]],r,col,10);
    for(let i=0;i<5;i++){
      const x=5.945+i*1.417;
      b.rod(x,y,z,r+.028,.083,iron,0,H,12);
      b.block(x,y,-13.737,.052,.248,.194,iron);
    }
    for(const z0 of [-12.76,-9.59,-6.53])b.rod(13.292,y,z0,r+.027,.117,iron,H);
  }
  // Supply to the starter and an overhead route across to the motor.
  b.block(9.519,3.914,-10.732,6.869,.083,.327,iron);
  for(const z of [-10.887,-10.572])b.block(9.519,3.974,z,6.869,.134,.03,steel);
  for(let j=0;j<3;j++){
    const x=12.593+j*.086;
    cable(b,[[x,3.97,-10.782],[x,3.786,-11.231],[x,3.465,-11.746],[x,1.84,-11.746]],.033,j===1?0x813d26:black,6);
  }
  for(let j=0;j<3;j++){
    const y=2.118+.513*j;
    b.block(12.68,y,-11.744,.367,.042,.106,steel);
  }
  for(const x of [7.58,11.527]){
    const z=x<8?-8.934:-10.094;
    for(const s of sides){
      b.rod(x+s*.661,3.752,z,.016,.893,charcoal);
      b.rod(x+s*.661,3.319,z,.051,.136,steel);
    }
    b.block(x,3.23,z,1.846,.107,.361,iron);
    b.block(x,3.182,z,1.887,.039,.401,tin);
    b.block(x,3.141,z,1.736,.057,.296,0xffdf9a,0,0,0,0,'light');
    for(let i=-4;i<=4;i++)b.block(x+.201*i,3.106,z,.017,.026,.33,steel);
    for(const s of sides)b.link([x-.86,3.113,z+s*.148],[x+.86,3.113,z+s*.148],.012,iron);
    const m=practical(x,3.082,z-.1,.552,0xffd289);
    m.opacity=.187;
  }
  // Emergency isolator on the rear wall; worn backs show between guards.
  b.block(9.37,1.751,-13.651,.947,1.152,.279,green);
  b.block(9.37,1.749,-13.49,.854,1.068,.065,steel);
  for(const s of sides)b.rod(9.37+s*.224,2.792,-13.641,.046,.989,black);
  b.block(9.37,1.77,-13.446,.663,.311,.036,black);
  sign('380 В',9.37,1.77,-13.424,.597,.236,'#8e391f','#ffdeb0');
  for(let j=0;j<4;j++)b.block(9.37,1.323+.058*j,-13.429,.612,.026,.051,black,-.3);
  for(let j=0;j<2;j++)b.rod(9.194+.337*j,2.094,-13.416,.066,.082,j?black:red,H);
}

export function buildMachinery(root,b,sign,practical){
  const room=pivot(root,'south gate machinery'),assets=new Set(),rnd=mulberry32(9707);
  // Vehicle finishes, lit signs and the downlights are owned by the yard.
  const own=a=>{assets.add(a);return a;};
  flooring(room,b,own,rnd);plantRoom(b,practical,sign);
  const cabinet=switchGear(room,b,sign,practical,own),wind=hoist(room,b,own,practical);
  silkScreen(room,own,rnd);
  let disposed=false;
  function update(t=0,leverPos=0,open=0){
    if(disposed)return;
    const power=limit(leverPos),travel=limit(open);
    const load=power*limit(travel*24)*limit((1-travel)*19);
    const height=smooth(travel);
    cabinet(t,power,height,load);
    wind(height,t,load);
  }
  function dispose(){
    if(disposed)return;
    disposed=true;
    room.removeFromParent();
    room.traverse(o=>{if(o.isMesh)assets.add(o.geometry);});
    for(const asset of assets)asset.dispose();
    assets.clear();room.clear();
  }
  update();
  return {update,dispose};
}
