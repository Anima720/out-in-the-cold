// Local grit. One CPU descriptor per hit, batched in particles.gd. The
// angular motion, fall, first rebound and retirement follow simulation age.
shader_type spatial;
render_mode cull_back, diffuse_burley, specular_schlick_ggx;
varying flat vec3 pigment;
varying flat float finish;

vec3 turn_chip(vec3 v,vec3 a,vec3 b){
 v.yz=mat2(vec2(a.x,b.x),vec2(-b.x,a.x))*v.yz;
 v.xz=mat2(vec2(a.y,b.y),vec2(-b.y,a.y))*v.xz;
 v.xy=mat2(vec2(a.z,b.z),vec2(-b.z,a.z))*v.xy;
 return v;
}
void vertex(){
 vec4 event=INSTANCE_CUSTOM;
 float t=event.y;
 bool frozen=event.x==2.||event.x==7.;
 bool metal=event.x==1.;
 bool timber=event.x==6.;
 float seed=event.w;
 float slot=UV.x;
 float speed=fract(UV.y+.382*seed);
 float lane=fract(UV2.x+.735*seed);
 float tear=fract(UV2.y+.929*seed);
 float life=(.239+.426*lane)*(metal?.71:frozen?.9:1.);
 pigment=COLOR.rgb*(.56+.81*tear);
 finish=event.x;
 if(slot>=event.z||t>=life){
   VERTEX=vec3(0.);
 }else{
   // Several tightly grouped jets, interleaved with scattered fines.
   float spread=slot<13.?.46:1.72;
   float phase=6.283185*(seed+.382*floor(slot/3.))+(lane-.5)*spread;
   float radial=(.63+3.7*speed)*(metal?1.48:frozen?1.07:.94);
   float normal=(.63+tear*2.58)*(frozen?1.33:1.);
   vec3 velocity=vec3(cos(phase)*radial,sin(phase)*radial,normal);
   vec3 up=vec3(MODEL_MATRIX[0].y,MODEL_MATRIX[1].y,MODEL_MATRIX[2].y);
   velocity+=up*(.42+.58*speed);
   float drag=(1.3+lane*2.41)*(frozen?1.25:1.);
   float flight=(1.-exp(-drag*t))/drag;
   vec3 offset=velocity*flight-up*(15.1*(t-flight)/drag);
   if(up.z>.47&&offset.z<0.){
     float sink=-offset.z;
     offset.z=.002+sink*.27*exp(-sink*5.);
   }
   float scale=(.00268+.0083*tear*tear)*(1.-smoothstep(.53,1.,t/life))*COLOR.a;
   vec3 eye=(MODELVIEW_MATRIX*vec4(offset,1.)).xyz;
   scale*=smoothstep(.32,.74,-eye.z);
   vec3 stretch=timber?vec3(2.44,.51,.31):metal?vec3(1.49,.76,.29):
                frozen?vec3(1.08,.89,.62):vec3(1.09,.81,.65);
   vec3 spin=vec3(lane,tear,speed)*6.28+(vec3(14.,26.,11.)+17.*tear)*t;
   vec3 a=cos(spin),b=sin(spin);
   VERTEX=offset+scale*turn_chip(VERTEX*stretch,a,b);
   NORMAL=normalize(turn_chip(NORMAL/stretch,a,b));
 }
}
void fragment(){
 ALBEDO=pigment;
 EMISSION=pigment*(finish==6.?.082:finish==1.?.048:.019);
 METALLIC=finish==1.?.64:0.;
 ROUGHNESS=finish==1.?.46:finish==7.?.38:.78;
 SPECULAR=finish==2.||finish==7.?.32:.25;
}

