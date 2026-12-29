shader_type spatial;
render_mode cull_back,blend_mix,depth_draw_never,diffuse_burley,specular_schlick_ggx;
// Shade only the outer face of the existing solid pane. Same physical
// coordinates on the way back out. A broken pane removes the whole effect.
uniform sampler2D hoar : filter_linear_mipmap_anisotropic,repeat_disable;
uniform sampler2D paint : source_color,filter_linear_mipmap,repeat_disable;
varying vec2 sheet;
varying vec3 axis;
varying float varied;
void vertex(){
 vec3 c=MODEL_MATRIX[3].xyz;
 vec3 p=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
 axis=abs(c.x)>6.85?vec3(.0,.0,1.):vec3(1.,.0,.0);
 float h=dot(axis,p-c)/.94;
 varied=fract(sin(dot(c.xz,vec2(172.11,13.697)))*311.113);
 if(varied>.47){h=-h;axis=-axis;}
 sheet=vec2(h+.5,.5-(p.y-c.y)/1.08);
}
void fragment(){
 vec2 uv=clamp(sheet,vec2(0.),vec2(1.));
 vec4 ice=texture(hoar,uv);
 float old=texture(paint,uv).a;
 vec2 delta=ice.rg-.5;
 vec3 grad=mat3(VIEW_MATRIX)*(axis*delta.x-vec3(.0,delta.y,.0));
 vec3 n=normalize(NORMAL+grad*.478);
 float rim=pow(1.-max(dot(n,VIEW),.0),3.);
 float lift=.866+.134*cos(varied*5.4+uv.x*6.5);
 float veil=clamp(.891*ice.a*lift+.22*ice.b,.0,1.);
 vec3 frost=mix(vec3(.466,.678,.801),vec3(.857,.916,.964),ice.b);
 ALBEDO=mix(vec3(.185,.317,.443),frost,veil);
 NORMAL=n;
 METALLIC=.081*(1.-veil);
 SPECULAR=.67;
 ROUGHNESS=.113+veil*.548;
 EMISSION=frost*(.006+.113*veil+.087*ice.b+.019*rim);
 // Fine defects on the R2 glass are retained under the growing rim.
 ALPHA=min(.814,.048+.202*old+.628*veil+.108*rim);
}
