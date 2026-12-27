// Axes used by the third-person skeleton and loose weapons: W0 as origin,
// +Y toward the muzzle, -Z up, +X toward the shooter's left. Source limits
// (mm) are measured in view-model space including the magazine and controls.
//    muzzle  rear   length  widthScale heightScale  left right top bottom
const fit = {
  m4:     [570,444,.85,.94,.87,34,44,82,243],
  ak:     [680,461,.85,.94,.86,31,55,77,229],
  ak12:   [680,461,.85,.94,.86,35,55,90,229],
  smg:    [439,440,.63,.94,.84,31,55,77,229],
  mp5:    [310,190,.50,1,1,71,29,66,226],
  svd:    [920,461,1.17,.96,.92,46,55,152,141],
  saiga:  [620,461,.97,.96,.92,31,55,77,167],
  pkm:    [746,452,1.13,.96,.95,46,72,73,178],
  pistol: [134,66,.20,1,.95,21,20,47,146],
  rpg:    [910,170,1,1,1,77,54,73,135]
};
const sights={reddot:[18,26],holo:[33,22],x2:[25,28]};
const rail={
  m4:[32.5,84,-12],ak12:[61.6,105,31],ak:[74,109,30],smg:[74,109,0],saiga:[74,109,30]
};
// References to the actual grip cores and fore-ends in the source model.
// A palm on a fitted under-barrel unit is lower, ahead of its trigger guard.
const hands={
  m4:[.143,.088,.213,.034,.072],ak:[.132,.082,.224,.032,.070],
  ak12:[.132,.082,.222,.033,.080],smg:[.132,.082,.181,.032,.070],
  saiga:[.132,.082,.212,.034,.070],svd:[.132,.082,.251,.030,.115],
  pkm:[.132,.082,.203,.041,.066],rpg:[.038,.083,.195,.080,.068],
  pistol:[.04,.061,0,0,.046],mp5:[.064,.078,.155,.026,.047]
};
const memo=new Map();
export function armBounds(key,att){
  if(!Object.hasOwn(fit,key))key='ak';
  const mount=rail[key], optic=mount&&Object.hasOwn(sights,att?.optic)?att.optic:null;
  const under=(key==='ak'||key==='ak12'||key==='m4')&&
    (att?.under==='gl'||att?.under==='shotgun')?
    (att.under==='gl'&&key!=='m4'?'gp':att.under):null;
  const id=key+'_'+(optic||'iron')+'_'+(under||'');
  let b=memo.get(id);
  if(b)return b;
  const [mz,rear,length,sx,sy,l,r,t,d]=fit[key], sz=length*1000/(mz+rear);
  const pivot=rear*.001*sz, oy=key==='pistol'?.058:0, ox=key==='rpg'?.06:0;
  const bracket=!!optic&&key!=='m4'&&key!=='ak12';
  const up=oy+.001*sy*Math.max(t,optic?mount[1]+sights[optic][1]:0);
  const down=d*.001*sy-oy;
  const left=Math.max(l,bracket?46:0,under==='gp'?33:0)*sx*.001;
  const low=key==='rpg'?pivot-.433*sz:key==='pistol'?pivot-.089*sz:0;
  const [rz,ry,lz,ly,sight]=hands[key];
  const front=under?(key==='m4'?.237:.28):lz;
  b={id,key,length,low,high:length,
    grip:pivot-rz*sz,gripDrop:ry*sy-oy,lead:pivot+front*sz,
    leadDrop:(under?(under==='shotgun'?.076:.08):ly)*sy-oy,
    sightY:oy+(optic?mount[1]*.001:sight)*sy,
    left,right:r*sx*.001,up,down,
    sx,sy,sz,pivot,oy,ox,optic,under,bracket,
    opticY:optic?mount[1]*.001:0,opticZ:optic?mount[2]*.001:0,
    riser:optic?Math.max(.002,(mount[1]-sights[optic][0]-mount[0])*.001):0,
    opticBase:optic?(mount[1]-sights[optic][0])*.001:0,
    railZ:key==='m4'?-.245:-.30};
  memo.set(id,b);return b;
}
