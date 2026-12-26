// Instruments for the station. The same state feeds the HUD, the guarded send key and these displays.
import { G, THREE, mulberry32 } from './core.js';
import { canvasTex } from './geom.js';
import { beam, block, cable, face, sign } from './industry.js';

const PI=Math.PI;
function trace(x, points) {
  x.beginPath();
  for(const [a,b] of points) x.lineTo(a,b);
  x.stroke();
}
function scope(parent, pos, angle, kind) {
  const map=canvasTex(384,240,(x,w,h)=>{
    x.fillStyle='#030809'; x.fillRect(0,0,w,h);
  },{repeat:false});
  map.generateMipmaps=false;
  map.minFilter=THREE.LinearFilter;
  map.anisotropy=1;
  const screen=face(parent,pos,.71,.449,map,angle,0,.98);
  screen.material.color.setHex(0x343e3e);
  const x=map.image.getContext('2d');
  const ink=['#6efbc0','#efb85b','#70dcff','#70dcff'][kind];
  return (powered,t,state,pct,offset)=>{
    x.fillStyle=powered?'#061b1d':'#020606'; x.fillRect(0,0,384,240);
    map.needsUpdate=true;
    if(!powered) return;
    x.fillStyle='#153a3b'; x.fillRect(0,0,384,35);
    x.strokeStyle='#255152'; x.lineWidth=1;
    for(let i=0;i<384;i+=24) trace(x,[[i,38],[i,223]]);
    for(let i=38;i<230;i+=23) trace(x,[[0,i],[384,i]]);
    x.fillStyle=ink; x.textAlign='left'; x.font='bold 21px monospace';
    x.fillText(['РЛС   07   /   КОНТАКТ','КАНАЛ  3   /   СПУТНИК','СВЯЗЬ   /   УКВ','АНТЕННА  /  АЗИМУТ'][kind],12,25);
    x.fillRect(358,13,10,9);
    if(kind===0){
      for(const r of [30,60,90]) {x.strokeStyle='#387365';x.beginPath();x.arc(122,136,r,0,2*PI);x.stroke();}
      const sweep=t*1.1;
      for(let i=0;i<18;i++) {
        x.strokeStyle='rgba(84,249,148,'+(.64-i*.035)+')'; x.lineWidth=2.3;
        trace(x,[[122,136],[122+89*Math.cos(sweep-i*.022),136+89*Math.sin(sweep-i*.022)]]);
      }
      let n=0;
      for(const e of G.enemies) if (e.h?.alive){
        const p=e.h.pos;
        if(Math.hypot(p.x,p.z)>60) continue;
        x.fillStyle='#ffa962'; x.fillRect(119+p.x*1.5,133+p.z*1.5,6,6); n++;
      }
      x.font='bold 39px monospace'; x.fillStyle=ink; x.fillText(String(n).padStart(2,'0'),249,115);
      x.font='19px monospace'; x.fillText('ЦЕЛИ',248,141); x.fillText('R   60 М',247,190);
    } else if(kind===1){
      x.font='bold 65px monospace';x.fillText(state==='off'?'— —':pct+'%',22,118);
      x.fillRect(24,139,336,3);
      for(let i=0;i<32;i++){
        x.fillStyle=i<Math.round(.32*pct)?ink:'#215051';x.fillRect(24+i*10.5,151,7.5,26);
      }
      x.fillStyle=ink; x.font='bold 22px monospace';
      x.fillText(({off:'ОЖИДАНИЕ',up:'ПЕРЕДАЧА',wait:'РУЧНОЙ ПУСК',done:'ПРИНЯТО'})[state]||'РЕЗЕРВ',24,212);
    } else if (kind===3) {
      const err=Math.abs(offset*180/PI);
      x.textAlign='center';x.font='bold 42px monospace';
      x.fillStyle=err>1?'#ff8e4d':ink;
      x.fillText(err>1?'Δ  '+err.toFixed(1)+'°':'СИГНАЛ  ОК',192,96);
      x.fillRect(191,122,2,76);
      for(let i=-10;i<=10;i++)x.fillRect(191+i*16,143,2,i%5===0?28:13);
      x.fillRect(185+Math.min(err*2.65,159),173,14,19);
      x.font='bold 17px monospace';x.fillText('−60°         0°         +60°',192,224);
    } else {
      x.strokeStyle=ink; x.lineWidth=2.2; x.beginPath();
      for(let i=0;i<360;i++){
        const wave=Math.sin(i*.22+t*3)*Math.sin(t*.84+i*.055);
        const y=107+wave*39+Math.sin(i*.04-t*2)*16;
        x.lineTo(i+12,y);
      }
      x.stroke();
      for(let i=0;i<56;i++) {
        const h=7+24*Math.pow(.5+.5*Math.cos(.65*i+t*.94),2);
        x.fillRect(i*6.4+13,219-h,4.4,h);
      }
    }
    x.fillStyle='rgba(0,0,0,.21)';for(let j=1;j<240;j+=4) x.fillRect(0,j,384,1);
  };
}

