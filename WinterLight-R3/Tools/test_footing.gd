extends SceneTree
var issues:=0
func check(valid: bool, label: String):
	if not valid:
		if issues<5:printerr(label)
		issues+=1

func _initialize():
	call_deferred("verify")

func verify():
	var depot=load("res://depot.gd").new()
	var test=FileAccess.get_file_as_string(OS.get_environment("WINTER_QA").path_join("footing.json"))
	var rows: Array=JSON.parse_string(test)
	check(rows.size()==20,"count")
	for r in rows:
		var m: Dictionary=r.m
		var id:=int(m.id)
		var count:=int(r.n)
		var live:=int(r.live)
		var size:=int(r.size)
		var frame:=int(r.round)
		if not depot.geometry.has(id):
			var bytes:=PackedByteArray()
			var fields:={"0":[0,12*count],"12":[(12+4*size)*count,12]}
			if size==3:fields["6"]=[count*12,count*12]
			else:
				fields["4"]=[count*12,count*8]
				fields["5"]=[count*20,count*8]
			bytes.resize((12+4*size)*count)
			bytes.append_array(PackedInt32Array([0,1,2]).to_byte_array())
			depot.shape({"id":id,"name":"footing","fields":fields},bytes)
		depot.resource(6,m,Marshalls.base64_to_raw(r.bin))
		await RenderingServer.frame_post_draw
		var mesh: ArrayMesh=depot.geometry[id]
		var a:=mesh.surface_get_arrays(0)
		check(depot.triangles[id]*3==int(m.count),"triangles")
		for i in count:
			var vertex: Vector3=a[0][i]
			if i>=live:check(vertex==Vector3.ZERO,"stale contact")
			else:
				for j in 3:check(vertex[j]==(3*i+j+frame)*.25,"position")
				for j in size:
					var d:float=a[6][i*size+j] if size==3 else a[4+j/2][i][j%2]
					check(d==-(i*size+j+frame)*.125,"attribute "+str([size,frame,i,j,d]))
	for id in range(4):
		var color:=bool(id&1)
		var custom:=bool(id&2)
		var stride:=12+4*int(color)+4*int(custom)
		for k in [3,2,11,7,20,8,1,17]:
			var input:=PackedFloat32Array()
			for j in k*stride:input.append(.25*j)
			depot.batch({"id":id,"n":k,"color":color,"custom":custom},input.to_byte_array())
			var mm: MultiMesh=depot.instances[id]
			check(mm.visible_instance_count==k,"live instances")
			check(mm.buffer.slice(0,input.size())==input,"instance content")
	print("SHADOW / MULTIMESH readback errors ",issues)
	quit(1 if issues>0 else 0)
