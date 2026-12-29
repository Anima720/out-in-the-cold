extends RefCounted
# GPU-side resources are shared between the eye, the view model and secondary cameras.
const SOURCE = preload("res://surface.gdshader")
const SPECIAL = {
 "pumpsteel":preload("res://Shaders/pumpsteel.gdshader"),
 "sump":preload("res://Shaders/sump.gdshader"),
 "sodium":preload("res://Shaders/sodium.gdshader"),
 "pennants":preload("res://Shaders/pennants.gdshader"),
 "ridgemist":preload("res://Shaders/ridgemist.gdshader"),
 "column":preload("res://Shaders/column.gdshader"),
 "prism":preload("res://Shaders/prism.gdshader"),
 "marks":preload("res://Shaders/marks.gdshader"),
 "spindrift":preload("res://Shaders/spindrift.gdshader"),
 "windshield":preload("res://Shaders/windshield.gdshader"),"combiner":preload("res://Shaders/combiner.gdshader"),
 "lee":preload("res://Shaders/lee.gdshader"),"approach":preload("res://Shaders/approach.gdshader"),
 "canopy":preload("res://Shaders/canopy.gdshader"),"spruce":preload("res://Shaders/spruce.gdshader"),
 "apron":preload("res://Shaders/apron.gdshader"),"vortex":preload("res://Shaders/vortex.gdshader"),
 "wrist":preload("res://Shaders/wrist.gdshader"),
 "motes":preload("res://Shaders/motes.gdshader"),"guide":preload("res://Shaders/guide.gdshader"),
 "gulf":preload("res://Shaders/gulf.gdshader"),"breakwater":preload("res://Shaders/breakwater.gdshader"),
 "causeway":preload("res://Shaders/causeway.gdshader"),"beacon":preload("res://Shaders/beacon.gdshader"),
 "winch":preload("res://Shaders/winch.gdshader"),
 "practical":preload("res://Shaders/practical.gdshader"),"rescue":preload("res://Shaders/rescue.gdshader"),
 "ravine":preload("res://Shaders/ravine.gdshader"),"plateau":preload("res://Shaders/plateau.gdshader"),
 "loose":preload("res://Shaders/loose.gdshader"),
 "penumbra":preload("res://Shaders/penumbra.gdshader"),"coating":preload("res://Shaders/coating.gdshader"),
 "discharge":preload("res://Shaders/discharge.gdshader"),
 "river":preload("res://Shaders/river.gdshader"),"shelf":preload("res://Shaders/shelf.gdshader"),
 "wire":preload("res://Shaders/wire.gdshader"),"tread":preload("res://Shaders/tread.gdshader"),
 "contact":preload("res://Shaders/contact.gdshader"),"steam":preload("res://Shaders/steam.gdshader"),
 "flood":preload("res://Shaders/flood.gdshader"),
 "exhaust":preload("res://Shaders/exhaust.gdshader"),
 "polar":preload("res://Shaders/polar.gdshader"),"ridge":preload("res://Shaders/ridge.gdshader"),
 "quarry":preload("res://Shaders/quarry.gdshader"),"dusk":preload("res://Shaders/dusk.gdshader"),
 "moon":preload("res://Shaders/moon.gdshader"),"pacific":preload("res://Shaders/pacific.gdshader"),
 "swell":preload("res://Shaders/swell.gdshader"),
 "teak":preload("res://Shaders/teak.gdshader"),"strake":preload("res://Shaders/strake.gdshader"),
 "gunline":preload("res://Shaders/gunline.gdshader")
}
const MAPS = [&"paint",&"grain",&"wear",&"metal",&"shade",&"lamp",&"stencil"]
var shaders := {}
var embers: Shader
var geometry := {}
var textures := {}
var surfaces := {}
var instances := {}
var skeletons := {}
var attrs := {}
var triangles := {}
var poses := PackedFloat32Array()
var weathered:={}
var optics:={}
var planar:={}
var winter:=[]
var room_data:={}
const STYLES={"soldier":1,"badge":2,"crew":3,"sleeve":4,"gun":5,"snow":6,"ice":7,"mfloor":8,"gravel":9,"rock":10,"concrete":11,"steel":12,"wood":13,"bark":14,"pRust":15,"pOlive":16,"carried":17,"flightface":18,"flightsuit":19,"cabin":20,"hardware":21,"headset":22}

