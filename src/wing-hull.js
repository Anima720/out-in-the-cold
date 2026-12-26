import { THREE as T, smooth } from './core.js';
import { X, Y, LR, add, mid, sub, unit, ink, seal, rim, nickel } from './airframe-kit.js';
import { stencil27 } from './wing-kit.js';

const gray=0x70828e,pale=0xb9c8cc,dark=0x354651;
export const escorts=[[-137,-245,.968],[196,-484,1.249],[-232,155,.861],[226,-6,1.039]];

// Reference points are shared by the plating, cantilever supports and
// safety galleries so that the girders close back onto the tapered hull.
export function plate([z,l,r],s,y,width=1){
  const stem=z===-104?smooth((-y-4.895)/10.782):0;
  return [(s<0?l:r)*width*(1-.892*stem),y,z+.517*stem];
}
export function frame(a,c,s,u,y){
  const edge=st=>mid(plate(st,s,-3.15,.685),plate(st,s,-13.54,.574),(-y-3.15)/10.39);
  return mid(edge(a),edge(c),u);
}

export function hullDetails(b,outline,lamps){
  for(let i=1;i<outline.length;i++)for(const s of LR){
    const a=outline[i-1],c=outline[i],len=c[0]-a[0],n=Math.ceil(len/7.282);
    const p=(u,y,off=.079)=>add(frame(a,c,s,u,y),X,s*off);
    const dir=unit(sub(p(1,-5),p(0,-5))),yaw=Math.atan2(dir[0],dir[2]);
    const box=(u,y,off,w,h,d,color,key='coat')=>b.box(p(u,y,off),[w,h,d],color,key,[0,yaw,0]);
    // Welded strakes and scuppers below the overhang.
    for(const y of [-4.518,-8.026,-12.079]){
      b.tube(p(0,y),p(1,y),.045,dark,'coat',5);
    }
    for(let j=0;j<n;j++){
      const u=(j+.5)/n;
      b.tube(p(j/n,-3.321),p(j/n,-12.043),.046,gray,'coat',5);
      if(i===1){
        b.tube(p(u,-3.43,.261),p(u,-12.44,.33),.093,gray,'coat',6);
        if(j>0){
          box(u,-5.797,.331,.857,.682,2.087,seal);
          box(u,-5.859,.795,.139,.211,1.566,0x907859,'bridge');
          box(u,-5.511,.749,.653,.111,2.448,gray);
        }
      }else{
        box(u,-5.198,.116,.472,.849,4.493,0x21323d);
        for(const side of LR){
          const v=u+side*.971/len;
          box(v,-5.237,.375,.126,.342,1.351,j%4===0?0xad793f:0x466071,'bridge');
        }
        box(u,-5.651,.322,.89,.068,4.619,rim);
        box(u,-4.824,.446,.754,.099,4.643,gray);
        b.tube(p(u-2.113/len,-5.34,.768),p(u+2.113/len,-5.34,.768),.033,gray,'coat',4);
      }
      if(j%3!==1&&i!==1&&i!==3){
        box(u,-9.052,.148,.513,1.203,2.876,dark);
        box(u,-9.117,.426,.101,.71,2.442,ink);
        for(const side of LR)b.tube(p(u+side*.52/len,-9.462,.51),p(u+side*.52/len,-8.745,.51),.053,gray,'coat',5);
      }
    }
    if(i===2){
      const right=s<0?dir:dir.map(x=>-x);
      stencil27(b,p(.387,-9.01,1.196),right,Y,4.456,0xe7ede6);
      for(let m=0;m<=10;m++)box(.035,-8.409-.41*m,.219,.318,.09,m%5 ? .29 : .596,pale);
    }
    if(i===4||i===5){
      // Open hangar mouth with a raised roller door, sill and lift guides.
      const u=i===4?.36:.63,width=i===4?12.97:14.917;
      box(u,-6.738,.674,1.626,6.33,width+.827,seal);
      box(u,-6.875,1.508,.157,5.66,width,0x101c27);
      box(u,-3.883,1.613,.213,.391,width+.268,gray);
      for(let j=0;j<4;j++)box(u,-4.241-.23*j,1.628,.226,.161,width-.251,rim);
      for(const side of LR){
        const v=u+side*(width-.46)/len*.5;
        box(v,-6.863,1.611,.46,5.812,.47,gray);
        box(v,-6.873,1.862,.111,5.596,.224,dark);
        box(v,-6.623,1.931,.157,1.523,.084,0xffc899,'lit');
        const spot=p(v,-5.14,2.014);lamps.push([spot,4.875,0xffb164,.652]);
      }
      for(let j=-4;j<=4;j++){
        const v=u+j*width*.092/len;
        box(v,-5.517,1.624,.211,.136,.83,0xe99e4c,'bridge');
        box(v,-8.418,1.611,.27,1.923,.861,j%3?0x3c5664:0x655744);
        box(v,-9.804,2.923,.82,.179,1.14,j%2?seal:0xe3b24d);
      }
      box(u,-9.774,1.764,2.716,.351,width+.219,gray);
      b.tube(p(u-6/len,-8.991,3.02),p(u+6/len,-8.991,3.02),.048,pale,'coat',5);
      for(const side of LR){
        const v=u+5.947*side/len;
        b.tube(p(v,-9.824,3.009),p(v,-8.963,3.009),.06,pale,'coat',5);
        b.tube(p(v,-9.824,3.009),p(v,-11.785,.11),.167,gray,'coat',5);
      }
    }
  }
  for(const s of LR){
    b.tube([s*4.168,-.022,-104.37],[s*4.168,-4.326,-104.37],.042,gray,'coat',6);
    b.tube([s*4.747,-.022,-104.37],[s*4.747,-4.326,-104.37],.042,gray,'coat',6);
    for(let j=0;j<13;j++)b.box([s*4.443,-.184-.331*j,-104.367],[.601,.074,.118],nickel,'metal');
  }
}

