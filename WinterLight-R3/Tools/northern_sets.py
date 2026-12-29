"""New authoring layer for the existing landscape. All distances in metres.
All random placement uses private seeds, never the game's encounter stream.
"""
from alpine_mesh import *

rust=0x8d4c32
iron=0x424544
bright=0x919898
green=0x485950
ochre=0xf19836
coal=0x282726
snow=0xe4eff7
brick=0xa94732
ice=0xa3c8d9

def porcelain(m,x,y,z):
 m.rod((x,y,z),(x,y+.28,z),.031,iron,n=5)
 for j in range(3):
  h=y+.056*j+.062
  m.rod((x,h,z),(x,h+.043,z),.089,0x90a799,GLASS,6,end=.052)

def track_grade(x,z):
 return max(-.016,min(.30,(2.7-abs(x))/3)) if abs(x)<=2.8 else -.004
def railbed(which,ties=10):
 # Author a rack of ten sleepers. Actual slots are aligned to the original
 # chunk's first sleeper by the runtime, including the two gorge approaches.
 m=Mesh(4002+which);r=m.rng;length=ties*.65
 for side in (-1,1):
  x=.76*side
  m.box((x,.429,-.5*length),(.094,.038,length-.001),0xa5a4a0,TRACK,bevel=.009)
  m.box((x,.372,-.5*length),(.164,.019,length-.001),0x633d2d,STEEL)
  for j in range(ties):
   z=-(.3+j*.65)
   m.box((x,.38,z),(.315,.026,.176),r.choice([0x725147,0x5a4539,0x533e33]),STEEL)
   for sign in (-1,1):
    ox=x+sign*.118
    m.rod((ox,.392,z),(ox,.416,z),.033,0x685448,STEEL,n=6)
    m.box((ox-.041*sign,.403,z),(.042,.018,.098),iron,STEEL)
   if r.random()>.23:
    m.snow((side*r.uniform(1.08,1.305),.353,z),(.18,.043,r.uniform(.075,.165)),n=7)
  for j in range(round(ties*4.2)):
   x0=r.uniform(1.45,2.81)
   y0=min(.291,(2.7-x0)/3) if x0<2.7 else -.002
   w=r.uniform(.043,.151)
   m.stone((side*x0,y0-.008,-r.uniform(.163,length-.163)),(w,w*.67,w*r.uniform(.59,1.09)),r.choice([0x625145,0x756459,0x413d38,0x75695b,0xa1998c]),n=5)
  for j in range(round(ties*.545)):
   x0=r.uniform(2.23,2.945)
   ext=min(length*.43,r.uniform(.476,1.38))
   m.dune((side*x0,-.006,-r.uniform(ext,length-ext)),(r.uniform(.314,.712),r.uniform(.034,.091),ext),track_grade,n=10,rough=.35)
  for j in range(round(ties*.51)):
   x0=r.uniform(3.06,5.36)
   m.weeds((side*x0,0,-r.uniform(.23,length-.23)),r.uniform(.15,.34),r.randrange(4,10))
 m.write(('way'+str(which)) if ties==10 else ('joint'+str(ties)))

