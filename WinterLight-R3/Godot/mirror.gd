extends RefCounted
# A single live, linear HDR image per visible reflection. The second eye
# shares the actual world, pose buffers, sky and lights of its source view.
# The layer masks separate ice, wakes, teak planking and suspended snow.
const ON_ICE=262145
const ON_SEA=524297
const ON_DECK=131073
const ON_PUMP=32768
var target: SubViewport
var eye: Camera3D
var env: Environment
var material: ShaderMaterial
var water: ShaderMaterial
var plane:=0
var serial:=0
var frames:=0
var amount:=0.
var time:=-INF
var previous:=Transform3D.IDENTITY
var distance:=0.
var last_fov:=0.
var source:=""

func clear_binding():
	if material:
		if plane==ON_ICE:
			material.set_shader_parameter(&"mirrorAmount",0.)
			material.set_shader_parameter(&"riverImage",null)
		else:
			material.set_shader_parameter(&"mirrorMode",0)
			material.set_shader_parameter(&"mirrorImage",null)
	material=null
	amount=0.
	plane=0

func drop():
	if not target:return
	clear_binding()
	target.render_target_update_mode=SubViewport.UPDATE_DISABLED
	target.queue_free()
	target=null
	eye=null
	env=null
	water=null
	time=-INF
	frames=0
	source=""

func create(stage: Node3D, dims: Vector2i):
	target=SubViewport.new()
	target.name="Reflection"
	target.size=dims
	target.gui_disable_input=true
	target.own_world_3d=false
	target.render_target_update_mode=SubViewport.UPDATE_DISABLED
	target.use_hdr_2d=true
	target.msaa_3d=Viewport.MSAA_DISABLED
	stage.add_child(target)
	target.world_3d=stage.get_world_3d()
	eye=Camera3D.new()
	target.add_child(eye)
	eye.current=true
	env=stage.env.duplicate()
	env.tonemap_mode=Environment.TONE_MAPPER_LINEAR
	env.tonemap_exposure=1.
	env.glow_enabled=false
	env.ssr_enabled=false
	env.ssil_enabled=false
	env.ssao_enabled=false
	env.volumetric_fog_enabled=false
	eye.environment=env
	serial+=1

func update(stage: Node3D,v: Dictionary,f: Dictionary,flat: Dictionary):
	var ice:bool=flat.has("river")
	var sea:bool=flat.has("gunline") and v.has("battery")
	var carrier:bool=v.kind=="carrier" and flat.has("apron")
	var pump:bool=flat.has("sump")
	if not pump and (stage.low or (not ice and not sea and not carrier)):
		if target:drop()
		return
	var main: Camera3D=stage.cam
	var origin:=Vector3.ZERO
	var normal:=Vector3.UP
	var kind:=ON_ICE
	var clock:=float(f.iceClock)
	var high:bool=stage.high
	var rect:=stage.get_viewport().get_visible_rect().size
	var h:=mini(432 if high else 246,ceili(rect.y*(.432 if high else .313)))
	var dims:=Vector2i(roundi(h*rect.x/maxf(1.,rect.y)),h)
	var surface: ShaderMaterial=flat.get("river")
	var mirror: ShaderMaterial=surface
	var label:="ice"
	if pump:
		kind=ON_PUMP
		surface=flat.sump
		mirror=surface
		clock=float(surface.get_shader_parameter(&"clock"))
		origin.y=float(surface.get_shader_parameter(&"waterY"))
		label="pump"
		h=mini(h,155) if stage.low else h
		dims=Vector2i(roundi(h*rect.x/maxf(1.,rect.y)),h)
	if carrier:
		kind=ON_DECK
		clock=v.flightAt
		label="apron"
		surface=flat.apron
		mirror=surface
		h=mini(540 if high else 304,ceili(rect.y*(.51 if high else .36)))
		dims=Vector2i(roundi(h*rect.x/maxf(1.,rect.y)),h)
	if sea:
		clock=v.battery.t
		surface=flat.gunline
		kind=ON_SEA
		origin.y=-16.
		mirror=surface
		label="sea"
		dims=Vector2i(640,360) if high else Vector2i(384,216)
		if v.battery.plane and flat.has("teak"):
			kind=ON_DECK
			label="deck"
			mirror=flat.teak
			origin=stage.vec(v.battery.plane[0])
			normal=stage.vec(v.battery.plane[1]).normalized()
	var transform:=main.global_transform
	var gap:=normal.dot(transform.origin-origin)
	if gap<=.025:
		drop()
		return
	if target and (target.size!=dims or water!=surface):drop()
	if not target:
		create(stage,dims)
		water=surface
	if kind!=plane or mirror!=material:
		clear_binding()
		time=-INF
		plane=kind
		material=mirror
		source=label
	var skip:bool=clock>=time and clock-time<(.0159 if high else .034) and absf(previous.basis.get_rotation_quaternion().dot(transform.basis.get_rotation_quaternion()))>.9996 and transform.origin.distance_squared_to(previous.origin)<.087 and absf(last_fov-v.fov)<.2
	if ice:
		material.set_shader_parameter(&"iceMotion",Vector3(clock,float(f.route)-distance if skip else 0.,1. if high else 0.))
	if skip:return
	if kind==ON_DECK:
		var clip:=Vector4(normal.x,normal.y,normal.z,-origin.dot(normal))
		var assigned:={}
		for o in v.items:
			var k:=int(o[2])
			if assigned.has(k):continue
			assigned[k]=true
			if stage.depot.attrs[k].get("special","") in ["","strake"]:
				stage.depot.surfaces[k].set_shader_parameter(&"clipDeck",clip)
	eye.cull_mask=kind
	eye.global_transform=Transform3D(Basis.looking_at((-transform.basis.z).bounce(normal),transform.basis.y.bounce(normal)),transform.origin-2.*normal*gap)
	var angle:float=rad_to_deg(2.*atan(tan(deg_to_rad(v.fov*.5))/.81)) if pump else v.fov
	eye.set_perspective(angle,maxf(.001,v.near),v.far)
	env.ambient_light_color=stage.env.ambient_light_color
	env.ambient_light_energy=stage.env.ambient_light_energy
	env.background_color=stage.env.background_color
	env.fog_light_color=stage.env.fog_light_color
	env.fog_density=stage.env.fog_density
	env.fog_enabled=stage.env.fog_enabled
	target.render_target_update_mode=SubViewport.UPDATE_ONCE
	var vp:=eye.get_camera_projection()*Projection(eye.global_transform.affine_inverse())
	if ice:
		amount=.88 if high else .65
		material.set_shader_parameter(&"mirrorAmount",amount)
		material.set_shader_parameter(&"riverVP",vp)
		material.set_shader_parameter(&"riverImage",target.get_texture())
	else:
		amount=2. if plane==ON_DECK else 1.
		material.set_shader_parameter(&"mirrorMode",int(amount))
		material.set_shader_parameter(&"mirrorVP",vp)
		material.set_shader_parameter(&"mirrorImage",target.get_texture())
	previous=transform
	last_fov=v.fov
	time=clock
	distance=f.route
	frames+=1

