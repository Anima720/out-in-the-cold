// The same mounted gun is carried by the train and the three-axle lorry.
// Pitch-local coordinates in metres. The sight and hand anchors never
// inherit the travel of the moving assembly.
import { THREE as T } from './core.js';
import { Builder,mat4 } from './geom.js';
import { gunFeed } from './train-running.js';

export function heavyReceiver(pitch,materials){
  const b=new Builder(),moving=new Builder();
  const k = 0x26292a, olive = 0x4a5236, H = Math.PI / 2;
  // cradle and mount
  b.cyl(0, -0.45, 0, 0.07, 0.07, 0.5, 'dark', k, 0, 0, 0, 10);
  b.boxC(0, -0.15, 0.05, 0.36, 0.08, 0.36, 'dark', k, 0, 0, 0, 0.012);
  for (const sx of [-0.1, 0.1]) b.boxC(sx, -0.1, 0.06, 0.03, 0.1, 0.3, 'gun', 0, 0, 0, 0, 0.006);       // cradle cheeks
  b.cyl(0, -0.085, 0.05, 0.022, 0.022, 0.24, 'gun', 0, 0, 0, H, 10);                                     // trunnion pin
  // receiver: body, hinged top cover, back plate, cocking handle
  b.boxC(0, 0.0, 0.1, 0.16, 0.2, 0.6, 'gun', 0, 0, 0, 0, 0.008);
  b.boxC(0, 0.112, 0.07, 0.152, 0.026, 0.46, 'gun', 0, 0, 0, 0, 0.006);
  for (let i = 0; i < 4; i++) b.boxC(0, 0.127, -0.08 + i * 0.1, 0.12, 0.006, 0.012, 'gun', 0, 0, 0, 0, 0.002); // cover stiffeners
  b.cyl(0, 0.104, -0.16, 0.014, 0.014, 0.17, 'gun', 0, 0, 0, H, 10);                                    // cover hinge
  b.boxC(0, 0.142, -0.1, 0.05, 0.03, 0.05, 'gun', 0, 0, 0, 0, 0.004);                                   // rear leaf sight
  b.boxC(0, -0.03, 0.41, 0.15, 0.17, 0.04, 'gun', 0, 0, 0, 0, 0.012);                                    // back plate
  moving.boxC(0.087, -0.03, 0.02, 0.016, 0.03, 0.2, 'gun', 0, 0, 0, 0, 0.004);                                // charging slide
  moving.cyl(0.11, -0.03, 0.12, 0.016, 0.016, 0.05, 'poly', 0, 0, 0, H, 10);                                  // its knob
  for (let i = 0; i < 5; i++) b.cyl(-0.081, 0.02, -0.12 + i * 0.07, 0.006, 0.006, 0.004, 'gun', 0, 0, 0, H, 8); // rivets
  // barrel: radiator fins on the rear half, carrying handle, gas cylinder underneath, slotted muzzle brake
  moving.cyl(0, 0.0, -0.62, 0.032, 0.032, 1.0, 'gunW', 0, H, 0, 0, 12);
  for (let i = 0; i < 14; i++) moving.cyl(0, 0.0, -0.24 - i * 0.04, 0.054, 0.054, 0.012, 'gunW', 0, H, 0, 0, 14);
  b.cyl(0, 0.0, -0.215, 0.046, 0.046, 0.04, 'gun', 0, H, 0, 0, 14);                                    // barrel nut
  for (const z of [-0.5, -0.66]) b.boxC(0, 0.07, z, 0.018, 0.08, 0.018, 'gun', 0, 0, 0, 0, 0.004);     // handle posts
  b.cyl(0, 0.11, -0.58, 0.014, 0.014, 0.22, 'poly', 0, H, 0, 0, 10);                                   // handle grip
  b.cyl(0, -0.068, -0.52, 0.021, 0.021, 0.66, 'gun', 0, H, 0, 0, 10);                                  // gas cylinder
  b.boxC(0, -0.036, -0.86, 0.045, 0.075, 0.05, 'gun', 0, 0, 0, 0, 0.006);                               // gas block
  moving.cyl(0, 0.0, -1.165, 0.05, 0.05, 0.13, 'gun', 0, H, 0, 0, 14);                                      // muzzle brake
  for (const sx of [-1, 1]) for (const z of [-1.135, -1.18]) moving.boxC(sx * 0.044, 0, z, 0.016, 0.05, 0.022, 'dark', 0x0b0c0c);
  b.boxC(0, 0.07, -1.02, 0.03, 0.05, 0.03, 'gun', 0, 0, 0, 0, 0.004);                                   // front sight base
  b.boxC(0, 0.11, -1.02, 0.008, 0.05, 0.008, 'dark', k);                                                // front post
  // anti-aircraft ring sight with its web
  b.add(new T.TorusGeometry(0.075, 0.005, 6, 28), 'gun', 0, mat4(0, 0.17, -0.12));
  b.add(new T.TorusGeometry(0.038, 0.003, 6, 22), 'gun', 0, mat4(0, 0.17, -0.12));
  b.boxC(0, 0.17, -0.12, 0.15, 0.003, 0.003, 'gun'); b.boxC(0, 0.17, -0.118, 0.003, 0.15, 0.003, 'gun');
  b.boxC(0, 0.12, -0.12, 0.012, 0.05, 0.012, 'gun', 0, 0, 0, 0, 0.003);
  // spade grips and the butterfly trigger the thumbs press
  for (const sx of [-0.09, 0.09]) {
    b.cyl(sx, -0.02, 0.48, 0.017, 0.019, 0.16, 'poly', 0, -0.2, 0, 0, 12);
    b.boxC(sx, -0.11, 0.462, 0.04, 0.02, 0.05, 'gun', 0, -0.2, 0, 0, 0.004);
    b.boxC(sx, 0.07, 0.5, 0.04, 0.02, 0.05, 'gun', 0, -0.2, 0, 0, 0.004);
  }
  b.boxC(0, -0.02, 0.43, 0.2, 0.03, 0.03, 'gun', 0, 0, 0, 0, 0.006);
  b.boxC(0, 0.05, 0.463, 0.085, 0.032, 0.012, 'gun', 0, -0.2, 0, 0, 0.004);                                 // butterfly
  // ammunition can on the left; the belt rises into the feed with brass showing
  b.boxC(-0.2, -0.04, 0.06, 0.16, 0.22, 0.32, 'paint', olive, 0, 0, 0, 0.01);
  b.boxC(-0.2, 0.077, 0.06, 0.168, 0.016, 0.33, 'paint', 0x434b31, 0, 0, 0, 0.005);
  b.boxC(-0.283, 0.03, 0.06, 0.01, 0.04, 0.07, 'dark', 0x2c2f25);                                       // latch
  gunFeed(b);

  const spade=b.prims.filter(q=>{
    const c=q.box?q.box[0]:q.cyl[0];
    return Math.abs(Math.abs(c[0])-.09)<.03&&c[2]>.44;
  });
  const trim=new Builder();
  furniture(trim);
  b.build(materials,pitch);
  const detail=trim.build(materials,pitch,{cast:false});
  for(const mesh of detail)mesh.visible=false;
  const action=new T.Group();
  action.name='Pintle / action';pitch.add(action);
  // Only the barrel and muzzle have a readable silhouette on the deck.
  for(const mesh of moving.build(materials,action))
    mesh.castShadow=mesh.material===materials.gunW||mesh.material===materials.gun;
  return {spade,action,detail};
}