def track_verge(which):
 m=Mesh(17885+which);r=m.rng
 # Recessed line equipment on the outer shoulder. No new solid objects in
 # the travel or boarding lanes. Open triangular frames catch snow on top.
 for side in (-1,1):
  for n in range(3):
   x=side*(5.94+r.uniform(-.3,.12));z=-r.uniform(1,23)
   y=.064
   m.snow((x,y,z),(.65,r.uniform(.196,.38),1.53),n=14)
   for j in range(5):
    m.weeds((x+side*r.uniform(-.5,.23),y+.076,z+r.uniform(-1.,1.)),r.uniform(.32,.87),r.randrange(7,12))
  for j in [1,2,3]:
   x=side*(6.52+.045*r.random());z=-j*7.8+side*.55
   m.rod((x,-.04,z),(x,1.48,z),.032,brick,PAINT,7,end=.029)
   for y in [1.19,1.38]:
    m.rod((x,y,z),(x,y+.087,z),.033,0xd7d8c8,PAINT,7)
   m.rod((x,1.48,z),(x,1.55,z),.036,snow,DRIFT,7,end=.01)
 side=1 if which==0 else -1
 x=side*8.9;z=-7.4
 if which==0:
  # Railway aspect lamp, shields, service ladder and inspection platform.
  m.box((x,.19,z),(.92,.82,.98),0x969a96,CONCRETE,bevel=.052)
  m.rod((x,.5,z),(x,4.86,z),.104,0x909394,STEEL,10,end=.085)
  for h in [.54,1.67,3.1,4.1]:
   m.rod((x,h,z),(x,h+.081,z),.128,iron,STEEL,n=8)
  for side2 in (-1,1):
   xx=x+side2*.206
   m.rod((xx,.53,z-.28),(xx,3.85,z-.28),.019,iron,n=5)
   m.bar((xx,.5,z-.28),(xx,.34,z-.28),.06,.05,iron)
  for n in range(13):
   m.rod((x-.223,.77+.245*n,z-.28),(x+.223,.77+.245*n,z-.28),.017,bright,n=5)
  for y in (1.03,2.37,3.41):
   m.bar((x,y,z-.31),(x,y,z),.046,.057,iron)
  m.box((x,4.42,z+.05),(.59,1.26,.22),0x212527,PAINT,bevel=.087)
  for j,color in enumerate([0x271713,0xff9521,0x172320]):
   y=4.03+j*.397
   m.rod((x,y,z+.119),(x,y,z+.25),.168,coal,STEEL,12,end=.149)
   m.rod((x,y,z+.25),(x,y,z+.255),.118,color,BULB if j==1 else GLASS,14)
   m.box((x,y+.163,z+.319),(.338,.03,.373),iron,PAINT,bevel=.009)
   m.snow((x,y+.181,z+.32),(.19,.044,.21),n=8)
  m.snow((x,5.03,z+.055),(.341,.128,.222),n=9)
  m.box((x,2.67,z+.125),(.44,.52,.082),0xc0baa4,PAINT)
  for dx in (-.084,.061):
   m.box((x+dx,2.67,z+.172),(.04,.29,.017),0x172020,PAINT)
 else:
  m.box((-10.32,.58,-14.38),(.978,1.24,.66),0x67776d,PAINT,bevel=.035)
  m.box((-10.32,1.23,-14.38),(1.054,.065,.707),iron,PAINT)
  m.snow((-10.32,1.256,-14.38),(.672,.175,.532))
  for j in range(5):
   m.box((-9.82,.89+j*.048,-14.37),(.05,.027,.48),0x262c31)
  m.catenary((-9.81,.31,-14.63),(-9.195,.01,-15.2),.035,.11,coal,6)
 m.write('bank'+str(which))

def iron_portal(m,x,y,z,width,height,depth=.106,paint=0x60605c):
 for side in [-1,1]:
  m.box((x+side*width/2,y+height/2,z),(.09,height,depth),paint,PAINT,bevel=.008)
  m.bar((x+side*width/2,y+.67*height,z),(x+side*width*.26,y+height,z),.062,.058,iron)
 m.box((x,y+height,z),(width+.13,.118,depth),paint,PAINT,bevel=.012)
def mine_wall(which):
 # Ten metres, two real timber frames. Brackets are seated in the posts
 # with the whole doorway to the dispatch room reserved separately.
 m=Mesh(306+which);r=m.rng
 for side in [-1,1]:
  x=side*3.25;front=side*3.103
  for z in [-2,-7]:
   m.box((x,.287,z),(.301,.53,.306),0x372e28,STEEL,bevel=.012)
   for y in (.155,.51,2.405,3.484,4.122):
    m.box((x,y,z),(.316,.093,.307),0x675649 if y>.2 else 0x43342d,STEEL,bevel=.012)
    for dz in (-.076,.076):
     m.rod((side*3.108,y,z+dz),(side*3.065,y,z+dz),.026,0xa09783,STEEL,6)
   m.box((side*3.094,3.427,z),(.055,.652,.122),iron,STEEL)
   m.box((side*2.728,4.198,z),(.25,.05,.307),iron)
   m.bar((side*3.084,3.371,z+.098),(side*2.418,4.178,z+.098),.070,.052,0x403635)
   m.box((side*2.084,4.323,z),(.109,.32,.362),0x705246)
   m.box((side*2.084,4.159,z),(.238,.042,.344),iron)
   for t in (-1,1):m.rod((side*2.084,4.178,z+t*.096),(side*2.084,4.121,z+t*.096),.041,bright,n=6)
  for j in range(14):
   z=-r.random()*10
   x0=side*r.uniform(2.86,3.42)
   w=r.uniform(.107,.305);h=r.uniform(.078,.232)
   if side<0 and min(abs(z+q) for q in (2.27,3.37,5.97,8.27))<.346:x0=min(-3.208,x0)
   m.stone((x0,.019,z),(w,h,r.uniform(.138,.346)),r.choice([0x473831,0x544a40,0x55483b,0x4a4039]),n=r.choice((7,8,10)))
   for k in range(4):
    a=r.uniform(.036,.104)
    m.stone((x0-side*w*r.uniform(.36,1.51),.013,z+r.uniform(-.23,.23)),(a,a*r.uniform(.39,.71),a*.935),r.choice([0x584838,0x634839,0x726353,0x413c35]),n=5)
  for j in range(28):
   x0=side*r.uniform(.98,3.23);z=-r.random()*10;w=r.uniform(.015,.104)
   m.stone((x0,.017,z),(w*.77,w*.646,w*1.25),r.choice([0x6a6256,0x503b30,0x706351,0x413930]),n=4)
 m.write('timber'+str(which))
 return m
