// Local R2 source. Regenerate with Tools/underground.py.
shader_type spatial;
render_mode unshaded, fog_disabled, cull_disabled,blend_mix,depth_draw_never;
uniform float clock;
uniform vec3 fog;
uniform sampler2D field : repeat_enable,filter_linear_mipmap;
varying vec2 coord;
varying vec3 band;
varying float depth;
void vertex(){
 depth=-(MODELVIEW_MATRIX*vec4(VERTEX,1.)).z;coord=UV;band=CUSTOM1.xyz;
}
void fragment(){
        float thermal=1.-step(0.,band.y);
        vec2 st=vec2(coord.x-clock*abs(band.y)+band.z,coord.y*.71+band.z+.038*clock);
        float n=texture(field,st).r;
        n=.68*n+.32*texture(field,st*vec2(1.7,3.4)+vec2(.1*clock,-.093*clock)).r;
        float horizontal=smoothstep(0.,.19,coord.x)*(1.-smoothstep(.72,1.,coord.x));
        float vertical=smoothstep(0.,.23,coord.y)*(1.-smoothstep(.28,.93,coord.y));
        float nearField=step(.13,abs(band.y));
        float gust=(.71+.29*sin(clock*1.69+band.z*12.));
        float fade=mix(smoothstep(.86,4.,depth),smoothstep(.08,.54,depth),thermal);
        float alpha=band.x*smoothstep(.25,.72,n)*horizontal*vertical*fade;
        alpha*=mix(1.,gust*(1.-smoothstep(38.,78.,depth)),nearField);
        ALBEDO=mix(fog*1.18,vec3(.68,.763,.87),nearField);ALPHA=alpha;
      }
