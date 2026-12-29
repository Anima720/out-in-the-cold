"""Exercise denial, retry, menu, checkpoints, faders, lamp and lift in the actual native window."""
from pathlib import Path
import textwrap
from qa_browser import game
from runtime import SHOTS
path=Path(__file__).resolve().parents[1]/'Origin/tools/test_frontend.py'
source=path.read_text('utf8')
body=textwrap.dedent(source[source.index('        errors = []'):source.index('        browser.close()')])
body=body.replace('pg.add_init_script("""','pg.evaluate("""()=>{').replace('e.message);""")','e.message);}""")')
body=body.replace("pg.goto(DIST+'?q=low')",'')
with game(1280,720,'q=low') as (pg,ev):
 exec(compile(body,str(path),'exec'))

