import { THREE as T, mulberry32 } from './core.js';
import { Builder,mat4 } from './geom.js';
import { block,beam,sign } from './industry.js';
import { snowLip } from './station-yard.js';
import { section,bindSections } from './station-sections.js';

const steel=0x626a6d,iron=0x373f45;

// Never round an opening to a multiple of the post spacing. One interval
// owns its fabric, its two end posts, its tension rail and the walk stop.
export function perimeterFence(b,cols,gaps){
  const corners=new Set();
  for(const [side,fixed] of [['n',-30],['s',26],['w',-30],['e',30]]){
    const along=side==='n'||side==='s',end=along?30:26;
    let a=-30;
    for(const [c,next] of [...gaps[side],[end,end]].sort((left,right)=>left[0]-right[0])){
      if(c>a){
        const n=Math.ceil((c-a)/3),mid=(a+c)/2;
        const yaw=along?0:Math.PI*.5,x=along?mid:fixed,z=along?fixed:mid;
        cols.push(along?[a,0,fixed-.05,c,2.42,fixed+.05,'metal','fence']:
          [fixed-.05,0,a,fixed+.05,2.42,c,'metal','fence']);
        const bays=cols.at(-1).bays=[];
        const width=(c-a)/n;
        for(let i=0;i<n;i++){
          const lo=a+width*i,hi=lo+width,u=(lo+hi)*.5;
          const px=along?u:fixed,pz=along?fixed:u;
          const bay={x:px,z:pz,lo,hi,along};
          const endBay=section(b,bay);
          const mesh=new T.PlaneGeometry(width,2.32,4,2);
          const uv=mesh.attributes.uv;
          for(let j=0;j<uv.count;j++)uv.setX(j,(uv.getX(j)+(along?i:n-1-i))*width/3);
          b.add(mesh,'fence',0xffffff,mat4(px,1.26,pz,0,yaw),0);
          block(b,px,2.383,pz,width,.05,.048,'steel',steel,yaw);
          block(b,px,.141,pz,width,.045,.037,'steel',iron,yaw);
          endBay();bays.push(bay);
        }
        for(let i=0;i<=n;i++){
          const edge=i===0||i===n,u=a+(c-a)*i/n;
          const atCorner=u===-30||u===end;
          const p=atCorner?u:i===0?a+.045:i===n?c-.045:u;
          const px=along?p:x,pz=along?z:p;
          if(atCorner){
            const k=px+','+pz;
            if(corners.has(k))continue;
            corners.add(k);
          }
          b.cyl(px,1.204,pz,.045,.049,2.43,'steel',steel,0,0,0,7);
          if(edge){
            b.cyl(px,2.42,pz,.061,.062,.053,'snow',0xffffff,0,0,0,7);
            for(const y of [.36,1.64,1.88])b.cyl(px,y,pz,.052,.052,.11,'pRust',0xffffff,0,0,0,7);
          }
        }
      }
      a=next;
    }
  }
  // Steel gates are folded against the sides, flush with the hinge posts.
  // The clear central lane remains ten metres across.
  for(const s of [-1,1]){
    const x=s*5.196;
    block(b,x,1.2,-31.55,.08,2.2,3,'steel',0x4e5458);
    cols.push([x-.04,.1,-33.05,x+.04,2.3,-30.05,'metal','gate']);
    for(const z of [-32.996,-30.1])block(b,x,1.2,z,.116,2.24,.097,'pGrey');
    for(const y of [.17,1.15,2.24])block(b,x,y,-31.55,.109,.068,2.95,'pGrey');
    for(const side of [-1,1])
      beam(b,[x+side*.053,.2,-32.97],[x+side*.053,2.24,-30.1],.038,.07,'steel',steel);
  }
}

