// The wind pattern is shared. The static shadow, footfall and working-light
// masks are built in the local metre grid of each exterior just once. They
// stay on the ground when the camera moves, including without shadow maps.
import { THREE, mulberry32, smooth, clamp } from './core.js';

import { crust } from './winter-crust.js';
let wind;
function texture(data,w,h,tile=false) {
  const t=new THREE.DataTexture(data,w,h);
  if(tile)t.wrapS=t.wrapT=THREE.RepeatWrapping;
  t.generateMipmaps=true;
  t.magFilter=THREE.LinearFilter;
  t.minFilter=THREE.LinearMipmapLinearFilter;
  t.anisotropy=2;
  t.needsUpdate=true;
  return t;
}
function windSlopes() {
  const N=256, heights=new Float32Array(N*N),bytes=new Uint8Array(N*N*4);
  const random=mulberry32(7724);
  // Periodic, wind-stretched ridges. Store slopes as well as the elevation
  // so no neighbouring height samples or screen-space noise are needed.
  for(const [nx,ny,gain] of [[5,3,.54],[11,6,.28],[27,8,.11],[61,13,.049],[117,21,.021]]) {
    const field=Float32Array.from({length:nx*ny},()=>random()*2-1);
    for(let y=0;y<N;y++){
      const f=y*ny/N, j=f|0, a=j*nx,b=(j+1)%ny*nx, v=smooth(f-j);
      for(let x=0;x<N;x++){
        const h=x*nx/N,i=h|0,k=(i+1)%nx,u=smooth(h-i);
        heights[y*N+x]+=gain*((field[a+i]*(1-u)+field[a+k]*u)*(1-v)+(field[b+i]*(1-u)+field[b+k]*u)*v);
      }
    }
  }
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const i=y*N+x;
    const dx=heights[y*N+(x+1)%N]-heights[y*N+(x+N-1)%N];
    const dz=heights[(i+N)%(N*N)]-heights[(i+N*N-N)%(N*N)];
    bytes[i*4]=clamp(128-433*dx,0,255);
    bytes[i*4+1]=clamp(128-636*dz,0,255);
    bytes[i*4+2]=128+126*heights[i];
    bytes[i*4+3]=random()*255;
  }
  return texture(bytes,N,N,true);
}

export function snowBrush([x0,z0,w,h],W,H) {
  const sx=W/w,sz=H/h,data=new Uint8Array(W*H*4);
  // RGBA = short-range occlusion, light spill, compressed snow, long shadow.
  // Smooth falloffs are in metres and both ends of the atlas fade out.
  function paint(channel,x,z,rx,rz,softness,strength,angle=0,round=false) {
    const cs=Math.cos(angle),sn=Math.sin(angle);
    const ex=rx*Math.abs(cs)+rz*Math.abs(sn)+softness,ez=rx*Math.abs(sn)+rz*Math.abs(cs)+softness;
    const xa=Math.max(0,Math.floor((x-ex-x0)*sx)), xb=Math.min(W,Math.ceil((x+ex-x0)*sx));
    const za=Math.max(0,Math.floor((z-ez-z0)*sz)), zb=Math.min(H,Math.ceil((z+ez-z0)*sz));
    const fall=1/softness;
    for(let j=za;j<zb;j++){
      const dz=(j+.5)/sz+z0-z;
      for(let i=xa;i<xb;i++){
        const dx=(i+.5)/sx+x0-x;
        const a=Math.abs(dx*cs-dz*sn),b=Math.abs(dx*sn+dz*cs);
        const m=round ? Math.sqrt(a*a/(rx*rx)+b*b/(rz*rz)) :
          Math.sqrt(Math.max(0,a-rx)**2+Math.max(0,b-rz)**2)*fall;
        if(m>=1)continue;
        const k=(j*W+i)*4+channel;
        data[k]=Math.max(data[k],255*strength*(1-m*m*(3-2*m)));
      }
    }
  }
  function contact(x,z,sx,sz,height){
    const pen=.39+Math.min(1.16,height*.3);
    paint(0,x,z,sx,sz,pen,.58);
    paint(0,x,z,sx,sz,.29,.92);
    const extent=Math.min(5.3,height)*.88;
    for(let j=1;j<=6;j++){
      const t=extent*j/6;
      paint(3,x-.64*t,z+t,sx,sz,.46+.36*t,.92-.074*j);
    }
  }
  function finish(){
    return {map:texture(data,W,H),rect:new THREE.Vector4(x0,z0,1/w,1/h)};
  }
  return {contact,paint,finish};
}

