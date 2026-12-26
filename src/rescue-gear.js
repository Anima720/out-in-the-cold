// Clothes and face protection for the night crew. All lengths use the avatar bind
// space (metres, +Z forward). These two workers share motion, not army equipment.
import { THREE, clamp } from './core.js';

export function workLayer(model) {
  if (model.work) return model.work;
  const g=model.g.clone(),p=g.attributes.position, bi=g.attributes.skinIndex,wt=g.attributes.skinWeight;
  // Pull the vest and helmet *on this copy* under the coat and hood. Keep the
  // original limb weights, elbows, mitts, knees and boots, including their UVs.
  for(let i=0;i<p.count;i++){
    let head=0,core=0;
    for(let k=0;k<4;k++){
      const j=bi.getComponent(i,k),w=wt.getComponent(i,k);
      if(j===5) head+=w;
      if(j<=4)core+=w;
    }
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    if(head>.22||y>1.567){
      p.setXYZ(i,x*.64,1.662+(y-1.662)*.63,z*.41);
    }else if(core>.18&&y>.82){
      const f=clamp(core*2,0,1);
      p.setXYZ(i,x*(1-.23*f),y,z*(1-.48*f));
    }
  }
  model.work=g;
  return g;
}

// Smooth cloth rings with small compression folds. The y columns include zipper,
// waist band and seams so the extra skin follows the waist bending at the hip.
function loft(b,k,sections,tint,wrinkle=.003) {
  const points=[],uv=[],idx=[],cs=[],count=32, base=new THREE.Color(tint);
  for(let i=0;i<sections.length;i++){
    const [y,width,d,z=0,shade=1]=sections[i];
    for(let j=0;j<=count;j++) {
      const a=j/count*Math.PI*2, c=Math.cos(a),s=Math.sin(a);
      const t=Math.sin(a*5+i*.47)*.71+Math.sin(a*9-i*.41)*.29;
      const r=1+t*wrinkle*5;
      points.push(width*s*r,y+t*wrinkle,d*c*r+z);
      uv.push(j/count*.715,y*.75);
      const tone=shade*(1+t*.054);
      cs.push(base.r*tone,base.g*tone,base.b*tone);
      if(i&&j) {
        const v=points.length/3-1;
        idx.push(v-count-2,v-count-1,v,v-count-2,v,v-1);
      }
    }
  }
  const g=new THREE.BufferGeometry();
  for(const [a,v,n] of [['position',points,3],['color',cs,3],['uv',uv,2]])g.setAttribute(a,new THREE.Float32BufferAttribute(v,n));
  g.setIndex(idx);g.computeVertexNormals();
  // Weld the lighting normal either side of the longitudinal seam.
  const norm=g.attributes.normal;
  for(let i=0;i<sections.length;i++){
    const a=i*(count+1),d=a+count;
    const v=new THREE.Vector3().fromBufferAttribute(norm,a).add(new THREE.Vector3().fromBufferAttribute(norm,d)).normalize();
    for(const index of [a,d])norm.setXYZ(index,v.x,v.y,v.z);
  }
  b.add(g,k,'keep',null,0);
}
function visor(b,dark) {
  // Curved ski lens. An artificial horizon in the glass reads even in the shade.
  const p=[],colors=[],indices=[];
  for(let i=0;i<=6;i++)for(let j=0;j<=24;j++){
    const a=(j-12)/12, v=i/6-.5;
    const x=a*.103, y=1.675+v*.061*(1-.29*a*a)+.018*Math.pow(1-Math.abs(a),7)*(.5-v);
    const z=.154-.067*a*a-.016*v*v;
    p.push(x,y,z);
    const c=new THREE.Color((dark?[0x26424d,0x313c40,0x172e36,0x233838,0x739796,0x495d64,0x213844]:
      [0x382c24,0x483732,0x281e18,0x6a4332,0xcf9753,0x8e673e,0x543f2d])[i]);
    const f=.84+.4*Math.pow(Math.sin(7*a),6);
    colors.push(c.r*f,c.g*f,c.b*f);
    const n=p.length/3-1;
    if(i&&j)indices.push(n-26,n-25,n,n-26,n,n-1);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  g.setIndex(indices);g.computeVertexNormals();
  b.add(g,'h','keep',null,1);
  const path=(pts,r,color)=>b.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(v=>new THREE.Vector3(...v))),24,r,5,false),'h',color);
  for(const i of [0,6]){
    const points=[];
    for(let j=0;j<=24;j++)points.push(p.slice((i*25+j)*3,(i*25+j)*3+3));
    path(points,.0058,0x232328);
  }
  for(const k of [-1,1]){
    b.boxC(.106*k,1.677,.082,.014,.062,.023,'h',0x242322,0,.57*k);
    b.sphere(.106*k,1.661,.018,.054,'h',0x26262a,.42,1,.89,12);
    b.sphere(.123*k,1.661,.018,.04,'h',0x484139,.34,1,.97,12);
    b.cyl(.135*k,1.661,.018,.018,.018,.009,'h',0x1a1d21,0,0,Math.PI/2,12);
  }
}

