// Replaces the vapor material only while there are nearby surface impacts.
// Unmarked R2 particles share the same instance draw and retain their
// original pre-lit colour and alpha. Impact dust is lit by the actual world.
shader_type spatial;
render_mode blend_mix, depth_draw_never, cull_disabled, fog_disabled, skip_vertex_transform, specular_disabled;
uniform sampler2D atlas:repeat_enable,filter_linear_mipmap;
uniform sampler2D depth:hint_depth_texture,repeat_disable,filter_nearest;
uniform float mist;
varying flat vec4 pigment;
varying flat vec4 state;
varying flat vec2 distances;

void vertex(){
 state=INSTANCE_CUSTOM;
 pigment=COLOR;
 vec3 p=MODEL_MATRIX[3].xyz;
 vec4 eye=VIEW_MATRIX*vec4(p,1.);
 float dist=-eye.z;
 vec3 movement=mat3(VIEW_MATRIX)*MODEL_MATRIX[0].xyz;
 vec2 dir=movement.xy+eye.xy*movement.z/max(dist,.01);
 float span=length(dir);
 float width=state.x;
 float medium=mod(state.z,8.);
 bool frost=medium==2.||medium==7.;
 bool apron=state.z>16.;
 bool jet=state.z>8.&&!apron;
 if(apron){
   // Ground-hugging wake uses the existing slower particle, shifted
   // back by part of its own travel. It cannot outrun the collision.
   eye.xyz-=movement*.63;
   width*=frost?1.52:1.34;
 }else if(jet){
   width*=frost?.79:.81;
 }else if(state.z>.5){
   width*=1.06;
 }
 distances=vec2(-eye.z,1./max(.025,.57*width));
 pigment.a*=smoothstep(.055,max(.25,.53*width),dist)*exp(-dist*dist*mist*mist);
 if(span>.0001){
   vec2 axis=dir/span;
   float trail=min(width*3.12,span)*(apron?.51:jet?1.09:1.);
   eye.xy+=axis*((VERTEX.x-.42)*trail+VERTEX.x*width)+vec2(-axis.y,axis.x)*VERTEX.y*width;
 }else{
   float c=cos(state.y),s=sin(state.y);
   eye.xy+=mat2(vec2(c,s),vec2(-s,c))*VERTEX.xy*width;
 }
 VERTEX=eye.xyz;
 NORMAL=vec3(0.,0.,1.);
 if(pigment.a<.0008||width<=.0001)VERTEX=vec3(0.,0.,1.);
}

void fragment(){
 float z=textureLod(depth,SCREEN_UV,0.).r;
 vec4 point=INV_PROJECTION_MATRIX*vec4(SCREEN_UV*2.-1.,z,1.);
 float gap=-point.z/max(.000001,point.w)-distances.x;
 vec2 st=vec2(UV.x,1.-UV.y);
 vec4 seed=texture(atlas,st);
 if(state.z<.5){
   EMISSION=pigment.rgb*seed.b*1.33;
   ALBEDO=vec3(0.);
   ALPHA=pigment.a*smoothstep(.0,1.,gap*distances.y)*seed.a;
 }else{
   vec2 p=st*2.-1.;
   float r2=dot(p,p);
   if(r2>1.||gap<=0.)discard;
   float medium=mod(state.z,8.);
   bool powder=medium==2.||medium==7.;
   bool apron=state.z>16.;
   bool jet=state.z>8.&&!apron;
   float age=state.w;
   // Advect a second scaled octave through the existing cloud field.
   // Individual phases remain attached to their particle if the pool swaps.
   vec2 drift=vec2(state.y*.283-age*.24,state.y*.557+age*.21);
   vec2 warp=texture(atlas,st*1.47+drift).rg-.5;
   vec4 body=texture(atlas,clamp(st+warp*vec2(.17,.24),vec2(.002),vec2(.998)));
   float facets=clamp(.51+warp.x*1.19+warp.y*.58+(seed.r-.5)*.87,0.,1.);
   float cloud=mix(body.a,seed.a,.25);
   float density=cloud*(.34+.92*facets)*(1.-smoothstep(.59,1.,r2));
   float contact=smoothstep(0.,apron?.55:.88,gap*distances.y*(1.+.27*r2));
   float lightness=.67+.43*body.b+.112*facets;
   vec3 tint=pigment.rgb;
   if(powder){
     tint*=vec3(.59,.715,.895);
     lightness*=.85;
   }else if(medium==1.){
     tint=mix(tint,vec3(.243,.238,.222),.72);
   }else if(medium==4.){
     tint=mix(tint,vec3(.38,.401,.456),.73);
   }else if(medium==6.){
     tint=vec3(.71,.504,.31);
   }
   ALBEDO=tint*lightness;
   EMISSION=tint*(powder?.014:medium==6.?.058:.029);
   // Facing the light with softly rounded normals lets the same spray
   // cross a shadow edge without turning into a luminous white card.
   NORMAL=normalize(vec3(p*vec2(.53,-.53)+warp*.43,1.));
   ALPHA=pigment.a*density*contact*(jet?.81:apron?.79:.94)*(1.-.27*age)*(powder?.82:1.);
 }
 SPECULAR=0.;
 ROUGHNESS=1.;
}
void light(){
 if(state.z>.5){
   float incidence=dot(LIGHT,NORMAL);
   float scatter=(.57+.21*incidence+.14*incidence*incidence)/PI;
   vec3 energy=LIGHT_COLOR*ATTENUATION;
   if(!LIGHT_IS_DIRECTIONAL)energy=min(energy,vec3(1.48));
   DIFFUSE_LIGHT+=energy*scatter;
 }
}

