extends SceneTree
# A cast made by a 31 cm winter boot. All relief and tread positions in metres.
# Procedural material, baked once for the renderer, no frame-time rasterization.
const W:=128
const H:=224
const MM:=.00175
func pad(x: float,y: float,a: float,b: float)->float:
	var u:=x/a
	var v:=y/b
	return (pow(u*u*u*u+v*v*v*v,.25)-1.)*minf(a,b)

func press(p: Vector2, side: float)->Vector3:
	var y:=p.y
	var x:=p.x*side+.010*exp(-pow((y-.027)*16.,2.))
	var upper:=pad(x+.002+.046*y,y+.073,.065-.016*smoothstep(.084,.163,-y),.082)
	var heel:=pad(x-.004,y-.105,.052,.044)
	var arch:=pad(x-.018,y-.034,.034,.065)
	var d:=minf(minf(upper,heel),arch)
	d+=.0012*sin(173.*y+6.*cos(53.*x))+.0018*sin(201.*x+51.*y)+.00085*sin(y*671.+x*238.)
	var sole:=1.-smoothstep(-.003,.009,d)
	var edge:=exp(-pow((d-.010)*112.,2.))
	var tread:=minf(upper,heel)
	var pitch:=.024
	var track:=y+.42*absf(x)
	var chevron:=1.-smoothstep(.0048,.0084,absf(fposmod(track,pitch)-pitch*.5))
	var shoulder:=1.-smoothstep(.004,.007,absf(fposmod(y-.36*absf(x),pitch)-pitch*.5))
	var valley:=smoothstep(-.031,-.019,tread)
	var ridge:=lerpf(chevron,shoulder,valley)*smoothstep(.002,.007,absf(x))*(1.-smoothstep(-.010,-.002,tread))
	var grime:=.40*sin(x*633.+sin(246.*y))+.25*cos(352.*y+160.*x)+.35*sin(y*130.+x*293.)
	var depressed:=.009+.004*smoothstep(-.009,.049,-tread)+.0048*ridge
	var height:=-depressed*sole+.0033*edge+.0009*grime*(edge+sole)
	return Vector3(height,sole,clampf(.22*sole+.27*ridge+.21*edge+.085*grime*sole,0.,.84))

func bake(label: String,side: float):
	var albedo:=Image.create(W,H,false,Image.FORMAT_RGBA8)
	var relief:=Image.create(W,H,false,Image.FORMAT_RGB8)
	var data:=PackedFloat32Array()
	data.resize(W*H)
	for i in H:
		for j in W:
			var z:=press((Vector2(j+.5,i+.5)-Vector2(W,H)*.5)*MM,side)
			data[W*i+j]=z.x
			var col:=Color(.845,.903,.951).lerp(Color(.338,.427,.508),smoothstep(-.002,-.018,z.x))
			col.a=z.z
			albedo.set_pixel(j,i,col)
	relief.fill(Color(.5,.5,1.))
	for y in range(1,H-1):
		for x in range(1,W-1):
			var at:=y*W+x
			var nx:=(data[at-1]-data[at+1])/(2.*MM)
			var ny:=(data[at+W]-data[at-W])/(2.*MM)
			var n:=Vector3(nx,ny,1.).normalized()*.5+Vector3.ONE*.5
			relief.set_pixel(x,y,Color(n.x,n.y,n.z))
	var where:="res://Snow/"+label
	return albedo.save_png(where+"-a.png")==OK and relief.save_png(where+"-n.png")==OK

func _initialize():
	DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path("res://Snow"))
	if not bake("right",1.) or not bake("left",-1.):
		quit(1)
		return
	print("Two sole impressions and tangent normal maps ",W," x ",H)
	quit(0)
