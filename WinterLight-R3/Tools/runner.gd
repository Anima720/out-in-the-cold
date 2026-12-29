extends SceneTree
var app
var folder:=OS.get_environment("WINTER_QA")
var seq:=1
var busy:=false
var input_fence:=0
var start:=Time.get_ticks_msec()
var at:=0
var telemetry: FileAccess
var last:=""
var previous:=0
var registry: FileAccess
var variants:={}

func _initialize():
	if not folder:quit(3);return
	seq=int(OS.get_cmdline_user_args()[0])
	registry=FileAccess.open(folder.path_join("materials-%d.jsonl"%seq),FileAccess.WRITE)
	telemetry=FileAccess.open(folder.path_join("motion-%d.jsonl"%seq),FileAccess.WRITE)
	app=load("res://winter.tscn").instantiate()
	root.add_child(app)
	root.min_size=Vector2i(320,240)
	app.bus.envelope.connect(response)
	RenderingServer.frame_pre_draw.connect(preview_light)
	start=Time.get_ticks_msec()

func send_result(m: Dictionary):
	var path:=folder.path_join("%05d.out"%seq)
	var file=FileAccess.open(path+".tmp",FileAccess.WRITE)
	file.store_string(JSON.stringify(m))
	file.close()
	DirAccess.rename_absolute(path+".tmp",path)
	seq+=1
	busy=false
	at=Time.get_ticks_msec()

var isolate:=""
func preview_light():
	if isolate in ["spindrift","marks"] and app.frame.get("views",[]).size():
		for o in app.frame.views[0].items:
			if app.bank.attrs[int(o[2])].get("special")==isolate:
				app.views[0].actors[int(o[0])].hide()
	if not isolate.is_empty():
		if isolate=="ambient" and app.views[0].key_light:
			app.views[0].key_light.light_volumetric_fog_energy=0.
		if isolate=="self" and app.views[1].key_light:
			for id in app.views[1].recent:app.views[1].actors[id].cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF

func water_capture(token: String):
	await RenderingServer.frame_post_draw
	var main=app.views[0]
	var mirror=main.mirror
	var data:Dictionary={"source":mirror.source,"draws":mirror.frames,"geom":[],"raw":[],"surface":{},"passes":{}}
	if mirror.target:
		var img: Image=mirror.target.get_texture().get_image()
		var bright:=0
		var energy:=0.
		var peak:=0.
		for y in range(0,img.get_height(),3):
			for x in range(0,img.get_width(),3):
				var l:=img.get_pixel(x,y).get_luminance()
				if l>.38:bright+=1
				energy+=l
				peak=maxf(peak,l)
		data.raw=[img.get_width(),img.get_height(),bright,energy,peak]
		img.convert(Image.FORMAT_RGB8)
		img.save_png(folder.path_join(token+"-mirror.png"))
		data.camera=[main.cam.global_position.y,mirror.eye.global_position.y,mirror.eye.cull_mask]
	if app.frame.views:
		var view:Dictionary=app.frame.views[0]
		data.expected=view.get("pumpRoom",[]).size()
		for dto in view.items:
			var obj:GeometryInstance3D=main.actors[int(dto[0])]
			var family:String=app.bank.attrs[int(dto[2])].get("special","")
			if family!="":data.passes[family]=data.passes.get(family,0)+1
			if obj.layers&32768:data.geom.append([int(dto[0]),family])
			if family=="sump":
				var mat:ShaderMaterial=obj.material_override
				for k in ["pulse","waterY","clock","mirrorMode"]:data.surface[k]=mat.get_shader_parameter(k)
				data.surface.plane=obj.global_position.y
				var bloom:PackedVector3Array=mat.get_shader_parameter("ripple")
				data.surface.rings=[]
				for p in bloom:data.surface.rings.append([p.x,p.y,p.z])
	send_result({"value":data})

func response(k,m,_blob):
	if k==0 and m.has("unit") and int(m.unit)==seq:
		send_result(m)

