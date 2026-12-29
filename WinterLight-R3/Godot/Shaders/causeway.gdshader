// Derived from gulf-road.js in the supplied R2 source.
shader_type spatial;
render_mode cull_back, unshaded, fog_disabled;
varying vec3 p;uniform sampler2D grainMap : filter_linear_mipmap, repeat_enable;uniform vec3 sun;
      float line(float d,float w,float size){
        return 1.-smoothstep(w-.5*size,w+.5*size,abs(d));
      }
      void vertex(){p=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;}
void fragment(){
        vec3 v=normalize(p-CAMERA_POSITION_WORLD);
        float d=length(p-CAMERA_POSITION_WORLD);
        float pixel=max(fwidth(p.x),.006),stride=max(fwidth(p.z),.02);
        float lane=mod(p.x-51.175,3.55)-1.775;
        float end=mod(p.z+1.8,8.4)-4.2;
        float x=p.x<48.25?p.x+14.2:p.x;
        float edge=min(abs(x-51.16),abs(x-61.835));
        float rubber=smoothstep(.0,.58,abs(abs(lane)-.75));
        float panel=mod(p.z,38.)-19.;
        vec3 fine=texture(grainMap,p.xz*.61).xyz;
        vec3 tar=texture(grainMap,p.xz*vec2(.058,.0071)).xyz;
        float seam=line(panel,.047,stride);
        float ink=line(1.775-abs(lane),.081,pixel)*line(end,1.7,stride);
        ink*=smoothstep(51.24,51.4,x)*(1.-smoothstep(61.58,61.74,x));
        float side=line(edge,.094,pixel);
        vec3 n=normalize(vec3((fine.x-.5)*.052,1.,(fine.y-.5)*.064));
        float flash=pow(max(0.,dot(reflect(v,n),sun)),91.);
        vec3 grey=vec3(.081,.078,.083)*(.49+.91*fine.z+.43*tar.y)*(.79+.24*rubber);
        grey+=vec3(.39,.165,.047)*flash*(.77+tar.r);
        vec3 color=mix(grey,vec3(.68,.545,.389),ink);
        color=mix(color,vec3(.97,.538,.163),side);
        float lamp=mod(p.z+10.,33.)-16.5;
        color+=vec3(.13,.041,.02)*exp(-.052*lamp*lamp)*smoothstep(54.,62.,x);
        color*=max(.35,1.-seam*.73);
        color*=.55+.45*smoothstep(.9,4.25,abs(p.x-48.25));
        color=mix(color,vec3(.69,.29,.116),smoothstep(25.,580.,d)*.85);
        ALBEDO=color;
        
      }
