// Local R2 source. Regenerate with Tools/underground.py.
shader_type spatial;
render_mode unshaded, fog_disabled, cull_disabled,blend_add,depth_draw_never;
uniform float pulse;uniform float fogK;
      
      varying vec2 st;
      varying vec3 gain;
      varying float beam;
      void vertex(){vec3 params=CUSTOM0.xyz;vec3 axis=CUSTOM1.xyz;
        st=UV;
        vec4 p=VIEW_MATRIX*vec4(VERTEX,1.);
        gain=COLOR.rgb*(params.y*mix(1.,pulse,params.z)*exp(-p.z*p.z*fogK*fogK));
        beam=step(.01,dot(axis,axis));
        if(beam>.5){
          vec2 slope=normalize(mat3(VIEW_MATRIX)*axis).xy;
          float span=length(slope);
          p.xy+=vec2(slope.y,-slope.x)*st.x*params.x*(1.+.4*st.y)/max(.01,span);
          gain*=smoothstep(.25,.72,span)*smoothstep(.4,1.9,-p.z);
        } else p.xy+=st*params.x;
        p.z+=.12;
        POSITION=PROJECTION_MATRIX*p;
      }vec3 shell(){
        if(beam>.5){
          float fall=smoothstep(-1.,-.69,st.y)*(1.-smoothstep(-.52,1.,st.y));
          float bands=(.7+.18*cos(st.x*16.)+.12*cos(st.x*34.));
          return gain*bands*fall*(1.-smoothstep(.14,1.,abs(st.x)));
          
        }
        float d=dot(st,st), a=max(0.,1.-d);
        float soft=a*a/(1.+d*12.);
        float line=a*a*.18/(1.+st.y*st.y*280.);
        return gain*(soft+line);
      }
void fragment(){ALBEDO=shell();ALPHA=1.;}
