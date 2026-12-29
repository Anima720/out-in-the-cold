"""Night desk on -430 m level. Bake contact and penumbras under the real R2 props."""
from alpine_mesh import *
from snow_crust import store,blur
from PIL import Image,ImageDraw
from scipy.spatial import ConvexHull
def desk_cast():
 w,h=896,560
 def support(x,z,dx,dz,angle=0,n=4):
  ring=[(a*.5*dx,b*.5*dz) for a,b in ([(-1,-1),(1,-1),(1,1),(-1,1)] if n==4 else phase(n))]
  return np.asarray([(x+a*cos(angle)+b*sin(angle),z-a*sin(angle)+b*cos(angle)) for a,b in ring])
 statics=[
 (.174,support(7.38,-62.06,.137,.137,n=16)),(.124,support(7.147,-62.91,.099,.098,n=14)),
 (.05,support(9.384,-62.633,.258,.253,n=16)),(.247,support(9.439,-62.633,.06,.066,n=9)),
 (.038,support(7.538,-62.472,.332,.389,.061)),(.019,support(9.211,-62.185,.318,.381,-.135)),
 (.013,support(7.98,-62.288,.014,.184,.65)),(.132,support(7.251,-62.688,.11,.087,.32)),
 (.014,support(8.42,-61.956,.446,.042,-.193)),(.054,support(9.238,-62.182,.201,.108,.11))]
 for n in range(5):
  statics.append((.432,support(8.75+n*.116,-63.13,.11,.27)))
 laptop=[(.041,support(8.3,-62.6,.466,.319))]
 radio=[(.213,support(7.83,-62.11,.275,.121,.23))]
 def blank():return Image.new('L',(w,h))
 def coords(p):return list(map(tuple,(p-[6.9,-63.45])*320.))
 def contacts(items):
  hit=blank()
  for _,s in items:ImageDraw.Draw(hit).polygon(coords(s),255)
  a=np.asarray(hit,'f')/255.
  return np.minimum(1.,.46*blur(a,2.61)+.44*blur(a,7.82)+.396*blur(a,19.8))
 def shadow(items):
  out=np.zeros((h,w),'f')
  for j in range(36):
   # Integrate across a physical circular emitter with a spiral sample set.
   reach=.132*sqrt((j+.5)/36);t=j*2.39996
   lamp=np.array((8.966+reach*cos(t),-62.42+reach*sin(t)))
   height=.479-.231*reach*cos(t)
   hit=blank();draw=ImageDraw.Draw(hit)
   for y,p in items:
    projected=lamp+(p-lamp)*(height/max(.013,height-y))
    full=np.vstack((p,projected))
    draw.polygon(coords(full[ConvexHull(full).vertices]),255)
   out+=np.asarray(hit,'f')/255.
  return blur(out/36,1.75)
 clear=contacts(statics)
 cast=shadow(statics)
 def combined(items):
  # A desk lamp has a finite throw. End its projected shadows before
  # they enter the unlit margins, leaving only the local contact shadow.
  z,x=np.indices((h,w),dtype='f')/320
  d=np.hypot(x+6.9-8.966,z-63.45+62.42)
  reach=np.clip((1.47-d)*2.,0.,1.)
  patch=contacts(items)
  patch*=np.clip((blur(patch,6.)-.017)*9.,0.,1.)
  return np.maximum(patch,.68*shadow(items)*reach**2*(3.-2.*reach))
 store('shift',np.stack((clear,cast,combined(radio),combined(laptop)),axis=-1))
brass=0xad7440
nickel=0x9c9383
ebony=0x272225
teal=0x405345
cream=0xb6b09e
cupgreen=0x25434a
def arc(m,points,r,col,kind=STEEL,n=5):
 for a,b in zip(points,points[1:]):m.rod(a,b,r,col,kind,n,caps=False)
def bezel(m,c,x,z,r,angle,col,kind=BRASS,n=20):
 a=(cos(angle),0,-sin(angle));b=(sin(angle),0,cos(angle))
 pts=[plus(c,plus(scale(a,x*u),scale(b,z*v))) for u,v in phase(n)]
 arc(m,pts+pts[:1],r,col,kind)
 return pts