def ground_contact(frames):
 # Project the lower lip of each loose stone and timber socket onto the bed.
 # The authored map includes all eight frames. Do not wrap it across the
 # office, landing or ends. Only one byte per texel is needed on the GPU.
 from PIL import Image, ImageDraw
 from scipy.ndimage import gaussian_filter
 w,h=256,4096
 shape=Image.new('L',(w*2,h*2))
 draw=ImageDraw.Draw(shape)
 for tile in (0,1,2,3,4,7,8,9):
  m=frames[tile%2]
  points=np.asarray(m.pos)
  ix=np.asarray(m.index).reshape(-1,3)
  base=ix[points[ix,1].min(axis=1)<.031]
  for tri in points[base]:
   draw.polygon([((4+x)*64,(2+10*tile-z)*80) for x,y,z in tri],255)
 hit=np.asarray(shape.resize((w,h),Image.Resampling.BOX),np.float32)
 near=gaussian_filter(hit,(1.33,1.07),mode='constant')
 falloff=gaussian_filter(hit,(4.18,3.35),mode='constant')
 ao=np.minimum(255,hit*.49+near*.48+falloff*.59).astype('u1')
 (TEMP/'shadow_mine.dat').write_bytes(pack('<II',w,h)+ao.tobytes())
def utility_lines():
 # The roof lines run across the office opening without floating clamps.
 # Continuous wall brackets end above the hoist rather than in mid-air.
 m=Mesh(795)
 for j,x in enumerate([1.427,1.66]):
  y=4.017+j*.017
  m.rod((x,y,2.01),(x,y,-97),[.121,.072][j],[0x654940,0x62706b][j],PAINT,10)
  m.rod((x,y,-97),(x,4.53,-97),[.121,.072][j],[0x654940,0x62706b][j],PAINT,10)
  for z in range(-2,-98,-5):
   m.box((x,4.27,z),(.053,.467,.074),iron)
   m.rod((x,y,z+.05),(x,y,z-.05),[.151,.104][j],bright,STEEL,10)
   for side in (-1,1):m.rod((x,y,z+side*.116),(x,y,z+side*.17),[.125,.076][j],ochre,PAINT,10)
 for j in range(3):
  x=1.95+.077*j
  for z in range(-2,-97,-5):
   if z in [-52,-57,-62,-67]:
    m.rod((x,4.116,z),(x,4.55,z),.022,iron,n=6)
   m.catenary((x,4.12,z),(x,4.12,z-5),.012+.003*j,.17+j*.102,[0x191b1f,0x503326,0x222323][j],8)
 m.write('mine_lines')
def mine_panel():
 m=Mesh(219)
 z=0.
 m.box((3.005,1.802,z),(.212,.628,.461),0x373a35,PAINT,bevel=.021)
 m.box((2.879,1.805,z),(.057,.57,.422),0x878777,PAINT,bevel=.014)
 m.box((2.843,1.881,z),(.036,.159,.282),0x1f2120,STEEL,bevel=.008)
 for idx,c in enumerate([0xb33b29,0x6ecd95,0x766952]):
  m.rod((2.843,1.886,z+(idx-1)*.088),(2.817,1.886,z+(idx-1)*.088),.024,c,BULB if idx==1 else GLASS,8)
 m.box((2.833,1.671,z),(.039,.077,.242),0xe39936,PAINT)
 for d in [-.105,.105]:
  m.rod((3.015,2.119,z+d),(3.015,3.385,z+d),.017,0x252321,RUBBER,6,caps=False)
  m.bar((3.01,3.38,z+d),(3.19,3.53,z+d),.039,.046,iron)
 m.write('service_panel')
def mine_run(ties=10):
 m=Mesh(331);r=m.rng
 for side in [-1,1]:
  for j in range(ties):
   x=side*.62;z=-j*.9
   m.box((x,.082,z),(.296,.016,.166),0x635044)
   m.rod((x-.096*side,.087,z),(x-.096*side,.11,z),.026,0x695949,n=5)
   if r.random()>.4:m.stone((x-.4*side,.022,z-.48),(.05,.06,.108),0x726f66,n=4)
  length=9 if ties==10 else 7.
  m.box((side*.62,.08,.07-.5*length),(.119,.038,length-.01),0x6a4837,STEEL)
  z=-4.186
  m.box((side*.663,.112,z),(.034,.054,.336),0x755846,STEEL)
  for dz in (-.1,0,.1):m.rod((side*.67,.113,z+dz),(side*.696,.113,z+dz),.021,bright,STEEL,6)
 m.write('mine_rail' if ties==10 else 'mine_rail_end')
if __name__=='__main__':
 frames=[]
 for i in [0,1]:
  railbed(i);track_verge(i);frames.append(mine_wall(i))
 ground_contact(frames)
 for k in [1,3]:railbed(k+3,k)
 utility_lines();mine_panel();mine_run();mine_run(8)
