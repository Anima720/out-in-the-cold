from play import *
story=[10,11,20,0,1,2,3,30,31,40,41,4,5,6,7]
def shot(name,after=45,**kw):return dict(save=name+'.jpg',dump=name+'.json',after=after,**kw)
def chapters(keys=story+[8,90]):
 steps=[shot('menu',58)]
 for k in keys:
  steps.extend([dict(diag(ck=k,god=True),after=4),{'after':18,'expect':{'stage':'world','ck':k}},dict(diag(skip=5 if k==10 else .45),after=8),shot('ck'+str(k),45)])
 return steps
def movies():
 return [dict(diag(ck=90,step='sortie'),after=50),shot('carrier',68),dict(diag(skip=5),after=5),shot('deck',27),{'key':'Space'},shot('defend',70),diag(ck=10,step='opening'),shot('news',70),{'key':'Enter'},shot('quarry',88),diag(skip=5),shot('quarry2',26),diag(skip=4),shot('mine',35),{'key':'Space'},shot('wake',50),diag(movie='full'),shot('epilogue',125),{'key':'Space'},shot('flight',103),{'key':'Space'},shot('credits',92),{'key':'Space'},shot('outro',140),{'key':'Space'},shot('return',66)]
def mouse():
 return [shot('menu',65),{'click':[140,328]},shot('difficulty',35),{'click':[663,406]},shot('news',90),{'key':'Enter'},shot('quarry',88),{'key':'Space'},shot('wake',100),diag(skip=7),shot('mine',40),{'key':'W','down':True},{'after':25,'key':'W','down':False},{'motion':[75,-13]},shot('moved',18),{'click':[575,325],'down':True},{'after':18,'click':[575,325],'down':False},shot('shot',18),{'key':'Escape'},shot('pause',33),{'key':'P'},shot('photo',35),{'key':'S'},shot('print',63),{'key':'Escape'},shot('resume',40),{'key':'Escape'},shot('play',40)]
if __name__=='__main__':
 steps=locals()[sys.argv[2]]()
 steps.append({'after':10,'quit':True})
 sys.exit(play(sys.argv[1],steps,sys.argv[3] if len(sys.argv)>3 else '1152x648',time=320))

