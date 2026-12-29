// Generated from R2 by Tools/ground.py.
shader_type spatial;
render_mode unshaded,cull_disabled,blend_mix,depth_draw_never;
uniform sampler3D wakeField:filter_linear,repeat_enable;
uniform vec4 shade;
uniform float wakeTime;
varying vec3 vWakePoint;
varying vec3 vWakeUV;
void vertex(){
 vec3 lateral=cross(CUSTOM0.xyz,normalize(CAMERA_POSITION_WORLD-VERTEX));
 if(dot(lateral,lateral)<.00004)lateral=INV_VIEW_MATRIX[0].xyz;
 VERTEX+=normalize(lateral)*CUSTOM1.x*(.115+1.54*CUSTOM1.y);
 vWakePoint=VERTEX;
 vWakeUV=CUSTOM1.xyz;
}
void fragment(){
 vec4 col=shade;
float age=vWakeUV.y;
      vec3 advected=vWakePoint+vec3(.94,.23,.31)*wakeTime;
      vec4 siteDrift=texture(wakeField,advected*.057);
      vec4 wisp=texture(wakeField,advected*.145+.105*(siteDrift.rba-.5));
      float shift=(siteDrift.b-.5)*.99+(wisp.a-.5)*.34;
      float x=vWakeUV.x+age*shift*vWakeUV.z;
      float core=exp(-51.*x*x)*(.59-.37*age);
      float veil=exp(-5.9*x*x)*(.99+(.56*siteDrift.r+.44*wisp.g-.5)*1.55);
      float edge=1.-smoothstep(.73,.998,abs(vWakeUV.x));
      float envelope=smoothstep(0.,.031,age)*pow(max(0.,1.-age),1.27);
      col.a*=edge*envelope*(core+veil)*(.85+.32*wisp.r);
      col.rgb*=vec3(.89,.96,1.)+vec3(.42,.23,.095)*(siteDrift.g+core);
 ALBEDO=col.rgb;
 ALPHA=clamp(col.a,0.,1.);
}