def tea(m):
 # Sleeved enamel rim around the existing 16-sided mug; the stock handle
 # remains in place. A thin meniscus rises around the cup's inside edge.
 x,z=7.38,-62.06
 for y,radius,width,c in [(.843,.06645,.0024,cupgreen),(.973,.07196,.0017,cupgreen),(.981,.07186,.0028,cupgreen),(1.003,.0707,.0056,0xbcb4a0),(1.009,.07084,.0026,cupgreen)]:
  bezel(m,(x,y,z),radius,radius,width,0,c,PAINT,28)
 m.rod((x,1.005,z),(x,1.00765,z),.0662,0x4a220d,18,28)
 for j in range(11):
  t=m.rng.uniform(.29,2.945);r=m.rng.uniform(.050,.062);a=m.rng.uniform(.001,.0049)
  m.rod((x+r*cos(t),1.0076,z+r*sin(t)),(x+r*cos(t),1.00865,z+r*sin(t)),a,0xb17842,18,6,end=.58*a)
 # Printed enamel band. Wrap the artwork over the original sixteen facets
 # so the small diamonds follow the wall instead of sticking out of it.
 def project(t,y):
  a=(floor(t*16/tau)+.5)*tau/16
  r=(.064+.008*(y-.8245)/.177)*cos(pi/16)/cos(t-a)+.00062
  return (x+r*sin(t),y,z+r*cos(t))
 for j in range(16):
  t=(j+.5)*tau/16;n=(sin(t),-.045,cos(t))
  for h,w,y,tint in [(.016,.167,.927,cupgreen),(.0075,.071,.927,0xcabfa9),(.0054,.073,.951,cupgreen),(.0054,.073,.903,cupgreen)]:
   if tint!=cupgreen:
    pos=[plus(project(t+u,y+v),scale(n,.00039)) for u,v in [(0,h),(w,0),(0,-h),(-w,0)]]
   else:pos=[project(t+u,y+v) for u,v in [(0,h),(w,0),(0,-h),(-w,0)]]
   m.surface(pos,tint,PAINT,norm(n))
def glasses(m,lenses):
 # The temples are folded one above the other on the stack of reports.
 x,y,z=9.238,.8592,-62.182;ang=.11
 def point(u,v,w):return (x+u*cos(ang)+w*sin(ang),y+v,z-u*sin(ang)+w*cos(ang))
 for s in [-1,1]:
  pts=bezel(m,point(s*.041,.0,0),.0338,.0256,.00245,ang,0x90582d,BRASS,24)
  inner=[mix(p,point(s*.041,0,0),.48) for p in pts]
  for i in range(24):
   a,b=pts[i-1],pts[i]
   u,v=plus(inner[i-1],(0,.00185,0)),plus(inner[i],(0,.00185,0))
   lenses.surface([a,b,v,u],0x97c0c2,GLASS,Y)
   lenses.surface([u,v,point(s*.041,.00237,0)],0x97c0c2,GLASS,Y)
  m.box(point(s*.076,0,-.0025),(.009,.006,.011),0x352121,BRASS,ang)
  m.rod(point(s*.076,-.004,-.0025),point(s*.076,.0039,-.0025),.00198,nickel,STEEL,7)
  t=-.010+s*.003
  arc(m,[point(s*u,v,w) for u,v,w in [(.076,-.001,0),(.072,t,-.001),(-.018,t,.009),(-.056,t,.005)]],.0019,0x603515,BRASS)
  arc(m,[point(-s*.02,t,.01),point(-s*.05,t,.009),point(-s*.067,t,.004)],.0031,0x251d13,RUBBER)
  m.rod(point(s*.012,-.006,.009),point(s*.014,-.003,.012),.004,cream,PAINT,8)
 arc(m,[point(u,.0025,v) for u,v in [(-.009,.005),(-.005,-.004),(0,-.005),(.005,-.004),(.009,.005)]],.002,brass,BRASS)
