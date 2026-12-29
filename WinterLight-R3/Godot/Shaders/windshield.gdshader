// Translated by Tools/valley.py from R2.
shader_type spatial;
render_mode unshaded,cull_disabled,depth_draw_never,fog_disabled;
uniform sampler2D glassMap:repeat_enable,filter_linear_mipmap;
uniform float bearing;
uniform float roll;
uniform float pitch;
varying vec2 pane;
void vertex(){pane=VERTEX.xy;}
void fragment(){
 vec2 q=pane/vec2(.767,.707);float R=length(q);
 float rim=smoothstep(.63,1.12,R),shimmer=texture(glassMap,vec2(q.x*2.1,q.y*.21)).r;
 float x=q.x*cos(roll)-q.y*sin(roll);
 float y=q.y*cos(roll)+q.x*sin(roll)+.52*pitch;
 float strip=exp(-18.*abs(y-.71+.059*sin(4.*x+bearing)));
 float warm=pow(max(0.,cos(1.51*x+bearing)),7.);
 vec3 c=mix(vec3(.13,.31,.39),vec3(.76,.52,.21),warm);
 float a=rim*(.076+.31*abs(shimmer-.84)+strip*.18+.082*warm);
 ALBEDO=c;
 ALPHA=a;
}
