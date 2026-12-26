// The airborne view continues the existing station plateau. Its 560 m snow
// mesh, shadow receivers, collision surface and roads inside the yard stay
// exactly where they are when a support camera is released.
import { THREE as T, G, clamp, lerp, smooth, mulberry32 } from './core.js';
import { ground5, S } from './station.js';
import { M } from './mats.js';
import { W } from './world.js';
import { TREE } from './trees.js';
import { Panels, TAU, sides } from './motor-kit.js';
import { WireBatch } from './wire-batch.js';

const {abs,max,min,hypot,sin,cos,floor}=Math;
const edge=280,steps=180,stride=steps*4,water=-36;
const ramp=(a,b,x)=>smooth((x-a)/(b-a));
const riverX=z=>762+153*sin(.0031*z)+68*sin(.0084*z+.51)+29*cos(.014*z-1.32);
const riverWidth=z=>54+11*sin(.005*z)+8*cos(.015*z)+46*ramp(250,640,z)*(1-ramp(895,1130,z));
const passZ=-825,passX=riverX(passZ);

// Both tracks pick up at the ends of the ruts drawn by station-finish.
// The east-west branch follows a bench in the northern ridge and straightens
// before it crosses the river. Distances are interpolated on the land mesh,
// so even grazing-angle views cannot separate the asphalt from the snow.
function roadX(z){
  return z<0?
    4+ramp(263,769,-z)*(-131+151*sin(.005*z)+67*sin(.0084*z+.4)+.25*(z+820)):
    .5+ramp(258,653,z)*(91+83*sin(.0041*z)+78*cos(.0082*z)+.15*(z-600));
}
function roadZ(x){
  return passZ+(1-ramp(36,307,x))*(117*sin(x*.0057)-89*cos(x*.0092)+.13*x)
    +ramp(1090,1440,x)*(108*sin(.0071*x)+.23*(x-1050));
}

function snowfield(){
  const rng=mulberry32(53981),sheet=new Float32Array(256*256);
  for(let i=0;i<sheet.length;i++)sheet[i]=rng()*2-1;
  function noise(x,z){
    const ix=floor(x),iz=floor(z),a=ix&255,b=(ix+1)&255;
    const c=(iz&255)*256,d=((iz+1)&255)*256;
    const dx=smooth(x-ix),dz=smooth(z-iz);
    return lerp(lerp(sheet[a+c],sheet[b+c],dx),lerp(sheet[a+d],sheet[b+d],dx),dz);
  }
  function sample(x,z,out){
    const ring=max(abs(x),abs(z)),range=hypot(x,z);
    const high=ramp(1495,2170,range),far=ramp(2040,2940,range);
    const along=x-roadX(z),across=z-roadZ(x);
    const lane=min(abs(along),abs(across)),span=abs(x-passX);
    const bridge=(1-ramp(21,54,abs(z-passZ)))*(1-ramp(229,334,span));
    const warp=noise(x*.0025,z*.0025);
    const u=x+117*warp,v=z+97*noise(z*.0034,x*.0034);
    const a=noise(u*.0026,v*.0021),b=noise(u*.0086,v*.0077);
    const c=noise(x*.021,z*.023),crag=noise(x*.042,z*.046);
    const dale=noise(x*.0053,z*.0044);
    // Long, oblique watersheds break into ranges behind a lower shelf.
    // Keep the finest gullies out of the distant skyline and use them to
    // vary snow deposition on the slopes instead.
    const spur=1-abs(.83*a+.264*b+.042*c);
    const crest=.91-abs(noise((u+.43*v)*.0037,(v-.21*u)*.0021));
    const shoulder=ramp(1410,1720,range)*(1-far);
    const ridges=shoulder*(45+31*dale+21*b+19*warp)
      +high*(15+156*spur*spur+128*crest+63*dale+36*b+11*c+5*crag)
      +far*(132+101*warp+147*spur+31*b);
    const flow=abs(x-riverX(z))-riverWidth(z)+10*c+4.4*crag;
    const inlet=(hypot((x+1048+.31*(z-445))*.54,z-445)-126+23*b+9*c);
    const shore=min(flow,inlet);
    const grades=(1-ramp(7,26,lane))*(1-high);
    let h=1.7+12.3*a+5.9*b+2.72*c+1.22*crag+7.1*dale+6.4*sin(.0023*(x-z));
    h=lerp(h,h*.54,grades);
    h=lerp(h,1.62,bridge);
    h=lerp(water,min(24.4,h)+max(0,ridges),ramp(0,131-61*bridge,shore));
    const join=ramp(edge,430,ring);
    if(join<1)h=lerp(ground5(x,z)-.01,h,join);
    const grove=(.46+.54*b+.46*c+.25*crag+.31*dale)
      *ramp(1,54,shore)*ramp(6,25,lane)*(1-ramp(1380,2110,range));
    out[0]=h;
    out[1]=along;out[2]=across;out[3]=shore;
    out[4]=clamp(grove,0,1);out[5]=crag*.21+c*.51+b*.28;
  }
  return sample;
}

