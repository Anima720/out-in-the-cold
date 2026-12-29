extends Control

# One continuous volume for the cut between the outpost and the airborne camera.
var air:=ShaderMaterial.new()
var ice:=ShaderMaterial.new()
var layer:=SubViewport.new()
var flecks:=MultiMesh.new()

func setup():
	hide()
	air.shader=preload("res://Shaders/crossing.gdshader")
	ice.shader=preload("res://Shaders/iceflecks.gdshader")
	layer.size=Vector2i(16,16)
	layer.render_target_update_mode=SubViewport.UPDATE_DISABLED
	layer.transparent_bg=true
	layer.disable_3d=true
	layer.gui_disable_input=true
	add_child(layer)
	var field:=ColorRect.new()
	field.material=air
	layer.add_child(field)
	field.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	var paper:=TextureRect.new()
	paper.texture=layer.get_texture()
	paper.expand_mode=TextureRect.EXPAND_IGNORE_SIZE
	paper.stretch_mode=TextureRect.STRETCH_SCALE
	paper.mouse_filter=Control.MOUSE_FILTER_IGNORE
	add_child(paper)
	paper.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	var hail:=MultiMeshInstance2D.new()
	var quad:=QuadMesh.new()
	quad.size=Vector2(2.,2.)
	flecks.mesh=quad
	flecks.transform_format=MultiMesh.TRANSFORM_2D
	flecks.instance_count=479
	for i in 479:flecks.set_instance_transform_2d(i,Transform2D.IDENTITY)
	flecks.custom_aabb=AABB(Vector3(-10.,-10.,-1.),Vector3(16400.,16400.,2.))
	hail.multimesh=flecks
	hail.material=ice
	add_child(hail)
	visibility_changed.connect(func():
		layer.render_target_update_mode=SubViewport.UPDATE_ALWAYS if visible else SubViewport.UPDATE_DISABLED)

func update_air(p: Dictionary,bank,dims: Vector2i):
	if p.is_empty():
		hide()
		return
	show()
	var ratio:=minf(p.scale,p.limit/maxi(dims.x,dims.y))
	var res:=Vector2i((Vector2(dims)*ratio).round()).max(Vector2i(2,2))
	if res!=layer.size:layer.size=res
	air.set_shader_parameter(&"field",bank.textures[int(p.field)])
	air.set_shader_parameter(&"slices",int(p.samples))
	air.set_shader_parameter(&"eye",Vector3(p.eye[0],p.eye[1],p.eye[2]))
	for id in ["shutter","feather","surge"]:air.set_shader_parameter(id,p[id])
	for mat in [ice,air]:
		mat.set_shader_parameter(&"squall",Vector3(p.squall[0],p.squall[1],p.squall[2]))
		mat.set_shader_parameter(&"centre",Vector2(p.centre[0],p.centre[1]))
		mat.set_shader_parameter(&"aspect",p.aspect)
		mat.set_shader_parameter(&"roll",p.roll)
	flecks.visible_instance_count=int(p.count)
	ice.set_shader_parameter(&"dims",Vector2(dims))
	ice.set_shader_parameter(&"seeds",bank.textures[int(p.seeds)])
	ice.set_shader_parameter(&"strength",p.strength)
	ice.set_shader_parameter(&"travel",p.travel)
