// Wide-area visibility for static slopes. Use the snow mesh as the receiver,
// sample the actual rock caps and tree locations, and find the upper horizon
// along three changing light bearings. No render loop or shadow-map draw.
import { THREE as T } from './core.js';
import { conifers } from './trees.js';

const bearings=[.63/.84,.395/.78,.245];
const scale=1.35;
export function elevationGrid(plane,n,x0,z0,pitch){
  const {widthSegments:cols,heightSegments:rows}=plane.parameters;
  const p=plane.attributes.position,a=p.array,stride=cols+1;
  const x=p.getX(0),z=p.getZ(0),dx=cols/(p.getX(cols)-x),dz=rows/(p.getZ(rows*stride)-z);
  const height=new Float32Array(n*n);
  for(let j=0;j<n;j++){
    const v=Math.max(0,Math.min(rows-1.e-5,(z0+(j+.5)*pitch-z)*dz));
    const row=Math.floor(v),b=v-row,at=3*row*stride+1;
    for(let i=0;i<n;i++){
      const u=Math.max(0,Math.min(cols-1.e-5,(x0+(i+.5)*pitch-x)*dx));
      const col=Math.floor(u),f=u-col,k=at+3*col;
      // PlaneGeometry splits from SW to NE. Interpolate each triangle
      // separately so a saddle receives the same light as its vertices.
      const top=a[k],right=a[k+3],left=a[k+3*stride],bottom=a[k+3*stride+3];
      height[i+j*n]=f+b<=1?top*(1-f-b)+right*f+left*b:
        bottom*(f+b-1)+left*(1-f)+right*(1-b);
    }
  }
  return height;
}

function plant(peak,occ,n,x0,z0,pitch,lists,blocks,buildings){
  function stamp(x,z,radius,fn){
    const u=(x-x0)/pitch-.5,v=(z-z0)/pitch-.5,r=radius/pitch;
    const xmax=Math.min(n-1,Math.floor(u+r)),ymax=Math.min(n-1,Math.floor(v+r));
    for(let j=Math.max(0,Math.ceil(v-r));j<=ymax;j++){
      for(let i=Math.max(0,Math.ceil(u-r));i<=xmax;i++)
        fn(i+n*j,(i-u)*pitch,(j-v)*pitch);
    }
  }
  for(let type=0;type<lists.length;type++){
    const [,leader,spread]=conifers[type];
    for(const tree of lists[type]){
      const m=tree.elements,x=m[12],z=m[14];
      const width=Math.sqrt(m[0]*m[0]+m[2]*m[2])*spread,h=m[5]*leader;
      const base=m[13],a=Math.atan2(m[2],m[0]);
      stamp(x,z,width*1.61,(i,dx,dz)=>{
        const q=Math.sqrt(dx*dx+dz*dz)/width;
        if(q>=1.61)return;
        // Soft sky loss under the lower whorl, separate from the long
        // directional shadow. The crown edge has gaps between branches.
        const under=Math.max(0,1-q*.62);
        occ[i]=Math.max(occ[i],under*under*.895);
        if(q>1.09)return;
        const t=Math.atan2(dz,dx)+a;
        const lobe=.839+.111*Math.sin(7*t+q)+.064*Math.cos(13*t-q*2.6)+.051*Math.sin(23*t);
        if(q>lobe)return;
        const crown=base+h*(1-.78*Math.pow(q/lobe,1.1));
        peak[i]=Math.max(peak[i],crown);
      });
    }
  }
  for(const [x,y,z,X,Y,Z,material,,hull] of blocks){
    if(material!=='rock'||!hull?.height)continue;
    const cx=(x+X)*.5,cz=(z+Z)*.5,wx=(X-x)*.5,wz=(Z-z)*.5;
    stamp(cx,cz,Math.max(wx,wz)+1.65,(i,dx,dz)=>{
      const height=hull.height(cx+dx,cz+dz);
      if(height>peak[i])peak[i]=height;
      const k=Math.max(0,1-Math.hypot(dx/(wx+1.31),dz/(wz+1.31)));
      occ[i]=Math.max(occ[i],k*.819);
    });
  }
  // Opaque foundations shade the snow at their feet. Elevated structures
  // add their skyline without a false contact patch under the walkway.
  for(const [x,y,z,X,Y,Z] of buildings){
    const wx=(X-x)*.5,wz=(Z-z)*.5;
    stamp((x+X)*.5,(z+Z)*.5,Math.max(wx,wz)+2.4,(i,dx,dz)=>{
      const d=Math.hypot(Math.max(0,Math.abs(dx)-wx),Math.max(0,Math.abs(dz)-wz));
      if(d<.05)peak[i]=Math.max(peak[i],Y);
      if(y<1&&d<2.4){
        const k=1-d/2.4;
        occ[i]=Math.max(occ[i],.614*k*k);
      }
    });
  }
}

