// A single print run for the operations block: enamel signs, meter faces,
// packing lists and the paper chart. No extra DOM or live canvas uploads.
import { THREE as T } from './core.js';
import { canvasTex,mat4 } from './geom.js';
const paper='#d5cca6',ink='#242f31',rust='#8b392e',blue='#263e49',ivory='#eddba9';

function draw(c,w,h,r){
  const line=(pts,color,width=1)=>{
    c.strokeStyle=color;c.lineWidth=width;c.beginPath();
    for(const [u,v] of pts)c.lineTo(u,v);c.stroke();
  };
  const caption=(s,u,v,size,color=ink,length=343)=>{
    c.fillStyle=color;c.font='bold '+size+'px Arial,sans-serif';c.fillText(s,u,v,length);
  };
  function rect(x,y,s,t,color){c.fillStyle=color;c.fillRect(x,y,s,t);}
  function outline(x,y,s,t,color,b=1){c.strokeStyle=color;c.lineWidth=b;c.strokeRect(x,y,s,t);}
  function arc(x,y,radius,color,b=1,from=0,to=Math.PI*2){
    c.strokeStyle=color;c.lineWidth=b;c.beginPath();c.arc(x,y,radius,from,to);c.stroke();
  }
  for(let i=0;i<16;i++){
    c.save();c.translate(i%4*384+2,Math.floor(i/4)*256+2);
    c.beginPath();c.rect(0,0,380,252);c.clip();
    const tint=[blue,paper,'#145447',rust,'#deceb1','#273831',paper,'#c18538',
      '#244049','#d7cba2',blue,paper,'#b7b295',paper,'#2f3531','#c1beaa'][i];
    rect(0,0,380,252,tint);
    if(i===0||i===12){
      const dark=i===0,stroke=dark?'#7e9897':'#776c55',wire=dark?ivory:rust;
      const primary=dark?'#90bdc2':ink;
      for(let j=0;j<17;j++){
        const p=[];
        for(let a=0;a<55;a++)p.push([a*7,34+j*12+Math.sin(a*.129+j*.22)*24+Math.cos(a*.321)*9+r()*4]);
        line(p,stroke,j%5?.77:1.66);
      }
      for(let j=0;j<12;j++){
        line([[j*35,0],[j*35,252]],stroke,.78);
        line([[0,j*35],[380,j*35]],stroke,.78);
      }
      line([[21,251],[89,193],[147,192],[194,139],[194,104],[266,62],[379,62]],wire,3);
      line([[111,53],[147,92],[195,116],[261,129],[356,189]],primary,1.65);
      for(const [a,b] of [[147,192],[195,116],[265,62],[110,54],[308,166]]){
        arc(a,b,7,wire,2);rect(a-2,b-2,4,4,wire);
      }
      arc(195,116,59,wire,1.45);
      outline(8,8,364,236,primary,2);
      rect(17,16,143,24,tint);caption('УЗЕЛ СВЯЗИ   07',19,33,15,primary);
      rect(221,190,141,47,tint);caption('СЕВЕРНЫЙ  СЕКТОР',224,207,12,wire);
      caption('ЛИНИЯ   14',224,232,20,primary);
    }else if(i===2){
      rect(114,81,152,48,ivory);rect(166,29,48,152,ivory);
      caption('МЕДПУНКТ',58,226,43,ivory);
      outline(9,9,362,234,ivory,4);
    }else if(i===3||i===14){
      caption(i===3?'АРСЕНАЛ':'СЛУЖЕБНОЕ',21,103,77,ivory);
      rect(19,124,344,6,ivory);
      caption(i===3?'БОЕПРИПАСЫ':'ПОМЕЩЕНИЕ',18,199,56,ivory);
      outline(6,6,368,240,ivory,5);
    }else if(i===1||i===4||i===11||i===13){
      caption(i===13?'ОСМОТР':i===1?'ЖУРНАЛ  СВЯЗИ':i===4?'ПОСТ  № 07':'ПОЗЫВНЫЕ',21,28,18);
      rect(21,37,335,3,ink);
      for(let j=0;j<11;j++){
        rect(22,52+j*16,334,1,'#77694e');
        caption('0'+(4+j%3)+'  '+(j+12),28,63+j*16,10);
        for(let k=0;k<3;k++){
          const x=109+k*83;
          rect(x,56+j*16,28+r()*46,1.3,ink);
          if(r()<.6)rect(x,60+j*16,16+r()*44,2.7,'#4a5562');
        }
      }
      for(const x of [22,99,184,268,356])rect(x,53,1,161,ink);
      c.translate(251,194);c.rotate(-.21);c.globalAlpha=.71;
      outline(-41,-18,119,37,rust,2);caption('ПРИНЯТО',-29,7,19,rust);
    }else if(i===5){
      caption('ДЕЖУРСТВО',21,37,26,'#d6dbc4');
      caption('СМЕНА  03',241,34,17,'#e6ba68');
      const t=['03  00','04  46','05  12','06  07','06  12','07  28'];
      const names=['РЛС','ШТРЕК  14','ПОДЪЁМ','СТАНЦИЯ','МОСТ','РЕЗЕРВ'];
      for(let j=0;j<6;j++){
        rect(21,49+29*j,338,1.1,'#99a185');
        caption(t[j],23,72+j*29,17,ivory);
        caption(names[j],117,72+j*29,17,'#d6decb');
        if(j<2)rect(112,66+j*29,114+r()*34,2.37,'#b95842');
        rect(294,61+j*29,26+r()*38,2.37,'#bac9ba');
      }
    }else if(i===6){
      caption('КП  /  07',21,69,56);
      caption('ИНВ.    4713–Б',23,135,41);
      for(let j=0;j<52;j++)rect(24+j*6.39,167,1+r()*4.2,61,ink);
      outline(10,11,360,230,ink,4);
    }else if(i===7){
      line([[189,19],[275,156],[104,156],[189,19]],ink,8);
      c.beginPath();for(const [u,v] of [[197,43],[157,99],[187,89],[168,138],[221,77],[198,84],[216,43]])c.lineTo(u,v);
      c.fillStyle=ink;c.fill();caption('ВЫСОКОЕ НАПРЯЖЕНИЕ',19,221,37);
    }else if(i===9){
      arc(190,234,187,ink,3,3.905,5.519);
      for(let j=0;j<41;j++){
        const a=.795*(j/20-1);
        const point=k=>[190+Math.sin(a)*k,234-Math.cos(a)*k];
        line([point(j%5?172:158),point(184)],j>34?rust:ink,j%5?1.4:3);
        if(!(j%10))caption(''+j,...point(143),15);
      }
      caption('кВ',181,148,27);caption('01 · 527',21,227,17);
      line([[192,229],[132,74]],rust,4);arc(192,229,11,ink,7);
    }else{
      caption(i===8?'СВЯЗЬ    /   УКВ':i===10?'АНТЕННА':'ТЕХНИЧЕСКИЙ  ПАСПОРТ',22,33,19,i===15?ink:ivory);
      for(let j=0;j<6;j++){
        const t=i===15?ink:'#c5cebd';
        line([[25,57+j*31],[141,57+j*31],[200,84+j*31],[349,84+j*31]],t,1.7);
        for(let k=0;k<4;k++)rect(k*75+39,51+j*31+(k>1?27:0),30,12,t);
      }
    }
    c.restore();
  }
  for(let j=0;j<19000;j++){
    c.fillStyle=r()>.5?'#38261929':'#f9dfb322';
    c.fillRect(w*r(),h*r(),.6+r()**3*13,.5+2*r());
  }
}

export function markings(b,materials){
  const map=canvasTex(1536,1024,draw,{seed:3037,repeat:false});
  const mat=materials.relayPrint=new T.MeshStandardMaterial({map,roughness:.865,envMapIntensity:.33});
  mat.name='Station / shift archive';
  return (id,x,y,z,w,h,ry=0,rx=0,rz=0)=>{
    const g=new T.PlaneGeometry(w,h),uv=g.attributes.uv;
    for(let i=0;i<4;i++)uv.setXY(i,(384*(id%4)+6+372*uv.getX(i))/1536,
      1-(256*Math.floor(id/4)+6+244*(1-uv.getY(i)))/1024);
    b.add(g,'relayPrint',0xffffff,mat4(x,y,z,rx,ry,rz),0);
  };
}
