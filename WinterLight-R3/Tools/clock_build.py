"""Optional rebuild for the provided Windows x64 clock extension."""
from pathlib import Path
import os,shutil,subprocess,sys
root=Path(__file__).resolve().parents[1]
zig=root/'QA/compiler/ziglang/zig.exe'
cc=str(zig) if zig.is_file() else shutil.which("zig")
if not cc:raise SystemExit('Need zig cc. Tested with Zig 0.13.0. The built DLL is already included.')
temp=root/'QA/native'
temp.mkdir(exist_ok=True,parents=True)
env=dict(os.environ,ZIG_LOCAL_CACHE_DIR=str(temp/'build'),ZIG_GLOBAL_CACHE_DIR=str(temp/'cache'))
subprocess.run([cc,'cc','-Werror','-O2','-s','-shared',str(root/'Native/clock.c'),'-o','winter_clock.dll'],cwd=temp,env=env,check=True)
dest=root/(sys.argv[1] if len(sys.argv)>1 else 'Runtime')
dest.mkdir(exist_ok=True,parents=True)
shutil.copyfile(temp/'winter_clock.dll',dest/'winter_clock.dll')
print('Built',dest/'winter_clock.dll')