function interior(b, root) {
  // Cable trays, rails, equipment racks and three workstations.
  block(b,-7.58,3.38,0,.248,.19,9.4,'pGrey');
  for(const z of [-3.6,-1.8,0,1.8,3.6]) block(b,-7.57,3.38,z,.27,.22,.085,'steel',0x888e8b);
  sign(root,[-7.515,2.82,-2.66],2.45,.52,'СЕКТОР  07','РЕЗЕРВНАЯ СТАНЦИЯ',PI/2);
  sign(root,[2.32,2.56,-4.68],1.68,.43,'ПОСТ   7','',0,'#743324');
  for(const x of [-6.54,-2.15,2.15,6.54]){
    block(b,x,3.91,0,.13,.18,9.36);
    block(b,x,3.804,0,.24,.039,9.4);
    for(const s of [-1,1]) block(b,x,1.995,s*4.619,.15,3.65,.146);
  }
  for(const z of [-4.64,4.64]){
    block(b,0,.24,z,15.42,.18,.09,'paint',0x314746);
    block(b,0,.75,z,15.42,.044,.025,'paint',0x8f492b);
    for(let j=0;j<3;j++) b.cyl(0,3.28+j*.095,z,.031,.031,15.4,'steel',j===0?0x723925:0x36393c,0,0,PI/2,6);
  }
  for(let i=0;i<3;i++) {
    const z=[-3.6,-2.3,-1.0][i];
    block(b,-7.2,1.025,z,.22,.06,.43,'dark',0x363636);
    block(b,-6.637,1.024,z,.24,.046,.61,'dark',0x333435);
    for(let k=0;k<4;k++) for(let j=0;j<11;j++)
      block(b,-6.72+.052*k,1.05,z-.248+j*.049,.038,.014,.041,'steel',k===0&&j<3?0xb97c31:0x6e716b);
    cable(b,[[-7.36,1.29,z],[-7.55,1.25,z-.1],[-7.59,1.85,z-.28],[-7.62,3.31,z-.56]],.029);
    cable(b,[[-7.34,1.31,z+.12],[-7.5,1.3,z+.42],[-7.61,2.25,z+.4],[-7.62,3.4,z+.3]],.019,'paint',0x86462d);
    for(const s of [-1,1])block(b,-6.28,.55,z+s*.485,.044,.79,.037,'pGrey');
    for(let j=0;j<4;j++)block(b,-6.273,.77-j*.05,z,.043,.024,.51,'dark',0x1b2829);
  }
  for(const z of [1.4,2.2,3.0]){
    block(b,-6.83,1.24,z,.045,2,.76,'dark',0x272829);
    for(const s of [-1,1])block(b,-6.77,1.24,z+.34*s,.09,2.01,.04);
    for(let i=0;i<7;i++){
      const y=.42+i*.27;
      block(b,-6.77,y,z,.08,.228,.63,'paint',i%2===0?0x495253:0x354243);
      for(let j=0;j<4;j++) block(b,-6.72,y+.058-j*.04,z+.135,.02,.023,.23,'dark',0x15191b);
      for(let j=0;j<3;j++)block(b,-6.714,y+.04,z-.085-j*.071,.025,.028,.04,j===2?'pilot':'screen');
      block(b,-6.714,y-.035,z-.15,.026,.043,.13,'paint',0xbfb8a3);
    }
    cable(b,[[-7.22,2.29,z],[-7.37,2.64,z+.12],[-7.6,2.93,z-.1],[-7.59,3.4,z-.21]],.041);
  }
  const plan=canvasTex(512,320,(x,w,h,r)=>{
    x.fillStyle='#ded3b4'; x.fillRect(0,0,w,h);
    x.strokeStyle='#8c977f';x.lineWidth=1.25;
    for(let i=0;i<17;i++){
      x.beginPath();for(let j=0;j<26;j++) x.lineTo(22*j,34+i*20+Math.sin(j*.53+i*.13)*16+r()*7); x.stroke();
    }
    x.strokeStyle='#413e36';x.strokeRect(16,16,w-32,h-32);x.lineWidth=4;x.strokeRect(181,122,114,71);
    x.strokeStyle='#8b391c';x.beginPath();x.arc(236,165,85,0,2*PI);x.stroke();
    trace(x,[[41,301],[147,205],[174,202],[232,172]]);
    x.fillStyle='#433e39';x.font='bold 24px monospace';x.fillText('РЛС / 07',36,49);
  },{repeat:false});
  face(root,[3.06,.959,1.96],1.08,.71,plan,-.13,-PI/2);
  for(let j=0;j<4;j++)block(b,4.08,.966+.025*j,2.27,.29,.023,.38,'paint',j%2?0x4b5155:0xc9bc9c,j*.09);
  block(b,3.73,.97,1.98,.018,.018,.21,'paint',0x913c27,-.21);
}

