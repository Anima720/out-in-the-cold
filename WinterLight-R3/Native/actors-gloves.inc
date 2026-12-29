// Glove coordinates are measured in millimetres around a grasp. Local -Z
  // points from wrist to knuckles, Y follows the handle towards the index.
  // Four independent three-link fingers, thumb, palm and cuff per hand.
  const fingerRows=[
    [ 31.5,  1,32,23,21,10.7],
    [ 10.2,  2,35,25,21,11.3],
    [-11.0, -.5,32,23,19,10.7],
    [-30.2,-5.5,27,20,17, 9.5]
  ];
  const gloveBase=26, handLinks=16;
  function draftGloves(key){
    const b=new ActorBuilder(),bare=key==='bare',work=key==='work',dark=key==='dark';
    const dye=bare?0xac785f:dark?0x44494a:work?0x574237:0x685945;
    const pad=bare?0xb27f65:dark?0x2d3336:work?0x3d3029:0x4a4236;
    const welt=dark?0x6b6e67:work?0x8e7561:0xaa9272, seam=0x292c2a;
    const strip=(s,rows,key,col,seg=12,profile=.88)=>{
      const shape=(v)=>Math.sign(v)*abs(v)**profile;
      actorRings(b,key,seg,rows,col,([f,x,y,w,d,ao=1],angle)=>{
        const dx=shape(cos(angle)),dy=shape(sin(angle));
        return [s*(x+dx*w)*.001,(y-s*dy*d)*.001,-f*.001,
          ao*(.938+.078*dx),f*.001];
      });
    };
    const keys=new Map();
    for(const s of [-1,1]){
      const offset=gloveBase+(s>0?0:handLinks);
      const part=(index,finish,mode=-1)=>{
        const label='hand'+keys.size;
        keys.set(label,[offset,index,finish,mode]);return label;
      };
      const base=part(0,bare?9:8,-2),bands=part(0,1,-2),thread=part(0,8,-2);
      const bulk=bare?.93:1;
      // A broad thenar pad curls into the web between thumb and index.
      // The concave side clears the grip while the palm meets the cuff.
      strip(s,[
        [-91,16,-1,22,28,.48],[-79,17,-1,27,34,.73],[-67,18,1,27,36,.9],
        [-58,19,1,24,36],[ -47,22,1,22,37],[ -35,25,0,20,39],
        [-22,26,.4,18,41],[ -10,27,.4,16,43],[.5,27,.7,15,42],
        [7,26,1,12,38,.95],[10,26,3,6,29,.69],[11,26,4,.5,2,.46]
      ].map(([f,x,y,w,d,v])=>[f,x,y,w*bulk,d*bulk,v]),base,dye,18,.78);
      const thumb=part(2,bare?9:8,-3);
      // Thenar muscle and thumb opposition. The darker return panel runs
      // down to the index web on work gloves and onto the inner palm.
      strip(s,[[-65,14,14,5,10,.59],[-56,12,15,17,20,.92],[-44,8,16,19,21],
        [-32,3,20,17,18],[-23,1,22,13,16],[-17,3,22,4,7,.75]],base,dye,12);
      strip(s,[[-63,16,9,8,8,.64],[-53,9,14,16,14,.81],[-46,4,17,17,17,.92],
        [-39,-8,18,20.2,19.2],[-32,-17,23,16.8,15.7],
        [-23,-25,26,13.5,14.1],[-16,-27,28,12.2,12.7,.93],[-12,-27,30,12.8,12.7],
        [-7,-27.5,30,12.3,11.8],[4,-28,29,11,11.1],[14,-27.5,27,10.2,10.3],
        [19,-26,27,8.1,8.6],[22,-25,27,4.5,4.8],[23,-25,27,.1,.1,.69]],thumb,dye,12);
      const stud=(f,x,y,w,d,depth,id,col)=>{
        b.sphere(s*x*.001,y*.001,-f*.001,.001,id,col,w,d,depth,9);
      };
      if(bare){
        const nail=part(3,10,-1);
        strip(s,[[5,-38.3,28,.38,2.1],[7,-38.2,28,.71,4.8],[12,-37.7,27,.9,5.86],
          [16,-36.5,27,.79,5.5],[18.5,-34.6,27,.55,3.9],[19,-34.3,27,.23,2.3]],nail,0xbd8a74,10);
      }else{
        const guard=part(2,1,-3);
        strip(s,[[-21,-26,29,12.8,13.2],[-18,-26,29,13.4,13.2],[-15,-26,29,12.8,13.1]],guard,pad,10);
        strip(s,[[-82,17,0,30,40,.5],[-78,17,0,34,42,.84],[-73,17,0,35,44],
          [-59,18,1,33,43],[-55,18,2,31,42,.62],[-53,18,2,26,39,.74]],bands,pad,16,.79);
        strip(s,[[-77,17,0,35,43],[-75,17,0,35.8,43.7],[-73,17,0,35,44]],thread,welt,16,.79);
        strip(s,[[-61,18,1,34,44],[-59,18,1,34.5,44],[-58,18,1,34,44]],thread,seam,16,.79);
        b.boxC(.051*s,.006,.067,.006,.051,.016,bands,seam,0,0,0,.002);
        b.boxC(.0542*s,.007,.067,.0028,.037,.011,thread,welt,0,0,0,.001);
        b.boxC(.0558*s,.007,.067,.0015,.026,.006,thread,pad,0,0,0,.001);
        // The four knuckle cups sit inside a one-piece padded back panel.
        strip(s,[[-45,40,1,.4,10,.65],[-39,41,1,3.4,22,.91],[-25,42,1,5,29],
          [-15,42,2,5.2,32],[-9,41,2,4.6,30],[-7,41,2,2.2,24,.79]],thread,pad,14,.61);
        for(const edge of [-1,1])actorCord(b,thread,[
          [s*.041,edge*.021,.045],[s*.044,edge*.026,.032],[s*.043,edge*.032,.021],
          [s*.0415,edge*.036,.012]],.00096,welt,6,4);
        for(const f of [17,22,27])
          b.boxC(.047*s,.003,f*.001,.0027,.031,.0022,bands,seam,.12,0,0,.0003);
      }
      for(let k=0;k<4;k++){
        const [y,start,l1,l2,l3,r]=fingerRows[k],j=4+3*k;
        const size=r*bulk,L=l1+l2+l3;
        const main=part(j,bare?9:8,k),ridge=part(j,1,k);
        const boneProfile=[[-14,.31,.59],[-9,.93,.85],[-4,1.14,1.01],[1,1.13,1],
          [7,1.01,.95],[l1-8,.92,1],[l1-5,.91,.88],[l1-2,1.021,.98],
          [l1+2,1.04,1],[l1+5,.93,.88],[l1+8,.922,.99],[l1+l2-5,.842,.9],
          [l1+l2-1,.933,.99],[l1+l2+3,.88,.96],[L-8,.823,1],[L-4,.72,.96],
          [L-1,.46,.94],[L+.5,.08,.79]];
        const rows=(src,x=0)=>src.map(([f,w,ao])=>[start+f,28+x,y,size*w*1.14,size*w,ao]);
        strip(s,rows(boneProfile),main,dye,10,.89);
        if(bare){
          const nail=part(j,10,k);
          const n=start+L;
          strip(s,[[n-15,28+size*.89,y,.26,2],[n-13,28+size*.92,y,.62,size*.439],
            [n-8,28+size*.912,y,.74,size*.501],[n-5,28+size*.841,y,.69,size*.479],
            [n-2.8,28+size*.72,y,.59,size*.425],[n-2,28+size*.641,y,.32,size*.345]],
            nail,0xc18b75,10,.77);
          for(const delta of [-4,3])
            stud(start+l1+delta,28+size*.989,y,.88,5,.58,main,0xa96e55);
        }else{
          stud(start-1.8,39,y,4.38,8.8,10.3,ridge,pad);
          stud(start-1.2,41.5,y,2.4,6.8,7.9,main,dye);
          for(const f of [l1-5,l1+5]){
            strip(s,rows([[f-1,.937,.87],[f,.984,.96],[f+1,.935,.82]]),ridge,pad,10);
          }
          // A returning seam follows the dorsal panel to the first bend.
          actorCord(b,main,[3,8,14,l1-6].map(f=>[s*.035,(y+size*.787)*.001,-(f+start)*.001]),.00077,welt,5,3);
        }
      }
    }
    const list=[];
    for(const [id,[offset,index,finish,mode]] of keys){
      if(!b.parts.has(id))continue;
      const g=b.geometry(id),p=g.attributes.position,N=p.count;
      const si=new Uint8Array(N*4),sw=new Uint8Array(N*4);
      for(let j=0;j<N;j++){
        const f=-p.getZ(j)*1000;
        let bone=index,w=0;
        if(mode===-2)w=1-smooth((f+66)/49);
        else if(mode===-3){
          if(f< -29){bone=1;w=smooth((f+63)/34)}
          else w=smooth((f+22)/16);
        }
        else if(mode>=0){
          const [,start,l1,l2]=fingerRows[mode];
          const t=f-start;
          if(t<0){bone=0;w=smooth((t+11)/11)}
          else if(t<l1+l2*.5)w=smooth((t-l1+8)/16);
          else{bone++;w=smooth((t-l1-l2+7)/14)}
        }
        si[j*4]=offset+bone;
        si[j*4+1]=offset+(mode>=0&&bone===0?index:bone+1);
        sw[j*4+1]=Math.round(255*w);sw[j*4]=255-sw[j*4+1];
      }
      g.setAttribute('finish',new T.Uint8BufferAttribute(new Uint8Array(N).fill(finish),1));
      g.setAttribute('localLight',new T.Uint8BufferAttribute(new Uint8Array(N).fill(232),1,true));
      g.setAttribute('skinIndex',new T.Uint8BufferAttribute(si,4));
      g.setAttribute('skinWeight',new T.Uint8BufferAttribute(sw,4,true));
      list.push(g);
    }
    return actorMerge(list,false);
  }

  function handRig(original){
    const bones=original.bones.slice(),inv=original.boneInverses.slice();
    for(let j=2;j<=5;j++){
      const proxy=new T.Bone();
      proxy.matrixAutoUpdate=proxy.matrixWorldAutoUpdate=false;
      bones[j]=proxy;
    }
    for(let j=20;j<bones.length;j++)if(bones[j]===original.bones[5])bones[j]=bones[5];
    while(bones.length<gloveBase){bones.push(bones[5]);inv.push(inv[5])}
    for(let j=0;j<handLinks*2;j++){
      const bone=new T.Bone();
      bone.matrixAutoUpdate=bone.matrixWorldAutoUpdate=false;
      bones.push(bone);inv.push(mat());
    }
    const sk=new T.Skeleton(bones,inv);
    sk.links=bones.map(b=>b.matrixWorld);
    return sk;
  }
  const xAxis=vec(),yAxis=vec(),zAxis=vec(),hold=vec(),wrist=vec(),fore=vec(),offset=vec(),
    barrel=vec(),right=vec(),lift=vec(),zero=vec(),turn=mat(),axisMatrix=mat();
  function bend(link,base,x,y,z,angle,twist=0){
    turn.makeRotationY(angle);
    if(twist)turn.multiply(axisMatrix.makeRotationX(twist));
    offset.set(x,y,z).applyMatrix4(turn).negate();
    turn.setPosition(offset.x+x,offset.y+y,offset.z+z);
    link.multiplyMatrices(base,turn);
  }
  function poseGloves(sk,h,av){
    const m=sk.links,j=h.j;
    const gun=h.carryFit, driver=h.sit?.driver, weapon=!h.noWeapon&&h.alive&&!h.rag&&!h.downed&&!h.grips&&!h.sit&&h.meleeT<0;
    barrel.subVectors(j[16],j[15]).normalize();
    right.crossVectors(barrel,h.weaponUp).normalize();lift.crossVectors(right,barrel).normalize();
    const clock=G.t+(h.slot||0)*1.8,breath=.5+.5*sin(clock*2.43);
    for(let index=0;index<2;index++){
      const dominant=index===0,s=dominant?1:-1,k=gloveBase+index*handLinks;
      const root=m[k],base=m[k+1];
      wrist.setFromMatrixPosition(m[dominant?13:9]);
      fore.subVectors(wrist,offset.setFromMatrixPosition(m[dominant?12:8])).normalize();
      if(fore.lengthSq()<.001)fore.set(0,-1,0);
      const special=!dominant&&(h.handL||h.shield||h.sidearm===1||h.vault||h.gesture||h.stumble?.palm||
        (h.reloadPhase>.06&&h.reloadPhase<.96));
      const radio=av.operator&&!dominant&&h.grips?smooth((h.grips.L.y-h.pos.y-1.24)/.25):0;
      const grasp=!!(weapon&&gun&&!special&&barrel.lengthSq()>.9);
      let flex=.21+.056*breath,extra=0,active=false;
      if(driver&&h.sit.footL){
        const seat=h.sit;
        hold.copy(dominant?seat.barR:seat.barL);
        if(wrist.distanceToSquared(hold)<.018){
          const front=seat.forward,up=seat.up;
          xAxis.crossVectors(front,up).normalize();
          yAxis.copy(up).addScaledVector(front,.429).addScaledVector(xAxis,-s*.246).normalize();
          zAxis.crossVectors(xAxis,yAxis).normalize();
          xAxis.crossVectors(yAxis,zAxis).normalize();
          flex=.918;active=true;
        }
      }else if(grasp){
        hold.copy(j[15]);
        if(!h.sidearm)hold.addScaledVector(barrel,dominant?gun.grip:gun.lead).addScaledVector(lift,dominant?-gun.gripDrop:-gun.leadDrop);
        else hold.addScaledVector(lift,dominant?-.002:-.022).addScaledVector(right,dominant?0:-.022);
        if(wrist.distanceToSquared(hold)<.0177){
          if(dominant||h.sidearm){
            xAxis.copy(right);yAxis.copy(lift).addScaledVector(barrel,.198).normalize();
            if(!h.sidearm)hold.addScaledVector(lift,.0036).addScaledVector(barrel,.0042);
            zAxis.crossVectors(xAxis,yAxis).normalize();
          }else{
            // The support hand lies below the fore-end with the fingers
            // wrapping up the opposite side. Cant the palm towards the thumb.
            xAxis.copy(lift).addScaledVector(right,.227).normalize();
            yAxis.copy(barrel);zAxis.crossVectors(xAxis,yAxis).normalize();
            hold.addScaledVector(lift,gun.under?.004:.013).addScaledVector(right,.0058).addScaledVector(barrel,.007);
          }
          flex=dominant?1:gun.under?.589:.682;active=true;
        }
      }
      if(!active){
        xAxis.crossVectors(h.bodyFwd,UP).normalize();
        zAxis.copy(fore).negate();
        if(abs(xAxis.dot(zAxis))>.94)xAxis.copy(h.bodyFwd);
        yAxis.crossVectors(zAxis,xAxis).normalize();
        if(yAxis.lengthSq()<.3)yAxis.set(0,1,0).projectOnPlane(zAxis).normalize();
        if(yAxis.lengthSq()<.3)yAxis.set(0,0,1).projectOnPlane(zAxis).normalize();
        xAxis.crossVectors(yAxis,zAxis).normalize();
        hold.copy(wrist).addScaledVector(fore,.065).addScaledVector(xAxis,-s*.018);
        if(radio){
          axisMatrix.multiplyMatrices(m[5],av.model.inv[5]);
          xAxis.lerp(offset.set(-1,0,0).transformDirection(axisMatrix),radio).normalize();
          zAxis.lerp(offset.set(.06,-.98,.08).transformDirection(axisMatrix),radio).normalize();
          yAxis.crossVectors(zAxis,xAxis).normalize();
          zAxis.crossVectors(xAxis,yAxis).normalize();
          hold.lerp(offset.set(.119,1.628,.036).applyMatrix4(axisMatrix),radio);
          flex=.085+.036*breath;
        }else if(h.grips&&h.crouch>.6)flex=.69;
        else if(h.rag||!h.alive||h.downed)flex=.315;
        else if(h.gesture||h.handL)flex=.11;
        else if(!dominant&&h.reloadPhase)flex=.64;
        extra=.088*sin(clock*2.13+s);
      }
      root.makeBasis(xAxis,yAxis,zAxis).setPosition(hold);
      if(av.operator)root.scale(zero.set(.913,.936,.913));
      // A second orientation at the wrist follows the forearm, so the
      // gusset can twist inside the sleeve instead of folding across it.
      zAxis.lerp(fore.negate(),active?.51:.74).normalize();
      if(abs(zAxis.dot(xAxis))>.986)xAxis.crossVectors(yAxis,zAxis).normalize();
      yAxis.crossVectors(zAxis,xAxis).normalize();
      xAxis.crossVectors(yAxis,zAxis).normalize();
      base.makeBasis(xAxis,yAxis,zAxis);
      if(av.operator)base.scale(zero.set(.913,.936,.913));
      offset.set(s*.018,0,.067).applyMatrix4(base);
      base.setPosition(offset.subVectors(wrist,offset));
      const oppose=active?(driver?-.106:dominant?.035:-.341):-.21-.155*extra;
      bend(m[k+2],root,s*.004,.022,.040,s*oppose,.067*(1-flex));
      bend(m[k+3],m[k+2],-s*.026,.03,.013,s*(.018-(driver?.25:.14)*flex));
      for(let i=0;i<4;i++){
        const [y,start,l1,l2]=fingerRows[i],joint=k+4+3*i;
        const trigger=dominant&&grasp&&active&&i===0;
        const squeeze=trigger?max(smooth(((h.aimT||0)-.28)/.58),clamp((h.recoil||0)*4,0,1)):0;
        const a=trigger?.027+.175*squeeze: .039+(.337+.036*i)*flex+extra;
        const b=trigger?.074+1.023*squeeze: .12+1.117*flex+.027*i;
        const c=trigger?.061+.634*squeeze: .11+.992*flex+.018*i;
        bend(m[joint],root,s*.028,y*.001,-start*.001,s*a,(1-flex)*(.092-i*.061));
        bend(m[joint+1],m[joint],s*.028,y*.001,-(start+l1)*.001,s*b);
        bend(m[joint+2],m[joint+1],s*.028,y*.001,-(start+l1+l2)*.001,s*c);
      }
    }
  }
