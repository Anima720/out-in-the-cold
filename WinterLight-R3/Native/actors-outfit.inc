// Extra pieces use the actor's bind-space bones and are merged with the
  // authored carrier. Keep the base AO bake and UVs intact under these folds.
  // Retire just the old 5 x 6 flat scarf tail in the near index buffer. Keep
  // every visibility sample of the authored kit and all lower LODs intact.
  function scarfCarrier(g,palette){
    if(palette==='ru'){
      const view=new T.BufferGeometry(),p=g.attributes.position.clone(),si=g.attributes.skinIndex;
      for(const [name,attr] of Object.entries(g.attributes))view.setAttribute(name,attr);
      view.setAttribute('position',p);view.setIndex(g.index);
      for(let i=0;i<p.count;i++){
        if(si.getX(i)!==4||si.getY(i)!==5)continue;
        const y=p.getY(i),z=p.getZ(i),x=abs(p.getX(i));
        const f=smooth((y-1.535)/.034)*smooth((1.624-y)/.028)*smooth((z-.054)/.055)*smooth((.081-x)/.039);
        p.setZ(i,z+.013*f);
      }
      return view;
    }
    if(palette!=='gr'&&palette!=='pr')return g;
    const p=g.attributes.position,ids=[],ii=g.index.array;
    for(const y of [1.357,1.391,1.433,1.477,1.517]){
      for(let i=0;i<=5;i++){
        const a=tau*i/5,f=(y-1.357)/.16,x=(a/PI-1)*(.014+f*.071);
        ids.push([x+.041*(1-f),y+.27*x,.154-f*.031+.009*cos(a*1.6+f)]);
      }
    }
    const selected=new Uint8Array(p.count);
    for(let i=0;i<p.count;i++){
      if(p.getY(i)<1.33||p.getY(i)>1.55||p.getZ(i)<.10||p.getZ(i)>.17)continue;
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      for(const v of ids)if(abs(x-v[0])<.000016&&abs(y-v[1])<.000016&&abs(z-v[2])<.000016){selected[i]=1;break}
    }
    const view=new T.BufferGeometry(),kept=[];
    for(const [name,attr] of Object.entries(g.attributes))view.setAttribute(name,attr);
    for(let i=0;i<ii.length;i+=3){
      if(selected[ii[i]]&&selected[ii[i+1]]&&selected[ii[i+2]])continue;
      kept.push(ii[i],ii[i+1],ii[i+2]);
    }
    if(ii.length-kept.length!==120)return g;
    view.setIndex(kept);
    return view;
  }
  function gear(av,palette,watch){
    const name=av.model.name;
    const b=new ActorBuilder(), c=watch&&actorSnow[palette]||actorColors[palette]||actorColors.us;
    const tape=c.stripe||c.edge, graphite=0x292f31,steel=0x676861,matte=0x343b3d;
    const slim=palette==='pr'||palette==='yu', heavy=palette==='jg';
    const side=[-1,1];
    const trim=(...args)=>actorCord(b,...args);
    const sweep=(...args)=>actorRings(b,...args);
    const arc=(count,fn)=>Array.from({length:count},(_,j)=>fn(j/(count-1)));
    const ring=(x,y,z,R,r,k,color,rx=0,ry=0,rz=0,n=20)=>{
      const g=new T.TorusGeometry(R,r,5,n);
      g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z);
      b.add(g,k,color);
    };
    function sleeve(s){
      const left=s===1,j=av.model.jb;
      const A=j[left?3:4],E=j[left?5:6],W=j[left?7:8];
      const arm=vec().subVectors(W,E).normalize(),face=vec(0,0,1).projectOnPlane(arm).normalize();
      const span=vec().crossVectors(arm,face).normalize(),K=left?'lf':'rf';
      const get=(d,a,r)=>{
        const ripple=.0014*sin(6*a+42*d)+.001*cos(4*a-26*d);
        return W.clone().addScaledVector(arm,d).addScaledVector(span,(r+ripple)*sin(a))
          .addScaledVector(face,(r+ripple)*cos(a)*.97).toArray();
      };
      const cuff=(material,color,rows)=>{
        sweep(K+material,18,rows,color,([d,r,ao],a)=>[...get(d,a,r),ao,d]);
      };
      // The original sleeve ended in a sparse ring at the wrist. Return the
      // rolled shell into an inner wool cuff that stays on the forearm.
      if(palette==='kr'){
        cuff('',0x242326,[[-.037,.044,.7],[-.016,.051,.93],[-.009,.05,.91],[-.005,.047,.74],[-.007,.04,.54]]);
        cuff('',0xb7b2a3,[[-.013,.039,.56],[-.008,.045,.97],[.003,.045,.97],[.006,.043,.94],[.005,.034,.4]]);
        const stud=get(-.001,-s*1.04,.046);
        b.sphere(...stud,.0039,K+':steel',0xa69b84,1,1,1,8);
        return;
      }
      if(!av.crew){
        cuff('',c.shell,[[-.083,.049,.62],[-.069,.060,.95],[-.057,.062,1],
          [-.048,.057,.67],[-.042,.058,.85],[-.028,.057,.96],[-.015,.054,.83],
          [-.009,.053,.72],[.003,.054,.91],[.006,.048,.52]]);
        cuff('',c.seam,[[-.016,.052,.76],[-.012,.057,1],[-.002,.056,.93],[.001,.052,.6]]);
        cuff('',c.patch,[[-.045,.058,.79],[-.043,.060,.95],[-.039,.060,.89],[-.036,.056,.75]]);
        cuff(':rubber',graphite,[[-.023,.051,.5],[-.012,.053,.78],[.004,.051,.95],[.012,.048,.91],
          [.018,.044,.8],[.017,.037,.52],[.011,.024,.44]]);
      }else{
        cuff(':rubber',0x302f2e,[[-.012,.052,.61],[.001,.053,.77],[.015,.048,.9],
          [.023,.041,.71],[.022,.026,.46]]);
      }
      const seam=(u)=>arc(12,a=>get(u,a*tau,.0545));
      trim(K,seam(-.005),.00095,av.crew?0x746055:c.edge,16,3);
      if(av.crew)return;
      // Soft padding on the outside of the upper arm. The insert follows
      // the rounded deltoid and wraps back into the shoulder strap.
      const D=vec().subVectors(E,A).normalize(),F=vec(0,0,1).projectOnPlane(D).normalize();
      const O=vec().crossVectors(F,D).multiplyScalar(s).normalize();
      const plate=(d,theta,r)=>{
        const q=r-.011*theta*theta+.003*cos(4*theta+9*d);
        return A.clone().addScaledVector(D,d).addScaledVector(O,q*cos(theta))
          .addScaledVector(F,q*sin(theta)).toArray();
      };
      const R=heavy?.118:watch?.094:.102;
      if(!heavy){
        const K=left?'lu':'ru';
        sweep(K,13,[[.018,R-.022,.64],[.03,R-.003,.81],[.047,R+.002,1],
          [.079,R+.001,.94],[.115,R-.007,.84],[.125,R-.018,.59]],c.patch,
          ([d,r,ao],a)=>[...plate(d,(a/PI-1)*1.05,r),ao,d]);
        for(const d of [.041,.103]){
          trim(K,arc(9,f=>plate(d,(f*2-1)*1.02,R+(d>.06?-.003:.003))),.00172,c.seam,10,4);
        }
        for(const i of [-1,0,1]){
          const angle=i*.214;
          const v=plate(.067,angle,R+.003);
          trim(K+(i===0?':tape':''),[plate(.048,angle,R+.004),v,plate(.093,angle,R)],
            .0053,i===0?tape:c.seam,4,5);
        }
      }
    }
    function scarf(){
      // A biased cut leaves room for the harness and lets the centre sag.
      // Three overlapping folds roll over the collar into a turned lower hem.
      const olive=palette==='pr',wrap=c.wrap;
      const sections=[
        [1.36,.012,.028,.150,.45],[1.367,.021,.027,.162,.88],
        [1.389,.048,.019,.163,.94],[1.414,.063,.013,.151,.76],
        [1.432,.081,.007,.153,.97],[1.449,.093,.004,.142,.67],
        [1.458,.103,.003,.146,.97],[1.473,.112,0,.145,.95],
        [1.481,.116,-.001,.134,.61],[1.492,.119,-.002,.144,.93],
        [1.502,.114,0,.144,1],[1.508,.107,0,.138,.9],[1.524,.101,0,.107,.51]
      ];
      const contour=([y,w,drift,z,ao],u,i)=>{
        const skew=(olive?1:-1)*u;
        const x=u*w+drift;
        const t=i/12;
        const fold=.006*sin(skew*5+12*t)+.0027*sin(11*skew+8*t)+.0031*sin(15*skew-6*t);
        const roll=.235*sin(6*skew+8*t)+.24*sin(i*.51+u);
        return [x,y+.016*skew*(.43+.57*sin(3*t))+.021*u*u+.0022*sin(7*u+2*t),
          z+fold-(.006+.062*t)*u*u,ao*(.909+.221*roll),y];
      };
      sweep('neck',24,sections,wrap,(row,a,i)=>contour(row,a/PI-1,i));
      const point=(i,u,front)=>{const a=contour(sections[i],u,i);a[2]+=front;return a.slice(0,3)};
      for(const s of side){
        const edge=sections.slice(0,11).map((row,i)=>point(i,s*.994,.00031));
        trim('neck',edge,.00197,c.seam,15,4);
        trim('neck',sections.slice(1,11).map((row,i)=>point(i+1,s*.958,.0015)),.00082,c.edge,15,4);
      }
      for(const i of [4,7,10]){
        const seam=arc(23,f=>point(i,(2*f-1)*.96,.00064));
        trim('neck',seam,.00072,i===4?c.seam:c.patch,26,4);
      }
      for(let j=0;j<8;j++){
        const q=point(0,2*j/7-1,.00052),[x,y,z]=q,dx=.0019*sin(8*j);
        trim('neck',[q,[x+dx,y-.006,z-.001],[x+2*dx,y-.01-.004*cos(3*j),z-.005]],
          .00107,j%3===1?c.seam:c.patch,4,4);
      }
    }
    function pack(){
      const z=slim?-.153:watch&&heavy?-.158:-.192;
      // Rolled groundsheet captured by two tension belts. Creases gather
      // just outside the belts and the tucked spiral is visible at each end.
      const center=z-.083, h=1.131;
      const wrap=(u,a,r)=>{
        const bend=.003*sin(a*4+u*28)+.002*cos(a*7-u*17);
        const pinch=.008*exp(-(((abs(u)-.075)/.016)**2));
        const rad=r-pinch+bend;
        return [u,h+rad*cos(a)-.006*(u/.17)**2,center+rad*sin(a)*.94];
      };
      const rows=[[-.163,.017,.59],[-.158,.049,.74],[-.148,.062,.97],[-.128,.064,1],[-.094,.064,.92],
        [-.078,.061,.71],[-.058,.063,.84],[-.03,.065,.96],[.012,.062,.93],[.039,.064,.97],
        [.063,.062,.76],[.079,.062,.84],[.098,.065,.95],[.132,.063,.97],[.153,.061,.85],
        [.16,.053,.96],[.163,.018,.58]];
      sweep('chest',17,rows,c.shell,([u,r,ao],a)=>[...wrap(u,a,r),ao*(.952+.128*sin(5*a+u*5)),u]);
      for(const s of side){
        const x=s*.075;
        sweep('chest',15,[[-.016,.061,.69],[-.013,.068,.91],[.01,.068,.98],[.015,.061,.68]],
          c.seam,([dx,r,ao],a)=>[...wrap(x+dx,a,r),ao,dx]);
        for(const d of [-.011,.011])trim('chest',arc(16,f=>wrap(x+d,f*tau,.0686)),.0012,c.edge,16,3);
        b.boxC(x,h+.005,center-.061,.032,.031,.014,'chest:rubber',graphite);
        b.boxC(x,h+.008,center-.068,.021,.012,.006,'chest:steel',steel);
        b.boxC(x,h-.013,center-.069,.017,.024,.006,'chest',c.patch);
        const tuck=arc(22,f=>{
          const a=f*tau*1.56+.31,r=.012+f*.035;
          return [s*.162,h-.005+r*cos(a),center+r*sin(a)];
        });
        trim('chest',tuck,.0039,c.seam,25,4);
        trim('chest',tuck.map(([a,y,z])=>[a+s*.001,y+.002,z+.001]),.0015,c.patch,22,3);
        // Soft piping and a metal slider clarify the zipper on the pack.
        trim('chest',[[s*.102,1.167,z-.076],[s*.116,1.197,z-.063],[s*.115,1.346,z-.066],
          [s*.098,1.39,z-.057],[s*.051,1.411,z-.054],[0,1.412,z-.056]],.0035,c.edge,10,4);
        b.boxC(s*.107,1.36,z-.073,.017,.027,.009,'chest:steel',steel,0,0,s*.31);
        trim('chest:rubber',[[s*.108,1.358,z-.077],[s*.13,1.338,z-.083],[s*.119,1.323,z-.085],
          [s*.105,1.351,z-.077]],.0032,graphite,9,4);
      }
      b.boxC(.004,1.41,z-.063,.12,.039,.018,'chest',c.seam,-.13);
      actorBadge(b,'chest',palette==='ru'||heavy?3:2,.004,1.409,z-.074,.108,PI);
    }
    function shell(){
      const wide=name==='mm03',mono=name==='mm04',short=name==='mm01';
      const main=wide?.122:heavy?.116:.119,depth=wide?.138:heavy?.126:.133;
      const arcPoint=(a,h,d)=>[sin(a)*(main+d-.15*h),1.702+h+.0095*cos(a),
        .019+cos(a)*(depth+d-.206*h)];
      for(const s of side){
        const left=(f)=>s*(.208+f*.98);
        // Bound helmet cut, closing the gap between liner and front brim.
        sweep('head:rubber',14,[[-.004,-.004,.55],[-.002,.002,.88],[.003,.003,1.01],[.007,-.006,.68]],
          graphite,([h,d,ao],a)=>[...arcPoint(left(a/tau),h,d),ao,h]);
        trim('head',arc(10,f=>arcPoint(left(f),.005,.0025)),.00115,c.seam,12,4);
        if(!short){
          const a=s*.304;
          const [x,y,z]=arcPoint(a,.028,.005);
          b.boxC(x,y,z,.018,.018,.008,'head:rubber',graphite,0,a,0);
          b.cyl(x,y,z+.0045,.0045,.0045,.003,'head:steel',steel,PI/2,0,-a,9);
          const seam=arc(11,f=>{
            const angle=.27+.94*f,h=.04+.076*f;
            return [s*(.043+.053*f-.02*f*f),1.711+h,.016+.128*cos(angle)-.022*f*f];
          });
          if(!mono&&!heavy)trim('head',seam,.0017,c.patch,12,4);
        }
        const cup=(wide?.14:.135)*s;
        for(let i=0;i<3;i++)
          b.boxC(cup+s*.005,1.609+i*.012,-.018,.004,.006,.015,'head:rubber',matte,0,0,.04);
      }
      if(!short&&!heavy){
        for(const h of [1.725,1.753]){
          b.boxC(-.003,h,wide?.161:.154,.041,.012,.009,'head:rubber',matte,-.06,0,0,.002);
          for(const x of [-.016,.01])b.cyl(x,h,wide?.166:.159,.0032,.0032,.003,
            'head:steel',steel,PI/2,0,0,8);
        }
      }
      if(mono){
        for(const [z,r,color] of [[.238,.0187,matte],[.242,.0174,graphite],[.243,.0149,steel]]){
          ring(-.036,1.682,z,r,.00136,'head:steel',color);
        }
        for(let j=0;j<12;j++){
          const a=tau*j/12;
          b.boxC(-.036+.0184*cos(a),1.682+.0184*sin(a),.232,.0024,.004,.01,'head:rubber',matte,0,0,a);
        }
      }
      if(!short){
        for(let k=-2;k<=2;k++)b.boxC(.032,1.601+k*.0036,watch?.1803:.1683,
          .023-abs(k)*.002,.0014,.002,'head:rubber',matte);
      }
    }
    function pilot(){
      const black=0x1b1a21,edge=0x353437,brass=0xc59442;
      // Preserve the supplied wing pin, braid and ranks. Bind a thin rolled
      // leather edge around the peak and carry its welt into each anchor.
      const peak=[[0,1.704,.157],[.013,1.704,.154],[.029,1.704,.147],
        [.043,1.706,.135],[.056,1.709,.119],[.069,1.714,.102],[.081,1.719,.078],[.088,1.723,.057]];
      for(const s of side){
        const curve=peak.map(([x,y,z])=>[s*x,y,z+.0006]);
        trim('head:rubber',curve,.0023,black,15,5);
        trim('head',curve.map(([x,y,z])=>[x,y+.0021,z+.00086]),.00083,edge,14,4);
        b.cyl(s*.091,1.723,.052,.0065,.0065,.007,'head:steel',brass,0,0,PI/2,12);
        b.cyl(s*.095,1.723,.052,.0032,.0032,.002,'head:steel',steel,0,0,PI/2,10);
        const seam=[[.028,1.299,.155],[.048,1.327,.149],[.069,1.362,.142],[.081,1.381,.129],
          [.066,1.401,.113],[.073,1.427,.09],[.079,1.456,.081]];
        trim('chest',seam.map(([x,y,z])=>[s*x,y,z]),.00128,edge,12,4);
      }
      for(const [y,z] of [[1.239,.156],[1.147,.17]]){
        b.cyl(.012,y,z,.0088,.009,.006,'coat:steel',brass,PI/2,0,0,16);
        ring(.012,y,z+.0036,.0067,.00084,'coat:steel',0xe2bc77);
      }
    }
    function workwear(){
      const operator=av.operator, rescuer=av.rescuer;
      const field=operator?0x8a3b25:rescuer?0x273744:0x194a55;
      const yarn=operator?0xdf9258:rescuer?0xc9d0c3:0x6a9391;
      const scarf=operator?0x452c25:0x1d2b31;
      const get=winterCoatSurface(),shell=(y,a,d)=>get(y,a,d).slice(0,3);
      // Crossed drawcord toggles and knitted ribbing at the collar.
      for(const s of side){
        const cord=arc(10,f=>shell(1.501-.097*f,s*(.352+.045*sin(4*f)-.039*f),.007+.008*sin(PI*f)));
        trim('coat',cord,.0033,graphite,12,5);
        const [x,y,z]=cord[4];
        b.cyl(x,y,z,.006,.007,.019,'coat:rubber',graphite,.08,0,-.23*s,8);
        const [a,bottom,d]=cord[cord.length-1];
        b.cyl(a,bottom,d,.004,.004,.015,'coat:steel',steel,.05,0,-.12*s,7);
        for(const [lo,hi] of [[.09,.454],[.721,1.372]]){
          for(const y of [1.414,1.42])trim('coat',arc(8,f=>shell(y-.004*sin(2.3*f),s*mixed(lo,hi,f),.0029)),
            .0014,y===1.414?field:yarn,10,4);
        }
        for(const [lo,hi] of [[.825,1.013],[1.142,1.402]]){
          trim('coat',arc(16,f=>shell(mixed(lo,hi,f),s*.066,.0058)),.00107,yarn,18,4);
        }
      }
      for(let k=0;k<11;k++){
        const y=1.1515+.021*k,[x,,z]=shell(y,0,.0113);
        b.boxC(x,y,z,.0063,.003,.002,'coat:steel',steel);
      }
      // Connect the existing pull tab to a small slider on the placket.
      b.boxC(.001,1.375,.179,.012,.018,.0037,'coat:rubber',graphite,.179);
      ring(.003,1.367,.183,.0051,.00171,'coat:steel',steel,.14,0,0,13);
      // Moulded rubber hem and an inset reflector under the head lamp.
      if(!rescuer){
        const scale=operator?.72:.94;
        const front=(a,d,y)=>[sin(a)*(.118+d),1.724+y+.006*cos(a),
          .006+cos(a)*(.144+d)+.026*smooth((cos(a)-.48)/.52)];
        trim('head:rubber',arc(33,f=>front(f*tau,.0004,-.0026)),.0021,graphite,40,5);
        trim('head',arc(33,f=>front(f*tau,.0008,.0019)),.0011,yarn,40,4);
        for(const [z,r,width,col] of [[.177,.0335,.00146,graphite],[.182,.025,.0016,steel],
          [.185,.018,.0012,0x805837],[.185,.011,.00099,0xe1c991]]){
          ring(0,1.763,z,r*scale,width,'head:steel',col);
        }
        b.cyl(0,1.763,.185,.007*scale,.007*scale,.0021,operator?'head:lamp':'head:steel',
          operator?0xffdfad:0xb0afa8,PI/2,0,0,12);
        for(const s of side){
          b.boxC(s*.038,1.755,.137,.012,.032,.015,'head:rubber',graphite,0,.21*s,0,.003);
          b.boxC(s*.038,1.755,.145,.006,.019,.004,'head:steel',steel,0,.21*s);
          // Fine locks of varying lengths along the temples. Each is bent
          // away from the eyelid and terminates inside or above the scarf.
          for(let i=0;i<(operator?8:4);i++){
            const q=i*.00118,t=.638+.362*sin(2*i+s);
            const pts=[[s*(.035+q),1.737,.111],[s*(.061+q),1.705,.091-q*.88],
              [s*(.067+q),1.679,.083-q*.55],[s*(.061+q),1.642,.085-q*.66],
              [s*(.06+q*1.5),1.634-(operator?.063:.019)*t,.091-q*1.7]];
            trim('head:hair',pts,i%3===1?.0014:.00066,operator?(i%2?0x7d4529:0x48291d):0x382716,9,4);
          }
        }
        if(operator){
          for(let j=-2;j<=2;j++)b.boxC(.037,1.612+.0026*j,.156-.00051*abs(j),
            .018-.002*abs(j),.0011,.0018,'head:rubber',matte);
          trim('head:rubber',[[.029,1.755,.137],[.089,1.746,.099],[.115,1.722,.044],
            [.116,1.684,.033],[.119,1.658,.026]],.0029,graphite,14,5);
          b.cyl(.108,1.621,.038,.007,.006,.023,'head:steel',steel,0,0,PI/2,10);
        }
      }
      for(const d of [0,.008])trim('neck',arc(17,f=>{
        const a=(f-.5)*PI*1.4;
        return [.125*sin(a),1.535+d-.012*cos(a)+.006*sin(3*a),.012+.132*cos(a)];
      }),.0018,scarf,22,4);
    }
    for(const s of side)sleeve(s);
    if(palette==='kr')pilot();
    else if(av.crew)workwear();
    else{
      pack();
      if(palette==='pr'||palette==='gr')scarf();
      if(!slim)shell();
      else if(palette==='pr'){
        // A folded lower rib, recessed knit seams and two parallel rows
        // of topstitching on the small leather tab.
        const edge=(a,h,r)=>[(r+.00072*sin(a*35))*sin(a),
          1.696+h+.015*cos(a)+.002*cos(3*a),.011+r*1.22*cos(a)];
        sweep('head',54,[[-.003,.088,.55],[-.004,.104,.83],[-.001,.115,.94],[.006,.119,.93],
          [.011,.118,.74],[.015,.114,.61]],0x2d3335,([h,r,ao],a)=>[...edge(a,h,r),ao,h]);
        for(const h of [.005,.009])trim('head',arc(38,f=>edge(f*tau,h,.1195)),.00094,0x535855,45,4);
        for(let i=-2;i<=2;i++){
          const x=.071+i*.004;
          b.boxC(x,1.747,.135-i*.0025,.0025,.0012,.0014,'head',0xa79b77,0,.55);
          b.boxC(x,1.731,.135-i*.0025,.0025,.0012,.0014,'head',0xa79b77,0,.55);
        }
      }
    }
    return actorSew(b,av.model);
  }