# Use R2's exact room volumes and light leaks instead of darkening a
# whole frame when the camera crosses a doorway.
func weather(m: ShaderMaterial):
	for key in room_data:m.set_shader_parameter(key,room_data[key])

func set_winter(data: Array):
	if data==winter:return
	winter=data
	var mins:=PackedVector3Array()
	var maxs:=PackedVector3Array()
	var ports:=PackedVector4Array()
	mins.resize(4)
	maxs.resize(4)
	ports.resize(12)
	for i in data[4].size():
		var b: Array=data[4][i]
		mins[i]=Vector3(b[0],b[1],b[2])
		maxs[i]=Vector3(b[3],b[4],b[5])
	for i in data[5].size():
		var p: Array=data[5][i]
		ports[i]=Vector4(p[0],p[1],p[2],maxf(.01,p[3]))
	room_data={&"season":Vector4(data[0],data[1],data[2],data[3]),&"roomCount":data[4].size(),&"portCount":data[5].size(),&"roomLow":mins,&"roomHigh":maxs,&"portals":ports}
	var positions:=PackedVector4Array()
	var cones:=PackedVector4Array()
	positions.resize(8)
	cones.resize(8)
	var count:=0
	if data.size()>6 and data[6]:
		var o: Array=data[6][0]
		var a: Array=data[6][1]
		count=mini(8,o.size()/4)
		for i in count:
			var j:=i*4
			positions[i]=Vector4(o[j],o[j+1],o[j+2],o[j+3])
			cones[i]=Vector4(a[j],a[j+1],a[j+2],a[j+3])
	room_data[&"relayCount"]=count
	room_data[&"relayOrigins"]=positions
	room_data[&"relayCones"]=cones
	for mat in weathered.values():weather(mat)
var streamed := 0
# Decode immutable JPEG, PNG and WebP assets concurrently while the title
# is running. The renderer uploads the Image on the main thread only. Dynamic
# canvases always stay on the original path to keep their frame order intact.
class Decode:
	var task: int
	var result: Image
	var label: String
	func unpack(kind: int, bytes: PackedByteArray,mips: bool):
		var img:=Image.new()
		var status:=FAILED
		match kind:
			1: status=img.load_jpg_from_buffer(bytes)
			2: status=img.load_png_from_buffer(bytes)
			3: status=img.load_webp_from_buffer(bytes)
		if status!=OK or img.is_empty():return
		if img.get_format()!=Image.FORMAT_RGBA8:img.convert(Image.FORMAT_RGBA8)
		if mips and img.get_width()>=4 and img.get_height()>=4:img.generate_mipmaps()
		result=img
var pending:={}

func finish_map(id: int, drop:=false):
	var loading: Decode=pending.get(id)
	if not loading:return
	WorkerThreadPool.wait_for_task_completion(loading.task)
	pending.erase(id)
	if drop:return
	if not loading.result:
		push_warning("Cannot decode material %d"%id)
		return
	if textures.has(id):
		textures[id].set_image(loading.result)
	else:
		var tex:=ImageTexture.create_from_image(loading.result)
		tex.resource_name=loading.label
		textures[id]=tex

func upload_pending():
	if not pending:return
	var limit:=Time.get_ticks_usec()+1700
	for key in pending.keys():
		if WorkerThreadPool.is_task_completed(pending[key].task):
			finish_map(key)
			if Time.get_ticks_usec()>=limit:return

