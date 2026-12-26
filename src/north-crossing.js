// The chapter looks across the gorge from the east. Remodel just these two
// banks against the local terrain, leaving the main train sequence untouched.
import { THREE, mulberry32, smooth, lerp } from './core.js';
import { W } from './world.js';
import { M } from './mats.js';
import { Builder } from './geom.js';
import { block, beam } from './industry.js';

const iron=0x575e63, dark=0x282e34, rust=0x76402b, sides=[-1,1];
function bank(near,D,floor){
  const random=mulberry32(near?1901:1934),pos=[],uv=[],indices=[],col=[];
  const levels=[0,.018,.052,.112,.153,.17,.221,.266,.306,.346,.387,.398,.434,.493,.561,.584,.643,.717,.763,.799,.863,.924,1];
  const delta=620/120,z=near?0:-90,sgn=near?-1:1;
  const xs=[];
  for(let i=-60;i<=60;i++){
    xs.push(i*delta);
    if(i>=-19&&i<19)xs.push((i+.5)*delta);
  }
  const n=xs.length-1;
  // The rim shares the broad terrain's vertices. Lower rock shelves walk
  // into the channel and shear sideways, splitting the strata into fans.
  for(let j=0;j<levels.length;j++)for(let i=0;i<=n;i++){
    const f=levels[j],x=xs[i];
    const p=pos.length/3;
    const xa=Math.floor(x/delta)*delta,topZ=-D+z-sgn*.01;
    const rim=lerp(floor(xa,topZ),floor(xa+delta,topZ),(x-xa)/delta);
    const bend=x+Math.sin(x*.19+f*3.8)*1.79+Math.sin(f*9.3+x*.37)*.56;
    const ribs=.66*Math.sin(bend*.17)+.27*Math.sin(bend*.56)+.19*Math.cos(x*1.275+f*6.55);
    // Break the outcrops along faults so snow cannot read as four
    // perfectly parallel lines across a several-hundred-metre cliff.
    const a=f+.062*Math.sin(x*.087+f*2.9)+.017*Math.cos(.23*x+f*6.1);
    const slab=.68+.43*Math.sin(.129*x)+.13*Math.cos(.35*x+1.8);
    const shelf=(a>.153?1.36*slab:0)+(a>.387?1.6*(1.35-slab):0)
               +(a>.584?.85+.65*Math.cos(x*.21):0)+(a>.763?1.57*slab:0);
    const mask=smooth(f/.126);
    const depth=f*4.23+shelf+mask*(2.16*ribs+.86*(random()-.5)+.67*Math.sin(f*24+x*.079));
    const y=lerp(rim,-35.6,f)+(1-f)*mask*(1.4*Math.sin(x*.097)+.877*ribs+.61*(random()-.5));
    const xx=x+mask*(.77*Math.sin(f*3.27+x*.109)+.56*(random()-.5));
    const c=.97+.13*ribs+.1*(random()-.5);
    pos.push(xx,y,z+sgn*depth);
    uv.push(xx/6.8+(depth*.062),y/5.3+xx*.029);
    col.push(c,j===0?1:j===1?.64:0,.67+.33*(1-f));
    if(i&&j){
      const a=p-n-2;
      if(near)indices.push(a,a+1,p,a,p,p-1);
      else indices.push(a,p,a+1,a,p-1,p);
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(indices);g.computeVertexNormals();
  return g;
}

function bankMaterial(){
  return new THREE.ShaderMaterial({
    vertexColors:true,side:THREE.DoubleSide,
    uniforms:{rock:{value:M.rock.map},sun:{value:W.sunDir},haze:{value:W.fogColor},mist:{value:.01}},
    vertexShader:`
      varying vec3 N,C; varying vec2 T;
      void main(){
        N=normal; C=color; T=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform sampler2D rock; uniform float mist;
      uniform vec3 sun,haze; varying vec3 N,C; varying vec2 T;
      void main() {
        vec3 n=normalize(N);
        vec3 face=texture2D(rock,T).rgb;
        float vein=texture2D(rock,T*.273+vec2(.145,.37)).r;
        float seam=texture2D(rock,T*vec2(1.74,.277)).g;
        float line=n.y+C.g*.98+face.r*.58+vein*.74+seam*.6-.21;
        float frost=smoothstep(.35,.79,line);
        vec3 stone=.028+face*vec3(.70,.81,.94);
        vec3 ice=vec3(.382,.47,.58)+face*.54;
        float lit=max(dot(n,sun),0.);
        vec3 col=mix(stone,ice,frost)*C.r*C.b;
        col*=vec3(.68,.77,.91)+vec3(.69,.47,.31)*lit;
        float dist=gl_FragCoord.z/gl_FragCoord.w;
        float air=1.-exp(-mist*mist*dist*dist);
        gl_FragColor=vec4(mix(col,haze,air),1.);
      }`
  });
}

// The overhead feed drops to the eastern tray at each abutment. The last
// pole stands at a different distance from the rim on either bank.
export function bridgeLead(wires,x,z,dx,edge,side){
  const tx=3.89+dx*.236,tz=edge+side*1.324;
  wires.path([[x+dx,8.82,z],[x+dx*.93,7.79,z-side*1.55],
    [tx+2.39+dx*.32,3.29,tz+side*2.57],[tx,1.478,tz]],.023,13);
}
function terminal(b,z,side){
  const d=z+side*1.324;
  block(b,3.89,.856,d,1.043,.941,.752,'steel',dark);
  block(b,3.89,1.336,d,1.103,.107,.814,'steel',rust);
  for(const dx of [-1.4,-.92,.92,1.4])
    b.cyl(3.89+dx*.236,1.461,d,.038,.051,.191,'steel',0xd7d5cc,0,0,0,7);
  beam(b,[3.83,.724,d],[3.191,.203,z+side*.06],.196,.203,'steel',rust);
}
function bearing(b,x,z) {
  block(b,x,-.568,z,.782,.574,1.061,'steel',dark);
  block(b,x,-.268,z,1.092,.183,1.452,'steel',iron);
  for(const a of sides)
    block(b,x+a*.377,-.71,z,.131,.693,1.192,'steel',rust);
}
function walkway(b,z) {
  // All coordinates are relative to the individual span. Anchor the
  // feeder trough to the falling section, including its end reflectors.
  for(const a of sides) {
    block(b,2.96*a,.104,z,.819,.151,29.73,'steel',iron);
    block(b,3.2*a,-.119,z,.193,.226,29.71,'steel',rust);
    block(b,3.319*a,1.186,z,.077,.078,29.69,'steel',iron);
    block(b,3.319*a,.685,z,.052,.052,29.69,'steel',dark);
    for(let i=0;i<11;i++) {
      const d=z-14.724+2.9448*i;
      block(b,3.319*a,.656,d,.081,1.121,.1,'steel',iron);
      if(i%2===0){
        beam(b,[a*2.469,-.557,d],[a*3.289,.019,d],.116,.116,'steel',dark);
        block(b,a*2.631,5.951,d*.982+.018*z,.106,.449,.616,'steel',rust);
      }
      if(i===0||i===10) {
        block(b,a*3.327,1.272,d,.259,.236,.266,'steel',dark);
        block(b,a*3.329,1.484,d,.151,.218,.151,'marker');
      }
    }
  }
}

export function dressCrossing(group,falling,D,floor) {
  const cliffs=group.children.filter(o=>o.isMesh&&o.material===W.mat.cliff);
  if(cliffs.length===2) {
    const mat=bankMaterial();
    for(const [i,o] of cliffs.entries()) {
      const old=o.geometry;
      o.geometry=bank(i===0,D,floor); o.material=mat;
      o.onBeforeRender=()=>{mat.uniforms.mist.value=W.fogDensity;};
      o.name='Ravine / '+(i?'far bank':'near bank');
      old.dispose();
    }
  }
  // At both rims the abutment and terrain now meet at y=0. Sink the
  // foundation into the snow to keep their two horizontal faces apart.
  const foundation=group.children.find(o=>o.isMesh&&o.material===M.concrete);
  if(foundation)foundation.position.y-=.065;
  const fixed=new Builder(), moving=new Builder();
  const mats={...M,marker:new THREE.MeshBasicMaterial({color:new THREE.Color(2.48,.618,.072)})};
  for(const z of [-30,-60]){
    for(const a of sides) {
      bearing(fixed,2.41*a,z);
      // Tapered buttresses and iron collars read against the dark river.
      beam(fixed,[a*2.518,-1.58,z],[a*3.607,-32.95,z],.816,2.74,'concrete');
      for(let j=0;j<4;j++){
        const y=-2.47-8.66*j;
        block(fixed,a*(2.71+j*.297),y,z,1.34,.372,3.35,'steel',iron);
      }
    }
    block(fixed,0,-1.327,z,7.128,.862,3.725,'concrete');
    block(fixed,0,-2.114,z,6.918,.448,3.493,'steel',dark);
    block(fixed,0,-30.315,z,8.31,1.734,4.462,'concrete');
  }
  for(const z of [0,-90]) {
    terminal(fixed,z,z===0?1:-1);
    for(const a of sides) {
      bearing(fixed,2.4*a,z);
      block(fixed,a*3.697,-6.2,z,1.525,11.77,3.711,'concrete');
      block(fixed,a*3.792,.022,z,1.683,.517,3.934,'concrete');
      block(fixed,a*3.792,.329,z,1.779,.148,3.992,'snow');
      const zz=z===0?2.43:-92.43;
      block(fixed,a*3.397,1.86,zz,.183,3.72,.195,'steel',iron);
      block(fixed,a*3.397,3.76,zz,.739,.214,.653,'steel',dark);
      block(fixed,a*3.397,3.961,zz,.46,.252,.49,'marker');
    }
  }
  walkway(moving,0);walkway(fixed,-45);walkway(fixed,-75);
  fixed.build(mats,group,{cast:false}); moving.build(mats,falling,{cast:false});
  return mats.marker;
}
