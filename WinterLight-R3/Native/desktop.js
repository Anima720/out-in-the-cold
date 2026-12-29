// OSR has no visible native popup window and synthetic keyboard events have
// no default browser action. Reproduce only uncancelled form controls here.
// Mission shortcuts, modal focus traps and the original buttons run first.
// A hidden OSR webContents remembers activeElement, but Chromium suppresses
// focus/blur listeners while its native window is inactive. Preserve the real
// tab order and send exactly the two missing transitions for programmatic focus.
const nativeFocus=HTMLElement.prototype.focus;
HTMLElement.prototype.focus=function(options){
 const before=document.activeElement;
 if(document.hasFocus()||before===this)return nativeFocus.call(this,options);
 let fired=false;
 const marker=()=>{fired=true};
 this.addEventListener('focus',marker,true);
 try{nativeFocus.call(this,options)}finally{this.removeEventListener('focus',marker,true)}
 if(fired||document.activeElement!==this)return;
 if(before&&before!==document.body){
  before.dispatchEvent(new FocusEvent('blur',{relatedTarget:this}));
  before.dispatchEvent(new FocusEvent('focusout',{bubbles:true,relatedTarget:this}));
 }
 if(document.activeElement===this){
  this.dispatchEvent(new FocusEvent('focus',{relatedTarget:before}));
  this.dispatchEvent(new FocusEvent('focusin',{bubbles:true,relatedTarget:before}));
 }
};
let list=null,field=null;
function dismiss(focus=false){
 if(!list)return;
 const old=field;
 list.remove();list=field=null;
 old.setAttribute('aria-expanded','false');
 if(focus&&old.isConnected)old.focus({preventScroll:true});
}
function value(el,index){
 const prev=el.selectedIndex;
 el.selectedIndex=Math.max(0,Math.min(el.options.length-1,index));
 if(prev!==el.selectedIndex){
  el.dispatchEvent(new Event('input',{bubbles:true}));
  el.dispatchEvent(new Event('change',{bubbles:true}));
 }
}
function choose(el){
 if(list&&el===field){dismiss(true);return}
 dismiss();
 field=el;
 const r=el.getBoundingClientRect();
 list=document.createElement('div');
 list.className='wl-stocks';
 list.setAttribute('role','listbox');list.setAttribute('aria-label',el.getAttribute('aria-label'));
 list.style.cssText='position:fixed;box-sizing:border-box;z-index:2147483645;display:flex;flex-direction:column;gap:2px;padding:4px;border:1px solid #7d948c;background:#111e24;box-shadow:0 12px 28px #0008;pointer-events:auto;overflow:auto;max-height:70vh;';
 list.style.width=Math.min(innerWidth-10,Math.max(145,r.width))+'px';
 list.style.left=Math.max(5,Math.min(innerWidth-parseFloat(list.style.width)-5,r.left))+'px';
 const use=i=>{value(el,i);dismiss(true)};
 for(const opt of el.options){
  const b=document.createElement('button');
  b.type='button';b.setAttribute('role','option');b.textContent=opt.textContent;
  b.setAttribute('aria-selected',String(opt.selected));
  const base=opt.selected?'#396258':'transparent';
  b.style.cssText='text-align:left;padding:7px 12px;font:600 14px "Microsoft YaHei UI",sans-serif;color:#e2ede7;line-height:20px;cursor:pointer;letter-spacing:.04em;border:0;background:'+base;
  b.onmouseenter=()=>b.style.background='#476c64';b.onmouseleave=()=>b.style.background=base;
  b.onfocus=()=>b.style.outline='1px solid #b7d9c5';b.onblur=()=>b.style.outline='none';
  b.onclick=()=>use(opt.index);list.append(b);
 }
 // In photography mode the UI hides every body child except the view and
 // the photography panel. Keep the drop-down inside the same focus layer.
 (el.closest('.field-print') || document.body).append(list);
 el.setAttribute('aria-expanded','true');
 list.style.top=Math.max(4,Math.min(innerHeight-list.offsetHeight-5,r.bottom+3+list.offsetHeight<innerHeight?r.bottom+3:r.top-list.offsetHeight-3))+'px';
 list.children[el.selectedIndex]?.focus({preventScroll:true});
}
window.addEventListener('mousedown',e=>{
 if(e.target instanceof HTMLSelectElement&&e.button===0){e.preventDefault();choose(e.target)}
 else if(list&&!list.contains(e.target))dismiss();
},true);
window.addEventListener('resize',()=>dismiss());
window.addEventListener('blur',()=>dismiss());
window.addEventListener('keydown',e=>{
 if(!list)return;
 if(!list.isConnected||!field.isConnected){dismiss();return}
 const index=Array.from(list.children).indexOf(document.activeElement);
 const key=e.code;
 if(key==='Escape'||key==='Tab')dismiss(true);
 else if(key==='ArrowDown'||key==='ArrowUp'||key==='Home'||key==='End'){
  const n=list.children.length;
  list.children[key==='Home'?0:key==='End'?n-1:(index+(key==='ArrowUp'?-1:1)+n)%n].focus();
 }else if(key==='Enter'||key==='NumpadEnter'||key==='Space')list.children[index]?.click();
 else dismiss();
 e.preventDefault();e.stopImmediatePropagation();
},true);
export function defaults(tgt,ev){
 const code=ev.code;
 if(ev.altKey||ev.ctrlKey||ev.metaKey)return;
 if(code==='Tab'){
  const root=document.querySelector('.field-print')||document.querySelector('dialog[open]')||document;
  const a=Array.from(root.querySelectorAll('button,summary,input,select,a[href],[tabindex]')).filter(o=>{
   if(o.disabled||o.tabIndex<0||!o.getClientRects().length||o.closest('[inert],[hidden]'))return false;
   const s=getComputedStyle(o);return s.visibility==='visible'&&s.pointerEvents!=='none';
  });
  const p=a.indexOf(tgt);
  const next=(p<0?(ev.shiftKey?a.length-1:0):(p+(ev.shiftKey?-1:1)+a.length)%a.length);
  a[next]?.focus();return;
 }
 const select=code==='Enter'||code==='NumpadEnter'||code==='Space';
 if(!ev.repeat&&select&&(tgt.tagName==='BUTTON'||tgt.tagName==='SUMMARY'||tgt.tagName==='A')){tgt.click();return}
 if(tgt.tagName==='SELECT'){
  if(select&&!ev.repeat)choose(tgt);
  else if(code==='ArrowDown'||code==='ArrowUp')value(tgt,tgt.selectedIndex+(code==='ArrowUp'?-1:1));
  return;
 }
 if(tgt.tagName==='INPUT'&&tgt.type==='range'&&!tgt.disabled){
  const before=tgt.value;
  if(code==='ArrowUp'||code==='ArrowRight')tgt.stepUp();
  else if(code==='ArrowDown'||code==='ArrowLeft')tgt.stepDown();
  else if(code==='Home')tgt.value=tgt.min;
  else if(code==='End')tgt.value=tgt.max;
  if(before!==tgt.value){
   tgt.dispatchEvent(new Event('input',{bubbles:true}));
   tgt.dispatchEvent(new Event('change',{bubbles:true}));
  }
 }
}

