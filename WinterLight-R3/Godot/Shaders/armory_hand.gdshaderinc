// Response in the moving view-model camera. The projection of the real
// world-up vector follows the wrist and optic when they turn in the light.
float bare_lip=smoothstep(.069,.228,dot(COLOR.rgb,vec3(.26,.65,.09)));
float thickness=1.-smoothstep(.66,1.42,dist);
float face_light=dot(eyeUp,painted_n);
float sky_lobe=dot(eyeUp,reflect(-VIEW,painted_n));
if(finish<1.5){
 float edge_lobe=smoothstep(.16,.69,sky_lobe)*(1.-smoothstep(.73,.99,sky_lobe));
 float wear_line=max(bare_lip*.85,mk.r*.68);
 float dark_steel=1.-smoothstep(.069,.26,col.r);
 float satin=1.-smoothstep(.21,.74,rough);
 vec3 blue=vec3(.57,.76,.96);
 vec3 bounce=mix(blue,vec3(.94,.77,.58),glaze.y*.59);
 vec3 sheen=bounce*(.009+.032*edge_lobe+.016*fringe);
 sheen*=mix(.32,1.,satin)*(.48+.86*wear_line)*(.94-.34*glaze.y);
 // Differentiate a black oxide coating from a worn edge, even at dusk.
 col.rgb*=1.+.28*dark_steel+.14*face_light;
 col.rgb=mix(col.rgb,vec3(.43,.416,.37),mk.r*.089);
 glow+=sheen*thickness*(1.-powder)*(.48+.52*dark_steel);
 met=clamp(met+.064*wear_line,.0,.91);
 rough=clamp(rough+.051*(1.-wear_line)-.065*wear_line,.245,.755);
}else if(finish<2.5){
 // Cold rubber has a broad, low-intensity grazing highlight.
 float mould=1.-smoothstep(.042,.155,col.r);
 col.rgb*=1.+.18*mould;
 rough=mix(rough,.72+.12*mk.g,mould*.82);
 glow+=vec3(.006,.008,.011)*fringe*thickness;
}else if(finish<3.5){
 // Oiled guards, tan split leather, and the lighter suede palm each have
 // their own highlight width. The stitched relief uses the posed UV frame.
 float pad=1.-smoothstep(.049,.096,col.r);
 float leather_peak=smoothstep(.14,.38,col.r);
 float frosted_edge=fringe*(1.-.71*glaze.y);
 col.rgb*=mix(vec3(.96,.975,1.01),vec3(1.061,1.025,.961),leather_peak);
 rough=mix(.72+.105*leather_peak,.55,pad);
 glow+=vec3(.038,.037,.032)*frosted_edge*(1.-.6*pad)*thickness;
}else{
 float thread_edge=fringe*smoothstep(-.64,.42,face_light);
 col.rgb*=vec3(.976,.997,1.033);
 glow+=vec3(.016,.022,.028)*thread_edge*thickness*(1.-glaze.y*.65);
}
