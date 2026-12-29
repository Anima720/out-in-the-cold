// Adapted from the local R2 source by Tools/effects.py.
shader_type spatial;
render_mode unshaded, cull_front, fog_disabled, depth_draw_never;

      uniform float time;
      varying vec3 ray;
      
  uniform sampler2D grainMap : repeat_enable, filter_linear_mipmap;
  float grain(vec2 p) {
    vec2 a=floor(p), b=fract(p);
    return texture(grainMap,(a+b*b*(3.-2.*b)+.5)/256.).r;
  }
  float clouds(vec2 p) {
    mat2 m=mat2(vec2(1.72,1.),vec2(-1.,1.72));
    float f=.52*grain(p);p=m*p+57.2;
    f+=.27*grain(p);p=m*p+17.9;
    f+=.14*grain(p);p=m*p-45.3;
    return f+.07*grain(p);
  }

      void vertex(){
   ray=VERTEX;
   vec4 clip=PROJECTION_MATRIX*vec4(mat3(VIEW_MATRIX)*VERTEX,1.);
   clip.z=0.0000008*clip.w;
   POSITION=clip;
 }
void fragment(){
        vec3 d=normalize(ray);
        float h=max(d.y,0.);
        float q=clamp(dot(d,normalize(vec3(-.71,.104,-.69))),0.,1.);
        vec2 p=d.xz/(h+.064)*1.15+vec2(time*.0067,65.);
        float n=clouds(p+clouds(p*.64)*.45)*.84+.16*clouds(3.82*p);
        vec3 cloud=mix(vec3(.08,.13,.20),vec3(.65,.74,.83),smoothstep(.25,.78,n));
        cloud+=vec3(1.23,.64,.26)*(pow(q,28.)+.72*pow(q,132.))*smoothstep(.28,.64,n);
        cloud+=vec3(4.,2.6,1.6)*pow(q,2280.);
        vec3 haze=vec3(.24,.32,.44)+vec3(.60,.23,.076)*pow(q,10.);
        ALBEDO=mix(haze,cloud,smoothstep(-.04,.19,d.y));
      }
