// North Line · the rescue circuit above the washed-out viaduct.
// s is distance north (-Z), x is east. Station positions are at the controls,
// except for start (feet) and dish (the focus of the distant reflector).
import { THREE, G, V3, clamp, smooth, lerp, mulberry32 } from './core.js';
import { Builder, mat4, canvasTex, TEX } from './geom.js';
import { M } from './mats.js';
import { beam, block, cable } from './industry.js';
import { W } from './world.js';
import { addBox } from './physics.js';
import { treeMeshes } from './trees.js';

const H = Math.PI / 2, TAU = Math.PI * 2;
const sides = [-1,1], S = {};
const rust = 0xa4422b, safety = 0xe4642d, ivory = 0xe8dcb3, green = 0x476054;
const oxide = 0x754838, slate = 0x465462, dark = 0x252d33, ink = 0x111a22, snow = 0xf2f7ff;
const axis = V3(0,1,0);
const range = (a,b) => a+(b-a)*S.rnd();
const ramp = (a,b,x) => smooth((x-a)/(b-a));

// A smooth trail with shelves for the truck, instruments and landing lights.
// Geometry, foot placement, trunks and the boards all sample this same curve.
const route = [
  [-32,-8,-3],[-13,-1.3,0],[-4,0,0],[4,0,0],[8,1.8,.26],[19,7.3,3.87],
  [24,8.75,4.28],[28,8.9,4.28],[33,7.3,4.47],[42,.7,6.19],[47,-3.1,6.82],
  [57,-9.1,10.09],[60,-9.56,10.28],[65,-9.6,10.28],[74,-13.4,11.05],
  [83,-12.6,14.96],[88,-10.3,15.71],[94,-9.7,15.71],[102,-5.1,18.19],
  [110,-.7,20.48],[115,1.48,21.21],[119,1.75,21.21],[124,3.4,21.37],
  [136,7.57,25.85],[141,7.86,26.32],[146,7.8,26.32],[154,4.3,27.34],
  [164,-2.15,30.47],[166,-2.85,30.59],[170,-3.14,30.59],[176,-4.33,31.19],
  [187,-7.33,34.5],[190,-7.59,34.75],[198,-7.61,34.75],[205,-6.4,32.9],
  [221,-10,8],[246,-12,-31]
];
const gradients=route.map((p,i)=>{
  const a=route[i-1]||p,c=route[i+1]||p;
  return [0,1,2].map(j=>(p[j]-a[j])*(c[j]-p[j])<=0?0:(c[j]-a[j])/(c[0]-a[0]));
});
function interval(s){
  let lo=0,hi=route.length-1;
  while(hi-lo>1){const k=lo+hi>>1;if(route[k][0]>s)hi=k;else lo=k;}
  return lo;
}
function curve(s,j,i=interval(s)){
  const a=route[i],b=route[i+1],ds=b[0]-a[0],t=clamp((s-a[0])/ds,0,1),u=1-t;
  return lerp(a[j],b[j],t*t*(3-2*t))+t*u*ds*(u*gradients[i][j]-t*gradients[i+1][j]);
}
const track = s=>curve(s,1);
const level = s=>curve(s,2);

export function floorRidge(x,z) {
  const s=-z,i=interval(s),u=x-curve(s,1,i),d=Math.abs(u),y=curve(s,2,i);
  if(d<2.25)return y;
  const bank=ramp(2.25,7.2,d),out=ramp(7,22,d);
  const drift=.35+.36*Math.sin(s*.48+u*.13)+.21*Math.sin(x*.93-s*.17)
    +.17*Math.cos(s*1.6+x*.42)+.095*Math.sin(2.7*x+1.17*s);
  if(u<0){
    const west=(.83+.29*Math.sin(s*.069)+.21*Math.sin(s*.21)+.13*Math.cos(s*.7));
    return y+drift*bank*(1+3*out)+west*(ramp(4.3,13,d)*4.9+out*5.8)
      +ramp(16,61,d)*(15+12*Math.sin(s*.097+u*.074)+8*Math.cos(s*.25-u*.41));
  }
  // The east face falls away under the safety rope. The river lies below
  // both survey decks and is visible through a break between the crags.
  return lerp(y+bank*(drift-.39),-46,ramp(6.6,48+4*Math.sin(s*.08),d))
    +out*(4*Math.sin(.38*s+.24*u)+1.7*Math.sin(s*.89)+1.4*Math.sin(.28*u-s*.61));
}
const station=(x,s,h=1.12)=>V3(x,floorRidge(x,-s)+h,-s);
export const RIDGE={
  start:station(0,-2.8,0),surveyA:station(10.3,26),surveyB:station(-8,62),
  mast:station(-11.4,91),beacons:[station(3.2,117),station(9.5,143),station(-1.4,168)],
  radio:station(-6,193,1.17),dish:V3(129,48,-117)
};