// Jersey blocks by the two side approaches and the north service lane.
// The same dimensions drive the snow shadows and the cover reservations.
export const fieldworks=[
  [-20,-16.8,.86,2.68],[20,-8.65,.86,2.68],
  [-7.1,-21.2,2.68,.86],[6.7,-19.6,2.68,.86]
];
function blastBlocks(b,cols){
  const rock=new T.IcosahedronGeometry(1,0),noise=mulberry32(7711);
  for(const [x,z,w,d] of fieldworks){
    const across=w>d,a=across?0:Math.PI/2;
    const local=(u,y,v,l,h,t,key,c,tilt=0)=>
      b.boxC(x+(across?u:v),y,z+(across?v:-u),l,h,t,key,c,0,a,tilt,h>1?.033:0);
    cols.push([x-w/2,0,z-d/2,x+w/2,1.32,z+d/2,'concrete','fieldwork']);
    const finish=section(b,cols.at(-1).jersey={});
    // Sink the bevel into the snow. Collision starts at walkable grade.
    local(0,.622,0,2.68,1.344,.86,'concrete',0x958e82);
    snowLip(b,x,1.282,z,2.68,.86,a);
    for(const k of [-1,1]){
      local(k*.93,1.342,0,.198,.028,.028,'steel',iron);
      for(const i of [-1,1])local(k*.93+i*.087,1.319,0,.028,.054,.028,'steel',iron);
      local(0,.196,k*.432,2.59,.058,.018,'steel',0x49423c);
      for(const sign of [-1,1]){
        const u=sign*.99;
        if(sign===k*Math.sign(x)){
          local(u,.864,k*.432,.561,.419,.016,'steel',0x37332c);
          for(let j=-1;j<=1;j++)local(u+j*.159,.864,k*.443,.076,.363,.01,'hazard',0xffc45e,-.39*k);
        }
        local(u,1.147,k*.442,.317,.048,.025,'hazard',0xe4dfc7);
        for(const p of [-1,1])local(u+p*.19,.223,k*.452,.032,.046,.027,'steel',iron);
      }
    }
    finish();
    // Aggregate and bent rebar concealed inside the intact casting.
    // The newly exposed fracture has no layer of pristine snow.
    for(let j=0;j<37;j++){
      const big=j<10,s=big?.223:.06+noise()*.054;
      const u=big?(j-4.5)*.232:(noise()-.5)*2.32;
      const v=(noise()-.5)*(big?.257:.551),h=big?.114:.153+noise()*.037;
      const style=[0xd2ccbd,0xacaaa5,0x919090,0xe4d8c7,0xb7b9b8][j%5];
      b.add(rock,'aggregate',style,mat4(x+(across?u:v),h,z+(across?v:-u),
        .38*noise(),a+.47*noise(),.48*noise(),s,s*(.56+.22*noise()),s*1.23),2.8);
    }
    for(const sign of [-1,1]){
      local(sign*.92,.243,.096*sign,.028,.237,.027,'steel',0x713622,.263*sign);
      local(sign*.798,.324,.096*sign,.222,.029,.027,'steel',0x713622,.273*sign);
    }
  }
}

