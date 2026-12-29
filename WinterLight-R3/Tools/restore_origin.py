"""Recreate the ignored R2 mirror from an unmodified checkout and the pinned HTML.
No download, checkout, or installation is performed. Existing edits stay untouched.
"""
import argparse, hashlib, json, os
from pathlib import Path
from origin_check import ROOT, REV, SOURCE, CATALOG, ORIGIN, check

def fixed(raw,expected,name):
    if hashlib.sha256(raw).hexdigest()==expected:
        return raw
    lf=raw.replace(b'\r\n',b'\n')
    for value in (lf,lf.replace(b'\n',b'\r\n')):
        if hashlib.sha256(value).hexdigest()==expected:
            return value
    raise ValueError('Different R2 file: '+str(name)+' (expected '+REV+')')

def remember(dst,value):
    if dst.exists():
        if dst.read_bytes()!=value:
            raise ValueError('Not overwriting a modified file: '+str(dst))
        return
    dst.parent.mkdir(parents=True,exist_ok=True)
    with dst.open('xb') as f:
        f.write(value)

def restore(web,html):
    catalog=json.loads(CATALOG.read_text('utf8'))
    assert len(catalog)==1227
    web=web.resolve()
    if ORIGIN.is_symlink() or os.path.realpath(ORIGIN)!=str(ORIGIN):
        raise ValueError('Origin must be a normal directory')
    # Verify all inputs before writing. Git archives on Unix and Git for
    # Windows may differ only in checkout line endings.
    verified=[]
    for name,digest in catalog.items():
        src=web/name
        dst=ORIGIN/name
        if not src.resolve().is_relative_to(web) or not dst.resolve().is_relative_to(ORIGIN):
            raise ValueError(name)
        verified.append((dst,fixed(src.read_bytes(),digest,name)))
    for dst,value in verified:
        remember(dst,value)
    if not (ORIGIN/'REVISION').exists():
        remember(ORIGIN/'REVISION',(REV+'\n').encode('ascii'))
    assert (ORIGIN/'REVISION').read_text('utf8').strip()==REV
    if html is not None:
        remember(ORIGIN/'index.html', fixed(html.read_bytes(),SOURCE,html))
    if (ORIGIN/'index.html').is_file():
        check()
    else:
        print('Verified 1227 R2 files. Re-run with --html Origin/dist/index.html after npm run build.')

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--web',type=Path,default=ROOT.parent)
    parser.add_argument('--html',type=Path)
    cli=parser.parse_args()
    restore(cli.web,cli.html)
