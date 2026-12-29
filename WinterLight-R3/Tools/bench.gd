extends SceneTree
# Measures changed world states and actual presented Godot frames separately.
# Offscreen window on the same physical GPU, uncoupled from browser FPS.
var app
var profile:=OS.get_environment("WINTER_QA")
var log_file: FileAccess
var plan: Array
var i:=-1
var phase:=0
var start:=0
var base:=0
var last:=0
var drawn:=0
var ticks:=0
var before:=0
var bytes:=0
var streaming:=0
var last_quality:=""
var sample_us:=0
var peak_units:=0
var peak_actors:=0
var first_sim:=0.
var observed:=0
var serial:=0
var actual:=0
var metrics: Array=[]
var first_tick:=0
var saved:=false
var delayed: Dictionary={}
class TimedBank:
	extends "res://depot.gd"
	var stats: FileAccess
	var number:=0
	var live:=false
	func resource(kind: int,m: Dictionary,b: PackedByteArray):
		var at:=Time.get_ticks_usec()
		super.resource(kind,m,b)
		var usec:=Time.get_ticks_usec()-at
		if live and (kind in [1,2] or usec>400):
			stats.store_line(JSON.stringify([number+1,kind,m.id,m.get('name',''),b.size(),usec,m.get("w",0),m.get("h",0),m.get("fmt",-1)]))
	func prepare(f: Dictionary,data: PackedByteArray):
		var at:=Time.get_ticks_usec()
		number=f.serial
		super.prepare(f,data)
		var usec:=Time.get_ticks_usec()-at
		if live and (not f.materials.is_empty() or usec>2000):
			stats.store_line(JSON.stringify([number,3,shaders.size(),f.get('ck'),f.materials.size(),usec,geometry.size(),surfaces.size(),textures.size()]))
var trace_keys:=[]

func _initialize():
	plan=JSON.parse_string(FileAccess.get_file_as_string(OS.get_cmdline_user_args()[0]))
	# Windows may cap the initial decorated window below the desktop height.
	# Exercise an exact-sized offscreen back buffer without changing monitors.
	if plan[0].has("window"):
		var dims: Array=plan[0].window
		resize_before_sampling(Vector2i(int(dims[0]),int(dims[1])))
	app=load("res://winter.tscn").instantiate()
	if plan[0].get('trace',false):
		app.bank=TimedBank.new()
		app.bank.stats=FileAccess.open(profile.path_join('loads.jsonl'),FileAccess.WRITE)
		app.bank.live=true
		for key in ClassDB.class_get_integer_constant_list("RenderingServer"):
			if key.begins_with("RENDERING_INFO_PIPELINE_COMPILATIONS_"):
				trace_keys.append([key,ClassDB.class_get_integer_constant("RenderingServer",key)])
		print("TRACE ",trace_keys)
	root.add_child(app)
	log_file=FileAccess.open(profile.path_join("samples.jsonl"),FileAccess.WRITE)
	start=Time.get_ticks_msec()
	base=start

func resize_before_sampling(dims: Vector2i):
	await process_frame
	root.borderless=true
	root.position=Vector2i(-7000,-4000)
	root.size=dims

func enter():
	i+=1
	if i>=plan.size():
		print("BENCH COMPLETE")
		quit(0)
		return
	var command=plan[i]
	app.cadence=int(command.get("pace",60 if app.accurate_clock else 0))
	app.latency=int(command.get("latency",1))
	Engine.max_fps=0 if app.cadence else int(command.get("cap",60))
	var action={"ck":int(command.ck),"god":true,"id":"bench"+str(i)}
	if command.has("step"):action.step=command.step
	action.quality=command.get("quality","medium")
	app.bus.send({"diagnostic":action,"uiHz":int(command.get("uiHz",60))})
	base=Time.get_ticks_msec()
	before=app.received
	phase=1
	saved=false

func arm():
	var step:=int(plan[i].get("skip",0))
	var data:={}
	if step>0:data.diagnostic={"skip":step,"interval":.025}
	if plan[i].has("pressure"):
		if not data.has("diagnostic"):data.diagnostic={}
		data.diagnostic.pressure=plan[i].pressure
	if plan[i].has("key"):data.key=[[plan[i].key,true,false,false,false,false]]
	if not data.is_empty():app.bus.send(data)
	base=Time.get_ticks_msec()
	phase=2

func begin_record(now: int):
	if app.frame.get("north")!=plan[i].get("zone",app.frame.get("north")) or app.frame.quality!=plan[i].get("quality","medium"):
		print("FAILED start zone/quality ",i," ",app.frame.get("north")," ",app.frame.quality)
		quit(8)
		return
	if plan[0].has("window"):
		var dims: Array=plan[0].window
		var expected:=Vector2i(int(dims[0]),int(dims[1]))
		if expected!=app.stable or Vector2i(root.get_visible_rect().size)!=expected:
			print("FAILED target ",expected," actual ",app.stable," root ",root.size)
			quit(7)
			return
	print("BEGIN ",plan[i].id," ",app.frame.get("quality"),"  ",app.views[0].triangles," tris  ",app.stable," scale ",root.scaling_3d_scale)
	phase=3
	base=now
	last=Time.get_ticks_usec()
	sample_us=last
	drawn=Engine.get_frames_drawn()
	ticks=app.received
	serial=ticks
	first_tick=app.frame.sim
	first_sim=float(app.frame.clock)
	peak_units=0
	peak_actors=0
	bytes=app.bus.traffic
	streaming=app.bank.streamed
	metrics=[]
	actual=0
	observed=0

