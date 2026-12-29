extends Node3D
# R3 non-interactive layers. Motion is driven exclusively by gameplay time.
# Terrain pieces live in the same train-relative space as W.chunks.
const FieldMaterial=preload("res://Shaders/field_finish.gdshader")
const Crust=preload("res://Scenery/field_crust.res")
const Grain=preload("res://Scenery/field_grain.res")
const Bed=preload("res://Scenery/shadow_mine.res")
const Table=preload("res://Scenery/field_shift.res")
const Rack=[preload("res://Scenery/way0.res"),preload("res://Scenery/way1.res")]
const Ends=[preload("res://Scenery/joint1.res"),preload("res://Scenery/joint3.res")]
const Bank=[preload("res://Scenery/bank0.res"),preload("res://Scenery/bank1.res")]
const Frame=[preload("res://Scenery/timber0.res"),preload("res://Scenery/timber1.res")]
const Lode=preload("res://Scenery/mine_rail.res")
const Sideline=preload("res://Scenery/mine_lines.res")
const MinePanel=preload("res://Scenery/service_panel.res")
const Papers=preload("res://Scenery/shift_items.res")
const BackLining=preload("res://Scenery/shift_wall.res")
const Readers=preload("res://Scenery/shift_optics.res")
const OpticFinish=preload("res://Shaders/readers.gdshader")
const Tea=preload("res://Shaders/hot_tea.gdshader")
const PitEnd=preload("res://Scenery/mine_rail_end.res")
const Relay=[preload("res://Scenery/relay_radio.res"),preload("res://Scenery/relay_south.res"),preload("res://Scenery/relay_guard.res")]
const House=preload("res://Scenery/signal_house.res")
const PuffMaterial=preload("res://Shaders/smokestack.gdshader")
const PilotMaterial=preload("res://Shaders/pilot_glass.gdshader")
var finish:=ShaderMaterial.new()
var train:=Node3D.new()
var mine:=Node3D.new()
var relay:=Node3D.new()
var signal_box:=Node3D.new()
var north_yard:=Node3D.new()
var bulbs:Array[OmniLight3D]=[]
var carriers:Array[MeshInstance3D]=[]
var racks:=0
var desk_objects:=0
var cup:=MultiMeshInstance3D.new()
var dispatch:=OmniLight3D.new()
var last_key:=Vector4(-500.,0.,0.,0.)
var lenses:=Node3D.new()
var lit_towers:=Node3D.new()

func part(parent:Node, mesh:Mesh, at:=Vector3.ZERO, shadows:=false)->MeshInstance3D:
	var o:=MeshInstance3D.new()
	o.mesh=mesh
	o.material_override=finish
	o.position=at
	o.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_ON if shadows else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	parent.add_child(o)
	return o

func vapor(parent:Node,at:Vector3,drift:float):
	var chimney:=MultiMeshInstance3D.new()
	var sprites:=MultiMesh.new()
	sprites.transform_format=MultiMesh.TRANSFORM_3D
	sprites.mesh=QuadMesh.new()
	sprites.instance_count=23
	for i in sprites.instance_count:sprites.set_instance_transform(i,Transform3D.IDENTITY)
	chimney.multimesh=sprites
	chimney.position=at
	chimney.custom_aabb=AABB(Vector3(-13.,-1.5,-6.),Vector3(26.,11.,12.))
	chimney.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var mat:=ShaderMaterial.new()
	mat.shader=PuffMaterial
	mat.set_shader_parameter(&"direction",drift)
	chimney.material_override=mat
	parent.add_child(chimney)

func lens_glow(parent:Node,at:Vector3,warning:bool):
	var lens:=part(parent,QuadMesh.new(),at)
	lens.extra_cull_margin=3.0
	var mat:=ShaderMaterial.new()
	mat.shader=PilotMaterial
	mat.set_shader_parameter(&"warning",warning)
	lens.material_override=mat

func dispatch_wing():
	part(mine,Papers)
	part(mine,BackLining)
	var glass:=part(mine,Readers)
	var polish:=ShaderMaterial.new()
	polish.shader=OpticFinish
	glass.material_override=polish
	dispatch.position=Vector3(7.3,2.42,-67.567)
	dispatch.light_color=Color(1.,.747,.467)
	dispatch.light_energy=1.12
	dispatch.light_specular=.243
	dispatch.light_volumetric_fog_energy=.12
	dispatch.omni_attenuation=1.59
	dispatch.omni_range=1.73
	mine.add_child(dispatch)
	var sprites:=MultiMesh.new()
	sprites.transform_format=MultiMesh.TRANSFORM_3D
	sprites.mesh=QuadMesh.new()
	sprites.instance_count=15
	for j in sprites.instance_count:sprites.set_instance_transform(j,Transform3D.IDENTITY)
	cup.multimesh=sprites
	cup.position=Vector3(7.38,1.009,-62.06)
	cup.custom_aabb=AABB(Vector3(-.32,-.02,-.32),Vector3(.64,.78,.64))
	cup.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var mat:=ShaderMaterial.new()
	mat.shader=Tea
	cup.material_override=mat
	mine.add_child(cup)

