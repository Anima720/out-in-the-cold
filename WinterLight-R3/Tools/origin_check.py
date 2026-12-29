"""Compare the working copy to the supplied R2 checkout, or a stored catalog.

No git repository, environment variables, network or user profile needed in
the portable kit. The check is always read-only for Origin.
"""
from pathlib import Path
import sys,json,hashlib,subprocess
ROOT=Path(__file__).resolve().parents[1]
ORIGIN=ROOT/'Origin'
REV='ae790f632a89f46d898c5f7d0b99352e7702be11'
SOURCE='74595d448214d1f3e383683a89e7456f548187052030281fa1d0871e604c007f'
CATALOG=ROOT/'Tools/r2-files.json'
def digest(f):return hashlib.sha256(f.read_bytes()).hexdigest()
def inventory(src):
 def git(*args):
  return subprocess.check_output(['git','--no-optional-locks','-C',str(src),*args]).decode('utf8').strip()
 assert git('rev-parse','HEAD')==REV
 assert not git('status','--porcelain','--untracked-files=no')
 names=git('ls-files','-z').strip('\x00').split('\x00')
 assert len(names)==1227 and len(set(names))==len(names)
 data={name:digest(src/name) for name in sorted(names)}
 assert digest(src/'dist/out-in-the-cold-winter-light-r2.html')==SOURCE
 return data
def check(src=None,record=False):
 assert (ORIGIN/'REVISION').read_text('utf8').strip()==REV
 assert digest(ORIGIN/'index.html')==SOURCE
 if src:
  records=inventory(src)
  if record:CATALOG.write_text(json.dumps(records,ensure_ascii=False,indent=1)+'\n','utf8',newline='\n')
 records=json.loads(CATALOG.read_text('utf8'))
 if src:assert records==inventory(src)
 changed=[n for n,v in records.items() if not (ORIGIN/n).is_file() or digest(ORIGIN/n)!=v]
 assert not changed,changed
 counts={k:sum(n.startswith(k+'/') for n in records) for k in ('assets','src','tools')}
 print('R2 OK',REV,len(records),counts,'HTML',SOURCE)
if __name__=='__main__':check(Path(sys.argv[1]) if len(sys.argv)>1 else None,'--record' in sys.argv)
