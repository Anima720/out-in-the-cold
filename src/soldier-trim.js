// Fittings resolved at talking distance. All coordinates in the common
// bind pose (forward +Z). Keep the original mouth, eyes and helmet cut.
import { THREE as T } from './core.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rings,cord,sew } from './kit.js';
import { FieldBuilder,fieldColours } from './soldier-field.js';
import { colors } from './soldier-kit.js';

const both=[-1,1],{sin,cos,PI}=Math;
const carbon=0x212326,canvas=0x343732,wire=0x676a61,clip=0x91928a,latch=0x444847;
const trims=new Map(),layers=new WeakMap();

function earDefence(b,c,name,field){
  const heavy=name==='jugg',wide=name==='mm03',short=name==='mm01';
  const center=heavy?.107:wide?.11:.105;
  const ey=heavy?1.634:1.635,ez=short?-.009:.009;
  for(const s of both){
    const ear=(key,rows,color)=>{
      rings(b,'head:'+key,14,rows,color,([d,r,k],a,i)=>{
        const y=.057*cos(a),z=.042*sin(a)*(1-.093*cos(a));
        return [(center+d)*s,ey+r*y-.105*z,ez+r*z+.105*y,k,.018*i];
      });
    };
    // Two compressed pads, a gasket in the seam and a hard outer cup.
    ear('rubber',[[-.037,.65,.55],[-.027,.94,.63],[-.016,1.049,.83],[-.008,1.,.93],
      [-.003,.93,.63],[.002,.911,.49]],carbon);
    ear('rubber',[[-.002,.942,.79],[.008,.978,1],[.018,.916,1.08],[.026,.759,.94],
      [.03,.601,.88],[.03,.01,.74]],heavy?latch:c.patch);
    ear('rubber',[[.006,.986,.58],[.009,.991,.81],[.011,.968,.66]],canvas);
    const ax=center+.03;
    b.boxC(ax*s,ey+.004,ez,.011,.049,.038,'head:rubber',carbon,0,0,0,.003);
    b.cyl((ax+.001)*s,ey+.03,ez,.0046,.0058,.01,'head:steel',wire,0,0,PI/2,7);
    for(let i=-1;i<=1;i++)
      b.boxC((ax+.005)*s,ey+.003+i*.008,ez,.004,.0035,.028,'head:steel',wire,.046);
    for(const k of both){
      const z=ez+.032*k;
      b.cyl((center+.024)*s,ey+.002,z,.008,.008,.014,'head:rubber',carbon,0,0,PI/2,8);
      b.cyl((center+.033)*s,ey+.002,z,.004,.004,.004,'head:steel',clip,0,0,PI/2,6);
      cord(b,'head:steel',[
        [s*(center+.032),ey+.004,z],[s*(center+.034),ey+.019,z+.003*k],
        [s*(center+.031),ey+.046,ez+k*.028],[s*(center+.023),1.694,.011+k*.018],
        [s*(center+.014),1.709,.011+k*.014]
      ],.0029,wire,7,4);
    }
    const sx=s*(center+.012);
    b.boxC(sx,1.709,.011,.024,.027,.053,'head:rubber',latch,-.039);
    b.boxC(sx+s*.014,1.709,.011,.009,.018,.037,'head:rubber',carbon);
    b.boxC(sx+s*.02,1.709,.011,.005,.007,.017,'head:steel',clip);
    if(!field){
      // Helmet retention for the campaign rigs with plain canvas covers.
      rings(b,'head:rubber',10,[[-.009,-.002,.54],[-.006,.006,.91],[.007,.006,1],[.011,-.003,.76]],
        canvas,([y,d,v],a)=>{
          const t=.81+1.61*a/(PI*2);
          return [s*sin(t)*((wide?.121:.116)+d),1.704+y+.013*cos(t),.019+cos(t)*(.134+d),v,y];
        });
    }
    // Coiled lead returns to the rear of the helmet, tucked under the rim.
    cord(b,'head:rubber',[[s*(center+.009),ey+.014,ez-.036],
      [s*(center+.006),ey+.02,ez-.056],[s*.08,1.658,-.09],
      [s*.061,1.688,-.099],[s*.041,1.716,-.099]],.0035,carbon,9,4);
  }
  // One base mesh has its own boom. Avoid stacking a second capsule there.
  if(short)return;
  const tip=field?.168:.156;
  b.cyl(center+.027,ey-.024,ez+.023,.009,.009,.016,'head:steel',latch,0,0,PI/2,8);
  cord(b,'head:rubber',[[center+.032,ey-.024,ez+.023],[.133,1.609,.073],
    [.099,1.594,.128],[.074,1.599,tip-.008],[.052,1.601,tip]],.0041,carbon,12,6);
  b.cyl(.043,1.601,tip,.0081,.0098,.029,'head:steel',wire,0,0,PI/2,8);
  b.sphere(.031,1.601,tip,.0128,'head:rubber',0x171a1c,1.584,.94,1,9);
}