func retire(group: Dictionary):
	for handle in group.bones:
		var key:=int(handle)
		if skeletons.has(key):
			RenderingServer.free_rid(skeletons[key])
			skeletons.erase(key)
	for id in group.batches:instances.erase(int(id))
	for id in group.meshes:
		geometry.erase(int(id))
		triangles.erase(int(id))
	for id in group.materials:
		optics.erase(int(id))
		planar.erase(int(id))
		weathered.erase(int(id))
		surfaces.erase(int(id))
		attrs.erase(int(id))
	for id in group.images:
		if pending.has(int(id)):finish_map(int(id),true)
		textures.erase(int(id))

func dispose():
	for id in pending.keys():finish_map(id,true)
	for sk in skeletons.values():
		RenderingServer.free_rid(sk)
	skeletons.clear()

func packed(b: PackedByteArray, kind: int, stride: int):
	var buf := PackedByteArray()
	buf.resize(8)
	buf.encode_u32(0,kind)
	buf.encode_u32(4,b.size()/stride)
	buf.append_array(b)
	return bytes_to_var(buf)

func shape(m: Dictionary, bytes: PackedByteArray):
	var id := int(m.id)
	var a := []
	a.resize(Mesh.ARRAY_MAX)
	var shapes: Array[Array]=[]
	for j in int(m.get("targets",0)):
		var target:=[]
		target.resize(Mesh.ARRAY_MAX)
		shapes.append(target)
	for field in m.fields:
		var k := int(field)
		var span: Array = m.fields[field]
		var part := bytes.slice(int(span[0]),int(span[0]+span[1]))
		if k>=20:
			shapes[(k-20)/2][k%2]=packed(part,TYPE_PACKED_VECTOR3_ARRAY,12)
			continue
		match k:
			0,1: a[k]=packed(part,TYPE_PACKED_VECTOR3_ARRAY,12)
			3: a[k]=packed(part,TYPE_PACKED_COLOR_ARRAY,16)
			4,5: a[k]=packed(part,TYPE_PACKED_VECTOR2_ARRAY,8)
			6,7: a[k]=part.to_float32_array()
			10,12: a[k]=part.to_int32_array()
			11: a[k]=part.to_float32_array()
	var mesh: ArrayMesh
	if geometry.has(id):
		mesh=geometry[id]
		mesh.clear_surfaces()
		if mesh.get_blend_shape_count():mesh.clear_blend_shapes()
	else:
		mesh=ArrayMesh.new()
		geometry[id]=mesh
	mesh.resource_name=m.name
	var flags:=int(Mesh.ARRAY_FLAG_USE_DYNAMIC_UPDATE)
	if a[6]!=null:flags|=int(Mesh.ARRAY_CUSTOM_RGBA_FLOAT if m.get("limits") else Mesh.ARRAY_CUSTOM_RGB_FLOAT)<<Mesh.ARRAY_FORMAT_CUSTOM0_SHIFT
	if a[7]!=null:flags|=int(Mesh.ARRAY_CUSTOM_RGBA_FLOAT)<<Mesh.ARRAY_FORMAT_CUSTOM1_SHIFT
	if shapes:
		mesh.blend_shape_mode=Mesh.BLEND_SHAPE_MODE_NORMALIZED
		for j in shapes.size():
			mesh.add_blend_shape("pose%d"%j)
			if a[1]!=null and shapes[j][1]==null:shapes[j][1]=a[1]
	var prim:=Mesh.PRIMITIVE_TRIANGLES
	if m.get("stride")==1:prim=Mesh.PRIMITIVE_POINTS
	if m.get("stride")==2:prim=Mesh.PRIMITIVE_LINES
	mesh.add_surface_from_arrays(prim,a,shapes,{},flags)
	triangles[id]=int(m.get("indexCount",a[Mesh.ARRAY_INDEX].size()))/3 if prim==Mesh.PRIMITIVE_TRIANGLES else 0

