extends Node3D
# Small orthogonal projections on the actual geometry. An oval shadow
# softens as a foot lifts. Sunlight and work lamps still cast true shadows.
var pool: Array[Decal]=[]
var stain: ImageTexture
var used:=0
func _ready():
	var img:=Image.create(64,64,false,Image.FORMAT_RGBA8)
	for y in 64:
		for x in 64:
			var d:float=Vector2(x-31.5,y-31.5).length_squared()/(31.5*31.5)
			img.set_pixel(x,y,Color(.024,.037,.052,exp(-d*4.6)*clampf((1.-d)*4.,0.,1.)))
	img.generate_mipmaps()
	stain=ImageTexture.create_from_image(img)

func apply(marks: Array,low: bool):
	var j:=0
	for a in marks:
		if j>=64:break
		if low and a[3]<.5:continue
		var d: Decal
		if j<pool.size():d=pool[j]
		else:
			d=Decal.new()
			d.texture_albedo=stain
			d.normal_fade=.47
			d.upper_fade=.22
			d.lower_fade=.41
			d.distance_fade_enabled=true
			d.distance_fade_begin=26.
			d.distance_fade_length=10.
			add_child(d)
			pool.append(d)
		d.size=Vector3(a[3],.57,a[4])
		d.position=Vector3(a[0],a[1]-.033,a[2])
		d.rotation.y=a[6]
		d.modulate=Color(1.,1.,1.,a[5])
		d.visible=true
		j+=1
	for i in range(j,used):pool[i].hide()
	used=j

