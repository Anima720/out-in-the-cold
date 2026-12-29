extends Node3D
# Narrow projectors affect snow receivers only. Keep every impression tied to
# simulation time and, on the moving railway, to the signed track coordinate.
const SURFACE:=1<<14
const CAPACITY:=144
const PAINT=[preload("res://Snow/left-a.png"),preload("res://Snow/right-a.png")]
const RIDGE=[preload("res://Snow/left-n.png"),preload("res://Snow/right-n.png")]
var pool:Array[Decal]=[]
var records:Array=[]
var current:=""
var cursor:=0
var live:=0
var received:=0
var spectators:=0

func receiver(m:Dictionary)->bool:
	if m.get("style")=="snow":return true
	if not m.get("land") or m.get("basin"):return false
	var flag:=int(m.get("pal",{}).get("depotLayer",0))
	return flag==0 or flag==3

func clear():
	if current!="":
		for item in pool:item.hide()
	current=""
	records.clear()
	live=0
	received=0
	spectators=0
	cursor=0

func slot(j:int)->Decal:
	if pool.size()<=j:
		var d:=Decal.new()
		d.cull_mask=SURFACE
		d.size=Vector3(.224,.232,.392)
		d.normal_fade=.7
		d.upper_fade=.27
		d.lower_fade=.27
		d.distance_fade_enabled=true
		d.distance_fade_begin=14.
		d.distance_fade_length=6.
		d.hide()
		pool.append(d)
		add_child(d)
	return pool[j]

func apply(v:Dictionary,f:Dictionary,low:bool):
	if not v.has("treads"):
		clear()
		return
	var meta:Array=v.treads
	var id:="%d/%d/%s"%[int(meta[0]),int(meta[1]),meta[2]]
	if current!=id:
		clear()
		current=id
	var t:=float(f.clock)
	var duration:=lerpf(37.,15.,clampf(float(f.storm),0.,1.))
	for state in meta[4]:
		var o:=slot(cursor)
		var side:=int(state[4])
		o.texture_albedo=PAINT[side]
		o.texture_normal=RIDGE[side]
		o.rotation.y=state[3]
		if records.size()<=cursor:records.append(state)
		else:records[cursor]=state
		cursor=(cursor+1)%CAPACITY
		received+=1
		if state[5]<.925:spectators+=1
	live=0
	for j in records.size():
		var a=records[j]
		if a==null:continue
		var item:=pool[j]
		var age:=t-float(a[6])
		if age>duration or age<-.01:
			item.hide()
			records[j]=null
			continue
		var level:=clampf((duration-age)/(duration*.59),0.,1.)
		var pos:=Vector3(a[0],a[1],float(a[2])+float(meta[3]))
		item.position=pos
		var eye_dist:=pos.distance_squared_to(get_parent().cam.position)
		item.visible=eye_dist<(85. if low else 418.)
		if item.visible:
			item.modulate=Color(1.,1.,1.,minf(1.,float(a[5])*level))
			live+=1