func solar_probe():
	await RenderingServer.frame_post_draw
	var c=app.cloud_bank
	var data:={"ok":c.enabled,"updates":c.updates}
	if c.enabled:
		var tex:Image=c.get_texture().get_image()
		var raw:=PackedFloat32Array()
		for y in tex.get_height():
			for x in tex.get_width():raw.append(tex.get_pixel(x,y).r)
		var a:Vector4=c.filter_x
		var b:Vector4=c.filter_y
		data["grid"]=Marshalls.raw_to_base64(raw.to_byte_array())
		data["n"]=tex.get_width()
		data["u"]=[a.x,a.y,a.z,a.w]
		data["v"]=[b.x,b.y,b.z,b.w]
		data["sun"]=c.previous.sun
		data["route"]=app.frame.route
		data["drift"]=c.previous.drift
	send_result({"value":data})

func measure_snow():
	# Same sample size and thresholds as test_watch_terrain. Inspect the
	# current native framebuffer (the old WebGL canvas is intentionally idle).
	await RenderingServer.frame_post_draw
	var img=root.get_texture().get_image()
	img.resize(720,405,Image.INTERPOLATE_BILINEAR)
	img.convert(Image.FORMAT_RGBA8)
	var b: PackedByteArray=img.get_data()
	var dark:=0
	var bright:=0
	var longest:=0
	for y in 405:
		var run:=0
		for x in 720:
			var i:=4*(y*720+x)
			var value:=maxi(b[i],maxi(b[i+1],b[i+2]))
			if value<=1:
				dark+=1
				run+=1
			else:run=0
			if value>75:bright+=1
			longest=maxi(longest,run)
	send_result({"value":[dark,longest,bright]})

func photo(name: String):
	# Give the offscreen HUD time to finish one raster before reading the Godot window.
	app.bus.send({"fresh":true})
	for i in 8:await process_frame
	await RenderingServer.frame_post_draw
	var img=root.get_texture().get_image()
	var dest:=folder.path_join(name.get_file())
	var rc:=img.save_png(dest) if name.ends_with(".png") else img.save_jpg(dest,.95)
	send_result({"value":rc==OK})

class LumaProbe extends CompositorEffect:
	signal result(values: Dictionary)
	var done:=false
	var field:=false
	var captured:=PackedFloat32Array()
	func _init():
		effect_callback_type=EFFECT_CALLBACK_TYPE_POST_TRANSPARENT
		access_resolved_color=true
	func _render_callback(_phase: int,data: RenderData):
		if done:return
		done=true
		var buf:=data.get_render_scene_buffers() as RenderSceneBuffersRD
		var rd:=RenderingServer.get_rendering_device()
		var sz:=buf.get_internal_size()
		var source:=RDShaderSource.new()
		source.source_compute="""
#version 450
layout(local_size_x=8,local_size_y=8) in;
layout(set=0,binding=0,rgba16f) uniform readonly image2D view;
layout(set=0,binding=1,std430) restrict writeonly buffer Data { float radiance[]; };
void main(){
 ivec2 p=ivec2(gl_GlobalInvocationID.xy);
 radiance[p.x+24*p.y]=imageLoad(view,imageSize(view)/2+p-12).r;
}
"""
		if field:
			source.source_compute=source.source_compute.replace("p.x+24*p.y","p.x+240*p.y").replace("imageSize(view)/2+p-12","ivec2((vec2(p)+.5)*vec2(imageSize(view))/vec2(240.,136.))")
		var shader:=rd.shader_create_from_spirv(rd.shader_compile_spirv_from_source(source))
		var result_buffer:=rd.storage_buffer_create(240*136*4 if field else 24*24*4)
		var pipeline:=rd.compute_pipeline_create(shader)
		var tex:=RDUniform.new()
		tex.uniform_type=RenderingDevice.UNIFORM_TYPE_IMAGE
		tex.binding=0
		tex.add_id(buf.get_color_layer(0))
		var floats:=RDUniform.new()
		floats.uniform_type=RenderingDevice.UNIFORM_TYPE_STORAGE_BUFFER
		floats.binding=1
		floats.add_id(result_buffer)
		var group:=rd.uniform_set_create([tex,floats],shader,0)
		var commands:=rd.compute_list_begin()
		rd.compute_list_bind_compute_pipeline(commands,pipeline)
		rd.compute_list_bind_uniform_set(commands,group,0)
		rd.compute_list_dispatch(commands,30 if field else 3,17 if field else 3,1)
		rd.compute_list_end()
		var raw:=rd.buffer_get_data(result_buffer)
		if field:captured=raw.to_float32_array()
		var data_out:=Array(raw.to_float32_array()) if not field else []
		rd.free_rid(group)
		rd.free_rid(pipeline)
		rd.free_rid(result_buffer)
		rd.free_rid(shader)
		emit_signal.call_deferred(&"result",{"pixels":data_out,"size":[sz.x,sz.y],"bytes":raw.size()})

