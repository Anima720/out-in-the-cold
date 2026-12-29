// An oblique view separates the cold dielectric edge and a much warmer
// second meniscus. Reuse the local reflection already in linear space.
// No texture read or alpha change on axis, no additional reflection pass.
float sweep=smoothstep(.07,.49,length(ray.xy));
if(sweep>.001){
 vec2 shifted=v+ray.xy*.49;
 float polar=dot(shifted,vec2(.49,.79));
 float meniscus=length(shifted+vec2(-.27,.25)*roundLens);
 float outer=1.-smoothstep(.014,.055,abs(meniscus-.872));
 float secondary=1.-smoothstep(.009,.024,abs(meniscus-.788));
 float gradient=smoothstep(-.31,.92,polar);
 vec3 amber=vec3(.24,.082,.018);
 vec3 glacier=vec3(.063,.247,.298);
 vec3 coating=mix(amber,glacier,gradient);
 float roll=clamp(.35+.38*daylight+.64*dot(radiance,vec3(.21,.72,.07)),.24,1.);
 float light=sweep*roll;
 c+=coating*light*(.49+.72*border+1.3*outer+.63*secondary);
 c+=vec3(.106,.059,.132)*light*exp(-11.*abs(polar+.31));
 a=min(.82,a+.066*sweep*border);
}