function retention(b,c,name){
  const wide=name==='mm03',heavy=name==='jugg',mono=name==='mm04';
  const z=wide?-.114:-.104;
  // Soft counterweight with webbing round the spring buckles.
  b.boxC(0,1.728,z+.003,.113,.072,.044,'head',c.seam,.19,0,0,.01);
  b.boxC(0,1.744,z-.022,.107,.031,.012,'head',c.shell,.19);
  b.boxC(0,1.711,z-.026,.06,.015,.006,'head:rubber',carbon,.19);
  for(const s of both){
    const x=s*.036;
    b.boxC(x,1.728,z-.025,.014,.071,.009,'head',canvas,.19);
    b.boxC(x,1.719,z-.034,.02,.016,.009,'head:rubber',latch,.19);
    b.boxC(x,1.718,z-.039,.012,.005,.003,'head:steel',clip,.19);
    const arc=(t,d,h)=>{
      const u=.869+t*1.688;
      return [s*(.104+.006*Number(wide)-.52*h+d)*sin(u),
        1.757+.0085*cos(u)+h,.018+(.117-.54*h+d)*cos(u)];
    };
    // Hook and loop patch curves around the shell. The sewn borders are
    // part of the outer surface and cannot float when the operator turns.
    rings(b,'head',12,[[-.021,-.01,.47],[-.018,.001,.82],[-.016,.006,1.16],
      [.017,.004,.96],[.021,-.005,.81]],c.patch,([h,r,v],a)=>[...arc(a/(PI*2),r,h),v,h]);
    for(const h of [-.012,.012]){
      const p=Array.from({length:8},(_,i)=>arc(i/7,.006,h));
      cord(b,'head',p,.00119,c.seam,8,3);
    }
    const px=arc(.476,.007,.001);
    b.boxC(...px,.009,.016,.035,'head:rubber',0x252b29,0,s*.031,-s*.373);
    b.boxC(px[0]+s*.005,px[1]+.001,px[2],.006,.007,.023,'head:tape',
      c.stripe||c.edge,0,s*.031,-s*.373);
    // Thin bungee routed over the crown to the side clips.
    const crown=wide?1.851:heavy?1.845:1.848;
    cord(b,'head:rubber',[[.108*s,1.713,-.031],[.099*s,1.777,-.026],
      [.073*s,1.814,-.011],[.044*s,crown-.012,.006],[.019*s,crown,.018]],.0026,canvas,11,4);
    cord(b,'head:rubber',[[x,1.742,z-.021],[s*.046,1.768,z+.017],
      [s*.047,1.799,z+.053],[s*.039,crown-.014,-.018],[s*.025,crown,.004]],.0031,canvas,11,4);
    if(!mono&&!heavy){
      const target=wide?.15:.148;
      cord(b,'head',[[.099*s,1.709,.082],[.084*s,1.72,.107],
        [.045*s,1.721,.143],[.017*s,1.733,target]],.0024,canvas,7,4);
    }
  }
  const top=wide?1.849:heavy?1.844:1.847;
  b.boxC(0,top-.005,.013,.072,.019,.092,'head:rubber',canvas,.014,0,0,.004);
  b.boxC(0,top+.005,.011,.048,.016,.066,'head:rubber',latch,0,0,0,.004);
  b.boxC(0,top+.012,.014,.037,.009,.042,'head:rubber',carbon,0,0,0,.002);
  b.boxC(0,top+.017,.014,.032,.006,.03,'head:tape',c.stripe||c.shell);
}

