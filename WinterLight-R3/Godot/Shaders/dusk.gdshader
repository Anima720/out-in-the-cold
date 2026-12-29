// Adapted from the local R2 source by Tools/effects.py.
shader_type spatial;
render_mode unshaded, cull_front, fog_disabled, depth_draw_never;
uniform float time;uniform vec3 sun;varying vec3 ray;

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

  vec3 day(vec3 d){
    float h=max(.0,d.y);
    float roundSun=distance(d,sun);
    float radial=exp(-2.1*roundSun);
    vec2 air=d.xz/(h+.21);
    vec2 p=air*vec2(2.25,3.12)+vec2(.014*time,17.);
    float f=clouds(p+clouds(p*.33));
    float edge=smoothstep(.29,.77,f)*smoothstep(.027,.22,h);
    vec3 orange=vec3(1.43,.435,.109);
    vec3 col=mix(vec3(1.66,.7,.25),orange,smoothstep(0.,.17,h));
    col=mix(col,vec3(.135,.136,.219),smoothstep(.075,.685,h));
    vec3 dark=vec3(.087,.053,.067)+radial*vec3(.67,.102,.007);
    float band=smoothstep(.41,.66,f);
    col=mix(col,mix(col*vec3(1.34,.85,.56),dark,band),edge*.93);
    float high=clouds(air*vec2(3.3,21.)-23.+.027*time);
    col+=vec3(.47,.19,.05)*smoothstep(.48,.83,high)*(1.-edge);
    col+=vec3(1.44,.42,.064)*radial*(1.05-.8*edge);
    float billow=1.-.78*edge-.2*smoothstep(.47,.68,high);
    col+=vec3(2.68,1.06,.19)*exp(-13.*roundSun)*billow;
    col+=vec3(10.,4.5,1.24)*exp(-48.*roundSun)*billow;
    col+=vec3(24.,18.,8.)*(1.-smoothstep(.026,.0278,roundSun))*billow;
    return col;
  }
void vertex(){
   ray=VERTEX;
   vec4 clip=PROJECTION_MATRIX*vec4(mat3(VIEW_MATRIX)*VERTEX,1.);
   clip.z=0.0000008*clip.w;
   POSITION=clip;
 }
void fragment(){ALBEDO=day(normalize(ray));}
