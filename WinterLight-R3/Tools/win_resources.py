"""Brand the unembedded, unsigned Godot Windows export with the game portrait.
Uses Win32 resource functions only. Verifies the group and every frame after
updating the file. Do not run this on a signed build or on an embedded PCK.
"""
from pathlib import Path
import ctypes as C
import ctypes.wintypes as W
import struct,sys
from contextlib import contextmanager
root=Path(__file__).resolve().parents[1]
portrait=root/'Godot/icon.ico'
K=C.WinDLL('kernel32',use_last_error=True)
T=W.LPVOID
NUM=C.c_void_p
INT=W.DWORD
BOOL=W.BOOL
WORD=W.WORD
def api(name,result,*args):
    f=getattr(K,name);f.argtypes=list(args);f.restype=result;return f
def ok(v):
    if not v:raise C.WinError(C.get_last_error())
    return v
def name(n):
    if n<65536:return n
    return C.wstring_at(n)
def ref(n):
    return C.cast(C.c_wchar_p(n),NUM) if isinstance(n,str) else n
load=api("LoadLibraryExW",T,W.LPCWSTR,T,INT)
release=api("FreeLibrary",BOOL,T)
enumerate_names=C.WINFUNCTYPE(BOOL,T,NUM,NUM,C.c_ssize_t)
enumerate_langs=C.WINFUNCTYPE(BOOL,T,NUM,NUM,WORD,C.c_ssize_t)
entries=api("EnumResourceNamesW",BOOL,T,NUM,enumerate_names,C.c_ssize_t)
langs=api("EnumResourceLanguagesW",BOOL,T,NUM,NUM,enumerate_langs,C.c_ssize_t)
locate=api("FindResourceExW",T,T,NUM,NUM,WORD)
sizeof=api("SizeofResource",INT,T,T)
read=api("LoadResource",T,T,T)
addr=api("LockResource",T,T)
begin=api("BeginUpdateResourceW",T,W.LPCWSTR,BOOL)
edit=api("UpdateResourceW",BOOL,T,NUM,NUM,WORD,T,INT)
finish=api("EndUpdateResourceW",BOOL,T,BOOL)
@contextmanager
def library(path):
    h=ok(load(str(path),0,0x22))
    try:yield h
    finally:ok(release(h))
def table(path):
    found={}
    with library(path) as h:
        @enumerate_langs
        def language(module,t,n,lang,user):
            p=ok(locate(h,t,n,lang))
            found[t,name(n),lang]=C.string_at(ok(addr(ok(read(h,p)))),sizeof(h,p))
            return True
        @enumerate_names
        def names(module,t,n,user):
            langs(h,t,n,language,0);return True
        for k in (3,14,16):entries(h,k,names,0)
    return found
def block(tag,kind,value=b'',children=()):
    def align(b):return b+b'\0'*(-len(b)%4)
    def z(text):return (text+'\0').encode('utf-16-le')
    data=z(value) if isinstance(value,str) else value
    size=len(data)//2 if kind==1 else len(data)
    segment=align(struct.pack('<HHH',0,size,kind)+z(tag))+data
    for c in children:segment=align(segment)+c
    return struct.pack('<H',len(segment))+segment[2:]
def version_info(ver,lang):
    fields={'CompanyName':'Anima720','FileDescription':'弃于寒冬 · 雪线之光 R3','FileVersion':ver,'InternalName':'WinterLight',
            'OriginalFilename':'弃于寒冬.exe','ProductName':'弃于寒冬 · 雪线之光 R3','ProductVersion':ver,
            'Comments':'Out in the Cold / Winter Light R3 · Godot 4'}
    a,b,c,d=map(int,ver.split('.'));h=(a<<16)|b;l=(c<<16)|d
    version=struct.pack('<13I',0xFEEF04BD,0x00010000,h,l,h,l,0x3f,0,0x40004,1,0,0,0)
    names=block(f'{lang:04X}04B0',1,children=[block(k,1,v) for k,v in fields.items()])
    strs=block('StringFileInfo',1,children=[names])
    tables=block('VarFileInfo',1,children=[block('Translation',0,struct.pack('<HH',lang,1200))])
    return block('VS_VERSION_INFO',0,version,[strs,tables])
def icons():
    data=portrait.read_bytes()
    h,typ,n=struct.unpack_from('<HHH',data)
    assert h==0 and typ==1 and 2<=n<=16
    group=data[:6];icons={}
    for i in range(n):
        w,y,colors,z,planes,depth,count,off=struct.unpack_from('<BBBBHHII',data,6+i*16)
        assert w==y and z==0 and off+count<=len(data)
        icons[i+1]=data[off:off+count]
        group+=struct.pack('<BBBBHHIH',w,y,colors,0,planes,depth,count,i+1)
    return group,icons
def check(path):
    group,ico=icons()
    res=table(path)
    groups=[k for k in res if k[0]==14]
    assert groups
    for group_key in groups:
        assert res[group_key]==group
        for i,frame in ico.items():assert res[3,i,group_key[2]]==frame
    assert any('雪线之光 R3'.encode('utf-16-le')in v for k,v in res.items() if k[0]==16)
    print('Icon verified',len(ico),'frames,',len(groups),'group(s), version strings OK')
def stamp(path,version):
    root_path=path.resolve()
    if not root_path.is_relative_to((root/'Build').resolve()) or root_path.suffix.lower()!='.exe' or not path.with_suffix('.pck').exists():raise ValueError('Expected the exported EXE + PCK under the Build folder')
    group,frames=icons()
    old=table(path)
    if any('雪线之光 R3'.encode('utf-16-le') in v and version.encode('utf-16-le') in v for k,v in old.items() if k[0]==16) and any(x==group for x in old.values()):
        check(path);return
    new={}
    groups=[k for k in old if k[0]==14] or [(14,1,1033)]
    versions=[k for k in old if k[0]==16] or [(16,1,1033)]
    for k in groups:
        new[k]=group
        for j,d in frames.items():new[(3,j,k[2])]=d
    for k in versions:new[k]=version_info(version,k[2] or 1033)
    handle=ok(begin(str(path),False))
    try:
        for t,n,lang in old.keys()-new.keys():ok(edit(handle,t,ref(n),lang,None,0))
        for (t,n,lang),value in new.items():
            data=C.create_string_buffer(value)
            ok(edit(handle,t,ref(n),lang,data,len(value)))
    except BaseException:
        finish(handle,True);raise
    else:ok(finish(handle,False))
    check(path)
if __name__=='__main__':
    import argparse,re
    parser=argparse.ArgumentParser(description="Inspect a portable player executable. Stamping is performed by package.py.")
    parser.add_argument('exe',nargs='?',type=Path)
    parser.add_argument('--list',action='store_true')
    parser.add_argument('--check',action='store_true')
    opts=parser.parse_args()
    ver=re.search(r'^config/version="([0-9.]+)"',(root/'Godot/project.godot').read_text('utf8'),re.M).group(1)
    exe=opts.exe or root/'Build'/'WinterLight'/'弃于寒冬.exe'
    if opts.list:print([(k,len(v)) for k,v in table(exe).items()])
    else:check(exe)
