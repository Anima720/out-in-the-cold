extends Node3D
const Stage=preload("res://stage.gd")
const Link=preload("res://link.gd")
const Controls=preload("res://controls.gd")
const Depot=preload("res://depot.gd")
const HUD_SHADER=preload("res://hud.gdshader")
var bus:=Link.new()
var controls:=Controls.new()
var bank:=Depot.new()
var views: Array[Stage]=[]
var outputs: Array[TextureRect]=[]
var windows: Array[SubViewport]=[]
var interface: TextureRect
var panels=preload("res://panels.gd").new()
var message: Label
var front=preload("res://front.gd").new()
var black: ColorRect
var film: ColorRect
var tile:=ShaderMaterial.new()
var air_monitor:=ShaderMaterial.new()
var overhang=preload("res://overhang.gd").new()
var crossing=preload("res://crossing.gd").new()
var grade:=ShaderMaterial.new()
var cloud_bank=preload("res://transmission.gd").new()
var site=preload("res://reflections.gd").new()
var canvas: CanvasLayer
var profile: String
var testing:=false
var ready_to_play:=false
var failed_text:=""
var busy_us:=0
var accurate_clock:=false
var deadline:=0
var last_pace:=0
var latency:=1
var cadence:=0
var pace_dt:=16.667
var oversleep:=0
var present_interval:=16.667
var GPU_time:=0.
var last_pose:=0
var stamp:=0
var sent:=0
var received:=0
var frame:={}
var stable:=Vector2i.ZERO
var resize_at:=0
var capture:=false
var previous_window:=Window.MODE_WINDOWED
var last_draw:=0
var has_view:=false
var painted:=0
var last_warning:=""
var hud_area:=0

func full(item: Control):
	canvas.add_child(item)
	item.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	item.mouse_filter=Control.MOUSE_FILTER_IGNORE

func setup_views():
	add_child(cloud_bank)
	cloud_bank.setup()
	air_monitor.shader=preload("res://Shaders/scout.gdshader")
	tile.shader=preload("res://Shaders/tile.gdshader")
	canvas=CanvasLayer.new()
	add_child(canvas)
	for i in 3:
		var stage:=Stage.new()
		if i==0:
			add_child(stage)
			outputs.append(null)
			windows.append(null)
		else:
			var screen:=SubViewport.new()
			screen.size=stable
			screen.render_target_update_mode=SubViewport.UPDATE_DISABLED
			screen.own_world_3d=true
			screen.transparent_bg=i==1
			screen.gui_disable_input=true
			screen.screen_space_aa=Viewport.SCREEN_SPACE_AA_FXAA
			add_child(screen)
			var rect:=TextureRect.new()
			rect.expand_mode=TextureRect.EXPAND_IGNORE_SIZE
			rect.stretch_mode=TextureRect.STRETCH_SCALE
			full(rect)
			rect.hide()
			if i==2:rect.set_anchors_and_offsets_preset(Control.PRESET_TOP_LEFT)
			rect.texture=screen.get_texture()
			outputs.append(rect)
			windows.append(screen)
			screen.add_child(stage)
		stage.setup(bank,i)
		views.append(stage)
	views[1].add_child(overhang)
	add_child(site)
	site.setup(views[0],views[1])
	film=ColorRect.new()
	grade.shader=preload("res://Shaders/finish.gdshader")
	film.material=grade
	film.hide()
	full(film)
	full(crossing)
	crossing.setup()
	black=ColorRect.new()
	black.color=Color.BLACK
	black.hide()
	full(black)
	interface=TextureRect.new()
	interface.expand_mode=TextureRect.EXPAND_IGNORE_SIZE
	interface.stretch_mode=TextureRect.STRETCH_SCALE
	var layer:=ShaderMaterial.new()
	layer.shader=HUD_SHADER
	full(interface)
	panels.setup(interface,layer)
	full(front)
	message=Label.new()
	message.hide()
	message.add_theme_font_override("font",front.face)
	message.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
	message.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
	message.vertical_alignment=VERTICAL_ALIGNMENT_CENTER
	message.add_theme_font_size_override("font_size",21)
	message.add_theme_color_override("font_color",Color("#cedee7"))
	full(message)

