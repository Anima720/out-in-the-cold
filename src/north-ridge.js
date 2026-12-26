// North Line · the rescue circuit above the washed-out viaduct.
// s is distance north (-Z), x is east. Station positions are at the controls,
// except for start (feet) and dish (the focus of the distant reflector).
import { THREE, G, V3, clamp, smooth, lerp, mulberry32 } from './core.js';
import { Builder, mat4, canvasTex, TEX } from './geom.js';
import { M } from './mats.js';
import { beam, block, cable } from './industry.js';
import { W } from './world.js';
import { addBox } from './physics.js';
import { TREE, treeMeshes } from './trees.js';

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
  while(hi-lo>1){const k=(lo+hi)>>1;if(route[k][0]>s)hi=k;else lo=k;}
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
    // A natural saddle lets the first lantern remain visible over the middle
    // spur when looking back from the radio.
    const saddle=2.86*ramp(2.7,6,d)*(1-ramp(10,18,d))*ramp(126,135,s)*(1-ramp(150,165,s));
    const hill=y-saddle+drift*bank*(1+3*out)+west*(ramp(4.3,13,d)*4.9+out*5.8)
      +ramp(16,63,d)*(11+6*Math.sin(s*.054+x*.062)+3.5*Math.cos(s*.123-x*.093));
    return hill*(1-ramp(2.25,3.8,d)*(1-Math.max(ramp(8,13,s),ramp(4.6,7.9,-x))));
  }
  // The east face falls away under the safety rope. The river lies below
  // both survey decks and is visible through a break between the crags.
  const view=1-ramp(5,12,Math.min(Math.abs(s-27),Math.abs(s-62),Math.abs(s-193)));
  return lerp(y+bank*(drift*(1-view*.86)-.39)-view*2.1*ramp(2.25,7,d),-46,
    ramp(6.2-view*2,43+3*Math.sin(s*.08)-view*7,d))
    +out*(1-.7*view)*(3.4*Math.sin(.28*s+.24*x)+1.1*Math.sin(s*.74)+1.2*Math.sin(.19*x-s*.36));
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
  S.mats.tracks=mat.clone();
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
  // Bearing / elevation of the major summits. The saddle between the two
  // eastern peaks frames the reflector from both lower instrument stands.
  const peaks=[[0,.29],[.13,.375],[.27,.25],[.49,.445],[.61,.374],[.85,.204],[1.04,.163],
    [1.26,.107],[1.41,.203],[1.62,.311],[1.79,.256],[1.98,.408],[2.05,.415],[2.23,.298],
    [2.4,.339],[2.59,.203],[2.9,.297],[3.05,.432],[3.19,.281],[3.45,.232],[3.57,.328],
    [3.8,.219],[4.15,.388],[4.49,.245],[4.66,.214],[5.01,.34],[5.38,.243],[5.55,.41],
    [5.81,.174],[5.99,.206],[6.16,.375],[TAU,.29]];
  function profile(a){
    a=(a+TAU)%TAU;
    for(let i=1;i<peaks.length;i++){
      const [p,y]=peaks[i-1],[q,h]=peaks[i];
      if(a<=q)return lerp(y,h,(a-p)/(q-p));
    }
    return peaks[0][1];
  }
  for(let ring=0;ring<2;ring++){
    const N=ring?734:617,rows=ring?14:23;
    const bands=[9,21,44,95,191,371].map(n=>Array.from({length:n},()=>range(-1,1)));
    const noise=(j,a)=>{
      const b=bands[j],f=(a/TAU+2)*b.length,i=Math.floor(f);
      return lerp(b[i%b.length],b[(i+1)%b.length],f-i);
    };
    for(let j=0;j<=rows;j++){
      const t=j/rows,q=1-t;
      for(let i=0;i<=N;i++){
        const a=i/N*TAU,p=pos.length/3;
        const w=a+q*(.119*Math.sin(5*a+t)+.015*Math.sin(21*a+2*t))+.004*Math.cos(53*a+4*t);
        const f=w+.016*Math.sin(5*t+11*a)+.006*Math.sin(12*t+54*a);
        const folds=noise(2,w)*.42+noise(3,f)*.28+noise(4,f)*.16+noise(5,f)*.14;
        const silhouette=profile(w+(ring?0:.197))*(ring?1:.67);
        const base=ring?831:442;
        const r=base*(1-.51*q)+29*folds+26*noise(0,w)+17*Math.cos(w*3);
        const h=base*(silhouette+.028*noise(1,w)+.042*folds+.009*noise(5,w));
        const y=(h+63)*Math.pow(t,1.37)-63+folds*(26*q+9);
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
        float r=texture2D(rock,T*.58).r;
        float strata=texture2D(rock,P.xz*.037+P.y*.028).g;
        float line=n.y+.19*smoothstep(37.,144.,P.y)+.73*(r+strata)-.26;
        float snow=smoothstep(.66,.94,line);
        vec3 c=mix(vec3(.032,.045,.069)+.21*r,vec3(.32,.41,.53)+r*.6,snow);
        c+=vec3(1.,.76,.49)*sunlit*(.15+.68*snow);
        float aerial=mix(.83,.53,smoothstep(335.,736.,length(P-cameraPosition)));
        float mist=smoothstep(-21.,86.,P.y);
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
  return obj;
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
  const n=6+Math.floor(S.rnd()*5),a0=range(0,TAU),rim=[];
  const shear=range(-.56,.56),lean=range(-.37,.37);
  for(let i=0;i<n;i++){
    const a=a0+i*TAU/n+range(-.12,.12),r=range(.77,1.17);
    rim.push([rx*Math.cos(a)*r,rz*Math.sin(a)*r,h*range(-.22,.18)]);
  }
  function layer(rows,key,color){
    const p=[],idx=[];
    for(const [k,r,t] of rows){
      const base=p.length/3;
      for(let i=0;i<n;i++){
        const v=rim[i],u=v[0]*r,vz=v[1]*r;
        p.push(x+u+rx*k*shear,y+h*k+t*v[2]+u*lean+vz*.095,z+vz+rz*k*lean*.5);
        if(base){
          const a=base+i,c=base+(i+1)%n;
          idx.push(a-n,a,c,c,c-n,a-n);
        }
      }
    }
    const smoothSurface=surface(p,null,idx);
    const g=key==='rock'?smoothSurface.toNonIndexed():smoothSurface;
    if(key==='rock')g.computeVertexNormals();
    b.add(g,key,color,null,key==='rock'?.27:.17);
  }
  layer([[-.66,1.24,0],[.31,1,.92],[.69,.82,1],[.94,.56,.76]],'rock',range(.3,1)<.58?0xd9d8d1:0xa3adb6);
  layer([[.59,.91,1.06],[.81,.787,1],[.95,.59,.81],[1.08,0,0]],'snow',snow);
  if(near)collide(x+.2*rx*shear,y+.2*h,z,rx*1.49,h*1.32,rz*1.47,'rock');
}
function timberline(b){
  const trees=[[],[],[]],back=[[],[],[]];
  let count=0;
  const fir=(x,z,h,y=floorRidge(x,z))=>{
    const q=new THREE.Quaternion().setFromEuler(new THREE.Euler(.027,range(0,TAU),-.042));
    const list=Math.abs(x-track(-z))<18?trees:back;
    list[count++%3].push(new THREE.Matrix4().compose(V3(x,y-.64,z),q,V3(h,h,h)));
  };
  // Large framing trees stand off the path. The survey bearings and the line
  // of sight back from the summit are left open over the river.
  for(const [s,d,h] of [[-3,5,.8],[6,-5.7,.96],[14,-5.3,.63],[21,-6.1,1.31],[31,-4.8,.93],
    [36,-5.8,1.26],[40,5.6,.81],[44,-4.9,.63],[58,-5.8,1.05],[69,5.7,.79],
    [75,-5.5,1.15],[80,-5,.89],[94,5.5,.67],[98,-5.6,1.04],[109,-5.8,.94],
    [124,-6.1,.94],[135,-11.8,.7],[155,-8.7,.59],[159,-8.1,.56],[175,-5.1,.52]]){
    const x=track(s)+d,y=floorRidge(x,-s);
    fir(x,-s,h);collide(x,y+2.05,-s,h*.46,5,h*.46,'wood');
  }
  for(let i=0;i<315;i++){
    const s=range(-24,225),u=range(0,1),d=i%3===0?range(15,42):-9-u*u*74;
    if((s>113&&Math.abs(d)<16&&S.rnd()<.76)||(d>0&&s>23&&s<77&&d<24))continue;
    const x=track(s)+d-(s>122&&s<168&&d<0&&d>-19?8:0);
    fir(x,-s,range(.51,1.3)*(1-.43*ramp(117,181,s)));
  }
  for(let i=0;i<119;i++){
    const s=range(-26,225),d=i%4===0?range(9.5,23):range(-32,-9.6);
    const x=track(s)+d-(s>121&&s<169&&d<0?8:0);
    if(d>0&&s>22&&s<78)continue;
    const r=range(1.25,5.7);
    rock(b,x,floorRidge(x,-s)-.71,-s,r,range(1,1.88)*r,r*range(.64,1.7));
  }
  for(const [s,d,w,h,l] of [[5,5.3,1.37,1,1.6],[11,-4.9,2.45,2.8,2.7],[15,-5.3,3.1,4.5,2.1],
    [18,-4.1,1.26,1.26,1.7],[23,-4.6,1.88,1.65,2.1],[34,5.3,1.53,1.7,1.99],
    [34,-4.7,2.3,1.1,1.98],[40,-5.2,2.77,4.26,3.3],[45,-4.25,1.81,2.07,3.3],
    [48,4.3,1.8,1.55,2.4],[52,-4.8,2.1,3.5,3.63],[56,-5.5,2.8,1.42,3.1],
    [64,-4.54,2.36,1.67,2.4],[68,-5.25,2.8,3.18,3.7],[73,4.83,1.77,1.98,2.31],
    [76,4.6,1.72,1.42,3.8],[79,-4.8,1.72,2.4,2.1],[83,-5.5,2.6,3.4,2],
    [86,4.79,2.08,1.64,2.4],[100,4.4,2.14,2.6,2.4],[101,-4.95,2.46,1.24,3.47],
    [108,5.2,2.64,1.93,2.98],[114,-4.45,2.31,2.91,2.14],[119,-4.85,2,1.36,3.2],
    [123,5.2,2.11,1.65,1.76],[129,-4.85,2.81,3.55,2.9],[133,-9.42,3.1,3.74,3.7],
    [138,4.87,2.1,.92,2.37],[144,-5.89,2.7,2.13,1.67],[150,4.41,1.64,1.63,2.1],
    [155,5.23,2.45,1.47,2.9],[162,-4.7,2.25,2.44,3.81],[170,-4.85,2.72,1.56,2.77],
    [174,5.39,1.8,.94,1.8],[176,-5.1,2.51,3.4,3.4],[182,-4.31,2.1,1.47,2.4],
    [185,4.9,2.12,1.32,2.45],[198,5.7,2.5,1.79,3.1],[201,-5.81,2.96,2,2.91]]){
    const x=track(s)+d;
    rock(b,x,floorRidge(x,-s)-.24,-s,w,h,l,true);
  }
  for(let i=0;i<156;i++){
    const s=range(9,202),x=track(s)+sides[i%2]*range(2.62,6.6),r=range(.12,.55);
    if(x>track(s)&&Math.min(Math.abs(s-26),Math.abs(s-62),Math.abs(s-193))<3.4)continue;
    rock(b,x,floorRidge(x,-s)-r*.21,-s,r,r*range(.6,1.12),r*range(.62,1.68));
  }
  for(let i=0;i<205;i++){
    const s=range(-26,227),x=range(48,179),y=valleyY(x,s);
    if(y< -40.7||Math.abs(s-117)<18||Math.abs(x-74)<6||x>152)continue;
    fir(x,-s,range(.64,1.42),y);
  }
  S.forest=treeMeshes(trees);
  S.root.add(S.forest);
  // Trees below the cliffs and on the far slope can never be approached.
  // Keep them on the shared crossed-card LOD, independent of camera position.
  for(let i=0;i<back.length;i++){
    const model=TREE.distant[i],list=back[i];
    const rows=new THREE.InstancedMesh(model.crown,model.mat||TREE.mat,list.length);
    list.forEach((matrix,j)=>rows.setMatrixAt(j,matrix));
    rows.renderOrder=4;
    S.root.add(rows);
  }
}

// The viaduct spans a river cut through the rock below the two survey points.
// A second shelf rises east of the ravine and carries the listening station.
function valleyY(x,s){
  const a=x-129,b=s-117,d=Math.hypot(a,b*1.04);
  const bridge=ramp(33,62,x)*(1-ramp(87,113,x))*ramp(42,71,Math.abs(s-74));
  const station=1-ramp(13,59,d+4*Math.sin(.29*s+.17*x));
  const gullies=5.3*Math.sin(.13*x+.08*s)+2.1*Math.cos(.32*s)+3.4*Math.sin(.46*x);
  const face=74.3*station+gullies*ramp(8,23,d)*ramp(65,30,d);
  const rangeY=ramp(112,240,x)*(54+18*Math.cos(s*.054)+10*Math.sin(s*.077-x*.081)+gullies);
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

// Wind-polished boardwalks. The plank tops follow a stepped profile over the
// continuous walking surface, keeping the first-person camera steady uphill.
const stairs=[[8,19.55,3.36,1],[74.3,83,3.54,-1],[124.6,136,3.43,1],[176.5,187.4,3.24,1]];
function pathPost(b,s,d,high=1.02,c=oxide){
  const x=track(s)+d,y=floorRidge(x,-s);
  panel(b,x,y+high*.39,-s,.126,high*1.32,.133,c);
  panel(b,x,y+high-.16,-s,.132,.128,.137,ivory);
  panel(b,x,y+high-.32,-s,.132,.15,.137,safety);
  cap(b,x,y+high*1.06,-s,.16,.072,.165);
  return [x,y+high-.064,-s];
}
function runOfSteps(b,s0,s1,width,railSide){
  const n=Math.ceil((s1-s0)/.337),ds=(s1-s0)/n;
  for(let i=0;i<n;i++){
    const s=s0+(i+.5)*ds,x=track(s),y=level(s+ds/2)+.038;
    const tone=[0x9b9c9a,0xb7ae99,0xe1c79c,0xcfcab9][i%4];
    timber(b,x,y-.071,-s,width+range(-.074,.086),.142,ds-.009,tone);
    if(S.rnd()<.89){
      const a=i%3===0?-1:1,d=range(.41,width*.79);
      cap(b,x+a*(width-d)*.5,y+.006,-s,d,range(.018,.065),ds-.014,0,range(-.018,.018));
    }
    for(const side of sides){
      if(i%2===0)panel(b,x+side*(width/2-.22),y+.007,-s,.045,.012,.052,dark);
      if(i%8===0||i===n-1)
        panel(b,x+side*(width/2-.28),y-.055,-s+ds*.5,.41,.076,.013,safety);
    }
  }
  const sections=Math.ceil((s1-s0)/2.05);
  for(const side of sides){
    const d=side*(width*.5-.068);
    let p;
    for(let i=0;i<=sections;i++){
      const s=lerp(s0,s1,i/sections),x=track(s)+d,y=level(s);
      const tall=side===railSide||s0>150;
      const q=pathPost(b,s,d,tall?1.04:.27,tall?oxide:dark);
      if(p){
        beam(b,[p[0],level(-p[2])-.085,p[2]],[x,y-.085,-s],.164,.21,'plank',0xae9c87);
        if(tall){
          if(side>0)rope(b,p,q,.145,.037,0xd7ae67,5);
          else beam(b,p,q,.103,.099,'plank',0xf3dfb4);
          strut(b,[p[0],p[1]-.49,p[2]],[x,q[1]-.49,-s],.045,slate);
          const z=(p[2]-s)/2;
          collide((p[0]+x)/2,(p[1]+q[1])/2-.58,z,.14+Math.abs(x-p[0])*.57,1.1,p[2]+s,'wood');
        }
      }
      p=q;
    }
  }
}
function flag(b,x,y,z,w=.73,h=.36,tail=false){
  const pos=[],uv=[],idx=[],n=tail?17:10;
  for(let i=0;i<=n;i++){
    const u=i/n,r=tail?1-.47*u:1-u*.91;
    pos.push(x+w*u,y-.26*h*u-h*r,z,x+w*u,y-.26*h*u,z);
    uv.push(u,0,u,1);
    if(i){const p=2*i;idx.push(p-2,p,p+1,p-2,p+1,p-1);}
  }
  b.add(surface(pos,uv,idx),'streamer',tail?0xff4313:0xff6d24,null,0);
}
function streamers(){
  return new THREE.ShaderMaterial({
    side:THREE.DoubleSide,vertexColors:true,uniforms:{t:S.time,fog:{value:W.fogColor}},
    vertexShader:`uniform float t; varying vec3 tint; varying vec2 st;
      void main(){
        vec3 p=position;st=uv;float f=t*8.-p.x*7.+p.z*.86;
        p.z+=uv.x*(sin(f)*.18+.11*sin(f*.41+3.2)+.063*sin(f*2.));
        p.y+=uv.x*(.094*cos(f*.58)+.053*sin(f*1.71)+.027*sin(t*21.+p.x*22.));
        tint=color*(.94+.25*sin(f)+.21*sin(f*1.7));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`uniform vec3 fog;varying vec3 tint;varying vec2 st;
      void main(){
        vec3 c=mix(tint,vec3(.91,.86,.69),step(.085,st.x)*(1.-step(.19,st.x)));
        c*=1.-.2*smoothstep(.82,.95,st.y);
        float d=gl_FragCoord.z/gl_FragCoord.w;
        gl_FragColor=vec4(mix(fog,c,exp(-.000035*d*d)),1.);
      }`
  });
}
function footfall(){
  const map=canvasTex(96,192,(ctx,w,h,rnd)=>{
    ctx.save();ctx.translate(w/2,h/2);ctx.fillStyle='#6a8299';
    for(const side of sides){
      for(let j=0;j<11;j++){
        if(j===7)continue;
        const y=-77+15*j;
        ctx.beginPath();ctx.moveTo(side*2,y);
        ctx.lineTo(33*side,y-7);ctx.lineTo(32*side,y+1);
        ctx.lineTo(3*side,y+10);ctx.fill();
      }
    }
    ctx.globalCompositeOperation='destination-out';
    for(let j=0;j<350;j++)ctx.fillRect(rnd()*w-w/2,rnd()*h-h/2,rnd()*11,rnd()*10);
    ctx.restore();
  },{repeat:false});
  return new THREE.MeshStandardMaterial({map,roughness:1,alphaTest:.03,opacity:.62,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
}
function trail(b){
  for(const args of stairs)runOfSteps(b,...args);
  let last;
  for(let i=0;i<=52;i++){
    const s=-8+4*i,d=5.94+.33*Math.sin(s*.42),x=track(s)+d;
    const overlook=(s>18&&s<33)||(s>55&&s<73)||s>185;
    if(overlook){last=null;continue;}
    const p=pathPost(b,s,d,.99,slate);
    if(last)rope(b,last,p,.21,.034,0x966632,6);
    last=p;
    if(i%3===1)flag(b,x,p[1],-s,.93,.45);
  }
  for(const [s,a] of [[7,1],[21,-1],[31,1],[39,-1],[48,1],[56,-1],[68,-1],[80,1],[88,1],
    [98,1],[107,-1],[116,-1],[122,1],[132,-1],[139,-1],[153,1],[160,-1],[173,1],[184,-1],[190,-1]]){
    const p=pathPost(b,s,2.49*a,range(1.49,1.99),rust);
    flag(b,...p,.77,.38);
  }
  const sole=new THREE.PlaneGeometry(.17,.337);
  for(let i=0;i<272;i++){
    const s=.63+i*.693;
    if(stairs.some(([a,d])=>s>a-.55&&s<d+.42))continue;
    const x=track(s)+.44*Math.sin(s*.177)+.119*sides[i%2],y=level(s);
    const dx=track(s+.5)-track(s-.5),dy=level(s+.5)-level(s-.5);
    b.add(sole,'print',snow,mat4(x,y+.013,-s,-H+Math.atan(dy),0,-Math.atan(dx)+range(-.12,.12)),0);
  }
  // Colliders follow the inaccessible shoulders just behind the safety cable.
  for(let s=-9;s<201;s+=3){
    for(const a of sides){
      const x=track(s+1.5)+6.18*a,w=Math.abs(track(s+3)-track(s));
      collide(x,level(s+1.5),-s-1.5,.39+w,24,3.12,'rock','inv');
    }
  }
  for(const s of [-8.9,200.55])collide(track(s),level(s),-s,17,28,.39,'rock','inv');
}

// A single enamel/print atlas for the entire climb. Instrument faces, the
// operator's map and faded station lettering share the same draw calls.
const plaques=[
  ['СПАСАТЕЛИ','СЕВЕР  •  04','#95332b'],['В 704 МК   51','','#c4c5b6','#10212c'],
  ['ПЕРЕВАЛ  ↑','ВЕРХНИЙ ПОСТ','#255155'],['ПУНКТ  1','РАДИОПЕЛЕНГ','#923c23'],
  ['ПУНКТ  2','РАДИОПЕЛЕНГ','#923c23'],['ПОДЪЁМ','АНТЕННА','#852918'],
  ['01','СЕВЕР  •  МАЯК'],['02','СЕВЕР  •  МАЯК'],['03','СЕВЕР  •  МАЯК'],
  ['СВЯЗЬ','АВАРИЙНЫЙ КАНАЛ','#8a2c1c'],[''],[''],['ОБРЫВ','ПРОЕЗД ЗАКРЫТ','#8f2e22'],
  ['ПОСТ  17','РЕТРАНСЛЯТОР'],['ВЕГА – 3','КВ  •  СТАНЦИЯ'],[''],
];
function enamel(){
  const w=512,h=244;
  const tex=canvasTex(w*4,h*4,(g,W,H,rnd)=>{
    for(let i=0;i<plaques.length;i++){
      const [title,sub,bg='#253e44',fg='#f6e9c9']=plaques[i];
      g.save();g.translate(i%4*w,Math.floor(i/4)*h);
      g.beginPath();g.rect(0,0,w,h);g.clip();
      g.fillStyle=bg;g.fillRect(0,0,w,h);
      g.lineWidth=5;g.strokeStyle=fg;g.strokeRect(9,9,w-18,h-18);
      if(i===10){
        g.fillStyle='#d2c596';g.fillRect(18,18,w-36,h-36);
        g.lineWidth=4;g.textAlign='center';g.font='bold 22px monospace';
        for(let j=0;j<=40;j++){
          const a=-1.21+j*.0605,m=j%4===0,r=m?164:179;
          g.strokeStyle=g.fillStyle=j>33?'#972f1a':'#1b2226';
          g.beginPath();g.moveTo(w/2+r*Math.sin(a),232-r*Math.cos(a));
          g.lineTo(w/2+196*Math.sin(a),232-196*Math.cos(a));g.stroke();
          if(m)g.fillText(String(j/4),w/2+140*Math.sin(a),238-140*Math.cos(a));
        }
        g.fillStyle='#4c4137';g.font='bold 27px monospace';g.fillText('мкА',256,170);
      }else if(i===11){
        g.fillStyle='#c9c7ae';g.fillRect(0,0,w,h);
        for(let j=-6;j<27;j++){
          g.strokeStyle=j%4===0?'#986c46':'#b69871';g.lineWidth=j%4===0?2.8:1;
          g.beginPath();
          for(let k=0;k<522;k+=6){
            const y=j*13+Math.sin(k*.019+j*.11)*26+Math.cos(k*.053)*6+Math.sin(k*.071+j*.35)*8;
            g.lineTo(k,y);
          }g.stroke();
        }
        g.strokeStyle='#4e8691';g.lineWidth=7;g.beginPath();g.moveTo(240,0);
        g.bezierCurveTo(320,56,286,69,338,102);g.bezierCurveTo(405,152,342,185,418,244);g.stroke();
        g.strokeStyle='#8e2619';g.lineWidth=4.7;g.beginPath();
        for(const [x,y] of [[112,234],[199,182],[131,132],[144,103],[231,87],[196,40],[212,23]]){
          g.lineTo(x,y);g.strokeRect(x-6,y-6,12,12);
        }g.stroke();
        g.fillStyle='#2d4344';g.font='bold 26px monospace';g.fillText('СЕВЕР',18,33);
        g.fillText('17',245,37);g.fillRect(380,177,92,4);g.font='20px monospace';g.fillText('100 м',400,208);
      }else if(i===15){
        // The signed watch sheet is separate from the map on the table.
        g.fillStyle='#c9be9b';g.fillRect(0,0,w,h);
        g.fillStyle='#513f32';g.font='bold 26px monospace';
        g.fillText('ЖУРНАЛ ДЕЖУРСТВ',28,39);
        g.fillStyle='#8e3526';g.fillText('ПОСТ 17',363,39);
        g.strokeStyle='#776b54';g.lineWidth=1.75;
        for(let j=0;j<6;j++){g.beginPath();g.moveTo(16,53+j*33);g.lineTo(496,53+j*33);g.stroke();}
        for(const x of [17,114,237,348,495]){g.beginPath();g.moveTo(x,52);g.lineTo(x,219);g.stroke();}
        g.font='bold 19px monospace';g.fillStyle='#544738';
        for(let j=0;j<4;j++){
          g.fillText(['СМЕНА','ПРИЁМ','СДАЧА','ПОДПИСЬ'][j],28+j*113,76);
          const y=109+j*33;
          g.fillStyle='#394151';g.fillText(['00.00','06.00','12.00','18.00'][j],34,y);
          g.strokeStyle='#38465c';g.lineWidth=1.9;
          for(const x of [134,255,367]){
            g.beginPath();g.moveTo(x,y);
            for(let k=0;k<7;k++){
              const u=x+k*8;
              g.quadraticCurveTo(u+15+rnd()*16,y-8-rnd()*22,u+4+rnd()*7,y+rnd()*8);
            }
            g.lineTo(x+82,y-6);g.stroke();
          }
          g.fillStyle='#544738';
        }
      }else{
        g.fillStyle=fg;g.textAlign='center';g.textBaseline='middle';
        g.font=(i>=6&&i<=8?'bold 155px':'bold 111px')+' Arial,sans-serif';
        g.fillText(title,w*.5,sub?97:128,w-63);
        if(sub){g.font='bold 44px monospace';g.fillText(sub,w*.5,188,w-60);}
      }
      for(let j=0;j<1965;j++){
        g.fillStyle=rnd()>.4?'rgba(6,10,12,.24)':'rgba(232,205,149,.27)';
        g.fillRect(rnd()*w,rnd()*h,rnd()*6,rnd()*4);
      }
      if(i!==11)for(const x of [23,w-23])for(const y of [23,h-23]){
        g.beginPath();g.arc(x,y,7,0,TAU);g.fillStyle='#2c2c2a';g.fill();
        g.fillStyle='#625046';g.fillRect(x-4,y-2,8,4);
      }
      g.restore();
    }
  },{repeat:false,seed:147});
  return new THREE.MeshStandardMaterial({map:tex,roughness:.72,metalness:.14});
}
function label(b,i,x,y,z,w,h,ry=0,rx=0,rz=0){
  const g=new THREE.PlaneGeometry(w,h),uv=g.attributes.uv;
  for(let j=0;j<uv.count;j++){
    uv.setXY(j,(i%4+.006+.988*uv.getX(j))/4,1-(Math.floor(i/4)+.994-.988*uv.getY(j))/4);
  }
  b.add(g,'label',snow,mat4(x,y,z,rx,ry,rz),0);
}
function marker(b,i,x,y,z,w=.9,h=.43){
  panel(b,x,y,z,w+.05,h+.06,.058,slate);
  cap(b,x,y+h/2+.043,z,w+.069,.049,.095);
  label(b,i,x,y,z+.031,w,h);
}
function glass(){
  const tex=canvasTex(512,256,(g,w,h,rnd)=>{
    const light=g.createRadialGradient(222,102,0,242,120,310);
    light.addColorStop(0,'#ffe7a7');light.addColorStop(.56,'#ee9e56');light.addColorStop(1,'#8a4734');
    g.fillStyle=light;g.fillRect(0,0,w,h);
    g.filter='blur(11px)';g.fillStyle='rgba(34,38,34,.76)';
    g.fillRect(76,0,27,h);g.fillRect(398,0,59,h);
    for(let i=0;i<16;i++)g.fillRect(rnd()*w,172+66*rnd(),14+36*rnd(),130);
    g.filter='none';
    for(let j=0;j<1040;j++){
      g.fillStyle='rgba(255,251,220,'+(.03+.16*rnd())+')';
      g.fillRect(rnd()*w,rnd()*h,.61+1.6*rnd(),rnd()**4*86);
    }
    for(let i=0;i<17500;i++){
      const y=rnd()*h;
      g.fillStyle='rgba(223,236,255,'+(.05+.65*Math.abs(2*y/h-1)**5)+')';
      g.fillRect(rnd()*w,y,1+rnd()*4,1+rnd()*5);
    }
  },{repeat:false,seed:1049});
  return new THREE.MeshBasicMaterial({map:tex,color:new THREE.Color(1.9,1.33,.96)});
}
function lightMat(c,w=1){
  return new THREE.MeshBasicMaterial({color:new THREE.Color(c).multiplyScalar(w)});
}
function halo(x,y,z,color,size,opacity){
  const m=new THREE.SpriteMaterial({map:TEX.soft,color,blending:THREE.AdditiveBlending,depthWrite:false,
    transparent:true,opacity});
  const o=new THREE.Sprite(m);o.scale.set(size,size,1);o.position.set(x,y,z);S.root.add(o);
  return o;
}
function warmWindow(b,x,y,z,w,h,ry=0){
  const g=new THREE.PlaneGeometry(w,h);
  b.add(g,'warm',snow,mat4(x,y,z,0,ry),0);
  for(let j=-1;j<=1;j++)panel(b,x+Math.cos(ry)*j*w/2,y,z-Math.sin(ry)*j*w/2,.061,h+.09,.082,dark,0,ry);
  for(const a of sides)panel(b,x,y+a*h/2,z,w+.13,.059,.083,slate,0,ry);
  cap(b,x,y+h/2+.054,z,w+.19,.071,.155,0,ry);
}

// Tailgate of the same high-roof rescue truck as at the switch. The crew
// have left the offside door ajar and a lit bunk and oxygen bottles inside.
function rescueTruck(){
  const b=new Builder(),x=-2.38,z=-.93;
  panel(b,x,.59,z-3.6,2.41,.43,6.96,ink);
  panel(b,x,.86,z-2.41,2.96,.19,4.95,green);
  panel(b,x,1.8,z-3.05,2.89,1.97,3.65,green);
  panel(b,x,1.81,z-1.276,2.57,1.88,.078,ink);
  for(const a of sides){
    const xx=x+1.41*a;
    panel(b,xx,1.79,z-2.42,.147,1.96,4.85,green);
    panel(b,xx+a*.081,1.65,z-2.44,.017,.19,4.68,ivory);
    panel(b,xx+a*.093,1.65,z-2.44,.013,.097,4.68,safety);
    panel(b,xx+a*.079,2.66,z-2.42,.05,.17,4.83,dark);
    for(let j=0;j<4;j++){
      const wz=z-.66-1.18*j;
      warmWindow(b,xx+a*.085,2.15,wz,.91,.65,a*H);
      panel(b,xx+a*.082,1.18,wz,.081,.64,.067,slate);
    }
    for(const dz of [-.95,-2.41,-5.84]){
      const wx=x+1.28*a,wz=z+dz;
      rod(b,wx,.61,wz,.606,.57,ink,0,H,22);
      rod(b,wx+a*.293,.61,wz,.328,.069,green,0,H,16);
      rod(b,wx+a*.34,.61,wz,.14,.096,dark,0,H);
      for(let j=0;j<17;j++){
        const angle=j*TAU/17;
        panel(b,wx,.61+.602*Math.sin(angle),wz+.602*Math.cos(angle),.57,.134,.063,dark,-angle);
        if(j%2===0)rod(b,wx+a*.334,.61+.235*Math.sin(angle),wz+.235*Math.cos(angle),.031,.033,slate,0,H,6);
      }
    }
    panel(b,xx,2.73,z-2.35,.12,.11,4.93,slate);
    panel(b,xx,1.82,z+.022,.131,1.86,.13,slate);
    panel(b,x+1.25*a,.76,z+.084,.32,.33,.154,ink);
    block(b,x+1.25*a,.766,z+.171,.246,.18,.036,'tail',snow);
    panel(b,x+1.25*a,.635,z+.171,.248,.052,.042,safety);
    panel(b,x+1.04*a,2.926,z-.34,.45,.11,.39,ink);
    b.cyl(x+1.04*a,3.081,z-.34,.161,.207,.22,'rescue',snow,0,0,0,14);
    S.blue.push(halo(x+1.04*a,3.13,z-.34,0x58aaff,3.5,.41));
    halo(x+1.25*a,.755,z+.19,0xe34221,1.09,.32);
    panel(b,x+1.01*a,.54,z+.14,.12,.112,.37,dark);
    loop(b,x+1.01*a,.405,z+.258,.082,.031,oxide,0,H);
  }
  panel(b,x,2.718,z-2.42,3.04,.17,5,slate);
  cap(b,x,2.855,z-2.43,3.15,.19,5.12);
  for(let i=0;i<7;i++){
    const xx=x+range(-1.41,1.41);
    b.cyl(xx,2.78,z+.129,.025,.004,range(.08,.31),'ice',snow,0,0,0,6);
  }
  panel(b,x,1.61,z-5.91,2.73,2.16,1.96,green);
  panel(b,x,1.41,z-7.17,2.54,1.12,.92,green);
  cap(b,x,2.701,z-5.95,2.89,.131,2.04);
  cap(b,x,2.015,z-7.26,2.61,.12,.93);
  for(const a of sides){
    panel(b,x+a*1.384,2.18,z-5.98,.086,.67,1.47,ink);
    panel(b,x+a*1.403,1.51,z-6,.052,.59,1.61,slate);
    panel(b,x+a*1.454,1.74,z-5.56,.067,.07,.31,ivory);
    strut(b,[x+1.39*a,2.45,z-6.83],[x+1.91*a,2.34,z-6.75],.037,dark);
    panel(b,x+1.92*a,2.19,z-6.75,.22,.42,.1,dark);
  }
  panel(b,x,.49,z+.159,3.19,.218,.32,slate);
  cap(b,x,.608,z+.161,3.16,.052,.32);
  label(b,1,x,.496,z+.329,.654,.176);
  // Door, hinges, latches and the small replacement pane.
  const dx=x+.704;
  panel(b,dx,1.812,z+.04,1.32,1.75,.142,green);
  panel(b,dx,1.799,z+.119,1.17,1.62,.033,0x596d61);
  for(const y of [1.14,1.88,2.42]){
    panel(b,x+1.338,y,z+.151,.227,.09,.073,slate);
    rod(b,x+1.392,y,z+.185,.045,.13,dark);
  }
  rod(b,x+.144,1.73,z+.177,.029,1.46,slate);
  panel(b,x+.241,1.51,z+.203,.25,.052,.057,ivory);
  warmWindow(b,dx,2.37,z+.152,.963,.403);
  label(b,0,dx+.05,1.925,z+.147,.918,.348);
  panel(b,dx+.055,1.371,z+.15,.58,.59,.026,ivory);
  panel(b,dx+.055,1.371,z+.176,.138,.455,.023,rust);
  panel(b,dx+.055,1.371,z+.178,.455,.138,.023,rust);
  panel(b,x-1.783,1.81,z+.578,1.35,1.81,.144,green,0,.944);
  panel(b,x-1.697,1.81,z+.64,1.22,1.66,.068,slate,0,.944);
  panel(b,x-1.633,2.256,z+.686,1.12,.626,.056,dark,0,.944);
  panel(b,x-1.63,1.374,z+.698,.81,.075,.063,ivory,0,.944);
  // Rescue blankets pulled over the berth, webbing, straps and cylinders.
  warmWindow(b,x-.687,2.174,z-1.208,1.17,.636);
  for(const y of [1.08,1.86]){
    panel(b,x-.716,y,z-.696,1.09,.136,1.19,slate);
    b.boxC(x-.73,y+.122,z-.695,.938,.188,1.069,'coat',y<1.5?0x95522f:green,0,0,0,.032);
    for(const a of sides)panel(b,x-.72+a*.263,y+.126,z-.69,.065,.212,1.097,dark);
  }
  for(let j=0;j<2;j++){
    rod(b,x-1.14+.234*j,1.59,z-.32,.102,.59,0x36727d);
    rod(b,x-1.14+.234*j,1.924,z-.32,.037,.094,ivory);
  }
  block(b,x-.676,2.596,z-.41,.711,.045,.172,'amber',snow);
  halo(x-.67,2.535,z-.411,0xffb554,1.47,.37);
  for(let i=0;i<2;i++){
    const y=.247+.207*i,zz=z+.904-i*.25;
    panel(b,x-.649,y,zz,1.09,.131,.31,slate);
    for(let j=0;j<4;j++)panel(b,x-.65,y+.076,zz-.114+.074*j,1.053,.027,.034,dark);
  }
  collide(x,1.36,z-3.51,3.12,2.77,7.42);
  collide(x-1.82,1.46,z+.64,.81,2.37,1.14);
  detail(b,1,87);
}
function washout(b){
  const x=2.48,z=-1.34,y=floorRidge(x,z);
  b.cyl(x,y+.55,z,.168,.231,1.47,'plank',0xb6ad99);
  for(let i=0;i<11;i++){
    const a=i/11*TAU;
    b.cyl(x+.091*Math.sin(a),y+1.29,z+.099*Math.cos(a),.008,.053,range(.21,1.02),'plank',0xd6bc89,
      range(-.25,.25),0,range(-.34,.34),5);
  }
  rod(b,x,y+.61,z,.224,.203,ivory);
  rod(b,x,y+.355,z,.235,.212,rust);
  const end=[5.21,.884,-7.91];
  beam(b,[x+.31,y+1.39,z-.13],end,.258,.293,'plank',0xa38067);
  for(let j=0;j<2;j++){
    const zz=-7.48+.61*j;
    strut(b,[3.79,.61,zz-.43],[6.41,1.25,zz+.44],.165,slate,.19);
    for(let k=0;k<3;k++){
      const px=4.11+.913*k,py=.844+k*.237,pz=zz-.33+.34*k;
      for(let i=0;i<3;i++)rod(b,px,py+i*.067,pz,.087,.046,ivory);
      if(!j)cable(b,[[px,py+.17,pz],[px+.39,.47,pz-1.5],[px+1.06,.58,pz-1.9],[px+1.52,.256,pz-.6]],.024,'coat',ink);
    }
  }
  rope(b,[5.14,1.288,-7.6],[7.88,7.34,11.47],3.41,.042,dark,14);
  rope(b,[4.11,.917,-7.85],[7.05,7.34,11.47],3.54,.039,dark,14);
  for(const j of [-1,1]){
    const xx=3.73+j*.38;
    cable(b,[[x+.07*j,1.01,z],[xx,floorRidge(xx,-2.98)+.05,-2.98],[xx+.17,floorRidge(xx+.17,-4.53)+.04,-4.53],[xx+.54,.498,-5.99]],.028,'coat',ink);
  }
  collide(x,y+.58,z,.49,1.49,.46,'wood');
  for(let j=0;j<4;j++)collide(2.98+.669*j,.72,-2.24-1.59*j,.81,1.14,1.57,'wood');
  for(const [px,pz] of [[1.89,.07],[2.51,-4.94],[-.51,-6.48]]){
    const py=floorRidge(px,pz);
    panel(b,px,py+.032,pz,.411,.069,.408,dark);
    b.cyl(px,py+.32,pz,.039,.176,.54,'coat',safety);
    b.cyl(px,py+.327,pz,.092,.123,.116,'coat',ivory);
  }
  const px=-.284,pz=-7.56,py=floorRidge(px,pz);
  rod(b,px,py+.97,pz,.058,2.34,slate);
  marker(b,2,px,py+1.79,pz+.056,1.51,.609);
  marker(b,12,px,py+1.13,pz+.056,1.21,.437);
  collide(px,py+1,pz,.138,2.22,.131);
  // Wheel ruts and the imprint of the chains on the hard shoulder.
  for(const a of sides){
    const xx=-2.38+a*1.28;
    block(b,xx,.009,3.51,.53,.033,10.59,'tracks',0x939fab);
    for(let i=0;i<64;i++){
      block(b,xx,.028,-1.51+i*.16,range(.36,.49),.021,.079,'tracks',0xb9c6ce,.14*a);
    }
  }
}

// Remains of the 35 kV feeder to the pit. The conductors sag between
// insulators, with broken, coiled-down tails on the valley side.
function pylons(b){
  const sites=[[7.5,11.47,7.34]];
  for(const [x,z,y] of sites){
    b.cyl(x,2.2,z,.127,.214,11.1,'plank',0xa69478);
    panel(b,x,y-.17,z,2.91,.176,.206,slate);
    for(const a of [-1,0,1])rod(b,x+a*.89,y,z,.085,.345,ivory);
  }
  let previous;
  for(const [s,d,h] of [[-21,-15,18],[28,-12,19],[72,-9.2,22],[133,-14,25],[179,-16,21],[232,-24,26]]){
    const x=track(s)+d,z=-s,y=floorRidge(x,z)-1.29;
    const w0=h*.126;
    const point=(i,a,k)=>{
      const t=i/7,w=lerp(w0,.59,t);
      return [x+a*w,y+t*h,z+k*w];
    };
    for(const a of sides)for(const k of sides){
      const p=point(0,a,k),fy=floorRidge(p[0],p[2])-1.3;
      const h0=Math.max(.9,y-fy+1.21);
      panel(b,p[0],y+1.21-h0*.5,p[2],.92,h0,.92,slate);
      for(let i=0;i<7;i++){
        const c=i>4&&i%2?rust:slate,A=point(i,a,k),B=point(i+1,a,k);
        strut(b,A,B,.19,c);
        strut(b,A,point(i,-a,k),.096,c);
        strut(b,A,point(i+1,-a,k),.093,c);
        strut(b,A,point(i+1,a,-k),.084,c);
      }
    }
    const ends=[];
    for(const a of sides){
      strut(b,point(7,a,1),[x+a*.23,y+h+2.38,z],.178,oxide);
      strut(b,point(7,a,-1),[x+a*.23,y+h+2.38,z],.178,oxide);
      for(let j=0;j<2;j++){
        const px=x+(j?4.96:3.97)*a,py=y+h-(j?4.15:1.23);
        for(const k of sides){
          strut(b,[x,py,z+.76*k],[px,py,z+.27*k],.183,slate);
          strut(b,[x+.7*a,py+1.61,z+.67*k],[px,py,z+.27*k],.144,rust);
        }
        strut(b,[px,py,z-.28],[px,py,z+.28],.173,dark);
        strut(b,[px,py,z],[px,py-1.45,z],.105,slate);
        for(let i=0;i<6;i++)panel(b,px,py-.26-i*.173,z,.318,.083,.318,0x85a094);
        ends.push([px,py-1.32,z]);
      }
    }
    ends.push([x,y+h+2.36,z]);
    if(previous)for(let i=0;i<ends.length;i++)rope(b,previous[i],ends[i],i===4?3.92:5.36,.047,dark,14);
    previous=ends;
  }
}
function chest(b,x,y,z,w=1.09,h=.75,d=.76){
  block(b,x,y+h*.5,z,w,h,d,'crate',snow);
  for(const a of sides){
    panel(b,x+w*a*.36,y+h*.5,z,.06,h+.018,d+.027,slate);
    panel(b,x+w*a*.36,y+h*.73,z+d*.5,.104,h*.216,.071,oxide);
  }
  cap(b,x-.058*w,y+h+.036,z,.87*w,.082,.93*d);
  collide(x,y+h*.5,z,w,h,d,'wood');
}
function battery(b,x,y,z,w=.57){
  b.boxC(x,y+.19,z,w,.38,.398,'coat',green,0,0,0,.027);
  panel(b,x,y+.383,z,w+.021,.049,.431,slate);
  for(const a of sides){
    panel(b,x+w*a*.295,y+.211,z,.043,.394,.442,ink);
    panel(b,x+w*a*.295,y+.317,z+.23,.067,.097,.037,ivory);
    rod(b,x+w*a*.32,y+.439,z,.035,.054,a>0?rust:dark);
  }
  panel(b,x,y+.197,z+.205,w*.357,.1,.011,ivory);
}
function knob(b,x,y,z,r=.045,c=ink,a=0){
  rod(b,x,y,z,r*1.19,.017,slate,H,0,14);
  rod(b,x,y,z+.029,r,.056,c,H,0,14);
  panel(b,x+Math.sin(a)*r*.5,y+Math.cos(a)*r*.5,z+.059,.008,r*.76,.004,ivory,0,0,-a);
}
function dial(b,x,y,z,w=.233){
  panel(b,x,y,z,w+.031,w*.57,.041,dark);
  label(b,10,x,y,z+.023,w,w*.471);
}
function meterNeedle(g,x,y,z,w){
  const pointer=mesh(g,new THREE.BoxGeometry(.005,.318*w,.004),S.mats.needle);
  pointer.geometry.translate(0,.159*w,0);
  pointer.position.set(x,y-.21*w,z+.027);
  return pointer;
}
function platform(b,x,y,z,w,d){
  const n=Math.ceil(d/.27);
  collide(x,y-.101,z,w,.2,d,'wood');
  for(let i=0;i<n;i++){
    const zz=z-d/2+d*(i+.5)/n;
    timber(b,x,y-.065,zz,w,.182,d/n-.012,i%4===0?0xa7a290:0xd3ccb2);
    if(i%3===1)cap(b,x+w*.339,y+.039,zz,.3*w,.036,d/n-.022);
  }
  for(const a of sides){
    const px=x+a*(w*.5-.12);
    timber(b,px,y-.238,z,.17,.223,d);
    for(const k of sides)timber(b,px,y-.83,z+k*(d*.5-.18),.18,1.58,.18);
  }
}
function survey(b,p,i){
  const {x,z}=p,y=p.y-1.12;
  const local=new Builder();
  platform(b,x+.19,y,z,3.89,3.69);
  // Open rail on the valley rim, kept low in the centre for the bridge view.
  for(const side of sides){
    const xx=x+1.97,zz=z+side*1.69;
    panel(b,xx,y+.43,zz,.136,1.16,.14,oxide);
    panel(b,xx,y+.76,zz,.142,.122,.154,ivory);
    collide(xx,y+.48,zz,.14,1.07,.15);
    strut(b,[xx,y+.8,zz],[xx-.82,y+.03,zz],.073,slate);
  }
  rope(b,[x+1.97,y+.73,z-1.69],[x+1.97,y+.73,z+1.69],.37,.034,slate);
  const qz=z+.114,xx=x+1.29;
  panel(b,xx,y+.89,qz,.086,1.91,.107,slate);
  panel(b,xx-.043,y+1.45,qz+.074,1.133,.53,.074,slate,0,-.53);
  label(b,3+i,xx-.063,y+1.45,qz+.108,1.073,.48,-.53);
  cap(b,xx-.043,y+1.739,qz+.074,1.17,.069,.125,0,-.53);
  flag(b,xx,y+1.83,qz,1.08,.42);
  collide(xx,y+.71,qz,.125,1.48,.165);
  for(let j=0;j<3;j++){
    const t=j*TAU/3+.13,dx=Math.sin(t),dz=Math.cos(t);
    const tip=[x+.69*dx,y+.041,z+.69*dz],top=[x+.09*dx,y+1.36,z+.09*dz];
    const mid=[x+.482*dx,y+.514,z+.482*dz];
    pipe(b,tip,top,.047,slate);
    pipe(b,mid,top,.065,safety);
    pipe(local,[x+.43*dx,y+.607,z+.43*dz],mid,.073,dark);
    strut(local,[x,y+.54,z],mid,.027,slate);
    rod(local,tip[0],tip[1],tip[2],.093,.082,dark);
  }
  collide(x,y+.68,z,.516,1.44,.516);
  rod(b,x,y+1.34,z,.179,.18,green);
  rod(b,x,y+1.979,z,.049,1.223,slate);
  for(let j=0;j<3;j++)rod(local,x,y+1.53+j*.37,z,.087,.07,ink);
  // Azimuth group is centred on the swivel, so a positive bearing rotates the
  // orange director east from north, including through the 0/360 wrap.
  const aerial=new THREE.Group(),boom=new Builder();
  aerial.position.set(x,y+2.613,z);S.root.add(aerial);
  panel(boom,0,0,-.243,.086,.079,1.91,slate);
  panel(boom,0,0,-1.13,.095,.086,.147,safety);
  panel(boom,0,-.04,.036,.176,.164,.26,dark);
  panel(boom,0,.048,.036,.184,.026,.27,safety);
  for(const [j,zz] of [.619,.311,.011,-.3,-.592,-.87,-1.116].entries()){
    const length=1.34-.127*j;
    rod(boom,0,.062,zz,.021,length,ivory,0,H,8);
    panel(boom,0,.04,zz,.118,.081,.057,ink);
    for(const a of sides)rod(boom,a*length*.5,.062,zz,.029,.057,j===6?safety:oxide,0,H,6);
  }
  cable(boom,[[0,-.035,.21],[0,-.143,.39],[.071,-.29,.32],[.064,-.346,.031]],.018,'coat',ink);
  complete(boom,aerial);
  const box=new THREE.Group(),f=new Builder();
  box.position.set(x,y+1.12,z);box.rotation.y=-.71;S.root.add(box);
  f.boxC(0,0,.16,.563,.34,.311,'coat',green,0,0,0,.018);
  panel(f,0,0,.324,.518,.299,.033,slate);
  dial(f,-.072,.048,.343,.238);
  knob(f,.158,.023,.349,.058,dark,.83);
  knob(f,.158,-.084,.349,.029,rust);
  for(let j=0;j<4;j++)rod(f,-.178+.069*j,-.082,.356,.018,.044,j===1?ivory:ink,H);
  for(const a of sides){
    panel(f,a*.252,0,.327,.025,.332,.122,ink);
    rod(f,a*.215,.108,.346,.012,.019,ivory,H,0,7);
  }
  complete(f,box);
  const needle=meterNeedle(box,-.072,.048,.343,.238);
  S.surveys.push({aerial,needle,dir:Math.atan2(RIDGE.dish.x-x,z-RIDGE.dish.z)});
  battery(local,x+.76,y+.025,z+.585);
  cable(local,[[x+.6,y+.47,z+.58],[x+.49,y+.16,z+.47],[x+.16,y+.53,z+.15],[x+.13,y+1,z+.26]],.017,'coat',ink);
  detail(local,-z,39);
}

function relayHouse(b,x,y,z){
  const w=3.6,d=3.55;
  block(b,x,y-.19,z,w+.28,.63,d+.18,'concrete',snow);
  panel(b,x,y+1.46,z,w,2.77,d,green);
  for(const a of sides){
    for(const k of sides)panel(b,x+a*w/2,y+1.42,z+k*d/2,.154,2.91,.151,slate);
    panel(b,x+a*w/2,y+.32,z,.098,.37,d,oxide);
    const rx=a*.34;
    panel(b,x,y+3.19,z+a*.99,w+.58,.176,2.24,slate,rx);
    cap(b,x,y+3.31,z+a*.99,w+.7,.18,2.35,rx);
    for(let j=0;j<10;j++){
      panel(b,x+a*(w*.5+.013),y+1.51,z-d/2+.24+.336*j,.035,2.52,.103,0x62766e);
    }
  }
  for(let j=0;j<7;j++)panel(b,x,y+2.88+j*.088,z,w,.111,d-.418*j,green);
  const xf=x+w*.5;
  warmWindow(b,xf+.072,y+1.73,z-.772,1.429,.972,H);
  panel(b,xf+.072,y+1.201,z-.772,.25,.092,1.61,dark);
  panel(b,xf+.077,y+1.196,z+.964,.155,2.272,1.121,oxide);
  panel(b,xf+.165,y+1.237,z+.954,.076,2.106,.972,0x933d29);
  rod(b,xf+.232,y+1.226,z+.611,.049,.179,ivory,0,H);
  panel(b,xf+.247,y+1.24,z+.745,.068,.057,.319,ink);
  cap(b,xf+.075,y+2.41,z+.93,.58,.093,1.38);
  block(b,xf+.26,y+2.353,z+.94,.266,.119,.79,'amber',snow);
  halo(xf+.36,y+2.23,z+.925,0xffaf60,1.69,.35);
  marker(b,13,x,y+2.039,z+d*.5+.043,2.14,.737);
  panel(b,x,y+1.237,z+d*.5+.044,w,.109,.071,ivory);
  for(let j=0;j<7;j++){
    panel(b,x+1.27,y+.77+j*.118,z+d/2+.505,.077,.075,.873,dark,.12);
    rod(b,x+.92,y+.77+j*.118,z+d/2+.504,.082,.774,0x87604b,0,H,7);
  }
  const chimney=x-.9;
  rod(b,chimney,y+3.66,z+.554,.181,2.33,oxide);
  rod(b,chimney,y+4.627,z+.554,.239,.142,slate);
  b.cyl(chimney,y+4.899,z+.554,.053,.289,.208,'coat',dark);
  rod(b,chimney,y+5.007,z+.554,.128,.05,ivory);
  collide(x,y+1.24,z,w+.19,3.48,d+.17);
}
function truss(b,w,h,n,inner){
  for(const a of sides)for(const k of sides){
    const r=inner?.081:.119;
    for(let j=0;j<n;j++){
      const lo=j*h/n,hi=(j+1)*h/n,c=j%4<2?rust:ivory;
      panel(b,w*a,(hi+lo)*.5,w*k,r,hi-lo,r,c);
      const p=[w*a,lo,w*k];
      strut(b,p,[-w*a,lo,w*k],r*.81,c);
      strut(b,p,[-w*a,hi,w*k],r*.51,slate);
      strut(b,p,[w*a,hi,-w*k],r*.5,slate);
    }
  }
}
function relay(b){
  const {x,z}=RIDGE.mast,y=RIDGE.mast.y-1.12,tx=x-.859,tz=z-1.92;
  relayHouse(b,-14.34,y,-87.52);
  const outer=new THREE.Group(),fixed=new Builder(),inner=new THREE.Group(),rising=new Builder();
  outer.position.set(tx,y,tz);S.root.add(outer);outer.add(inner);
  block(fixed,0,.127,0,1.94,.517,1.96,'concrete',snow);
  truss(fixed,.73,8.44,7,false);
  truss(rising,.453,8.34,8,true);
  for(const a of sides){
    panel(fixed,0,8.45,.71*a,1.65,.151,.178,rust);
    panel(fixed,.71*a,8.45,0,.178,.151,1.65,rust);
    panel(fixed,1.04*a,8.23,0,.63,.093,2.15,dark);
    panel(fixed,.21*a,4.28,.847,.058,8.27,.058,slate);
    panel(rising,a*.927,8.46,0,1.83,.114,.117,ivory);
    strut(rising,[0,7.06,0],[a*1.69,8.46,0],.082,rust);
    rod(rising,a*1.66,8.55,0,.057,2.94,slate);
    rod(rising,a*1.66,9.79,0,.078,.423,safety);
  }
  for(let j=0;j<24;j++)panel(fixed,0,.383+.341*j,.844,.511,.046,.048,slate);
  for(let j=0;j<3;j++){
    const a=TAU*j/3+.43;
    const dx=Math.sin(a),dz=Math.cos(a);
    const gx=tx+dx*3.81-1.44,gz=tz+dz*4.56,gy=floorRidge(gx,gz);
    strut(b,[gx,gy+.164,gz],[tx+dx*.69,y+8.37,tz+dz*.69],.026,dark);
    panel(b,gx,gy+.052,gz,.35,.448,.31,slate);
  }
  rod(rising,0,9.09,0,.094,2.76,oxide);
  flag(rising,0,10.36,0,1.818,.56,true);
  rising.cyl(0,10.63,0,.085,.153,.324,'mastLamp',snow);
  complete(fixed,outer);complete(rising,inner);S.inner=inner;
  S.mastGlow=halo(tx,y+10.7,tz,0xff4a1c,3.9,.87);
  collide(tx,y+4,tz,1.66,8.58,1.69);
  // Motor winch, stepped gearbox and an exposed winding drum.
  const d=new Builder();
  block(b,x,y+.026,z-.25,1.045,.213,.692,'concrete',snow);
  panel(b,x,y+.79,z-.25,.862,1.45,.549,green);
  panel(b,x,y+1.27,z+.052,.763,.549,.089,slate);
  marker(b,5,x,y+1.474,z+.123,.674,.259);
  cap(b,x,y+1.718,z-.14,.972,.077,.624);
  for(const a of sides){
    panel(d,x+a*.397,y+.61,z+.157,.115,.48,.36,slate);
    rod(d,x+a*.276,y+.645,z+.296,.222,.057,rust,0,H,16);
  }
  rod(d,x,y+.645,z+.296,.144,.664,slate,0,H,16);
  for(let j=0;j<18;j++)rod(d,x-.231+.027*j,y+.645,z+.296,.16,.021,0x878687,0,H,12);
  cable(d,[[x-.17,y+.76,z+.29],[x-.37,y+.982,z+.091],[x-.66,y+1.045,z-.32],
    [tx,y+.86,tz+.977],[tx,y+8.07,tz+.77]],.027,'coat',dark);
  const wheel=new THREE.Group(),spokes=new Builder();
  wheel.position.set(x+.478,y+.645,z+.296);
  loop(spokes,0,0,0,.21,.027,safety,0,H,20);
  for(let i=0;i<3;i++)strut(spokes,[0,0,0],[0,.21*Math.cos(i*TAU/3),.21*Math.sin(i*TAU/3)],.036,rust);
  rod(spokes,.071,.211,0,.036,.194,dark,0,H);
  complete(spokes,wheel);S.wheel=wheel;
  dial(d,x-.151,y+1.156,z+.107,.213);
  knob(d,x+.119,y+1.132,z+.108,.068,safety);
  block(d,x+.28,y+1.13,z+.131,.074,.107,.039,'mastLamp',snow);
  collide(x,y+.823,z-.123,.943,1.693,.876);
  chest(b,-7.44,level(94),-94);
  const controls=detail(d,91);
  controls.add(wheel);
  S.mastNeedle=meterNeedle(controls,x-.151,y+1.156,z+.107,.213);
}

// Ribbed amber lanterns and their old switchgear. The animated contacts,
// lens, close light and long-range glint all read the same external state.
function beacon(b,p,i){
  const {x,z}=p,y=p.y-1.12,h=[5.38,4.95,4.31][i],top=y+h;
  const d=new Builder(),key='lamp'+i;
  S.mats[key]=lightMat(0x98652c);
  block(b,x,y+.183,z,1.04,.591,1.04,'concrete',snow);
  panel(b,x,y+.496,z,.867,.088,.858,dark);
  for(const a of sides)for(const k of sides){
    const dx=x+a*.35,dz=z+k*.35;
    rod(d,dx,y+.567,dz,.041,.086,slate,0,0,6);
    strut(b,[dx,y+.55,dz],[x+a*.124,y+1.89,z+k*.122],.058,oxide);
  }
  b.cyl(x,y+h*.5,z,.166,.217,h-.24,'coat',rust,0,0,0,12);
  for(let j=0;j<3;j++){
    const v=y+1.73+j*.709;
    rod(b,x,v,z,.211-.013*j,.333,ivory);
    rod(b,x,v+.205,z,.22-.013*j,.069,slate);
  }
  marker(b,6+i,x,y+2.086,z+.228,.664,.436);
  // Cable pass-through and the ceramic cut-out on the front of the pole.
  panel(d,x,y+1.21,z+.274,.513,.56,.269,green);
  panel(d,x,y+1.193,z+.425,.458,.48,.059,0x545c5c);
  panel(d,x-.066,y+1.181,z+.47,.171,.284,.044,ink);
  for(const a of sides)for(const k of sides)rod(d,x+.192*a,y+1.196+k*.208,z+.474,.014,.036,ivory,H,0,6);
  rod(d,x+.119,y+1.229,z+.471,.061,.043,dark,H,0,12);
  d.cyl(x+.119,y+1.229,z+.499,.043,.043,.022,key,snow,H);
  panel(d,x+.118,y+1.114,z+.459,.137,.066,.012,ivory);
  for(const a of sides)panel(d,x+.117+.027*a,y+1.115,z+.467,.024,.044,.006,a>0?rust:0x25463c);
  cable(d,[[x-.166,y+1.038,z+.29],[x-.372,y+.811,z+.349],[x-.511,y+.388,z+.302],
    [x-.626,y+.18,z+.57],[x-.904,y+.036,z+.634],[x-.977,y-.119,z+.666]],.024,'coat',dark);
  const handle=new THREE.Group(),toggle=new Builder();
  handle.position.set(x-.063,y+1.17,z+.507);
  rod(toggle,0,0,0,.036,.174,dark,0,H);
  panel(toggle,0,0,.091,.079,.054,.18,safety);
  rod(toggle,0,0,.175,.048,.136,safety,0,H);
  complete(toggle,handle);
  // The fluted glass is kept in the static batch. Only its tint changes.
  b.cyl(x,top-.533,z,.423,.173,.264,'coat',slate,0,0,0,16);
  rod(b,x,top-.409,z,.472,.101,dark,0,0,18);
  b.cyl(x,top,z,.351,.351,.765,key,snow,0,0,0,20);
  for(let j=-3;j<=3;j++){
    b.cyl(x,top+j*.09,z,.383,.35,.063,key,snow,0,0,0,20);
  }
  for(let j=0;j<6;j++){
    const a=TAU*(j+.48)/6;
    rod(b,x+.397*Math.cos(a),top,z+.397*Math.sin(a),.026,.845,oxide,0,0,7);
  }
  rod(b,x,top+.413,z,.462,.113,dark,0,0,18);
  b.cyl(x,top+.568,z,.152,.482,.202,'coat',rust,0,0,0,18);
  b.cyl(x,top+.637,z,.134,.479,.177,'snow',snow,0,0,0,18);
  rod(b,x,top+.77,z,.067,.159,oxide);
  for(const dy of [-.248,.263])loop(b,x,top+dy,z,.396,.019,dark,H,0,20);
  const fire=halo(x,top,z,0xff942e,5.48,0);
  const streak=halo(x,top,z,0xffbd5c,6.91,0);
  streak.scale.y=.319;
  S.beacons.push({fire,streak,handle,lens:S.mats[key],origin:V3(x,top,z)});
  collide(x,y+h*.5,z,.588,h,.695);
  collide(x,y+.174,z,1.04,.592,1.04,'concrete');
  detail(d,-z,33).add(handle);
}
function skis(b,x,y,z){
  for(const a of sides){
    const dx=x+.111*a;
    panel(b,dx,y+.993,z,.136,1.994,.049,a>0?0x9c3824:ivory,.16,0,-.055*a);
    panel(b,dx+a*.051,y+2.072,z+.213,.131,.211,.049,rust,.516,0,-.055*a);
    panel(b,dx,y+.949,z+.021,.088,.34,.04,dark,.16,0,-.055*a);
    rod(b,dx+.296,y+.671,z+.123,.017,1.516,slate,.141);
    rod(b,dx+.296,y+1.39,z+.22,.032,.161,oxide,.141);
    rod(b,dx+.296,y+.179,z+.061,.102,.018,ink,.141);
  }
}
function fieldDesk(b,x,y,z){
  const d=new Builder();
  // Survey table, folded contour map, two cups and a vacuum flask with a lid.
  for(const a of sides)for(const k of sides){
    timber(b,x+.934*a,y+.424,z+.364*k,.093,.891,.106,0xac9574);
    beam(b,[x+a*.916,y+.144,z+.348*k],[x+a*.567,y+.89,z+.34*k],.074,.073,'plank',0xae9876);
  }
  for(let j=0;j<5;j++)timber(b,x,y+.859,z-.376+j*.188,2.19,.087,.183,0xf0daba);
  label(d,11,x-.613,y+.906,z+.056,.778,.462,0,-H,-.078);
  panel(d,x-.818,y+.916,z+.167,.413,.009,.023,0xaf4f2b,0,-.367);
  panel(d,x-.612,y+.917,z+.248,.044,.011,.021,dark,0,-.367);
  const tx=x+.789,tz=z-.193;
  rod(d,tx,y+1.104,tz,.084,.38,green,0,0,14);
  for(const h of [.946,1.278])rod(d,tx,y+h,tz,.086,.033,ivory,0,0,14);
  rod(d,tx,y+1.341,tz,.069,.091,slate,0,0,14);
  for(let j=0;j<2;j++){
    const xx=x+(j?.84:-.895),zz=z+(j?.219:-.207);
    rod(d,xx,y+.957,zz,.066,.112,j?ivory:0x5e7662,0,0,14);
    rod(d,xx,y+1.015,zz,.058,.004,j?oxide:ink,0,0,14);
    loop(d,xx+.078,y+.965,zz,.033,.009,ivory);
    loop(d,xx,y+1.014,zz,.063,.006,slate,H);
  }
  battery(d,x-.53,y+.051,z+.003);
  cable(d,[[x-.35,y+.47,z],[x-.16,y+.55,z-.28],[x-.22,y+.88,z-.51],[x-.17,y+1.13,z-.33]],.02,'coat',ink);
  // Main chassis, calibrated scale, channel selector, speaker, handset, key.
  const yy=y+1.166;
  b.boxC(x+.175,yy,z-.106,.891,.498,.51,'coat',green,0,0,0,.019);
  panel(d,x+.175,yy,z+.168,.854,.459,.044,slate);
  for(const a of sides){
    const px=x+.175+.397*a;
    panel(d,px,yy,z+.236,.025,.419,.038,dark);
    for(const k of sides)panel(d,px,yy+.184*k,z+.214,.03,.061,.132,dark);
  }
  dial(d,x-.048,yy+.054,z+.209,.248);
  knob(d,x-.121,yy-.132,z+.198,.048,ink,-.41);
  knob(d,x+.034,yy-.132,z+.198,.049,dark,.75);
  knob(d,x+.195,yy-.089,z+.203,.087,dark,-1.07);
  knob(d,x+.374,yy-.129,z+.198,.038,oxide,-.24);
  for(let j=0;j<9;j++)panel(d,x+.412,yy+.029+j*.014,z+.203,.173,.007,.017,ink);
  for(let j=0;j<5;j++)panel(d,x+.14,yy+.074+j*.018,z+.203,.073,.009,.016,ink);
  label(d,14,x+.209,yy+.136,z+.213,.196,.076);
  for(let j=0;j<4;j++)rod(d,x+.195+j*.034,yy+.021,z+.209,.011,.026,j%2?ivory:dark,H);
  d.cyl(x+.471,yy-.116,z+.207,.025,.025,.044,'txLamp',snow,H);
  rod(d,x+.5,y+1.487,z-.249,.051,.168,dark);
  rod(d,x+.5,y+1.996,z-.249,.013,1.059,ivory);
  rod(d,x+.5,y+2.521,z-.249,.024,.053,safety);
  // A handset rests diagonally across the top, with its jack coiled to the side.
  panel(d,x+.119,y+1.482,z-.127,.427,.063,.074,dark,0,-.21);
  for(const a of sides)rod(d,x+.116+.199*a,y+1.457,z-.127+.043*a,.08,.089,ink);
  const cord=[];
  for(let j=0;j<18;j++)cord.push([x+.333+.021*j,y+1.486+.034*Math.cos(j*1.6),z-.079+.034*Math.sin(j*1.6)]);
  cord.push([x+.706,y+1.186,z-.143],[x+.588,y+1.127,z-.104]);
  cable(d,cord,.011,'coat',ink);
  panel(d,x+.314,y+.933,z+.351,.321,.054,.193,dark);
  for(const a of sides)rod(d,x+.314+.115*a,y+.978,z+.351,.031,.057,ivory);
  const key=new THREE.Group(),arm=new Builder();
  key.position.set(x+.209,y+.991,z+.351);
  panel(arm,.115,0,0,.273,.019,.033,0xb99851);
  rod(arm,.233,.026,0,.039,.051,rust);
  complete(arm,key);S.keyer=key;
  const controls=detail(d,-z,42);
  controls.add(key);
  S.txNeedle=meterNeedle(controls,x-.048,yy+.054,z+.209,.248);
  collide(x,y+.642,z,2.17,1.496,.98,'wood');
}

function summit(b){
  const y=RIDGE.radio.y-1.17,z=RIDGE.radio.z,x=RIDGE.radio.x-.17;
  platform(b,x-.438,y,z+.29,5.22,4.57);
  fieldDesk(b,x,y,z);
  // A rough, open-front weather shelter. Rafters, the flag and the dipole
  // leave the approach and the return view down the chain of lights open.
  for(const a of sides){
    const px=x+a*1.56;
    timber(b,px,y+1.394,z-1.14,.177,2.96,.18);
    timber(b,px,y+1.37,z+.61,.147,2.74,.157);
    beam(b,[px,y+2.38,z-1.15],[px,y+2.78,z+.98],.133,.171,'plank',0xbdaa8d);
    beam(b,[px,y+1.86,z+.614],[px,y+2.524,z+.036],.096,.128,'plank',0xc4bcac);
    for(const zz of [-1.14,.61])collide(px,y+1.28,z+zz,.176,2.81,.155,'wood');
  }
  for(let j=0;j<15;j++){
    timber(b,x,y+.122+.152*j,z-1.13,3.27,.147,.1,j%2?0xb3a18c:0xc6b392);
  }
  collide(x,y+1.22,z-1.13,3.27,2.61,.16,'wood');
  for(let j=0;j<8;j++){
    const xx=x+1.533;
    timber(b,xx,y+.916,z-.937+.205*j,.081,1.84,.196,j%2?0x9a9e95:0xceb994);
  }
  collide(x+1.52,y+.95,z-.215,.195,1.91,1.58,'wood');
  panel(b,x,y+2.675,z-.172,3.94,.131,2.67,green,-.181);
  cap(b,x,y+2.811,z-.17,4.036,.172,2.69,-.181);
  for(let j=0;j<14;j++){
    const xx=x-1.827+.282*j;
    b.cyl(xx,y+2.82,z+1.14,.036,.004,range(.12,.44),'ice',snow,0,0,0,6);
  }
  timber(b,x,y+2.726,z+.626,3.658,.188,.193);
  marker(b,9,x,y+2.558,z+.789,1.44,.478);
  panel(b,x-.826,y+1.762,z-1.022,.92,.682,.052,slate);
  label(b,15,x-.823,y+1.764,z-.991,.886,.643);
  for(let j=0;j<3;j++){
    const xx=x-.78+j*.179,a=.18-.26*j;
    panel(b,xx,y+1.514,z-.976,.132,.183,.021,ivory,0,0,a);
    rod(b,xx-.071*Math.sin(a),y+1.514+.071*Math.cos(a),z-.957,.013,.021,rust,H,0,7);
    for(let k=-1;k<=1;k++)panel(b,xx-.023*k*Math.sin(a),y+1.514+.023*k*Math.cos(a),z-.964,
      .094-.012*k,.005,.004,0x4d5351,0,0,a+.042*k);
  }
  // Frosted work light with a metal shade directly above the key.
  b.cyl(x+.348,y+2.36,z-.038,.078,.263,.189,'coat',green,0,0,0,12);
  rod(b,x+.348,y+2.54,z-.038,.03,.308,dark);
  b.cyl(x+.348,y+2.253,z-.038,.201,.142,.071,'amber',snow,0,0,0,12);
  halo(x+.35,y+2.22,z-.031,0xffae57,1.77,.52);
  const tx=x+1.513,tz=z-1.713;
  for(let j=0;j<5;j++)rod(b,tx,y+.787+j*1.546,tz,.067,1.554,j%2?ivory:oxide);
  for(let j=0;j<3;j++){
    panel(b,tx,y+6.8-j*.368,tz,1.73-j*.35,.059,.062,dark);
  }
  rod(b,tx,y+7.91,tz,.021,.582,slate);
  b.cyl(tx,y+7.783,tz,.068,.096,.127,'txLamp',snow);
  S.txGlow=halo(tx,y+7.84,tz,0xff5331,3.21,.4);
  rope(b,[tx,y+7.36,tz],[x-6.3,y+5.04,z-3.21],.41,.032,dark,11);
  strut(b,[x-6.3,y-1.2,z-3.21],[x-6.3,y+5.28,z-3.21],.14,oxide);
  flag(b,tx,y+7.57,tz,2.109,.58,true);
  cable(b,[[tx,y+4.266,tz],[tx-.52,y+3.082,tz-.064],[x+.71,y+2.127,z-1.247],
    [x+.43,y+1.468,z-.228]],.018,'coat',ink);
  skis(b,x-1.78,y+.047,z-.622);
  chest(b,x-2.43,y+.058,z-.453,.836,.665,.74);
  const d=new Builder();
  for(let j=0;j<4;j++)loop(d,x-2.45,y+.814+j*.047,z-.505,.262,.026,0xba7d39,H,0,24);
  detail(d,-z,39);
  // The rail stops at a gap in the rocks for a clear view south.
  for(let i=0;i<4;i++){
    const xx=x-5.47+i*2.7;
    timber(b,xx,y+.24,z-5.814,.182,1.87,.209);
    if(i<3)beam(b,[xx,y+.997,z-5.814],[xx+2.7,y+.997,z-5.814],.127,.193,'plank',0x937459);
  }
  collide(x-1.447,y+.425,z-5.814,8.35,1.38,.19,'wood');
}
function snowFence(b,s0,s1,d){
  let last;
  const n=Math.ceil((s1-s0)/2.14);
  for(let i=0;i<=n;i++){
    const s=lerp(s0,s1,i/n),x=track(s)+d,y=floorRidge(x,-s),h=1.467+.24*Math.sin(3.3*s);
    timber(b,x,y+h*.35,-s,.164,h+.58,.139,0x9f8b78);
    if(i%2===0){
      const foot=x+Math.sign(d);
      strut(b,[x,y+h*.77,-s],[foot,floorRidge(foot,-s-.26)-.15,-s-.26],.099,oxide);
    }
    collide(x,y+.53,-s,.173,1.49,.16,'wood');
    if(last){
      collide((last[0]+x)/2,(last[1]+y)/2+.598,(last[2]-s)/2,
        .147+.64*Math.abs(x-last[0]),1.14,s+last[2],'wood');
      for(let j=1;j<=4;j++){
        const p=[last[0],last[1]+.28*j,last[2]],q=[x,y+.28*j,-s];
        const c=j===4?0xc4b6a5:0xa18d79;
        if(j===4&&i%3===1)continue;
        beam(b,p,q,.069,.17,'plank',c);
      }
    }
    last=[x,y,-s];
  }
}
function pathDress(b){
  for(const a of [[21,30,-4.1],[46,55,-4.27],[94,99,-4.8],[148,159,-4.41],[181,189,4.28]])
    snowFence(b,...a);
  // The old feeder cable comes down the east shoulder from the transmitting post.
  const route=[];
  for(let s=117;s<=193;s+=1.12){
    const dx=2.13+.36*Math.sin(s*.739)+.084*Math.cos(2.71*s);
    const x=track(s)+dx;
    route.push([x,floorRidge(x,-s)+.022,-s]);
  }
  route.unshift([RIDGE.beacons[0].x,level(117)+.021,-117]);
  route.push([RIDGE.radio.x,level(193)+.018,-193]);
  cable(b,route,.022,'coat',0x39302a);
  for(const [s,a] of [[43,-1],[70,1],[107,1],[125,-1],[146,-1],[163,1],[185,-1]]){
    const x=track(s)+2.94*a,y=floorRidge(x,-s)-.027;
    chest(b,x,y,-s,1.42,.865,.861);
    if(s===125||s===43)chest(b,x+.17,y+.941,-s,.79,.515,.67);
    if(s===107||s===163){
      rod(b,x,y+1.183,-s,.226,.526,oxide,0,0,12);
      for(const h of [.961,1.34])rod(b,x,y+h,-s,.255,.072,dark,0,0,12);
      loop(b,x,y+1.26,-s,.231,.021,safety,H);
      loop(b,x,y+1.209,-s,.232,.026,safety,H);
    }
  }
}

// Spindrift stays attached to the hillside, including the final 35 m climb.
// Local sheets feather to zero against the player, the skyline and the snow.
// A common rolling field drives the powdered snow and the ragged cloud banks.
function spindrift(){
  const field=canvasTex(192,192,(g,w,h,rnd)=>{
    const f=g.createImageData(w,h);
    const layers=[3,6,12,24,48,96].map(n=>({n,data:Array.from({length:n*n},rnd)}));
    for(let i=0;i<w*h;i++){
      const x=i%w/w,y=Math.floor(i/w)/h;
      let v=0,amp=.53;
      for(const {n,data} of layers){
        const u=x*n,z=y*n,x0=Math.floor(u),z0=Math.floor(z),m=smooth(u-x0),p=smooth(z-z0);
        const x1=(x0+1)%n,z1=(z0+1)%n;
        v+=amp*lerp(lerp(data[x0+n*z0],data[x1+n*z0],m),lerp(data[x0+n*z1],data[x1+n*z1],m),p);
        amp*=.54;
      }
      f.data[i*4]=Math.min(255,Math.floor(v*235));f.data[i*4+3]=255;
    }
    g.putImageData(f,0,0);
  },{srgb:false,seed:761});
  field.anisotropy=1;
  const pos=[],uv=[],col=[],idx=[];
  function strip(x,y,z,w,h,k,v,slope,follow=false){
    const shift=range(0,1);
    for(let j=0;j<=18;j++){
      const t=j/18,xx=x+w*(t-.5),zz=z+slope*(t-.5),p=pos.length/3;
      const rise=v<0?h*(1.48*(1-Math.exp(-5*t))-.36):0;
      const floor=follow?floorRidge(xx,zz)-.16:y+rise;
      pos.push(xx,floor,zz,xx,floor+h,zz-.17*h);
      uv.push(t,0,t,1);col.push(k,v,shift,k,v,shift);
      if(j)idx.push(p-2,p,p+1,p-2,p+1,p-1);
    }
  }
  for(let i=0;i<43;i++){
    const s=i*4.82-5,x=track(s)+range(-2.3,2.4);
    strip(x,0,-s,range(11,20),range(.82,2.19),range(.19,.42),range(.27,.58),range(-8,8),true);
  }
  for(let i=0;i<17;i++)strip(range(30,132),range(-19,28),range(-224,6),
    range(76,153),range(14,29),range(.28,.56),range(.015,.067),range(-112,111));
  for(let i=0;i<22;i++){
    const a=i*TAU/22,x=Math.sin(a)*210,z=-94-Math.cos(a)*210;
    strip(x,range(29,81),z,range(115,279),range(26,49),.68,.014,range(-71,71));
  }
  // The relay stove and the last cup beside the key still carry a trace of heat.
  strip(-11.24,20.64,-86.966,8,1.49,.46,-.43,1.1);
  strip(-5.218,35.767,-192.78,.272,.102,.44,-.37,.054);
  const mat=new THREE.ShaderMaterial({
    transparent:true,side:THREE.DoubleSide,forceSinglePass:true,depthWrite:false,vertexColors:true,
    uniforms:{clock:S.time,field:{value:field},fog:{value:W.fogColor}},
    vertexShader:`varying vec2 coord;varying vec3 band;varying float depth;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        depth=-p.z;coord=uv;band=color;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`uniform float clock;uniform sampler2D field;uniform vec3 fog;
      varying vec2 coord;varying vec3 band;varying float depth;
      void main(){
        float thermal=1.-step(0.,band.y);
        vec2 st=vec2(coord.x-clock*abs(band.y)+band.z,coord.y*.71+band.z+.038*clock);
        float n=texture2D(field,st).r;
        n=.68*n+.32*texture2D(field,st*vec2(1.7,3.4)+vec2(.1*clock,-.093*clock)).r;
        float horizontal=smoothstep(0.,.19,coord.x)*(1.-smoothstep(.72,1.,coord.x));
        float vertical=smoothstep(0.,.23,coord.y)*(1.-smoothstep(.28,.93,coord.y));
        float nearField=step(.13,abs(band.y));
        float gust=(.71+.29*sin(clock*1.69+band.z*12.));
        float fade=mix(smoothstep(.86,4.,depth),smoothstep(.08,.54,depth),thermal);
        float alpha=band.x*smoothstep(.25,.72,n)*horizontal*vertical*fade;
        alpha*=mix(1.,gust*(1.-smoothstep(38.,78.,depth)),nearField);
        gl_FragColor=vec4(mix(fog*1.18,vec3(.68,.763,.87),nearField),alpha);
      }`
  });
  const o=mesh(S.root,surface(pos,uv,idx,col),mat,false);
  o.renderOrder=3;
}

// The truck has come around the bend behind the player. Continue both ruts
// over the crown of the road so the tracks don't end at the gameplay boundary.
function approach(b){
  for(const a of sides){
    const pos=[],uv=[],idx=[],col=[];
    for(let j=0;j<36;j++){
      const z=8.745+j*.53,x=-2.38+a*1.28-j*j*.0056;
      for(const k of sides){
        const xx=x+k*.26,p=pos.length/3;
        const c=.35+ramp(1,29,j)*.55;
        pos.push(xx,floorRidge(xx,z)+.036,z);
        col.push(c*.91,c,c+.064);uv.push(k*.22,j*.22);
        if(j&&k>0)idx.push(p-3,p-1,p,p-3,p,p-2);
      }
    }
    b.add(surface(pos,uv,idx,col),'tracks','keep',null,0);
  }
  for(const a of sides){
    let prev;
    for(let i=0;i<9;i++){
      const z=5.41+2.83*i,x=-.781+a*4.99-i*i*.155,y=floorRidge(x,z);
      panel(b,x,y+.389,z,.178,1.16,.136,slate);
      if(i%2===0)panel(b,x,y+.823,z-.078,.181,.158,.036,safety);
      if(prev){
        strut(b,prev,[x,y+.598,z],.19,0x899598,.31);
        strut(b,[prev[0],prev[1]+.148,prev[2]],[x,y+.746,z],.195,ivory,.079);
      }
      prev=[x,y+.598,z];
    }
  }
  for(let j=0;j<13;j++){
    const z=7.9+1.479*j,x=-6.242-j*j*.049,y=floorRidge(x,z);
    b.sphere(x,y-.413,z,1.39,'snow',snow,1.11,.58+.089*Math.cos(j),1.52,9);
  }
  for(const a of sides){
    const x=-1.04+a*1.939;
    strut(b,[x,.045,7.87],[x,.973,8.24],.104,slate);
    strut(b,[x,.045,8.53],[x,.973,8.24],.104,slate);
  }
  panel(b,-1.04,.741,8.228,4.75,.271,.096,ivory);
  for(let i=0;i<9;i++)panel(b,-3.112+i*.52,.74,8.173,.211,.269,.029,rust,0,0,-.45);
  cap(b,-1.04,.91,8.227,4.77,.069,.118);
  collide(-1.04,.473,8.226,4.78,.956,.57);
}

function build(){
  S.root=new THREE.Group();
  S.root.name="north-ridge";
  S.rnd=mulberry32(17108);
  S.cube=new THREE.BoxGeometry(1,1,1);
  S.tube=new THREE.CylinderGeometry(1,1,1,7);
  S.time={value:0};S.blue=[];S.surveys=[];S.beacons=[];
  S.mats={...M,coat:M.pWhite,plank:M.wood,streamer:streamers(),print:footfall(),label:enamel(),
    amber:lightMat(0xffc373,4),rescue:lightMat(0x4e93ff,7),txLamp:lightMat(0xff3521),mastLamp:lightMat(0xff4831),needle:lightMat(0xba2310),tail:lightMat(0xff3720,4),warm:glass()};
  S.boxes=[];S.detail=[];
  ground();skyline();spindrift();
  const far=new Builder(),b=new Builder();
  valley(far);viaduct(far);reflector(far);pylons(far);complete(far,S.root,false);
  timberline(b);trail(b);pathDress(b);
  survey(b,RIDGE.surveyA,0);survey(b,RIDGE.surveyB,1);
  relay(b);RIDGE.beacons.forEach((p,i)=>beacon(b,p,i));summit(b);complete(b);
  rescueTruck();const fallen=new Builder();washout(fallen);approach(fallen);detail(fallen,3,82);
  S.key=new THREE.PointLight(0x4e8dff,24,9.7,1.9);S.key.position.set(-1.18,3.34,-.87);S.root.add(S.key);
  S.fill=new THREE.PointLight(0xffb570,21,8.8,1.83);S.fill.position.set(-2.94,2.1,-1.41);S.root.add(S.fill);
}

// The level manager clears G.boxes on entry. Keep the GPU objects and reattach
// the colliders on each visit, even when restoring directly to the summit.
export function showRidge(){
  if(!S.root)build();
  if(S.root.parent!==G.scene)G.scene.add(S.root);
  S.root.visible=true;S.t=0;
  if(!S.firstBox||!G.boxes.includes(S.firstBox)){
    S.firstBox=addBox(...S.boxes[0]);
    for(let i=1;i<S.boxes.length;i++)addBox(...S.boxes[i]);
  }
  animateRidge(0,{});
  return S;
}
export function hideRidge(){
  if(S.root)S.root.visible=false;
}
export function animateRidge(dt,n={}){
  if(!S.root?.visible)return;
  S.t+=dt;S.time.value=S.t;
  const pulse=.15+.85*(.5+.5*Math.cos(5*S.t))**9;
  S.key.intensity=52*pulse;
  for(const o of S.blue)o.material.opacity=.23+pulse*.63;
  const bearing=n.bearing??0;
  for(const a of S.surveys){
    a.aerial.rotation.y=-bearing;
    a.needle.rotation.z=1.08-2.04*Math.exp(42*(Math.cos(bearing-a.dir)-1));
  }
  const {x,z}=G.camera.position,mast=clamp(n.mast??0,0,1),tx=clamp(n.transmit??0,0,1);
  S.inner.position.y=.34+6.84*mast;
  S.wheel.rotation.x=-25*mast;
  S.mastNeedle.rotation.z=.95-1.91*mast;
  S.mastGlow.position.y=RIDGE.mast.y+9.58+S.inner.position.y;
  const red=mast*(.51+.49*Math.cos(S.t*4.1))**3;
  S.mats.mastLamp.color.setRGB(.18+9*red,.021+.52*red,.011+.2*red);
  S.mastGlow.material.opacity=.86*red;
  const keyDown=tx>=1?1:tx>0?(.5+.5*Math.sin(tx*39))**3:0;
  S.keyer.rotation.z=.28*(1-keyDown);
  S.txNeedle.rotation.z=.98-1.87*keyDown;
  S.mats.txLamp.color.setRGB(.22+8*keyDown,.023+.77*keyDown,.011+.13*keyDown);
  S.txGlow.material.opacity=keyDown*.79;
  // Keep the number of lights fixed. Reuse one warm pool at the nearest
  // working lamp; it fades to zero well before changing its position.
  S.fill.intensity=0;
  if(z> -15){
    S.fill.position.set(-2.94,2.1,-1.41);
    S.fill.intensity=17*(1-ramp(6,12,-z));
  }else if(Math.abs(z+88)<12){
    S.fill.position.set(-11.77,17.98,-86.47);
    S.fill.intensity=27*(1-ramp(6,11,Math.abs(z+88)));
  }else if(z< -181){
    S.fill.position.set(-5.818,36.83,-192.72);
    S.fill.intensity=11*ramp(182,190,-z);
  }
  for(let i=0;i<3;i++){
    const a=S.beacons[i],on=(n.beacons??0)>i;
    const glow=on?.86+.14*Math.cos(S.t*3.5+i*1.85):0;
    a.lens.color.setRGB(.273+10*glow,.088+3.5*glow,.019+.45*glow);
    a.fire.material.opacity=glow*.84;
    a.streak.material.opacity=glow*.58;
    a.handle.rotation.x=on?-.84:.86;
    const d=Math.abs(z-a.origin.z);
    if(on&&d<10){
      S.fill.position.copy(a.origin);
      S.fill.position.x-=.46;S.fill.position.y-=.419;
      S.fill.intensity=81*glow*(1-ramp(6,10,d));
    }
  }
  S.forest.userData.refresh(x,z);
  for(const q of S.detail)q.obj.visible=Math.abs(q.s+z)<q.r;
}
