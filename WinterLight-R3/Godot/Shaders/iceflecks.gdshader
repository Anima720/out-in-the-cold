// Translated by Tools/passage.py from R2.
shader_type canvas_item;
uniform float travel;
uniform float aspect;
uniform float strength;
uniform float roll;
uniform vec3 squall;
uniform vec2 centre;
uniform sampler2D seeds:repeat_disable,filter_nearest;
uniform vec2 dims;
varying vec2 local;
varying float opacity;
void vertex(){
  vec4 seed=texelFetch(seeds,ivec2(INSTANCE_ID,0),0);
  vec2 clip_xy;
  vec2 xy=UV*2.-1.;
  local=xy;
  if(seed.x>=1.){
    float side=seed.x-1.;
    vec2 axis=normalize(vec2(.563+.391*side,-1.+.241*seed.w));
    vec2 crosswind=vec2(-axis.y,axis.x);
    vec2 p=axis*(squall.y*(1.94+seed.z)+(seed.w-.5)*1.561)
        +crosswind*(side-.5)*(2.+1.912*aspect);
    float w=.00271+.0157*seed.y*seed.y;
    float h=.012+.094*seed.z*seed.y;
    p+=crosswind*w*xy.x+axis*h*xy.y;
    clip_xy=p*vec2(1./aspect,1.);
    opacity=squall.x*(.227+.563*seed.w);
  } else {
  float u=fract(seed.z+travel*(.683+.284*seed.w));
  float a=6.28318531*seed.x-roll;
  vec2 radial=vec2(cos(a),sin(a));
  float r=(.18+.583*seed.y)/(1.149-u);
  float w=.00148+.00272*seed.w*r;
  float d=.006+(.019+.094*seed.w)*r*r;
  vec2 v=radial*(r+xy.y*d)+vec2(-radial.y,radial.x)*xy.x*w;
  clip_xy=v*vec2(1./aspect,1.)+centre;
  opacity=strength*smoothstep(.05,.39,u)*(1.-smoothstep(.84,.998,u))*(.186+.318*seed.y);
}
  VERTEX=(clip_xy*vec2(.5,-.5)+.5)*dims;
}
void fragment(){
  float amount=max(0.,1.-abs(local.y))*(1.-local.x*local.x);
  COLOR=vec4(.88,.94,.997,amount*opacity);
}
