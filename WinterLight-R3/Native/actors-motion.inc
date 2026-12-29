// Visual posture is a shallow copy of torso and head links only. Weapons,
  // collision and the contact solver continue to read the original matrices.
  const nodAxis=vec(),headOrigin=vec(),poseTurn=mat(),rollTurn=mat(),displace=vec();
  function expression(sk,av,h){
    const m=sk.links,b=av.bones;
    for(let i=2;i<=5;i++)m[i].copy(b[i].matrixWorld);
    if(!h.alive||h.rag||h.downed||h.meleeT>=0)return;
    const chair=h.sit, target=clamp(h.aimT||0,0,1), speed=h.vel?.lengthSq()||0;
    const gradual=1-.73*smooth((speed-.21)/2.46), clear=1-.81*target;
    const clock=G.t+(h.slot||0)*1.61+(av.crew?.365:0);
    const pulse=clock*(av.crew?2.544:2.114)+.313*sin(clock*.761);
    const chest=.72*sin(pulse)-.22*cos(2*pulse-.19);
    const breath=chest*(chair?.0007:av.crew?.0046:.0036)*gradual*clear;
    const shift=sin(clock*.82+.41*sin(clock*1.872))*gradual*clear;
    const free=chair?.224:h.grips?.47:1;
    nodAxis.crossVectors(h.bodyFwd,UP).normalize();
    if(nodAxis.lengthSq()<.1)return;
    // Ease into the shift from the lower spine. The shoulders settle later
    // than the sternum on the exhale. The feet remain on their R2 contacts.
    displace.copy(h.bodyFwd).multiplyScalar(.48*breath).addScaledVector(nodAxis,.0036*shift*free);
    for(let i=2;i<=5;i++){
      const t=m[i].elements,w=i===2?.50:i===3?.86:1;
      t[12]+=displace.x*w;
      t[13]+=(displace.y+breath)*w;
      t[14]+=displace.z*w;
    }
    const open=av.crew?(av.mesh.morphTargetInfluences?.[1]||0):sk.boneInverses[20]===sk.boneInverses[5]?0:.39;
    const nod=.0086*chest+.017*open*sin(3.781*clock)+.0054*sin(1.774*clock);
    const tilt=.019*shift+.005*sin(2.119*clock);
    headOrigin.setFromMatrixPosition(m[5]);
    poseTurn.makeRotationAxis(nodAxis,nod*free*clear*gradual);
    rollTurn.makeRotationAxis(h.bodyFwd,tilt*free*clear);
    m[5].premultiply(poseTurn.multiply(rollTurn)).setPosition(headOrigin);
  }
