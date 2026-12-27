// Long Watch uses the same surveyed ground and contact height as the
// campaign. Add a metre-space layer for packed lanes and work lighting.
import { THREE as T, mulberry32, clamp, smooth } from './core.js';
import { snowBrush } from './north-snow.js';
import { fieldworks } from './station-perimeter.js';
import { lamps } from './station-yard.js';

const bulbs=[[0,3.05,5.81,6.9,5.02],[-4.6,2.57,-5.46,3.72,3.74],
  [4.6,2.57,-5.46,3.72,3.74],[-1.6,2.52,-5.34,1.66,2.94]];
const ceiling=[[-4,3.86,0,4.3,5.1],[0,3.86,0,6.2,5.6],[4,3.86,0,4.3,5.1]];

// First-person weapons have a separate scene. Evaluate the actual lamp
// cones at the user's hands and blend their directions in world space.
export function sampleWorkLight(x,y,z,out,grid){
  let power=0;
  out.set(0,0,0);
  if(grid&&!grid.power.value){out.y=1;return 0;}
  const inside=Math.abs(x)<7.86&&Math.abs(z)<4.89&&y<4.18;
  for(const [lx,ly,lz,energy,r] of (inside?ceiling:bulbs)){
    if(!inside&&(z*lz<0||y>4.26))continue;
    const dx=lx-x,dy=ly-y,dz=lz-z,d2=dx*dx+dy*dy+dz*dz;
    if(d2>r*r)continue;
    const weight=energy/(1+d2)*smooth(1-d2/(r*r));
    const k=weight/Math.sqrt(d2+.0001);
    out.x+=dx*k;out.y+=dy*k;out.z+=dz*k;power+=weight;
  }
  if(!inside)for(let i=0;i<lamps.length;i++){
    if(grid&&!grid.pools.value[i].w)continue;
    const [lx,lz,h,tx,tz,r]=lamps[i];
    const t=1-y/h;
    if(t<=0)continue;
    const dx=lx-x,dy=h-y,dz=lz-z,ax=tx-lx,az=tz-lz;
    const u=dx+ax*t,v=dz+az*t,projection=u*ax+v*az;
    // Radial distance to the slanted axis, including the oval hot spot
    // formed when the pool meets a horizontal snow surface.
    const rho2=u*u+v*v-projection*projection/(h*h+ax*ax+az*az);
    const width=r*t+.46;
    if(rho2>=width*width)continue;
    const weight=.87*smooth(1-Math.sqrt(Math.max(0,rho2))/width);
    const k=weight/Math.sqrt(dx*dx+dy*dy+dz*dz+.0001);
    out.x+=dx*k;out.y+=dy*k;out.z+=dz*k;power+=weight;
  }
  if(power>.00001)out.normalize();
  else out.set(0,1,0);
  return clamp(power,0,1);
}

// R wheel compression, G tread and dirt, B ambient occlusion, A light.
// Low quality retains these shadows even without a depth-map pass.
function trackBed(){
  const {paint,finish}=snowBrush([-38,-44,76,80],1216,1280);
  const rng=mulberry32(619);
  function convoy(knots,gauge,strength){
    const path=new T.CatmullRomCurve3(knots.map(([x,z])=>new T.Vector3(x,0,z)));
    const pts=path.getSpacedPoints(Math.ceil(path.getLength()/.114));
    for(let i=1;i<pts.length;i++){
      const p=pts[i],v=p.clone().sub(pts[i-1]).normalize();
      const a=Math.atan2(v.x,v.z),pressure=strength*(.76+.13*Math.sin(i*.161)+.11*rng());
      for(const side of [-1,1]){
        const x=p.x+side*gauge*v.z,z=p.z-side*gauge*v.x;
        paint(0,x,z,.124,.074,.16,pressure,a);
        // Alternating diagonal rubbers leave broken edges and crushed
        // ridges in the grooves, including along the curved approaches.
        if(i%2===0)for(const half of [-1,1]){
          const u=half*.082;
          paint(1,x+u*v.z,z-u*v.x,.084,.022,.051,pressure*(.74+.26*rng()),a+half*.49);
        }
        if(rng()<.35){
          const u=(rng()-.5)*.94;
          paint(1,x+u*v.z,z-u*v.x,.017+rng()*.065,.026,.088,rng()*.71,a);
        }
      }
    }
  }
  convoy([[2.1,-45],[-.11,-32],[-1.02,-26],[-7.38,-20.91],[-11,-15]],.747,.83);
  convoy([[.18,34],[-.15,24],[-1.52,19],[-5.7,13.5],[-9.63,9.33],[-11.74,5.04]],.76,.74);
  convoy([[-37,-12.5],[-23,-12.5],[-17.7,-11],[-13.6,-8.5]],.888,.76);
  convoy([[37,-4.76],[24,-4.5],[16,-6.8],[12,-8]],.864,.79);
  convoy([[-20.5,-43],[-20.5,-29],[-20.2,-23],[-17,-18.5]],.855,.65);
  convoy([[37,-27.2],[25,-27.5],[19,-26],[13,-22]],.82,.65);
  // Alternate toe and heel marks along the frequently walked routes.
  function boots(knots){
    const path=new T.CatmullRomCurve3(knots.map(([x,z])=>new T.Vector3(x,0,z)));
    const pts=path.getSpacedPoints(Math.ceil(path.getLength()/.55));
    for(let i=1;i<pts.length;i++){
      const p=pts[i],v=p.clone().sub(pts[i-1]).normalize();
      const side=i%2?1:-1,u=side*(.08+.086*rng());
      const x=p.x+v.z*u,z=p.z-v.x*u,a=Math.atan2(v.x,v.z)+side*.138;
      const k=.46+rng()*.42;
      paint(0,x,z,.134,.231,.25,.26,a);
      paint(1,x+.064*v.x,z+.064*v.z,.061,.067,.055,k,a);
      paint(1,x-.091*v.x,z-.091*v.z,.045,.038,.056,k*.94,a);
    }
  }
  boots([[-6,-11],[-2,-9.2],[.3,-7],[-1.1,-5.59],[-6,-5.97],[-8.73,-4.43]]);
  boots([[.29,-7.87],[.77,-6.33],[5.3,-5.61],[8.79,-4.98],[10.82,-1.42]]);
  boots([[.39,-8.21],[3.7,-10.86],[5.5,-13.3],[7.6,-16.43]]);
  boots([[-.5,5.28],[.32,8.11],[-.07,13.67],[-1.18,18.15]]);
  for(const [x,z,w,d] of fieldworks){
    paint(2,x,z,w*.5,d*.5,.39,.98);
    for(let i=1;i<7;i++){
      const k=i/6;
      paint(2,x-k*1.04,z+k*2.06,w*.5,d*.5,.39+k*.39,.64-.37*k);
    }
  }
  for(const side of [-1,1]){
    paint(2,side*4,-7.25,2.19,.35,.44,.95);
    // A low berm intercepts the light that would spill from the north
    // windows, with a separate soft pool behind the line.
    paint(3,side*4.49,-6.11,2.99,1.78,.11,.56,0,true);
    paint(3,side*4.6,-7.28,3.23,1.67,.18,.26,0,true);
    paint(3,side*20.1,-30.71,3.6,6.17,.21,.37,0,true);
  }
  paint(3,0,6.58,3.76,3.92,.1,1,0,true);
  return finish();
}

