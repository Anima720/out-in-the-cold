extends Node3D
const Store = preload("res://depot.gd")
var depot: Store
var mirror=preload("res://mirror.gd").new()
var boots=preload("res://boots.gd").new()
var marks=preload("res://contacts.gd").new()
var particles:=preload("res://particles.gd").new()
var landmarks:Node3D
var cam: Camera3D
var env: Environment
var actors := {}
var attached := {}
var lights := {}
var recent := {}
var lit := {}
var key_light: DirectionalLight3D
var air_gain:=0.
var which := 0
var triangles := 0
var atmosphere: ProceduralSkyMaterial
var high := false
var low := false
var lens: CameraAttributesPractical
var gear=preload("res://gear.gd").new()
var plate=preload("res://darkroom.gd").new()

func setup(bank: Store, view_index: int):
	depot=bank
	which=view_index
	name=["Landscape","Viewmodel","Optics"][which]
	cam=Camera3D.new()
	add_child(cam)
	cam.current=true
	# A private flag lets the viewmodel sample the same sky pixel as the eye.
	if which==1:cam.cull_mask=65551
	lens=CameraAttributesPractical.new()
	cam.attributes=lens
	if which<2:
		cam.compositor=Compositor.new()
		var filters: Array[CompositorEffect]=[plate]
		filters.push_front(gear)
		gear.prepare(which==0)
		cam.compositor.compositor_effects=filters
	cam.keep_aspect=Camera3D.KEEP_HEIGHT
	var world := WorldEnvironment.new()
	env=Environment.new()
	env.background_mode=Environment.BG_COLOR
	env.background_color=Color(0,0,0,0)
	env.ambient_light_source=Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_sky_contribution=0
	env.reflected_light_source=Environment.REFLECTION_SOURCE_SKY
	env.tonemap_mode=Environment.TONE_MAPPER_ACES
	env.tonemap_white=5.5
	env.sky=Sky.new()
	env.sky.radiance_size=Sky.RADIANCE_SIZE_64
	atmosphere=ProceduralSkyMaterial.new()
	atmosphere.sun_angle_max=.01
	atmosphere.sun_curve=.15
	atmosphere.sky_curve=.36
	env.sky.sky_material=atmosphere
	env.fog_sky_affect=0.
	env.glow_blend_mode=Environment.GLOW_BLEND_MODE_ADDITIVE
	env.glow_intensity=.36
	env.glow_strength=.82
	env.glow_bloom=.03
	env.glow_hdr_threshold=1.12
	env.ssao_radius=.74
	env.ssao_intensity=1.2
	env.ssao_detail=.6
	env.ssao_sharpness=.91
	env.ssao_light_affect=.2
	world.environment=env
	add_child(world)
	add_child(particles)
	if which==0:
		add_child(marks)
		add_child(boots)
		landmarks=preload("res://landmarks.gd").new()
		add_child(landmarks)
	else:
		marks.free()
		boots.free()

func retire(nodes: Array):
	for value in nodes:
		var key:=int(value)
		if actors.has(key):
			var obj: GeometryInstance3D=actors[key]
			obj.hide()
			if obj is MeshInstance3D:RenderingServer.instance_attach_skeleton(obj.get_instance(),RID())
			obj.queue_free()
			actors.erase(key)
			attached.erase(key)
			recent.erase(key)
		if lights.has(key):
			lights[key].hide()
			lights[key].queue_free()
			lights.erase(key)
			lit.erase(key)

func make_mesh(o: Array) -> GeometryInstance3D:
	var obj: GeometryInstance3D
	if o[5]:
		obj=MultiMeshInstance3D.new()
		obj.multimesh=depot.instances[int(o[0])]
	else:
		obj=MeshInstance3D.new()
		obj.skeleton=NodePath("")
	obj.name="Part%d"%int(o[0])
	add_child(obj)
	actors[int(o[0])]=obj
	obj.ignore_occlusion_culling=true
	if o[4] or o[7]:
		obj.custom_aabb=AABB(Vector3(-2500,-2500,-2500),Vector3(5000,5000,5000))
	return obj