function landMaterial(source,shade){
  // Inherit the same drift normals, grain, exposure and direct light as the
  // original snow. The transition at the perimeter only introduces relief,
  // tree shade, darker slate and the blue-green skin of frozen water.
  const m=source.clone();
  m.name='Northern watershed';
  m.onBeforeCompile=(sh,renderer)=>{
    source.onBeforeCompile(sh,renderer);
    sh.uniforms.shale={value:M.rock.map};
    sh.uniforms.glacier={value:M.ice.map};
    sh.uniforms.canopyShade={value:shade};
    sh.vertexShader=`
      attribute vec3 routes;attribute vec2 valley;
      varying vec3 vLane,vRelief,vLand;
      `+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        vLane=routes;vRelief=vec3(valley,normal.y);vLand=position;`);
    sh.fragmentShader=`
      varying vec3 vLane,vRelief,vLand;
      uniform sampler2D shale,glacier,canopyShade;
      `+sh.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec2 mapP=vLand.xz;
        vec2 ruv=mapP*.0117+vec2(vLand.y*.004,vLand.y*.013);
        vec3 slateF=texture2D(shale,ruv).rgb;
        float rift=texture2D(shale,ruv*vec2(2.17,.27)).g;
        float stone=slateF.g+rift-.203;
        float outward=smoothstep(280.,392.,max(abs(mapP.x),abs(mapP.y)));
        float alpine=smoothstep(87.,476.,vLand.y);
        float shear=vRelief.z+.51*stone+.235*vRelief.y+.186*alpine;
        float coverF=1.-smoothstep(.54,.93,shear);
        float moss=smoothstep(.34,1.0,vRelief.x+.36*stone);
        vec3 cliff=slateF*vec3(.58,.706,.839)+vec3(.003,.009,.013);
        vec3 snowF=diffuseColor.rgb*(1.+.26*vRelief.y+.46*stone+.32*alpine);
        vec3 ridge=mix(snowF,cliff,coverF);
        ridge*=1.-.24*moss;
        diffuseColor.rgb=mix(diffuseColor.rgb,ridge,outward);
        float boughs=texture2D(canopyShade,mapP/4096.+.5).r;
        diffuseColor.rgb*=1.-vec3(.81,.742,.65)*boughs;
        // Two compacted wheel pairs, softened as soon as a track is
        // narrower than the pixel footprint. Ice under the viaduct is bare.
        float stripN=min(abs(vLane.x),abs(vLane.y)*.837);
        float aaF=max(.15,.64*fwidth(stripN));
        float roadF=(1.-smoothstep(4.8-aaF,5.8+aaF,stripN))*
          (1.-smoothstep(1590.,2240.,length(mapP)));
        roadF*=1.-(1.-smoothstep(135.,161.,abs(mapP.x-${passX.toFixed(3)})))*
          (1.-smoothstep(14.,38.,abs(mapP.y+825.)));
        float trackF=(1.-smoothstep(.18,.41+aaF,abs(abs(stripN-2.27)-.9)))*
          (1.-smoothstep(.35,1.41,aaF));
        float rutF=1.-smoothstep(3.61-aaF,4.25+aaF,stripN);
        diffuseColor.rgb*=1.+roadF*(.114-rutF*(.43+.13*trackF-.27*stone));
        float shoreF=vLane.z+stone*5.;
        float bankF=1.-smoothstep(-1.8,2.5,shoreF);
        vec3 skin=texture2D(glacier,mapP*.021+vec2(vRelief.y*.04,0.)).rgb;
        vec3 jade=skin*vec3(.16,.24,.31)+vec3(.012,.043,.061);
        float silt=smoothstep(-34.,0.,shoreF+13.*vRelief.y+29.*stone);
        jade=mix(jade,vec3(.33,.456,.526),silt*.64);
        jade+=vec3(.113,.125,.14)*(1.-smoothstep(.66,3.6,abs(shoreF+2.3)));
        diffuseColor.rgb=mix(diffuseColor.rgb,jade,bankF);`)
      .replace('#include <lights_physical_fragment>',`
        roughnessFactor=mix(roughnessFactor,.51,bankF);
        normal=normalize(mix(normal,nonPerturbedNormal,.72*bankF));
        #include <lights_physical_fragment>`)
      .replace('#include <opaque_fragment>',`
        // Filter the shallow-angle environment reflection into the diffuse
        // glow of the evening sky instead of a white seam in the valley.
        vec3 frostF=totalDiffuse+totalEmissiveRadiance;
        vec3 gleamF=totalSpecular/(1.+totalSpecular*vec3(21.,15.,10.));
        outgoingLight=mix(outgoingLight,frostF+gleamF,bankF);
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey=()=>'sortie-snow-2';
  return m;
}

// Successive concentric square rings have roughly constant angular detail.
// The first ring copies the station's actual Float32 edge, including its
// normals. Every outer ring shares vertices at its four corners.
function basin(group,ground,limit,shade){
  const radii=[edge];
  while(radii.at(-1)<limit)radii.push(radii.at(-1)*1.0178);
  const count=radii.length*stride;
  const pos=new Float32Array(count*3),uv=new Float32Array(count*2);
  const routes=new Float32Array(count*3),valley=new Float32Array(count*2);
  const index=new Uint32Array(6*(count-stride));
  const sample=snowfield(),values=new Float64Array(6);
  const bed=ground?.geometry.attributes;
  const sectors=8,columns=stride/sectors,rows=radii.length-1;
  function edgeIndex(i){
    const count=steps+1;
    if(i<steps)return i;
    if(i<2*steps)return (i-steps)*count+steps;
    if(i<3*steps)return count*count-1-(i-2*steps);
    return (4*steps-i)*count;
  }
  for(let j=0;j<radii.length;j++){
    const r=radii[j];
    for(let i=0;i<stride;i++){
      const side=floor(i/steps),a=(2*(i%steps)/steps-1)*r,k=j*stride+i;
      const x=side===0?a:side===1?r:side===2?-a:-r;
      const z=side===0?-r:side===1?a:side===2?r:-a;
      sample(x,z,values);
      pos[k*3]=x;pos[k*3+1]=values[0];pos[k*3+2]=z;
      uv[k*2]=x/9;uv[k*2+1]=z/9;
      if(!j&&bed){
        const source=edgeIndex(i);
        for(let q=0;q<3;q++)pos[k*3+q]=bed.position.array[source*3+q];
      }
      routes[k*3]=values[1];routes[k*3+1]=values[2];routes[k*3+2]=values[3];
      valley[k*2]=values[4];valley[k*2+1]=values[5];
      if(!j)continue;
      const next=i===stride-1?k+1-stride:k+1;
      let n=6*((floor(i/columns)*rows+j-1)*columns+i%columns);
      index[n++]=k-stride;index[n++]=next-stride;index[n++]=k;
      index[n++]=next-stride;index[n++]=next;index[n++]=k;
    }
  }
  const g=new T.BufferGeometry();
  for(const [key,data,size] of [['position',pos,3],['uv',uv,2],['routes',routes,3],['valley',valley,2]])
    g.setAttribute(key,new T.BufferAttribute(data,size));
  g.setIndex(new T.BufferAttribute(index,1));g.computeVertexNormals();
  if(bed)for(let i=0;i<stride;i++){
    const id=edgeIndex(i),normal=bed.normal;
    g.attributes.normal.setXYZ(i,normal.getX(id),normal.getY(id),normal.getZ(id));
  }
  const mesh=new T.Mesh(g,[landMaterial(ground?.material||W.mat.snow,shade)]);
  mesh.name='Ice watershed / station rim';mesh.frustumCulled=false;
  mesh.receiveShadow=true;group.add(mesh);

  // Keep the index buffer on the GPU. Each eighth of the basin can trim
  // its first and last rings with two integer offsets. A straight-down
  // support camera often needs no terrain beyond the original plateau.
  const tiles=[],point=new T.Vector3(),pv=new T.Matrix4(),frustum=new T.Frustum();
  for(let sector=0;sector<sectors;sector++){
    const band=[];
    for(let start=0;start<rows;start+=10){
      const end=min(start+10,rows),box=new T.Box3();
      for(let j=start;j<=end;j++)for(let i=0;i<=columns;i++){
        const k=j*stride+(sector*columns+i)%stride;
        box.expandByPoint(point.fromArray(pos,3*k));
      }
      band.push({box,start:6*columns*(rows*sector+start),end:6*columns*(rows*sector+end)});
    }
    tiles.push({band,draw:{start:0,count:0,materialIndex:0}});
  }
  const full={start:0,count:index.length,materialIndex:0};
  g.groups.push(full);
  function clip(eye){
    const camera=G.camera,groups=g.groups;
    groups.length=0;
    if(camera?.position!==eye||!camera?.projectionMatrix){
      groups.push(full);return;
    }
    mesh.updateWorldMatrix(true,false);
    pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(mesh.matrixWorld);
    frustum.setFromProjectionMatrix(pv);
    for(const {band,draw} of tiles){
      let i=0,j=band.length-1;
      while(i<=j&&!frustum.intersectsBox(band[i].box))i++;
      while(j>=i&&!frustum.intersectsBox(band[j].box))j--;
      if(j<i)continue;
      const prev=groups.at(-1);
      if(prev&&prev.start+prev.count===band[i].start)prev.count=band[j].end-prev.start;
      else{
        draw.start=band[i].start;draw.count=band[j].end-draw.start;
        groups.push(draw);
      }
    }
    return frustum;
  }

  // Interpolate on the same triangles the GPU draws. In particular the
  // angular intervals widen between rings, so a rectangular bilerp would
  // put the houses and trees above the sloping river banks.
  function probe(x,z,out){
    const r=max(abs(x),abs(z));
    if(r<=edge){
      out[0]=ground5(x,z)-.01;out[1]=.35;out[2]=200;return;
    }
    let j=0,k=radii.length-1;
    while(k-j>1){const m=(j+k)>>1;if(radii[m]<r)j=m;else k=m;}
    const at=(z===-r?1+x/r:x===r?3+z/r:z===r?5-x/r:7-z/r)*.5*steps;
    const i=min(stride-1,floor(at)),u=at-i,v=(r-radii[j])/(radii[k]-radii[j]);
    const a=j*stride+i,b=i===stride-1?a+1-stride:a+1;
    const dx=r*u/radii[j],dz=r*(1-u)/radii[k];
    const start=dx+v<1?a:b+stride,s=dx+v<1?dx:1-v,t=dx+v<1?v:dz;
    const w=1-s-t;
    out[0]=pos[3*start+1]*w+pos[3*b+1]*s+pos[3*(a+stride)+1]*t;
    out[1]=valley[2*start]*w+valley[2*b]*s+valley[2*(a+stride)]*t;
    out[2]=routes[3*start+2]*w+routes[3*b+2]*s+routes[3*(a+stride)+2]*t;
  }
  return {probe,clip};
}

// Bake the static forest once, independently of the camera's shadow budget.
// A short, dense contact patch and a softer tapered shadow follow the same
// moon as the station. Both masks are in world XZ so crossing a slope never
// leaves a hanging shadow, even at the lowest permitted flying height.
function shadeSheet(span,n,paving=null){
  const data=new Uint8Array(n*n),map=new T.DataTexture(data,n,n,T.RedFormat);
  map.name=paving?'Flight / spruce wells':'Flight / forest shade';
  map.generateMipmaps=true;
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
  map.needsUpdate=true;
  const scale=n/span,sun=W.sunDir||{x:.38,z:-.78};
  const len=hypot(sun.x,sun.z)||1,dx=-sun.x/len,dz=-sun.z/len;
  function cell(p){return clamp(floor(p*steps/n),0,steps-1);}
  function stamp(x,z,h,width){
    const length=h*1.12,w=max(1.21/scale,width*.255+.52);
    const x2=x+dx*length,z2=z+dz*length;
    const left=min(x,x2)-w,right=max(x,x2)+w,top=min(z,z2)-w,bottom=max(z,z2)+w;
    const x0=max(0,floor(left*scale+n*.5)),x1=min(n-1,floor(right*scale+n*.5));
    const y0=max(0,floor(top*scale+n*.5)),y1=min(n-1,floor(bottom*scale+n*.5));
    if(x1<x0||y1<y0)return;
    const cx=x*scale+n*.5-.5,cz=z*scale+n*.5-.5;
    const iw=1/(w*scale),il=1/(length*scale);
    for(let j=y0;j<=y1;j++){
      let lo=x1+1,hi=x0-1;
      for(let i=x0;i<=x1;i++){
        const a=i-cx,b=j-cz,t=(a*dx+b*dz)*il;
        const well=max(0,1-(a*a+b*b)*iw*iw);
        // Small undulations on the projecting side break up the hard
        // contours of overlapping spruce shadows on the open apron.
        const tier=t*4.6;
        const taper=1+.84*max(0,t)+(paving ? .69*abs(tier-floor(tier)-.5)-.172 : 0);
        const branch=(a*dz-b*dx)*iw*taper;
        const spread=max(0,1-branch*branch)*min(1,max(0,5.5*t+.34),max(0,3.3-3.3*t));
        const shade=.61*well*well+.427*spread*spread;
        if(shade<.004)continue;
        const id=j*n+i;
        data[id]+=min(1,shade)*(255-data[id]);
        lo=min(lo,i);hi=i;
      }
      // Keep only the station cells beneath this row of the penumbra.
      if(paving&&lo<=hi){
        const a=cell(lo-.65),b=cell(hi+1.65)+1,last=cell(j+1.65);
        for(let k=cell(j-.65);k<=last;k++)paving.fill(1,k*steps+a,k*steps+b);
      }
    }
  }
  return {map,stamp};
}

// Borrow the immutable station triangles under the tracks and the individual
// tree wells. The original terrain, its culler and all collisions stay intact.
function approaches(group,ground,shade,paving){
  if(!ground)return;
  const p=ground.geometry.attributes.position;
  const triangles=[];
  // The station's live index is shortened by its ground-level frustum
  // culler. Read the immutable grid vertices, rebuilding its two original
  // triangles per cell even when take-off begins facing the opposite way.
  for(let j=0;j<steps;j++)for(let i=0;i<steps;i++){
    const id=j*(steps+1)+i,z=p.getZ(id),x=p.getX(id);
    if(!paving[j*steps+i]&&(z>-56&&z<44||abs(x-(z<0?4:.5))>11))continue;
    const next=id+steps+1;
    triangles.push(id,next,id+1,next,next+1,id+1);
  }
  const g=new T.BufferGeometry();
  // A flight can be disposed while the station is still in use. Keep its
  // position buffer private rather than sharing the live GPU attribute.
  g.setAttribute('position',p.clone());g.setIndex(triangles);
  const m=new T.MeshBasicMaterial({color:0x12212b,transparent:true,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  m.onBeforeCompile=sh=>{
    sh.uniforms.canopyShade={value:shade};
    sh.vertexShader='varying vec2 mark;\n'+sh.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n mark=position.xz;');
    sh.fragmentShader='varying vec2 mark;uniform sampler2D canopyShade;\n'+sh.fragmentShader.replace('#include <opaque_fragment>',`
      float edgeN=abs(mark.x-(mark.y<0.?4.:.5));
      float pix=max(.18,.64*fwidth(edgeN));
      float end=abs(mark.y)-(mark.y<0.?59.:47.);
      // A single pair of .747 m-offset ruts leaves each gate. The road
      // gradually broadens to two lanes beyond the station's apron.
      float widen=smoothstep(5.,111.,end);
      float shoulder=mix(1.39,3.93,widen);
      float road=1.-smoothstep(shoulder-.32-pix,shoulder+.32+pix,edgeN);
      float single=1.-smoothstep(.082,.241+pix,abs(edgeN-.747));
      float lanes=1.-smoothstep(.18,.41+pix,abs(abs(edgeN-2.27)-.9));
      float tracks=mix(single,lanes,widen)*(1.-smoothstep(.35,1.41,pix));
      diffuseColor.a=road*(mix(.075,.32,widen)+mix(.27,.14,widen)*tracks)*smoothstep(0.,8.,end);
      float shade=texture2D(canopyShade,mark/560.+.5).r;
      diffuseColor.a+=(1.-diffuseColor.a)*shade*.59;
      #include <opaque_fragment>`);
  };
  const mesh=new T.Mesh(g,m);mesh.name='Service road / approaches';group.add(mesh);
}