// Additional outbuildings belong to the night defense only. Batch the
// static shell by material, leave vehicle routes and the south depot clear.
export function watchPerimeter(mats,ground){
  const b=new Builder(),root=new T.Group(),cols=[];
  mats.aggregate??=new T.MeshStandardMaterial({map:mats.rock.map,normalMap:mats.rock.normalMap,
    vertexColors:true,roughness:.96,metalness:.018});
  root.name='Watch • maintenance yards';
  const rng=mulberry32(8914);
  blastBlocks(b,cols);
  function solid(x,z,w,d,base,top,key='concrete',mat='concrete'){
    block(b,x,(base+top)/2,z,w,top-base,d,key,0xffffff);
    cols.push([x-w/2,base,z-d/2,x+w/2,top,z+d/2,mat,'yard']);
  }
  function wall(x,z,w,along=true){
    const height=ground(x,z)+2.35,yaw=along?0:Math.PI/2;
    const panel=(u,y,len,h,d,key,tint)=>block(b,x+(along?u:0),y,z+(along?0:u),len,h,d,key,tint,yaw);
    solid(x,z,along?w:.32,along?.32:w,height-4,height);
    panel(0,height-.06,w+.07,.12,.41,'pGrey');
    panel(0,height+.054,w+.095,.123,.424,'snow');
    const n=Math.ceil(w/3);
    for(let i=0;i<=n;i++){
      const at=(i/n-.5)*(w-.19);
      panel(at,height-1.94,.187,4,.46,'concrete');
      panel(at,height+.099,.243,.102,.516,'snow');
      panel(at,height-.587,.19,.24,.477,'pRust');
    }
  }
  for(const s of [-1,1]){
    // Distinct silhouettes on the two sides of the approach. Both have
    // closed, recessed repair bays, steel shutters and a rooftop plant.
    const x=s*31.8,z=-36.8,front=z+3.2,base=ground(x,z);
    const roof=base+(s<0?7.95:8.65);
    solid(x,z,11.6,6.4,base-2,roof);
    solid(x,z,12.04,6.84,roof,roof+.26,'pGrey','metal');
    block(b,x,roof+.33,z,12.07,.152,6.88,'snow');
    for(const face of [-1,1]){
      const f=z+face*3.226;
      block(b,x,roof-2.482,f,11.62,.22,.078,'pRust');
      block(b,x,roof-1.339,f,10.67,1.318,.139,'steel',iron);
      for(let i=0;i<10;i++){
        const cx=x+(i-4.5)*1.059;
        block(b,cx,roof-1.328,f+face*.081,.979,1.153,.06,
          face===1&&(i===2||i===(s<0?7:8))?'pilot':'glass',0xffffff);
        block(b,cx,roof-1.32,f+face*.121,.041,1.18,.044,'pGrey');
      }
      block(b,x,roof-1.92,f+face*.108,10.82,.134,.193,'snow');
    }
    for(const k of [-1,1]){
      const bx=x+k*2.666;
      block(b,bx,base+2.068,front+.05,4.696,4.763,.105,'steel',iron);
      block(b,bx,base+2.063,front+.118,4.44,4.52,.093,s<0?'pGreen':'pGrey');
      for(let i=0;i<10;i++)
        block(b,bx,base+.21+i*.412,front+.175,4.41,.045,.049,'steel',steel);
      for(const edge of [-1,1]){
        block(b,bx+edge*2.29,base+2.119,front+.134,.116,4.637,.197,'pGrey');
        for(let j=0;j<3;j++)block(b,bx+edge*2.29,base+.39+.437*j,front+.241,.11,.182,.022,'pWhite');
      }
      block(b,bx,base+4.517,front+.223,4.93,.201,.553,'steel',iron);
      block(b,bx,base+4.68,front+.218,4.97,.137,.571,'snow');
      block(b,bx,base+4.375,front+.332,1.064,.101,.13,'light');
      block(b,x+k*5.74,roof-3.811,z,.194,7.62,6.528,'pGrey');
      for(let j=0;j<6;j++)block(b,x+k*5.859,roof-3.668,z+(j-2.5)*1.1,.13,7.54,.071,'steel',steel);
    }
    sign(root,[x,roof-2.884,front+.13],3.33,.72,s<0?'РЕМБАЗА   01':'РЕМБАЗА   02','',0,'#39484d','#ffdda3');
    const hx=x+s*2.55;
    solid(hx,z,4.57,3.46,roof+.24,roof+1.87,'pGrey','metal');
    for(let j=0;j<6;j++)block(b,hx,roof+.586+j*.181,z+1.762,4.11,.089,.13,'steel',iron);
    block(b,hx,roof+1.948,z,4.77,.176,3.64,'snow');
    for(let j=0;j<(s<0?2:1);j++){
      const tx=x-s*(3.17+j*1.27),h=2.5+rng()*1.69;
      b.cyl(tx,roof+h*.5,z,.356,.397,h,'steel',steel);
      b.cyl(tx,roof+h-.2,z,.38,.38,.381,'pRust',0xffffff);
      b.cyl(tx,roof+h,z,.421,.421,.084,'steel',iron);
    }
    wall(s*40.78,-34.21,6.36);
    wall(s*36.55,9.96,6.26,false);
    wall(s*18.91,31.42,17.18);
    wall(s*27.32,29.67,3.19,false);
  }
  bindSections(b,b.build(mats,root));
  return {root,cols};
}
