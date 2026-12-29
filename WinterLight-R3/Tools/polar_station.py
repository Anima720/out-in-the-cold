"""Weather and service hardware for the relay and post 14. Bake with northern_sets.
The station radio links, snow load and crossarm positions use the original layout.
A separate fixed random stream keeps them constant across restarts and difficulties.
"""
from northern_sets import *

def elevation(x,z):
 # See station.js ground5. At the pole bases the authored terrain is never deformed.
 k=smooth(0,16,sqrt(max(abs(x)-33,0)**2+max(-z-33,0)**2+max(z-30,0)**2))
 north=16*smooth(40,115,-z)
 gully=7*exp(-((x-4)/8)**2)*smooth(36,80,-z)
 sides=8*smooth(42,110,abs(x))*(1-.4*smooth(0,60,z))
 drift=1.3*sin(x*.07)*cos(z*.05)+.7*sin(x*.19+z*.13)+.3*sin(x*.41-z*.37)
 return k*(north-gully+sides-6*smooth(36,110,z)+drift)

def terrain(x,z):
 # Same diagonal as PlaneGeometry: (i,j+1) -- (i+1,j).
 step=560/180
 a,b=floor(x/step),floor(z/step)
 u,v=x/step-a,z/step-b
 def h(i,j):return elevation(step*(a+i),step*(b+j))-.01
 if u+v<=1:return (1-u-v)*h(0,0)+u*h(1,0)+v*h(0,1)
 return (u+v-1)*h(1,1)+(1-u)*h(0,1)+(1-v)*h(1,0)

def willow(m,x,y,z,h=1.):
 r=m.rng
 for i in range(6):
  a=tau*(i+r.random())/6
  d=h*(.28+.71*r.random())
  stem=(x+.07*cos(a),y-.142,z+.07*sin(a))
  split=plus(stem,(.27*cos(a)*h,.53*d,.27*sin(a)*h))
  colour=r.choice((0x68412b,0x493226,0x844930))
  m.rod(stem,split,.016*h,colour,WOOD,4,end=.012*h,caps=False)
  for j in [-1,1]:
   t=a+.405*j
   end=plus(split,(cos(t)*.255*h,(.35+.49*r.random())*d,sin(t)*.255*h))
   m.rod(split,end,.012*h,colour,WOOD,4,end=.003*h,caps=False)
   bud=mix(split,end,.63)
   m.rod(bud,plus(bud,(cos(t-j)*.091*h,.142*d,sin(t-j)*.091*h)),.007*h,0x785035,WOOD,3,end=.003,caps=False)
   if r.random()>.54:m.rod(mix(split,end,.71),end,.009*h,snow,DRIFT,3,end=.004*h,caps=False)

def marker(m,x,y,z,h=1.,s=1):
 # Birch snow markers with a reflective sleeve. Narrow enough to leave lanes clear.
 tilt=.029*s
 p=lambda a:(x+tilt*a,y+a*h,z)
 m.rod(p(-.21),p(1),.029,0x7f4e33,WOOD,7,end=.02)
 for i in range(4):m.rod(p(.49+i*.125),p(.618+i*.125),.028,(0xd34a29,0xe7dcc1)[i%2],PAINT,7)
 m.rod(p(1),p(1.045),.035,snow,DRIFT,7,end=.015)
 m.dune((x,-.007,z),(.45,.106,.68),terrain,n=11)