func _ready():
	finish.shader=FieldMaterial
	RenderingServer.global_shader_parameter_set(&"wl_crust",Crust)
	RenderingServer.global_shader_parameter_set(&"wl_grain",Grain)
	RenderingServer.global_shader_parameter_set(&"wl_bed",Bed)
	RenderingServer.global_shader_parameter_set(&"wl_shift",Table)
	for n in [train,mine,relay,signal_box,north_yard]:
		add_child(n)
		n.hide()
	for i in 10:
		if i==5 or i==6:continue
		part(mine,Frame[i%2],Vector3(0,0,-10.*i))
	for i in 13:part(mine,Lode,Vector3(0,0,-9.*i))
	part(mine,PitEnd,Vector3(0,0,-117.))
	part(mine,Sideline)
	for z in [-7.,-32.,-52.,-82.]:
		part(mine,MinePanel,Vector3(0,0,z))
	dispatch_wing()
	for i in Relay.size():
		part(relay,Relay[i])
	part(signal_box,House,Vector3.ZERO,true)
	signal_box.add_child(lenses)
	relay.add_child(lit_towers)
	lens_glow(lit_towers,Vector3(-17.6,33.756,-75.83),true)
	lens_glow(lit_towers,Vector3(36.3,37.353,-103.6),true)
	vapor(signal_box,Vector3(11.57,7.265,16.52),-1.)
	vapor(north_yard,Vector3(-7.37,6.879,-10.86),1.)
	for side in [-1,1]:
		lens_glow(lenses,Vector3(14.4+1.51*float(side),2.092,23.26),false)
		var lamp:=OmniLight3D.new()
		lamp.position=Vector3(14.4+1.51*float(side),2.1,23.568)
		lamp.light_color=Color(1.,.648,.347)
		lamp.light_energy=1.84
		lamp.light_specular=.51
		lamp.light_volumetric_fog_energy=.32
		lamp.omni_attenuation=1.59
		lamp.omni_range=2.9
		signal_box.add_child(lamp)
		bulbs.append(lamp)
	# Sufficient for both directions on the widest high-quality frustum.
	for i in 44:
		var placeholder:=part(train,Rack[0])
		placeholder.hide()
		carriers.append(placeholder)

func place(mesh:Mesh,d:float,casts:=false):
	if racks>=carriers.size():
		push_error("Track segment pool is full")
		return
	var o:=carriers[racks]
	o.mesh=mesh
	o.position=Vector3(0,0,-d)
	o.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_ON if casts else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	o.show()
	racks+=1

func section(k:int,begin:float,end:float,centre:float,reach:float):
	# R2 restarts the 0.65 m sleeper pitch at each 80 m section and after
	# each abutment. Don't bridge a missing piece with continuous rails.
	for j in 12:
		var d:=begin+j*6.5
		if d+6.5>end+.0001:break
		if absf(d+3.25-centre)>reach+3.25:continue
		place(Rack[(j+k)&1],d)
	var ties:=floori((end-begin)/.65+.00001)
	var first:=ties-ties%10
	while first<ties:
		var n:=3 if ties-first>=3 else 1
		var start:=begin+.65*first
		if absf(start-centre)<=reach+2.:place(Ends[1 if n==3 else 0],start)
		first+=n

func place_banks(k:int,cut:float,finish_cut:float,centre:float,reach:float):
	# The taller signals appear in the fog well before the small fasteners.
	# Omit all wires and posts near the platform, the work shed and the gorge.
	if k%9==4:return
	for j in 2:
		var d:=float(k*80+j*40)+3.
		if j==1 and k%4==1:continue
		if absf(d+12.-centre)>reach+12.:continue
		if d+26.>cut and d<finish_cut+4.:continue
		var model:=(j+k)&1
		if model==0 and posmod(k,3)==1:continue
		place(Bank[model],d)

func rail_field(f:Dictionary,cam:Camera3D,low:bool,high:bool):
	train.position.z=f.route
	var eye:=float(f.route)-cam.position.z
	var d:=int(floor(eye/4.))
	var cut:float=f.get("cut",1.e9)
	var length:float=f.get("cross",90.)
	var radius:=52. if high else (24. if low else 37.)
	var key:=Vector4(d,cut,length,radius)
	if key==last_key:return
	last_key=key
	var count:=racks
	racks=0
	var centre:=float(d)*4.+2.
	var cell:=floori(centre/80.)
	for k in range(cell-1,cell+2):
		var a:=k*80.
		var b:=a+80.
		if a<cut:section(k,a,minf(b,cut),centre,radius)
		if b>cut+length:section(k,maxf(a,cut+length),b,centre,radius)
	for k in range(cell-2,cell+3):
		place_banks(k,cut,cut+length,centre,82. if low else 134. if high else 108.)
	for j in range(racks,count):carriers[j].hide()

func apply(v:Dictionary,f:Dictionary,cam:Camera3D,low:bool,high:bool):
	var zone:=0
	if f.state=="play" and v.kind=="world" and not f.thermal and not f.get("sortie"):
		if f.level==1:zone=1
		elif f.level==2 and v.sky:zone=2
		elif f.level==5:zone=3
		elif f.get("north")=="rail":zone=4
		elif v.sky:zone=5
	var powered:bool=f.get("hutPower",false)
	var feed:=float(powered) if zone==4 else float(f.route)
	desk_objects=int(f.get("deskBits",0)) if zone==1 else 0
	if zone==1:feed=desk_objects
	RenderingServer.global_shader_parameter_set(&"wl_field",Vector4(zone,f.clock,f.storm,feed))
	mine.visible=zone==1
	if zone==1:
		var d2:=cam.position.distance_squared_to(cup.position)
		cup.visible=not low and d2<49.
		dispatch.visible=not low and d2<225.
	train.visible=zone==2
	relay.visible=zone==3
	signal_box.visible=zone==4
	north_yard.visible=zone==5 and f.get("north")=="yard"
	lenses.visible=powered and not low
	lit_towers.visible=not low
	for lamp in bulbs:lamp.visible=powered and not low
	if train.visible:rail_field(f,cam,low,high)
