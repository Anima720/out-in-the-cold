"""R2's own audio analyser, injected before the menu in the isolated test build."""
from pathlib import Path
import textwrap
from qa_browser import game
path=Path(__file__).resolve().parents[1]/'Origin/tools/test_title_theme.py'
source=path.read_text('utf8')
body=textwrap.dedent(source[source.index("        assert ev('!!__TITLE_THEME"):source.index('    finally:')])
body=body.replace("""ev("dispatchEvent(new Event('blur'))")""","pg.rpc(send={'blur':True})")
body=body.replace("""ev("dispatchEvent(new Event('focus'))")""","pg.rpc(send={'focus':True})")
with game(720,405,'q=low&cover_probe=1') as (pg,ev):
 errors=[]
 pg.on('console',lambda m:errors.append(m.text[:200]) if m.type=='error' else None)
 pg.on('pageerror',lambda e:errors.append(str(e)))
 wait=pg.wait_for_function
 fixture=False
 wait('window.__ready&&window.sessions?.length')
 exec(compile(body,str(path),'exec'))

