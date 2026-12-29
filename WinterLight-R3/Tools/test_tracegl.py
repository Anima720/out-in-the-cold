"""Locate failures in the few WebGL calls the asset producer still makes.
Diagnostic only. Fails even if an error was consumed during observation."""
from pathlib import Path
p=Path(__file__).parent/'test_radio_native.py'
src=p.read_text('utf8').split('exec(compile(src,')[0]
exec(compile(src,str(p),'exec'))
changes="""        ev(r'''()=>{
 const r=__G.renderer,gl=r.getContext(),error=gl.getError.bind(gl);
 window.diagnostic={old:error(),events:[],calls:{}};
 const names=new Set([...Object.getOwnPropertyNames(WebGL2RenderingContext.prototype),...Object.getOwnPropertyNames(WebGLRenderingContext.prototype)]);
 for(const n of names){
  if(n==='getError'||n==='constructor'||typeof gl[n]!=='function')continue;
  const call=gl[n].bind(gl);
  gl[n]=function(...args){
   const result=call(...args);
   let code=error();
   diagnostic.calls[n]=(diagnostic.calls[n]||0)+1;
   if(code&&diagnostic.events.length<12)diagnostic.events.push([__G.t,n,code,args.map(x=>String(x).slice(0,42)),Error().stack.slice(0,471)]);
   return result;
  };
 }
}''')
"""
src=src.replace("        pg.set_default_timeout(120000)",changes+"        pg.set_default_timeout(120000)")
src=src.replace('        assert after[0]',"""        diagnostic=ev("diagnostic")
        print('GPU ASSET EVENTS',diagnostic,flush=True)
        assert not diagnostic['old'] and not diagnostic['events']
        assert after[0]""")
exec(compile(src,str(file),'exec'))

