// Two snow lines. The near cirque has shelves that break up into steep ribs
// and hanging valleys. The second range sits behind a longer path of air.
// Distances stay outside the playable scene, inside the 2500 m camera far plane.
import { THREE, smooth, mulberry32 } from './core.js';

export function alpineBackdrop(world) {
  const rand=mulberry32(404), count=896, layers=15, stride=count+1;
  const tau=Math.PI*2, positions=[],coords=[],indices=[];
  for(let far=1;far>=0;--far){
    const start=positions.length/3;
    const bands=[7,17,37,79,157,319,643].map(n=>Array.from({length:n},()=>rand()*2-1));
    function noise(a,k) {
      const b=bands[k],n=b.length,t=(a/tau+2)*n,i=Math.floor(t);
      const u=smooth(t-i);
      return b[i%n]*(1-u)+b[(i+1)%n]*u;
    }
    for(let j=0;j<=layers;++j){
      const v=j/layers, low=1-v;
      for(let i=0;i<=count;++i) {
        const a=i/count*tau;
        const t=a+.052*low*Math.sin(7*a+2.7*v)+.013*low*Math.sin(20*a-4.4*v);
        const crest=147+58*noise(t,0)+47*noise(t,1)+32*noise(t,2);
        const flank=noise(t+.013*low,3);
        const ribs=noise(t,4)+.56*noise(t,5)+.25*noise(t,6);
        const saddle=24*flank+16*ribs;
        const lip=Math.sin(v*Math.PI);
        const peak=crest+saddle+9*Math.abs(flank);
        const h=(peak*(far?1.48:.94)+48)*Math.pow(v,1.21)-54
          +lip*(23*noise(a-.15*v,1)+10*noise(a+.026*v,3));
        const radius=(far?1560:1075)-253*low-48*noise(t,2)
          -lip*(37*noise(a-.043*v,2)+33*flank+9*ribs)+11*ribs;
        positions.push(radius*Math.cos(a),h,radius*Math.sin(a));
        coords.push(512*i/count,far);
        if(i<count&&j<layers){
          const k=start+j*stride+i;
          indices.push(k,k+1,k+stride,k+1,k+stride+1,k+stride);
        }
      }
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(coords,2));
  g.setIndex(indices);g.computeVertexNormals();
  // Adjacent triangles meet at 0/360 degrees. Keep the longitude UVs split,
  // but smooth the normals across the seam even in a high-power scope.
  const normal=g.attributes.normal,s=new THREE.Vector3(),e=new THREE.Vector3();
  for(let i=0;i<normal.count;i+=stride){
    s.fromBufferAttribute(normal,i).add(e.fromBufferAttribute(normal,i+count)).normalize();
    normal.setXYZ(i,s.x,s.y,s.z);normal.setXYZ(i+count,s.x,s.y,s.z);
  }

  const m=new THREE.ShaderMaterial({
    name:'Windward snowfields',side:THREE.DoubleSide,transparent:true,
    forceSinglePass:true,depthWrite:false,fog:false,
    uniforms:{fogC:{value:world.fogColor},vis:{value:.45},key:{value:world.sunDir},
      field:world.sky.material.uniforms.lattice,night:{value:0}},
    vertexShader:`varying vec3 p,n; varying vec2 st;
      void main(){
        p=position;n=normal;st=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`uniform vec3 fogC,key; uniform float vis,night;
      uniform sampler2D field; varying vec3 p,n; varying vec2 st;
      float sampleHill(vec2 v){
        // Same wrapping lattice as the sky. Fade unresolved octaves to their
        // mean instead of letting the snow sparkle as a distant edge moves.
        vec2 w=fwidth(v);
        float a=1.-smoothstep(.39,1.68,max(w.x,w.y));
        return (texture2D(field,(v+.5)/512.).r-.5)*a;
      }
      void main(){
        vec3 N=normalize(n);
        float y=p.y;
        float rear=st.y;
        vec2 uv=vec2(st.x,y*.063);
        float flow=sampleHill(uv*vec2(1.,.34)+vec2(y*.033,0.));
        uv.x+=flow*1.62+y*.031;
        float flutes=sampleHill(uv*vec2(2.,.84)+13.);
        float shale=sampleHill(uv*vec2(4.,2.4)+vec2(0.,flutes*1.62));
        float rock=flow*.45+flutes*.36+shale*.26;
        float terrace=sampleHill(uv*vec2(1.,4.4)+vec2(-rock*.9,rock));
        float snowline=.69-.31*smoothstep(27.,165.,y);
        float pack=smoothstep(snowline-.11,snowline+.14,N.y+.13*terrace-rock*.72);
        float sunlight=clamp(dot(N,key)+.24*flutes-.15*shale,0.,1.);
        float vein=clamp(.89+.52*rock+.25*terrace,.54,1.15);
        vec3 slab=vec3(.044,.069,.097)*vein;
        vec3 snow=vec3(.348,.447,.567)*(.97-.22*rock);
        vec3 day=mix(slab,snow,pack);
        day+=vec3(.92,.71,.49)*sunlight*mix(.20*vein,.78,pack);
        vec3 moon=mix(vec3(.004,.01,.019)*vein,vec3(.045,.083,.131),pack);
        moon+=vec3(.113,.165,.217)*sunlight*(.23+.72*pack);
        vec3 ridge=mix(day,moon,night);
        float mist=smoothstep(-22.,145.+63.*rear,y+flow*18.);
        float clear=mix(.18,1.,mist)*mix(.79,1.,vis)*(1.-.31*rear);
        vec3 col=mix(fogC,ridge,clear);
        float density=smoothstep(-21.,55.,y)*(.60+.38*vis);
        gl_FragColor=vec4(col,density);
      }`
  });
  const mesh=new THREE.Mesh(g,m);
  mesh.name='Northern ranges';mesh.renderOrder=-9;mesh.frustumCulled=false;
  return mesh;
}