func _ready():
	testing=OS.has_environment("WINTER_QA") and OS.get_environment("WINTER_QA").is_absolute_path()
	profile=OS.get_environment("WINTER_QA") if testing else OS.get_user_data_dir()
	accurate_clock=preload("res://cadence.gd").install()
	cadence=60 if accurate_clock else 0
	Engine.max_fps=0 if accurate_clock else 60
	var win:=get_window()
	win.min_size=Vector2i(640,360)
	if not testing and win.mode==Window.MODE_WINDOWED:
		var room:=DisplayServer.screen_get_usable_rect(win.current_screen)
		var units:=clampi(floori(minf(room.size.x/16.,room.size.y/9.)*.94),40,120)
		if win.size.x>units*16 or win.size.y>units*9:
			win.size=Vector2i(16,9)*units
			win.position=room.position+(room.size-win.size)/2
	stable=win.size
	setup_views()
	for target in [win,windows[1],windows[2]]:
		RenderingServer.viewport_set_measure_render_time(target.get_viewport_rid(),true)
	win.size_changed.connect(resizing)
	bus.envelope.connect(read_packet)
	bus.failed.connect(fail)
	bus.start(stable,profile.path_join("Logic"),testing)

func fail(reason: String):
	if failed_text!="":return
	failed_text=reason
	front.hide()
	front.set_process(false)
	message.text="雪线之光  ·  运行中断\n\n"+reason.left(240)+"\n\n按 Esc 退出"
	message.show()
	black.color=Color(.018,.026,.04)
	black.show()
	interface.hide()
	controls.locked=false
	if not testing:Input.mouse_mode=Input.MOUSE_MODE_VISIBLE
	printerr("FAILED ",reason.left(800))

func resizing():
	resize_at=Time.get_ticks_msec()+130

func fit():
	if not ready_to_play:return
	var sz:=get_window().size
	if sz.x<32 or sz.y<32:return
	if sz!=stable:
		stable=sz
		windows[1].size=sz
		bus.send({"size":[sz.x,sz.y]})
	resize_at=0

func read_packet(k: int, meta, blob: PackedByteArray):
	match k:
		0:
			if meta.get("started",false):
				ready_to_play=true
				fit()
				bus.send({"fresh":true})
			if meta.has("error"):fail(meta.error)
			if meta.has("warn"):
				last_warning=meta.warn
				push_warning(last_warning.left(850))
		3:
			stamp=int(Time.get_unix_time_from_system()*1000.)
			var mark:=Time.get_ticks_usec()
			if last_pose:present_interval=clampf((mark-last_pose)*.001,1.,1000.)
			last_pose=mark
			received=int(meta.serial)
			if meta.get("err","")!="":
				fail(meta.err)
				return
			frame=meta
			if controls.locked!=bool(frame.lock):
				controls.locked=bool(frame.lock)
				controls.motion=Vector2.ZERO
				if not testing:Input.mouse_mode=Input.MOUSE_MODE_CAPTURED if controls.locked else Input.MOUSE_MODE_VISIBLE
			render_frame(meta,blob)
		4:paint(meta,blob)
		_:bank.resource(k,meta,blob)

func paint(m: Array, bytes: PackedByteArray):
	if not panels.paint(m,bytes):
		bus.send({"fresh":true})
		return
	hud_area=panels.area
	painted=panels.updates

func commit_ui():
	panels.commit()
	if front.visible and front.fade<0. and panels.atlas.has(Vector2i.ZERO):
		var img: Image=panels.atlas[Vector2i.ZERO].image
		if img.get_pixel(8,8).a>.93:front.finish()

