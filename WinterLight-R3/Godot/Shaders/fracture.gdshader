// One material on the original 320-slot rolling mesh. Both halves of the
// atlas have the same clipped footprint, including the two blast cells.
shader_type spatial;
render_mode cull_back, blend_mix, depth_draw_never, diffuse_burley, specular_schlick_ggx;
uniform sampler2D paint: repeat_disable, filter_linear_mipmap_anisotropic;
uniform sampler2D scene_depth: hint_depth_texture, repeat_disable, filter_nearest;
uniform vec4 clipDeck;
varying flat vec3 dx_frame;
varying flat vec3 dy_frame;
varying flat vec3 tile_info;

void vertex(){
 float id=INSTANCE_CUSTOM.x;
 float span=id<.5?1.41:id==2.?1.16:id==4.?1.32:(id==3.||id==7.?1.:1.11);
 VERTEX.xy*=span;
 dx_frame=normalize(MODELVIEW_MATRIX[0].xyz);
 dy_frame=normalize(MODELVIEW_MATRIX[1].xyz);
 if(id==4.){
    // Keep torn fibres horizontal on vertical planks. The original
    // per-impact roll still adds a small variation to the split.
    vec2 up=vec2(MODEL_MATRIX[0].y,MODEL_MATRIX[1].y);
    if(length(up)>.001){
      up=normalize(up);
      up=normalize(up+.073*vec2(up.y,-up.x)*up.x);
      vec2 side=vec2(up.y,-up.x);
      VERTEX.xy=mat2(side,up)*VERTEX.xy;
      vec3 old_x=dx_frame;
      dx_frame=old_x*side.x+dy_frame*side.y;
      dy_frame=old_x*up.x+dy_frame*up.y;
    }
 }
 tile_info=vec3(mod(id,4.),1.-floor(id*.25),id);
 vec4 clip=PROJECTION_MATRIX*MODELVIEW_MATRIX*vec4(VERTEX,1.);
 clip.z+=.000006;
 POSITION=clip;
}

void fragment(){
 if(CAMERA_VISIBLE_LAYERS==262145u||CAMERA_VISIBLE_LAYERS==524297u||CAMERA_VISIBLE_LAYERS==131073u){
   vec4 wplane=INV_VIEW_MATRIX*vec4(VERTEX,1.);
   float h=CAMERA_VISIBLE_LAYERS==131073u?dot(clipDeck,wplane):wplane.y+(CAMERA_VISIBLE_LAYERS==524297u?16.:0.);
   if(h<-.024)discard;
 }
 float id=tile_info.z;
 bool soot=id==3.||id==7.;
 vec3 base_n=normalize(NORMAL);
 float facing=max(dot(base_n,VIEW),.065);
 vec2 local=vec2(UV.x,1.-UV.y);
 vec2 st=(tile_info.xy+clamp(local,vec2(.013),vec2(.987)))*.25;
 vec2 raised=vec2(0.,.5);
 float inside=1.-smoothstep(4.,12.,-VERTEX.z);
 if(!soot&&inside>.01){
   // A shallow displacement only inside the relief. Preserve the outline at
   // grazing incidence and keep the source mark's axis in the moving train.
   float h=(textureLod(paint,st+raised,0.).b-.5);
   vec2 offset=vec2(dot(VIEW,dx_frame),-dot(VIEW,dy_frame));
   st+=offset*(.012*inside*h/max(.39,facing));
 }
 vec4 mark=texture(paint,st);
 float inset=min(min(local.x,1.-local.x),min(local.y,1.-local.y));
 float coverage=mark.a*smoothstep(.003,.061,inset);
 if(coverage<.006)discard;
 // Feather a quad that straddles a ledge. Do not paint the sky or the
 // background beyond it. No screen colour copy or extra render target.
 float z=textureLod(scene_depth,SCREEN_UV,0.).r;
 vec4 surface=INV_PROJECTION_MATRIX*vec4(SCREEN_UV*2.-1.,z,1.);
 float gap=max(0.,VERTEX.z-surface.z/max(.000001,surface.w))*facing;
 float depth_trim=soot?.21:(id==0.?.022:(id==2.?.038:.071));
 coverage*=1.-smoothstep(depth_trim,depth_trim*2.1,gap);
 if(coverage<.006)discard;
 vec3 relief=texture(paint,st+raised).rgb;
 vec2 tilt=(relief.xy*2.-1.)*mix(.35,.94,inside);
 float height=relief.b*2.-1.;
 float lift=smoothstep(-.09,.23,height);
 float recess=clamp(-height,0.,1.);
 vec3 n=normalize(base_n*sqrt(max(.13,1.-dot(tilt,tilt)))+dx_frame*tilt.x+dy_frame*tilt.y);
 vec3 color=mark.rgb*(mark.rgb*(.736+.265*mark.rgb)+.002);
 float polished=id<.5?smoothstep(.1,.59,mark.r):0.;
 float chalk=id==2.?1.:0.;
 color*=1.-recess*(.37-.23*chalk);
 color*=1.+.14*lift;
 NORMAL=n;
 ALBEDO=color;
 METALLIC=.74*polished;
 ROUGHNESS=mix(.89-.13*chalk,.38+.16*recess,polished);
 SPECULAR=.22+.27*polished+.09*chalk;
 AO=1.-recess*.59;
 ALPHA=coverage;
}

