"""Post 14. Cold timber, brass carriage lamps, shovel and winter fuel."""
from polar_station import *

def kerosene(m,x,y,z):
 # Steel arm, turned shade, opal diffuser and a brass safety cage.
 m.box((x,y+.267,z-.287),(.134,.37,.066),iron,PAINT,bevel=.017)
 m.rod((x,y+.398,z-.282),(x,y+.398,z),.024,0x343432,n=8)
 m.bar((x,y+.13,z-.282),(x,y+.394,z-.03),.033,.034,green,PAINT)
 m.rod((x,y+.196,z),(x,y+.423,z),.032,iron,n=8)
 for h,p,q,ht,c,k in [(-.238,.106,.122,.061,0x483e29,BRASS),(-.179,.157,.141,.026,0x7c572e,BRASS),
                        (-.155,.093,.12,.078,0xffac45,BULB),(-.08,.12,.094,.209,0xffc562,BULB),
                        (.125,.153,.11,.043,0xba8246,BRASS),(.169,.217,.068,.104,green,PAINT),
                        (.267,.067,.053,.047,iron,STEEL)]:
  m.rod((x,y+h,z),(x,y+h+ht,z),p,c,k,14,end=q)
 for i in range(6):
  a=tau*i/6
  m.rod((x+.139*cos(a),y-.178,z+.139*sin(a)),(x+.131*cos(a),y+.141,z+.131*sin(a)),.009,0x80502d,BRASS,5,caps=False)
 for dy in [-.089,.071]:
  ring=[(x+.143*a,y+dy,z+.143*b) for a,b in phase(10)]
  for i in range(len(ring)):m.rod(ring[i-1],ring[i],.007,0x946234,BRASS,4,caps=False)
 m.snow((x,y+.248,z),(.128,.043,.112),n=11)
def ice_teeth(m,x,y,z,w,drop):
 r=m.rng
 for j in range(w):
  d=r.uniform(.096,drop)
  a=(x+j*.093,y+.004+r.random()*.029,z+.021*r.random())
  b=plus(a,(r.uniform(-.033,.047),-d,r.uniform(-.039,.019)))
  m.rod(a,mix(a,b,.34),.045,0x8aaec0,ICE,6,end=.026)
  m.rod(mix(a,b,.34),b,.027,0xc8d6e1,ICE,6,end=.003)
def woodshed(m):
 r=m.rng
 x=11.51;z=23.281
 for i in [-1,1]:
  m.box((x+i*1.167,.422,z),(.076,.886,.622),0x604438,WOOD,bevel=.016)
  m.box((x+i*1.166,.577,z+.31),(.087,.074,.079),iron)
  m.rod((x+i*1.166,.577,z+.329),(x+i*1.166,.577,z+.361),.026,bright,n=6)
  m.box((x,.104,z+i*.241),(2.404,.124,.092),0x664733,WOOD)
 m.box((x,.875,z),(2.57,.071,.724),0x513728,WOOD,bevel=.011)
 for row in range(4):
  for j in range(12-row%2):
   tx=x-1.011+j*.184+row%2*.092+(.5-r.random())*.026
   ty=.242+row*.159+(.5-r.random())*.022
   radius=r.uniform(.074,.102)
   front=z+r.uniform(.198,.367)
   m.rod((tx,ty,z-.305),(tx,ty,front),radius,r.choice([0x4a2c1c,0x624a32,0x674831,0x82664c]),WOOD,8)
   m.rod((tx,ty,front),(tx,ty,front+.008),radius*.84,r.choice([0xf1c78d,0xa47548,0x987755,0xc7976a]),WOOD,8)
   m.rod((tx,ty,front+.007),(tx,ty,front+.011),radius*r.uniform(.19,.51),0x956438,WOOD,7)
   if r.random()>.55:
    a=tau*r.random()
    m.bar((tx,ty,front+.012),(tx+cos(a)*radius*.95,ty+sin(a)*radius*.95,front+.012),.007,.007,0x35241a,WOOD)
 for j in range(7):
  m.snow((x-1.042+j*.309,.902,z+.117),(.464,.126*r.uniform(.32,.9),.294),n=11)
def service(m):
 # Scoop leaning against the sill, D-shaped grip. A coiled cable hangs
 # separately from an insulated peg rather than obstructing the doorway.
 x,y,z=17.27,.041,23.794
 m.box((x,.274,z),(.581,.462,.065),0xa93924,PAINT,bevel=.021)
 m.box((x,.066,z+.042),(.589,.075,.1),bright,STEEL,bevel=.012)
 for i in range(-2,3):
  m.box((x+i*.118,.271,z+.038),(.031,.309,.031),0x952d23,PAINT,bevel=.005)
 a=(x,.312,z-.017); b=(x+.457,1.667,z-.532)
 m.rod(a,b,.031,0xdbac73,WOOD,10)
 m.rod(a,mix(a,b,.21),.057,iron,STEEL,8,end=.034)
 for s in [-1,1]:m.rod(b,plus(b,(.073+s*.108,.181,-.077)),.021,0x892f1a,PAINT,8)
 m.rod(plus(b,(-.047,.181,-.077)),plus(b,(.192,.181,-.077)),.03,coal,RUBBER,8)
 m.snow((x,.002,z+.077),(.384,.169,.288),n=12)
 x,z=18.893,23.23
 m.bar((x,2.234,22.95),(x,2.234,z+.128),.065,.069,iron)
 for j in range(4):
  ring=[(x+a*(.296+j*.015),2.165-(1-b)*(.328+.018*j),z+.031*j) for a,b in phase(20)]
  for k in range(20):m.rod(ring[k-1],ring[k],.019,0x43342a if j==2 else 0x282428,RUBBER,5,caps=False)
 m.catenary((x-.314,1.861,z),(x-.201,.628,z+.105),.02,.145,n=5)
 m.rod((x-.214,.731,z+.109),(x-.188,.548,z+.111),.043,ochre,PAINT,8)
 m.box((x,2.193,z+.051),(.074,.212,.16),0xaf472d,PAINT)
 m.rod((x,2.205,z+.116),(x,2.205,z+.144),.022,bright,n=6)

