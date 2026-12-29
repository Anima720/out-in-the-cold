// Translated by Tools/passage.py from R2.
shader_type canvas_item;
render_mode blend_disabled;
uniform sampler3D field:repeat_enable,filter_linear;
uniform vec3 eye;
uniform vec3 squall;
uniform float surge;
uniform float shutter;
uniform float feather;
uniform float aspect;
uniform float roll;
uniform int slices;
uniform vec2 centre;

void fragment(){
  vec2 screen=vec2(UV.x,1.-UV.y)*2.-1.;
  vec2 plane=(screen-centre)*vec2(aspect,1.)*.67;
  float si=sin(roll),co=cos(roll);
  vec2 q=mat2(vec2(co,si),vec2(-si,co))*plane;
  vec3 ray=normalize(vec3(q,1.));
  float light=max(0.,dot(ray,normalize(vec3(-.513,.43,.858))));
  float sun=light*light*light*light;
  float radius=length(q);
  float stepSize=4.08/float(slices);
  float column=0.,energy=0.,detail=0.;
  // Integrate front-to-back with fixed samples in camera space. This
  // maintains the same cloud motion during a renderer/camera hand-off.
  for(int i=0;i<11;i++){
    if(i>=slices)break;
    float dist=.173+(float(i)+.5)*stepSize;
    vec3 p=eye+ray*dist;
    vec4 n=texture(field,(p+vec3(.18*surge,0.,surge))*vec3(.157,.207,.159)+vec3(.39,.14,-.217));
    float belt=smoothstep(3.27,5.26,p.z)*(1.-smoothstep(7.68,9.54,p.z));
    float bulk=smoothstep(.303,.744,n.r+.069*shutter);
    float absorb=stepSize*belt*(.091+1.341*bulk);
    float shade=1.099*n.g+.194*n.b-.369*n.r;
    float w=absorb/(1.+column*1.41);
    energy+=w*shade;
    detail+=w;
    column+=absorb;
  }
  float cloud=1.-exp(-1.277*column);
  float shade=energy/max(.016,detail);
  vec4 tuft=texture(field,.187*eye+ray*vec3(.861,1.071,.972)*(1.-.105*surge));
  float edge=smoothstep(.093,1.29,radius);
  float fibre=.248*(tuft.g-.5)+.211*(tuft.r-.481);
  float value=clamp(.012+1.056*shade+.276*sun-.178*edge+.123*q.y+fibre,.04,.96);
  vec3 c=mix(vec3(.054,.104,.161),vec3(.617,.693,.762),value);
  c+=vec3(.055,.038,.019)*sun;
  c+=vec3(.053,.058,.051)*pow(light,24.);
  float fringe=.571*edge*smoothstep(.356,.802,tuft.r);
  float alpha=shutter+(1.-shutter)*feather*squall.z*clamp(cloud+.31*fringe,0.,1.);
  // A separate low, blue-grey sheet of blown snow crosses the roof.
  // Keep its average luminance close to the exterior at the first cut.
  if(squall.x>.001){
    vec2 drift=q-vec2(.971,-1.329)*squall.y;
    vec2 lane=mat2(vec2(.838,.546),vec2(-.546,.838))*drift;
    vec3 eddy=texture(field,vec3(lane*vec2(.184,.527),.394+.049*squall.y)).rgb;
    float wall=smoothstep(.218,.829,eddy.r+.36*(eddy.b-.49));
    float mist=squall.x*(.273+.588*wall);
    vec3 snow=mix(vec3(.077,.136,.201),vec3(.319,.413,.514),.49*eddy.g+.51*wall);
    float mixed=alpha+mist*(1.-alpha);
    c=mix(c,snow,mist/max(.001,mixed));
    alpha=mixed;
  }
  COLOR=vec4(pow(max(c,vec3(0.)),vec3(1./2.2)),alpha);
}
