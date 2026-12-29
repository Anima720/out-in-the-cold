extends SceneTree
func _initialize():
	var base=load("res://surface.gdshader")
	print("SURFACE ",base.get_shader_uniform_list().size())
	var generated=Shader.new()
	generated.code=base.code.replace("render_mode cull_back,","render_mode cull_disabled,").replace("// ALPHAPASS","ALPHA=col.a;")
	print("LAYER ",generated.get_shader_uniform_list().size())
	var terrain=Shader.new()
	terrain.code=base.code.replace("shader_type spatial;","shader_type spatial;\n#define SITE")
	print("LAYER site ",terrain.get_shader_uniform_list().size())
	var basin=Shader.new()
	basin.code=base.code.replace("shader_type spatial;","shader_type spatial;\n#define SITE\n#define BASIN")
	print("LAYER valley ",basin.get_shader_uniform_list().size())
	var work=Shader.new()
	work.code=base.code.replace("shader_type spatial;","shader_type spatial;\n#define WORKS")
	print("LAYER buildings ",work.get_shader_uniform_list().size())
	for file in DirAccess.get_files_at("res://Shaders"):
		if not file.ends_with(".gdshader"):continue
		var s=load("res://Shaders/"+file)
		print("COMPILE ",file)
		var mat=ShaderMaterial.new()
		mat.shader=s
		print(s.get_shader_uniform_list().size())
	quit()