def post14():
 m=Mesh(265);r=m.rng
 x=14.4
 for side in [-1,1]:
  w=x+side*2.923
  # Mortised boards, pins and cracked paint are all actual relief.
  for j in range(10):
   xx=x+side*(1.459+j*.313)
   m.box((xx,.755,22.901),(.041,.377,.068),0x5b5043,WOOD)
   m.box((xx,3.33,22.89),(.04,.86,.068),0x40524a,WOOD)
  for a in [-1,1]:
   for y in [1.095,2.714]:
    m.rod((w+a*1.094,y,23.043),(w+a*1.094,y,23.071),.026,bright,n=6)
   m.bar((w+a*.918,.589,22.936),(w+a*.918,.975,23.213),.062,.069,iron)
   xx=x+side*(4.47+a*.07)
   for y in [.68,1.94,3.401]:
    m.box((xx,y,23.046),(.15,.052,.027),0x66716d)
  m.snow((w-.33,2.953,23.137),(.972,.113,.283),n=17,rough=.176)
  m.snow((w+.823,2.953,23.148),(.499,.081,.233),n=13)
  ice_teeth(m,w+.63*side,2.867,23.335,4,.271)
  m.snow((w+.096,1.116,23.174),(1.167,.065,.158),n=18,rough=.168)
  lamp=x+side*1.51
  kerosene(m,lamp,2.092,23.26)
  m.catenary((lamp,2.49,23.027),(x+side*1.136,2.731,23.137),.014,.101,n=6)
  # Freeze on the lower fascia, build up on the windward lip and corners.
  for j in range(15):
   xx=x+side*(.185+.372*j)
   y=6.07-abs(xx-x)*1.61/5.595
   m.snow((xx,y-.039,23.63),(r.uniform(.186,.39),r.uniform(.09,.197),.196),n=11,rough=.235)
  for i in [.084,.389,.68,.879]:
   xx=x+side*(1.683+3.8*i)
   for k in range(r.randrange(2,7)):
    xt=xx+k*.098-.224
    ice_teeth(m,xt,5.921-abs(xt-x)*1.61/5.595,23.669,1,r.uniform(.287,.716))
  for j in range(9):
   p=x+side*5.543
   z=14.59+j*1.079
   m.snow((p,4.426,z),(.197,r.uniform(.107,.25),.831),n=11)
   if j%2:
    for k in range(r.randrange(5,11)):ice_teeth(m,p+.074*side,4.345,z+.067*k,1,.482)
  m.rod((x+side*4.69,.336,23.075),(x+side*4.69,4.177,23.075),.062,green,PAINT,9)
  m.bar((x+side*4.69,.368,23.075),(x+side*4.74,.153,23.485),.11,.133,green,PAINT)
  for y in [.633,2.71,3.883]:
   m.rod((x+side*4.69,y,23.075),(x+side*4.69,y+.069,23.075),.077,bright,n=9)
   m.box((x+side*4.61,y+.033,23.051),(.194,.072,.077),iron)
  m.snow((x+side*4.472,-.026,23.077),(1.346,.461,.947),n=16,rough=.154)
  for j in range(7):
   xx=x+side*(r.uniform(1.622,4.603))
   m.snow((xx,-.023,23.417),(.561,r.uniform(.082,.274),r.uniform(.334,.701)),n=11,rough=.242)
  for j in range(12):
   xx=x+side*r.uniform(4.924,9.88)
   zz=r.uniform(20.67,30.76)
   if j%4==2:willow(m,xx,-.01,zz,.49+r.random()*.418)
   else:m.weeds((xx,.016,zz),r.uniform(.15,.53),r.randrange(4,9))
  for j in range(12):
   m.snow((x+side*r.uniform(4.94,5.48),-.047,r.uniform(15.5,22.83)),(.863,r.uniform(.15,.452),1.479),n=11,rough=.28)
  # Steel ridge joints on the little attic vent.
  for j in range(4):
   xx=x+side*(2.198+j*.942);y=5.735-abs(xx-x)*1.64/5.51
   m.box((xx,y,23.588),(.159,.15,.06),iron,bevel=.01)
   m.rod((xx,y,23.614),(xx,y,23.637),.033,bright,n=6)
 woodshed(m);service(m)
 # Stamped bands and cap keep the ends of the wall feed away from the sign.
 m.snow((x,2.954,23.61),(.814,.079,.217),n=13)
 for i in [-1,1]:
  for j in range(8):m.box((x+i*(.152+.113*j),.073,23.415),(.064,.037,.27),0x584b3e,WOOD)
 m.write('signal_house')
if __name__=='__main__':post14()
