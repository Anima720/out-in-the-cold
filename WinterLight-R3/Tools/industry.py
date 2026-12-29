"""R2's industrial surfaces, applied before light transport in the native pass."""
from ground import read,piece,gl,save,get,bt
import re,textwrap
header="""
varying vec3 placeInBatch;
varying vec3 faceInBatch;
varying vec4 openingBounds;
varying float tyreNumber;
uniform float workType;
uniform float airframe;
uniform float openAir;
uniform float roadSnow;
uniform float watchNight;
uniform float relayPower;
uniform vec4 relayRect;
uniform vec4 layerFlip;
uniform vec4 layerColor;
uniform sampler2D layer0:filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2D layer1:filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2D layer2:filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2D layer3:filter_linear_mipmap_anisotropic,repeat_enable;
vec4 layer(sampler2D tex,vec2 uv,float flipV,float srgb){
 if(flipV>.5)uv.y=1.-uv.y;
 vec4 c=texture(tex,uv);
 if(srgb>.5)c.rgb=mix(c.rgb/12.92,pow((c.rgb+.055)/1.055,vec3(2.4)),step(vec3(.04045),c.rgb));
 return c;
}
"""
for j in range(4):header+=f'vec4 sub{j}(vec2 uv){{return layer(layer{j},uv,layerFlip[{j}],layerColor[{j}]);}}\n'
header+=get('office-finishes','float footprint(').replace('float footprint','float officePrint')+'\n'
header+=get('mill-skin','float millHash(')+'\n'
save('industry.gdshaderinc',header)
def mix(i,s,bindings,extra={}):
 for j,name in enumerate(bindings):s=s.replace('texture2D('+name+',','sub'+str(j)+'(')
 for name,other in {**extra,'metalnessFactor':'met','vMapUv':'batchUV','roughnessMap':'wear','vRoughnessMapUv':'roughUV','vNormal':'flat_n','cameraPosition':'CAMERA_POSITION_WORLD','threshold':'floorGate','lamp':'fluorescent','glaze':'crystalline','faceDirection':'(FRONT_FACING?1.:-1.)'}.items():
  s=re.sub(r'\b'+name+r'\b',other,s)
 s=gl(s)
 # Roughness is scalar; use the texture after the GLSL name conversion.
 s=s.replace('texture(depotWear,','texture(wear,')
 return ('if' if i==1 else 'else if')+'(workType=='+str(i)+'.){\n'+textwrap.indent(s,'  ')+'\n}\n'
