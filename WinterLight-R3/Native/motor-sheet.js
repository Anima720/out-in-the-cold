// Small service markings, perforated steel, rolled paint and salt deposits.
// Artwork is authored in pixels in this file. All of the coachwork shares
// this one opaque sheet, including the curved pieces and the lettering.
import { THREE as T, mulberry32 } from '../Origin/src/core.js';

export const chips = {
  metal:[5,5,507,380], rolled:[517,5,1019,380],
  legends:[5,389,251,507], main:[6,388,250,411], air:[6,420,250,443],
  amp:[6,452,250,475], volts:[6,484,250,507], matrix:[261,389,507,507],
  load:[517,389,763,507], service:[773,389,1019,507],
  unit:[5,517,251,635], patrol:[261,517,507,635],
  hazard:[517,517,763,635], reflector:[773,517,1019,635],
  vent:[5,645,251,763], tread:[261,645,507,763],
  stencil:[517,645,763,763], caution:[773,645,1019,763],
  radio:[5,773,251,891], fuses:[261,773,507,891],
  mirror:[517,773,763,891], leather:[773,773,1019,891],
  mud:[5,901,251,1019], snow:[261,901,507,1019],
  crate:[517,901,763,1019], stack:[773,901,1019,1019],
};
let enamel;
export function stockMaterial(){
  if(enamel)return enamel;
  const image=document.createElement('canvas');
  image.width=image.height=1024;
  const g=image.getContext('2d'),rnd=mulberry32(970102);
  function rect(x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h);}
  function stroke(x,y,xx,yy,c,w){
    g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(xx,yy);g.stroke();
  }
  function wash(x,y,w,h,stops,side=false){
    const f=g.createLinearGradient(x,y,side?x+w:x,side?y:y+h);
    for(const [t,col] of stops)f.addColorStop(t,col);
    rect(x,y,w,h,f);
  }
  function label(txt,x,y,sz,c,width=228){
    g.save();g.translate(x,y);g.font='bold '+sz+'px Arial, sans-serif';
    g.fillStyle=c;g.textAlign='center';g.textBaseline='middle';g.fillText(txt,0,0,width);g.restore();
  }
  function area(k,paint){
    const [x,y]=chips[k];
    g.save();g.translate(x-5,y-5);g.beginPath();g.rect(0,0,256,128);g.clip();paint();g.restore();
  }
  function scrapes(x,y,w,h,n,dark,bright){
    for(let i=0;i<n;i++){
      const a=x+w*rnd(),b=y+h*rnd(),l=2+34*rnd()**3;
      stroke(a,b,a+l,b+(rnd()-.51)*l*.74,i%3?dark:bright,.27+1.71*rnd());
    }
  }
  function spray(x,y,w,h,n,shade){
    g.fillStyle=shade;
    for(let i=0;i<n;i++){
      const a=x+w*rnd(),b=y+h*rnd(),r=.23+1.95*rnd()**4;
      g.fillRect(a,b,1.16*r,r*(.92+rnd()));
    }
  }
  rect(0,0,1024,1024,'#f3f1e8');
  wash(512,0,512,384,[[0,'#89817a'],[.074,'#f4f5ed'],[.22,'#e4e7df'],[.73,'#d9d5c7'],[.92,'#b4ac9d'],[1,'#857d6e']]);
  for(let i=0;i<254;i++){
    const x=514+rnd()*501,h=19+111*rnd()**3;
    wash(x,0,1.5+8*rnd(),h,[[0,'#64433239'],[1,'#61473100']]);
    wash(x,384-h,1+6*rnd(),h,[[0,'#a56d4400'],[1,'#ab7e6259']]);
  }
  for(let i=0;i<167;i++){
    const x=527+rnd()*465,y=312+rnd()*55;
    wash(x,y,3+4*rnd(),5+26*rnd(),[[0,'#fbf7e757'],[1,'#f9f6ea08']]);
  }
  for(let i=0;i<400;i++){
    const x=rnd()*1016,y=rnd()*511;
    const f=g.createRadialGradient(x,y,0,x,y,5+28*rnd());
    f.addColorStop(0,'#453f390e');f.addColorStop(1,'#51494000');rect(x-35,y-35,70,70,f);
  }
  scrapes(0,0,1024,512,2300,'#433d351c','#ffffff79');
  for(const [name,total,ink] of [['unit','47','#3b4942'],['patrol','12','#37424b']])area(name,()=>{
    rect(0,0,256,128,ink);rect(12,10,232,108,'#a29e82');rect(15,13,226,102,ink);
    label(total,104,70,113,'#eee8cd',136);
    rect(48,60,120,5,ink);
    for(let i=0;i<3;i++)rect(181,42+19*i,40,10,i===0?'#c1833a':'#a5b1ab');
    spray(0,0,256,128,800,ink+'d8');
  });
  area('legends',()=>{
    rect(0,0,256,128,'#233230');
    for(const [i,txt] of ['ГЛАВНЫЙ РЕЗ.','ТОРМ. ЛИНИЯ','ТОК ТЯГИ','НАПРЯЖЕНИЕ'].entries()){
      const y=16+32*i;
      rect(7,y-11,242,22,'#263230');
      label(txt,127,y+1,22,'#e4d7ad',185);
      for(const x of [18,238])rect(x,y-3,5,6,'#858d8b');
    }
  });
  area('matrix',()=>{
    rect(0,0,256,128,'#101818');
    for(let i=0;i<13;i++){
      const x=i*21;
      stroke(x-77,130,x+8,-2,'#55605e',2.3);stroke(x-8,130,x+77,-2,'#374140',2);
      stroke(x,130,x+85,-2,'#535d5b',2.3);stroke(x-85,130,x,-2,'#384744',2);
    }
  });
  area('load',()=>{
    rect(0,0,256,128,'#373932');
    label('63 T',104,57,68,'#d8d3b9');
    rect(35,48,142,4,'#3d433b');
    rect(18,89,220,3,'#abaf9f');
    for(let i=0;i<3;i++)rect(188,23+18*i,36,9,'#aaa890');
    for(let x=26;x<222;x+=18)rect(x,98,8,8,'#abaf9f');
  });
  area('service',()=>{
    rect(0,0,256,128,'#404541');rect(14,16,228,98,'#b4afa2');rect(18,20,220,90,'#454e4e');
    label('4×4',127,68,86,'#ded8c1');
    rect(23,66,206,5,'#454e4e');
  });
  area('hazard',()=>{
    rect(0,0,256,128,'#d99538');
    for(let i=-1;i<5;i++)stroke(i*75,144,i*75+84,-14,'#222827',31);
    for(const y of [10,112])rect(0,y,256,5,'#534b38');
  });
  area('reflector',()=>{
    rect(0,0,256,128,'#3c4444');
    for(let i=0;i<4;i++)rect(i*64+5,11,54,106,i%2?'#e8e9db':'#c4582a');
    for(let y=16;y<117;y+=8)for(let x=8;x<252;x+=6)rect(x,y,3,4,'#161a1741');
  });
  area('vent',()=>{
    rect(0,0,256,128,'#161d20');
    for(let i=0;i<28;i++)stroke(i*11-16,0,i*11+18,128,'#444944',2);
    for(let j=0;j<7;j++)wash(3,j*18+4,250,11,[[0,'#b1bbb4'],[.35,'#6c7775'],[1,'#343939']]);
  });
  area('tread',()=>{
    rect(0,0,256,128,'#70777b');
    for(let j=-1;j<7;j++)for(let i=-1;i<12;i++){
      const x=24*i+11,y=20*j+12,d=(i+j)%2?-6:6;
      stroke(x-d,y-4,x+d,y+8,'#262825',8);stroke(x-d,y-7,x+d,y+5,'#b3b6aa',6);
      stroke(x-d,y-7,x+d,y+5,'#e1dfca',2);
    }
  });
  area('stencil',()=>{
    rect(0,0,256,128,'#353e38');
    label('22 41',125,46,65,'#eee6c9');rect(26,41,206,4,'#353e38');
    rect(13,79,230,3,'#bdb9aa');label('6.0    /    120',128,102,28,'#c3cebc');
  });
  area('caution',()=>{
    rect(0,0,256,128,'#262d2a');rect(14,14,228,100,'#d4aa56');
    g.fillStyle='#2a2e2d';g.beginPath();g.moveTo(34,97);g.lineTo(70,28);g.lineTo(108,97);g.closePath();g.fill();
    label('!',70,78,52,'#e5d393');
    for(let i=0;i<7;i++)rect(119,33+10*i,i===6?57:96,i===0?7:4,'#363935');
  });
  area('radio',()=>{
    rect(0,0,256,128,'#292e2c');
    for(let i=0;i<3;i++){
      const x=49+i*78;
      rect(x-35,14,71,36,'#b7b7a1');
      label(['МПа','А','В'][i],x,34,27,'#182324');
      for(let k=0;k<10;k++)rect(x-30+7*k,59,2,k%3?9:17,'#ddb777');
    }
    for(let i=0;i<3;i++)rect(25+i*77,90,50,13,i===1?'#9b6641':'#777d65');
  });
  area('fuses',()=>{
    rect(0,0,256,128,'#34423e');
    for(let y=0;y<3;y++)for(let x=0;x<7;x++){
      const px=16+33*x,py=16+35*y;
      rect(px,py,26,26,'#171c1a');rect(px+3,py+1,20,9,'#8f9b89');
      rect(px+7,py+12,13,8,x===5?'#b87953':'#dacbb1');
    }
  });
  area('mirror',()=>{
    wash(0,0,256,128,[[0,'#97aebd'],[.34,'#dde5e7'],[.43,'#758492'],[.6,'#485461'],[.63,'#b1c6cf'],[1,'#546473']]);
    for(let i=0;i<16;i++){
      const x=rnd()*258,h=16+21*rnd(),z=77+9*rnd();
      g.fillStyle=i%2?'#344553ac':'#50626bb9';
      for(let j=0;j<3;j++){
        const off=j*h*.219,w=10+6*j;
        g.beginPath();g.moveTo(x-w,z-h+off+h*.638);g.lineTo(x,z-h+off);g.lineTo(x+w,z-h+off+h*.638);g.fill();
      }
    }
    stroke(0,105,256,83,'#bdced1',5);
    wash(0,0,256,128,[[0,'#cdd9deb0'],[.17,'#dce8ed00'],[.88,'#51687810'],[1,'#b2c7cc97']],true);
    for(let i=0;i<350;i++)rect(rnd()*254,rnd()*28,1+rnd()*3,1+rnd()*2,'#f1f8f977');
  });
  area('leather',()=>{
    wash(0,0,256,128,[[0,'#2f2924'],[.04,'#886348'],[.14,'#684334'],[.7,'#573629'],[.96,'#744d37'],[1,'#302622']]);
    for(let x=8;x<246;x+=10)for(const y of [13,115])rect(x,y,7,2,'#ccaa85');
    for(let y=18;y<111;y+=9)for(const x of [11,244])rect(x,y,2,6,'#b69778');
    spray(0,0,256,128,1800,'#291d1923');
  });
  area('mud',()=>{
    wash(0,0,256,128,[[0,'#272b2a'],[.73,'#43413a'],[1,'#756c57']]);
    for(let i=0;i<980;i++){
      const x=256*rnd(),l=73*rnd()**4;stroke(x,127,x-6*rnd(),126-l,'#c9c2ac35',.2+4*rnd());
    }
  });
  area('snow',()=>{
    wash(0,0,256,128,[[0,'#e7f0f1'],[.7,'#d7dfdf'],[1,'#95a9b2']]);
    spray(0,0,256,128,3300,'#ffffff9a');spray(0,20,256,103,1000,'#58748b26');
  });
  area('crate',()=>{
    rect(0,0,256,128,'#c1af80');
    rect(10,10,236,108,'#403c30');rect(14,14,228,100,'#cab98c');
    for(let i=0;i<39;i++)rect(32+5*i,22,1+3*rnd(),39,'#302c29');
    label('03 - 17 / 40',128,89,37,'#302c29');
  });
  area('stack',()=>{
    rect(0,0,256,128,'#9e9d8d');
    for(let y=0;y<8;y++)for(let x=0;x<17;x++)rect(15*x+(y%2)*7,16*y,9,11,'#262d2d');
  });
  scrapes(0,512,1024,510,530,'#16191587','#dad9c43b');
  spray(0,0,1024,1024,46000,'#332c231c');spray(0,0,1024,1024,22000,'#fffde82c');
  const map=new T.CanvasTexture(image);
  map.name='Motorpool • service markings';map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  enamel=new T.MeshStandardMaterial({map,vertexColors:true,metalness:.22,roughness:.58});
  enamel.name='Motorpool • winter enamel';enamel.userData.motorStock=true;
  return enamel;
}
