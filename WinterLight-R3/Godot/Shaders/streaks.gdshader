shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, cull_disabled, fog_disabled;
uniform float mist;
varying vec2 st;
varying vec3 flux;
void vertex(){
 vec3 a=(VIEW_MATRIX*vec4(MODEL_MATRIX[3].xyz,1.)).xyz;
 vec3 b=a+mat3(VIEW_MATRIX)*MODEL_MATRIX[0].xyz;
 float cut=-.055;
 bool behind=a.z>cut&&b.z>cut;
 if(a.z>cut&&!behind)a=mix(a,b,(cut-a.z)/(b.z-a.z));
 if(b.z>cut&&!behind)b=mix(b,a,(cut-b.z)/(a.z-b.z));
 vec2 delta=a.xy/min(-.0001,a.z)-b.xy/min(-.0001,b.z);
 float span=length(delta);
 vec2 dir=span>1.e-6?delta/span:vec2(1.,0.);
 st=vec2(UV.x,VERTEX.y*2.);
 vec3 p=mix(a,b,st.x);
 float px=max(.000001,-p.z*2./VIEWPORT_SIZE.y/abs(PROJECTION_MATRIX[1][1]));
 float w=clamp(INSTANCE_CUSTOM.x,.74*px,3.4*px);
 p.xy+=w*(dir*(st.x*2.-1.)*1.54+vec2(-dir.y,dir.x)*st.y*2.4);
 flux=COLOR.rgb*sqrt(clamp(INSTANCE_CUSTOM.x/w,0.,1.))*exp(-.66*p.z*p.z*mist*mist);
 POSITION=behind?vec4(2.,2.,2.,1.):PROJECTION_MATRIX*vec4(p,1.);
}
void fragment(){
 float advance=smoothstep(.0,.82,st.x);
 float r2=st.y*st.y;
 float core=exp2(-r2*32.);
 float falloff=(.058+.942*advance)*smoothstep(.0,.24,st.x)*(1.-smoothstep(.85,1.,st.x));
 vec3 tint=mix(vec3(1.,.32,.08),vec3(1.),advance);
 ALBEDO=flux*(tint*core+vec3(.097,.044,.014)*exp2(-r2*5.))*falloff;
 ALPHA=1.;
}