func render_frame(f: Dictionary, blob: PackedByteArray):
	if f.has("retire"):
		for stage in views:stage.retire(f.retire.nodes)
		bank.retire(f.retire)
	if not f.views:
		# Finish queued texture uploads for hidden reinforcements under the
		# original preparation banner, before the mission clock starts.
		if f.materials or f.changes:bank.prepare(f,blob)
		if f.state=="title":hide_stage()
		return
	quality(f)
	bank.prepare(f,blob)
	cloud_bank.apply(f.views[0],bank)
	crossing.update_air(f.views[0].get("passage",{}),bank,stable)
	finish(f)
	has_view=true
	var seen:=[false,false,false]
	for v in f.views:
		var index:=int(v.which)
		seen[index]=true
		if index==0:
			var fade:=float(v.get("fade",1.))
			black.visible=fade<.999
			black.color=Color(0,0,0,1.-fade)
		elif index==2:
			var r: Array=v.get("rect",[0,0,384,216,1440,810])
			var scale2:=Vector2(stable)/Vector2(maxf(1.,r[4]),maxf(1.,r[5]))
			outputs[2].position=Vector2(r[0],r[1])*scale2
			outputs[2].size=Vector2(r[2],r[3])*scale2
			outputs[2].modulate.a=r[6] if r.size()>6 else 1.
			var dims:=Vector2i(outputs[2].size).max(Vector2i(16,16))
			if v.has("battery"):
				var b: Dictionary=v.battery
				dims=Vector2i(b.res[0],b.res[1])
				var ring: Array=b.ring
				tile.set_shader_parameter(&"pulse",Vector4(ring[0],ring[1],ring[2],ring[3]))
				tile.set_shader_parameter(&"flash",b.flash)
				tile.set_shader_parameter(&"pixels",outputs[2].size)
				outputs[2].material=tile
				windows[2].msaa_3d=Viewport.MSAA_DISABLED if b.quality=="low" else Viewport.MSAA_2X
			elif v.has("monitor"):
				var air: Dictionary=v.monitor
				dims=Vector2i(air.res[0],air.res[1])
				outputs[2].material=air_monitor
				air_monitor.set_shader_parameter(&"mask",bank.textures[int(air.mask)])
				air_monitor.set_shader_parameter(&"grains",bank.textures[int(air.noise)])
				air_monitor.set_shader_parameter(&"phase",air.t)
				windows[2].msaa_3d=Viewport.MSAA_DISABLED
			else:
				outputs[2].material=null
				windows[2].msaa_3d=Viewport.MSAA_DISABLED
			if windows[2].size!=dims:windows[2].size=dims
		views[index].show_view(v,f)
	for i in [1,2]:
		outputs[i].visible=seen[i]
		windows[i].render_target_update_mode=SubViewport.UPDATE_ALWAYS if seen[i] else SubViewport.UPDATE_DISABLED
	if not seen[2]:views[2].mirror.drop()
	overhang.sync(views[0],views[1],f.views[0],seen[1] and f.views[1].kind=="hands" and not f.thermal and not f.get("sortie"))
	site.update(f,views[0],bank)
	last_draw=received
	if f.photo and f.photo.get("save",false) and not capture:
		capture=true
		interface.hide()
		save_photo.call_deferred()

func quality(f: Dictionary):
	var high: bool=f.quality=="high"
	var low: bool=f.quality=="low"
	# On 2880 x 1620 panels, rendering 4.7M samples with 2x MSAA leaves
	# almost no slack for air support. Hold a 1440p budget in adaptive
	# high. Fixed high and field photos still use the full output size.
	var cap:=3686400. if high else (1400000. if low else 2650000.)
	var factor:=.85 if low else 1.
	if f.adaptive:factor=minf(factor,sqrt(cap/float(stable.x*stable.y)))*float(f.get("dpr",1.))
	if f.photo:factor=1.
	factor=clampf(factor,.56,1.)
	var screen:=get_viewport()
	var resize:=Viewport.SCALING_3D_MODE_FSR if factor<.98 and not low else Viewport.SCALING_3D_MODE_BILINEAR
	if screen.scaling_3d_mode!=resize:
		screen.scaling_3d_mode=resize
		screen.fsr_sharpness=.68
	if absf(screen.scaling_3d_scale-factor)>.004:screen.scaling_3d_scale=factor
	var aa:=Viewport.MSAA_2X if high else Viewport.MSAA_DISABLED
	if screen.msaa_3d!=aa:screen.msaa_3d=aa
	if windows[1].msaa_3d!=aa:windows[1].msaa_3d=aa

func vector4(a: Array)->Vector4:
	return Vector4(a[0],a[1],a[2],a[3])

func finish(f: Dictionary):
	film.show()
	grade.set_shader_parameter(&"uPixel",Vector2.ONE/Vector2(stable))
	grade.set_shader_parameter(&"uLow",clampf(1.-float(f.health)/60.,0.,1.) if f.state=="play" and not f.photo else 0.)
	var veil: Variant=f.get("veil")
	grade.set_shader_parameter(&"veil",Vector2(veil[0],veil[1]) if veil and not f.photo else Vector2(0.,1.))
	grade.set_shader_parameter(&"uSlow",0. if f.comfort or f.photo else clampf((1.-float(f.slow))*1.3,0.,1.))
	var sharp:=.17 if f.quality=="high" else 0. if f.quality=="low" else .132
	if get_viewport().scaling_3d_mode==Viewport.SCALING_3D_MODE_FSR:sharp*=.32
	grade.set_shader_parameter(&"uSharp",sharp)
	grade.set_shader_parameter(&"amount",.009 if not f.photo else .005)
	grade.set_shader_parameter(&"scope",bool(f.scope) and not f.photo)
	grade.set_shader_parameter(&"heat",f.thermal)
	grade.set_shader_parameter(&"camera",f.photo!=null)
	grade.set_shader_parameter(&"stock_id",int(f.photo.stock) if f.photo else 0)
	grade.set_shader_parameter(&"shade",1.)
	grade.set_shader_parameter(&"ocular",vector4(f.ocular))
	grade.set_shader_parameter(&"glints",vector4(f.glints))

