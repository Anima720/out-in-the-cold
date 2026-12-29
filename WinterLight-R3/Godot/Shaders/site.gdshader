shader_type sky;
uniform samplerCube district: filter_linear;
uniform float gain=1.;
void sky(){
 vec3 radiance=max(vec3(0.),texture(district,EYEDIR).rgb);
 // Maintain some cool ambient return in dim galleries.
 COLOR=mix(vec3(.115,.143,.18),min(vec3(3.1),radiance*gain),.78);
}
