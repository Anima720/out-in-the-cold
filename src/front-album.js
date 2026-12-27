// Chapter backgrounds never enter the personnel album.
const frames=[
  ['extraction','最后一架','矿区提升塔'],
  ['pit','地下四百三十米','坍塌区'],
  ['iron','铁马','矿区北线'],
  ['shore','断桥余火','南闸机房'],
  ['river','冰河急行','冬季便道'],
  ['ridge','最后阵地','北岸雷达站']
];
const chapters=[1,0,2,3,4,5];
const pad=n=>String(n).padStart(2,'0');
export const hasPortraits=()=>window.__PORTRAITS?.length>0;

export function filmStrip(){
  return '<div class="negative"><figure><div><img alt=""><i></i></div><figcaption></figcaption></figure></div>'+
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
  gallery.addEventListener('keydown',e=>{
    if(!['ArrowRight','ArrowLeft'].includes(e.code))return;
    e.preventDefault();e.stopPropagation();
    pick((selected+(e.code==='ArrowRight'?1:-1)+photos.length)%photos.length);
    buttons[selected].focus();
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
  function hero(i){
    if(big.dataset.key===frames[i][0])return;
    setPhoto(big,i);
    caption.innerHTML='<span>'+pad(i+1)+'　/　06</span> '+frames[i][2]+'　<i></i>';
  }
  const see=(el,i)=>{
    el.addEventListener('mouseenter',()=>hero(i));
    el.addEventListener('focus',()=>hero(i));
  };
  menu.querySelectorAll('.chap').forEach((el,i)=>{
    setPhoto(el.querySelector('img'),chapters[i]);see(el,chapters[i]);
  });
  for(const el of menu.querySelectorAll('.nav')){
    see(el,({watch:5,chap:2,log:3,set:4})[el.dataset.p]??0);
  }
  setPhoto(menu.querySelector('.watch-map img'),5);
  setPhoto(menu.querySelector('[data-panel=new] img'),0);
  hero(0);
}
