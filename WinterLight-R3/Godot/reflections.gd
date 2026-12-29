extends Node
# Capture the six directions at the actual entry camera in the shared world.
# The small viewport is disabled between sites. No readback during gunplay.
const FACES=[Vector3.RIGHT,Vector3.LEFT,Vector3.UP,Vector3.DOWN,Vector3.BACK,Vector3.FORWARD]
const UPS=[Vector3.UP,Vector3.UP,Vector3.FORWARD,Vector3.BACK,Vector3.UP,Vector3.UP]
var screen: SubViewport
var camera: Camera3D
var eye: Vector3
var rig: Node3D
var environment: Environment
var cube: Cubemap
var items: Array[Image]=[]
var site:=""
var queue:=false
var active:=false
var strength:=0.
var levels:=0
var generation:=0
var weight:=1.
var rotation:=Basis.IDENTITY
var sky: Sky
var original: Sky
var sky_mat: ShaderMaterial

func setup(stage: Node3D,arms: Node3D):
	rig=arms
	original=arms.env.sky
	screen=SubViewport.new()
	screen.size=Vector2i(192,192)
	screen.gui_disable_input=true
	screen.own_world_3d=false
	screen.render_target_update_mode=SubViewport.UPDATE_DISABLED
	screen.use_hdr_2d=true
	screen.msaa_3d=Viewport.MSAA_DISABLED
	add_child(screen)
	screen.world_3d=stage.get_world_3d()
	camera=Camera3D.new()
	screen.add_child(camera)
	camera.cull_mask=1
	camera.current=true
	camera.set_perspective(90.,.32,3500.)
	sky=Sky.new()
	sky.radiance_size=Sky.RADIANCE_SIZE_64
	sky.process_mode=Sky.PROCESS_MODE_INCREMENTAL
	sky_mat=ShaderMaterial.new()
	sky_mat.shader=preload("res://Shaders/site.gdshader")
	sky.sky_material=sky_mat

func drop():
	site=""
	items.clear()
	generation+=1
	strength=0.
	if rig and rig.env.sky==sky:rig.env.sky=original
	active=false
	screen.render_target_update_mode=SubViewport.UPDATE_DISABLED

func shoot(key: String,stage: Node3D, f: Dictionary):
	drop()
	site=key
	eye=stage.cam.global_position
	environment=stage.env.duplicate()
	environment.tonemap_mode=Environment.TONE_MAPPER_LINEAR
	environment.tonemap_exposure=1.
	environment.glow_enabled=false
	environment.ssr_enabled=false
	environment.ssil_enabled=false
	environment.ssao_enabled=false
	environment.volumetric_fog_enabled=false
	camera.environment=environment
	weight=1.42 if f.level==1 or (f.level==3 and eye.y<0.) else (1.29 if f.ck==90 or f.level==8 else 1.03)
	active=true

func take_face():
	if queue:return
	var n:=items.size()
	var id:=generation
	camera.global_transform=Transform3D(Basis.looking_at(FACES[n],UPS[n]),eye)
	screen.render_target_update_mode=SubViewport.UPDATE_ONCE
	queue=true
	await RenderingServer.frame_post_draw
	queue=false
	if id!=generation or not is_inside_tree():return
	var frame:=screen.get_texture().get_image()
	if not frame or frame.is_empty():
		active=false
		return
	# Vulkan's left-handed cubemap face convention, right-handed cameras.
	frame.flip_x()
	items.append(frame)
	if n<5:return
	active=false
	var texture:=Cubemap.new()
	if texture.create_from_images(items)!=OK:
		items.clear()
		return
	cube=texture
	items.clear()
	levels+=1
	sky_mat.set_shader_parameter(&"district",cube)
	sky_mat.set_shader_parameter(&"gain",weight)
	rig.env.sky=sky

func update(f: Dictionary,stage: Node3D,depot):
	var use:bool=f.quality=="high" and f.state=="play" and not f.get("sortie") and not f.thermal and f.views[0].kind=="world"
	if use:
		var key:="%s:%s:%s:%s"%[f.ck,f.level,f.get("north",""),"surface" if f.level==3 and f.views[0].sky else ""]
		if site!=key and not f.photo:shoot(key,stage,f)
		if active:take_face()
		if not active and cube and rig.env.sky==sky:strength=minf(.97,strength+.10)
	elif site:drop()
	if use:rotation=stage.cam.global_basis
	for id in depot.optics:
		var m: ShaderMaterial=depot.optics[id]
		m.set_shader_parameter(&"siteAmount",strength)
		if use and cube:
			m.set_shader_parameter(&"siteImage",cube)
			m.set_shader_parameter(&"eyeToSite",rotation)

