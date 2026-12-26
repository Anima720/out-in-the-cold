// The gunfire system keeps a fixed light budget. The transport uses
// camera-facing glows, two shafts in the snow and their footprints, so
// calling another aircraft never recompiles the scene's lit materials.
import {G,THREE,V3,smooth} from './core.js';
import {TEX} from './geom.js';
import {groundY} from './physics.js';

const additive={transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false};
const fixtures=[V3(1.516,-.957,-2.1),V3(0,-1.387,3.65)];
const down=V3(0,-1,0),delta=V3();

export function transportLights(group,parent=G.scene){
  const own=[];
  function lamps(name,entries,size){
    const pos=[],colors=[];
    for(const [x,y,z,c] of entries){
      pos.push(x,y,z);colors.push(...new THREE.Color(c).toArray());
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    const mat=new THREE.PointsMaterial({...additive,map:TEX.soft??null,vertexColors:true,size:size*.64});
    const points=new THREE.Points(geo,mat);
    points.name=name;points.renderOrder=4;group.add(points);
    const core=mat.clone();core.size*=.27;core.fog=false;
    const filament=new THREE.Points(geo,core);
    filament.renderOrder=5;points.add(filament);
    filament.onBeforeRender=()=>{core.opacity=mat.opacity*1.8;};
    own.push(geo,mat,core);
    return points;
  }
  const amber=0xffa95c,ice=0xcaedff;
  const cabin=lamps('Cabin lamps',[
    [1.338,.76,-2.475,amber],[1.338,.76,-2.1,amber],[1.338,.76,-1.725,amber],
    [1.328,.25,-2.1,0xce551e],[.73,.72,3.63,amber],[-.73,.72,3.63,amber]
  ],1.46);
  lamps('Navigation lights',[[1.39,.67,2.708,0x3dffc4],[-1.39,.67,2.708,0xff3823]],1.13);
  const beacon=lamps('Belly strobe',[[0,-1.405,.685,0xff3215]],1.82);
  const flood=lamps('Landing lamps',fixtures.map(p=>[p.x,p.y,p.z,ice]),1.64);
  const beams=new THREE.Group();beams.name='Rope floodlights';parent.add(beams);
  const cone=new THREE.CylinderGeometry(.075,2.82,1,24,1,true).translate(0,-.5,0);
  const shaft=new THREE.ShaderMaterial({
    ...additive,side:THREE.DoubleSide,forceSinglePass:true,uniforms:{gain:{value:0}},
    vertexShader:`centroid varying vec3 n;centroid varying vec3 v;centroid varying float t;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        n=normalMatrix*normal;v=-p.xyz;t=-position.y;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`uniform float gain;centroid varying vec3 n;centroid varying vec3 v;centroid varying float t;
      void main(){
        if(!(t>=-.001&&t<=1.001))discard;
        float rim=abs(dot(normalize(n),normalize(v)));
        float haze=.055+.125*exp(-t*8.);
        gl_FragColor=vec4(.62,.8,1.,gain*haze*rim*rim*(1.-smoothstep(.88,1.,t)));
      }`
  });
  const plane=new THREE.PlaneGeometry(7.35,7.35).rotateX(-Math.PI/2);
  const pool=new THREE.MeshBasicMaterial({...additive,map:TEX.soft??null,color:ice});
  own.push(cone,shaft,plane,pool);
  const spots=fixtures.map(local=>{
    const beam=new THREE.Mesh(cone,shaft),foot=new THREE.Mesh(plane,pool);
    beams.add(beam,foot);return {beam,foot,local};
  });
  return {
    update(t,leave){
      const power=smooth((t-2.44)/.85)*(1-smooth((t-leave)/.84));
      cabin.material.opacity=.49*power;
      beacon.material.opacity=t%1.12<.117?1:.084;
      beams.visible=power>0;
      flood.material.opacity=.97*power;
      if(!beams.visible)return;
      shaft.uniforms.gain.value=power;
      pool.opacity=.345*power;
      for(const {beam,foot,local} of spots){
        const top=beam.position.copy(local).applyMatrix4(group.matrixWorld);
        const p=foot.position.set(top.x-.25,0,top.z+.33);
        p.y=groundY(p.x,p.z)+.04;
        delta.subVectors(p,top);
        beam.scale.y=delta.length();
        beam.quaternion.setFromUnitVectors(down,delta.normalize());
      }
    },
    dispose(){
      beams.removeFromParent();
      for(const asset of own)asset.dispose();
    }
  };
}
