// One UV sheet shared by the carriages. Plates remain on their own car if the
// train breaks up. The larger lower cells are reserved for the driver's eyeline.
import { THREE as T } from './core.js';
import { mat4, canvasTex } from './geom.js';

const size=1024, cells=new Map();
const papers=[
  ['loco','ТЭМ2-2241','','#662c21'],['cab','2241','','#254238'],['rear','ТЭМ  2','2241','#374338'],
  ['ore2','КМ   03','ГРУЗ  63 Т','#613a28'],['ore4','КМ   05','ГРУЗ  63 Т','#613a28'],
  ['box3','СЕВЕР','ТРАНЗИТ  /  04','#594536'],['tarp3','СЕВЕР','ТРАНЗИТ  /  04','#374136'],
  ['box5','СЕВЕР','ТРАНЗИТ  /  06','#594536'],['tarp5','СЕВЕР','ТРАНЗИТ  /  06','#374136'],
  ['valve','ТОРМОЗ','','#6f3021'],['panel','ГЕНЕРАТОР','','#283731'],['volts','БАТАРЕЯ','','#283731'],
  ['cargo2','594 07 184','ТАРА   22,6 т','#543628'],['cargo4','594 07 262','ТАРА   22,6 т','#543628'],
  ['watch','ОСТОРОЖНО','ВЫСОКОЕ НАПРЯЖЕНИЕ','#722d1f'],
];
function enamel(g,x,y,w,h,text,sub,paint,rand){
  g.save();g.translate(x,y);
  g.fillStyle=paint;g.fillRect(0,0,w,h);
  g.strokeStyle='#ceb883';g.lineWidth=2;g.strokeRect(8,8,w-16,h-16);
  g.fillStyle='#f5e6c2';g.textAlign='center';g.textBaseline='middle';g.font='bold 50px Arial';
  g.fillText(text,w*.5,sub?h*.377:h*.526,w-48);
  if(sub){
    g.font='bold 21px monospace';g.fillText(sub,w*.5,h*.761,w-41);
  }
  for(let i=0;i<720;i++){
    g.fillStyle=rand()<.59?'rgba(18,12,7,.29)':'rgba(238,207,171,.13)';
    g.fillRect(rand()*(w-3),rand()*(h-1),rand()*3,rand()*1.5);
  }
  for(const px of [16,w-16])for(const py of [16,h-16]){
    g.fillStyle='#231f19';g.beginPath();g.arc(px,py,4.2,0,7);g.fill();
    g.fillStyle='#938a79';g.beginPath();g.arc(px-.3,py-.8,2.8,0,7);g.fill();
  }
  g.restore();
}
function route(g,x,y,w,h){
  g.save();g.translate(x,y);g.fillStyle='#d7ceb3';g.fillRect(0,0,w,h);
  g.fillStyle='#41372c';g.font='bold 22px monospace';g.fillText('МАРШРУТ  /  17',21,46);
  g.font='bold 14px monospace';
  for(let i=0;i<8;i++){
    g.fillStyle=i===5?'#9b3c23':'#41423f';
    g.fillRect(18,63+i*29,204,1);
    g.fillText('0'+(5+Math.floor(i/3))+':'+String(10+i%3*17),19,83+i*29);
    g.fillRect(91,77+i*29,51+Math.sin(5*i)*26,3);
    g.strokeStyle=g.fillStyle;g.lineWidth=2;
    g.beginPath();g.moveTo(171,65+i*29);g.lineTo(171,88+i*29);g.stroke();
    g.beginPath();g.arc(171,78+i*29,4.5,0,7);g.fill();
  }
  g.restore();
}
function gauge(g,x,y,unit,limit,red){
  g.save();g.translate(x+61,y+61);
  const face=g.createRadialGradient(-8,-10,8,0,0,65);
  face.addColorStop(0,'#fff4d7');face.addColorStop(.8,'#e8e2cf');face.addColorStop(1,'#90876b');
  g.fillStyle=face;g.beginPath();g.arc(0,0,61,0,7);g.fill();
  const angle=t=>(.815+1.37*t)*Math.PI;
  g.strokeStyle='#a33423';g.lineWidth=5;g.beginPath();g.arc(0,0,50,angle(red),angle(1));g.stroke();
  g.strokeStyle=g.fillStyle='#171c1e';g.font='bold 12px Arial';g.textAlign='center';g.textBaseline='middle';
  for(let i=0;i<=30;i++){
    const a=angle(i/30),u=Math.cos(a),v=Math.sin(a),r=i%5?47:42;
    g.lineWidth=i%5?1.25:2.8;g.beginPath();g.moveTo(r*u,r*v);g.lineTo(54*u,54*v);g.stroke();
    if(i%5===0)g.fillText(Math.round(limit*i/30),32*u,32*v,20);
  }
  g.font='bold 12px monospace';g.fillText(unit,0,31,55);g.restore();
}
export function trainPrint(){
  const map=canvasTex(size,size,(g,w,h,rand)=>{
    papers.forEach(([key,...content],i)=>{
      const rect=[i%3*340+6,Math.floor(i/3)*126+6,328,114];
      cells.set(key,rect);enamel(g,...rect,...content,rand);
    });
    const rear=[6,636,328,92];
    cells.set('tail',rear);enamel(g,...rear,'СЕВЕР  07','','#573428',rand);
    const strip=[350,636,376,75];cells.set('warning',strip);
    g.save();g.translate(strip[0],strip[1]);g.fillStyle='#d39739';g.fillRect(0,0,376,75);
    for(let i=0;i<6;i++){
      const t=9+i*61;
      g.fillStyle='#282923';g.beginPath();g.moveTo(t,75);g.lineTo(t+29,75);
      g.lineTo(t+55,0);g.lineTo(t+26,0);g.closePath();g.fill();
    }
    g.fillStyle='#352c2454';
    for(let i=0;i<724;i++)g.fillRect(rand()*372,rand()*72,rand()*4,rand()*3);
    g.restore();
    const schedule=[773,661,240,320];cells.set('route',schedule);route(g,...schedule);
    const formats=[['кгс/см²',12,.84],['кгс/см²',6,.76],['А',600,.86],['В',120,.83],['°C',120,.77],['кгс/см²',12,.9]];
    formats.forEach((f,i)=>{
      const x=i*128+3,y=736;
      cells.set('dial'+i,[x,y,122,122]);gauge(g,x,y,...f);
    });
  },{repeat:false,seed:2241});
  const m=new T.MeshStandardMaterial({map,roughness:.63,metalness:.04,envMapIntensity:.42});
  m.name='rolling stock print';return m;
}
export function plate(b,key,x,y,z,w,h,ry=0,rx=0,dial=false){
  const [u,v,s,t]=cells.get(key),g=dial?new T.CircleGeometry(.5,24):new T.PlaneGeometry();
  const uv=g.attributes.uv;
  for(let i=0;i<uv.count;i++){
    uv.setXY(i,(u+2+uv.getX(i)*(s-4))/size,1-(v+2+(1-uv.getY(i))*(t-4))/size);
  }
  b.add(g,'plates',0xffffff,mat4(x,y,z,rx,ry,0,w,h,1),0);
}