func texture(m: Dictionary, bytes: PackedByteArray):
	var id := int(m.id)
	if pending.has(id):finish_map(id,true)
	if int(m.fmt) in [1,2,3]:
		var job:=Decode.new()
		job.label=m.name
		job.task=WorkerThreadPool.add_task(job.unpack.bind(int(m.fmt),bytes,m.get("mip",true)),false,"R2 texture")
		pending[id]=job
		return
	if int(m.fmt)==4:
		var volume:=ImageTexture3D.new()
		var slices: Array[Image]=[]
		var plane:=int(m.w*m.h*4)
		for z in int(m.depth):
			slices.append(Image.create_from_data(int(m.w),int(m.h),false,Image.FORMAT_RGBA8,bytes.slice(z*plane,(z+1)*plane)))
		volume.create(Image.FORMAT_RGBA8,int(m.w),int(m.h),int(m.depth),false,slices)
		textures[id]=volume
		return
	var img := Image.new()
	match int(m.fmt):
		0: img=Image.create_from_data(int(m.w),int(m.h),false,Image.FORMAT_RGBA8,bytes)
		5: img=Image.create_from_data(int(m.w),int(m.h),false,Image.FORMAT_RGBAF,bytes)
	if img.is_empty():
		push_warning("Texture unavailable %d"%id)
		return
	if int(m.fmt)!=5 and img.get_format()!=Image.FORMAT_RGBA8:
		img.convert(Image.FORMAT_RGBA8)
	if int(m.fmt)!=5 and m.get("mip",true) and img.get_width()>=4 and img.get_height()>=4:img.generate_mipmaps()
	if textures.has(id):
		var t: ImageTexture=textures[id]
		if Vector2i(t.get_size())==img.get_size() and t.get_format()==img.get_format():t.update(img)
		else:t.set_image(img)
	else:
		var t := ImageTexture.create_from_image(img)
		t.resource_name=m.name
		textures[id]=t

func batch(m: Dictionary, bytes: PackedByteArray):
	var id := int(m.id)
	var multi: MultiMesh=instances.get(id)
	if multi==null:
		multi=MultiMesh.new()
		multi.transform_format=MultiMesh.TRANSFORM_3D
		multi.use_colors=m.color
		multi.use_custom_data=m.get("custom",false)
		instances[id]=multi
	var live:=int(m.n)
	if multi.instance_count==0:multi.instance_count=live
	elif multi.instance_count<live:multi.instance_count=nearest_po2(live)
	var values:=bytes.to_float32_array()
	if multi.instance_count>live:values.resize(multi.instance_count*(12+4*int(multi.use_colors)+4*int(multi.use_custom_data)))
	multi.buffer=values
	if multi.visible_instance_count!=live:multi.visible_instance_count=live

func resource(k: int, m: Dictionary, bytes: PackedByteArray):
	streamed+=bytes.size()
	match k:
		1: shape(m,bytes)
		2: texture(m,bytes)
		5: batch(m,bytes)
		6:
			var mesh: ArrayMesh=geometry[int(m.id)]
			if m.has("split"):
				var cut:=int(m.split)
				mesh.surface_update_vertex_region(0,0,bytes.slice(0,cut))
				mesh.surface_update_attribute_region(0,0,bytes.slice(cut))
				triangles[int(m.id)]=int(m.count)/3
			else:mesh.surface_update_vertex_region(0,0,bytes)

func shader(m: Dictionary) -> Shader:
	if m.get("decal",false):return preload("res://Shaders/fracture.gdshader")
	if m.get("name","")=="Relay / needle ice":return preload("res://Shaders/hoarfrost.gdshader")
	var side: String=["cull_back","cull_front","cull_disabled"][int(m.side)]
	var mode := side
	if m.blend==2: mode+=", blend_add, depth_draw_never"
	elif m.blend==1: mode+=", blend_mix, "+("depth_draw_always" if m.depth and not m.glass else "depth_draw_never")
	if m.unshaded: mode+=", fog_disabled"
	var key:=mode+("#valley" if m.get("basin") else "#ground" if m.get("land") else "#works" if m.get("works") else "#crew" if m.get("aircrew") else "")
	if shaders.has(key):return shaders[key]
	var result := Shader.new()
	var code:=SOURCE.code
	if m.get("land"):code=code.replace("shader_type spatial;","shader_type spatial;\n#define SITE")
	if m.get("basin"):code=code.replace("shader_type spatial;","shader_type spatial;\n#define BASIN")
	if m.get("works"):code=code.replace("shader_type spatial;","shader_type spatial;\n#define WORKS")
	if m.get("aircrew"):code=code.replace("shader_type spatial;","shader_type spatial;\n#define AIRCREW")
	result.code=code.replace("render_mode cull_back,","render_mode "+mode+",").replace("// ALPHAPASS","ALPHA=col.a;" if m.blend!=0 else "")
	shaders[key]=result
	return result

