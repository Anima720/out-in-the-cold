extends SceneTree
func _initialize():
	for interval in [10,250,500,1000,2250,7000,12000]:
		var delays: Array=[]
		for j in 90:
			var began:=Time.get_ticks_usec()
			OS.delay_usec(interval)
			delays.append(Time.get_ticks_usec()-began)
		delays.sort()
		print(interval,": ",[delays[0],delays[44],delays[80],delays[88],delays[89]])
	quit()
