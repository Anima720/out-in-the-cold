extends Node3D
# Project nearby scene occluders into the weapon shadow atlas. They never
# write viewmodel colour or depth. Camera FOV changes do not move the shadow.
var active:=0
var pool: Array[MeshInstance3D]=[]
var clusters: Array[MultiMeshInstance3D]=[]
var single:=0
var many:=0

func borrow(instanced: bool)->GeometryInstance3D:
	var group: Array=clusters if instanced else pool
	var index:=many if instanced else single
	if instanced:many+=1
	else:single+=1
	if group.size()>index:
		var prior: GeometryInstance3D=group[index]
		if not prior.visible:prior.show()
		return prior
	var proxy: GeometryInstance3D=MultiMeshInstance3D.new() if instanced else MeshInstance3D.new()
	if not instanced:proxy.skeleton=NodePath("")
	proxy.layers=8
	proxy.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_SHADOWS_ONLY
	add_child(proxy)
	group.append(proxy)
	return proxy

func trim(group: Array,used: int):
	for n in range(used,group.size()):
		var proxy: GeometryInstance3D=group[n]
		if not proxy.visible:break
		proxy.hide()
		proxy.material_override=null
		if proxy is MeshInstance3D:proxy.mesh=null
		else:proxy.multimesh=null

func cover(world,arms,v: Dictionary):
	var lamp: DirectionalLight3D=world.key_light
	var main: DirectionalLight3D=arms.key_light
	if not lamp or not main or not lamp.shadow_enabled:return
	var position_eye: Vector3=world.cam.position
	var ray: Vector3=lamp.basis.z.normalized()
	var stop:=position_eye+ray*52.
	var ref: Transform3D=arms.cam.transform*world.cam.transform.affine_inverse()
	# R2 tips the close key up a few degrees. Rotate the duplicate geometry
	# around the eye to keep its projected occlusion aligned with sunlight.
	var correction:=Basis(Quaternion((ref.basis*ray).normalized(),main.basis.z.normalized()))
	var basis_hand:=correction*ref.basis
	transform=Transform3D(basis_hand,arms.cam.position-basis_hand*position_eye)
	for item in v.items:
		if not item[6] or item[4]:continue
		var key:=int(item[2])
		var material: Dictionary=world.depot.attrs[key]
		if material.blend and material.alpha==0:continue
		var source: GeometryInstance3D=world.actors[int(item[0])]
		var inst:bool=item[5]!=0
		if inst and source.multimesh.visible_instance_count>320:continue
		var shape: Mesh=world.depot.geometry[int(item[1])]
		var limit: AABB=source.transform*(source.multimesh.get_aabb() if inst else shape.get_aabb())
		if limit.grow(.96).intersects_segment(position_eye,stop)==null:continue
		var duplicate_shape:=borrow(inst)
		if inst:
			if duplicate_shape.multimesh!=source.multimesh:duplicate_shape.multimesh=source.multimesh
		elif duplicate_shape.mesh!=shape:duplicate_shape.mesh=shape
		duplicate_shape.transform=source.transform
		var mask: Material=source.material_override if material.alpha>0 else null
		if duplicate_shape.material_override!=mask:duplicate_shape.material_override=mask
	if single+many>0:
		if not main.shadow_enabled:arms.arm_shadow(main)
		main.directional_shadow_pancake_size=58.
		main.shadow_opacity=.91 if arms.high else .82

func sync(world,arms,view: Dictionary,draw: bool):
	single=0
	many=0
	if draw and not arms.low and view.sky:cover(world,arms,view)
	trim(pool,single)
	trim(clusters,many)
	active=single+many
