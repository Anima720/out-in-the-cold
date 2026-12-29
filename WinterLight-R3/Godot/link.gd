extends RefCounted
# Local UI stream. Pose data uses a separate loopback stream (wire.gd).
# Decode fixed-size headers only. Binary sections never become Godot objects.
signal envelope(kind: int, meta, body: PackedByteArray)
signal failed(reason: String)
const LIMIT=128*1024*1024
var server := TCPServer.new()
var link: StreamPeerTCP
var secret := Crypto.new().generate_random_bytes(16).hex_encode()
var pid := -1
var joined := false
var stopped := false
var need := 0
var kind := 0
var count := 0
var body := PackedByteArray()
var start_ms := 0
var last_ms := 0
var traffic := 0
var auth_ms := 0
var wire:=preload("res://wire.gd").new()
var size_at_last:=0

func incoming(k:int,m,b:PackedByteArray):
	traffic+=wire.total-size_at_last
	size_at_last=wire.total
	last_ms=Time.get_ticks_msec()
	envelope.emit(k,m,b)

func start(size: Vector2i, folder: String, qa: bool):
	var base := OS.get_executable_path().get_base_dir()
	if OS.has_feature("editor"):
		base=ProjectSettings.globalize_path("res://").path_join("..").simplify_path()
	var file := base.path_join("Offscreen/electron.exe")
	if not FileAccess.file_exists(file):
		fail("缺少 Offscreen 目录，请完整解压游戏文件。")
		return
	wire.packet.connect(incoming)
	wire.failed.connect(fail)
	if server.listen(0,"127.0.0.1")!=OK or wire.listen()!=OK:
		fail("无法建立本机连接。")
		return
	var args:=PackedStringArray(["--wl-port="+str(server.get_local_port()),"--wl-token="+secret,"--wl-data="+folder,"--wl-width="+str(size.x),"--wl-height="+str(size.y)])
	args.push_back("--wl-wire="+str(wire.server.get_local_port()))
	args.push_back("--wl-key="+wire.key)
	if qa:args.push_back("--wl-qa=1")
	pid=OS.create_process(file,args,false)
	if pid<0:
		fail("原作任务程序启动失败。")
	start_ms=Time.get_ticks_msec()
	last_ms=start_ms

func close():
	if stopped:return
	stopped=true
	wire.close()
	if joined:
		link.put_data('{"quit":true}\n'.to_utf8_buffer())
	joined=false
	if link:link.disconnect_from_host()
	link=null
	server.stop()

func fail(reason: String):
	close()
	failed.emit(reason)

func send(fields: Dictionary):
	if not joined:return
	if wire.connected:
		fields=fields.duplicate()
		var local:={}
		for prop in ["input","size","fresh","uiHz","unit"]:
			if fields.has(prop):
				local[prop]=fields[prop]
				fields.erase(prop)
		if fields.has("tick") and int(fields.tick)%120==0:local.ping=true
		if not fields.is_empty():wire.write(fields)
		if local.is_empty() or stopped:return
		fields=local
	if link.put_data((JSON.stringify(fields)+"\n").to_utf8_buffer())!=OK:
		fail("任务程序连接中断。")

func discard():
	link.disconnect_from_host()
	link=null
	need=0
	body=PackedByteArray()

func poll():
	if stopped:return
	var now:=Time.get_ticks_msec()
	if joined:wire.poll()
	if stopped:return
	if not joined:
		if now-start_ms>30000 or (pid>0 and not OS.is_process_running(pid)):
			fail("原作任务程序未能就绪，请重新启动游戏。")
			return
		if link==null:
			if not server.is_connection_available():return
			link=server.take_connection()
			link.set_no_delay(true)
			auth_ms=now
		elif now-auth_ms>3500:
			discard()
			return
	link.poll()
	if link.get_status()!=StreamPeerTCP.STATUS_CONNECTED:
		if joined: fail("原作任务程序已停止。")
		else: discard()
		return
	if now-last_ms>60000:
		fail("原作任务程序未响应。")
		return
	var budget:=Time.get_ticks_usec()+5500
	while not stopped:
		var n := link.get_available_bytes()
		if need==0:
			if n<12:break
			var hdr := link.get_data(12)
			if hdr[0]!=OK:break
			var head: PackedByteArray=hdr[1]
			need=head.decode_u32(0)-8
			kind=head.decode_u32(4)
			count=head.decode_u32(8)
			n-=12
			if need<2 or need>LIMIT or count>need or count<2 or (not joined and (kind!=0 or need>512)):
				if joined:fail("收到不完整的场景数据。")
				else:discard()
				return
		if n<=0:break
		var piece:=link.get_partial_data(mini(n,need-body.size()))
		if piece[0]!=OK or piece[1].size()==0:break
		last_ms=now
		if body.is_empty():body=piece[1]
		else:body.append_array(piece[1])
		if body.size()<need:continue
		traffic+=need+12
		var json=JSON.parse_string(body.slice(0,count).get_string_from_utf8())
		var binary:=body.slice(count) if count<need else PackedByteArray()
		body=PackedByteArray()
		need=0
		if not joined:
			if not json is Dictionary or json.get("token")!=secret:
				discard()
				return
			joined=true
			server.stop()
		elif json is Dictionary or json is Array:
			envelope.emit(kind,json,binary)
			if kind==3:return # At most one new camera pose per displayed frame.
		else:
			fail("无法解析场景数据。")
			return
		if Time.get_ticks_usec()>budget:break

