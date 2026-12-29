extends Control
# Show the supplied R2 cover before the original loading document arrives.
# The moving tick is indeterminate. Only R2 reports percentage progress.
const COVER=preload("res://threshold.webp")
var face:=SystemFont.new()
var bold:=SystemFont.new()
var roman:=SystemFont.new()
var age:=0.
var fade:=-1.
func _ready():
	face.font_names=PackedStringArray(["Microsoft YaHei UI","Microsoft YaHei","SimHei"])
	bold.font_names=face.font_names
	bold.font_weight=900
	roman.font_names=PackedStringArray(["Arial","Segoe UI"])
	roman.font_weight=600

func finish():
	if fade<0.:fade=0.

func _process(delta: float):
	age+=delta
	if fade>=0.:
		fade+=delta
		modulate.a=1.-smoothstep(0.,.21,fade)
		if fade>.215:
			hide()
			set_process(false)
	queue_redraw()

func track(title: String,font: Font,n: int,space: float,p: Vector2,ink: Color)->float:
	for c in title:
		draw_string(font,p,c,HORIZONTAL_ALIGNMENT_LEFT,-1,n,ink)
		p.x+=font.get_string_size(c,HORIZONTAL_ALIGNMENT_LEFT,-1,n).x+space
	return p.x

func _draw():
	if size.x<1. or size.y<1.:return
	var bg:=COVER.get_size()
	var frame:=bg*maxf(size.x/bg.x,size.y/bg.y)
	draw_texture_rect(COVER,Rect2((size-frame)*Vector2(.66,.5),frame),false)
	var fade_box:=PackedVector2Array([Vector2.ZERO,Vector2(size.x*.69,0),Vector2(size.x*.69,size.y),Vector2(0,size.y)])
	var veil:=Color(.01,.036,.06,.44)
	draw_polygon(fade_box,PackedColorArray([veil,Color(veil,0.),Color(veil,0.),veil]))
	var x:=clampf(size.x*.072,28.,180.)
	var n:=clampi(floori(minf(size.x*.081,size.y*.135)),42,156)
	var sub:=clampi(roundi(minf(size.x*.0126,size.y*.02)),12,23)
	var y:=size.y*.5+.12*n-32.
	var anchor:=Vector2(x-.045*n,y)
	track("弃于寒冬",bold,n,n*.065,anchor+Vector2(1,3),Color("#06151e91"))
	track("弃于寒冬",bold,n,n*.065,anchor,Color("#f3f0e6"))
	var line:=y+sub*1.94
	var end:=track("OUT IN THE COLD",roman,sub,sub*.46,Vector2(x+sub*.3,line),Color("#c4d0da"))
	draw_line(Vector2(end+sub,line-sub*.34),Vector2(end+sub*5.3,line-sub*.34),Color("#baccd980"))
	var width:=minf(size.x*.31,360.)
	var at:=Vector2(x,line+39.)
	draw_rect(Rect2(at,Vector2(width,2)),Color("#deeaff35"))
	var scan:=.5-.5*cos(age*3.6)
	draw_rect(Rect2(at+Vector2(scan*.82*width,0),Vector2(.18*width,2)),Color("#e9ab5e"))
	track("正在载入战役…",face,13,1.25,at+Vector2(0,32),Color("#bfced6"))

