// Translated by Tools/valley.py from R2.
shader_type spatial;
render_mode unshaded,cull_disabled,depth_draw_never,fog_disabled;
uniform sampler2D field:repeat_enable,filter_linear;
uniform float elapsed;
uniform vec3 tint;
varying vec3 land;
void vertex(){land=VERTEX;}
void fragment(){
 vec2 st=UV;
vec2 q=land.xz*.004+vec2(land.y*.012-elapsed*.015,land.y*.008);
        float mainN=texture(field,q/512.).r;
        float body=texture(field,(q*2.3+vec2(elapsed*.009,3.))/512.).r;
        float vapour=texture(field,(q*5.7-vec2(7.,elapsed*.02))/512.).r;
        float curl=.58*mainN+.29*body+.13*vapour;
        float veil=smoothstep(.03,.53,curl-.62*abs(st.y));
        veil*=smoothstep(0.,.26,min(st.x,1.-st.x));
        veil*=1.-smoothstep(2040.,2670.,distance(CAMERA_POSITION_WORLD,land));
 ALBEDO=tint*vec3(1.12,1.055,1.02);
 ALPHA=.36*veil;
}
