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

  vec3 night(vec3 d){
    float h=max(.001,d.y);
    vec2 air=d.xz/(h+.18);
    float cloud=clouds(air*2.1-vec2(time*.03,5.1));
    vec3 sky=mix(vec3(.075,.143,.194),vec3(.002,.008,.02),smoothstep(.02,.4,h));
    vec3 cold=normalize(vec3(.718,.276,-.753));
    float halo=max(.0,dot(cold,d));
    sky+=vec3(.048,.07,.102)*pow(halo,14.);
    sky+=vec3(.065,.115,.16)*pow(halo,100.);
    sky+=vec3(.2,.274,.35)*pow(halo,480.);
    sky+=vec3(.64,.85,.97)*(1.-smoothstep(.017,.019,length(d-cold)));
    // Two softly waving sheets, individual vertical rays and a sharp lower rim.
    float x=d.x*1.47+d.z*.32;
    float s=sin(x*3.6+time*.042)+.24*sin(x*10.1-time*.07);
    float base=.345+.113*s;
    float y=h-base;
    float sheet=.18+.48*grain(vec2(x*68.-time*.38,41.))+.33*grain(vec2(x*183.-time*.4,12.));
    float curtain=exp(-abs(y)*12.)*smoothstep(-.026,.017,y)*sheet;
    curtain+=.35*exp(-abs(y+.073+.036*sin(9.*x))*23.)*sheet;
    sky+=vec3(.012,.168,.116)*curtain;
    sky+=vec3(.024,.061,.143)*curtain*smoothstep(.02,.14,y);
    vec2 scatter=air*vec2(180.,130.);
    vec2 tile=floor(scatter);
    vec2 cell=fract(scatter)-.5;
    float star=smoothstep(.968,1.,grain(tile*3.71))*(1.-smoothstep(.01,.26,length(cell)));
    sky+=vec3(.38,.5,.56)*star*smoothstep(.11,.3,h);
    return mix(sky,vec3(.029,.062,.093)+pow(halo,11.)*vec3(.082,.105,.117),smoothstep(.39,.75,cloud)*.77);
  }
void vertex(){
   ray=VERTEX;
   vec4 clip=PROJECTION_MATRIX*vec4(mat3(VIEW_MATRIX)*VERTEX,1.);
   clip.z=0.0000008*clip.w;
   POSITION=clip;
 }
void fragment(){ALBEDO=night(normalize(ray));}