def rule(m):
 # Brass-bound ruler, individually recessed marks and a graphite strip.
 t=-.193;x,y,z=8.42,.828,-61.956
 def local(u,w,h=.0):return (x+u*cos(t)+w*sin(t),y+h,z-u*sin(t)+w*cos(t))
 m.box((x,y,z),(.446,.006,.042),0xb3773a,WOOD,t,bevel=.0011)
 for j in range(81):
  a=(j-40)*.0053
  width=.019 if j%10==0 else .012 if j%5==0 else .0076
  m.box(local(a,-.021+.5*width,.0032),(.00134,.00061,width),ebony,PAINT,t)
 for s in [-1,1]:m.box(local(s*.219,.0),(.0084,.0075,.043),brass,BRASS,t)
 p=local(-.168,.008,.00351)
 m.rod(p,plus(p,(0,.00034,0)),.0048,ebony,RUBBER,9)
 for v in [-.0155,.0155]:
  a=local(.092,v,.008)
  m.rod(a,plus(a,(.112,0,.022)),.00445,0xceb060 if v>0 else 0x6b3423,PAINT,6)
  m.rod(plus(a,(.112,0,.022)),plus(a,(.13,0,.0256)),.0045,0xe2cba7,WOOD,6,end=.0007)
  m.rod(plus(a,(.127,0,.025)),plus(a,(.131,0,.0258)),.00127,0x272020,RUBBER,6,end=.0005)
def stamp(m):
 x,z=7.251,-62.688
 m.box((x,.832,z),(.11,.013,.088),0x42252a,RUBBER,.32,bevel=.003)
 m.box((x,.845,z),(.108,.015,.087),0x784938,WOOD,.32,bevel=.004)
 shaft=[(.852,.031),(.865,.024),(.869,.022),(.882,.016),(.923,.013),(.934,.021),(.942,.028),(.953,.031),(.965,.027),(.973,.015)]
 for i,((y,a),(h,b)) in enumerate(zip(shaft,shaft[1:])):
  m.rod((x,y,z),(x,h,z),a,brass if i==1 else 0x672a1a,BRASS if i==1 else WOOD,14,end=b)
 # Wire-backed clip / folded tabs along the report.
 m.box((7.493,.86,-62.586),(.071,.015,.029),0x32343a,PAINT,.136,bevel=.002)
 for side in [-1,1]:
  arr=[(7.493+u,.867+side*.003,-62.577+w*side) for u,w in [(-.029,0),(-.016,.022),(-.021,.037),(-.014,.046),(.014,.046),(.021,.037),(.016,.022),(.029,0)]]
  arc(m,arr,.00138,nickel)
 for j in range(5):
  tint=[0xc7a678,0xa74731,0x626243,0x64757e,0xb98342][j]
  x=8.749+j*.116
  m.box((x,1.191,-62.991),(.084,.025,.016),tint,PAINT)
  m.box((x,1.192,-62.982),(.042,.003,.003),0xe7d4b5,PAINT)
  bezel(m,(x,1.241,-63.092),.021,.011,.002,0,brass,n=10)
def lamp_spring(m):
 # Counterbalance spring joining two fixed pins. The long arm already
 # carries the light and plug in the original file.
 a,b=(9.43,1.193,-62.597),(9.156,1.384,-62.483)
 for p in [a,b]:
  m.rod(p,plus(p,(.076,.072,-.049)),.006,ebony,STEEL,7)
  m.rod(plus(p,(0,0,-.018)),plus(p,(0,0,.026)),.009,brass,BRASS,8)
 _,u,v=axes(sub(b,a))
 spring=[plus(mix(a,b,j/112),plus(scale(u,.0084*cos(j*tau/7)),scale(v,.0084*sin(j*tau/7)))) for j in range(113)]
 arc(m,spring,.00209,nickel,STEEL,4)
 # Near face of the existing shade, vents and rivets along the metal cap.
 for j in range(15):
  t=tau*j/15;s=sin(t);c=cos(t)
  m.rod((9.003+.08*c,1.446,-62.421+.08*s),(9.003+.074*c,1.484,-62.421+.074*s),.006,0x22211d,PAINT,6,end=.004)
 for y,r in [(1.432,.0865),(1.50,.0726)]:
  bezel(m,(9.003,y,-62.421),r,r,.004,0,0x976b44,n=22)
 m.rod((9.352,.87,-62.553),(9.352,.889,-62.553),.0142,ebony,RUBBER,n=10)
 m.rod((9.352,.883,-62.553),(9.346,.903,-62.55),.0054,nickel,STEEL,n=8)