const H=Math.PI/2;
const blue=0x45515a,deep=0x242a2e,rim=0x677176,worn=0x888d8c;
const black=0x0e1417,sides=[-1,1];
const bevel=(b,x,y,z,w,h,d,c,r=.0014,tilt=0)=>
  b.boxC(x,y,z,w,h,d,'blued',c,0,0,tilt,Math.min(r,w*.37,h*.37,d*.37));

function stud(b,x,y,z,r,roll,c=blue){
  b.cyl(x,y,z,r*1.16,r*1.21,.0017,'blued',black,H,0,0,13);
  b.cyl(x,y,z+.00123,r*.84,r,.00255,'blued',c,H,0,0,12);
  bevel(b,x,y,z+.00273,r*1.38,r*.21,.00064,black,.00016,roll);
}

function furniture(b){
  // The cover pivots over a recessed catch housed in the raised back wall.
  // Separate stepped faces pick up a pencil of sky as the truck rolls.
  bevel(b,0,.0741,.404,.14,.045,.009,blue,.003);
  bevel(b,0,.076,.409,.076,.031,.007,deep);
  bevel(b,0,.077,.4128,.064,.021,.002,black,.00057);
  bevel(b,0,.079,.414,.055,.014,.0028,rim,.00074);
  bevel(b,0,.084,.41566,.052,.00118,.00071,worn,.00017);
  for(let j=0;j<7;j++)
    bevel(b,-.021+j*.007,.0788,.4158,.0025,.008,.001,deep,.00031);
  for(const s of sides){
    stud(b,s*.054,.076,.4098,.0086,s*.71,rim);
    // Ribbed cheeks, latch pin and narrow witness marks on the housing.
    bevel(b,s*.0693,-.039,.432,.0086,.128,.006,blue);
    bevel(b,s*.072,-.038,.4354,.00185,.114,.00117,rim,.00038);
    stud(b,s*.05,-.094,.431,.0082,s*.32);
    bevel(b,s*.049,-.065,.433,.018,.01,.006,deep);
    bevel(b,s*.053,.029,.434,.012,.031,.007,blue);
    b.cyl(s*.065,.123,.226,.005,.006,.009,'blued',rim,0,0,0,8);
    // Clamps on the back of the cover and two captive thumb nuts.
    for(const y of [.014,.034]){
      b.cyl(s*.0802,y,.308,.007,.008,.015,'blued',blue,0,0,H,8);
    }
    bevel(b,s*.06,.105,.221,.019,.027,.031,deep);
    bevel(b,s*.06,.117,.221,.012,.009,.024,blue);
    // Thin raised bands on the spade grips. Keep the touching faces
    // beneath the gloves, including at the first and final cylinder.
    for(let j=0;j<7;j++)
      b.cyl(s*.09,-.059+.015*j,.472+.003*j,.0199,.0199,.0034,'blued',
        0x252d2c,-.2,0,0,12);
    bevel(b,s*.09,.0693,.5249,.031,.013,.006,blue,.00217);
    stud(b,s*.09,.068,.5292,.00568,.52*s,worn);
    b.cyl(s*.09,.0509,.495,.0198,.018,.011,'blued',blue,-.2,0,0,14);
    // Rear anti-air sight: silver detents are deliberately outside the
    // clear ring. No crosshair, trajectory or field of view changes here.
    for(let j=0;j<3;j++){
      const a=(.104+.279*j)*s;
      bevel(b,.075*Math.sin(a),.17+.075*Math.cos(a),-.115,
        .0032,.0071,.0011,worn,.00032,-a);
    }
    b.cyl(s*.077,.17,-.12,.005,.005,.013,'blued',blue,0,0,H,9);
  }
  // Knurled buffer cap and its central recess.
  for(const [z,r1,r2,h,c] of [[.4327,.019,.021,.0046,black],[.436,.0165,.0182,.004,blue],
    [.441,.0159,.0156,.007,rim],[.445,.0137,.0158,.0024,blue],
    [.4466,.007,.0075,.001,black],[.4473,.0045,.005,.0007,deep]])
    b.cyl(0,-.083,z,r1,r2,h,'blued',c,H,0,0,22);
  for(let i=0;i<18;i++){
    const a=i*Math.PI/9;
    bevel(b,.01576*Math.sin(a),-.083+.01576*Math.cos(a),.441,
      .00178,.00181,.0068,i%3?rim:worn,.00042,-a);
  }
  // Fluted thumb rest, paddle hinge, and the transverse safety catch.
  bevel(b,0,.05,.4708,.078,.025,.004,blue);
  for(let j=0;j<13;j++)
    bevel(b,-.033+j*.0055,.05,.473,.0021,.019,.00154,deep,.00048,.13);
  b.cyl(0,.03,.462,.0054,.0054,.105,'blued',blue,0,0,H,12);
  for(const s of sides){
    bevel(b,s*.049,.023,.46,.009,.026,.019,blue,.0026);
    stud(b,s*.048,.023,.47,.0039,-s*.531);
  }
  b.cyl(0,-.0127,.452,.005,.005,.132,'blued',rim,0,0,H,14);
  bevel(b,.038,-.018,.459,.033,.015,.012,deep,.002);
  bevel(b,.048,-.018,.4656,.0056,.008,.002,0xba6e38,.00064);
  for(const x of [-.057,.057])stud(b,x,-.017,.457,.0077,.21*x);
  // Magazine strap, folded reinforcement ribs and lid handle.
  for(const x of [-.24,-.159]){
    bevel(b,x,-.066,.2238,.018,.145,.008,0x4a5138,.0027);
    stud(b,x,-.117,.22865,.0049,.471,0x90876f);
    stud(b,x,-.011,.22865,.0049,.247,0x90876f);
  }
  for(let j=0;j<3;j++)bevel(b,-.2,-.068+j*.022,.224,.057,.006,.007,0x353f2e);
  bevel(b,-.201,.042,.242,.062,.028,.006,0x6c7452,.00116);
  bevel(b,-.201,.035,.246,.046,.006,.003,0xb6ad87,.00084);
  for(const x of [-.246,-.175])
    b.cyl(x,.094,.174,.005,.006,.017,'blued',0x48523d,0,0,0,7);
  b.cyl(-.2105,.104,.174,.0053,.0053,.082,'blued',0x707158,0,0,H,10);
}
