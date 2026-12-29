extends CompositorEffect
# Local contact and eye relief use the independent camera's actual reverse-Z.
# All neighbour taps read the same immutable image until the dispatch barrier.
const PASS=&"winter_hands"
const OPTICAL=&"optics"
const CODE=preload("res://gear_code.gd").CODE
const GUARD=preload("res://guard_code.gd").CODE
var outside:=false
var linear_filter:=RID()
var mutex:=Mutex.new()
var lens:=Vector4.ZERO
var params:=Vector4.ZERO
var device: RenderingDevice
var shader:=RID()
var pipeline:=RID()
var sampler:=RID()
var closed:=false

func _init():
	effect_callback_type=EFFECT_CALLBACK_TYPE_POST_TRANSPARENT
	access_resolved_color=true
	access_resolved_depth=true
	enabled=false

func prepare(world: bool=false):
	outside=world
	RenderingServer.call_on_render_thread(compile_program)

func configure(znear: float,zfar: float,angle: float,occlusion: float,values: Array):
	var glass:=Vector4(values[0],values[1],values[2],values[3]) if values.size()==4 else Vector4.ZERO
	var use:=occlusion>0. or glass.z>=.48
	mutex.lock()
	params=Vector4(1./znear-1./zfar,1./zfar,2.*tan(deg_to_rad(angle)*.5),occlusion)
	lens=glass
	mutex.unlock()
	if enabled!=use:enabled=use

func compile_program():
	if closed or pipeline.is_valid():return
	device=RenderingServer.get_rendering_device()
	if not device:return
	var source:=RDShaderSource.new()
	source.source_compute=GUARD if outside else CODE
	var spirv:=device.shader_compile_spirv_from_source(source)
	if not spirv.compile_error_compute.is_empty():
		push_error(spirv.compile_error_compute)
		return
	shader=device.shader_create_from_spirv(spirv,"Winter · Eye relief")
	pipeline=device.compute_pipeline_create(shader)
	var filter:=RDSamplerState.new()
	filter.mag_filter=RenderingDevice.SAMPLER_FILTER_NEAREST
	filter.min_filter=RenderingDevice.SAMPLER_FILTER_NEAREST
	filter.repeat_u=RenderingDevice.SAMPLER_REPEAT_MODE_CLAMP_TO_EDGE
	filter.repeat_v=RenderingDevice.SAMPLER_REPEAT_MODE_CLAMP_TO_EDGE
	sampler=device.sampler_create(filter)
	if outside:
		filter.mag_filter=RenderingDevice.SAMPLER_FILTER_LINEAR
		filter.min_filter=RenderingDevice.SAMPLER_FILTER_LINEAR
		linear_filter=device.sampler_create(filter)

func dispose():
	RenderingServer.call_on_render_thread(release)

func release():
	closed=true
	if shader.is_valid():
		device.free_rid(shader)
		shader=RID()
		pipeline=RID()
	if sampler.is_valid():
		device.free_rid(sampler)
		sampler=RID()

	if linear_filter.is_valid():
		device.free_rid(linear_filter)
		linear_filter=RID()

func binding(index: int,rid: RID)->RDUniform:
	var u:=RDUniform.new()
	u.binding=index
	if index==2 or (outside and index==1):
		u.uniform_type=RenderingDevice.UNIFORM_TYPE_SAMPLER_WITH_TEXTURE
		u.add_id(linear_filter if index==1 else sampler)
	else:u.uniform_type=RenderingDevice.UNIFORM_TYPE_IMAGE
	u.add_id(rid)
	return u

func _render_callback(_phase: int,data: RenderData):
	if closed or not pipeline.is_valid():return
	mutex.lock()
	var p:=params
	var l:=lens
	mutex.unlock()
	if p.w<=0. and l.z<.48:return
	var buffers:=data.get_render_scene_buffers() as RenderSceneBuffersRD
	if not buffers:return
	var sz:=buffers.get_internal_size()
	if sz.x<1 or sz.y<1:return
	if not buffers.has_texture(PASS,OPTICAL):
		buffers.create_texture(PASS,OPTICAL,RenderingDevice.DATA_FORMAT_R16G16B16A16_SFLOAT,RenderingDevice.TEXTURE_USAGE_STORAGE_BIT|RenderingDevice.TEXTURE_USAGE_SAMPLING_BIT,RenderingDevice.TEXTURE_SAMPLES_1,sz,1,1,true,false)
	var optical:=buffers.get_texture(PASS,OPTICAL)
	var color:=buffers.get_color_layer(0)
	var depth:=buffers.get_depth_layer(0)
	if not color.is_valid() or not depth.is_valid() or not optical.is_valid():return
	var bindings: Array[RDUniform]=[binding(0,color),binding(1,optical),binding(2,depth)]
	var group:=UniformSetCacheRD.get_cache(shader,0,bindings)
	var copy:=group
	if outside:
		var read: Array[RDUniform]=[binding(0,optical),binding(1,color),binding(2,depth)]
		copy=group
		group=UniformSetCacheRD.get_cache(shader,0,read)
	var state:=PackedFloat32Array([p.x,p.y,p.z/sz.y,p.w,l.x,l.y,l.z,l.w,0.,0.,0.,0.])
	var list:=device.compute_list_begin()
	device.compute_list_bind_compute_pipeline(list,pipeline)
	device.compute_list_bind_uniform_set(list,group,0)
	for back in 2:
		if back:
			device.compute_list_add_barrier(list)
			if outside:device.compute_list_bind_uniform_set(list,copy,0)
		state[8]=float(back)
		device.compute_list_set_push_constant(list,state.to_byte_array(),48)
		device.compute_list_dispatch(list,ceili(sz.x/8.),ceili(sz.y/8.),1)
	device.compute_list_end()
