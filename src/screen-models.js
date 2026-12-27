// Shared low-poly exterior props for the two utility throws.
// One merged, vertex-painted mesh each. The rings form part of the silhouette.
import { THREE as T } from './core.js';
import { Builder } from './geom.js';

const cases=new Map();
export function screenModel(kind){
  if(cases.has(kind))return cases.get(kind);
  const smoke=kind==='smoke',b=new Builder(),ink=0x14191c;
  const line=smoke?0xd9ded9:0xe79d26;
  const sleeve=smoke?0x747a6f:0x343937;
  const ring=(y,r,h,c)=>b.cyl(0,y,0,r,r,h,'shell',c,0,0,0,16);
  if(smoke){
    ring(-.002,.034,.109,sleeve);
    ring(.028,.0344,.023,line);
    ring(-.033,.0344,.004,ink);
  }else{
    ring(-.002,.021,.11,ink);
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      b.boxC(.025*Math.sin(a),-.002,.025*Math.cos(a),.012,.105,.005,'shell',sleeve,0,a);
    }
    for(let i=-1;i<=1;i++)ring(i*.029,.028,.006,sleeve);
    ring(.035,.028,.008,line);ring(-.041,.028,.008,line);
  }
  for(const sign of [-1,1])ring(sign*.054,.035,.009,smoke?0x4a5354:0x89867b);
  ring(.061,.014,.009,ink);ring(.072,.011,.017,0x90877d);
  b.boxC(.012,.083,0,.056,.005,.014,'shell',0x505559);
  const geometry=b.geometry('shell');
  geometry.name='Thrown / '+kind;
  const model=[geometry,new T.MeshStandardMaterial({vertexColors:true,roughness:.58,metalness:.48})];
  cases.set(kind,model);
  return model;
}
