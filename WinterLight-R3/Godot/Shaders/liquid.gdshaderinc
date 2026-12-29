// A live viewport is a single HDR image without mip levels. Integrate a
// compact cross on its texel grid to scatter the reflection on rough ice.
vec3 reflected_light(sampler2D source_tex, vec2 st, float lod) {
 vec2 d=vec2(1.)/vec2(textureSize(source_tex,0))*(exp2(min(3.6,lod))*.39);
 vec2 a=vec2(d.x,.41*d.y);
 vec2 b=vec2(-.41*d.x,d.y);
 vec3 s=texture(source_tex,st).rgb*.32;
 s+=(texture(source_tex,st+a).rgb+texture(source_tex,st-a).rgb)*.17;
 s+=(texture(source_tex,st+b).rgb+texture(source_tex,st-b).rgb)*.17;
 return s;
}