function rig(b,c,slim,heavy){
  const z=slim?-.153:c.stripe&&heavy?-.158:-.192;
  const depth=slim?.17:c.stripe?.213:heavy?.195:.205;
  // Transceiver and its recessed volume and channel wheels.
  b.boxC(.15,1.307,z-.013,.061,.133,.037,'chest:rubber',carbon,0,0,0,.004);
  for(let j=0;j<6;j++)
    b.boxC(.15,1.334-j*.009,z-.034,.048,.003,.005,'chest:steel',latch);
  b.boxC(.15,1.356,z-.033,.042,.019,.005,'chest:rubber',canvas);
  b.boxC(.151,1.356,z-.036,.029,.009,.002,'chest:tape',c.edge);
  b.boxC(.177,1.346,z-.032,.006,.013,.009,'chest:tape',0xb75738);
  for(const x of [.137,.165]){
    b.cyl(x,1.383,z-.009,.009,.011,.023,'chest:rubber',carbon,0,0,0,8);
    b.boxC(x,1.395,z-.009,.003,.002,.009,'chest:steel',clip);
  }
  const strap=[[1.314,.093,depth-.025],[1.367,.116,.142],[1.433,.14,.097],
    [1.485,.142,.04],[1.50,.132,-.012],[1.49,.124,-.082],[1.421,.125,-.162],[1.338,.118,-.193]];
  for(const s of both){
    // Piped edge of both shoulder straps.
    for(const u of [-.887,.887])
      cord(b,'chest',strap.map(([y,x,z])=>[s*(x+u*.029),y-.003,z-.01*u]),.0023,c.seam,12,4);
    for(let i=0;i<4;i++){
      const h=1.183+i*.044;
      b.boxC(.006+s*.049,h,z-.098,.076,.022,.009,'chest',c.shell,-.017,0,s*.039);
      for(const x of [.023,.057,.085])
        b.boxC(.006+s*x,h,z-.104,.003,.022,.002,'chest',c.seam);
    }
    const k=s*.072;
    b.boxC(k,1.279,z-.115,.027,.193,.009,'chest',canvas,0,0,s*.045);
    b.boxC(k,1.325,z-.121,.035,.051,.014,'chest:rubber',carbon,0,0,0,.003);
    b.boxC(k,1.332,z-.129,.021,.016,.005,'chest:rubber',latch);
    b.boxC(k,1.315,z-.13,.019,.005,.003,'chest:steel',wire);
    for(const a of both)b.boxC(k+.015*a,1.314,z-.125,.008,.016,.012,'chest:rubber',latch);
    // A crossed elastic cord retains the folded poncho.
    cord(b,'chest:rubber',[[k,1.191,z-.117],[k*.814,1.229,z-.133],
      [0,1.245+s*.006,z-.148],[-k*.762,1.279,z-.127],[-k,1.299,z-.117]],.0033,
      carbon,9,4);
    // Three plate loops transfer the strap into the armour.
    for(const [i,y] of [1.381,1.41,1.438].entries())
      b.boxC(s*(.119+.011*i),y,.152-i*.021,.06,.016,.016,'chest',c.seam,-.609,s*.344,-s*.279);
  }
  // Folded rain cover caught behind the elastic. Roll has scalloped ends.
  rings(b,'chest',10,[[-.066,.31],[-.059,.796],[-.043,1],[0,.923],[.039,.992],[.061,.874],[.068,.372]],
    c.patch,([u,r],a)=>[u,1.244+cos(a)*.029*r,z-.121+.021*r*sin(a),.834+.156*cos(5*a),u]);
  b.boxC(.006,1.375,z-.108,.093,.016,.006,'chest:rubber',carbon);
  for(let j=0;j<5;j++)b.boxC(-.032+.011*j,1.375,z-.112,.006,.01,.002,
    j===1?'chest:tape':'chest',j===1?c.edge:c.shell);

  // A clipped push-to-talk switch with raised key and a curled cord.
  b.boxC(.135,1.374,.167,.047,.078,.038,'chest:rubber',carbon,-.42,.296,-.261,.005);
  b.boxC(.139,1.379,.187,.032,.046,.017,'chest:rubber',latch,-.42,.296,-.261);
  b.boxC(.135,1.359,.201,.023,.01,.004,'chest:tape',c.edge,-.42,.296,-.261);
  for(let i=0;i<4;i++)
    b.boxC(.14,1.371+i*.007,.199-i*.003,.021,.0024,.002,'chest:rubber',carbon,-.407,.296,-.25);
  cord(b,'chest:rubber',[[.132,1.389,.171],[.154,1.411,.173],[.172,1.437,.13],
    [.146,1.455,.073]],.004,carbon,9,5);
  cord(b,'chest:rubber',[[.139,1.352,.18],[.156,1.308,.217],[.166,1.247,.195],
    [.154,1.213,.139]],.0036,wire,9,5);
  // Cinch loops over the spare magazines, with a narrow opening between
  // the webbing and its folded end.
  const pitch=slim?.085:.091;
  for(let i=-1;i<=1;i++){
    const y=1.163+.008*cos(4*i+1),yaw=.36*i;
    const p=(w,h,v)=>[i*pitch+w*cos(yaw)+v*sin(yaw),y+h,
      depth-.017*Math.abs(i)-w*sin(yaw)+v*cos(yaw)];
    for(const sign of both){
      cord(b,'coat',[[...p(sign*.034,.076,.031)],[...p(sign*.035,.04,.038)],
        [...p(sign*.033,-.01,.033)],[...p(sign*.029,-.061,.029)]],.0018,c.edge,7,3);
    }
    b.boxC(...p(0,-.057,.034),pitch*.788,.017,.008,'coat',c.seam,0,yaw);
    b.boxC(...p(0,-.054,.039),pitch*.586,.003,.003,'coat',c.shell,0,yaw);
  }
}

