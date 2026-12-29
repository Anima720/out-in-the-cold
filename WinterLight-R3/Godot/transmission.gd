extends SubViewport
# The sun-facing footprint is evaluated once per weather/lighting change,
# shared by both eyes and every material. No work is done under the mine.
var surface:=ShaderMaterial.new()
var previous:={}
var updates:=0
var enabled:=false
var filter_x:Vector4
var filter_y:Vector4
var incident:Vector4

func setup():
	name="SunTransmission"
	size=Vector2i(192,192)
	disable_3d=true
	gui_disable_input=true
	use_hdr_2d=true
	render_target_update_mode=SubViewport.UPDATE_DISABLED
	surface.shader=preload("res://Shaders/solar.gdshader")
	var sheet:=ColorRect.new()
	sheet.size=Vector2(size)
	sheet.material=surface
	add_child(sheet)
	RenderingServer.global_shader_parameter_set(&"sky_filter",get_texture())

func v4(a:Array)->Vector4:
	return Vector4(a[0],a[1],a[2],a[3])

func disable():
	if not enabled:return
	enabled=false
	incident=Vector4.ZERO
	RenderingServer.global_shader_parameter_set(&"sky_light",incident)

func apply(view:Dictionary,bank):
	if not view.has("clouds") or not view.sky:
		disable()
		return
	var w:Dictionary=view.clouds
	var id:=int(w.key)
	if bank.pending.has(id):bank.finish_map(id)
	if not bank.textures.has(id):
		disable()
		return
	var eye:Transform3D=bank.pose(int(view.eye))
	RenderingServer.global_shader_parameter_set(&"sky_eye",eye.origin)
	if enabled and previous==w:return
	filter_x=v4(w.x)
	filter_y=v4(w.y)
	incident=Vector4(w.sun[0],w.sun[1],w.sun[2],w.weight)
	RenderingServer.global_shader_parameter_set(&"sky_axis_u",filter_x)
	RenderingServer.global_shader_parameter_set(&"sky_axis_v",filter_y)
	RenderingServer.global_shader_parameter_set(&"sky_light",incident)
	enabled=true
	if previous==w:return
	previous=w
	for k in ["origin","across","up"]:
		surface.set_shader_parameter(k,Vector2(w[k][0],w[k][1]))
	surface.set_shader_parameter(&"uT",w.drift[0])
	surface.set_shader_parameter(&"uPolar",w.drift[1])
	surface.set_shader_parameter(&"uStormSky",w.drift[2])
	surface.set_shader_parameter(&"lattice",bank.textures[id])
	render_target_update_mode=SubViewport.UPDATE_ONCE
	updates+=1

func _exit_tree():
	disable()
	RenderingServer.global_shader_parameter_set(&"sky_filter",null)
