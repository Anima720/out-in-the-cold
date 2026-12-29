"""Validate both key/label pairs and the corner status panels at laptop window sizes."""
from qa_browser import game,frame
import json
sizes=[(640,360),(720,405),(800,450),(854,480),(960,540),(1024,768),(1080,607),(1152,648),(1280,720),(1366,768),(1600,900),(1920,1080),(2560,1440)]
measure="""()=>{
 const get=s=>document.querySelector('.watch-status '+s),row=get('.watch-command');
 const rect=o=>{const r=o.getBoundingClientRect();return [r.x,r.y,r.right,r.bottom].map(n=>Math.round(n))};
 const boxes=['.watch-wallet','.watch-wave','.watch-quick','.watch-break','.watch-border']
     .map(x=>[x.slice(7),get(x)]).filter(([k,o])=>o.offsetWidth).map(([k,o])=>[k,rect(o)]);
 for(const name of ['ammo','compass','minimap']){
  const el=document.querySelector('#ui .'+name);
  if(el&&el.offsetWidth)boxes.push([name,rect(el)]);
 }
 const keys=Array.from(row.children,x=>[x.textContent,rect(x)]);
 const errors=[];
 const [l,t,r,b]=rect(row);
 if(keys.length!==2||keys[0][0]!=='B 整备'||keys[1][0]!=='Tab 支援')errors.push('labels');
 else if(keys[0][1][0]<l||keys[1][1][2]>r||keys[0][1][2]>keys[1][1][0]-2||
   Math.abs(keys[0][1][1]-keys[1][1][1])>1||b-t>parseFloat(getComputedStyle(row).fontSize)*2.05)errors.push('row');
 for(let i=0;i<boxes.length;i++){
  let [id,[x,y,u,v]]=boxes[i];
  if(x<0||u>innerWidth||y<0||v>innerHeight)errors.push('edge '+id);
  for(let j=0;j<i;j++){
   let [k,[a,b,c,d]]=boxes[j];
   if(Math.min(u,c)>Math.max(x,a)+1&&Math.min(v,d)>Math.max(y,b)+1)errors.push(id+' v '+k);
  }
 }
 for(const item of ['.watch-command','.watch-next','.watch-money','.watch-armor','.watch-count']){
  const el=get(item);if(el.scrollWidth>el.clientWidth+1)errors.push('text '+item);
 }
 return {errors,keys,boxes,font:getComputedStyle(row).fontSize};
}"""
with game(*sizes[0],'q=medium&god=1&adaptive=0') as (pg,ev):
 ev('__begin(90)');frame(pg,5);ev('__sim(.35,.025)')
 rows={};bad=[]
 for key,order in [('prep',sizes),('last',reversed(sizes))]:
  if key=='last':
   ev("""{const s=__G.survival;s.cleared=s.wave=24;s.plan=window.winterStressPlan(25);s.timer=0;__sim(.25,.025)}""")
  for w,h in order:
   pg.set_viewport_size(dict(width=w,height=h))
   pg.wait_for_function('innerWidth==%s&&innerHeight==%s'%(w,h))
   frame(pg,5);ev('__sim(.025,.025)');frame(pg,4)
   row=ev(measure);name=key+str(w)
   rows[name]=row
   issues=row['errors']
   assert not ev('window.__errors')
   print('ISSUE' if issues else 'PASS',name,issues,flush=True)
   if issues:bad.append(name)
   if issues or w in (640,1280,1920):pg.screenshot(path=name+'.jpg')
 (pg.folder/'watch.json').write_text(json.dumps(rows,indent=2,ensure_ascii=False),'utf8')
 assert not bad,bad