function pads(b,c,s,heavy){
  const k=s>0?'lk':'rk',x=s*.113;
  // Inset sprung panel and five small studs on the lip of the knee cup.
  for(const sign of both){
    cord(b,k+':rubber',[[x+sign*.047,.417,.095],[x+sign*.061,.461,.098],
      [x+sign*.059,.514,.098],[x+sign*.041,.542,.097]],.005,c.seam,8,4);
    for(const h of [.449,.521]){
      const z=h<.47?.108:.113;
      b.cyl(x+sign*.043,h,z,.0073,.0087,.021,k+':rubber',carbon,PI/2,0,0,7);
      b.cyl(x+sign*.043,h,z+.011,.0046,.0046,.003,k+':steel',wire,PI/2,0,0,6);
    }
  }
  for(let i=0;i<3;i++)
    b.boxC(x,.47+i*.011,.136,.052,.0039,.006,k+':rubber',heavy?carbon:c.seam);
  b.cyl(x,.414,.124,.0053,.006,.006,k+':steel',wire,PI/2,0,0,6);
  for(const h of [.39,.537]){
    rings(b,k,12,[[h-.01,.992],[h-.008,1.056],[h+.009,1.056],[h+.012,.987]],c.seam,
      ([y,q],a)=>[x+.077*q*sin(a),y,.004+.092*q*cos(a),.831+.11*cos(a*2),y]);
  }
}

export function fineKit(model,palette,style){
  const field=style==='watch',id=model.name+':'+palette+':'+!!field;
  if(trims.has(id))return trims.get(id);
  const b=new FieldBuilder(),heavy=palette==='jg';
  const c=field&&fieldColours[palette]||colors[palette]||colors.us;
  const slim=palette==='pr'||palette==='yu';
  if(!slim){
    earDefence(b,c,model.name,field);
    retention(b,c,model.name);
  }
  rig(b,c,slim,heavy);
  for(const s of both)pads(b,c,s,heavy);
  const extra=sew(b,model);
  trims.set(id,extra);
  return extra;
}

// Both views refer to one GPU upload, even when actors at different ranges
// share the same mesh. Draw the tail only at close range or through a scope.
export function dressDetail(av,palette,style){
  const layer=av.mesh.children[0],base=layer.geometry;
  let views=layers.get(base);
  if(!views){
    const near=mergeGeometries([base,fineKit(av.model,palette,style)],false);
    const mid=new T.BufferGeometry();
    for(const [k,a] of Object.entries(near.attributes))mid.setAttribute(k,a);
    mid.setIndex(near.index);
    mid.setDrawRange(0,base.index.count);
    near.boundingSphere=mid.boundingSphere=base.boundingSphere;
    views={near,mid,base};layers.set(base,views);
  }
  av.clothing=views;
}