func bind(m: Dictionary):
	var id := int(m.id)
	var mat: ShaderMaterial=surfaces.get(id)
	if mat==null:
		mat=ShaderMaterial.new()
		surfaces[id]=mat
	attrs[id]=m
	if m.has("special"):
		if m.special=="embers":
			if not embers:
				embers=Shader.new()
				embers.code=SPECIAL.motes.code.replace("blend_mix","blend_add")
			mat.shader=embers
		else:mat.shader=SPECIAL[m.special]
		if m.special in ["motes","embers"]:
			mat.set_shader_parameter(&"source_id",int(m.source))
			mat.set_shader_parameter(&"extent",m.radius)
			mat.set_shader_parameter(&"coloured",m.vertex)
			mat.render_priority=8
			var stamp:=int(m.tex[0])
			if pending.has(stamp):finish_map(stamp)
			if textures.has(stamp):
				mat.set_shader_parameter(&"masked",true)
				mat.set_shader_parameter(&"decal",textures[stamp])
		if m.special in ["polar","dusk","moon","quarry"]:mat.render_priority=-126
		if m.special=="spindrift":
			weathered[id]=mat
			weather(mat)
			mat.render_priority=1
		if m.special=="windshield":mat.render_priority=-7
		if m.special=="combiner":mat.render_priority=12
		if m.special=="ridge":mat.render_priority=-104
		if m.special=="marks":mat.render_priority=1
		if m.special=="penumbra":mat.render_priority=-7
		if m.special=="prism":
			mat.render_priority=24
			optics[id]=mat
		if m.special=="column":mat.set_shader_parameter(&"shaft",m.shaft)
		if m.special in ["sodium","ridgemist"]:mat.render_priority=3
		if m.special=="sump":mat.render_priority=-3
		if m.special in ["river","teak","gunline","apron","sump"]:planar[id]=m.special
		if m.has("base"):
			mat.set_shader_parameter(&"base",Vector4(m.base[0],m.base[1],m.base[2],m.base[3]))
			mat.set_shader_parameter(&"tiles",Vector4(m.tiles[0],m.tiles[1],m.tiles[2],m.tiles[3]))
			mat.set_shader_parameter(&"tintVertex",m.tintVertex)
		if m.special=="wrist":optics[id]=mat
		if m.special=="coating":
			mat.render_priority=10
			optics[id]=mat
		for k in m.images:
			var key:=int(m.images[k])
			if pending.has(key):finish_map(key)
			if textures.has(key):mat.set_shader_parameter(k,textures[key])
		return
	mat.shader=shader(m)
	if m.get("name","")=="Relay / needle ice":
		mat.set_shader_parameter(&"hoar",preload("res://Scenery/field_rime.res"))
	mat.set_shader_parameter(&"style",STYLES.get(m.get("style",""),0))
	mat.set_shader_parameter(&"local_light",m.get("local",false))
	mat.set_shader_parameter(&"interior",m.get("indoor",false))
	mat.set_shader_parameter(&"snow_cap",m.get("cover",false))
	mat.set_shader_parameter(&"raw_paint",not m.get("rgb",true))
	if m.get("indoor") or m.get("cover") or m.get("local") or m.get("style") in ["sleeve","carried","badge","gun"]:
		weathered[id]=mat
		weather(mat)
	if m.has("aux"):
		for key in m.aux:
			var tid:=int(m.aux[key])
			if pending.has(tid):finish_map(tid)
			if textures.has(tid):mat.set_shader_parameter(key,textures[tid])
	mat.set_shader_parameter(&"pine",m.pine)
	mat.resource_name=str(m.name)
	mat.set_shader_parameter(&"plain",m.unlit)
	mat.set_shader_parameter(&"threshold",m.alpha)
	mat.set_shader_parameter(&"camouflage",m.mask)
	mat.set_shader_parameter(&"vertex_colour",m.vertex)
	mat.set_shader_parameter(&"glass",m.glass)
	mat.set_shader_parameter(&"decal",m.decal)
	mat.set_shader_parameter(&"normal_power",m.ns)
	mat.set_shader_parameter(&"bias",m.poly)
	var bits := 0
	var flips := 0
	var edge := 0
	for i in range(7):
		var tid := int(m.tex[i])
		if pending.has(tid):finish_map(tid)
		if tid==0 or not textures.has(tid):continue
		bits|=1<<i
		var uv: Array=m.uv[i]
		if uv[4]:flips|=1<<i
		if uv[5]:edge|=1<<i
		mat.set_shader_parameter(MAPS[i],textures[tid])
		mat.set_shader_parameter("u%d"%i,Vector4(uv[0],uv[1],uv[2],uv[3]))
	mat.set_shader_parameter(&"maps",bits)
	mat.set_shader_parameter(&"flips",flips)
	mat.set_shader_parameter(&"clamped",edge)
	if m.has("pal"):
		for k in m.pal:
			var u=m.pal[k]
			if u is Array:
				match u.size():
					2:u=Vector2(u[0],u[1])
					3:u=Vector3(u[0],u[1],u[2])
					4:u=Vector4(u[0],u[1],u[2],u[3])
			mat.set_shader_parameter(k,u)

