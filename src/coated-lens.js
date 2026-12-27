// A thin anti-reflection layer on ballistic glasses. The main PBR pass
// already resolves the PMREM and a small direct highlight. Here we add the
// cold sky gradient and the warm grazing tint, lit by the active hemisphere.
export function coatedLens(shader,coverage){
  shader.fragmentShader=shader.fragmentShader.replace('#include <aomap_fragment>',`
    #include <aomap_fragment>
    #if NUM_HEMI_LIGHTS > 0
    if(${coverage}>.001) {
      vec3 eyeRay=normalize(vViewPosition);
      vec3 skyRay=reflect(-eyeRay,normal)*mat3(viewMatrix);
      float edgeTint=pow(1.-clamp(dot(normal,eyeRay),0.,1.),2.);
      float skyLine=.037+.027*sin(20.*skyRay.x+7.*skyRay.z)
        +.007*sin(88.*skyRay.x-25.*skyRay.z);
      float up=smoothstep(skyLine-.032,skyLine+.017,skyRay.y);
      vec3 upper=hemisphereLights[0].skyColor*vec3(.089,.112,.138);
      vec3 lower=hemisphereLights[0].groundColor*vec3(.074,.079,.081);
      vec3 sky=mix(lower,upper,up)*(.41+.59*exp(-2.63*abs(skyRay.y)));
      float stripe=exp(-abs(skyRay.y-skyLine)*31.);
      vec3 glaze=mix(vec3(.724,.897,1.),vec3(1.47,.826,.524),edgeTint);
      vec3 wp=cameraPosition-(vViewPosition*mat3(viewMatrix));
      float cover=1.-.955*indoorK(wp);
      reflectedLight.indirectSpecular+=sky*glaze*(1.+stripe)*(1.22+.619*edgeTint)
        *(${coverage}*cover);
    }
    #endif
  `);
}