function field(zone,boxes,lamps) {
  const yard=zone==='yard',ridge=zone==='ridge';
  const area=ridge?[-24,-212,48,228]:yard?[-25,-55,50,80]:[-26,-50,62,96];
  const {paint,contact,finish}=snowBrush(area,ridge?256:640,ridge?1152:960);
  const random=mulberry32(3492);
  for(const [a,b,c,d,e,f,,tag] of boxes){
    if(tag==='inv'||tag==='glass'||e-b<.16||(!ridge&&b>.29))continue;
    contact((a+d)*.5,(c+f)*.5,(d-a)*.5,(f-c)*.5,e-b);
  }
  if(!ridge){
    // The two track beds converge on the diverter. Keep snow between the
    // sleepers, with the darkest compression just outboard of the rail.
    const split=yard?3:11, slope=yard?.19:.24155;
    for(const a of [0,Math.atan(slope)]) {
      const len=a?45:61, dx=-Math.sin(a),dz=-Math.cos(a);
      const x=a?dx*len:0,z=a?split+dz*len:-7;
      paint(3,x,z,1.43,len,.91,.82,a);
      for(const sign of [-1,1]) {
        paint(0,x+sign*.77*Math.cos(a),z-sign*.77*Math.sin(a),.079,len,.4,.77,a);
        paint(2,x+sign*1.33*Math.cos(a),z-sign*1.33*Math.sin(a),.27,len,.49,.61,a);
      }
    }
    const routes=yard?
      [[[1.2,19],[2.39,11],[2.6,4.4],[-3.3,-.4],[-10,-4.8]],
       [[-9.5,-3.6],[-4.3,-9],[1.6,-11.3],[9.3,-16.1],[11.9,-19]],
       [[9.9,-16],[6.7,-18.8],[3.3,-25],[5.78,-27.55]],
       [[-.35,-21],[-2,-27.2],[-1.4,-34],[.69,-42]]]:
      [[[15.28,41],[14.15,28.1],[14.34,21.8]],[[9.91,18.89],[6.68,17],[3.13,11.35]],
       [[2.86,12.4],[1.8,9.18],[-1.08,7.3]],[[3.7,10.7],[8.4,3.1],[9.44,-5.64]],
       [[10,-8.55],[11.9,-19.1],[12.71,-25.6]]];
    let side=1;
    for(const path of routes)for(let p=1;p<path.length;p++){
      const [x,z]=path[p-1],dx=path[p][0]-x,dz=path[p][1]-z;
      const L=Math.hypot(dx,dz),angle=Math.atan2(dx,dz);
      paint(2,x+dx*.5,z+dz*.5,.36,L*.49,.69,.3,angle);
      for(let s=.08;s<L;s+=.49+.22*random()){
        side*=-1;
        const offset=side*(.077+.076*random()),px=x+(s*dx+offset*dz)/L,pz=z+(s*dz-offset*dx)/L;
        const angleFoot=angle+side*.14,r=.53+.27*random();
        const ox=.084*Math.sin(angleFoot),oz=.084*Math.cos(angleFoot);
        paint(2,px+ox,pz+oz,.059,.076,.049,r,angleFoot);
        paint(2,px-ox,pz-oz,.051,.041,.046,r*.93,angleFoot);
        paint(0,px,pz,.04,.112,.067,.112+.14*random(),angleFoot);
      }
    }
  }
  if(yard){
    for(const [x,z,side] of lamps){
      paint(1,x+side*1.65,z,3.87,4.59,.1,.92,0,true);
      contact(x,z,.15,.15,5.3);
    }
    for(const [x,z] of [[-10,-5.6],[12,-20.2]]){
      for(const side of [-1,1])paint(1,x+side*3.69,z+.44,2.49,4,.1,.67,0,true);
      paint(1,x,z+.64,2.29,4.61,.1,.7,0,true);
    }
    contact(.8,-46.27,1.42,2.94,2.87);
    contact(9.29,-17.8,.86,.74,.55);
  }else if(ridge){
    contact(-2.38,-4.84,1.5,3.94,2.7);
  }else{
    paint(1,14.4,23.09,4.65,5.14,.1,.93,0,true);
    paint(1,9.63,19.05,3.61,2.87,.1,.66,0,true);
    paint(1,9.56,-6.14,3.13,3.58,.1,.83,0,true);
    paint(3,14.4,19.0,4.41,3.53,.82,1);
    paint(3,9.56,-6.2,2.08,1.78,.9,.92);
  }
  return finish();
}

export function northernSnow(s,zone,lamps=[]) {
  const high=zone==='ridge',source=high?s.ground:zone==='yard'?s.mats.ground:s.mats.bed;
  const power=zone==='yard'?s.beam.uniforms.gain:{value:high?0:1};
  if(zone==='rail')s.lightSpill=power;
  const ground=s.root.children.find(o=>o.material===source&&o.isMesh);
  if(!ground)return;
  surfaceSnow(ground,field(zone,s.boxes,lamps),power,'North snow / '+zone,high);
}

