extends RefCounted
const KEYMAP = {
 KEY_ESCAPE:"Escape",KEY_ENTER:"Enter",KEY_KP_ENTER:"NumpadEnter",KEY_LEFT:"ArrowLeft",KEY_RIGHT:"ArrowRight",
 KEY_UP:"ArrowUp",KEY_DOWN:"ArrowDown",KEY_SHIFT:"ShiftLeft",KEY_CTRL:"ControlLeft",KEY_ALT:"AltLeft",
 KEY_SPACE:"Space",KEY_TAB:"Tab",KEY_BACKSPACE:"Backspace",KEY_DELETE:"Delete",KEY_HOME:"Home",KEY_END:"End",
 KEY_PAGEUP:"PageUp",KEY_PAGEDOWN:"PageDown",KEY_BRACKETLEFT:"BracketLeft",KEY_BRACKETRIGHT:"BracketRight",
 KEY_EQUAL:"Equal",KEY_MINUS:"Minus",KEY_COMMA:"Comma",KEY_PERIOD:"Period",KEY_QUOTELEFT:"Backquote",
 KEY_SLASH:"Slash",KEY_BACKSLASH:"Backslash",KEY_SEMICOLON:"Semicolon",KEY_APOSTROPHE:"Quote"
}
var msg := {}
var motion := Vector2.ZERO
var locked := false

func key_name(e: InputEventKey) -> String:
	var c:=int(e.physical_keycode if e.physical_keycode else e.keycode)
	if c>=KEY_A and c<=KEY_Z:return "Key"+String.chr(c)
	if c>=KEY_0 and c<=KEY_9:return "Digit"+String.chr(c)
	if c>=KEY_F1 and c<=KEY_F12:return "F"+str(c-KEY_F1+1)
	var label: String=KEYMAP.get(c,"")
	if c in [KEY_CTRL,KEY_SHIFT,KEY_ALT] and e.location==KEY_LOCATION_RIGHT:label=label.replace("Left","Right")
	return label

func add(k: String,data):
	if not msg.has(k): msg[k]=[]
	msg[k].append(data)

func event(e: InputEvent):
	if e is InputEventKey:
		var code:=key_name(e)
		if code!="":add("key",[code,e.pressed,e.echo,e.shift_pressed,e.ctrl_pressed,e.alt_pressed])
	elif e is InputEventMouseMotion:
		if locked:motion+=e.screen_relative
		else:add("input",{"type":"mouseMove","x":int(e.position.x),"y":int(e.position.y)})
	elif e is InputEventMouseButton:
		var button: int=e.button_index
		var x:=int(e.position.x)
		var y:=int(e.position.y)
		var wheel:=button in [MOUSE_BUTTON_WHEEL_UP,MOUSE_BUTTON_WHEEL_DOWN]
		var dy: int=roundi(e.factor*(120 if button==MOUSE_BUTTON_WHEEL_DOWN else -120)) if wheel else 0
		if wheel and not e.pressed:return
		if locked:
			add("pointer",[e.pressed,2 if button==MOUSE_BUTTON_RIGHT else 0 if button==MOUSE_BUTTON_LEFT else 1,x,y,dy])
		elif wheel:
			add("input",{"type":"mouseWheel","x":x,"y":y,"deltaX":0,"deltaY":-dy,"canScroll":true})
		elif button in [MOUSE_BUTTON_LEFT,MOUSE_BUTTON_MIDDLE,MOUSE_BUTTON_RIGHT]:
			add("input",{"type":"mouseDown" if e.pressed else "mouseUp","x":x,"y":y,"button":"left" if button==MOUSE_BUTTON_LEFT else "right" if button==MOUSE_BUTTON_RIGHT else "middle","clickCount":1})

func flush()->Dictionary:
	var outgoing:=msg
	if motion!=Vector2.ZERO:outgoing["motion"]=[roundi(motion.x),roundi(motion.y)]
	motion=Vector2.ZERO
	msg={}
	return outgoing

