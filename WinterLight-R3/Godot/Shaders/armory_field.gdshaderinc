// One material, one instance draw for both equipped and dropped weapons.
// Preserve the marked face alpha. Only hard surfaces pick up metal wear.
float close_arm=1.-smoothstep(2.7,8.4,dist);
if(part<3.5){
 float hard=part<.5||part>2.5?1.:0.;
 float polished=smoothstep(.26,.63,COLOR.g);
 float bright=smoothstep(.067,.28,col.g);
 float raking=clamp(.59+.41*wn.y,.25,1.);
 vec3 edge_tone=mix(vec3(.064,.079,.099),vec3(.115,.112,.094),polished);
 float gloss=pow(rim,3.)*(.35+.65*close_arm);
 col.rgb*=1.+(.42+.17*hard)*(1.-bright);
 col.rgb+=vec3(.008,.01,.013)*hard*raking;
 glow+=edge_tone*(.021+.21*gloss+.075*polished)*raking*(.6+.4*close_arm);
 rough=clamp(rough+.072*surface.r-.132*polished*hard,.29,.92);
 met=mix(met,.48+.18*polished,hard*.72);
}else if(part<4.5){
 float tilt=dot(reflect(-VIEW,painted_n),mat3(VIEW_MATRIX)*vec3(.0,1.,.0));
 glow+=mix(vec3(.011,.052,.065),vec3(.168,.076,.021),smoothstep(.015,.29,tilt))*close_arm;
}else if(part>5.5){
 col.rgb*=1.18;
}