func guard_measure():
	# Two samplers bracket the lens within the SAME draw, including animated fog.
	var comp: Compositor=app.views[0].cam.compositor
	var prior: Array[CompositorEffect]=comp.compositor_effects.duplicate()
	var before:=LumaProbe.new()
	var after:=LumaProbe.new()
	before.field=true
	after.field=true
	var current: Array[CompositorEffect]=prior.duplicate()
	current.push_front(before)
	current.append(after)
	comp.compositor_effects=current
	await after.result
	comp.compositor_effects=prior
	var centre:=0
	var diff:=0
	var peak:=0.
	for y in 136:
		for x in 240:
			var j:=x+240*y
			var d:=absf(before.captured[j]-after.captured[j])
			if d>.002:diff+=1
			if (x-119.5)**2+(y-67.5)**2<175.:
				if d>.0001:centre+=1
				peak=maxf(peak,d)
	send_result({"value":{"samples":240*136,"changed":diff,"centre":centre,"peak":peak}})

func sample_hdr(f: Dictionary):
	var comp: Compositor=app.views[0].cam.compositor
	var probe:=LumaProbe.new()
	var prev: Array[CompositorEffect]=comp.compositor_effects.duplicate()
	var current: Array[CompositorEffect]=prev.duplicate()
	current.append(probe)
	comp.compositor_effects=current
	var result: Dictionary=await probe.result
	comp.compositor_effects=prev
	var v: Dictionary=f.views[0]
	result["soot"]=v.soot.count if v.has("soot") else 0
	result["smoke"]=v.get("smoke",{})
	send_result({"value":result})

func specular(request: Array):
	await RenderingServer.frame_post_draw
	var a=app.views[int(request[0])].mirror
	if not a.target:
		send_result({"failure":"no planar reflection"})
		return
	var img:Image=a.target.get_texture().get_image()
	# Save an sRGB proof of the raw, linear camera (outside of the game).
	var samples:={}
	for y in range(0,img.get_height(),7):
		for x in range(0,img.get_width(),7):
			samples[img.get_pixel(x,y).to_rgba32()]=true
	img.convert(Image.FORMAT_RGBA8)
	img.linear_to_srgb()
	var ok:=img.save_jpg(folder.path_join(str(request[1]).get_file()),.96)==OK
	send_result({"value":samples.size() if ok else -1})