export function rescueGear(b,orange) {
  const shell=orange?0xc85322:0x2b656e, lining=orange?0x693627:0x213642;
  const tape=0xc1c8af, charcoal=0x28282a;
  const H=Math.PI/2, helmet=orange?0xefad38:0xa3391c;
  // Quilted jacket, constricted waist, padded shoulders and turned collar.
  loft(b,'coat',[
    [.806,.195,.147,0,.4],[.817,.217,.166,0,.76],[.852,.219,.17,0,1],
    [.91,.212,.158,0,.76],[.962,.206,.164,0,1],[1.02,.198,.144,0,.81],
    [1.074,.188,.139,0,.56],[1.119,.199,.153,0,.9],[1.165,.196,.15,0,.75],
    [1.205,.195,.153,0,1],[1.319,.213,.17,0,.97],[1.388,.215,.166,-.01,.95],
    [1.441,.201,.143,-.009,.8],[1.49,.17,.136,-.01,.94],[1.511,.087,.116,-.01,.55]
  ],shell,.006);
  loft(b,'coat',[[1.041,.198,.15],[1.049,.202,.152],[1.091,.201,.151],[1.099,.196,.149]],charcoal,.001);
  loft(b,'coat',[[1.093,.206,.16],[1.123,.208,.164]],tape,.001);
  loft(b,'coat',[[.821,.223,.174],[.837,.224,.174]],lining,.002);
  b.boxC(0,1.068,.16,.077,.043,.021,'coat',0x585754);
  b.boxC(0,1.068,.172,.049,.027,.006,'coat',0x292927);
  for(const a of [-1,1]){
    const x=a*.103;
    // Tape curves over the shoulder and returns down the back.
    for(const sign of [-1,1]){
      const path=[[1.093,.098,.144],[1.22,.1,.14],[1.326,.105,.155],[1.38,.116,.146],
        [1.43,.121,.126],[1.468,.123,.109],[1.498,.119,.074],[1.515,.113,.01]];
      for(let i=1;i<path.length;i++){
        const [y0,x0,z0]=path[i-1],[y1,x1,z1]=path[i];
        const angle=Math.atan2(sign*(z1-z0),y1-y0),len=Math.hypot(y1-y0,z1-z0);
        for(const offset of [0,.006]){
          b.boxC(a*(x0+x1)/2,(y0+y1)/2,sign*((z0+z1)/2+offset)-.005,.029-offset,len+.006,.008,'coat',
            offset?tape:lining,angle,0,-a*Math.atan2(x1-x0,len),.0014);
        }
      }
    }
    b.boxC(x,.931,.147,.122,.148,.046,'coat',lining,-.023,a*.38,0,.011);
    b.boxC(x,.979,.17,.127,.051,.017,'coat',shell,.11,a*.38,0,.004);
    b.sphere(x,.973,.182,.008,'coat',0x6c6661,1,1,.5,7);
    b.boxC(a*.149,1.072,.109,.055,.073,.042,'coat',0x353439,0,a*.67);
    b.boxC(a*.147,1.084,.133,.042,.019,.02,'coat',0x77726b,0,a*.67);
    const k=a===1?'lu':'ru',arm=a*.324;
    b.cyl(arm,1.321,-.023,.085,.077,.067,k,lining,0,0,a*.81,18);
    b.cyl(arm,1.321,-.023,.086,.079,.029,k,tape,0,0,a*.81,18);
    const f=a===1?'lf':'rf';
    for(const d of [-.009,.029])b.cyl(a*(.549+d),1.088-d,.058+.5*d,.062,.061,.024,f,d<0?shell:charcoal,-.46,0,a*.74,16);
    b.cyl(a*.115,.345,.006,.087,.082,.03,a===1?'lk':'rk',tape,.085,0,0,16);
  }
  b.boxC(0,1.261,.161,.018,.294,.014,'coat',charcoal);
  for(let j=0;j<11;j++)b.boxC(0,1.145+j*.024,.17,.007,.004,.003,'coat',0xa49b85);
  b.boxC(-.045,1.354,.173,.061,.078,.013,'coat',charcoal);
  // 17 for Anya. A missing number on the substitute's blank tag.
  if(orange){
    for(const [x,y,w,h] of [[-.059,1.356,.007,.047],[-.063,1.377,.012,.006],[-.035,1.377,.02,.006],[-.035,1.354,.006,.045]])
      b.boxC(x,y,.181,w,h,.003,'coat',0xd4d7bd,0,0,x===-.035&&w<.01?-.29:0);
  }else b.boxC(-.045,1.355,.182,.037,.009,.002,'coat',0xcecbac);
  // Protective hood and scarf. The folds taper into a balaclava below the goggles.
  loft(b,'n',[[1.411,.15,.133,0,.65],[1.471,.166,.156],[1.501,.157,.153],[1.535,.149,.151],[1.552,.126,.135]],lining,.006);
  b.sphere(0,1.667,.011,.115,'h',0x2a2926,.94,1.24,1.11,22);
  loft(b,'h',[[1.52,.116,.115,.026,.55],[1.548,.13,.133,.025],[1.57,.112,.122,.023,.62],
    [1.604,.111,.114,.029],[1.615,.102,.107,.033,.64],[1.641,.104,.111,.032],[1.654,.089,.114,.03,.76]],orange?0x63342b:0x424a50,.006);
  visor(b,orange);
  b.add(new THREE.SphereGeometry(.125,28,14,0,Math.PI*2,0,Math.PI*.505),'h',helmet,
    new THREE.Matrix4().makeScale(1,1.06,1.18).setPosition(0,1.728,.008));
  for(const [y,r,h,c] of [[1.737,.128,.025,0x292a2d],[1.716,.134,.012,helmet],[1.71,.136,.006,lining]])
    b.add(new THREE.CylinderGeometry(r,r+.003,h,28),'h',c,new THREE.Matrix4().makeScale(1,1,1.22).setPosition(0,y,.008));
  for(const dx of [-.052,0,.052])b.sphere(dx,1.845-Math.abs(dx)*.22,.017,.016,'h',helmet,.71,1,4.65,14);
  for(const a of [-1,1]){
    b.boxC(.09*a,1.737,.117,.041,.014,.01,'h',tape,0,a*.84);
    b.cyl(.117*a,1.731,.082,.008,.008,.021,'h',0x807e72,0,0,H,8);
  }
  for(const [z,r,len,c] of [[.157,.036,.051,charcoal],[.18,.037,.009,0x656155],[.187,.029,.007,0x242421],[.192,.026,.003,0xccb786]])
    b.cyl(0,1.754,z,r,r,len,'h',c,H,0,0,22);
  b.sphere(0,1.754,.194,.019,'h',0xfff2c7,1,1,.33,14);
}