function mesh(parent,g,m,receive=true){
  const o=new THREE.Mesh(g,m);
  o.receiveShadow=receive;
  parent.add(o);
  return o;
}
function surface(pos,uv,idx,col){
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  if(uv)g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  if(col)g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
  g.setIndex(idx);g.computeVertexNormals();
  return g;
}
function ground(){
  const pos=[],uv=[],idx=[],col=[],across=[];
  for(const v of [0,.55,1.1,1.68,2.25,2.88,3.55,4.35,5.25,6.2,7.2,8.4,10,12,14,17,21,26,32,40,52,69,90,122]){
    if(v)across.unshift(-v);
    across.push(v);
  }
  const n=across.length;
  for(let s=-36;s<=252;s+=.64){
    const x0=track(s);
    for(let i=0;i<n;i++){
      const d=across[i],x=x0+d,y=floorRidge(x,-s),p=pos.length/3;
      const wear=(1-ramp(.35,2.1,Math.abs(d)))*(.1+.07*Math.sin(.88*s+.32*x));
      const v=.94+.06*Math.cos(s*.32-x*.61)+.046*Math.cos(s*1.84+x*.76)-wear;
      pos.push(x,y,-s);uv.push(x/6,-s/6);col.push(v*(1-wear*.4),v,v+.028);
      if(p>=n&&i)idx.push(p-n-1,p-n,p,p-n-1,p,p-1);
    }
  }
  const mat=M.snow.clone();
  mat.vertexColors=true;
  mat.onBeforeCompile=sh=>{
    sh.uniforms.bedrock={value:M.rock.map};
    sh.fragmentShader='uniform sampler2D bedrock;\n'+sh.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec3 ridgeP=cameraPosition+(vec4(-vViewPosition,0.)*viewMatrix).xyz;
      vec3 ridgeN=(vec4(normalize(vNormal),0.)*viewMatrix).xyz;
      vec3 stone=texture2D(bedrock,ridgeP.zy*vec2(.113,.15)+ridgeP.x*.064).rgb;
      float ledge=1.-smoothstep(.47,.83,ridgeN.y+stone.r*.73);
      diffuseColor.rgb=mix(diffuseColor.rgb,stone*vec3(.79,.87,.98),ledge);
    `);
  };
  S.ground=mat;
  mesh(S.root,surface(pos,uv,idx,col),mat);
}

// Two real, offset mountain chains. Fan-shaped erosion channels meet at each
// crest. Light catches the east faces above the lower, fog-filled hanging valley.
function skyline(){
  const pos=[],idx=[],uv=[];
  for(let ring=0;ring<2;ring++){
    const N=ring?600:476,rows=ring?14:22;
    const bands=[9,21,44,95,191,371].map(n=>Array.from({length:n},()=>range(-1,1)));
    const noise=(j,a)=>{
      const b=bands[j],f=(a/TAU+2)*b.length,i=Math.floor(f);
      return lerp(b[i%b.length],b[(i+1)%b.length],f-i);
    };
    for(let j=0;j<=rows;j++){
      const t=j/rows,q=1-t;
      for(let i=0;i<=N;i++){
        const a=i/N*TAU,p=pos.length/3;
        const w=a+q*(.081*Math.sin(3*a+t)+.019*Math.sin(18*a+2*t)+.011*Math.sin(36*a+5*t));
        const folds=noise(2,w)*.43+noise(3,w)*.27+noise(4,w)*.18+noise(5,w)*.12;
        const peak=1.03+.29*Math.cos(w*5.0+2.07)+.31*noise(0,w)+.23*noise(1,w)+folds*.51;
        const pass=1-.52*Math.max(0,Math.sin(w))**4;
        const r=(ring?730:318)*(1-.46*q)+26*folds+19*noise(0,w)+24*Math.cos(w*3.0);
        const h=(ring?236:121)*peak*(ring?1:pass);
        const y=(h+61)*Math.pow(t,1.34)-61+q*folds*52;
        pos.push(r*Math.sin(a),y,-92-r*Math.cos(a));uv.push(i/N*57,y*.054);
        if(j&&i)idx.push(p-N-2,p-N-1,p,p-N-2,p,p-1);
      }
    }
  }
  const m=new THREE.ShaderMaterial({
    uniforms:{rock:{value:M.rock.map},haze:{value:W.fogColor},sun:{value:W.sunDir}},
    vertexShader:`varying vec3 P,N;varying vec2 T;
      void main(){P=position;N=normal;T=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform vec3 haze,sun;uniform sampler2D rock;
      varying vec3 P,N;varying vec2 T;
      void main(){
        vec3 n=normalize(N);float sunlit=max(dot(n,sun),0.);
        float r=texture2D(rock,T).r;
        float snow=smoothstep(.46,.79,n.y+.21*smoothstep(36.,142.,P.y)+.76*r);
        vec3 c=mix(vec3(.056,.077,.105)+.21*r,vec3(.35,.447,.57)+r*.6,snow);
        c+=vec3(1.,.76,.49)*sunlit*(.24+.68*snow);
        float aerial=mix(.62,.32,smoothstep(235.,615.,length(P-cameraPosition)));
        float mist=smoothstep(-18.,92.,P.y);
        gl_FragColor=vec4(mix(haze,c,aerial*mist),1.);
      }`
  });
  mesh(S.root,surface(pos,uv,idx),m,false);
}

// Reuse the same paint, timber and rock maps across all static batches.
// The control surfaces and other small details are local to each station.
function collide(x,y,z,w,h,d,mat='metal',tag=''){
  S.boxes.push([x-w*.5,y-h*.5,z-d*.5,x+w*.5,y+h*.5,z+d*.5,mat,tag]);
}
function complete(b,parent=S.root,cast=true){
  return b.build(S.mats,parent,{cast});
}
function detail(b,s,r=55){
  const obj=new THREE.Group();
  complete(b,obj);
  S.root.add(obj);
  S.detail.push({obj,s,r});
}
function panel(b,x,y,z,w,h,d,c=slate,rx=0,ry=0,rz=0){
  b.add(S.cube,'coat',c,mat4(x,y,z,rx,ry,rz,w,h,d));
}
function cap(b,x,y,z,w,h,d,rx=0,ry=0,rz=0){
  b.add(S.cube,'snow',snow,mat4(x,y,z,rx,ry,rz,w,h,d));
}
const strut=(b,p,q,r,c=slate,t=r)=>beam(b,p,q,r,t,'coat',c);
const timber=(b,x,y,z,w,h,d,tint=0xffffff,ry=0)=>block(b,x,y,z,w,h,d,'plank',tint,ry);
const rod=(b,x,y,z,r,h,c=slate,rx=0,rz=0,n=10)=>b.cyl(x,y,z,r,r,h,'coat',c,rx,0,rz,n);
function pipe(b,p,q,r,c=slate){
  const a=V3(...p),d=V3(...q).sub(a),scale=V3(r,d.length(),r);
  const mid=a.addScaledVector(d,.5);
  b.add(S.tube,'coat',c,new THREE.Matrix4().compose(mid,
    new THREE.Quaternion().setFromUnitVectors(axis,d.normalize()),scale));
}
function loop(b,x,y,z,r,t,c=slate,rx=0,ry=0,n=14){
  b.add(new THREE.TorusGeometry(r,t,5,n),'coat',c,mat4(x,y,z,rx,ry));
}
function rope(b,a,d,sag,r=.023,c=dark,n=8){
  let last=a;
  for(let i=1;i<=n;i++){
    const t=i/n,q=[lerp(a[0],d[0],t),lerp(a[1],d[1],t)-sag*4*t*(1-t),lerp(a[2],d[2],t)];
    strut(b,last,q,r,c);last=q;
  }
}

// Ring sections give the outcrops a broken top plane and a lipped snow cap.
// Their collision proxies only cover the solid centre of accessible rocks.
function rock(b,x,y,z,rx,h,rz,near=false){
  const n=6+Math.floor(S.rnd()*4),a0=range(0,TAU),rim=[];
  const shear=range(-.47,.47),lean=range(-.19,.19);
  for(let i=0;i<n;i++){
    const a=a0+i*TAU/n+range(-.12,.12),r=range(.77,1.17);
    rim.push([rx*Math.cos(a)*r,rz*Math.sin(a)*r,h*range(-.11,.11)]);
  }
  function layer(rows,key,color){
    const p=[],idx=[];
    for(const [k,r,t] of rows){
      const base=p.length/3;
      for(let i=0;i<n;i++){
        const v=rim[i],u=v[0]*r,vz=v[1]*r;
        p.push(x+u+rx*k*shear,y+h*k+t*v[2]+u*lean,z+vz+rz*k*lean*.5);
        if(base){
          const a=base+i,c=base+(i+1)%n;
          idx.push(a-n,a,c,c,c-n,a-n);
        }
      }
    }
    const g=surface(p,null,idx).toNonIndexed();g.computeVertexNormals();
    b.add(g,key,color,null,key==='rock'?.27:.17);
  }
  layer([[-.55,1.09,0],[.46,1,.83],[.81,.86,1],[.98,.61,.55]],'rock',range(.3,1)<.58?0xc2c7ca:0x929aa5);
  layer([[.74,.88,1],[.9,.856,.87],[1,.67,.59],[1.06,0,0]],'snow',snow);
  if(near)collide(x+.2*rx*shear,y+.2*h,z,rx*1.49,h*1.32,rz*1.47,'rock');
}
function timberline(b){
  const trees=[[],[],[]];
  let count=0;
  const fir=(x,z,h,y=floorRidge(x,z))=>{
    const q=new THREE.Quaternion().setFromEuler(new THREE.Euler(.027,range(0,TAU),-.042));
    trees[count++%3].push(new THREE.Matrix4().compose(V3(x,y-.38,z),q,V3(h,h,h)));
  };
  // Large framing trees stand off the path. The survey bearings and the line
  // of sight back from the summit are left open over the river.
  for(const [s,d,h] of [[-3,5,.8],[6,-5.7,.96],[14,-5.3,.63],[21,-6.1,1.31],[31,-4.8,.93],
    [36,-5.8,1.26],[40,5.6,.81],[44,-4.9,.63],[58,-5.8,1.05],[69,5.7,.79],
    [75,-5.5,1.15],[80,-5,.89],[94,5.5,.67],[98,-5.6,1.04],[109,-5.8,.94],
    [124,-6.1,.94],[135,-5.8,.7],[155,-5.7,.59],[159,-4.8,.56],[175,-5.1,.52]]){
    const x=track(s)+d,y=floorRidge(x,-s);
    fir(x,-s,h);collide(x,y+2.05,-s,h*.46,5,h*.46,'wood');
  }
  for(let i=0;i<315;i++){
    const s=range(-24,225),u=range(0,1),d=i%3===0?range(15,42):-9-u*u*74;
    if(s>113&&Math.abs(d)<16&&S.rnd()<.76)continue;
    const x=track(s)+d;
    fir(x,-s,range(.51,1.3)*(1-.43*ramp(117,181,s)));
  }
  for(let i=0;i<119;i++){
    const s=range(-26,225),d=i%4===0?range(9.5,23):range(-32,-9.6),x=track(s)+d;
    const r=range(1.25,5.7);
    rock(b,x,floorRidge(x,-s)-.71,-s,r,range(1,1.88)*r,r*range(.64,1.7));
  }
  for(const [s,d,w,h,l] of [[5,5.3,1.37,1,1.6],[11,-4.9,2.45,2.8,2.7],[15,-5.3,3.1,4.5,2.1],
    [18,-4.1,1.26,1.26,1.7],[23,-4.6,1.88,1.65,2.1],[32,4.5,1.53,2.3,1.99],
    [34,-4.7,2.3,1.1,1.98],[40,-5.2,2.77,4.26,3.3],[45,-4.25,1.81,2.07,3.3],
    [48,4.3,1.8,1.55,2.4],[52,-4.8,2.1,3.5,3.63],[56,-5.5,2.8,1.42,3.1],
    [64,-4.54,2.36,1.67,2.4],[68,-5.25,2.8,3.18,3.7],[71,4.43,1.77,2.1,2.31],
    [76,4.6,1.72,1.42,3.8],[79,-4.8,1.72,2.4,2.1],[83,-5.5,2.6,3.4,2],
    [86,4.79,2.08,1.64,2.4],[100,4.4,2.14,2.6,2.4],[101,-4.95,2.46,1.24,3.47],
    [108,5.2,2.64,1.93,2.98],[114,-4.45,2.31,2.91,2.14],[119,-4.85,2,1.36,3.2],
    [123,5.2,2.11,1.65,1.76],[129,-4.85,2.81,3.55,2.9],[133,-5.42,3.1,4.82,3.7],
    [138,4.87,2.1,.92,2.37],[144,-5.89,2.7,2.13,1.67],[150,4.41,1.64,1.63,2.1],
    [155,5.23,2.45,1.47,2.9],[162,-4.7,2.25,2.44,3.81],[170,-4.85,2.72,1.56,2.77],
    [174,5.39,1.8,.94,1.8],[176,-5.1,2.51,3.4,3.4],[182,-4.31,2.1,1.47,2.4],
    [185,4.9,2.12,1.32,2.45],[198,5.7,2.5,1.79,3.1],[201,-5.81,2.96,2,2.91]]){
    const x=track(s)+d;
    rock(b,x,floorRidge(x,-s)-.24,-s,w,h,l,true);
  }
  for(let i=0;i<156;i++){
    const s=range(9,202),x=track(s)+sides[i%2]*range(2.62,6.6),r=range(.12,.55);
    rock(b,x,floorRidge(x,-s)-r*.21,-s,r,r*range(.6,1.12),r*range(.62,1.68));
  }
  for(let i=0;i<205;i++){
    const s=range(-26,227),x=range(48,179),y=valleyY(x,s);
    if(y< -40.7||Math.abs(s-117)<18||Math.abs(x-74)<6)continue;
    fir(x,-s,range(.64,1.42),y);
  }
  S.forest=treeMeshes(trees);
  S.root.add(S.forest);
}

// The viaduct spans a river cut through the rock below the two survey points.
// A second shelf rises east of the ravine and carries the listening station.
function valleyY(x,s){
  const a=x-129,b=s-117,d=Math.hypot(a,b*1.04);
  const bridge=ramp(33,62,x)*(1-ramp(87,113,x))*ramp(42,71,Math.abs(s-74));
  const station=1-ramp(14,57,d);
  const gullies=5.3*Math.sin(.13*x+.08*s)+2.1*Math.cos(.32*s)+3.4*Math.sin(.46*x);
  const face=74.3*station+gullies*ramp(8,23,d)*ramp(65,30,d);
  const rangeY=ramp(110,223,x)*(74+22*Math.cos(s*.054)+14*Math.sin(s*.087-x*.11)+gullies);
  return -42.3+Math.max(bridge*(33.2+gullies*(1-ramp(9,3,Math.abs(x-74)))),face,rangeY);
}
function valley(b){
  const pos=[],uv=[],idx=[],col=[];
  const N=84;
  for(let s=-90;s<=315;s+=2.8){
    for(let i=0;i<=N;i++){
      const x=21+i*2.8,y=valleyY(x,s),p=pos.length/3;
      const stone=ramp(-38,-23,y)*(1-ramp(-21,-6,y));
      const v=.89+.11*Math.sin(s*.7+.09*x)-stone*.54;
      pos.push(x,y,-s);uv.push(x*.071,-s*.071);col.push(.85*v,.93*v,v);
      if(p>N&&i)idx.push(p-N-2,p-N-1,p,p-N-2,p,p-1);
    }
  }
  mesh(S.root,surface(pos,uv,idx,col),S.ground,false);
  const river=new THREE.PlaneGeometry(101,142);
  river.rotateX(-H);river.translate(74,-41.7,-75);
  b.add(river,'ice',snow,null,.067);
  for(let i=0;i<36;i++){
    const x=range(43,114),s=range(26,126);
    if(valleyY(x,s)>-41.7)continue;
    cap(b,x,-41.68,-s,range(1,9),.09,range(1,3),0,range(-1.4,1.4));
  }
  for(let i=0;i<42;i++){
    const a=range(-2.96,-.4),r=range(16,42),x=129+Math.sin(a)*r,z=-117-Math.cos(a)*r;
    rock(b,x,valleyY(x,-z)-1,z,range(3,9),range(3,12),range(4,9));
  }
}
function viaduct(b){
  const x=74,y=-8.7;
  for(const s of [8,33,58,103,128,153]){
    const h=y+43;
    b.cyl(x,y-h/2-2,-s,2.24,3.75,h,'concrete',snow,0,0,0,8);
    for(const a of sides)strut(b,[x,y-9.5,-s],[x+3.8*a,y-2.3,-s],1.6,slate,1.9);
    panel(b,x,y-2.6,-s,11.5,1.8,4.8,slate);
    cap(b,x,y-1.62,-s,11.7,.28,4.9);
  }
  function span(a,d,drop){
    const len=d-a,k=drop/len,fy=s=>y-k*(s-a);
    const angle=-Math.atan(k);
    panel(b,x,y-drop*.5,-(a+d)*.5,9.2,1.16,Math.hypot(len,drop),dark,angle);
    cap(b,x,y+.77-drop*.5,-(a+d)*.5,9.25,.47,Math.hypot(len,drop),angle);
    const n=Math.round(Math.abs(len)/6);
    for(const sign of sides){
      const xx=x+4.15*sign;
      strut(b,[xx,y+7.24,-a],[xx,y+7.24-drop,-d],.51,rust,.54);
      strut(b,[xx,y-.9,-a],[xx,y-.9-drop,-d],.72,oxide,.94);
      strut(b,[x+.85*sign,y+1.1,-a],[x+.85*sign,y+1.1-drop,-d],.18,ink);
      for(let j=0;j<=n;j++){
        const s=lerp(a,d,j/n),py=fy(s);
        panel(b,xx,py+3.57,-s,.43,7.4,.49,oxide);
        if(j===n)break;
        const ns=lerp(a,d,(j+1)/n),t=j%2===0?0:7.19;
        strut(b,[xx,py+t,-s],[xx,fy(ns)+7.19-t,-ns],.36,rust,.54);
        if(sign>0){
          panel(b,x,py+7.19,-s,8.41,.38,.39,oxide);
          strut(b,[x-4.1,py+7.19,-s],[x+4.1,fy(ns)+7.19,-ns],.18,rust);
        }
      }
    }
  }
  span(0,58,0);span(58,70,17.3);span(174,103,0);span(103,91,4.4);
  for(const side of sides){
    const a=x+4.2*side;
    strut(b,[a,y-17,-70],[a+1.6,y-22,-75],.49,rust);
    strut(b,[a,y+2.5,-91],[a-.5,y+1.2,-86],.45,rust);
    strut(b,[a,y-4.8,-91],[a+1,y-9.3,-82],.53,oxide);
    rope(b,[a,y-15,-70],[a,y-4,-91],15,.094,dark,14);
    for(let j=0;j<5;j++){
      const s=range(71,95),xx=x+range(-3,7);
      panel(b,xx,-40.6,-s,1.7,1.2,range(6,13),oxide,range(-.77,.52),range(-.95,.8));
    }
  }
  for(const s of [49,36,23]){
    const c=s===36?0x46645b:rust;
    panel(b,x,y+2.88,-s,3.45,3.2,12.32,c);
    cap(b,x,y+4.56,-s,3.61,.35,12.4);
    for(let j=-5;j<6;j+=1.8)panel(b,x-1.78,y+2.97,-s+j,.14,3.19,.16,oxide);
  }
}
function reflector(b){
  const {x,y,z}=RIDGE.dish;
  const n=V3(-.31,.52,.8).normalize(),u=V3(n.z,0,-n.x).normalize(),v=V3().crossVectors(n,u);
  const R=15.3,N=36;
  function point(r,i,h=0){
    const a=i*TAU/N;
    return RIDGE.dish.clone().addScaledVector(u,r*Math.cos(a)).addScaledVector(v,r*Math.sin(a))
      .addScaledVector(n,h+5.4*(r/R)**2).toArray();
  }
  const focus=point(0,0,12.6),mount=[x,37.2,z];
  panel(b,x,34,z,18.2,4.9,12.8,slate);
  cap(b,x,36.6,z,18.6,.44,13.2);
  rod(b,x,37.28,z,5.7,1.33,dark,0,0,18);
  for(const d of sides){
    strut(b,[x+3.7*d,37.4,z],[x+2.4*d,y,z],1.3,rust,1.5);
    strut(b,[x+3.7*d,37.4,z],[x,y,z-2.4],1.05,oxide,1.5);
  }
  for(let i=0;i<N;i++){
    const broken=i===4||i===5||i===25;
    const radii=[1.5,5.9,10.9,R];
    if(i%2===0){
      strut(b,point(1.1,i,-2.4),point(11,i,-2.1),.5,oxide);
      strut(b,point(11,i,-2.1),point(R,i),.42,oxide);
      if(i%4===0)strut(b,mount,point(9,i,-1.63),.39,dark);
    }
    for(let j=1;j<radii.length;j++){
      const r=radii[j],rr=radii[j-1];
      strut(b,point(r,i),point(r,i+1),j===3?.44:.27,dark);
      strut(b,point(rr,i),point(r,i),.24,oxide);
      if(broken&&j===3)continue;
      const points=[...point(rr,i),...point(r,i),...point(r,i+1),...point(rr,i+1)];
      const g=surface(points,null,[0,1,2,0,2,3,2,1,0,3,2,0]).toNonIndexed();
      g.computeVertexNormals();
      b.add(g,'coat',i%7===0?0x805744:i%3===0?0x77858b:0x95a3a7,null,.056);
    }
    if(i%12===0)strut(b,focus,point(13.7,i),.36,dark);
  }
  pipe(b,point(0,0,-2.51),point(0,0,1.68),2.47,dark);
  pipe(b,point(0,0,11.9),point(0,0,14.72),1.16,oxide);
  for(const s of [104,130]){
    const xx=x+4;
    panel(b,xx,34.3,-s,9,4.8,8.8,oxide);
    cap(b,xx,36.95,-s,9.6,.58,9.6);
    for(let j=0;j<4;j++)panel(b,xx-4.6,35,-s-3+j*2,.15,1.37,1.08,ink);
  }
  for(let j=0;j<6;j++)rod(b,x+2,38.2+j*3,z-15,.23,3,j%2?ivory:rust);
  for(const d of sides)strut(b,[x+2,51,z-15],[x+2+d*6.7,35,z-15],.088,slate);
}
function build(){
  S.root=new THREE.Group();
  S.root.name="north-ridge";
  S.rnd=mulberry32(17108);
  S.cube=new THREE.BoxGeometry(1,1,1);
  S.tube=new THREE.CylinderGeometry(1,1,1,7);
  S.mats={...M,coat:M.pWhite,plank:M.wood};
  S.boxes=[];S.detail=[];
  ground();skyline();
  const far=new Builder(),b=new Builder();
  valley(far);viaduct(far);reflector(far);complete(far,S.root,false);
  timberline(b);complete(b);
  G.scene.add(S.root);
}
export function showRidge(){
  if(!S.root)build();
  S.root.visible=true;S.t=0;
  for(const a of S.boxes)addBox(...a);
  animateRidge(0,{});
  return S;
}
export function hideRidge(){
  if(S.root)S.root.visible=false;
}
export function animateRidge(dt,n){
  if(!S.root?.visible)return;
  S.t+=dt;
  const {x,z}=G.camera.position;
  S.forest.userData.refresh(x,z);
  for(const q of S.detail)q.obj.visible=Math.abs(q.s+z)<q.r;
}
