extends CompositorEffect
# Accumulate real off-axis lens samples from each camera, before tone mapping,
# bloom and print stock. Draws without a new pose use the previous average.
const HISTORY=&"winter_darkroom"
const PLATE=&"accumulation"
const CODE="""
#version 450
layout(local_size_x=8,local_size_y=8,local_size_z=1) in;
layout(set=0,binding=0,rgba16f) uniform image2D sample_color;
layout(set=0,binding=1,rgba16f) uniform image2D integral;
layout(push_constant,std430) uniform Params {
 float weight;
 float reset;
 float pad0;
 float pad1;
} film;
void main(){
 ivec2 xy=ivec2(gl_GlobalInvocationID.xy);
 if(any(greaterThanEqual(xy,imageSize(sample_color))))return;
 vec4 c=imageLoad(sample_color,xy);
 if(any(isnan(c))||any(isinf(c)))c=vec4(0.);
 c=clamp(c,0.,128.);
 if(film.reset<.5)c=mix(imageLoad(integral,xy),c,film.weight);
 imageStore(sample_color,xy,c);
 if(film.weight>0.)imageStore(integral,xy,c);
}
"""
var mutex:=Mutex.new()
var next:=Vector2i.ZERO
var previous:=Vector2i.ZERO
var device: RenderingDevice
var shader:=RID()
var pipeline:=RID()
var closed:=false

func _init():
	effect_callback_type=EFFECT_CALLBACK_TYPE_POST_TRANSPARENT
	access_resolved_color=true
	enabled=false

func sample_at(number: int, sequence: int):
	mutex.lock()
	next=Vector2i(number,sequence)
	mutex.unlock()
	if enabled!=(number>0):enabled=number>0

func compile_program():
	device=RenderingServer.get_rendering_device()
	if not device:return
	var source:=RDShaderSource.new()
	source.source_compute=CODE
	var spirv:=device.shader_compile_spirv_from_source(source)
	if not spirv.compile_error_compute.is_empty():
		push_error(spirv.compile_error_compute)
		return
	shader=device.shader_create_from_spirv(spirv,"Winter · Lens integration")
	pipeline=device.compute_pipeline_create(shader)

func dispose():
	RenderingServer.call_on_render_thread(release)

func release():
	closed=true
	if shader.is_valid():
		device.free_rid(shader)
		shader=RID()
		pipeline=RID()

func image_binding(binding: int, rid: RID)->RDUniform:
	var u:=RDUniform.new()
	u.uniform_type=RenderingDevice.UNIFORM_TYPE_IMAGE
	u.binding=binding
	u.add_id(rid)
	return u

func _render_callback(_phase: int, data: RenderData):
	if closed:return
	mutex.lock()
	var state:=next
	mutex.unlock()
	if state.x<=0:return
	var buffers:=data.get_render_scene_buffers() as RenderSceneBuffersRD
	if not buffers:return
	var sz:=buffers.get_internal_size()
	if sz.x<1 or sz.y<1:return
	if not pipeline.is_valid():compile_program()
	if not pipeline.is_valid():return
	var reset:=state.x==1 or state.x<previous.x or previous.y!=state.y or not buffers.has_texture(HISTORY,PLATE)
	if not buffers.has_texture(HISTORY,PLATE):
		buffers.create_texture(HISTORY,PLATE,RenderingDevice.DATA_FORMAT_R16G16B16A16_SFLOAT,RenderingDevice.TEXTURE_USAGE_STORAGE_BIT|RenderingDevice.TEXTURE_USAGE_SAMPLING_BIT,RenderingDevice.TEXTURE_SAMPLES_1,sz,1,1,true,false)
	var plate:=buffers.get_texture(HISTORY,PLATE)
	var color:=buffers.get_color_layer(0)
	if not plate.is_valid() or not color.is_valid():return
	var bindings: Array[RDUniform]=[image_binding(0,color),image_binding(1,plate)]
	var group:=UniformSetCacheRD.get_cache(shader,0,bindings)
	var weight:=1. if reset else (0. if state==previous else 1./float(state.x))
	var constants:=PackedFloat32Array([weight,float(reset),0.,0.]).to_byte_array()
	var list:=device.compute_list_begin()
	device.compute_list_bind_compute_pipeline(list,pipeline)
	device.compute_list_bind_uniform_set(list,group,0)
	device.compute_list_set_push_constant(list,constants,16)
	device.compute_list_dispatch(list,ceili(sz.x/8.),ceili(sz.y/8.),1)
	device.compute_list_end()
	previous=state

