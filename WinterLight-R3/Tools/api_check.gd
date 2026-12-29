extends SceneTree
func _initialize():
	for k in ["RenderSceneBuffersRD","CompositorEffect","RenderingDevice","Camera3D","UniformSetCacheRD"]:
		print(k)
		for m in ClassDB.class_get_method_list(k,true):
			var label=String(m.name)
			if label in ["has_texture","get_color_layer","get_internal_size","create_texture","get_cache","get_texture","clear_context","get_view_count","shader_create_from_spirv","compute_list_dispatch","compute_list_set_push_constant","set_frustum","_render_callback"]:
				var fields:=[]
				for a in m.args:fields.append(String(a.name))
				print(label," ",fields)
	quit()