func hide_stage():
	cloud_bank.disable()
	crossing.hide()
	if not has_view:return
	black.hide()
	has_view=false
	site.drop()
	views[0].mirror.drop()
	views[2].mirror.drop()
	film.hide()
	overhang.sync(views[0],views[1],{},false)
	views[0].hide()
	for i in [1,2]:
		outputs[i].hide()
		windows[i].render_target_update_mode=SubViewport.UPDATE_DISABLED

func save_photo():
	await RenderingServer.frame_post_draw
	var image:=get_viewport().get_texture().get_image()
	var folder:=profile.path_join("Photos")
	DirAccess.make_dir_recursive_absolute(folder)
	var path:=folder.path_join("雪线之光-"+Time.get_datetime_string_from_system().replace(":","-")+"-"+str(received)+".png")
	var ok:=image.save_png(path)==OK
	interface.show()
	capture=false
	bus.send({"photo":"ok" if ok else "failed"})

func next_frame():
	var fields:=controls.flush()
	if sent-received<2 and not capture:
		sent+=1
		fields.tick=sent
		if testing:fields.orig=int(Time.get_unix_time_from_system()*1000.)
		GPU_time=RenderingServer.viewport_get_measured_render_time_gpu(get_viewport().get_viewport_rid())
		for k in [1,2]:
			if outputs[k].visible:
				GPU_time+=RenderingServer.viewport_get_measured_render_time_gpu(windows[k].get_viewport_rid())
		var resolution:=Vector2i(Vector2(stable)*get_viewport().scaling_3d_scale)
		fields.meter=[snapped(present_interval,.01),snapped(GPU_time,.01),resolution.x,resolution.y]
	if not fields.is_empty():bus.send(fields)

func pace():
	var now=Time.get_ticks_usec()
	if cadence>0:
		var step:=roundi(1000000./cadence)
		if deadline==0 or now-deadline>step:deadline=now
		var wait: int=deadline-now
		if accurate_clock:
			if wait>400:ClassDB.class_call_static(&"WinterClock",&"delay",wait-330)
		elif wait>1300:OS.delay_usec(wait-930)
		now=Time.get_ticks_usec()
		oversleep=now-deadline
		deadline+=step
	if last_pace:pace_dt=(now-last_pace)*.001
	last_pace=now

func _process(_delta: float):
	pace()
	if failed_text!="":return
	var timing:=Time.get_ticks_usec()
	var marker:=sent
	if ready_to_play:next_frame()
	bus.poll()
	if failed_text!="":return
	if resize_at and Time.get_ticks_msec()>=resize_at:fit()
	commit_ui()
	if not capture:bank.upload_pending()
	if not ready_to_play:return
	if sent==marker and sent-received<latency and not capture:next_frame()
	busy_us=Time.get_ticks_usec()-timing

func _input(event: InputEvent):
	if event is InputEventKey and event.pressed and not event.echo:
		if failed_text!="" and event.keycode==KEY_ESCAPE:
			get_tree().quit()
			return
		if event.keycode==KEY_F11:
			var win:=get_window()
			if win.mode==Window.MODE_FULLSCREEN:win.mode=previous_window
			else:
				previous_window=win.mode
				win.mode=Window.MODE_FULLSCREEN
			return
	if ready_to_play:controls.event(event)

func _notification(what: int):
	if what==NOTIFICATION_APPLICATION_FOCUS_OUT and ready_to_play and not testing:
		controls.motion=Vector2.ZERO
		controls.msg.erase("focus")
		controls.msg.blur=true
	if what==NOTIFICATION_APPLICATION_FOCUS_IN and ready_to_play and not testing:
		controls.msg.focus=true
	if what==NOTIFICATION_WM_CLOSE_REQUEST:
		bus.close()

func _exit_tree():
	bus.close()
	for stage in views:
		stage.plate.dispose()
		if stage.which<2:stage.gear.dispose()
	bank.dispose()
	if not testing:Input.mouse_mode=Input.MOUSE_MODE_VISIBLE

