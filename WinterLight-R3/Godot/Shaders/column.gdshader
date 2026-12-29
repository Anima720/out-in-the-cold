// Local R2 source. Regenerate with Tools/underground.py.
shader_type spatial;
render_mode unshaded, fog_disabled, cull_disabled,blend_add,depth_draw_never;
uniform bool shaft;
uniform float strength;
varying vec2 vCoord;
varying float reach;
void vertex(){
 vec4 centre=MODELVIEW_MATRIX[3];
 vCoord=UV*2.-1.;
 float d=max(1.,-centre.z);
 reach=strength*(1.-smoothstep(96.,212.,d));
 vec4 p=centre+vec4(VERTEX.xy*vec2(6.6,5.82),0.,0.);
 if(shaft)p=MODELVIEW_MATRIX*vec4(VERTEX.x*(.41+2.87*UV.y),-.78*UV.y,UV.y*8.9,1.);
 POSITION=PROJECTION_MATRIX*p;
}
void fragment(){
 float light=.17*(1.-smoothstep(0.,1.,abs(vCoord.x)))*(1.-smoothstep(-1.,.96,vCoord.y));
 if(!shaft){
  float a=length(vCoord);
  light=3.6*(1.-smoothstep(.04,.112,a))+.92*exp(-7.1*a)+.23*exp(-10.*abs(vCoord.y)-2.3*abs(vCoord.x));
  light*=1.-smoothstep(.6,1.,a);
 }
 ALBEDO=vec3(1.,.74,.37)*light*reach;
 ALPHA=1.;
}