s="""
vec2 batchUV=UV*u0.xy+u0.zw;
vec2 roughUV=UV*u2.xy+u2.zw;
if((flips&4)!=0)roughUV.y=1.-roughUV.y;
"""
def item(name):return piece('relay-room','export const '+name+'='+bt,bt)
block='vec4 vBlock=vec4(placeInBatch,faceInBatch.y);\n'
block+=get('station-finish','vec3 qBlock=abs(vBlock.xyz);').replace(chr(36)+'{blockFinish}',item('blockFinish'))+'\n'
block+=get('station-finish','roughnessFactor=clamp(roughnessFactor-.14*enamel')+'\n'
block+=get('station-finish',chr(36)+'{blockGloss}','#include <lights_physical_fragment>').replace(chr(36)+'{blockGloss}',item('blockGloss'))+'\n'
bounce=get('station-finish','vec3 relayGlow=site.g').replace(chr(36)+'{blockLighting}',item('blockLighting'))
bounce=re.sub(r'\bglow\b','fixtureGlow',bounce)
block+=bounce.replace('reflectedLight.indirectDiffuse','glow').replace('reflectedLight.indirectSpecular','glow')
s+=mix(1,block,['relayMask','winterWear','roofSlush','roofCrystals'])
s+=mix(2,get('station-finish','vec3 scaleWear=texture2D'),['winterWear'])
s+=mix(3,'vec2 vTape=vec2(placeInBatch.x+placeInBatch.z,placeInBatch.y);\n'+get('station-finish','vec3 fray=texture2D'),['winterWear'])
end='#include <lights_physical_fragment>'
s+=mix(4,'vec2 reflector=placeInBatch.xy;\n'+get('relay-roof','float r=length(reflector);',end),[])
office=get('office-finishes','vec3 p=vRoom;')+'\n'+get('office-finishes','roughnessFactor=clamp(roughnessFactor+(top?')
s+=mix(5,office,['oxide','dustField'],{'vRoom':'placeInBatch','vFace':'faceInBatch','footprint':'officePrint'})
mill='vec4 work=vec4(placeInBatch,UV2.x);\n'+get('mill-skin','vec3 n=normalize(substrate)',end)
s+=mix(6,mill,['pitting'],{'rough':'variation','substrate':'faceInBatch','insidePane':'openingBounds','work':'factoryPoint','size':'paneSize'})
bag='vec4 vBag=vec4(placeInBatch,faceInBatch.y);\n'+get('relay-bags','vec4 fleck=texture2D(wovenIce,',end)
bag=bag.replace(chr(36)+"{field?'.469':'.851'}","mix(.851,.469,openAir)")
s+=mix(7,bag,['wovenIce','bagPrint'])
fleet=piece('fleet-finish','const finish='+bt,bt)
fleet=fleet.replace('#ifdef FLEET_ROAD','if(openAir>.5){').replace('#endif','}').replace('1.e-9','1.0e-9')
s+=mix(8,fleet,['maintenance'],{'fleetN':'faceInBatch','fleetP':'placeInBatch','fleetFinish':'UV2','diffuse':'coat.rgb','shelter':'wheelShelter'})
s+=mix(9,get('pintle-action','vec2 plate=metalPos.xy',end),['scores'],{'metalPos':'placeInBatch'})
cliff=get('quarry-ridges','vec3 cliffNormal=normalize(vCliffN);')+'\n'+get('quarry-ridges','vec3 strataDetail=mat3')+'\n'+get('quarry-ridges','reflectedLight.directDiffuse*=').replace('reflectedLight.directDiffuse*=mix(1.,.23+.77','diffuseColor.rgb*=mix(1.,.54+.46')
s+=mix(10,cliff,['windNoise','strataMap','strataNormal'],{'vCliffN':'faceInBatch','vCliff':'placeInBatch','vHorizon':'UV2','layer':'basalt'})
bridge=piece('wing-hull','const interior='+bt,bt)
s+=mix(11,bridge,[],{'bridgePos':'placeInBatch'})
plate=get('flight-plates','vec3 ab=abs(hullNormal);',end).rsplit('}',1)[0]
s+=mix(12,plate,['grainField'],{'paint':'coated','hullPoint':'placeInBatch','hullNormal':'faceInBatch'})
visor=get('wing-flightline','vec3 eyeDir=normalize(vViewPosition);',chr(36)+"{bubble?'diffuseColor.a")
visor=visor.replace('inverseTransformDirection(reflect(-eyeDir,normal),viewMatrix)','(mat3(INV_VIEW_MATRIX)*reflect(-eyeDir,normal))').replace('outgoingLight','glow')
for i in (13,14):
 panel=visor.replace(chr(36)+"{bubble?'.617':'1.282'}",'.617' if i==13 else '1.282').replace(chr(36)+"{bubble?'.217':'.492'}",'.217' if i==13 else '.492')
 panel+='\n'+('col.a=min(1.,col.a+.379*rim+.125*wash);' if i==13 else 'glow+=vec3(.013,.047,.066)*smoothstep(-.4,.2,ray.y);')
 s+=mix(i,panel,[])
s+=mix(15,"""
 float edge=pow(max(.0,1.-abs(dot(painted_n,VIEW))),3.);
 vec3 skyRay=mat3(INV_VIEW_MATRIX)*reflect(-VIEW,painted_n);
 glow+=vec3(.102,.163,.216)*(.17+edge)*smoothstep(-.22,.33,skyRay.y);
 glow+=vec3(.049,.097,.145)*(.16+.97*edge+1.18*max(0.,col.a-.22));
 col.a=min(.96,col.a+.38*edge);
""",[])
s+=mix(16,"""
 float rimLight=pow(1.-clamp(abs(dot(painted_n,VIEW)),0.,1.),2.);
 glow+=vec3(.25,.51,.65)*(.05+.74*rimLight);
 col.a=min(1.,col.a+.45*rimLight);
""",[])
s+="""
if(airframe>.5&&airframe<1.5){
 glow+=col.rgb*vec3(.048,.075,.118)*(.44+.43*abs(faceInBatch.y)+.46*max(0.,-faceInBatch.x));
}else if(airframe>1.5){
 vec3 outerN=mat3(INV_VIEW_MATRIX)*painted_n;
 float litSide=max(.0,outerN.y);
 float reflected=max(.0,-outerN.y);
 float fringe=pow(clamp(1.-dot(painted_n,VIEW),0.,1.),3.);
 glow+=col.rgb*(vec3(.21,.28,.37)*(.36+reflected*.83)+vec3(.23,.235,.25)*litSide);
 glow+=vec3(.069,.095,.12)*fringe*(.23+litSide);
}
"""
save('industry_mix.gdshaderinc',s)

