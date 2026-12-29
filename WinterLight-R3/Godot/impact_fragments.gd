extends RefCounted

# One immutable field of irregular eight-facet chips. Each event is a single
# MultiMesh transform. Slot order spreads the lower quality subsets evenly.
static func field()->ArrayMesh:
	var random:=RandomNumberGenerator.new()
	random.seed=783125
	var pts:=PackedVector3Array()
	var normals:=PackedVector3Array()
	var labels:=PackedVector2Array()
	var phases:=PackedVector2Array()
	for slot in 44:
		var label:=Vector2(float(slot),random.randf())
		var phase:=Vector2(random.randf(),random.randf())
		var ring: Array[Vector3]=[]
		for j in 4:
			var a:=j*PI*.5+random.randf_range(-.26,.26)
			var r:=random.randf_range(.59,1.08)
			ring.append(Vector3(cos(a)*r,sin(a)*r,random.randf_range(-.21,.21)))
		for s in [-1.,1.]:
			var tip:=Vector3(random.randf_range(-.42,.42),random.randf_range(-.32,.32),s*random.randf_range(.49,.94))
			for j in 4:
				var a:=ring[j]
				var b:=ring[(j+1)%4]
				var n: Vector3=(a-tip).cross(b-tip).normalized()*s
				# Godot's front winding is clockwise.
				for vertex in [tip,b if s>0 else a,a if s>0 else b]:
					pts.append(vertex)
					normals.append(n)
					labels.append(label)
					phases.append(phase)
	var arrays: Array=[]
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX]=pts
	arrays[Mesh.ARRAY_NORMAL]=normals
	arrays[Mesh.ARRAY_TEX_UV]=labels
	arrays[Mesh.ARRAY_TEX_UV2]=phases
	var mesh:=ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,arrays)
	return mesh

