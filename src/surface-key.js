// Include geometry, not Three IDs (which depend on load order). Ignore
// sub-micron differences from different engines' trig implementations.
export function geometryKey(g){
  const p=g?.attributes.position;
  if(!p||!g.attributes.color||g.morphAttributes.position||p.count<18)return null;
  let h=733;
  const stride=Math.max(1,Math.floor(p.count/127));
  for(let i=0;i<p.count;i+=stride)for(let j=0;j<3;j++)
    h=Math.imul(h^Math.round(p.array[i*3+j]*100000),16777619);
  return p.count+'.'+(h>>>0).toString(36);
}
