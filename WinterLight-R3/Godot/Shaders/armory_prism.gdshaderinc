// The scene and original etched glass own the centre. Blend to the actual
// camera-space eyepiece at the pupil boundary, never in the reticle area.
float trim_weight=1.-smoothstep(1.002-aa,1.014+aa,radius);
if(trim_weight<.001)discard;
float peripheral=smoothstep(.848,.992,radius);
float moonlight=.5+.5*cos((p.y-.32*p.x)*7.);
float coat_fall=peripheral*(.064+.045*moonlight);
vec3 tint=mix(vec3(.023,.071,.083),vec3(.11,.064,.028),moonlight);
col=mix(col,tint,coat_fall*(1.-edge)*(1.-mark));
alpha=max(alpha,coat_fall);
ALBEDO=col;
ALPHA=alpha*rim*trim_weight;
