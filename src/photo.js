// Field camera. The only persistent output is a PNG explicitly requested
// by the player. Time, ammunition, exposure, aim and video settings belong
// to the suspended game, never to this session.
import { G,clamp } from './core.js';
import { PP } from './post.js';
import { frameCount,stops,darkroom,lensMM } from './still-lens.js';

const stocks=['原色','冷调反转片','旧彩照','余火'];
const names=['mm','distance','iris','ev','roll'];
const distance=x=>x>650?'∞':(x<10?x.toFixed(2):x.toFixed(x<100?1:0))+' m';
const format={
  mm:x=>Math.round(x)+' mm',distance,
  iris:x=>x?'f / '+stops[x]:'全景清晰',
  ev:x=>(x>0?'+':'')+x.toFixed(1)+' EV',
  roll:x=>(x>0?'+':'')+x.toFixed(1)+'°',
};
let plate=1;
function defaults(){
  return {mm:lensMM(G.camera),iris:6,distance:12,ev:0,roll:0,stock:0,
    pitch:0,yaw:0,hands:true,pick:{x:.5,y:.5}};
}
function control(name,key,min,max,step){
  return `<label><span>${name}</span><output data-value="${key}"></output>
    <input type="range" min="${min}" max="${max}" step="${step}" name="${key}" aria-label="${name}"></label>`;
}
function makePanel(place,hand){
  const ui=document.createElement('section');
  ui.className='field-print';
  ui.setAttribute('aria-label','战地摄影');
  ui.innerHTML=`
    <div class="fp-ground" aria-label="取景框"><i class="fp-reticle" hidden></i></div>
    <div class="fp-lines" hidden></div>
    <header><i></i><span>战地摄影</span><b> / </b><span class="fp-place"></span></header>
    <aside>
      <div class="fp-head"><span>镜头</span><b class="fp-res"></b><button data-do="reset">重置</button></div>
      <section class="fp-lens">
      ${control('焦距','mm',12,135,1)}
      ${control('对焦距离','distance',-3.322,10.55,.001)}
      ${control('光圈','iris',0,9,1)}
      ${control('曝光','ev',-2,2,.1)}
      ${control('倾角','roll',-18,18,.5)}
      </section>
      <div class="fp-stock"><span>胶片</span><select aria-label="胶片">${stocks.map((x,i)=>'<option value="'+i+'">'+x+'</option>').join('')}</select></div>
      <div class="fp-row"><button aria-pressed="false" data-do="grid">三分线</button>
      <button aria-pressed="true" data-do="hands" ${hand?'':'hidden'}>手持武器</button></div>
      <div class="fp-meter"><span>成像中</span><b></b></div><div class="fp-track"><i></i></div>
      <button class="fp-save" data-do="save"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 7.5h5l2-3h5l2 3h5v12h-19Z"/><circle cx="12" cy="13" r="3.5"/></svg><span>保存照片</span><kbd>S</kbd></button>
      <div class="fp-leave"><button data-do="clean"><kbd>H</kbd> 隐藏界面</button><button data-do="quit"><kbd>Esc</kbd> 返回暂停</button></div>
    </aside>
    <footer><span>单击对焦</span><i></i><span>拖动取景</span><i></i><span>滚轮变焦</span></footer>`;
  ui.querySelector('.fp-place').textContent=place;
  return ui;
}