def tower(m,x,z,height,angle,large=True):
 # Square tapered steel, with maintenance galleries, a cold-weather radome and
 # cable tie-off points. The feet extend below the triangulated terrain.
 y=elevation(x,z)
 def at(a,b,h):return (x+cos(angle)*a-sin(angle)*b,y+h,z+sin(angle)*a+cos(angle)*b)
 radius=lambda k:height*(.023+.084*(1-k)**1.56)
 levels=9 if large else 7
 levels_y=[height*i/levels for i in range(levels+1)]
 faces=[(-1,-1),(1,-1),(1,1),(-1,1)]
 rows=[]
 for i,h in enumerate(levels_y):
  w=radius(i/levels)
  ring=[at(a*w,b*w,h) for a,b in faces]
  rows.append(ring)
  color=0xc6c6c0 if i%4<2 else 0xb2492f
  for j,p in enumerate(ring):
   m.bar(ring[j-1],p,.103,.103,color,PAINT)
   if i==0:
    m.box(plus(p,(0,-.38,0)),(.875,2,.879),0x737a81,CONCRETE)
    continue
   bottom=rows[i-1]
   for a,b in [(bottom[j],ring[j-1]),(bottom[j-1],p)]:
    m.bar(a,b,.059,.062,color,PAINT)
   m.rod(bottom[j],p,.107,color,PAINT,6,end=.1,caps=False)
  if i in (levels,levels-3):
   m.box(at(0,0,h),(2*w+.884,.155,2*w+.884),iron,STEEL,-angle)
   m.box(at(0,0,h+.09),(2*w+.935,.048,2*w+.935),snow,DRIFT,-angle)
   for j,(a,b) in enumerate(faces):
    c,d=faces[j-1];q=w+.401
    m.bar(at(a*q,b*q,h),at(a*q,b*q,h+.932),.06,.06,bright)
    for hut in [.454,.924]:m.bar(at(a*q,b*q,h+hut),at(c*q,d*q,h+hut),.047,.047,bright)
  if i in (levels-3,levels-1):
   side=1 if i==levels-1 else -1
   u=side*(w+1.57)
   r=1.012 if large else .754
   m.bar(at(0,0,h-.31),at(u,0,h-.31),.126,.117,iron)
   m.bar(at(.93*side*w,0,h-1.18),at(u,0,h-.31),.094,.079,bright)
   m.rod(at(u,0,h-.499),at(u,0,h+.87),.095,bright,n=6)
   m.rod(at(u,.079,h+.451),at(u,.39,h+.451),r*.3,green,PAINT,12,end=r)
   m.rod(at(u,.39,h+.451),at(u,.798,h+.451),r,0x949b9c,PAINT,16)
   m.rod(at(u,.796,h+.451),at(u,.845,h+.451),r*.947,0xe1d8c9,PAINT,16)
 for t in [-.22,.22]:
  m.rod(at(t,.15,-.32),at(t,.15,height),.049,bright,n=5)
 for i in range(int(height/.42)):m.bar(at(-.22,.15,i*.42),at(.22,.15,i*.42),.034,.052,iron)
 # A soft timed beacon uses game time and stays still while paused.
 for s in [-1,1]:
  m.rod(at(s*.545,0,height),at(s*.545,0,height+2.079),.144,0xd3d8d3,PAINT,8,end=.111)
 m.rod(at(0,0,height),at(0,0,height+3.17),.102,iron,n=6,end=.061)
 m.rod(at(0,0,height+3.078),at(0,0,height+3.589),.241,0xff3718,BEACON,10,end=.197)
 # Fixed lower cables follow the profile, safely outside the north road.
 for a,b in [(-1,.2),(.27,-1)]:
  off=height*.57
  c=at(a*off,b*off,0);foot=(c[0],elevation(c[0],c[2])-.69,c[2])
  m.catenary(at(a*radius(.67),b*radius(.67),height*.67),foot,.035,.372,n=5)

def relay_range():
 m=Mesh(9215)
 tower(m,-17.6,-75.83,22.1,-.3)
 tower(m,36.3,-103.6,18.8,.34,False)
 m.write('relay_radio')
 m=Mesh(9418);r=m.rng
 prev={}
 for i in range(6):
  z=30+i*22;x=-6+sin(i)*2;y=elevation(x,z)
  for dx in [-.665,-.306,.327,.68]:
   porcelain(m,x+dx,y+7.43,z)
   top=(x+dx,y+7.628,z)
   if i:m.catenary(prev[dx],top,.018,.683+.19*abs(dx),0x302824,n=13)
   prev[dx]=top
  for s in [-1,1]:m.bar((x,y+6.71,z),(x+s*.617,y+7.39,z),.045,.04,iron)
  for py in [.364,.618,2.807,6.69,7.14]:
   m.rod((x,y+py,z),(x,y+py+.114,z),.149,brick if py<1 else iron,PAINT,8)
  m.rod((x,y+7.938,z),(x,y+8.134,z),.145,snow,DRIFT,8,end=.036)
  if i<2:
   m.box((x+.113,y+1.761,z+.047),(.316,.618,.33),green,PAINT,bevel=.036)
   for side in [-1,1]:
    m.box((x+.118,y+1.76,z+side*.169+.048),(.236,.43,.044),0x47433b,PAINT,bevel=.01)
    for k in range(3):m.box((x+.114,y+1.817+.038*k,z+side*.196+.048),(.151,.027,.025),bright)
   m.rod((x+.189,y+2.06,z+.064),(x+.189,y+7.408,z+.064),.036,iron,n=6)
   m.dune((x,-.021,z),(.852,.323,1.363),terrain,n=16)
   willow(m,x-.43,y+.032,z+.18,.713)
 for s in (-1,1):
  for i in range(4):
   z=31.4+i*6.4+s*1.18
   x=s*(3.187+r.random()*.63)-2*smooth(23,55,z)
   y=terrain(x,z)
   marker(m,x,y,z,.943+.21*r.random(),s)
   m.weeds((x+s*.142,y+.051,z+.147),.527,11)
  for j in range(26):
   z=r.uniform(27,47)
   x=s*(3.6+r.random()*8.4)-2*smooth(23,55,z)
   y=terrain(x,z)
   if j%5==2:willow(m,x,y,z,.539+r.random()*.555)
   else:m.weeds((x,y-.022,z),r.uniform(.31,.73),r.randrange(5,10))
  for j in range(19):
   z=r.uniform(29.2,45)
   x=s*(3.6+r.random()*3.36)-2*smooth(23,55,z)
   m.dune((x,-.033,z),(r.uniform(.61,1.75),r.uniform(.127,.27),r.uniform(1.,2.44)),terrain,n=14,rough=.29)
 m.write('relay_south')

