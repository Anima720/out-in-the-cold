// R2 volumetric effects adapted by Tools/fire.py
shader_type spatial;
render_mode unshaded, cull_disabled, blend_mix, depth_draw_never, depth_test_disabled, fog_disabled;
uniform sampler2D sceneDepth: hint_depth_texture, repeat_disable, filter_nearest;

  uniform sampler3D sootField: repeat_enable, filter_linear;
  uniform int sootCount;
  uniform vec3 sootDir;
  uniform vec4 sootSphere[3];
  uniform vec4 sootState[3];
  float extinction(vec3 point){
    float opacity=0.;
    for(int j=0;j<3;j++){
      if(j>=sootCount)break;
      vec4 bound=sootSphere[j];
      vec3 toward=bound.xyz-point;
      float distanceToCentre=dot(toward,sootDir);
      if(distanceToCentre<=-bound.w||distanceToCentre>73.)continue;
      float blur=clamp(distanceToCentre*.017/bound.w,0.,1.);
      vec3 local=(sootDir*max(0.,distanceToCentre)-toward)/(bound.w*(1.+.24*blur));
      float r2=dot(local,local);
      if(r2>=1.)continue;
      vec4 state=sootState[j];
      float seed=state.x,age=state.y;
      vec3 offset=vec3(seed+.042*age,seed*.785-age*.145,seed*1.61);
      vec4 swirl=textureLod(sootField,local*.89+offset,0.);
      float n=(.687*(swirl.r-.5)+.39*(swirl.a-.5))*(1.-blur);
      float rho=1.-smoothstep(.046,.877,r2+n);
      float heightFade=smoothstep(-.43,.69,distanceToCentre/bound.w);
      opacity+=state.z*rho*(1.-.55*blur)*heightFade*(1.-smoothstep(42.,73.,distanceToCentre));
    }
    return 1.-min(.53,.396*opacity);
  }
void vertex(){POSITION=vec4(VERTEX.xy*2.,1.,1.);}
void fragment(){
 float depth=textureLod(sceneDepth,SCREEN_UV,0.).r;
 if(depth<=.000001)discard;
 vec4 pos=INV_PROJECTION_MATRIX*vec4(SCREEN_UV*2.-1.,depth,1.);
 vec3 point=(INV_VIEW_MATRIX*vec4(pos.xyz/pos.w,1.)).xyz;
 ALBEDO=vec3(.004,.006,.012);
 ALPHA=1.-extinction(point);
}