func update_meshes(v: Dictionary) -> Dictionary:
	var flat:={}
	var omit: Array=v.get("omit",[])
	var room: Array=v.get("pumpRoom",[])
	var now := {}
	triangles=0
	for o in v.items:
		var key := int(o[0])
		now[key]=true
		var obj: GeometryInstance3D=actors.get(key)
		if obj==null:obj=make_mesh(o)
		var id := int(o[1])
		var shape: Mesh=depot.geometry[id]
		if o[5]:
			var multi: MultiMesh=obj.multimesh
			if multi.mesh!=shape:multi.mesh=shape
			triangles+=int(depot.triangles[id])*multi.visible_instance_count
		else:
			if obj.mesh!=shape:
				obj.mesh=shape
				if o[4]:attached.erase(key)
			if o.size()>8:
				var blend: Array=o[8]
				for n in mini(blend.size(),obj.get_blend_shape_count()):
					obj.set_blend_shape_value(n,blend[n])
			triangles+=int(depot.triangles[id])
		var mat_id:=int(o[2])
		var mat: Material=depot.surfaces[mat_id]
		var plane: String=depot.planar.get(mat_id,"")
		if plane:flat[plane]=mat
		if obj.material_override!=mat:
			obj.material_override=mat
			# Array.has() is type sensitive. Keep raw JSON IDs (floats) for
			# membership in both lists. Registry keys use ints separately.
			obj.layers=8 if plane=="teak" else (4 if plane or o[0] in omit else (2 if depot.optics.has(mat_id) else 1))
			if o[0] in room:obj.layers|=32768
			if which==0 and boots.receiver(depot.attrs[mat_id]):obj.layers|=boots.SURFACE
		var close_caster:bool=which==1 and high and v.kind=="hands" and not depot.optics.has(mat_id) and not depot.attrs[mat_id].blend
		var cast := GeometryInstance3D.SHADOW_CASTING_SETTING_ON if (o[6] or close_caster) and not low else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		if close_caster:cast=GeometryInstance3D.SHADOW_CASTING_SETTING_DOUBLE_SIDED
		if obj.cast_shadow!=cast:obj.cast_shadow=cast
		obj.transform=depot.pose(int(o[3]))
		if o[4]:
			var bones: RID=depot.skeletons[int(o[4])]
			if attached.get(key)!=bones:
				RenderingServer.instance_attach_skeleton(obj.get_instance(),bones)
				attached[key]=bones
		elif attached.has(key):
			RenderingServer.instance_attach_skeleton(obj.get_instance(),RID())
			attached.erase(key)
		if not obj.visible:obj.visible=true
	for k in recent:
		if not now.has(k): actors[k].visible=false
	recent=now
	return flat

func new_light(key: int, type: int) -> Light3D:
	var l: Light3D
	match type:
		1:
			l=DirectionalLight3D.new()
			l.directional_shadow_mode=DirectionalLight3D.SHADOW_PARALLEL_2_SPLITS
			l.directional_shadow_max_distance=95.
			l.directional_shadow_blend_splits=true
			l.shadow_normal_bias=.38
			l.shadow_bias=.024
			l.light_angular_distance=.41
			l.directional_shadow_split_1=.18
		3: l=OmniLight3D.new()
		4: l=SpotLight3D.new()
	l.name="Light%d"%key
	add_child(l)
	lights[key]=l
	return l

func vec(a: Array,offset: int=0) -> Vector3:
	return Vector3(a[offset],a[offset+1],a[offset+2])

func from_linear(v: Vector3) -> Color:
	return Color(v.x,v.y,v.z).linear_to_srgb()

# Snowfields return light from underneath the horizon. Integrate the
# projected key over a horizontal patch and combine it with the blue dome.
# The receiving normal, portals and baked fabric occlusion stay per pixel.
var snow_return:=Vector4.ZERO
func snow_incident(f: Dictionary,v: Dictionary,sky: Vector3):
	var bounce:=Vector4.ZERO
	if v.sky and v.kind=="world" and f.state=="play" and not f.thermal and not f.get("sortie") and key_light:
		var sun:DirectionalLight3D=key_light
		var rgb=sun.light_color.srgb_to_linear()
		var beam:=Vector3(rgb.r,rgb.g,rgb.b)*(sun.light_energy*maxf(.0,sun.basis.z.y))
		var clouds:=clampf(1.-.38*float(f.storm),.36,1.)
		var snow:Vector3=(sky*.462+beam*.483*clouds)*Vector3(.8,.875,.965)
		var weight:=clampf(1.-.78*float(v.night),.14,1.)
		bounce=Vector4(snow.x,snow.y,snow.z,weight)
	if not snow_return.is_equal_approx(bounce):
		snow_return=bounce
		RenderingServer.global_shader_parameter_set(&"snow_irradiance",bounce)