// Sweep the convex upper envelope of the northward profile. A peak
// hidden behind the new one will stay hidden for every point behind it.
// The receiver can be below its tree, so query before adding that crown.
export function horizonProfile(height,peak,n,pitch,bearing,out,channel){
  // Resample onto a sheared grid, trace straight profiles, then undo
  // the shear. Rounding the bearing to a new X every few rows makes
  // even a plane flicker between two slopes at a low sun angle.
  const shift=Int32Array.from({length:n},(_,i)=>Math.ceil(i*bearing));
  const frac=Float64Array.from(shift,(x,i)=>x-i*bearing);
  const distance=pitch*Math.hypot(1,bearing),energy=255/(scale*distance);
  const at=new Int32Array(n),y=new Float64Array(n),sweep=new Float32Array((n+1)*n);
  for(let start=-1;start<n+shift[n-1];start++){
    let last=-1;
    for(let r=0;r<n;r++){
      const x=start-shift[r];if(x< -1)break;if(x>=n)continue;
      const k=r*n+Math.max(0,x),next=k+(x>=0&&x<n-1?1:0),t=frac[r];
      const bottom=height[k]+t*(height[next]-height[k]);
      const crown=peak[k]+t*(peak[next]-peak[k]);
      while(last>0 && (y[last-1]-bottom)*(r-at[last])>=(y[last]-bottom)*(r-at[last-1]))last--;
      const horizon=last>=0?(y[last]-bottom)/(r-at[last]):0;
      const overhead=(crown-bottom)*.45*distance;
      sweep[r*(n+1)+x+1]=Math.min(255,Math.max(overhead,horizon)*energy);
      if(crown>bottom)while(last>0 && (y[last-1]-crown)*(r-at[last])>=(y[last]-crown)*(r-at[last-1]))last--;
      y[++last]=crown;at[last]=r;
    }
  }
  for(let j=0;j<n;j++){
    const t=frac[j];
    for(let i=0;i<n;i++){
      const k=j*(n+1)+i;
      out[(j*n+i)*4+channel]=Math.round(t*sweep[k]+(1-t)*sweep[k+1]);
    }
  }
}

function skylight(height,peak,n,pitch,occ,out){
  const near=Math.max(1,Math.round(1.6/pitch)),far=near*3;
  for(let j=far;j<n-far;j++)for(let i=far;i<n-far;i++){
    const k=i+j*n,h=height[k];
    let loss=0;
    for(let s=0;s<8;s++){
      const d=s===0?1:s===1?-1:s===2?n:s===3?-n:s===4?n+1:s===5?n-1:s===6?-n+1:-n-1;
      const slope=Math.max(0,peak[k+d*near]-h,(peak[k+d*far]-h)/3);
      loss+=slope/(slope+near*pitch*(s<4?1:1.414));
    }
    out[k*4+3]=Math.round(Math.min(1,occ[k]+loss*.071)*255);
  }
}

export function horizonField(plane,trees,rocks,{size=768,x=0,z=-15,span=306,buildings=[]}={}){
  const pitch=span/size,x0=x-.5*span,z0=z-.5*span;
  const height=elevationGrid(plane,size,x0,z0,pitch);
  const superstructure=height.slice(),ambient=new Float32Array(size*size);
  const data=new Uint8Array(size*size*4);
  plant(superstructure,ambient,size,x0,z0,pitch,trees,rocks,buildings);
  for(let c=0;c<bearings.length;c++)horizonProfile(height,superstructure,size,pitch,bearings[c],data,c);
  skylight(height,superstructure,size,pitch,ambient,data);
  const texture=new T.DataTexture(data,size,size,T.RGBAFormat);
  texture.name='Terrain • directional horizons and hemispheric shelter';
  texture.generateMipmaps=true;texture.magFilter=T.LinearFilter;
  texture.minFilter=T.LinearMipmapLinearFilter;texture.needsUpdate=true;
  return {texture,rect:new T.Vector4(x0,z0,1/span,1/span)};
}

// Patch the site-local snow after its tyre and weather layers. Spill
// from warm lamps is added separately by the material after this step.
export function forestLight(surface,trees,rocks,sun,options) {
  const local=surface.material,{texture,rect}=horizonField(surface.geometry,trees,rocks,options);
  const before=local.onBeforeCompile,old=local.customProgramCacheKey();
  local.customProgramCacheKey=()=>old+'|terrain-horizon-v1';
  local.onBeforeCompile=(shader,r)=>{
    before.call(local,shader,r);
    shader.uniforms.horizonField={value:texture};
    shader.uniforms.horizonRange={value:rect};
    shader.uniforms.rakingLight={value:sun};
    shader.fragmentShader=`
      uniform sampler2D horizonField;
      uniform vec4 horizonRange;
      uniform vec3 rakingLight;
      `+shader.fragmentShader.replace('#include <aomap_fragment>',`
        vec3 snowPos=cameraPosition+(vec4(-vViewPosition,0.)*viewMatrix).xyz;
        vec2 atSlope=(snowPos.xz-horizonRange.xy)*horizonRange.zw;
        vec4 terrain=texture2D(horizonField,atSlope);
        float cutoff=smoothstep(.0,.059,.5-max(abs(atSlope.x-.5),abs(atSlope.y-.5)));
        float bearing=rakingLight.x/max(.001,-rakingLight.z);
        float tangent=rakingLight.y/max(.001,length(rakingLight.xz));
        vec3 peaks=terrain.rgb*1.35;
        // Smooth widths include the angular diameter of the key and a
        // wider penumbra in distant, progressively mipmapped snow.
        float amount=.045+.104*smoothstep(31.,163.,length(vViewPosition));
        vec3 loss=smoothstep(vec3(tangent-.019),vec3(tangent+amount),peaks);
        float moon=mix(loss.b,loss.g,smoothstep(.293,.503,bearing));
        float backSlope=mix(moon,loss.r,smoothstep(.521,.73,bearing))*cutoff;
        float ambient=terrain.a*cutoff;
        float distanceMix=smoothstep(12.,34.,length(vViewPosition));
        float shadow=backSlope*(.69+.31*distanceMix);
        reflectedLight.directDiffuse*=1.-.791*shadow;
        reflectedLight.directSpecular*=1.-.921*shadow;
        reflectedLight.indirectDiffuse*=vec3(1.)-vec3(.739,.69,.601)*ambient;
        reflectedLight.indirectSpecular*=1.-.56*ambient;
        reflectedLight.indirectDiffuse*=vec3(1.)-vec3(.384,.281,.194)*shadow;
        #include <aomap_fragment>
      `);
  };
  return texture;
}
