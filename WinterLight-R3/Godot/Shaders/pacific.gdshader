// Adapted from the local R2 source by Tools/effects.py.
shader_type spatial;
render_mode unshaded, cull_front, fog_disabled, depth_draw_never;

uniform sampler2D grains : repeat_enable, filter_linear_mipmap;
uniform vec3 moon;
uniform float seconds;
float n(vec2 p){return texture(grains,(p+.5)/128.).r;}
float fractal(vec2 p){
  mat2 m=mat2(vec2(1.81,-.86),vec2(.86,1.81));
  float v=.51*n(p);p=m*p;v+=.255*n(p);p=m*p;v+=.134*n(p);
  p=m*p;v+=.071*n(p);p=m*p;return v+.03*n(p);
}
vec3 horizon(float s){
  return vec3(.042,.083,.142)+vec3(.092,.152,.211)*pow(s,6.);
}

varying vec3 ray;
void vertex(){
   ray=VERTEX;
   vec4 clip=PROJECTION_MATRIX*vec4(mat3(VIEW_MATRIX)*VERTEX,1.);
   clip.z=0.0000008*clip.w;
   POSITION=clip;
 }
void fragment(){
  vec3 d=normalize(ray);
  float h=max(.001,d.y),a=max(0.,dot(moon,d));
  vec3 c=mix(horizon(a),vec3(.003,.008,.031),smoothstep(0.,.48,h));
  vec2 drift=vec2(seconds*.037,-seconds*.024);
  vec2 p=d.xz*vec2(3.1,5.4)/(h+.114)+drift;
  float cl=fractal(p);
  float rim=fractal(p+vec2(.074,-.17));
  float open=pow(a,23.);
  float cover=smoothstep(.351,.623,cl+.06*smoothstep(.04,.29,h)-.186*open);
  vec3 billow=mix(vec3(.092,.137,.214),vec3(.008,.017,.049),smoothstep(.24,.69,cl));
  billow+=vec3(.21,.33,.46)*max(0.,rim-cl+.023)*(.39+1.75*open);
  float line=.167+.064*sin(6.4*d.x-.31*d.z+.12*seconds)+.061*n(vec2(d.x*5.,d.z*3.));
  float veil=h-line;
  float curtains=exp(-13.*abs(veil))*smoothstep(-.021,.007,veil);
  float folds=.24+.51*n(vec2(21.*d.x,23.*d.z)+drift)+.25*n(vec2(137.*d.x,169.*d.z));
  c+=vec3(.012,.116,.091)*curtains*folds;
  vec2 st=d.xz*489./(h+.35);
  vec2 star=texture(grains,(floor(st)+.5)/128.).gb;
  float point=1.-smoothstep(.01,.29,length(fract(st)-.52));
  c+=vec3(.51,.72,1.)*point*step(.979,star.r)*star.g*smoothstep(.12,.41,h);
  c=mix(c,billow,cover*smoothstep(.009,.085,h));
  vec3 silver=vec3(.54,.788,1.);
  c+=silver*(.121*open+.32*pow(a,174.)+.43*pow(a,1640.))*(1.-.93*cover)*smoothstep(.003,.137,h);
  float orb=1.-smoothstep(.0161,.0177,length(d-moon));
  c+=silver*orb*(1.94+1.44*n(d.xy*240.))*(1.-.92*cover);

  ALBEDO=c;
  
  
}

