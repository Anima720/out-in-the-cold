extends SceneTree
# Feed actual pooled Godot meshes through the start, end and intermediate
# sleeper layouts of many cuts, then compare against the R2 track-builder.
var art
var eye
var peak:=0
var samples:=0
var checked:=0
func _initialize():
	call_deferred("sample")
func sample():
	art=load("res://landmarks.gd").new()
	eye=Camera3D.new()
	root.add_child(art)
	root.add_child(eye)
	for grade in [0,1,2]:
		var radius:float=[24.,37.,52.][grade]
		for fracture in [0.,3.6,7.99,14.8,18.05,24.71,39.74,45.47,51.328,73.09,79.992]:
			var cut:float=320.+fracture
			for j in range(-34,52):
				var route:float=snappedf(cut+j*4.079+.235,.001)
				var frame:={"route":route,"cut":cut,"cross":90.}
				art.rail_field(frame,eye,grade==0,grade==2)
				peak=maxi(peak,art.racks)
				samples+=1
				var seen:={}
				for o in art.carriers:
					if not o.visible:continue
					var kind:String=o.mesh.surface_get_name(0)
					var d:float=-o.position.z
					var span:float=o.mesh.get_aabb().size.z
					if kind.begins_with("bank"):
						if d+span>cut and d<cut+90.:
							return fail("bank spans gap",d,cut,kind)
						continue
					var n:=10 if kind.begins_with("way") else (3 if kind=="joint3" else 1)
					if d+n*.65>cut+.0002 and d<cut+90.-.0002:
						return fail("rail spans gap",d,cut,kind)
					for q in n:
						var tie:=roundi((d+.3+q*.65)*1000.)
						if seen.has(tie):return fail("duplicate tie",d,cut,kind)
						seen[tie]=true
				var section:=floori(route/80.)
				for k in range(section-1,section+2):
					for edges in [[k*80.,minf(cut,k*80.+80.)],[maxf(cut+90.,k*80.),k*80.+80.]]:
						var start:float=edges[0]
						var finish:float=edges[1]
						for q in maxi(0,floori((finish-start)/.65)):
							var d:=start+.3+q*.65
							if absf(d-route)>radius-2.3:continue
							checked+=1
							if not seen.has(roundi(d*1000.)):return fail("missing sleeper",d,cut,str(grade))
				if seen.size()>0 and absf(art.train.position.z-route)>.0005:
					return fail("wrong scroll",art.train.position.z,cut,"route")
	print("PASS ",samples," updates, ",checked," sleeper positions. Peak ",peak," of ",art.carriers.size()," carriers")
	quit()
func fail(issue:String,d:float,cut:float,kind:String):
	push_error("%s at %.4f, cut %.4f for %s" % [issue,d,cut,kind])
	quit(1)