func compare_lens(effect: String):
	var stage=app.views[1]
	var target: SubViewport=app.windows[1]
	var prior: Compositor=stage.cam.compositor
	var second:=Compositor.new()
	var model=stage.gear.get_script().new()
	model.prepare()
	model.configure(stage.cam.near,stage.cam.far,stage.cam.fov,stage.gear.params.w if effect=="lens" else 0.,[])
	var filters: Array[CompositorEffect]=[model]
	second.compositor_effects=filters
	for i in 4:await RenderingServer.frame_post_draw
	var full: Image=target.get_texture().get_image()
	stage.cam.compositor=second
	for i in 5:await RenderingServer.frame_post_draw
	var flat: Image=target.get_texture().get_image()
	stage.cam.compositor=prior
	model.dispose()
	var centre:=0
	var changed:=0
	var top:=0
	var w:=full.get_width()
	var h:=full.get_height()
	var orig:=full.get_data()
	var simpler:=flat.get_data()
	if full.get_format()!=Image.FORMAT_RGBA8:
		send_result({"failure":"Image format "+str(full.get_format())})
		return
	var radius:=.01*h*h
	for y in h:
		for x in w:
			var j:=(y*w+x)*4+1
			if absi(orig[j]-simpler[j])<=2:continue
			changed+=1
			if (x-.5*w)**2+(y-.5*h)**2<radius:centre+=1
			if y<.038*h:top+=1
	send_result({"value":{"changed":changed,"centre":centre,"top":top,"width":w,"height":h}})

