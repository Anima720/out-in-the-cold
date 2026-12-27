// Water and varnish share one reflection. At a cut to the forward battery
// the reflected plane rolls and pitches with the ship and only the deck
// samples it. Wide shots return to the stationary mean waterline.
import { THREE as T } from './core.js';
import { Planar } from './planar.js';
import { paintWear,fleetFinish } from './fleet-finish.js';
import { renderSunScene } from './sunlight.js';

function teak(mat,reflect){
  mat.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,reflect,{salt:{value:paintWear()}});
    sh.vertexShader='varying vec3 teakP,teakW;\n'+sh.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nteakP=position;teakW=(modelMatrix*vec4(position,1.)).xyz;');
    sh.fragmentShader=`
      varying vec3 teakP,teakW;
      uniform sampler2D salt,mirrorImage;
      uniform mat4 mirrorVP;
      uniform int mirrorMode;
    `+sh.fragmentShader.replace('#include <lights_physical_fragment>',`
        vec4 patina=texture2D(salt,teakP.xz*vec2(.53,.117));
        vec4 pool=texture2D(salt,teakP.xz*vec2(.113,.076)+vec2(.3,.43));
        float wet=smoothstep(.346,.684,pool.r+.316*(patina.r-.5));
        float dry=1.-wet;
        float seam=1.-smoothstep(.54,.83,texture2D(map,vMapUv).r);
        wet*=1.-.72*seam;
        vec2 ripple=(.5-patina.ba)*vec2(.193,.106)+(.5-pool.ba)*.045;
        diffuseColor.rgb*=mix(vec3(1.089,1.05,.958),vec3(.569,.563,.528),wet);
        diffuseColor.rgb*=.866+patina.r*.238-seam*.247;
        normal=normalize(normal+mat3(viewMatrix)*vec3(ripple.x,0.,ripple.y)*(.38+dry));
        roughnessFactor=mix(.749,.286,wet);
        #include <lights_physical_fragment>`).replace('#include <opaque_fragment>',`
        if(mirrorMode==2){
          vec4 p=mirrorVP*vec4(teakW,1.);
          vec2 pos=.5+.5*p.xy/max(p.w,.001)+ripple*.175;
          float gloss=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
          float fr=.054+.81*pow(gloss,4.);
          vec2 limit=min(pos,1.-pos);
          float safety=smoothstep(.001,.039,min(limit.x,limit.y));
          vec3 shine=textureLod(mirrorImage,pos,.91+dry*2.1).rgb;
          // Forecastle rises above the main deck. Fade to the broad probe
          // lobe by the high part of the stem so it cannot double an anchor.
          float coplanar=1.-smoothstep(.46,1.98,abs(teakP.y-7.94));
          outgoingLight=mix(outgoingLight,shine,wet*fr*safety*coplanar*.866);
          float peak=max(max(outgoingLight.r,outgoingLight.g),outgoingLight.b);
          outgoingLight/=1.+.376*max(0.,peak-.561);
        }
        #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey=()=> 'saltwater on teak';
}

function armour(mat){
  mat.onBeforeCompile=sh=>{
    sh.uniforms.salt={value:paintWear()};
    sh.vertexShader='varying vec2 plate;\n'+sh.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nplate=position.zy;');
    sh.fragmentShader='varying vec2 plate;uniform sampler2D salt;\n'+sh.fragmentShader
      .replace('#include <lights_physical_fragment>',`
        vec4 scour=texture2D(salt,plate*vec2(.119,.126));
        vec4 run=texture2D(salt,plate*vec2(.384,.038));
        float rolling=1.-smoothstep(-.482,2.92,plate.y+.38*scour.r);
        vec2 course=plate*vec2(.116,.514);
        course.x+=.5*floor(course.y);
        vec2 edge=abs(fract(course+.5)-.5)/max(fwidth(course),vec2(.0001));
        float weld=1.-smoothstep(.19,1.016,min(edge.x,edge.y));
        float stains=smoothstep(.586,.93,.614*run.r+.386*scour.r)*smoothstep(1.,4.,plate.y);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.57,.258,.092),stains*.51);
        diffuseColor.rgb*=(.792+.364*scour.r)*(1.-.25*rolling-.22*weld);
        float scum=(1.-smoothstep(.0,.67,abs(plate.y-.25+.19*run.r)))*smoothstep(.17,.786,scour.r);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.278,.313,.322),.29*scum);
        roughnessFactor=clamp(.597-.21*rolling+.224*(run.r-.5)+.267*stains,.191,.913);
        normal=normalize(normal+mat3(viewMatrix)*vec3(0.,run.a-.5,scour.b-.5)*.117);
        #include <lights_physical_fragment>`);
  };
  mat.customProgramCacheKey=()=> 'hull weld and salt';
}

export function navalFinish(kit,scene,ship){
  fleetFinish(kit.mats.coat);fleetFinish(kit.mats.metal);
  armour(kit.mats.strake);
  const mirror=kit.own(new Planar());
  const surface=scene.getObjectByName('swell and bow wake');
  const u={mirrorVP:{value:mirror.vp},mirrorMode:{value:0},mirrorImage:{value:null}};
  Object.assign(surface.material.uniforms,u);
  teak(kit.mats.planking,u);
  const origin=new T.Vector3(),normal=new T.Vector3();
  const deck=[];
  ship.traverse(o=>{
    if(o.isMesh&&(o.material===kit.mats.planking||o.material===kit.mats.contact))deck.push(o);
  });
  return (r,camera,sun,q,t)=>{
    u.mirrorImage.value=null;u.mirrorMode.value=0;
    const close=t>=.78&&t<2.08;
    const height=q==='high'?360:q==='medium'?216:0;
    mirror.size(height*16/9,height);
    if(!height)return;
    normal.set(0,1,0);origin.set(0,-16,0);
    if(close){
      normal.transformDirection(ship.matrixWorld);
      origin.set(0,7.93,-81).applyMatrix4(ship.matrixWorld);
    }
    if(!mirror.project(camera,origin,normal))return;
    const previous=r.getRenderTarget();
    surface.visible=false;
    if(close)for(const part of deck)part.visible=false;
    try{
      r.setRenderTarget(mirror.target);r.clear();
      renderSunScene(r,scene,mirror.camera,sun);
      u.mirrorImage.value=mirror.target.texture;u.mirrorMode.value=close?2:1;
    }finally{
      r.setRenderTarget(previous);
      surface.visible=true;
      if(close)for(const part of deck)part.visible=true;
    }
  };
}
