// Generated from R2 by Tools/ground.py.
shader_type spatial;
render_mode cull_back, diffuse_burley, specular_schlick_ggx;
uniform sampler2D faceInk:source_color,repeat_disable,filter_linear_mipmap_anisotropic;
uniform samplerCube siteImage : filter_linear;
uniform mat3 eyeToSite;
uniform float siteAmount=0.;
vec3 glazing(vec3 eyeRay,vec3 n){
 if(siteAmount<=0.)return vec3(0.);
 vec3 direction=eyeToSite*reflect(normalize(eyeRay),normalize(n));
 vec3 light=max(vec3(0.),texture(siteImage,direction).rgb);
 return min(vec3(1.78),light/(1.+.443*light))*siteAmount;
}
      uniform vec2 hourDir;
uniform vec2 minuteDir;
uniform vec2 secondDir;
float handMask(vec2 p, vec2 dir, float tail, float tip, float r, float aa) {
  float h = dot(p, dir);
  float w = abs(dot(p, vec2(dir.y, -dir.x)));
  float d = max(w - r, max(h - tip, -tail - h));
  return 1. - smoothstep(-aa, aa, d);
}
vec3 readDial(vec2 p, vec3 col) {
  float aa = clamp(.57 * length(fwidth(p)), .003, .12);
  float r = length(p);
  vec3 luminous = vec3(.69, .93, .76);
  float outline = max(handMask(p, hourDir, .13, .54, .069, aa), handMask(p, minuteDir, .16, .76, .049, aa));
  col *= 1. - .93 * outline;
  float needle = max(handMask(p, hourDir, .09, .50, .047, aa), handMask(p, minuteDir, .12, .73, .033, aa));
  col = mix(col, luminous, needle);
  float sweep = max(handMask(p, secondDir, .29, .89, .014, aa), handMask(p, secondDir, .31, -.17, .029, aa));
  col = mix(col, vec3(1., .186, .034), sweep);
  col = mix(col, vec3(.013, .022, .022), 1. - smoothstep(.057-aa, .057+aa, r));
  col = mix(col, vec3(.98, .39, .1), 1. - smoothstep(.032-aa, .032+aa, r));
  return col;
}
void fragment(){
 // On the turned metal parts R2 explicitly assigns negative U.
 vec3 base=COLOR.rgb;
 vec3 radiance=vec3(0.);
 float metal=.56, polish=.41;
 if(UV.x>=0.){
  vec2 dial=UV*2.-1.;
  base=readDial(dial,texture(faceInk,vec2(UV.x,1.-UV.y)).rgb);
  float edge=smoothstep(.72,1.,length(dial));
  vec3 cover=normalize(NORMAL+.055*vec3(dial,0.));
  float glancing=pow(1.-clamp(dot(VIEW,cover),0.,1.),2.);
  float border=1.-.239*edge;
  radiance=(base*.61+glazing(VERTEX,cover)*vec3(.792,.938,1.)*(.059+.135*edge+.196*glancing))*border;
  base*=.44*border;
  metal=.08;polish=.30;
 }
 ALBEDO=base;
 EMISSION=radiance;
 METALLIC=metal;
 SPECULAR=UV.x>=0.?.135:.52;
 ROUGHNESS=polish;
}
