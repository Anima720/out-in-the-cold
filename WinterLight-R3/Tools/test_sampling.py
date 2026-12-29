"""A changing simulation with no physical draw calls is not a rendering measurement."""
from bench import *
def rec(ids):
 return {'drawn':max(ids)-min(ids)+1,'rows':[[0]*7+[q] for q in ids]}
def check():
 assert 'draw_stats' in globals(),'No rendered-frame continuity check'
 # Slow but actually rendered. Do not discard a slow sample.
 a=rec([30,31,32,33,34,35])
 for row in a['rows']:row[0]=120.
 assert draw_stats(a)['complete']
 b=rec([0]*203)
 assert not draw_stats(b)['complete']
 assert draw_stats(b)['missed']==202
 c=rec(list(range(55))+[55]*109+list(range(56,112)))
 assert not draw_stats(c)['complete']
 assert draw_stats(c)['repeated']==108
 a['drawn']=0
 assert not draw_stats(a)['complete']
 for key,n in [('pine_R2S',5),('pine_R3S',1)]:
  p=QA/'SpruceLab/QA'/key/'samples.jsonl'
  if p.is_file():
   assert sum(draw_stats(json.loads(s))['complete'] for s in p.read_text('utf8').splitlines())==n
 print('PASS rendered frames counted separately from updates, occluded samples flagged')
if __name__=='__main__':check()
