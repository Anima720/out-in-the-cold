extends SceneTree
func _initialize():
	print("static call ",ClassDB.has_method("class_call_static"))
	var has_clock:=preload("res://cadence.gd").install()
	print("has clock ",has_clock)
	if has_clock:
		for dt in [200,1000,3000,9000,14000]:
			var samples: Array=[]
			for i in 100:
				var begin:=Time.get_ticks_usec()
				ClassDB.call("class_call_static",&"WinterClock",&"delay",dt)
				samples.append(Time.get_ticks_usec()-begin)
			samples.sort()
			print(dt," ",[samples[0],samples[49],samples[94],samples[99]])
	quit()