def relay_guard():
 m=Mesh(65375);r=m.rng
 # Resistance to frost, field repairs, windward snow. The mesh follows no
 # fracture panel, gate leaf, stacked crate or destructible light head.
 for x,z,h in [(-5.196,-30.08,5.1),(5.196,-30.08,5.1),(-15,-30,4.5),(18,-30,4.5),(-6,26,4.15),(6,26,4.15)]:
  side=1 if z<0 else -1
  s=1 if x>0 else -1
  m.box((x,.089,z),(.464,.282,.576),0x828480,CONCRETE,bevel=.04)
  m.box((x,.236,z),(.32,.043,.388),green,PAINT)
  for a in [-1,1]:
   for b in [-1,1]:
    m.rod((x+a*.113,.24,z+.141*b),(x+a*.113,.297,z+.141*b),.029,iron,n=6)
  m.box((x,1.35,z+.139*side),(.271,.417,.124),0x5d675f,PAINT,bevel=.021)
  m.box((x,1.355,z+side*.214),(.218,.301,.032),0x444a46,PAINT)
  m.box((x,1.396,z+side*.235),(.138,.068,.019),ochre,PAINT)
  m.rod((x+.079,1.48,z+side*.082),(x+.079,h-.462,z+side*.082),.013,coal,LINE,5)
  m.snow((x+.11,.012,z),(.613,.244,.526),n=12)
  m.weeds((x+s*.29,.084,z+.159),.411,9)
  if z==26 and x==-6:
   m.catenary((-6,7.422,30),(x,3.62,z),.022,.229)
 for s in [-1,1]:
  for z in [-30.,26.]:
   for j in range(16):
    x=s*r.uniform(3.96 if z>0 else 5.68,27.39)
    if z<0 and (-22.46<x<-18.47 or 5.1<x<8.53):continue
    m.dune((x,-.023,z+r.uniform(-.44,.44)),(r.uniform(.71,1.92),r.uniform(.12,.31),r.uniform(.65,1.13)),terrain,n=11,rough=.264)
    m.weeds((x,.045,z+r.choice([-1,1])*.729),r.uniform(.18,.59),r.randrange(5,8))
    if j%6==0:willow(m,x,.053,z+.957,.86)
  for i in range(4):
   z=-35.-8.21*i
   x=s*(5.35+r.uniform(-.55,1.71))+1
   y=elevation(x,z)
   marker(m,x,y,z,1.254,s)
 # Rebar lifting eyes in the fixed concrete footings.
 for x,z,ori in [(3,-15,0),(-3.5,-17,0),(11,-21,0),(-17,-8,1),(17,-4,1),(-7,-26,0),(7.5,-27,0)]:
  def pt(dx,y,dz):return (x+dz,y,z-dx) if ori else (x+dx,y,z+dz)
  for s in [-1,1]:
   m.snow(pt(.136*s,.0,.315*s),((.365 if ori else .918),.153,(.982 if ori else .32)),n=12,rough=.24)
   m.weeds(pt(s*.952,.009,.336*s),.321,6)
   i=s*.598
   for t in [-1,1]:m.rod(pt(i+t*.072,.927,.08),pt(i+t*.072,1.059,.08),.017,rust,n=6)
   m.rod(pt(i-.072,1.059,.08),pt(i+.072,1.059,.08),.017,rust,n=6)
 m.write('relay_guard')
if __name__=='__main__':
 relay_range();relay_guard()
