extends RefCounted
# A dedicated local stream for poses and assets. Offscreen HUD raster and
# native window IPC must never hold the simulation/aim input queue hostage.
signal packet(kind: int, meta, bytes: PackedByteArray)
signal failed(message: String)
var server:=TCPServer.new()
var ws: WebSocketPeer
var key:=Crypto.new().generate_random_bytes(18).hex_encode()
var connected:=false
var ended:=false
var total:=0
var arrival:=0
var kind:=0
var awaiting:=false
var envelope:={}
var hello:=0
var started:=0

func listen()->Error:
	started=Time.get_ticks_msec()
	return server.listen(0,"127.0.0.1")

func close():
	if ended:return
	ended=true
	server.stop()
	if ws:
		ws.close(-1)
		ws=null
	connected=false

func write(fields:Dictionary):
	if connected and ws and ws.send_text(JSON.stringify(fields))!=OK:
		failed.emit("无法发送控制输入。")

func discard():
	if ws:ws.close(-1)
	ws=null
	connected=false

func poll():
	if ended:return
	var now:=Time.get_ticks_msec()
	if ws==null:
		if now-started>60000:
			failed.emit("等待任务画面超时。")
			return
		if not server.is_connection_available():return
		var stream:=server.take_connection()
		stream.set_no_delay(true)
		ws=WebSocketPeer.new()
		ws.inbound_buffer_size=128*1024*1024
		ws.outbound_buffer_size=256*1024
		ws.max_queued_packets=8192
		hello=now
		if ws.accept_stream(stream)!=OK:
			discard()
			return
	ws.poll()
	if ws.get_ready_state()>=WebSocketPeer.STATE_CLOSING:
		if connected:failed.emit("与本地任务场景断开连接。")
		else:discard()
		return
	if not connected and now-hello>4000:
		discard()
		return
	var budget:=Time.get_ticks_usec()+15000
	while ws and ws.get_available_packet_count()>0:
		var raw:=ws.get_packet()
		if not connected:
			if raw.size()!=key.length() or raw.get_string_from_utf8()!=key:
				discard()
				return
			server.stop()
			connected=true
			write({"online":true})
			continue
		arrival=now
		total+=raw.size()
		if awaiting:
			if ws.was_string_packet() or raw.size()==0:
				failed.emit("场景缓冲区为空。")
				return
			awaiting=false
			packet.emit(kind,envelope,raw)
			envelope={}
			if kind==3:return
		else:
			if raw.size()<3 or not ws.was_string_packet():
				failed.emit("缺少场景描述。")
				return
			# A..G carry JSON with a following payload. a..g are JSON-only.
			var flag:=int(raw[0])
			kind=(flag&31)-1
			awaiting=flag<97
			var obj=JSON.parse_string(raw.slice(1).get_string_from_utf8())
			if not obj is Dictionary or not (kind in [0,1,2,3,5,6]):
				failed.emit("无法解析场景描述。")
				return
			if awaiting:envelope=obj
			else:
				packet.emit(kind,obj,PackedByteArray())
				if kind==3:return
		if Time.get_ticks_usec()>budget:return