export function openCamera(place,back,applyRes){
  const r=G.renderer,c=r.domElement,s=defaults(),lab=darkroom();
  const ui=makePanel(place,!!PP.vm.get()),find=id=>ui.querySelector(id);
  const ground=find('.fp-ground'),reticle=find('.fp-reticle'),lines=find('.fp-lines');
  const get=name=>find('[data-do="'+name+'"]');
  let count=0,redraw=true,closed=false,exporting=false,writing=false,drag=null,mark=0;
  function resize(){
    // Reclaim the display pixels normally held in reserve by adaptive
    // rendering. Restore the user's current scale when leaving the camera.
    if(PP.scene.width!==c.width||PP.scene.height!==c.height)PP.composer.setSize(c.width,c.height);
    count=0;
    find('.fp-res').textContent=c.width+' × '+c.height;
  }
  function sync(){
    for(const key of names){
      const field=find('[name='+key+']');
      field.value=key==='distance'?Math.log2(s[key]):s[key];
      field.setAttribute('aria-valuetext',format[key](s[key]));
      find('[data-value='+key+']').textContent=format[key](s[key]);
    }
    find('select').value=s.stock;
    get('hands').setAttribute('aria-pressed',String(s.hands));
  }
  function progress(){
    const max=frameCount(s.iris),done=count>=max;
    find('.fp-track i').style.transform='scaleX('+Math.min(1,count/max)+')';
    find('.fp-meter b').textContent=String(count).padStart(2,'0')+' / '+max;
    find('.fp-meter span').textContent=writing?'正在保存':done?'成像完成':'光圈采样';
    get('save').disabled=exporting||writing;
    get('save').querySelector('span').textContent=writing?'正在保存':exporting?'成像后保存':'保存照片';
    ui.dataset.ready=done?'1':'0';
  }
  function change(retrace=true){
    if(retrace)count=0;
    redraw=true;sync();progress();
  }
  function markAt(x,y){
    s.pick={x,y};
    reticle.hidden=false;reticle.style.left=x*100+'%';reticle.style.top=y*100+'%';
    clearTimeout(mark);mark=setTimeout(()=>{reticle.hidden=true;},1150);
    change();
  }
  function save(){
    if(exporting||writing)return;
    exporting=redraw=true;progress();
  }
  function download(){
    exporting=false;writing=true;progress();
    const id=String(plate++).padStart(3,'0');
    c.toBlob(blob=>{
      writing=false;
      if(blob){
        const a=document.createElement('a');
        a.download='寒冬-'+place.replace(/[^\u3400-\u9fffa-z0-9]+/gi,'-')+'-'+id+'.png';
        const url=a.href=URL.createObjectURL(blob);
        document.body.append(a);a.click();a.remove();
        setTimeout(()=>URL.revokeObjectURL(url),30000);
      }
      if(closed)return;
      progress();find('.fp-meter span').textContent=blob?'已生成 PNG':'保存失败，请重试';
    },'image/png');
  }
  function frame(){
    if(closed||document.hidden)return;
    const max=frameCount(s.iris);
    if(count>=max&&!redraw)return;
    const prev=r.getRenderTarget();
    try{
      if(count<max){
        lab.capture(r,s,count++);
        if(s.pick){
          s.pick=null;sync();reticle.textContent=distance(s.distance);
        }
      }
      lab.present(r,s);
      redraw=false;
      if(exporting&&count>=max)download();
      else progress();
    }catch(err){
      close();throw err;
    }finally{r.setRenderTarget(prev);}
  }
  function close(menu=true){
    if(closed)return;
    closed=true;
    clearTimeout(mark);
    window.removeEventListener('keydown',key,true);
    window.removeEventListener('resize',resize);
    c.removeEventListener('webglcontextrestored',resize);
    ui.remove();document.body.classList.remove('taking-photo');
    G.photo=null;
    lab.dispose();applyRes();
    if(menu)back();
  }
  function clean(){
    const hidden=ui.classList.toggle('fp-clean');
    if(hidden)document.activeElement?.blur();
  }
  function key(e){
    if(e.metaKey||e.ctrlKey||e.altKey||e.code==='F11')return;
    e.stopImmediatePropagation();
    const fn={Escape:close,KeyP:close,KeyH:clean,KeyS:save}[e.code];
    if(fn){e.preventDefault();if(!e.repeat)fn();}
  }
  function degree(name){
    const field=find('[name='+name+']');
    field.addEventListener('input',()=>{
      if(name==='distance')s.pick=null;
      s[name]=name==='distance'?2**Number(field.value):Number(field.value);
      change(name!=='ev');
    });
  }
  names.forEach(degree);
  find('select').onchange=e=>{s.stock=Number(e.target.value);change(false);};
  get('reset').onclick=()=>{Object.assign(s,defaults());change();};
  get('hands').onclick=()=>{s.hands=!s.hands;change();};
  get('grid').onclick=e=>{
    lines.hidden=!lines.hidden;
    e.currentTarget.setAttribute('aria-pressed',String(!lines.hidden));
  };
  get('save').onclick=save;get('clean').onclick=clean;get('quit').onclick=()=>close();
  ground.onpointerdown=e=>{
    if(e.button!==0||drag)return;
    ground.setPointerCapture(e.pointerId);
    drag={x:e.clientX,y:e.clientY,id:e.pointerId,pitch:s.pitch,yaw:s.yaw,moved:false};
  };
  ground.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!drag.moved&&dx*dx+dy*dy<16)return;
    drag.moved=true;
    const ratio=24/(s.mm*innerHeight);
    s.pitch=clamp(drag.pitch+dy*ratio,-.67,.67);
    s.yaw=clamp(drag.yaw+dx*ratio,-1.32,1.32);
    count=0;
    ground.classList.add('fp-moving');
  };
  ground.onpointerup=e=>{
    if(drag?.id!==e.pointerId)return;
    if(!drag.moved){
      if(ui.classList.contains('fp-clean'))clean();
      else markAt(e.clientX/innerWidth,e.clientY/innerHeight);
    }
    drag=null;ground.classList.remove('fp-moving');
  };
  ground.onlostpointercapture=()=>{drag=null;ground.classList.remove('fp-moving');};
  ground.onwheel=e=>{
    e.preventDefault();
    s.mm=clamp(Math.round(s.mm*Math.exp(-Math.sign(e.deltaY)*.112)),12,135);
    change();
  };
  document.body.classList.add('taking-photo');document.body.append(ui);
  window.addEventListener('keydown',key,true);
  window.addEventListener('resize',resize);
  c.addEventListener('webglcontextrestored',resize);
  G.photo={frame,close,settings:s,get samples(){return count;}};
  resize();change();
}
