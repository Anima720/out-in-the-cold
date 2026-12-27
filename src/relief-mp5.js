// Third-person MP5 with a retracted stock. Local +Y is the bore axis
// from the butt pad to the muzzle. Profile coordinates are millimetres.
import {THREE as T} from './core.js';
import {mat4} from './geom.js';

export function makeMP5(b){
  const black=0x171c20,poly=0x333936,steel=0x485258,iron=0x30363b,edge=0x69747b;
  // Retracted twin rails, stock pad and stamped receiver.
  b.panel([[0,-22],[19,-23],[27,21],[19,93],[3,93]],.044,black);
  b.box(0,.032,.001,.055,.033,.068,iron,0,.004);
  b.rod(.152,-.009,.021,.218,steel);
  b.box(0,.158,.011,.042,.229,.048,iron,0,.004);
  for(const s of [-1,1]){
    b.box(.024*s,.097,.005,.007,.169,.013,steel);
    b.box(.025*s,.105,-.004,.005,.151,.004,edge);
    b.box(.021*s,.164,.024,.006,.178,.011,black);
    b.box(.023*s,.102,.038,.004,.036,.006,0xb4b8ad);
    b.box(.023*s,.125,.038,.004,.005,.006,0xdf5538);
  }
  b.box(-.022,.206,-.005,.004,.067,.024,black);
  b.box(-.024,.207,-.006,.002,.057,.013,edge);
  // Pistol grip, trigger, open guard and fire selector.
  b.panel([[101,23],[169,25],[151,67],[137,129],[98,129],[95,118],[112,65]],.036,poly);
  b.box(0,.117,.127,.04,.052,.009,black);
  b.box(0,.173,.068,.019,.064,.007,iron);
  b.box(0,.203,.051,.019,.008,.036,iron,-.14);
  b.box(0,.167,.048,.008,.006,.023,black,.22);
  b.box(.023,.112,.049,.011,.038,.009,steel,.28);
  // Slim curved box magazine, seam and steel floor plate.
  b.box(0,.238,.043,.042,.066,.064,iron,-.071,.003);
  b.panel([[218,61],[257,61],[266,117],[278,159],[296,204],
    [253,219],[235,175],[223,129]],.029,steel);
  for(const s of [-1,1]){
    b.panel([[233,79],[244,79],[253,127],[264,164],[279,205],
      [270,208],[254,168],[243,130]],.002,iron,s*.015);
  }
  b.box(0,.275,.213,.034,.051,.009,black,-.34);
  // Tapered polymer fore-end, cocking tube and side handle.
  b.rod(.352,-.022,.011,.187,iron);
  b.panel([[270,-9],[414,-9],[426,22],[417,37],[270,51]],.054,poly);
  for(const s of [-1,1])for(let i=0;i<7;i++)
    b.box(s*.027,.296+.016*i,.013,.003,.005,.027,black);
  b.box(.037,.308,-.022,.062,.014,.012,iron);
  b.box(.059,.307,-.022,.024,.023,.018,black,0,.003);
  // Rotary dioptre, hooded front post and short three-lug muzzle.
  b.box(0,.072,-.033,.031,.051,.012,steel);
  b.add(new T.CylinderGeometry(.016,.019,.021,10),iron,mat4(0,.074,-.047,1.26));
  b.rod(.452,0,.012,.096,iron);
  b.rod(.435,0,.019,.023,black);
  b.box(0,.434,-.022,.018,.018,.033,steel);
  b.add(new T.TorusGeometry(.015,.0035,6,18),steel,mat4(0,.434,-.047,Math.PI/2));
  b.box(0,.434,-.04,.003,.004,.013,black);
  b.rod(.471,0,.016,.011,steel,0,.016,6);
  b.rod(.49,0,.013,.019,black);
  b.rod(.5,0,.008,.001,0x07090b);
  const geo=b.done();geo.name='MP5';return geo;
}