func _process(_delta):
	if not is_instance_valid(app) or not app.has_method("read_packet"):return true
	if app.failed_text!="":
		send_result({"failure":app.failed_text})
		quit(2)
		return true
	if Time.get_ticks_msec()-maxi(at,start)>150000:
		print("FAILED: timeout ",seq)
		quit(2)
		return true
	if app.received<5 or app.received==previous:return false
	previous=app.received
	var f: Dictionary=app.frame
	var tag:=str(f.get("ck"))+"/"+str(f.stage)+"/"+str(f.get("watch"))+"/"+str(f.get("wave"))+"/"+str(f.get("north"))+"/"+str(f.get("sortie"))
	if last!=tag:
		print("Render ",seq," ",tag)
		if f.views and OS.get_environment("R2_LIGHTS")=="1":
			var lights=FileAccess.open(folder.path_join("lighting-%05d.json"%seq),FileAccess.WRITE)
			lights.store_string(JSON.stringify({"stage":tag,"eye":f.get("camera"),"p":f.get("position"),"world":f.get("winter"),"contacts":f.views[0].get("contacts"),"lamps":f.views[0].get("lamps"),"groups":f.views.map(func(v):return v.lights),"fog":[f.views[0].fog,f.views[0].density],"shadows":f.views[0].items.filter(func(o):return o[6]).size()}))
		telemetry.flush()
		last=tag
	for m in f.materials:
		registry.store_line(JSON.stringify([seq,tag,m.id,m.name,m.kind,m.get("special"),m.get("attrs"),m.get("needsPort"),m.get("grouped"),m.get("style"),m.get("family"),m.get("pal",{}).get("landLayers"),m.get("pal",{}).get("landExtra")]))
	var morph:=[]
	for v in f.views:
		for o in v.items:
			if o.size()>8:
				var obj=app.views[int(v.which)].actors[int(o[0])]
				var setpoint: Array=o[8]
				assert(obj.get_blend_shape_count()==setpoint.size(),"Blend count")
				for index in setpoint.size():assert(absf(obj.get_blend_shape_value(index)-setpoint[index])<.00001,"Lost blend pose")
				morph.append([o[0],setpoint])
	var record:={
		"morph":morph,
		"site":[app.site.levels,app.site.items.size(),app.site.strength,app.bank.optics.size()] if "site" in app else null,
		"time":Time.get_ticks_msec()-start,"serial":app.received,"qa":seq,"state":tag,
		"lod":f.get("quality"),"playing":not bool(f.get("paused")),"age":f.get("clock"),
		"views":f.views.map(func(v):return [v.kind,v.items.size(),v.fx.size(),v.lights.size()]),
		"vertices":RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_PRIMITIVES_IN_FRAME),
		"vram":RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_VIDEO_MEM_USED),
		"geometry":app.bank.geometry.size(),"maps":app.bank.textures.size(),"faces":app.views[0].triangles
	}
	telemetry.store_line(JSON.stringify(record))
	# An RPC evaluation takes a different local connection to keyboard
	# events. Acknowledge after the first following pose has arrived, so
	# that an immediate assertion cannot overtake the key on the wire.
	if input_fence and app.received>=input_fence:
		input_fence=0
		send_result({"value":true})
		return false
	if busy:return false
	var path:=folder.path_join("%05d.in"%seq)
	if not FileAccess.file_exists(path):return false
	var payload:=FileAccess.get_file_as_string(path)
	if payload.is_empty():return false
	var parser:=JSON.new()
	if parser.parse(payload)!=OK:return false
	var item: Dictionary=parser.data
	busy=true
	if item.has("quit"):
		telemetry.flush()
		send_result({"value":true})
		quit(0)
	elif item.has("lighting"):
		isolate=item.lighting
		app.overhang.visible=isolate!="outside"
		if "boots" in app.views[0]:app.views[0].boots.visible=isolate!="treads"
		send_result({"value":true})
	elif item.has("poolShot"):water_capture(item.poolShot)
	elif item.has("guard"):guard_measure()
	elif item.has("gearPair"):compare_lens(item.gearPair)
	elif item.has("solar"):solar_probe()
	elif item.has("survey"):
		var s=app.views[0].landmarks
		var active:=[]
		var lamps:=0
		for e in [["mine",s.mine],["relay",s.relay],["rail",s.train],["post",s.signal_box],["yard",s.north_yard]]:
			if e[1].is_visible_in_tree():active.append(e[0])
		for lamp in s.bulbs:
			if lamp.is_visible_in_tree():lamps+=1
		var meshes:=[]
		for obj in s.carriers:
			if obj.is_visible_in_tree():meshes.append([obj.mesh.surface_get_name(0),obj.position.z,obj.mesh.get_aabb().size.z])
		send_result({"value":{"time":f.clock,"step":f.get("ck"),"zone":active,"power":f.get("hutPower"),"bulbs":lamps,"halo":s.lenses.is_visible_in_tree(),"route":f.route,"z":s.train.position.z,"pieces":meshes,"objects":s.desk_objects,"stage":f.stage,"kind":f.views[0].kind if f.views.size() else null,"cut":f.get("cut")}})
	elif item.has("report"):
		var lights:=[]
		var lenses:=[]
		for stage in app.views:
			lights.append(stage.lit.size())
			lenses.append([stage.lens.dof_blur_near_enabled,stage.lens.dof_blur_far_enabled,stage.lens.dof_blur_far_distance])
		var display:=[]
		for v in f.views:
			var stage=app.views[int(v.which)]
			var count_shadow=0
			var omnies:=[]
			for key in stage.lit:
				if stage.lights[key].shadow_enabled:count_shadow+=1
				var light: Light3D=stage.lights[key]
				if light is OmniLight3D and light.visible:omnies.append([light.position.x,light.position.y,light.position.z,light.light_energy])
			var mirror: Dictionary={}
			if "mirror" in stage:
				var a=stage.mirror
				mirror={"source":a.source,"draws":a.frames,"tex":a.serial,"amount":a.amount,"h":a.target.size.y if a.target else 0,"eye":stage.cam.global_position.y,"mirror":a.eye.global_position.y if a.eye else 0}
			var vp=stage.get_viewport().get_visible_rect().size
			display.append({"omni":omnies,"mirror":mirror,"output":app.outputs[2].size.x,"pixels":[vp.x,vp.y],"gas":v.fx.filter(func(x):return x[0]=="smoulder").size(),"kind":v.kind,"at":v.get("flightAt"),"vortices":v.items.filter(func(o):return stage.depot.attrs[int(o[2])].get("special")=="vortex").size(),"shadows":count_shadow,"casters":v.items.filter(func(o):return o[6]).size(),"size":stage.get_viewport().get_visible_rect().size,"ao":stage.env.ssao_enabled,"ssil":stage.env.ssil_enabled,"ssr":stage.env.ssr_enabled,"n":v.items.size(),"special":v.get("battery"),"monitor":v.get("monitor"),"handLens":v.get("handLens"),"contact":stage.gear.params.w if "gear" in stage else 0.,"armed":stage.gear.enabled if "gear" in stage else false})
		var values={"overhang":app.overhang.active if "overhang" in app else 0,"veil":f.get("veil"),"lens":f.get("lens"),"crossing":app.crossing.visible,"passage":f.views[0].get("passage") if f.views.size() else null,"thermal":app.grade.get_shader_parameter(&"heat"),"stage":f.stage,"draw":app.last_draw,"views":display,"serial":app.received,"triangles":app.views[0].triangles,"energy":app.views[0].key_light.light_volumetric_fog_energy if "key_light" in app.views[0] and app.views[0].key_light else 0.,"air":app.views[0].air_gain if "air_gain" in app.views[0] else 0.,"volume":app.views[0].env.volumetric_fog_enabled,"lights":lights,"lenses":lenses,"size":[root.size.x,root.size.y],"pip":app.outputs[2].visible,"site":app.site.levels if "site" in app else 0}
		var arsenal:={}
		if f.views:
			for weapon in f.views[0].get("arsenal",[]):
				var obj: MultiMeshInstance3D=app.views[0].actors.get(int(weapon[0]))
				if obj and obj.visible and obj.multimesh.visible_instance_count>0 and obj.multimesh.mesh:arsenal[weapon[1]]=true
		values["equipment"]=arsenal.keys()
		if f.views and "boots" in app.views[0]:
			var boot=app.views[0].boots
			var on_snow:=[]
			for mark in boot.pool:
				if mark.is_visible_in_tree():on_snow.append([mark.position.x,mark.position.y,mark.position.z,mark.rotation.y,mark.modulate.a])
			var receive:={}
			for snow_object in f.views[0].items:
				if app.views[0].actors[int(snow_object[0])].layers&boot.SURFACE:
					var surface_data:Dictionary=app.bank.attrs[int(snow_object[2])]
					receive[surface_data.get("family",surface_data.get("style",""))]=true
			values.treads=[boot.current,boot.received,boot.spectators,boot.live,receive.keys(),on_snow]
		if f.views:
			var stage=app.views[0]
			for o in f.views[0].items:
				if app.bank.attrs[int(o[2])].get("special")=="marks":
					var pool:MultiMesh=app.bank.instances[int(o[0])]
					var lines:=[]
					if pool.use_custom_data:
						for j in pool.visible_instance_count:
							var cell:=pool.get_instance_custom_data(j)
							if cell.g>.001:lines.append([j,cell.r,cell.g,cell.b])
					values["marks"]=[pool.visible_instance_count,lines]
				if app.bank.attrs[int(o[2])].get("special")=="spindrift":
					var mat=app.bank.surfaces[int(o[2])]
					var gust=mat.get_shader_parameter(&"gust")
					values["spindrift"]=[gust.x,gust.y,gust.z,mat.get_shader_parameter(&"roomCount"),app.bank.triangles[int(o[1])]]
			values["condition"]=[stage.env.ambient_light_energy,stage.env.ambient_light_color.to_html(false),stage.env.tonemap_exposure,stage.env.fog_density]
			values["directions"]=f.views[0].lights.filter(func(l):return int(l[1])<3)

		var site=app.site
		values["probe"]={"key":site.site,"n":site.levels,"active":site.active,"brightness":site.strength,"bound":site.rig.env.sky==site.sky,"weight":site.weight,"format":site.cube.get_format() if site.cube else -1,"width":site.cube.get_width() if site.cube else 0,"faces":site.cube.get_layers() if site.cube else 0}
		send_result({"value":values})
	elif item.has('hdr'):
		sample_hdr(f)
	elif item.has('specular'):
		specular(item.specular)
	elif item.has('snow'):
		measure_snow()
	elif item.has("save"):
		photo(item.save)
	elif item.has("size"):
		root.min_size=Vector2i(320,240)
		root.size=Vector2i(item.size[0],item.size[1])
		send_result({"value":true})
	elif item.has("send"):
		input_fence=app.sent+1
		app.bus.send(item.send)
	else:app.bus.send({"unit":item})
	return false

