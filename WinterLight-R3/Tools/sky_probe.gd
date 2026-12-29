extends SceneTree
var app
var folder:=OS.get_environment("WINTER_QA")
var start:=0

func _initialize():
	app=load("res://winter.tscn").instantiate()
	root.add_child(app)
	start=Time.get_ticks_msec()
	explore.call_deferred()

func snap(tag:String):
	for i in 4:await process_frame
	await RenderingServer.frame_post_draw
	root.get_texture().get_image().save_jpg(folder.path_join(tag+".jpg"),.94)

func explore():
	while app.received<20:await process_frame
	app.bus.send({"diagnostic":{"ck":0,"god":true,"freeze":true,"quality":"medium"}})
	while app.frame.stage!="world":await process_frame
	app.bus.send({"diagnostic":{"skip":3.1}})
	for i in 18:await process_frame
	var scene=app.views[0]
	var native=scene.cam
	var obj:MeshInstance3D
	var mat:ShaderMaterial
	var sky:MeshInstance3D
	for o in app.frame.views[0].items:
		var desc=app.bank.attrs[int(o[2])]
		if not "special" in desc:continue
		if desc.special=="ridge":
			obj=scene.actors[int(o[0])]
			mat=obj.material_override
			print("ridge ",obj.global_transform,obj.get_aabb(),obj.custom_aabb," visible ",obj.is_visible_in_tree()," material ",mat.shader.resource_path," priority ",mat.render_priority)
		if desc.special=="polar":sky=scene.actors[int(o[0])]
	print("CAM ",native.global_transform," far ",native.far," fog ",scene.env.fog_density," pass ",native.cull_mask," vis ",mat.get_shader_parameter("vis")," horizon ",mat.get_shader_parameter("fogC"))
	app.interface.hide()
	await snap("before")
	var shader:=mat.shader
	var mark:=Shader.new()
	mark.code="shader_type spatial;render_mode unshaded,cull_disabled,fog_disabled,depth_draw_never;void fragment(){ALBEDO=vec3(1.,.012,.03);ALPHA=.9;}"
	mat.shader=mark
	await snap("locator")
	mark.code=mark.code.replace("depth_draw_never","depth_draw_never,depth_test_disabled")
	await snap("depth")
	mat.shader=shader
	sky.hide()
	await snap("nosky")
	sky.show()
	mat.render_priority=60
	await snap("last")
	mark.code=shader.code.replace("ALPHA=density;","ALPHA=1.;")
	mat.shader=mark
	await snap("opaque")
	mark.code=shader.code.replace("ALPHA=density;","").replace("depth_draw_never","depth_draw_opaque")
	await snap("terrain")
	quit()

func _process(_dt):
	if app.failed_text!="" or Time.get_ticks_msec()-start>48000:quit(5)
	return false