// Use the station's spruce atlas, including its fine alpha-tested edges.
// Inclined boughs at alternating heights break up the flat spokes of a
// crossed billboard when viewed directly from an aircraft.
function airborneSpruce(far){
  const p=[],uv=[],idx=[],frost=[];
  function card(angle,y0,y1,r0,r1,width,a,b,t0,t1){
    const u=sin(angle),v=cos(angle),k=p.length/3;
    for(const [r,y] of [[r0,y0],[r1,y1]])for(const s of sides){
      p.push(u*r+v*s*width,y,v*r-u*s*width);
    }
    uv.push(0,a,1,a,0,b,1,b);
    frost.push(t0,t0,t1,t1);
    idx.push(k,k+1,k+2,k+2,k+1,k+3);
  }
  const cuts=far?2:3;
  for(let i=0;i<cuts;i++)card(i*TAU/(cuts*2),-.008,1.015,0,0,.347,0,1,.008,.173);
  if(!far)for(let i=0;i<3;i++){
    const angle=i*TAU/3+.247,top=.788-.142*i,reach=.148+.044*i;
    card(angle,top,top-.287,-.033,reach,reach*.95,.144,.92,.432-.036*i,.128);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);
  g.setAttribute('rime',new T.Float32BufferAttribute(frost,1));
  return g;
}

