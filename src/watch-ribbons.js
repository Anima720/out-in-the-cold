// Small fixed catalogue. The save contains only validated counts, never
// text or HTML. A single ticket can only be credited at resolveEnemy.
import {read,save} from './preferences.js';

const key='watch_ribbons_v1';
export const ribbons=[
  ['守夜人','守住前五波',s=>s.cleared>=5],
  ['铁壁','连续三波未受伤',s=>s.feats.streak>=3],
  ['神射手','亲自爆头十次',s=>s.feats.heads>=10],
  ['反攻','夺回一楼控制权',s=>s.feats.retakes>=1],
  ['破甲','摧毁两辆 BTR',s=>s.feats.armor>=2],
  ['净空','击落两架武直',s=>s.feats.air>=2],
  ['协同','支援击杀五十次',s=>s.supportKills>=50],
  ['曙光','守住最终波',s=>s.cleared===25]
];
export function combatLog(){
  return {hurt:false,clean:0,streak:0,run:0,heads:0,retakes:0,armor:0,air:0,lost:0,
    medals:0,first:0,personal:[]};
}
const stats=[['heavy','重装备',s=>s.feats.armor+s.feats.air],
  ['clean','连续无伤',s=>s.feats.streak],['heads','爆头',s=>s.feats.heads],
  ['support','支援击杀',s=>s.supportKills]];
export function serviceRecord(){
  let r;
  try{r=JSON.parse(read(key));}catch{}
  const good=n=>Number.isSafeInteger(n)&&n>=0?n:0;
  const saved={medals:good(r?.medals)&((1<<ribbons.length)-1)};
  for(const [id] of stats)saved[id]=good(r?.[id]);
  return saved;
}
export function award(s){
  const f=s.feats;if(!f)return;
  const previous=serviceRecord();
  let mask=0;
  for(let i=0;i<ribbons.length;i++)if(ribbons[i][2](s))mask|=1<<i;
  f.first|=mask&~previous.medals;f.medals|=mask;
  let changed=!!(mask&~previous.medals);
  previous.medals|=mask;
  for(const [id,label,get] of stats){
    const n=get(s);
    if(n<=previous[id])continue;
    previous[id]=n;changed=true;
    if(!f.personal.includes(label))f.personal.push(label);
  }
  if(changed)save(key,JSON.stringify(previous));
  return previous;
}
export function recordCount(){
  const {medals}=serviceRecord();
  return ribbons.filter((_,i)=>medals&(1<<i)).length;
}
