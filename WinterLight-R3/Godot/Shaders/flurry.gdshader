shader_type spatial;
render_mode unshaded, blend_mix, depth_draw_never, cull_disabled, fog_disabled;
uniform vec3 drift;
uniform vec3 wind;
uniform float sway;
uniform float density;
uniform float diameter;
uniform float darkness;
uniform float storm;
uniform int inside;
uniform vec3 corners_min[4];
uniform vec3 corners_max[4];
uniform bool intro;
varying float power;
varying vec3 sweep;
void vertex(){
 float seed=INSTANCE_CUSTOM.x;
 vec3 p=MODEL_MATRIX[3].xyz;
 vec3 box=intro?vec3(62.):vec3(70.,36.,110.);
 if(intro){
   p+=vec3(-5.7+seed,-2.56+seed,.65)*sway;
   p.x+=.4*sin(MODEL_MATRIX[3].y+sway*1.5);
 }else{
   p+=drift;
   p.x+=sin(seed*61.+sway)*.7;
 }
 vec3 relative=mod(p-CAMERA_POSITION_WORLD+box*.5,box)-box*.5;
 p=relative+CAMERA_POSITION_WORLD;
 vec4 eye=VIEW_MATRIX*vec4(p,1.);
 float dist=-eye.z;
 vec2 motion=(mat3(VIEW_MATRIX)*wind).xy;
 float speed=length(motion);
 float elongation=1.+(.22+storm)*smoothstep(2.,13.,speed)*(.9+.87*seed);
 sweep=vec3(speed>.03?motion/speed:vec2(1.,0.),elongation);
 float pixels=diameter*VIEWPORT_SIZE.y*(.45+seed)/max(dist,.3);
 float span=clamp(pixels*elongation,1.6,max(1.6,VIEWPORT_SIZE.y*.027));
 float cap=min(1.,pixels*elongation/span)/sqrt(elongation);
 vec2 edge=abs(relative.xy)/box.xy;
 power=cap*cap*(1.-smoothstep(.43,.5,max(edge.x,edge.y)))*(1.-smoothstep(box.z*.28,box.z*.5,length(relative)))*smoothstep(.45,1.65,dist);
 if(intro){
   power=(.27+seed*.66)*(1.-smoothstep(20.,31.,length(relative)))*smoothstep(.4,2.2,dist)*(1.-smoothstep(9.34,9.97,sway));
   span=clamp((12.+seed*29.)/max(dist,.1),1.25,10.);
 }
 for(int i=0;i<4;i++){
   if(i>=inside)break;
   vec3 q=min(p-corners_min[i],corners_max[i]-p);
   power*=1.-smoothstep(-.03,.12,min(q.x,min(q.y,q.z)));
 }
 vec4 clip=PROJECTION_MATRIX*eye;
 clip.xy+=VERTEX.xy*span*2.*clip.w/VIEWPORT_SIZE;
 POSITION=power<.001?vec4(2.,2.,2.,1.):clip;
}
void fragment(){
 vec2 c=UV-.5;
 c.y=-c.y;
 vec2 dir=vec2(dot(c,sweep.xy),dot(c,vec2(-sweep.y,sweep.x))*sweep.z);
 float a=(1.-smoothstep(.05,.5,length(dir*vec2(.94,1.13))))*power*density;
 if(a<.004)discard;
 ALBEDO=mix(vec3(.84,.90,.97),vec3(.143,.24,.39),darkness);
 ALPHA=a;
}

