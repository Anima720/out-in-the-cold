// Colour already includes the cabin's R2 occlusion bake. Retain indirect
// bounce while the real instrument light, moving work lamp and polar sky
// illuminate normals in the same space as the scene.
if(style==18){
 float closeup=1.-smoothstep(2.,6.,range_m);
 float eyes=1.-smoothstep(.015,.033,abs(UV.y-.865));
 painted_n=normalize(mix(flat_n,painted_n,.36*closeup));
 rough=.591-.169*eyes;
 vec3 tint=col.rgb;
 float contour=pow(rim,2.7);
 vec3 sky=vec3(.24,.41,.6);
 glow+=tint*(vec3(.68,.68,.71)+sky*contour*.54);
 col.rgb=tint*1.46;
}else if(style==19||style==20){
 bool metal_panel=style==20;
 float closeup=1.-smoothstep(1.75,6.,range_m);
 vec2 weaveUV=UV*(metal_panel?6.8:20.);
 float pattern=texture(weave,weaveUV).g;
 float abrasion=texture(weave,UV*2.6).b;
 vec3 detail=perturb(VERTEX,flat_n,weaveUV,texture(threadMap,weaveUV).xyz);
 float luminous=dot(col.rgb,vec3(.18,.73,.09));
 float glint=smoothstep(.095,.255,luminous);
 float textile=metal_panel?.03:1.-glint;
 float border=pow(rim,3.);
 painted_n=normalize(flat_n+(detail-flat_n)*closeup*(.064+.253*textile));
 col.rgb*=1.+(.13+.32*textile)*(pattern-.5)*closeup;
 col.rgb*=.97+.14*(abrasion-.45);
 glow+=col.rgb*(vec3(.57,.59,.62)+vec3(.41,.58,.71)*border*(.21+.47*textile));
 col.rgb*=1.38;
 rough=mix(.52,.86,textile);
 rough=clamp(rough+.16*(pattern-.5),.38,.94);
 met=metal_panel?.19:.044*glint;
}else if(style==21||style==22){
 float ring=pow(rim,2.8);
 float dial=style==21?1.:0.;
 glow+=col.rgb*mix(vec3(.524,.591,.614),vec3(.198,.222,.25),dial);
 float marks=texture(weave,UV*9.3).r;
 col.rgb*=mix(1.12,.72,dial)*(.947+.09*marks);
 rough=.43-.058*dial+.064*marks;
 met=mix(.12,.61,dial);
 glow+=vec3(.028,.051,.08)*ring;
}

