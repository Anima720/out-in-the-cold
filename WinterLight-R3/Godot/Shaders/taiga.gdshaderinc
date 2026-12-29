// Shared working-linear bough response. Tools/taiga.cjs also injects these
// pure functions into the one-time R2 silhouette bake. No per-pixel noise.
vec3 taigaLight(vec3 np, vec3 sun, vec3 sky, vec3 key, float edge, float age, float seed) {
  float wrap=max(0.,.304+.696*dot(np,sun));
  vec3 ambient=sky*(.728+.272*max(0.,np.y));
  vec3 direct=key*(.847*wrap+.349*edge);
  return (ambient+direct)*(.719+.305*age)*mix(.854,1.146,seed);
}
float taigaCoverage(float alpha,vec2 u,vec2 v) {
  // Preserve coverage as the texel footprint grows, but avoid stretching a
  // nearly edge-on card into an opaque white streak at grazing incidence.
  vec2 dx=u*vec2(1024.,512.),dy=v*vec2(1024.,512.);
  float area=abs(dx.x*dy.y-dx.y*dy.x);
  float aspect=clamp(5.3*area/max(.0001,dot(dx,dx)+dot(dy,dy)),0.,1.);
  float mip=clamp(.5*log2(max(area,1.)),0.,6.);
  return alpha*(1.+mip*.269)*(.69+.31*aspect);
}
vec3 taigaBough(vec4 spray,vec3 lit,vec3 exposure,vec3 tone,float snow) {
  // Blue stores depth of the wind-packed mounds. Dry pendant needles never
  // inherit the sun-facing plane's thick snow or its strong specular value.
  float load=.466*tone.g+.336*max(0.,exposure.x)+.074*exposure.z+.157*exposure.y-.037;
  float retained=smoothstep(.556,.990,.776*spray.b+.498*load);
  float cover=snow*retained*mix(.124,1.,smoothstep(.21,.61,load));
  float tint=clamp(.74*tone.b+.32*exposure.y,0.,1.);
  vec3 mature=mix(vec3(.029,.067,.059),vec3(.022,.078,.072),tint);
  vec3 fresh=mix(vec3(.124,.197,.095),vec3(.101,.198,.156),tint);
  vec3 needles=mix(mature,fresh,spray.r*spray.r)*(.783+.462*spray.r);
  needles*=mix(vec3(1.103,.963,.827),vec3(.846,1.025,1.136),exposure.y);
  vec3 dry=mix(needles,vec3(.096,.057,.039),spray.g);
  vec3 ice=mix(vec3(.289,.379,.496),vec3(.788,.843,.894),.72*spray.b+.24*tone.r);
  return mix(dry,ice,cover)*lit*(.147+.853*tone.r);
}
