extends SceneTree
# External driver. Kept outside res:// and never included in exports.
var project
var steps: Array=[]
var next:=0
var start:=0
var t0:=0
var last:=0
var work:=OS.get_environment("WINTER_QA")
var path: String
var stats: FileAccess
var last_stage:=""
var last_tick:=0
var record:=false
var base_time:=0

func _initialize():
	var args=OS.get_cmdline_user_args()
	if args.size()==0 or not work:
		print("FAILED missing test schedule")
		quit(1)
		return
	path=args[0]
	steps=JSON.parse_string(FileAccess.get_file_as_string(path))
	stats=FileAccess.open(work.path_join("telemetry.jsonl"),FileAccess.WRITE)
	project=load("res://winter.tscn").instantiate()
	root.add_child(project)
	start=Time.get_ticks_msec()
	t0=start
	base_time=start

func snapshot(file: String):
	await RenderingServer.frame_post_draw
	var im=root.get_texture().get_image()
	if file.ends_with(".png"):im.save_png(work.path_join(file))
	else:im.save_jpg(work.path_join(file),.955)

func log_frame():
	var f=project.frame.duplicate()
	for k in ["materials","changes","bones","views"]:f.erase(k)
	f["at"]=Time.get_ticks_msec()-start
	f["rendered"]=Engine.get_frames_drawn()
	f["instance_count"]=RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_OBJECTS_IN_FRAME)
	f["primitives"]=RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_PRIMITIVES_IN_FRAME)
	f["draws"]=RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME)
	f["mem"]=RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_VIDEO_MEM_USED)
	f["transferred"]=project.bus.traffic
	f["painted"]=project.painted
	f["area"]=project.hud_area
	f["geom"]=project.bank.geometry.size()
	f["mats"]=project.bank.surfaces.size()
	f["skeletons"]=project.bank.skeletons.size()
	f["texture"]=project.bank.textures.size()
	f["active"]=project.views[0].recent.size()
	f["views"]=project.frame.views.map(func(v):return [v.kind,v.items.size(),v.lights.size()])
	f["step_number"]=next
	f["clock_ok"]=project.accurate_clock
	f["dims"]=[root.size.x,root.size.y]
	f["pace"]=project.pace_dt
	f["fresh_ms"]=project.present_interval
	f["vsync"]=DisplayServer.window_get_vsync_mode()
	if project.views[0].cam:
		var look:Vector3=-project.views[0].cam.global_basis.z
		f["look"]=[look.x,look.y,look.z]
	stats.store_line(JSON.stringify(f))

func event(step):
	if step.has("save"):
		snapshot(step.save)
		print("Photo ",step.save," at ",project.received," ",project.frame.get("stage")," ",project.frame.get("clock")," parts ",project.views[0].recent.size()," tris ",project.views[0].triangles)
	if step.has("dump"):
		var save=FileAccess.open(work.path_join(step.dump),FileAccess.WRITE)
		var info=project.frame.duplicate()
		info["all_materials"]=project.bank.attrs
		info["geometry"]={}
		for id in project.bank.geometry:
			info.geometry[id]=[project.bank.geometry[id].resource_name,project.bank.triangles[id]]
		save.store_string(JSON.stringify(info))
		save.close()
	if step.has("send"):project.bus.send(step.send)
	if step.has("key"):
		var k=InputEventKey.new()
		k.physical_keycode=OS.find_keycode_from_string(step.key)
		k.keycode=k.physical_keycode
		k.pressed=step.get("down",true)
		project._input(k)
		if not step.has("down"):
			k.pressed=false
			project._input(k)
	if step.has("click"):
		var pos=Vector2(step.click[0],step.click[1])
		var motion=InputEventMouseMotion.new()
		motion.position=pos
		project._input(motion)
		var m=InputEventMouseButton.new()
		m.position=pos
		m.button_index=step.get("button",1)
		m.pressed=step.get("down",true)
		project._input(m)
		if not step.has("down"):
			m.pressed=false
			project._input(m)
	if step.has("motion"):
		var m=InputEventMouseMotion.new()
		m.screen_relative=Vector2(step.motion[0],step.motion[1])
		project._input(m)
	if step.has("resize"):root.size=Vector2i(step.resize[0],step.resize[1])
	if step.has("fps"):Engine.max_fps=int(step.fps)
	if step.has("quit"):
		stats.flush()
		print("DONE ",project.received," elapsed ",Time.get_ticks_msec()-start," ms")
		quit(0)

func _process(_delta):
	if not is_instance_valid(project) or not project.has_method("read_packet"):return true
	var now=Time.get_ticks_msec()
	if project.failed_text!="" or now-t0>60000:
		print("FAILED at ",next," ",project.failed_text.left(500))
		quit(2)
		return true
	if not project.received or project.received==last_tick:return false
	last_tick=project.received
	log_frame()
	var stage=str(project.frame.stage)+"/"+str(project.frame.get("ck"))+" "+str(project.frame.get("paused"))
	if stage!=last_stage:
		print("STATE ",last_tick," ",stage," ms=",now-start)
		last_stage=stage
		stats.flush()
	if next>=steps.size():quit(0);return true
	var step=steps[next]
	if last_tick-last<step.get("after",1) or now-t0<step.get("ms",0):return false
	if step.has("expect"):
		for k in step.expect:
			if project.frame.get(k)!=step.expect[k]:return false
	event(step)
	next+=1
	last=last_tick
	t0=now
	return false