// The side-on silhouette has almost no area directly under the tracking
// camera. Reuse the original branch texture, snow response and wind for
// three sparse whorls on each actual station spruce. No new trunks.
function overheadBoughs(){
  const p=[],normal=[],colour=[],uv=[],idx=[];
  for(const [y,r,n] of [[.37,.265,6],[.593,.192,4],[.793,.134,3]]){
    for(let i=0;i<n;i++){
      const a=i*TAU/n+y*11.7,dx=cos(a),dz=sin(a),start=p.length/3;
      const length=r*8.5*(.94+.071*cos(7.42*a)),rise=y*.33-.354;
      for(const u of [0,1])for(const side of sides){
        const outward=length*(u*1.08-.076),cross=side*length*.492;
        p.push(dx*outward-dz*cross,8.5*y+outward*rise,dz*outward+dx*cross);
        normal.push(.381*dx,.925,.381*dz);uv.push(u,(side+1)*.5);
        const tint=.51+.23*u+.29*y;
        colour.push(tint,tint,tint);
      }
      idx.push(start,start+1,start+2,start+2,start+1,start+3);
    }
  }
  const g=new T.BufferGeometry();
  for(const [name,data,size] of [['position',p,3],['normal',normal,3],['uv',uv,2],['color',colour,3]])
    g.setAttribute(name,new T.Float32BufferAttribute(data,size));
  g.setIndex(idx);
  return g;
}

