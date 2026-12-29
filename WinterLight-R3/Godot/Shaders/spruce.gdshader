// Three different silhouette angles baked from the same live boughs, cropped
// to the measured lower, shoulder and leader widths of each projection.
shader_type spatial;
render_mode unshaded, cull_disabled;
uniform sampler2D needles:repeat_disable,filter_linear_mipmap_anisotropic;
uniform vec3 treeSun;
uniform vec3 treeSky;
uniform vec3 treeKey;
uniform float uTime;
uniform float uSnowT;
varying vec3 forest;
varying float frost;
void vertex(){
 float phase=INSTANCE_CUSTOM.x;
 float seed=INSTANCE_CUSTOM.y;
 float habit=INSTANCE_CUSTOM.z;
 float h=max(0.,VERTEX.y-.78);
 VERTEX.xz*=1.+habit*(.181-.119*clamp(VERTEX.y*.119,0.,1.));
 VERTEX.xz+=vec2(1.,.6)*(sin(uTime*1.122+phase)*.57+sin(uTime*2.48+phase*1.7)*.204)*.00232*h*h;
 vec3 ray=normalize(MODEL_MATRIX[3].xyz-CAMERA_POSITION_WORLD);
 float edge=pow(max(0.,dot(ray,treeSun)),5.);
 frost=clamp(UV2.x*(COLOR.r-.39)*1.76,0.,1.);
 forest=(treeSky+treeKey*(.444+.281*edge))/vec3(.877,.903,.943)*mix(.825,1.175,seed);
 forest*=mix(vec3(1.035,.967,.928),vec3(.942,1.026,1.068),seed);
}
void fragment(){
 // Premultiplied linear mipmaps avoid grey or black crests on the skyline.
 vec4 baked=texture(needles,UV);
 ALBEDO=mix(baked.rgb*forest/max(.204,baked.a),vec3(.274,.37,.491),frost);
 ALPHA=baked.a;
 ALPHA_SCISSOR_THRESHOLD=.262;
}
