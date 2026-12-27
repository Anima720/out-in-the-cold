// Shadowed gullies and wind-scoured strata beyond the headframe.
// A static horizon bake avoids a second mountain shadow atlas. Probe along
// the actual nonuniform mesh, so neither the central hole nor distant knots
// require resampling the full procedural terrain every frame.
import { THREE as T,clamp,smooth } from './core.js';
import { M } from './mats.js';
import { noiseMap } from './cinematic-sky.js';

const directions=[[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]];
export function ridgeExposure(earth,width) {
  const p=earth.attributes.position.array,count=p.length/3,rows=count/width;
  const data=new Float32Array(count*2);
  for(let n=0;n<count;n++){
    const ix=n%width,iy=(n-ix)/width,i=n*3;
    const x=p[i],y=p[i+1],z=p[i+2];
    if(y<1.2){data[2*n]=data[2*n+1]=1;continue;}
    let sky=0,sun=1;
    for(let d=0;d<8;d++){
      const [dx,dy]=directions[d];
      let high=0;
      // The key is over the north-west sill, at (-76,47,-68).
      for(let step=1;step<=(d===5?42:17);step+=step<5?1:step<12?2:4){
        const u=ix+dx*step,v=iy+dy*(d===5?Math.round(.895*step):step);
        if(u<0||u>=width||v<0||v>=rows)break;
        const q=3*(v*width+u),a=p[q]-x,b=p[q+2]-z;
        const run=Math.sqrt(a*a+b*b);
        const rise=p[q+1]-y-.13;
        if(rise<=0)continue;
        const slope=rise/Math.max(.15,run);
        if(d===5)sun=Math.min(sun,1-smooth((slope-.36)/.225));
        if(step<18)high=Math.max(high,slope*(1-.017*Math.min(run,33)));
      }
      sky+=1/(1+high*high);
    }
    data[2*n]=clamp(sky*.125,.19,1);
    data[2*n+1]=sun;
  }
  earth.setAttribute('terrainLight',new T.BufferAttribute(data,2));
}

export function mountainMaterial(snow) {
  const m=snow.clone();
  m.name='Faulted quartzite / wind crust';
  m.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{
      strataMap:{value:M.rock.map},strataNormal:{value:M.rock.normalMap},
      windNoise:{value:noiseMap()}
    });
    const vary='varying vec3 vCliff,vCliffN; varying vec2 vHorizon;\n';
    shader.vertexShader=vary+'attribute vec2 terrainLight;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n vCliff=position;vCliffN=normal;vHorizon=terrainLight;');
    shader.fragmentShader=vary+'uniform sampler2D strataMap,strataNormal,windNoise;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        // Unfold the steep faces along the bedding. A second texture with
        // a different strike prevents a repeated pattern at the horizon.
        vec3 cliffNormal=normalize(vCliffN);
        float altitude=smoothstep(1.,7.8,vCliff.y);
        vec2 faceUV=vec2(dot(vCliff.xz,vec2(.83,-.56)), vCliff.y+.205*vCliff.x-.166*vCliff.z);
        vec2 wash=texture2D(windNoise,(faceUV+vec2(46.,3.))/1482.).rg-.5;
        vec2 rip=texture2D(windNoise,(faceUV.yx+vec2(16.,-9.))/359.).rg-.5;
        vec2 bedding=(faceUV+wash*1.29+rip*.36)*vec2(.049,.081);
        vec3 layer=texture2D(strataMap,bedding).rgb;
        vec3 split=texture2D(strataMap,vec2(bedding.x*2.78+bedding.y*.44,bedding.y*4.81)).rgb;
        vec3 bumps=texture2D(strataNormal,bedding).xyz*2.-1.;
        float strata=texture2D(windNoise,(faceUV+wash*2.74)*vec2(.00136,.0058)).b;
        float vein=1.-3.1*abs(strata-.49);
        float ledge=dot(split,vec3(.24,.66,.1));
        float frostLine=cliffNormal.y+.395*wash.x+.255*rip.x+.26*bumps.y+.042*vein+.41*(ledge-.18);
        float ice=smoothstep(.47,.725,frostLine);
        vec3 rock=vec3(.026,.028,.032)+(.57*layer+.4*split)*vec3(.8,.812,.825);
        vec3 cap=mix(vec3(.56,.666,.743),vec3(.96,1.,1.),smoothstep(.52,.95,frostLine));
        vec3 shell=mix(rock,cap,ice);
        vec3 shade=mix(vec3(.27,.34,.42),vec3(1.),vHorizon.x*vHorizon.x);
        shade*=mix(vec3(.48,.61,.835),vec3(1.08,.99,.938),vHorizon.y);
        shell*=shade*(.92+.28*bumps.y+.133*vein*(1.-ice));
        diffuseColor.rgb=mix(diffuseColor.rgb,max(vec3(.003),shell),altitude*.915);
      `)
      .replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        vec3 strataDetail=mat3(viewMatrix)*vec3(bumps.x*.82,bumps.y,-bumps.x*.56);
        normal=normalize(normal+strataDetail*(altitude*mix(.93,.241,ice)));
      `)
      .replace('#include <lights_fragment_end>',`
        #include <lights_fragment_end>
        reflectedLight.directDiffuse*=mix(1.,.23+.77*vHorizon.y,altitude);
        // Keep a faint amber glint on sunlit crests above the cold troughs.
        float rim=pow(clamp(1.-dot(normal,normalize(vViewPosition)),0.,1.),3.);
        totalEmissiveRadiance+=vec3(.31,.189,.094)*clamp(rim,0.,1.)*vHorizon.y*altitude*ice;
      `);
  };
  m.customProgramCacheKey=()=> 'faulted-quarry-v1';
  return m;
}