// Perspective-correct cabin silhouettes, a light strip and a dark console
// break up the long windows. World coordinates keep the pattern stable.
const interior=`
  float h=bridgePos.y;
  float floorY=h>16.?17.51:h>12.?14.42:h>8.?9.87:6.6;
  float y=clamp((h-floorY)*.976,0.,1.);
  float x=bridgePos.x+bridgePos.z;
  float rib=abs(fract(.72*x+.126)-.5);
  float desk=(1.-smoothstep(.171,.211,y))*.727;
  float screen=smoothstep(.163,.263,y)*(1.-smoothstep(.341,.372,y))*smoothstep(.249,.279,rib);
  float head=length(vec2((fract(x*.317)-.5)*3.154,y-.537));
  float officer=(1.-smoothstep(.096,.116,head))+(1.-smoothstep(.076,.117,abs(fract(x*.317)-.5)))*(1.-smoothstep(.36,.449,y));
  float shade=(.369+.581*y)*(1.-desk)*(1.-.87*min(1.,officer))*(1.-.48*screen);
  shade*=.84+.16*sin(x*4.932)*sin(h*6.294);
  if(h>6.5&&h<19.36){
    diffuseColor.rgb*=shade;
    diffuseColor.rgb+=vec3(.21,.24,.26)*(1.-smoothstep(.009,.027,abs(y-.901)))*smoothstep(.076,.106,rib);
    diffuseColor.rgb+=vec3(.007,.069,.066)*screen;
  }
`;
export function cabinLights(kit){
  const m=kit.own(new T.MeshBasicMaterial({vertexColors:true}));
  m.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 bridgePos;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nbridgePos=position;');
    shader.fragmentShader='varying vec3 bridgePos;\n'+shader.fragmentShader.replace('#include <color_fragment>',
      '#include <color_fragment>\n'+interior);
  };
  m.customProgramCacheKey=()=> 'wing-bridge';
  return m;
}
