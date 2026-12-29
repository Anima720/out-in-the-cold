extends RefCounted

# This extension is optional and only needed by the game, never by the editor.
static func install()->bool:
	if ClassDB.class_exists(&"WinterClock"):return true
	var base:=OS.get_executable_path().get_base_dir()
	if OS.has_feature("editor"):base=ProjectSettings.globalize_path("res://").path_join("..").simplify_path()
	var path:=base.path_join("Runtime/winter_clock.gdextension")
	if not FileAccess.file_exists(path):return false
	if GDExtensionManager.load_extension(path)!=GDExtensionManager.LOAD_STATUS_OK:return false
	return ClassDB.class_exists(&"WinterClock")

