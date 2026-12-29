// Derived from gulf-skyline.js in the supplied R2 source.
shader_type spatial;
render_mode cull_back, unshaded, fog_disabled, depth_draw_never;
uniform float time;uniform vec3 sun;uniform sampler2D salt : filter_linear_mipmap, repeat_enable;varying vec3 p;
      void vertex(){p=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;}
void fragment(){
        vec3 look=normalize(p-CAMERA_POSITION_WORLD);
        vec2 uv=p.xz*vec2(.017,.074);
        vec2 gust=vec2(.043,.096)*time;
        vec3 waves=texture(salt,(uv*7.43+gust*3.)/256.).xyz-.5;
        waves+=.82*(texture(salt,(uv*38.2-5.*gust)/256.).xyz-.5);
        waves+=.39*(texture(salt,(uv*133.3+9.*gust)/256.).xyz-.5);
        vec3 n=normalize(vec3(.113*waves.x,1.,.177*waves.y));
        vec3 ray=reflect(look,n);
        float spec=max(dot(sun,ray),.0);
        float haze=exp(-abs(look.y)*5.4);
        vec3 c=mix(vec3(.029,.052,.076),vec3(.432,.196,.105),haze);
        c*=(.68+.5*waves.z+.31*waves.y);
        c+=vec3(2.25,.671,.126)*(pow(spec,58.)*.66+pow(spec,425.)*2.7);
        c+=vec3(.052,.07,.083)*waves.y;
        ALBEDO=c;ALPHA=clamp(.83-.127*waves.x+.044*waves.z,.62,.99);
        
      }