func arm_shadow(l: DirectionalLight3D):
	l.shadow_enabled=true
	l.directional_shadow_mode=DirectionalLight3D.SHADOW_ORTHOGONAL
	l.directional_shadow_max_distance=1.4
	l.shadow_normal_bias=.38
	l.shadow_bias=.017
	l.shadow_opacity=.91
	l.shadow_blur=1.19

func lighting(v: Dictionary, f: Dictionary):
	key_light=null
	air_gain=0.
	var ambient := Vector3.ZERO
	var now := {}
	var shadows := 0
	var tunnel:bool=which==0 and f.level==1 and f.state=="play" and not v.sky
	var underground:bool=tunnel or (which==0 and f.level==3 and not v.sky and f.state=="play")
	var inset:bool=v.has("battery")
	var labour:bool=f.get("north")!=null and which==0
	var selected:={}
	if not low and (underground or labour):
		# Prefer overhead lamps to the first-person torch, never a one-frame
		# muzzle flash. Two persistent pools suffice on the high preset.
		var previous:={}
		for k in lit:
			if lights[k].shadow_enabled:previous[k]=true
		for slot in (2 if high else 1):
			var reach:=155.
			var chosen:=-1
			for li in v.lights:
				var key:=int(li[0])
				if li[1]!=3 or li[8]<4. or selected.has(key) or li[9]<6.:continue
				var s:=vec(li,2)-cam.position
				if s.y<.35:continue
				var d:=s.length_squared()
				if previous.has(key):d*=.7
				if s.dot(-cam.basis.z)<-2.:d*=1.65
				if d<reach:
					reach=d
					chosen=key
			if chosen>=0:selected[chosen]=true
	if high and which==0 and f.level==5:
		var best:=25.*25.
		var lamp:=0
		for li in v.lights:
			if li[0]>-1001 or li[1]!=4:continue
			var delta:=vec(li,10)-cam.position
			var score:=delta.length_squared()
			if delta.dot(-cam.basis.z)<-5.:score*=2.4
			var id:=int(li[0])
			if lit.has(id) and lights[id].shadow_enabled:score*=.77
			if score<best:
				lamp=id
				best=score
		if lamp:selected[lamp]=true
	for a in v.lights:
		var k := int(a[0])
		var type := int(a[1])
		var tint := vec(a,5)
		var energy := float(a[8])
		if type==0 or type==2:
			if type==2: tint=tint.lerp(vec(a,16),.33)
			ambient+=tint*energy
			continue
		now[k]=true
		var l: Light3D=lights.get(k)
		if l==null:l=new_light(k,type)
		l.visible=true
		l.position=vec(a,2)
		l.light_color=from_linear(tint)
		l.light_energy=energy
		l.light_volumetric_fog_energy=.24 if underground else .16
		if type==1 or type==4:
			var target := vec(a,10)
			var direction := target-l.position
			if direction.length_squared()>.000001:
				l.look_at(target,Vector3.UP if absf(direction.normalized().y)<.999 else Vector3.RIGHT)
		if type==1:
			l.light_specular=.29 if which==0 else .66
			l.light_energy*=.8
			l.shadow_enabled=not low and (which==0 or inset) and bool(a[15]) and shadows==0
			if which==1 and high and v.kind=="hands":
				arm_shadow(l)
				if shadows>0:
					l.shadow_opacity=.64
					l.shadow_caster_mask=7
			if inset:
				l.directional_shadow_max_distance=470. if v.kind=="sea" else 57.
				l.shadow_normal_bias=.45
			if not key_light or (l.shadow_enabled and not key_light.shadow_enabled):key_light=l
			if l.shadow_enabled:
				shadows+=1
				if which==0 and v.sky and not low and not f.thermal and not f.get("sortie") and v.kind=="world":
					air_gain=.47*energy*(1.-.38*float(v.night))*minf(1.24,.44+float(v.density)*43.)
					l.light_volumetric_fog_energy=clampf(.54+3.07*air_gain*air_gain,.46,4.2)
		elif type==3:
			l.omni_range=clampf(a[9] if a[9] else 18.,.05,1200.)
			l.omni_attenuation=2.
			l.light_energy*=.53 if labour else ((.83 if tint.z>tint.x else .535) if underground else .52)
			l.shadow_enabled=selected.has(k)
			l.light_volumetric_fog_energy=.80 if underground else .54
			if l.shadow_enabled:
				l.shadow_bias=.061
				l.shadow_normal_bias=.65
				l.shadow_blur=1.24
				l.shadow_opacity=.73
				l.omni_shadow_mode=OmniLight3D.SHADOW_DUAL_PARABOLOID
		else:
			l.spot_range=clampf(a[9] if a[9] else 30.,.05,1500.)
			l.spot_attenuation=1.45 if underground and a[9]>27. else 2.
			l.spot_angle=clampf(rad_to_deg(a[13]),.1,89.9)
			l.spot_angle_attenuation=clampf(1./maxf(.18,1.-float(a[14])*.83),.35,4.)
			l.light_energy*=.36 if labour else (.69 if underground else .8)
			l.light_volumetric_fog_energy=.15 if labour else .36
			l.shadow_enabled=not low and which==0 and (bool(a[15]) or ((tunnel or labour) and a[9]>=20.))
			if k<=-1001:
				l.shadow_enabled=selected.has(k)
				l.light_volumetric_fog_energy=.405
				l.light_specular=.61
				l.spot_angle_attenuation=1.12
			if l.shadow_enabled:
				l.shadow_bias=.054
				l.shadow_normal_bias=.52
				l.shadow_blur=1.08
				l.shadow_opacity=.7
	for key in lit:
		if not now.has(key):lights[key].visible=false
	lit=now
	if ambient.length_squared()<.0001:ambient=Vector3(.14,.17,.22)
	var amount := maxf(.01,maxf(ambient.x,maxf(ambient.y,ambient.z)))
	env.ambient_light_color=from_linear(ambient/amount)
	env.ambient_light_energy=amount*(.584 if underground else .36 if v.kind=="carrier" else .53 if f.level==5 or labour else .45)
	if which==0:snow_incident(f,v,ambient)
	var horizon := vec(v.fog)
	var fog := from_linear(horizon)
	var outdoor := bool(v.sky)
	if which==1:
		env.ssao_enabled=high and v.kind=="hands" and float(f.ao)>0
		env.ssao_radius=.055
		env.ssao_intensity=.435*float(f.ao)/100.
		env.ssao_detail=.84
	if which!=1:
		env.background_mode=Environment.BG_COLOR
		env.background_color=fog
		env.fog_enabled=float(v.density)>.00001
		if env.fog_enabled:
			env.fog_light_color=fog
			env.fog_density=float(v.density)*.62
			env.fog_light_energy=1.
			env.fog_aerial_perspective=0.
		env.ssao_enabled=(which==0 or inset) and not low and float(f.ao)>0
		if inset:env.ssao_radius=(4.7 if v.battery.plane else 11.) if v.kind=="sea" else 1.06
		env.ssao_intensity=1.3*float(f.ao)/100.
		env.glow_enabled=(which==0 or inset) and not low
		env.glow_intensity=.223 if underground else .36
		env.volumetric_fog_enabled=which==0 and not low and (underground or air_gain>.001 or (high and (labour or f.level==5 or f.level==30 or f.level==3 or f.level==2) and bool(f.state=="play") and not f.get("sortie") and not f.thermal))
		if env.volumetric_fog_enabled:
			env.volumetric_fog_length=46. if underground else 75.
			env.volumetric_fog_density=.0106 if tunnel else .0061 if underground else (.00175 if f.level==2 or f.level==3 else .0026)
			env.volumetric_fog_albedo=Color("#b9bcc1") if underground else Color("#caddec")
			env.volumetric_fog_ambient_inject=.23 if underground else .14
			env.volumetric_fog_emission=Color("#6384a2") if underground else Color.BLACK
			env.volumetric_fog_emission_energy=.0022 if underground else 0.
			env.volumetric_fog_anisotropy=.31 if tunnel else .52 if air_gain>.01 else .19
			env.volumetric_fog_sky_affect=.05
			env.volumetric_fog_temporal_reprojection_enabled=not f.photo
			env.volumetric_fog_temporal_reprojection_amount=.77
			if env.fog_enabled:env.fog_density=float(v.density)*(.47 if underground else .54)
		env.ssr_enabled=high and which==0 and (underground or f.level==40 or f.level==30 or (f.get("north")=="yard")) and not f.thermal
		if env.ssr_enabled:
			env.ssr_max_steps=36
			env.ssr_fade_in=.16
			env.ssr_fade_out=2.4
			env.ssr_depth_tolerance=.26
		env.ssil_enabled=high and (inset or (which==0 and (underground or labour or f.level==5 or v.kind=="carrier")))
		if env.ssil_enabled:
			env.ssil_radius=2.4
			env.ssil_intensity=.56
			env.ssil_sharpness=.83
	if outdoor:
		var top := from_linear(vec(v.top))
		if not atmosphere.sky_top_color.is_equal_approx(top):atmosphere.sky_top_color=top
		if not atmosphere.sky_horizon_color.is_equal_approx(fog):
			atmosphere.sky_horizon_color=fog
			atmosphere.ground_horizon_color=fog
			atmosphere.ground_bottom_color=from_linear(horizon*(.54 if snow_return.w>0. else .24))
	env.tonemap_exposure=clampf(float(f.env),.48,2.5)*(.813 if outdoor else .964 if underground else .81 if v.kind=="carrier" else .91)