def desk_items():
 m=Mesh(7212);lenses=Mesh(752)
 tea(m);rule(m);stamp(m);lamp_spring(m);glasses(m,lenses)
 m.write('shift_items');lenses.write('shift_optics')
def room():
 m=Mesh(2429)
 # A narrow wall service run, held to the back lining. All plumbing and
 # lamp supports stay above / behind furniture and clear of the path.
 for j in range(3):
  y=2.69+.127*j
  x=10.802-.051*j
  tint=[0x374244,0x694136,0x787467][j]
  m.rod((3.53,y,-67.789),(x,y,-67.789),.044,tint,PAINT,9)
  m.rod((x,y,-67.789),(x,y,-56.011),.044,tint,PAINT,9)
  m.rod((x,y,-67.789),(x,y+.01,-67.791),.057,0x383e40,STEEL,8)
  for px in [4.,5.935,8.826,10.388]:
   m.rod((px-.053,y,-67.789),(px+.053,y,-67.789),.058,0x766358,STEEL,9)
  for pz in [-67.23,-65.1,-62.64,-59.58,-57.11]:
   m.rod((x,y,pz-.057),(x,y,pz+.057),.06,0x796753,STEEL,9)
 for x in [4.,5.935,8.826,10.388]:
  m.box((x,2.825,-67.882),(.082,.506,.211),0x403832,STEEL,bevel=.016)
  m.box((x,2.825,-67.721),(.071,.46,.026),nickel,STEEL)
  for y in [2.622,3.018]:m.rod((x,y,-67.724),(x,y,-67.697),.015,brass,BRASS,6)
 for z in [-67.23,-65.1,-62.64,-59.58,-57.11]:
  m.box((10.882,2.825,z),(.188,.504,.091),0x443633,STEEL)
  m.box((10.648,2.825,z),(.053,.459,.073),nickel,STEEL)
  for y in [2.613,3.037]:m.box((10.771,y,z),(.265,.061,.074),0x443633,STEEL)
 for n in [0,1]:
  x=4.141+n*.104
  m.rod((x,.04,-67.779),(x,2.82+.127*n,-67.779),.037,0x565344,PAINT,9)
  for y in [.89,1.575,2.33,2.591]:
   m.rod((x,y,-67.779),(x,y+.07,-67.779),.056,brass,BRASS,7)
  m.box((x,1.436,-67.911),(.05,2.712,.184),0x505451)
  y=1.218+n*.39;z=-67.658
  m.rod((x,y,-67.793),(x,y,z+.03),.031,brass,BRASS,9)
  pts=[(x+.116*u,y+.116*v,z) for u,v in phase(16)]
  arc(m,pts+pts[:1],.012,0xa73d1c,PAINT)
  for p in pts[::4]:m.rod((x,y,z),p,.012,0x8e291c,PAINT,n=5)
 # Fasteners and a small light fixed just over the printed shift board.
 m.box((7.306,2.57,-67.821),(1.927,.066,.163),0x343f38,PAINT,bevel=.012)
 m.rod((6.412,2.525,-67.80),(8.197,2.525,-67.80),.022,0xebb667,BULB,10)
 for x in [6.404,7.304,8.205]:
  m.box((x,2.58,-67.907),(.056,.19,.158),0x524b45,STEEL)
 # Narrow brass studs accent the existing corkboard.
 for x in [6.159,8.441]:
  for y in [1.23,2.382]:
   m.rod((x,y,-67.93),(x,y,-67.891),.021,nickel,BRASS,6)
 m.write('shift_wall')
if __name__=='__main__':desk_cast();desk_items();room()
