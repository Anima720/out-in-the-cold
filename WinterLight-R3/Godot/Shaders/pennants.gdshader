// Local R2 source. Regenerate with Tools/underground.py.
shader_type spatial;
render_mode unshaded, fog_disabled, cull_disabled;
uniform vec3 fog;
uniform float t; varying vec3 tint; varying vec2 st;
      void vertex(){
        vec3 p=VERTEX;st=UV;float f=t*8.-p.x*7.+p.z*.86;
        p.z+=UV.x*(sin(f)*.18+.11*sin(f*.41+3.2)+.063*sin(f*2.));
        p.y+=UV.x*(.094*cos(f*.58)+.053*sin(f*1.71)+.027*sin(t*21.+p.x*22.));
        tint=COLOR.rgb*(.94+.25*sin(f)+.21*sin(f*1.7));
        VERTEX=p;
      }void fragment(){
        vec3 c=mix(tint,vec3(.91,.86,.69),step(.085,st.x)*(1.-step(.19,st.x)));
        c*=1.-.2*smoothstep(.82,.95,st.y);
        float d=max(0.,-VERTEX.z);
        ALBEDO=mix(fog,c,exp(-.000035*d*d));
      }
