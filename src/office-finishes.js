// Surface treatment for the dispatch room at level -430. Local coordinates
// are metres, so the joints, scuffs and wainscot wrap round each corner
// without being stretched across the longest face of the room.
import { THREE } from './core.js';
import { M } from './mats.js';
import { canvasTex } from './geom.js';
import { noiseMap } from './cinematic-sky.js';

function wearAtlas(){
  // Repeating runoff, chips, hairlines and formwork scars in three channels.
  return canvasTex(768,768,(c,w,h,r)=>{
    c.fillStyle='#17161f';c.fillRect(0,0,w,h);
    for(let i=0;i<77;i++){
      let x=r()*w,y=r()*h;
      const k=.08+r()*.37;
      c.strokeStyle='rgba(246,19,21,'+k+')';c.beginPath();c.lineWidth=.47+r()*1.51;
      c.moveTo(x,y);
      for(let j=0;j<15;j++){x+=r()*4-1.85;y+=r()*3.37;c.lineTo(x,y);}
      c.stroke();
      c.fillStyle='rgba(238,24,20,'+k*.36+')';
      for(let j=0;j<13;j++)c.fillRect(x-4+r()*10,y+r()*4,1+r()*2,4+r()*94);
    }
    for(let i=0;i<2630;i++){
      const x=r()*w,y=r()*h,k=.8+r()**5*9.6;
      c.fillStyle='rgba(12,251,10,'+(.12+r()*.74)+')';
      c.beginPath();c.moveTo(x-k*.94,y);c.lineTo(x+.34*k,y-.4*k);
      c.lineTo(x+.72*k,y);c.lineTo(x,y+.74*k);c.fill();
    }
    for(let i=0;i<420;i++){
      const x=r()*w,y=r()*h;
      c.strokeStyle='rgba(15,26,229,'+(.11+r()*.44)+')';
      c.beginPath();c.moveTo(x,y);
      c.lineTo(x+r()*55,y+9*r()-3.4);c.stroke();
    }
  },{srgb:false,seed:363});
}

export function lining(){
  const mat=M.concrete.clone();
  mat.name='Shift office / worn mineral paint';
  mat.vertexColors=false;
  mat.roughness=.84;mat.metalness=.017;mat.envMapIntensity=.48;
  mat.normalScale.setScalar(.64);
  const distress=wearAtlas();
  mat.onBeforeCompile=sh=>{
    sh.uniforms.oxide={value:distress};sh.uniforms.dustField={value:noiseMap()};
    const vary='varying vec3 vRoom,vFace;\n';
    sh.vertexShader=vary+sh.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvRoom=position;vFace=normal;');
    sh.fragmentShader=vary+`
      uniform sampler2D oxide,dustField;
      float footprint(vec2 p,vec2 ext, float w){
        vec2 d=abs(p)-ext;
        return 1.-smoothstep(0.,w,length(max(d,0.)));
      }
    `+sh.fragmentShader;
    sh.fragmentShader=sh.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 p=vRoom;
      vec3 n=abs(vFace);
      bool top=n.y>.58;
      vec2 sheet=top?p.xz:vec2(n.x>.5?-p.z:p.x,p.y);
      vec3 scars=texture2D(oxide,sheet*.323).rgb;
      vec3 dust=texture2D(dustField,sheet*.0047).rgb-.5;
      vec3 grain=texture2D(dustField,sheet*.071).rgb-.5;
      float y=p.y+grain.z*.007;
      float pigment=clamp(.31+1.56*dot(diffuseColor.rgb,vec3(.29,.58,.13))+.124*dust.y+.104*grain.z,.31,1.12);
      float edgeX=min(p.x-3.57,11.-p.x),edgeZ=min(-56.-p.z,p.z+68.);
      float threshold=1.-smoothstep(1.85,2.04,abs(p.z+61.5));
      edgeX+=threshold*2.*(1.-smoothstep(3.61,6.,p.x));
      float ao=1.;
      vec3 base;
      if(top&&p.y<1.){
        // Recessed joints in the anti-slip tiles, worn contact paths and
        // broad shadows which remain under the furniture out of view.
        vec2 uv=(sheet-vec2(3.51,-68.))/.56;
        vec2 cell=abs(fract(uv)-.5)*2.;
        float seam=smoothstep(.947,.997,max(cell.x,cell.y));
        float tint=texture2D(dustField,(floor(uv)+.5)/256.).b;
        base=mix(vec3(.181,.16,.13),vec3(.242,.242,.207),tint);
        base*=1.-seam*.5;
        ao=.52+.48*smoothstep(-.035,.76,min(edgeX,edgeZ));
        ao*=1.-.71*footprint(sheet-vec2(8.3,-62.6),vec2(1.298,.806),.73);
        ao*=1.-.52*footprint(sheet-vec2(10.68,-66.2),vec2(.35,1.33),.51);
        ao*=1.-.55*footprint(sheet-vec2(5.52,-66.75),vec2(1.31,.905),.65);
        ao*=1.-.58*footprint(sheet-vec2(9.9,-56.47),vec2(1.,.55),.49);
        float path=max(0.,1.-abs(p.z+61.03+sin(p.x)*.26)*1.08);
        base*=1.-(.13+dust.z*.11)*path;
      }else if(top){
        base=vec3(.235,.263,.273);
        ao=.61+.39*smoothstep(-.12,.63,min(edgeX,edgeZ));
      }else{
        vec3 lime=vec3(.58,.56,.456);
        vec3 enamel=vec3(.05,.135,.135);
        base=mix(enamel,lime,smoothstep(1.21,1.216,y));
        if(y>1.116&&y<1.168)base=vec3(.34,.225,.084);
        if(y<.158)base=vec3(.039,.049,.051);
        float chip=smoothstep(.23,.57,scars.g+grain.y*.081);
        base=mix(base,vec3(.223,.18,.137),chip);
        base*=1.-scars.r*.52;
        ao=.56+.44*smoothstep(-.04,.588,min(p.y,3.2-p.y));
        ao*=.66+.34*smoothstep(-.045,.56,n.x>.5?edgeZ:edgeX);
        if(p.x>10.89)ao*=1.-.52*footprint(sheet-vec2(61.9,1.77),vec2(1.238,.804),.17);
      }
      float kick=.79+.21*smoothstep(.12,1.,min(p.y,1.)+dust.y*.245);
      diffuseColor.rgb=base*pigment*kick*ao*(.938+scars.b*.46)*(1.+.074*grain.x);
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=clamp(roughnessFactor+(top?-.08:.16)+scars.g*.27+dust.x*.089,.49,1.);
    `);
  };
  mat.customProgramCacheKey=()=> 'mine-dispatch-lining';
  return mat;
}
