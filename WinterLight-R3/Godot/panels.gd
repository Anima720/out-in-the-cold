extends RefCounted
# A single native-resolution, premultiplied BGRA overlay. The independently
# updatable tiles are never sampled outside their source area.
var parent: Control
var shader: ShaderMaterial
var size:=Vector2i.ZERO
var tile:=Vector2i.ZERO
var atlas:={}
var pending:={}
var updates:=0
var area:=0

func setup(node: Control, mat: ShaderMaterial):
	parent=node
	shader=mat
	parent.resized.connect(fit)

func fit():
	if size.x>0 and size.y>0:
		parent.scale=parent.size/Vector2(size)

func reset(dims: Vector2i, step: Vector2i):
	for block in atlas.values():
		block.view.hide()
		block.view.queue_free()
	atlas.clear()
	pending.clear()
	size=dims
	tile=step
	fit()

func allocate(pos: Vector2i)->Dictionary:
	var dims:=(size-pos).min(tile)
	var view:=TextureRect.new()
	view.expand_mode=TextureRect.EXPAND_IGNORE_SIZE
	view.stretch_mode=TextureRect.STRETCH_SCALE
	view.position=pos
	view.size=dims
	view.mouse_filter=Control.MOUSE_FILTER_IGNORE
	view.material=shader
	view.texture_filter=CanvasItem.TEXTURE_FILTER_NEAREST
	parent.add_child(view)
	var block:={"view":view,"image":Image.create(dims.x,dims.y,false,Image.FORMAT_RGBA8)}
	atlas[pos]=block
	return block

func paint(m: Array, bytes: PackedByteArray)->bool:
	if m.size()!=8:return false
	var dims:=Vector2i(m[0],m[1])
	var step:=Vector2i(m[2],m[3])
	var length:=int(m[5])
	if dims.x<1 or dims.y<1 or dims.x>8192 or dims.y>8192 or step.x<1 or step.y<1:return false
	if length<0 or length>dims.x*dims.y*4 or length>134217728:return false
	if m[6]:bytes=bytes.decompress(length,FileAccess.COMPRESSION_ZSTD if int(m[6])==2 else FileAccess.COMPRESSION_DEFLATE)
	if bytes.size()!=length:return false
	if m[4]:reset(dims,step)
	if size!=dims or tile!=step:return false
	var index:=0
	for p in m[7]:
		var xy:=Vector2i(p[0],p[1])
		var wh:=Vector2i(p[2],p[3])
		var pos:=xy/tile*tile
		var num:=wh.x*wh.y*4
		if wh.x<1 or wh.y<1 or xy.x<0 or xy.y<0 or index+num>length:return false
		if xy.x+wh.x>mini(size.x,pos.x+tile.x) or xy.y+wh.y>mini(size.y,pos.y+tile.y):return false
		var block: Dictionary=atlas[pos] if atlas.has(pos) else allocate(pos)
		var sub:=Image.create_from_data(wh.x,wh.y,false,Image.FORMAT_RGBA8,bytes.slice(index,index+num))
		if wh==block.image.get_size():block.image=sub
		else:block.image.blit_rect(sub,Rect2i(Vector2i.ZERO,wh),xy-pos)
		pending[pos]=block
		index+=num
	area+=length/4
	updates+=1
	return index==length

func commit():
	for block in pending.values():
		var view: TextureRect=block.view
		if not view.texture:view.texture=ImageTexture.create_from_image(block.image)
		else:view.texture.update(block.image)
	pending.clear()

