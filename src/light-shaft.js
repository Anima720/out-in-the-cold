import { THREE } from './core.js';

// Beam geometry's +Z axis goes from the aperture to the spot on the roof.
// Integrate across the round section and extinguish toward its distal end.
// It shares the real spotlight's field angle so the two cannot drift apart.
export function shaft(halfAngle,softness=1) {
  const shape=new THREE.ConeGeometry(Math.tan(halfAngle),1,36,1,true).translate(0,-.5,0).rotateX(-Math.PI/2);
  const shader=new THREE.ShaderMaterial({
    transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,
    uniforms:{power:{value:1},time:{value:0},softness:{value:softness}},
    vertexShader:`centroid varying vec3 vN;centroid varying vec3 vV;centroid varying vec3 vP;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        vN=normalMatrix*normal;vV=-p.xyz;vP=position;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`uniform float power;uniform float time;uniform float softness;
      centroid varying vec3 vN;centroid varying vec3 vV;centroid varying vec3 vP;
      void main(){
        if(!(vP.z>=-.001&&vP.z<=1.001))discard;
        float z=vP.z,edge=clamp(abs(dot(vN,vV))*
          inversesqrt(max(.000000001,dot(vN,vN)*dot(vV,vV))),0.,1.);
        float falloff=smoothstep(.004,.021,z)*(1.-smoothstep(.76,1.,z));
        float ribbon=sin(vP.x*48.+vP.z*27.+time*2.)*sin(vP.y*99.+z*10.+time*1.2);
        float cone=pow(edge,.94*softness)*(.074+.118*exp(-z*8.))*(.97+.083*ribbon);
        gl_FragColor=vec4(.585,.769,.955,power*cone*falloff);
      }`
  });
  shader.forceSinglePass=true;
  const cone=new THREE.Mesh(shape,shader);cone.renderOrder=3;return cone;
}