func focus_image(f: Dictionary,v: Dictionary):
	if which==1:
		if f.photo and which==1:env.tonemap_exposure*=pow(2.,f.photo.ev)
		return
	var d:=0.
	var strength:=0.
	var guard:=false
	var iris: Array=f.lens if which==0 else (v.battery.focus if v.has("battery") else [0.,0.,0.,0.])
	if not f.photo and iris[0] and iris[2]>.3 and not low:
		d=1./float(iris[0])
		strength=clampf(iris[2]*.029,.009,.28)
		guard=iris[3]>0
	var enabled:=strength>0. and d>.04 and not (guard and which==0)
	lens.dof_blur_near_enabled=enabled
	lens.dof_blur_far_enabled=enabled and not guard
	if enabled:
		lens.dof_blur_amount=strength
		lens.dof_blur_near_distance=clampf(d*.81,.03,2500.)
		lens.dof_blur_near_transition=maxf(.12,d*.76)
		lens.dof_blur_far_distance=d*1.13
		lens.dof_blur_far_transition=maxf(1.,d*1.45)
	if f.photo:env.tonemap_exposure*=pow(2.,f.photo.ev)

func show_view(v: Dictionary, f: Dictionary):
	visible=true
	low=f.quality=="low" or (which==2 and not v.has("battery"))
	high=f.quality=="high"
	cam.transform=depot.pose(int(v.eye)).orthonormalized()
	var height_angle:=clampf(v.fov,1.,179.)
	var near:=maxf(.001,v.near)
	var far:=maxf(1.,v.far)
	if f.photo and which<2 and v.has("shift"):
		var h:=2.*near*tan(deg_to_rad(height_angle)*.5)
		var offset:=Vector2(v.shift[0]*v.ratio,v.shift[1])*(h*.5)
		cam.set_frustum(h,offset,near,far)
		plate.sample_at(int(f.photo.sample),int(f.photo.sequence))
	else:
		cam.set_perspective(height_angle,near,far)
		if plate.enabled:plate.sample_at(0,0)
	if which==1:
		var use:bool=v.kind=="hands" and not f.photo and not f.thermal and not low
		var strength:float=f.ao/100. if high and use else 0.
		gear.configure(near,far,height_angle,strength,v.get("handLens",[]) if use else [])
	elif which==0:
		var protect:bool=f.lens[3]>.5 and not f.photo and not low
		var circle: Array=f.lens.duplicate() if protect else []
		if protect:
			circle[1]*=get_viewport().scaling_3d_scale
			circle[2]*=get_viewport().scaling_3d_scale
		gear.configure(near,far,height_angle,0.,circle)
	var flat:=update_meshes(v)
	lighting(v,f)
	if which==0:
		marks.apply(v.get("contacts",[]),low)
		boots.apply(v,f,low)
		landmarks.apply(v,f,cam,low,high)
	particles.apply(depot,v)
	focus_image(f,v)
	if which!=1:mirror.update(self,v,f,flat)