func measure(now: int):
	var t:=Time.get_ticks_usec()
	if app.frame.qa.get("probe") or app.frame.qa.get("errors"):
		print("FAILED simulation error ",app.frame.qa)
		quit(3)
		return
	peak_units=maxi(peak_units,int(app.frame.qa.get("activeUnits",0)))
	peak_actors=maxi(peak_actors,int(app.frame.qa.get("actors",0)))
	var step:=int(app.received)-serial
	serial=app.received
	var dt:=float(t-last)*.001
	var changed:=0.
	if step>0:
		observed+=1
		actual+=step
		changed=(t-sample_us)*.001
		sample_us=t
	var world:=root.get_viewport_rid()
	var hands: RID=app.windows[1].get_viewport_rid()
	var gpu:=RenderingServer.viewport_get_measured_render_time_gpu(world)
	var gpu2:=RenderingServer.viewport_get_measured_render_time_gpu(hands)
	metrics.append([dt,changed,step,gpu,gpu2,root.scaling_3d_scale,app.frame.sim,Engine.get_frames_drawn(),app.painted,app.bus.traffic,app.bank.streamed,RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME),app.bus.need,app.bus.kind,app.bus.body.size(),app.frame.qa.cost,Time.get_unix_time_from_system()*1000.,app.sent-app.received,app.hud_area,app.pace_dt,app.oversleep,app.frame.get('ret',0),app.stamp,serial,trace_keys.map(func(key):return RenderingServer.get_rendering_info(key[1])),app.busy_us])
	last=t
	if t-base*1000<1000000*plan[i].get("seconds",6.):return
	var elapsed: float=float(t-base*1000)/1e6
	var draws:=Engine.get_frames_drawn()-drawn
	var f=app.frame
	var result={"id":plan[i].id,"entry":f.ck,"state":f.stage,"wave":f.get("wave"),"mode":f.get("watch"),"quality":f.quality,"width":app.stable.x,"height":app.stable.y,"real":elapsed,"drawn":draws,"fresh":observed,"frames":actual,"simulated":int(f.sim)-first_tick,"stream":app.bus.traffic-bytes,"resources":app.bank.streamed-streaming,"vram":RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_VIDEO_MEM_USED),"rows":metrics}
	result.zone=f.get("north")
	result.peak_units=peak_units
	result.peak_actors=peak_actors
	result.sim_elapsed=float(f.clock)-first_sim
	result.confirmed_clock=app.accurate_clock
	if plan[i].has("pressure") and (peak_units<10 or f.wave!=plan[i].pressure or f.stage!="world" or f.get("watch")!="combat"):
		print("FAILED target load not present ",f.get("wave")," ",peak_units," ",f.get("watch"))
		quit(4)
		return
	log_file.store_line(JSON.stringify(result))
	log_file.flush()
	print("RESULT ",plan[i].id," display %.2f  steps %.2f  fresh %.2f  mbps %.1f"%[draws/elapsed,actual/elapsed,observed/elapsed,float(app.bus.traffic-bytes)/1048576./elapsed])
	if plan[i].has("key"):app.bus.send({"key":[[plan[i].key,false,false,false,false,false]]})
	phase=4
	base=now
	take_photo(plan[i].id)

func take_photo(label: String):
	await RenderingServer.frame_post_draw
	var img=root.get_texture().get_image()
	img.save_jpg(profile.path_join(label+".jpg"),.95)
	saved=true

func _process(_delta):
	if not is_instance_valid(app) or not app.has_method("read_packet"):return true
	var now:=Time.get_ticks_msec()
	if app.failed_text!="" or now-base>50000:
		print("FAILED benchmark ",i," ",phase," ",app.failed_text.left(250))
		quit(3)
		return true
	if not app.received:return false
	match phase:
		0:
			if app.received>=48:
				for vp in [root,app.windows[1],app.windows[2]]:
					RenderingServer.viewport_set_measure_render_time(vp.get_viewport_rid(),true)
				enter()
		1:
			if app.received>before+9 and app.frame.get("ck")==plan[i].ck and app.frame.views and app.frame.qa.get("last")=="bench"+str(i):
				if plan[i].has("zone") and app.frame.get("north")!=plan[i].zone:return false
				arm()
		2:
			if now-base>=plan[i].get("warm",2100):begin_record(now)
		3:measure(now)
		4:
			if saved and now-base>=120:enter()
	return false