export function surfaceSnow(ground,{map,rect},power,name,high=false){
  const source=ground.material, mat=ground.material=source.clone();
  mat.name=name;ground.userData.snowSurface=true;
  mat.normalScale.multiplyScalar(high?.87:.79);
  mat.roughness=Math.max(mat.roughness,.88);
  wind??=windSlopes();
  const crystals=crust();
  mat.onBeforeCompile=(sh,renderer)=>{
    // The ridge has its own bedrock on the steep faces.
    if(high)source.onBeforeCompile(sh,renderer);
    sh.uniforms.siteMask={value:map};
    sh.uniforms.siteRect={value:rect};
    sh.uniforms.driftPattern={value:wind};
    sh.uniforms.crustN={value:crystals};
    sh.uniforms.spillPower=power;
    if(power.pools){
      sh.uniforms.poolLight=power.pools;
      sh.uniforms.shattered=power.damaged;
      sh.fragmentShader='uniform vec4 poolLight[8];uniform float shattered;\n'+sh.fragmentShader;
    }
    sh.vertexShader='varying vec2 vSite;\n'+sh.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nvSite=position.xz;');
    sh.fragmentShader=`
      varying vec2 vSite;
      uniform sampler2D siteMask, driftPattern, crustN;
      uniform vec4 siteRect;
      uniform float spillPower;
      `+sh.fragmentShader
      .replace('#include <map_fragment>',`
        #include <map_fragment>
        vec2 siteUV=(vSite-siteRect.xy)*siteRect.zw;
        vec2 rim=min(siteUV,vec2(1.)-siteUV);
        vec4 worn=texture2D(siteMask,siteUV)*smoothstep(.005,.05,min(rim.x,rim.y));
        float circuit=1.;
        ${power.pools?`
          if(shattered>0.&&worn.g>.0001){
            for(int i=0;i<8;i++){
              vec4 bulb=poolLight[i];
              float dx=distance(vSite,bulb.xy)/bulb.z;
              circuit*=mix(smoothstep(1.02,1.63,dx),1.,bulb.w);
            }
          }`:''}
        vec2 windUV=mat2(.856,-.517,.517,.856)*vSite;
        // A second scale of the same mip-filtered slope map bends the
        // repeating ridges beneath the authored tracks and footprints.
        vec4 shelf=texture2D(driftPattern,windUV*.013+vec2(.28,.39));
        windUV=windUV*.036+vec2(shelf.b*.062,0.);
        vec4 drift=texture2D(driftPattern,windUV);
        float rangeN=length(vViewPosition);
        vec2 mineralUV=vSite+vec2(.23*drift.b,-.32*shelf.g);
        vec4 crust=texture2D(crustN,mineralUV*.328);
        vec4 dustN=texture2D(crustN,mat2(.051,.117,-.117,.051)*mineralUV);
        float crispN=1.-smoothstep(4.,29.,rangeN);
        float materialN=crispN*((crust.b-.52)*.43+(dustN.b-.52)*.19);
        float shadeN=worn.r*.58+worn.a*.23;
        float pressN=worn.b*(.78+.41*drift.b);
        float coverN=clamp(.78*drift.b+.49*shelf.b-.135,0.,1.);
        diffuseColor.rgb*=mix(vec3(.66,.763,.918),vec3(1.035,1.022,1.0),coverN);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.45,.46,.49),pressN);
        diffuseColor.rgb*=vec3(1.)-shadeN*vec3(1.,.94,.83);
        diffuseColor.rgb*=1.+materialN;
        float gritN=crispN*(1.-smoothstep(.09,.247,crust.b))*(.28+.55*shadeN+.46*pressN);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.082,.066,.055),gritN);
      `)
      .replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        vec2 slope=(drift.rg-.5)*vec2(.48,.36)+(shelf.rg-.5)*vec2(.23,.15);
        slope=mat2(.856,.517,-.517,.856)*slope;
        normal=mix(normal,nonPerturbedNormal,.13+.51*smoothstep(13.,43.,rangeN));
        normal=normalize(normal+mat3(viewMatrix)*vec3(slope.x,0.,slope.y)*
          (1.-smoothstep(12.,69.,rangeN))*(1.-.74*pressN));
        vec2 crystalsN=(crust.rg-.5)*.29+(dustN.rg-.5)*.135;
        normal=normalize(normal+mat3(viewMatrix)*vec3(crystalsN.x,0.,crystalsN.y)*crispN);
        roughnessFactor=clamp(max(roughnessFactor,.73-.076*coverN)-.08*pressN+materialN*.58,.51,1.);
      `)
      .replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        float warmN=worn.g*spillPower*circuit*(1.-.74*worn.r);
        totalEmissiveRadiance+=vec3(.252,.113,.031)*warmN*diffuseColor.rgb;
        float facet=dot(normalize(vViewPosition),normal);
        float glints=smoothstep(.57,.96,crust.a)*smoothstep(.32,.87,facet)*crispN;
        totalEmissiveRadiance+=vec3(.123,.174,.22)*glints*(1.-shadeN)*(.46+warmN);
      `);
  };
  mat.customProgramCacheKey=()=>high?'northRidgeSnow':power.pools?'station-lamps':'northYardSnow';
}