func change(a: Array):
	if attrs[int(a[0])].has("special"):return
	var mat: ShaderMaterial=surfaces[int(a[0])]
	mat.set_shader_parameter(&"coat",Vector4(a[1],a[2],a[3],a[4]))
	mat.set_shader_parameter(&"radiance",Vector3(a[5],a[6],a[7]))
	mat.set_shader_parameter(&"patina",a[8])
	mat.set_shader_parameter(&"steel",a[9])

func pose(k: int) -> Transform3D:
	return Transform3D(Vector3(poses[k],poses[k+1],poses[k+2]),Vector3(poses[k+3],poses[k+4],poses[k+5]),Vector3(poses[k+6],poses[k+7],poses[k+8]),Vector3(poses[k+9],poses[k+10],poses[k+11]))

func prepare(f: Dictionary, data: PackedByteArray):
	if f.has('winter'):set_winter(f.winter)
	poses=data.to_float32_array()
	for m in f.materials:bind(m)
	for a in f.changes:change(a)
	for id in f.weather:
		var mat: ShaderMaterial=surfaces[int(id)]
		var fields: Dictionary=f.weather[id]
		for k in fields:
			var v=fields[k]
			if k=="ripple":
				var rings:=PackedVector3Array()
				for r in v:rings.append(Vector3(r[0],r[1],r[2]))
				v=rings
			elif k=="pools" or k=="pressure" or k=="poolLight" or k=="flare":
				var layers:=PackedVector4Array()
				for x in v:layers.append(Vector4(x[0],x[1],x[2],x[3]))
				v=layers
			elif v is Array:
				match v.size():
					2:v=Vector2(v[0],v[1])
					3:v=Vector3(v[0],v[1],v[2])
					4:v=Vector4(v[0],v[1],v[2],v[3])
			mat.set_shader_parameter(k,v)
	for bone in f.bones:
		var id := int(bone[0])
		var base := int(bone[1])
		var count := int(bone[2])
		var rid: RID
		if skeletons.has(id):rid=skeletons[id]
		else:
			rid=RenderingServer.skeleton_create()
			RenderingServer.skeleton_allocate_data(rid,count)
			skeletons[id]=rid
		for i in count:RenderingServer.skeleton_bone_set_transform(rid,i,pose(base+i*12))

