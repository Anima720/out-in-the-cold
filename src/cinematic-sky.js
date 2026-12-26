// Procedural atmosphere for the two cutaway locations. All cloud bands are
// evaluated in world directions, so dolly moves never drag the sky with them.
import { THREE, mulberry32 } from './core.js';

let map;
export function noiseMap(){
  if(map)return map;
  const N=256,r=mulberry32(28714),data=new Uint8Array(N*N*4);
  for(let i=0;i<data.length;i++)data[i]=Math.floor(256*r());
  map=new THREE.DataTexture(data,N,N,THREE.RGBAFormat);
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.minFilter=THREE.LinearMipmapLinearFilter;map.magFilter=THREE.LinearFilter;
  map.generateMipmaps=true;map.needsUpdate=true;
  return map;
}
export const noise=`
  uniform sampler2D grainMap;
  float grain(vec2 p) {
    vec2 a=floor(p), b=fract(p);
    return texture2D(grainMap,(a+b*b*(3.-2.*b)+.5)/256.).r;
  }
  float clouds(vec2 p) {
    mat2 m=mat2(1.72,1.,-1.,1.72);
    float f=.52*grain(p);p=m*p+57.2;
    f+=.27*grain(p);p=m*p+17.9;
    f+=.14*grain(p);p=m*p-45.3;
    return f+.07*grain(p);
  }
`;
export const grade=`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;
const dusk=`
  vec3 day(vec3 d){
    float h=max(.0,d.y);
    float roundSun=distance(d,sun);
    float radial=exp(-2.1*roundSun);
    vec2 air=d.xz/(h+.21);
    vec2 p=air*vec2(2.25,3.12)+vec2(.014*time,17.);
    float f=clouds(p+clouds(p*.33));
    float edge=smoothstep(.29,.77,f)*smoothstep(.027,.22,h);
    vec3 orange=vec3(1.43,.435,.109);
    vec3 col=mix(vec3(1.66,.7,.25),orange,smoothstep(0.,.17,h));
    col=mix(col,vec3(.135,.136,.219),smoothstep(.075,.685,h));
    vec3 dark=vec3(.087,.053,.067)+radial*vec3(.67,.102,.007);
    float band=smoothstep(.41,.66,f);
    col=mix(col,mix(col*vec3(1.34,.85,.56),dark,band),edge*.93);
    float high=clouds(air*vec2(3.3,21.)-23.+.027*time);
    col+=vec3(.47,.19,.05)*smoothstep(.48,.83,high)*(1.-edge);
    col+=vec3(1.44,.42,.064)*radial*(1.05-.8*edge);
    float billow=1.-.78*edge-.2*smoothstep(.47,.68,high);
    col+=vec3(2.68,1.06,.19)*exp(-13.*roundSun)*billow;
    col+=vec3(10.,4.5,1.24)*exp(-48.*roundSun)*billow;
    col+=vec3(24.,18.,8.)*(1.-smoothstep(.026,.0278,roundSun))*billow;
    return col;
  }
`;
const moon=`
  vec3 night(vec3 d){
    float h=max(.001,d.y);
    vec2 air=d.xz/(h+.18);
    float cloud=clouds(air*2.1-vec2(time*.03,5.1));
    vec3 sky=mix(vec3(.075,.143,.194),vec3(.002,.008,.02),smoothstep(.02,.4,h));
    vec3 cold=normalize(vec3(.718,.276,-.753));
    float halo=max(.0,dot(cold,d));
    sky+=vec3(.048,.07,.102)*pow(halo,14.);
    sky+=vec3(.065,.115,.16)*pow(halo,100.);
    sky+=vec3(.2,.274,.35)*pow(halo,480.);
    sky+=vec3(.64,.85,.97)*(1.-smoothstep(.017,.019,length(d-cold)));
    // Two softly waving sheets, individual vertical rays and a sharp lower rim.
    float x=d.x*1.47+d.z*.32;
    float s=sin(x*3.6+time*.042)+.24*sin(x*10.1-time*.07);
    float base=.345+.113*s;
    float y=h-base;
    float ray=.18+.48*grain(vec2(x*68.-time*.38,41.))+.33*grain(vec2(x*183.-time*.4,12.));
    float curtain=exp(-abs(y)*12.)*smoothstep(-.026,.017,y)*ray;
    curtain+=.35*exp(-abs(y+.073+.036*sin(9.*x))*23.)*ray;
    sky+=vec3(.012,.168,.116)*curtain;
    sky+=vec3(.024,.061,.143)*curtain*smoothstep(.02,.14,y);
    vec2 scatter=air*vec2(180.,130.);
    vec2 tile=floor(scatter);
    vec2 cell=fract(scatter)-.5;
    float star=smoothstep(.968,1.,grain(tile*3.71))*(1.-smoothstep(.01,.26,length(cell)));
    sky+=vec3(.38,.5,.56)*star*smoothstep(.11,.3,h);
    return mix(sky,vec3(.029,.062,.093)+pow(halo,11.)*vec3(.082,.105,.117),smoothstep(.39,.75,cloud)*.77);
  }
`;
export const GULF_SUN=new THREE.Vector3(-.215,.123,-1).normalize();
export function makeSky(polar=false){
  const time={value:0};
  const mesh=new THREE.Mesh(new THREE.SphereGeometry(1900,48,24),new THREE.ShaderMaterial({
    name:polar?'Polar light':'Gulf dusk',side:THREE.BackSide,depthWrite:false,
    uniforms:{time,grainMap:{value:noiseMap()},sun:{value:GULF_SUN}},
    vertexShader:`varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position.z=gl_Position.w;
      }`,
    fragmentShader:`uniform float time;uniform vec3 sun;varying vec3 ray;
      ${noise}
      ${polar?moon:dusk}
      void main(){
        gl_FragColor=vec4(${polar?'night':'day'}(normalize(ray)),1.);
        ${grade}
      }`
  }));
  mesh.frustumCulled=false;mesh.renderOrder=101;
  mesh.userData.time=time;
  return mesh;
}