function lanes(base){
  const {map,rect}=trackBed();
  const mat=base.clone(),setup=base.onBeforeCompile;
  mat.name='Long Watch / compacted snow and ice';
  mat.customProgramCacheKey=()=> 'relay-night-road';
  mat.onBeforeCompile=(sh,r)=>{
    setup.call(base,sh,r);
    sh.uniforms.trackBed={value:map};
    sh.uniforms.trackRect={value:rect};
    sh.fragmentShader='uniform sampler2D trackBed; uniform vec4 trackRect;\n'+sh.fragmentShader
      .replace('#include <color_fragment>',`
        vec2 routeUV=(vSite-trackRect.xy)*trackRect.zw;
        vec2 roadEdge=min(routeUV,1.-routeUV);
        vec4 lanes=texture2D(trackBed,routeUV)*smoothstep(.0,.036,min(roadEdge.x,roadEdge.y));
        float closeUp=1.-smoothstep(7.,29.,rangeN);
        vec4 snowDetail=texture2D(driftPattern,windUV*6.7);
        float powder=snowDetail.b-.5;
        float salt=closeUp*powder;
        float groove=clamp(lanes.r*(.47+.86*snowDetail.b),0.,1.);
        float cutRubber=lanes.g*(.67+.68*snowDetail.b);
        float slush=clamp(.39*groove+.65*cutRubber,0.,1.);
        float tire=clamp(.32*groove+.43*cutRubber,0.,1.);
        diffuseColor.rgb*=vec3(.941,.977,1.)+vec3(.295*salt);
        diffuseColor.rgb*=1.-.64*lanes.b;
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.42,.43,.46),groove);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.047,.038,.031),slush*slush*.92);
        #include <color_fragment>
      `)
      .replace('#include <lights_physical_fragment>',`
        // Resolve ridges in the packed tread at walking distances.
        // Derivatives are in view space, so the ruts follow sloped snow.
        vec3 tx=dFdx(-vViewPosition),tz=dFdy(-vViewPosition);
        vec3 du=cross(tz,normal),dv=cross(normal,tx);
        float sig=dot(tx,du);
        vec3 rut=du*dFdx(tire)+dv*dFdy(tire);
        normal=normalize(normal+closeUp*(mat3(viewMatrix)*vec3(snowDetail.r-.5,0.,snowDetail.g-.5)*.27
                 +rut*(.022*sign(sig)/max(.000002,abs(sig)))));
        roughnessFactor=mix(roughnessFactor,.266+.17*snowDetail.b,groove);
        #include <lights_physical_fragment>
      `)
      .replace('#include <aomap_fragment>',`
        #include <aomap_fragment>
        float beamN=(worn.g*.628+lanes.a*.465)*circuit*(1.-.71*max(worn.r,lanes.b))*(.97+.27*salt);
        vec3 tungsten=vec3(.497,.233,.058);
        reflectedLight.indirectDiffuse+=tungsten*beamN*spillPower*diffuseColor.rgb;
        reflectedLight.indirectSpecular+=tungsten*beamN*spillPower*groove*.052;
      `);
  };
  return mat;
}

export function nightApron(station){
  const group=new T.Group();
  group.name='Long Watch / work lights';
  station.perimeter.root.add(group);
  // These short-range bulbs illuminate moving armour, weapons and snow
  // sacks as well as the masonry. The outlying towers use the baked mask.
  for(const [x,y,z,energy,radius] of bulbs){
    const bulb=new T.PointLight(0xffbc79,energy,radius,1.78);
    bulb.userData.power=energy;bulb.position.set(x,y,z);group.add(bulb);
  }
  return {group,day:station.ground.material,snow:lanes(station.ground.material)};
}