// GPU-less previews do not have the pre-rendered tree atlas.
function crownShape(far){
  const p=[],c=[],idx=[];
  const layers=far?[[.03,.23,1,7]]:[[.041,.231,.62,10],[.29,.183,.87,9],[.55,.116,1,8]];
  for(const [y,r,tip,n] of layers){
    const center=p.length/3;
    p.push(0,tip,0);c.push(.59,.707,.778);
    for(let i=0;i<n;i++){
      const a=i*TAU/n+tip*7,width=r*(i%2?.77:1.02);
      p.push(sin(a)*width,y+(i%2?.083:0),cos(a)*width);
      const shade=i%2?.67:1.;
      c.push(.052*shade,.105*shade,.105*shade);
      idx.push(center,center+1+i,center+1+(i+1)%n);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('color',new T.Float32BufferAttribute(c,3));
  g.setIndex(idx);g.computeVertexNormals();
  return g;
}

const villages=[
  // Longitudinal track, centre coordinate, pitches along each side.
  [true,-543,6],[true,-1220,4],[true,473,4],[true,1097,7],
  [false,-736,5],[false,294,4],[false,1088,6],
];
function atRoad(ns,t,offset,out){
  if(ns){out[0]=roadX(t)+offset;out[1]=t;}
  else{out[0]=t;out[1]=roadZ(t)+offset;}
}
function woods(group,probe,limit,inside,outside){
  const random=mulberry32(77155),v=new Float64Array(3),sectors=new Map();
  const spruce=TREE.distant?.[0]?.mat;
  const shape=spruce?.map?airborneSpruce:crownShape;
  const forms=[shape(false),limit>1280?shape(true):null];
  const mat=spruce?.map?spruce.clone():new T.MeshLambertMaterial({vertexColors:true});
  mat.name='Boreal canopy';
  if(spruce?.map){
    mat.onBeforeCompile=(sh,renderer)=>{
      spruce.onBeforeCompile(sh,renderer);
      sh.vertexShader='attribute float rime;varying float snowLoad;\n'+sh.vertexShader.replace(
        '#include <begin_vertex>','#include <begin_vertex>\n snowLoad=rime*(instanceColor.r-.39)*1.76;');
      sh.fragmentShader='varying float snowLoad;\n'+sh.fragmentShader.replace('#include <opaque_fragment>',`
        outgoingLight=mix(outgoingLight,vec3(.274,.37,.491),snowLoad);
        #include <opaque_fragment>`);
    };
    mat.customProgramCacheKey=()=>'spruce-rime';
  }
  function plant(x,z,size,tint,fringe=false){
    const r=hypot(x,z);
    if(r<236||r>1970||r>limit-20)return;
    const ns=abs(x-roadX(z)),ew=abs(z-roadZ(x));
    if(ns<10||ew<11)return;
    if(min(ns,ew)<51&&villages.some(([along,t,n])=>
      abs((along?z:x)-t)<n*13+21&&(along?ns:ew)<47))return;
    const cell=floor((x+2048)*.25)+1024*floor((z+2048)*.25);
    if(used.has(cell))return;
    probe(x,z,v);
    if(v[2]<25||(!fringe&&v[1]<.028+random()*.121))return;
    const h=min(size*(.712+random()*.517)+1.74*v[1],(r<1480?41:280)-v[0]);
    if(h<4)return;
    used.add(cell);
    const u=floor(x/1000),w=floor(z/1000),far=+(r>1190);
    const key=far*32+(u+2)*4+w+2;
    if(!sectors.has(key))sectors.set(key,{list:[],far});
    const width=h*(.693+random()*.531);
    sectors.get(key).list.push(x,v[0]-.48,z,h,width,random()*TAU,tint+.263*random());
    const ring=max(abs(x),abs(z));
    if(ring<315)inside.stamp(x,z,h,width);
    if(ring>245)outside.stamp(x,z,h,width);
  }
  // Seed a stand on a favoured slope, then let younger trees follow its
  // bent edges. A few strays join the belts without filling every glade.
  const used=new Set();
  for(let i=0;i<777;i++){
    const x=(random()-.5)*3990,z=(random()-.5)*3990,r=hypot(x,z);
    if(r<237||r>1980||r>limit+109)continue;
    probe(x,z,v);
    if(v[2]<42||v[1]<.192+random()*.559)continue;
    const heading=.54*sin(z*.0054)+.59*cos(x*.004)+1.54*(random()-.5);
    const cs=cos(heading),sn=sin(heading),phase=random()*TAU;
    const length=47+random()*129,width=12+random()*36;
    const size=7.3+random()*6.84,tint=.623+random()*.223;
    const count=floor(16+.16*length+random()*11);
    for(let j=0;j<count;j++){
      const u=random()*2-1,a=u*length;
      const b=(random()+random()-1)*width+.118*length*sin(3.74*u+phase);
      plant(x+a*cs-b*sn,z+a*sn+b*cs,size*(1-.32*u*u),tint);
    }
  }
  for(let i=0;i<570;i++)plant((random()-.5)*3930,(random()-.5)*3930,6.1+random()*6.03,.766);

  // Continue the sparse station plantings into uneven fingers. Overlap
  // the outside ten metres of that stand to hide its circular boundary.
  const fringe=mulberry32(6873);
  for(let i=0;i<16;i++){
    const a=2.4*i+.213*fringe(),cs=cos(a),sn=sin(a),phase=TAU*fringe();
    const reach=79+217*fringe(),breadth=26+48*fringe(),count=21+floor(reach*.127);
    for(let j=0;j<count;j++){
      const t=fringe(),u=236+t*reach;
      const v=(fringe()+fringe()-1)*breadth+reach*.233*sin(phase+3.86*t);
      plant(u*cs-v*sn,u*sn+v*cs,7+fringe()*6.13,.788,true);
    }
  }

  // The batches keep all placements (including the culled suffix) even
  // when take-off follows a ground-level turn. Read the real transforms
  // once, adding only the missing overhead boughs to the existing crowns.
  const tops=[];
  for(const batch of S.forest?.batches||[]){
    const geometry=batch.meshes[0]?.geometry;
    const species=TREE.geo.findIndex((tree,i)=>tree.trunk===geometry||TREE.distant?.[i]?.crown===geometry);
    if(species<0)continue;
    const {trunk,crown}=TREE.geo[species],bounds=crown.boundingBox;
    const reach=max(bounds.max.x,bounds.max.z,-bounds.min.x,-bounds.min.z);
    for(const item of batch.live){
      const e=item.matrix.elements,h=trunk.boundingBox.max.y*e[5],width=reach*3.87*hypot(e[0],e[2]);
      inside.stamp(e[12],e[14],h,width);
      if(TREE.mat?.map)tops.push(e[12],e[13],e[14],h,width,Math.atan2(e[8],e[10]),1);
    }
  }
  if(tops.length)sectors.set('caps',{list:tops,caps:true});
  const q=new T.Quaternion(),m=new T.Matrix4(),p=new T.Vector3(),s=new T.Vector3();
  const axis=new T.Vector3(0,1,0),c=new T.Color(),box=new T.Box3();
  // The draw batches are a kilometre across. Their spheres all overlap
  // the station, even when a zoomed sight only sees the empty centre.
  // Test small clumps without splitting batches or rewriting instances.
  const stands=[],bounds=new T.Box3();
  for(const g of forms)g?.computeBoundingBox();
  for(const {list,far,caps} of sectors.values()){
    const coat=caps?TREE.mat.clone():mat;
    if(caps){
      coat.onBeforeCompile=TREE.mat.onBeforeCompile;
      coat.customProgramCacheKey=TREE.mat.customProgramCacheKey;
    }
    const mesh=new T.InstancedMesh(caps?overheadBoughs():forms[far],coat,list.length/7);
    mesh.name=caps?'Station spruce / crown infill':far?'Upper treeline':'Winter spruce';
    const cells=new Map();
    box.makeEmpty();
    for(let i=0;i<list.length;i+=7){
      p.fromArray(list,i);box.expandByPoint(p);
      s.set(list[i+4],list[i+3],list[i+4]);
      if(caps)s.multiplyScalar(1/8.5);
      q.setFromAxisAngle(axis,list[i+5]);
      mesh.setMatrixAt(i/7,m.compose(p,q,s));
      if(!caps){
        mesh.setColorAt(i/7,c.setScalar(list[i+6]));
        const k=floor(p.x/48)+128*floor(p.z/48);
        if(!cells.has(k))cells.set(k,new T.Box3());
        cells.get(k).union(bounds.copy(mesh.geometry.boundingBox).applyMatrix4(m));
      }
    }
    mesh.boundingSphere=box.expandByScalar(20).getBoundingSphere(new T.Sphere());
    if(!caps)stands.push({mesh,clumps:[...cells.values()].map(b=>b.expandByScalar(1))});
    group.add(mesh);
  }
  return frustum=>{
    for(const {mesh,clumps} of stands){
      mesh.visible=!frustum;
      if(!frustum||!frustum.intersectsSphere(mesh.boundingSphere))continue;
      for(const b of clumps)if(frustum.intersectsBox(b)){mesh.visible=true;break;}
    }
  };
}

const snow=0xdee7ec,iron=0x34434b,slate=0x5b656a,brick=0x864b37;
const sand=0x9e927b,green=0x355452;

// Aerial settlements use one indexed shell and a single set of lamp points.
// Their lit windows are geometry, without point lights or shadow passes.
function outposts(group,probe,wires,limit){
  const b=new Panels(),rand=mulberry32(94743),lamps=[],position=[0,0],v=[0,0,0];
  const warm=new T.Color(1.17,.58,.192),cool=new T.Color(.083,.13,.17);
  function lamp(x,y,z,size=1){
    lamps.push(x,y,z,size);
  }
  function rowhouse(x,y,z,w,d,h,paint){
    b.block(x,y+h*.5-1.83,z,w,h+3.66,d,paint);
    b.block(x,y+.45,z,w+.25,.9,d+.25,slate);
    for(const side of sides){
      b.block(x+side*w*.25,y+h+w*.071,z,w*.55+.82,.57,d+1.47,iron,0,0,-side*.285);
      b.block(x+side*w*.25,y+h+.42+w*.071,z,w*.55+.65,.38,d+1.45,snow,0,0,-side*.285);
      const face=z+side*(d*.5+.071);
      const end=x+side*(w*.5+.071);
      for(const dz of [-.32,0,.32]){
        const on=rand()<.47;
        b.block(end,y+h-1.86,z+dz*d,.17,1.52,d*.18,on?warm:cool,0,0,0,0,'pane');
        b.block(x+dz*w,y+h-1.86,face,w*.17,1.52,.17,rand()<.42?warm:cool,0,0,0,0,'pane');
      }
      b.block(x,y+h+.041*w,face,w*.74,w*.088,.18,paint);
      b.block(x,y+h+.103*w,face,w*.33,w*.052,.18,paint);
    }
    b.block(x-w*.24,y+h+1.17,z-.32*d,1.18,4.1,1.16,brick);
    b.block(x-w*.24,y+h+3.21,z-.32*d,1.47,.34,1.47,iron);
  }
  for(const [ns,t,n] of villages){
    for(const side of sides)for(let i=0;i<n;i++){
      if(rand()<.19)continue;
      const along=t+(i-(n-1)*.5)*24.5+rand()*4.7,offset=side*(18+rand()*12);
      atRoad(ns,along,offset,position);
      const [x,z]=position;
      if(max(abs(x),abs(z))>limit-20)continue;
      probe(x,z,v);
      if(v[2]<47||min(abs(x-roadX(z)),abs(z-roadZ(x)))<14)continue;
      const w=8.67+rand()*3.9,d=10.2+rand()*4.4,h=4.31+rand()*2.96;
      rowhouse(x,v[0]+.64,z,w,d,h,[green,brick,slate,sand][floor(rand()*4)]);
      const px=x-(ns?side*(w*.5+1):0),pz=z-(ns?0:side*(d*.5+1));
      lamp(px,v[0]+3.61,pz,.86+rand()*.46);
    }
  }
  // Road piers flare at the waterline. A shallow, stiffened through-girder
  // bridge keeps the convoy route level across the steep inner channel.
  const x=passX,z=passZ;
  b.block(x,.89,z,342,2.42,13.66,slate);
  b.block(x,2.13,z,342,.17,11.21,0x98a5aa);
  for(const side of sides){
    b.block(x,2.41,z+side*6.37,342,1.67,.84,brick);
    b.block(x,3.36,z+side*6.37,342,.24,1.08,snow);
    for(let i=-7;i<=7;i++){
      const dx=i*22;
      b.block(x+dx,.77,z+side*6.58,1.02,5.67,.51,iron);
      if(i%2===0){
        b.block(x+dx,5.28,z+side*6.57,.25,6.19,.25,iron);
        b.block(x+dx,8.27,z+side*5.73,.29,.27,1.94,slate);
        lamp(x+dx,8.18,z+side*4.81,1.35);
      }
    }
    for(const dx of [28,79,130]){
      b.block(x+side*dx,-19.49,z,4.9,40.11,12.78,slate);
      b.block(x+side*dx,-31,z,7.24,13,16.33,iron);
      b.block(x+side*dx,-2.14,z,6.92,3.63,14.62,sand);
    }
  }
  for(const [ns,a,c] of [[true,-1450,-274],[true,267,1421],[false,-1296,passX-178],[false,passX+184,1312]]){
    let last;
    for(let t=a;t<c;t+=48){
      atRoad(ns,t,-8.9,position);const [x,z]=position;
      if(max(abs(x),abs(z))>limit-20){last=null;continue;}
      probe(x,z,v);
      if(v[2]<21){last=null;continue;}
      const h=v[0]+8.31;
      b.block(x,h-4.54,z,.31,9.23,.31,iron);
      b.block(x,h,z,ns?4:.31,.34,ns?.31:4,slate);
      if(last)for(const side of sides){
        const dx=ns?side*1.75:0,dz=ns?0:side*1.75;
        wires.path([[last.x+dx,last.h,last.z+dz],
          [(last.x+x)*.5+dx,(last.h+h)*.5-1.47,(last.z+z)*.5+dz],[x+dx,h,z+dz]],.048,5);
      }
      last={x,z,h};
    }
  }
  for(const [key,data] of b.batch){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(data.p,3));
    g.setAttribute('color',new T.Float32BufferAttribute(data.c,3));
    if(key==='shell')g.setAttribute('normal',new T.Float32BufferAttribute(data.n,3));
    g.setIndex(data.idx);
    const mat=key==='shell'?new T.MeshLambertMaterial({vertexColors:true}):
      new T.MeshBasicMaterial({vertexColors:true});
    const mesh=new T.Mesh(g,mat);mesh.name='Outposts / '+key;group.add(mesh);
  }
  navigationLights(group,lamps);
}

function navigationLights(group,lamps){
  const g=new T.BufferGeometry(),packed=new T.InterleavedBuffer(new Float32Array(lamps),4);
  g.setAttribute('position',new T.InterleavedBufferAttribute(packed,3,0));
  g.setAttribute('size',new T.InterleavedBufferAttribute(packed,1,3));
  const mat=new T.ShaderMaterial({
    uniforms:{pixels:{value:720},mist:{value:.00065}},
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      attribute float size;
      uniform float pixels,mist;
      varying float light;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        float dist=max(1.,-p.z);
        float span=pixels*projectionMatrix[1][1]*size/dist;
        light=smoothstep(.13,1.31,span)*exp(-dist*dist*mist*mist);
        gl_PointSize=clamp(span*1.36+1.9,2.4,8.);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying float light;
      void main(){
        vec2 q=gl_PointCoord*2.-1.;
        float r=dot(q,q);
        gl_FragColor=vec4(1.82,.74,.19,light*(exp(-5.7*r)+.071*max(0.,1.-r)));
      }`,
  });
  const points=new T.Points(g,mat);
  points.name='Porch and bridge lights';
  points.onBeforeRender=(renderer,scene)=>{
    const target=renderer.getRenderTarget();
    mat.uniforms.pixels.value=target?.viewport?.w||target?.height||renderer.domElement.height;
    mat.uniforms.mist.value=scene.fog?.density??.00065;
  };
  group.add(points);
}

// Local caps of blowing snow stay in the distant saddles. The relief masks
// their lower edge with depth testing. Never put a full-screen fog layer
// between an aircraft and the station.
function leeClouds(group){
  const p=[],uv=[],index=[];
  for(const [heading,span,radius,height,thickness] of [
    [-2.53,.67,1780,208,134],[-1.66,.81,2000,269,147],
    [-.89,.74,2210,169,193],[.36,.67,1910,195,129],
    [1.24,.52,1885,271,147],[2.21,.87,2070,207,163],
  ]){
    for(let i=0;i<=22;i++){
      const t=i/22,a=heading+span*(t-.5),r=radius+57*sin(9*a);
      const at=p.length/3;
      for(const side of sides){
        p.push(cos(a)*r,height+side*thickness+24*sin(23*a),sin(a)*r);
        uv.push(t,side);
      }
      if(i)index.push(at-2,at,at-1,at-1,at,at+1);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(index);
  const mat=new T.ShaderMaterial({
    uniforms:{
      tint:{value:G.scene?.fog?.color||W.fogColor},elapsed:{value:0},
      field:W.sky.material.uniforms.lattice,
    },
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`varying vec3 land;varying vec2 st;
      void main(){
        land=position;st=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform float elapsed;uniform vec3 tint;uniform sampler2D field;
      varying vec3 land;varying vec2 st;
      void main(){
        vec2 q=land.xz*.004+vec2(land.y*.012-elapsed*.015,land.y*.008);
        float mainN=texture2D(field,q/512.).r;
        float body=texture2D(field,(q*2.3+vec2(elapsed*.009,3.))/512.).r;
        float vapour=texture2D(field,(q*5.7-vec2(7.,elapsed*.02))/512.).r;
        float curl=.58*mainN+.29*body+.13*vapour;
        float veil=smoothstep(.03,.53,curl-.62*abs(st.y));
        veil*=smoothstep(0.,.26,min(st.x,1.-st.x));
        veil*=1.-smoothstep(2040.,2670.,distance(cameraPosition,land));
        gl_FragColor=vec4(tint*vec3(1.12,1.055,1.02),.36*veil);
      }`,
  });
  const cloud=new T.Mesh(g,mat);
  cloud.name='Spindrift over the passes';group.add(cloud);
  return mat.uniforms;
}

export function buildSortieHorizon(root,{local=false}={}){
  const group=new T.Group();
  group.name='Air support / outer valley';
  const ground=S.root?.children.find(o=>o.userData.snowSurface&&
    o.geometry?.attributes.position.count===(steps+1)**2);
  const limit=local?1110:4430;
  const paving=new Uint8Array(steps*steps),inside=shadeSheet(edge*2,768,paving);
  const outside=shadeSheet(4096,local?768:1536);
  const {probe,clip}=basin(group,ground,limit,outside.map);
  const clipWoods=woods(group,probe,limit,inside,outside);
  approaches(group,ground,inside.map,paving);
  const wires=new WireBatch();
  outposts(group,probe,wires,limit);
  const leads=wires.build(group),clouds=local?null:leeClouds(group);
  root.add(group);
  let disposed=false;
  function update(eye,time){
    if(disposed)return;
    if(clouds)clouds.elapsed.value=time;
    clipWoods(clip(eye));
  }
  function dispose(){
    if(disposed)return;
    disposed=true;
    const geometry=new Set(),materials=new Set();
    group.removeFromParent();
    group.traverse(o=>{
      if(o.isInstancedMesh)o.dispose();
      if(o.geometry)geometry.add(o.geometry);
      if(Array.isArray(o.material))for(const m of o.material)materials.add(m);
      else if(o.material&&o!==leads)materials.add(o.material);
    });
    for(const g of geometry)g.dispose();
    for(const m of materials)m.dispose();
    inside.map.dispose();outside.map.dispose();
    group.clear();
  }
  return {update,dispose};
}
