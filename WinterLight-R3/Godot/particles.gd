extends Node3D
const Flurry=preload("res://Shaders/flurry.gdshader")
const Dust=preload("res://Shaders/powder.gdshader")
const Facets=preload("res://Shaders/facets.gdshader")
const Chips=preload("res://impact_fragments.gd")
const Tracer=preload("res://Shaders/streaks.gdshader")
const Batches=preload("res://Shaders/billows.gdshader")
const Fire=preload("res://Shaders/combustion.gdshader")
const Soot=preload("res://Shaders/soot.gdshader")
var shade: MeshInstance3D
const LAYERS=["vapor","flare","smoulder","smoke","glow","blast","streak","halo"]
var additive: Shader
var quad:=QuadMesh.new()
var sprites:={}
var active:={}
var snow: MultiMeshInstance3D
var snow_shader: ShaderMaterial

func _ready():
	quad.size=Vector2.ONE
	additive=Shader.new()
	additive.code=Batches.code.replace("blend_mix","blend_add")
	snow=holder()
	snow.layers=4
	snow_shader=ShaderMaterial.new()
	snow_shader.shader=Flurry
	snow_shader.render_priority=15
	snow.material_override=snow_shader
	snow.hide()

func holder()->MultiMeshInstance3D:
	var part:=MultiMeshInstance3D.new()
	part.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	part.custom_aabb=AABB(Vector3(-18000,-18000,-18000),Vector3(36000,36000,36000))
	part.ignore_occlusion_culling=true
	add_child(part)
	return part

func create(name_key: String, kind: String)->MultiMeshInstance3D:
	var node:=holder()
	var mat:=ShaderMaterial.new()
	mat.shader=Tracer if kind=="streak" else (additive if kind in ["flare","glow","halo"] else Batches)
	mat.render_priority=9 if kind in ["flare","glow","streak","halo"] else 6
	if kind=="dust":mat.shader=Dust
	elif kind=="fragments":mat.shader=Facets
	elif kind=="smoulder":
		mat.shader=Fire
		mat.render_priority=7
	elif kind!="streak":mat.set_shader_parameter(&"layer",LAYERS.find(kind))
	node.material_override=mat
	var mm:=MultiMesh.new()
	mm.transform_format=MultiMesh.TRANSFORM_3D
	mm.use_colors=true
	mm.use_custom_data=true
	mm.mesh=Chips.field() if kind=="fragments" else quad
	node.multimesh=mm
	sprites[name_key]=node
	return node

func point(a: Array)->Vector3:
	return Vector3(a[0],a[1],a[2])

func flurry(bank,s: Dictionary):
	var mesh: MultiMesh=bank.instances[int(s.id)]
	if snow.multimesh!=mesh:
		mesh.mesh=quad
		snow.multimesh=mesh
	if mesh.visible_instance_count!=int(s.n):mesh.visible_instance_count=int(s.n)
	snow_shader.set_shader_parameter(&"drift",point(s.offset))
	snow_shader.set_shader_parameter(&"wind",point(s.wind))
	snow_shader.set_shader_parameter(&"sway",s.t)
	snow_shader.set_shader_parameter(&"density",s.alpha)
	snow_shader.set_shader_parameter(&"diameter",s.size)
	snow_shader.set_shader_parameter(&"darkness",s.night)
	snow_shader.set_shader_parameter(&"storm",s.storm)
	snow_shader.set_shader_parameter(&"intro",s.intro)
	snow_shader.set_shader_parameter(&"inside",s.boxes.size())
	if not s.boxes.is_empty():
		var lower:=PackedVector3Array()
		var upper:=PackedVector3Array()
		lower.resize(4)
		upper.resize(4)
		for i in mini(4,s.boxes.size()):
			lower[i]=point(s.boxes[i][0])
			upper[i]=point(s.boxes[i][1])
		snow_shader.set_shader_parameter(&"corners_min",lower)
		snow_shader.set_shader_parameter(&"corners_max",upper)

func vectors(items: Array)->PackedVector4Array:
	var result:=PackedVector4Array()
	for a in items:result.append(Vector4(a[0],a[1],a[2],a[3]))
	return result

func darken(bank,a: Dictionary):
	if not shade:
		shade=MeshInstance3D.new()
		shade.mesh=quad
		shade.ignore_occlusion_culling=true
		shade.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		shade.custom_aabb=AABB(Vector3(-18000,-18000,-18000),Vector3(36000,36000,36000))
		shade.material_override=ShaderMaterial.new()
		shade.material_override.shader=Soot
		shade.material_override.render_priority=-114
		shade.layers=4
		add_child(shade)
	shade.show()
	var m: ShaderMaterial=shade.material_override
	m.set_shader_parameter(&"sootField",bank.textures[int(a.field)])
	m.set_shader_parameter(&"sootDir",point(a.sun))
	m.set_shader_parameter(&"sootCount",int(a.count))
	m.set_shader_parameter(&"sootSphere",vectors(a.shapes))
	m.set_shader_parameter(&"sootState",vectors(a.state))

func apply(bank,view: Dictionary):
	if view.has("soot"):darken(bank,view.soot)
	elif shade:shade.hide()
	snow.visible=view.has("ice")
	if snow.visible:flurry(bank,view.ice)
	var current:={}
	for buf in view.fx:
		var kind: String=buf[0]
		var key:=kind+str(buf[4]) if buf.size()>4 else kind
		var part: MultiMeshInstance3D=sprites.get(key)
		if part==null:part=create(key,kind)
		part.show()
		current[key]=true
		var mm:=part.multimesh
		var offset:=int(buf[1])
		var count:=int(buf[2])
		var tex:=int(buf[3])
		if mm.instance_count<count:mm.instance_count=nearest_po2(count)
		var upload: PackedFloat32Array=bank.poses.slice(offset,offset+20*count)
		upload.resize(mm.instance_count*20)
		mm.buffer=upload
		mm.visible_instance_count=count
		var mat: ShaderMaterial=part.material_override
		if kind=="fragments":continue
		if kind=="smoulder":
			var p: Dictionary=view.smoke
			mat.set_shader_parameter(&"smokeField",bank.textures[tex])
			mat.set_shader_parameter(&"gasLamp",vectors(p.lamps))
			mat.set_shader_parameter(&"day",p.day)
			mat.set_shader_parameter(&"steps",p.steps)
			mat.set_shader_parameter(&"gasKind",p.kind)
			mat.set_shader_parameter(&"keyDir",point(p.sun))
			continue
		mat.set_shader_parameter(&"mist",float(view.density))
		if tex and bank.textures.has(tex):mat.set_shader_parameter(&"atlas",bank.textures[tex])
	for key in active:
		if not current.has(key):sprites[key].hide()
	active=current

