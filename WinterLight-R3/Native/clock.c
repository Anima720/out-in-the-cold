/* A small Godot 4.5 timer extension for the x64 build.
 * Uses one private Windows waitable timer only. No busy wait, timer resolution
 * request, OS power-plan override or change to the simulation clock.
 */
#define WIN32_LEAN_AND_MEAN
#ifndef _WIN32_WINNT
#define _WIN32_WINNT 0x0A00
#endif
#include <windows.h>
#include "gdextension_interface.h"
#ifndef CREATE_WAITABLE_TIMER_HIGH_RESOLUTION
#define CREATE_WAITABLE_TIMER_HIGH_RESOLUTION 0x2
#endif

typedef void *Name;
static GDExtensionInterfaceGetProcAddress lookup;
static GDExtensionClassLibraryPtr lib;
static GDExtensionTypeFromVariantConstructorFunc to_int;
static GDExtensionInterfaceVariantGetType type_of;
static GDExtensionInterfaceVariantNewNil nil;
static GDExtensionPtrDestructor drop_name;
static Name class_id;
static HANDLE timer;
#define API(t,f) ((GDExtensionInterface##t)lookup(f))

static void wait_us(int64_t us) {
    if (us<=0 || us>50000) return;
    LARGE_INTEGER when;
    when.QuadPart=-10*us;
    if (timer && SetWaitableTimer(timer,&when,0,NULL,NULL,FALSE)) {
        WaitForSingleObject(timer,60);
    } else if (us>=1000) {
        Sleep((DWORD)(us/1000));
    }
}
static void delay(void *d,GDExtensionClassInstancePtr o,const GDExtensionConstVariantPtr *a,GDExtensionInt n,GDExtensionVariantPtr result,GDExtensionCallError *err) {
    if(result)nil(result);
    if(n!=1){
        err->error=n>1?GDEXTENSION_CALL_ERROR_TOO_MANY_ARGUMENTS:GDEXTENSION_CALL_ERROR_TOO_FEW_ARGUMENTS;
        err->expected=1;
        return;
    }
    if(type_of(a[0])!=GDEXTENSION_VARIANT_TYPE_INT){
        err->error=GDEXTENSION_CALL_ERROR_INVALID_ARGUMENT;
        err->argument=0;
        err->expected=GDEXTENSION_VARIANT_TYPE_INT;
        return;
    }
    int64_t us=0;
    to_int(&us,(GDExtensionVariantPtr)a[0]);
    wait_us(us);
    err->error=GDEXTENSION_CALL_OK;
}
static void ptr_delay(void *d,GDExtensionClassInstancePtr o,const GDExtensionConstTypePtr *a,GDExtensionTypePtr result) {
    wait_us(*(const int64_t*)a[0]);
}
static void init(void *unused,GDExtensionInitializationLevel level){
    if(level!=GDEXTENSION_INITIALIZATION_SCENE || class_id)return;
    timer=CreateWaitableTimerExW(NULL,NULL,CREATE_WAITABLE_TIMER_HIGH_RESOLUTION,TIMER_MODIFY_STATE|SYNCHRONIZE);
    if(!timer)timer=CreateWaitableTimerW(NULL,FALSE,NULL);
    to_int=API(GetVariantToTypeConstructor,"get_variant_to_type_constructor")(GDEXTENSION_VARIANT_TYPE_INT);
    type_of=API(VariantGetType,"variant_get_type");
    nil=API(VariantNewNil,"variant_new_nil");
    GDExtensionInterfaceStringNameNewWithLatin1Chars name=API(StringNameNewWithLatin1Chars,"string_name_new_with_latin1_chars");
    drop_name=API(VariantGetPtrDestructor,"variant_get_ptr_destructor")(GDEXTENSION_VARIANT_TYPE_STRING_NAME);
    Name parent,meth,arg,empty;
    name(&class_id,"WinterClock",0);
    name(&parent,"Object",0);
    name(&meth,"delay",0);
    name(&arg,"microseconds",0);
    name(&empty,"",0);
    GDExtensionClassCreationInfo5 cls={.is_abstract=1,.is_exposed=1};
    API(ClassdbRegisterExtensionClass5,"classdb_register_extension_class5")(lib,&class_id,&parent,&cls);
    void *blank=NULL;
    GDExtensionPropertyInfo p={.type=GDEXTENSION_VARIANT_TYPE_INT,.name=&arg,.class_name=&empty,.hint_string=&blank,.usage=6};
    GDExtensionClassMethodArgumentMetadata meta=GDEXTENSION_METHOD_ARGUMENT_METADATA_INT_IS_INT64;
    GDExtensionClassMethodInfo m={.name=&meth,.call_func=delay,.ptrcall_func=ptr_delay,
        .method_flags=GDEXTENSION_METHOD_FLAG_STATIC|GDEXTENSION_METHOD_FLAG_NORMAL,
        .argument_count=1,.arguments_info=&p,.arguments_metadata=&meta};
    API(ClassdbRegisterExtensionClassMethod,"classdb_register_extension_class_method")(lib,&class_id,&m);
    drop_name(&arg);drop_name(&meth);drop_name(&parent);drop_name(&empty);
}
static void finish(void *unused,GDExtensionInitializationLevel level){
    if(level!=GDEXTENSION_INITIALIZATION_SCENE || !class_id || !drop_name)return;
    API(ClassdbUnregisterExtensionClass,"classdb_unregister_extension_class")(lib,&class_id);
    drop_name(&class_id);
    class_id=NULL;
    if(timer)CloseHandle(timer);
    timer=NULL;
}
__declspec(dllexport) GDExtensionBool winter_clock_init(GDExtensionInterfaceGetProcAddress p,GDExtensionClassLibraryPtr library,GDExtensionInitialization *setup){
    lookup=p;lib=library;
    setup->minimum_initialization_level=GDEXTENSION_INITIALIZATION_SCENE;
    setup->initialize=init;setup->deinitialize=finish;
    return 1;
}
