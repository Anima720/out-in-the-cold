// Survey marks are in metres so tyre spacing, skid plates, boots and parapets
// line up with the three carriages. Pack density, scuffed earth and the two
// slopes in a single mip chain. No extra transparent cards over the snow.
import { THREE as T, mulberry32, clamp, smooth } from './core.js';
import { crust } from './winter-crust.js';

function wheelRuts(sites){
  const n=768,k=32,rand=mulberry32(983406);
  const h=new Float32Array(n*n),rgba=new Uint8Array(n*n*4);
  const {max,min,sqrt,sin,cos,abs}=Math;
  // Imprint a tread block with displaced powder pushed into a low lip.
  function press(x,z,rx,rz,angle,weight,soil=0){
    const dx=k*(12+x),dz=k*(18+z);
    const c=cos(angle),s=sin(angle);
    const rw=k*(abs(rx*c)+abs(rz*s))*1.67,rh=k*(abs(rz*c)+abs(rx*s))*1.67;
    const lo=max(1,Math.floor(dx-rw)),hi=min(n-2,Math.ceil(dx+rw));
    for(let j=max(1,Math.floor(dz-rh));j<min(n-1,dz+rh);j++){
      const b=j+.5-dz;
      for(let i=lo;i<=hi;i++){
        const a=i+.5-dx,u=(a*c+b*s)/(k*rx),v=(b*c-a*s)/(k*rz);
        const r=sqrt(u*u+v*v);
        if(r>1.65)continue;
        const f=1-smooth((r-.57)*1.4),lip=max(0,1-abs(r-1.24)*2.58);
        const idx=j*n+i;
        h[idx]+=weight*(.29*lip-f);
        const scatter=.83+rand()*.34;
        rgba[idx*4]=min(255,rgba[idx*4]+143*weight*f*scatter);
        rgba[idx*4+1]=min(255,rgba[idx*4+1]+255*soil*f*scatter);
      }
    }
  }
  for(const [x,z] of sites){
    for(const side of [-1,1]){
      for(let j=0;j<88;j++){
        const u=.119*j,arc=.00623*u*u;
        const v=z+side*1.04+arc;
        press(x-u,v,.148,.202,-u*.011,.226,.051);
        for(const e of [-1,1])press(x-u,v+.091*e,.046,.11,-u*.011+e*.54,.67,.123);
      }
      for(let j=0;j<20;j++)press(x-.34-.185*j,z+side*(.42+j*.073),.178,.19,side*-.38,.33,.096);
      press(x-3.8,z+side*1.783,.377,.46,.42*side,1.2,.92);
    }
    press(x,z,.816,.794,0,.71,.53);
    for(let j=0;j<43;j++){
      const theta=rand()*6.283,dist=.43+rand()**2*1.89;
      press(x+cos(theta)*dist,z+sin(theta)*dist,.071+rand()*.21,.06+rand()*.068,theta,rand()*.67,.276*rand());
    }
    // Intersecting walks around the gun and towards the stores.
    for(const [px,pz,dir,len] of [[-1.46,1.69,2.72,15],[-1.09,-1.56,3.18,13],[2.95,-.04,1.36,11],[-2.19,-2,1.79,11]]){
      let a=x+px,b=z+pz;
      for(let j=0;j<len;j++){
        const step=.394+rand()*.22,sign=j%2?-1:1;
        const t=dir+.183*(rand()-.5),angle=t+sign*.093;
        const X=a-sign*.123*sin(t),Z=b+sign*.123*cos(t);
        const sole=(d,w,f)=>press(X+d*cos(angle),Z+d*sin(angle),w,.074,angle,f,.101);
        sole(.058,.109,.75);sole(-.105,.063,.788);
        a+=step*cos(t);b+=step*sin(t);
      }
    }
    for(let j=0;j<22;j++){
      press(x+2.64,z-1.96+j*.178,.302,.224,0,.65,.143);
      press(x-3.67+j*.272,z-2.46,.271,.32,0,.59,.13);
    }
  }
  const slope=x=>clamp(128+95*x,0,255);
  for(let j=1;j<n-1;j++)for(let i=1;i<n-1;i++){
    const a=j*n+i;
    rgba[a*4+2]=slope(h[a-1]-h[a+1]);rgba[a*4+3]=slope(h[a-n]-h[a+n]);
  }
  const map=new T.DataTexture(rgba,n,n);
  map.wrapS=map.wrapT=T.ClampToEdgeWrapping;
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
  map.generateMipmaps=true;map.anisotropy=4;map.needsUpdate=true;
  return map;
}

export function packedSnow(kit,mat,sites){
  const field=kit.own(wheelRuts(sites));
  mat.onBeforeCompile=sh=>{
    sh.uniforms.traffic={value:field};
    sh.uniforms.rime={value:crust()};
    sh.vertexShader='varying vec2 terrainP;\n'+sh.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nterrainP=position.xz;');
    sh.fragmentShader='varying vec2 terrainP;uniform sampler2D traffic,rime;\n'+sh.fragmentShader
      .replace('#include <lights_physical_fragment>',`
        vec4 fleck=texture2D(rime,terrainP*.647);
        vec4 mass=texture2D(rime,terrainP*.158);
        vec2 coord=(terrainP+vec2(12.,18.)+.058*(fleck.rg-.5))/24.;
        vec4 rut=texture2D(traffic,coord);
        vec2 lip=min(coord,1.-coord);
        float fade=smoothstep(.001,.045,min(lip.x,lip.y));
        vec2 slope=(rut.ba-.502)*fade*1.37+.25*(fleck.rg-.5)+.37*(mass.rg-.5);
        normal=normalize(normal+mat3(viewMatrix)*vec3(slope.x,0.,slope.y));
        float packed=fade*rut.r;
        float soil=smoothstep(.036,.75,fade*rut.g*(.714+fleck.b));
        vec3 ice=vec3(.365,.498,.639);
        diffuseColor.rgb*=mix(vec3(1.),ice,packed)*(.685+.265*mass.b+.337*fleck.b);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.077,.067)*(.617+fleck.b),.71*soil);
        roughnessFactor=mix(roughnessFactor,.43,packed*.8);
        #include <lights_physical_fragment>`);
  };
  mat.customProgramCacheKey=()=> 'tyres and tracks 1';
}
