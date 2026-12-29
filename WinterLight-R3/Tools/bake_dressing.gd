extends SceneTree
# Offline converter. Input data only exists under QA. The exported game
# opens native ArrayMesh and ImageTexture resources with no runtime conversion.
func _initialize():
	var folder:=ProjectSettings.globalize_path("res://../QA/artwork")
	var dest:="res://Scenery"
	DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path(dest))
	var written:=0
	for entry in DirAccess.get_files_at(folder):
		if not entry.ends_with(".dat"):continue
		var fd:=FileAccess.open(folder.path_join(entry),FileAccess.READ)
		var name:=entry.get_basename()
		var result:Resource
		var n:=fd.get_32()
		var m:=fd.get_32()
		if name.begins_with("field_") or name.begins_with("shadow_"):
			var mono:=name.begins_with("shadow_")
			var im:=Image.create_from_data(n,m,false,Image.FORMAT_R8 if mono else Image.FORMAT_RGBA8,fd.get_buffer(n*m*(1 if mono else 4)))
			if im.generate_mipmaps()!=OK:
				push_error("Cannot build mip chain")
				quit(1)
				return
			result=ImageTexture.create_from_image(im)
		else:
			var ar=[]
			ar.resize(Mesh.ARRAY_MAX)
			ar[Mesh.ARRAY_VERTEX]=fd.get_buffer(n*12).to_vector3_array()
			ar[Mesh.ARRAY_NORMAL]=fd.get_buffer(n*12).to_vector3_array()
			var tint:=fd.get_buffer(n*12).to_vector3_array()
			var colours:=PackedColorArray()
			colours.resize(n)
			for i in n:
				var rgb:Vector3=tint[i]
				colours[i]=Color(rgb.x,rgb.y,rgb.z,1)
			ar[Mesh.ARRAY_COLOR]=colours
			ar[Mesh.ARRAY_TEX_UV]=fd.get_buffer(n*8).to_vector2_array()
			ar[Mesh.ARRAY_INDEX]=fd.get_buffer(m*4).to_int32_array()
			var mesh:=ArrayMesh.new()
			mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,ar)
			mesh.surface_set_name(0,name)
			result=mesh
		if fd.get_position()!=fd.get_length() or ResourceSaver.save(result,dest.path_join(name+".res"),ResourceSaver.FLAG_COMPRESS)!=OK:
			push_error("Cannot save "+name)
			quit(1)
			return
		fd.close()
		written+=1
	print("Baked ",written," native R3 resources")
	quit(0 if written>0 else 1)
