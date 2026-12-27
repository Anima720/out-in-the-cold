// Chapter backgrounds never enter the personnel album.
const frames=[
  ['pit','地下四百三十米','坍塌区'],
  ['extraction','最后一架','矿区提升塔'],
  ['iron','铁马','矿区北线'],
  ['shore','断桥余火','南闸机房'],
  ['river','冰河急行','冬季便道'],
  ['ridge','最后阵地','北岸雷达站']
];
const pad=n=>String(n).padStart(2,'0');
export const hasPortraits=()=>window.__PORTRAITS?.length>0;

export function filmStrip(){
  return '<div class="negative"><button type="button" data-step="-1" aria-label="上一张">‹</button>'+
    '<figure><div><img alt=""><i></i></div><figcaption></figcaption></figure>'+
    '<button type="button" data-step="1" aria-label="下一张">›</button></div>'+
    '<div class="plate-info" aria-live="polite"><small></small><p></p></div><div class="contact-strip">'+
    window.__PORTRAITS.map((_,i)=>'<button type="button" data-photo="'+i+'"><img alt=""><span>'+pad(i+1)+'</span></button>').join('')+'</div>';
}
function portraits(gallery){
  const photos=window.__PORTRAITS;
  const buttons=[...gallery.querySelectorAll('[data-photo]')];
  const subject=gallery.querySelector('.negative img'),caption=gallery.querySelector('figcaption');
  const info=gallery.querySelector('.plate-info');
  let selected=0;
  function pick(i){
    selected=i;
    const {title,caption:note,data}=photos[i];
    gallery.dataset.print=i%3;
    subject.alt=caption.textContent=title;
    subject.src=data;
    info.querySelector('small').textContent=pad(i+1)+'　/　'+pad(photos.length);
    info.querySelector('p').textContent=note;
    buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)));
  }
  for(const [i,b] of buttons.entries()){
    b.setAttribute('aria-label',photos[i].title);
    b.querySelector('img').src=photos[i].data;
    b.onclick=()=>pick(i);
  }
  const step=dir=>pick((selected+dir+photos.length)%photos.length);
  for(const b of gallery.querySelectorAll('[data-step]'))b.onclick=()=>step(+b.dataset.step);
  gallery.addEventListener('keydown',e=>{
    if(!['ArrowRight','ArrowLeft'].includes(e.code))return;
    e.preventDefault();e.stopPropagation();
    step(e.code==='ArrowRight'?1:-1);
    buttons[selected].focus({preventScroll:true});
  });
  pick(0);
}
export function bindAlbum(menu){
  const frame=menu.querySelector('.title-frame'),big=frame.querySelector('img');
  const caption=frame.querySelector('figcaption');
  const gallery=menu.querySelector('[data-panel=album]');
  if(gallery)portraits(gallery);
  function setPhoto(img,i){
    const [key,title]=frames[i];
    if(img.dataset.key===key)return;
    img.dataset.key=key;img.alt=title;img.src='data:image/webp;base64,'+window.__FRONT[key];
  }
  function hero(i,chapter=false){
    const label=chapter?pad(i+1)+'　/　'+pad(frames.length):'战地档案';
    if(big.dataset.key===frames[i][0]&&caption.dataset.label===label)return;
    setPhoto(big,i);
    caption.dataset.label=label;
    caption.innerHTML='<span>'+label+'</span> '+frames[i][2]+'　<i></i>';
  }
  const see=(el,i,chapter=false)=>{
    const show=()=>hero(i,chapter);
    el.addEventListener('mouseenter',show);
    el.addEventListener('focus',show);
  };
  menu.querySelectorAll('.chap').forEach((el,i)=>{
    setPhoto(el.querySelector('img'),i);see(el,i,true);
  });
  for(const el of menu.querySelectorAll('.nav')){
    see(el,({watch:5,chap:2,log:3,set:4})[el.dataset.p]??1);
  }
  setPhoto(menu.querySelector('.watch-map img'),5);
  setPhoto(menu.querySelector('[data-panel=new] img'),1);
  hero(1);
}