function exterior(b,root,h) {
  const r=mulberry32(7242);
  sign(root,[-.28,3.05,5.205],3.31,.65,'РЛС   07','ЗАПАСНОЙ УЗЕЛ СВЯЗИ',0,'#28393c','#f2efdc');
  sign(root,[-2.26,1.68,5.08],.99,.48,'380 В','ОПАСНО',0,'#9a3e22');
  sign(root,[-8.06,2.7,.21],2.6,.48,'ГЕНЕРАТОР','',-PI/2,'#223d39');
  block(b,-.28,3.05,5.13,3.4,.74,.138,'steel',0x494e4b);
  block(b,-.28,3.44,5.16,3.42,.07,.22,'snow',0xf3f4f5);
  for(const x of [-1.24,1.24]){
    block(b,x,1.22,5.053,.13,2.44,.115,'pGrey');
    for(let j=0;j<7;j++)block(b,x,.22+.33*j,5.12,.135,.145,.023,'paint',0xd59b43);
  }
  for(const edge of [-5.26,5.26]){
    for(let i=0;i<14;i++){
      const anchor=-7.68+i*1.16+r()*.35;
      for(let j=0;j<6;j++){
        const len=.06+Math.pow(r(),2)*.42;
        b.cyl(anchor+j*.07,4.86-len*.5,edge,.022+r()*.025,.003,len,'icicle',0,0,0,(r()-.5)*.1,5);
      }
    }
    for(let i=0;i<16;i++) block(b,i-7.5,4.91,edge*.97,1,.055+r()*.08,.39,'snow',0xf4f5ff);
  }
  cable(b,[[-3.14,h+.33,-.07],[-2.46,h+.07,.35],[-2.49,h+.06,1.43],[-1.22,h+.06,1.53],[-1.01,h+.5,1.62]],.06);
  block(b,-.8,h+.49,1.916,.9,.12,.052,'steel',0x2f3735);
  for(let j=0;j<5;j++) block(b,-.52-j*.14,h+.49,1.957,.07,.044,.049,j===4?'pilot':'screen');
  for(let i=0;i<6;i++){
    const a=1.45+i*2.18,w=1.07-i*.045;
    for(const side of [-1,1]) {
      beam(b,[16-w,a,-13+side*w],[16+w,a+2.18,-13+side*w],.059,.055);
      beam(b,[16+side*w,a,-13+w],[16+side*w,a+2.18,-13-w],.059,.055);
    }
  }
  b.cyl(16,16.31,-13,.048,.065,1.77,'steel',0x343c42);
  b.cyl(16,17.26,-13,.11,.11,.23,'beacon',0);
}

export function dressStation(b,root,mats,h) {
  mats.icicle=new THREE.MeshStandardMaterial({color:0xb0cdde,roughness:.15,metalness:.12});
  mats.pilot=new THREE.MeshStandardMaterial({color:0x2e2611,emissive:0xff8116,emissiveIntensity:0});
  mats.beacon=new THREE.MeshStandardMaterial({color:0x6f1518,emissive:0xff1806,emissiveIntensity:0});
  const displays=[-1,-2.3,-3.6].map((z,i)=>scope(root,[-7.062,1.35,z],PI/2,i));
  displays.push(scope(root,[-.8,h+.85,1.924],0,3));
  interior(b,root);
  exterior(b,root,h);
  const crt=new THREE.PointLight(0x6ddcd0,0,5.4,1.8);crt.position.set(-6.21,1.98,-2.45);root.add(crt);
  let refreshIn=0, lastState='';
  return (dt,on,uplink,dish,force=false)=>{
    mats.beacon.emissiveIntensity=on ? .23+6*Math.pow(Math.max(0,Math.cos(G.t*3.7)),16):0;
    crt.intensity=on?1.88:0;
    mats.pilot.emissiveIntensity=on?1.4:0;
    if(!force){
      if(!on || G.camera.position.lengthSq()>475) return;
      refreshIn-=dt;
      if(refreshIn>0 && lastState===uplink.state) return;
    }
    refreshIn=1/6; lastState=uplink.state;
    for(const draw of displays) draw(on,G.t,lastState,uplink.pct,dish.off);
  };
}
