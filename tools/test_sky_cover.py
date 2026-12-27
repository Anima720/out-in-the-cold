"""Exercise moving-world light coordinates using actual GPU transmission samples."""
from io import BytesIO
from PIL import Image, ImageStat, ImageChops
from qa_browser import game, frame


def check():
    with game(1008, 567, "q=high&adaptive=0&god=1&profile=1") as (pg, ev):
        pg.add_style_tag(content="#ui{visibility:hidden!important}")
        ev("""window.pp=__profile.PP;window.w=__profile.W;window.sheet=pp.scene.cover;
          window.skyU=w.sky.material.uniforms;
          __begin(1);__sim(.4,.02);skyU.uT.value=77;""")
        frame(pg, 4)
        ev("""window.coverage=()=>{
          const {rt}=sheet,{width:n,height:m}=rt,r=__G.renderer,gl=r.getContext();
          const data=new Uint8Array(n*m*4),dst=r.getRenderTarget();
          const light=pp.scene.volume.march.uniforms.cloudLight.value;
          if(light.map!==rt.texture||light.weight<=0)throw Error('unbound sky');
          try{
            r.setRenderTarget(rt);
            gl.readPixels(0,0,n,m,gl.RGBA,gl.UNSIGNED_BYTE,data);
          }finally{r.setRenderTarget(dst);}
          const v=new __THREE.Vector3(),samples=[],gain=light.size;
          function pick(x,y,z){
            v.set(x,y,z+__G.s).applyMatrix4(w.sun.shadow.matrix);
            const a=(.5+(v.x-.5)*gain)*n-.5,b=(.5+(v.y-.5)*gain)*m-.5;
            if(a<0||b<0||a>=n-1||b>=m-1)throw Error('outside footprint');
            const j=Math.floor(b),i=Math.floor(a),u=a-i,t=b-j;
            const row=k=>(1-u)*data[4*(k*n+i)]+u*data[4*(k*n+i+1)];
            return row(j)*(1-t)+t*row(j+1);
          }
          let parallel=0;
          for(let i=-28;i<=28;i+=2)for(let j=-22;j<26;j+=2){
            const {x,y,z}=w.sunDir,h=pick(i,0,j);
            parallel=Math.max(parallel,Math.abs(h-pick(i+x*6,y*6,j+z*6)));
            samples.push(h);
          }
          return {parallel,samples,updates:sheet.updates,gl:gl.getError()};
        };
        window.first=coverage();
        window.measure=()=>{
          const t=coverage(),a=t.samples;
          const errors=a.map((v,j)=>Math.abs(first.samples[j]-v));
          return {spread:Math.max(...a)-Math.min(...a),max:Math.max(...errors),
            mean:errors.reduce((v,p)=>v+p,0)/errors.length,parallel:t.parallel,
            gl:t.gl,updates:t.updates-first.updates};
        };void 0""")
        frame(pg, 5)
        still = ev("measure()")
        assert still["spread"] > 18 and still["max"] == 0 and still["gl"] == 0, still
        assert still["updates"] == 0 and still["parallel"] < .0001, still
        # Freeze the weather field and slide the railway underneath it.
        ev("__G.s+=16.71;__P.pos.z-=3.125")
        frame(pg, 3)
        shift = ev("measure()")
        assert shift["gl"] == 0 and shift["updates"] >= 1, shift
        assert shift["mean"] < .95 and shift["max"] < 7, shift
        print("PASS stable light space, parallel rays and sliding snow", shift, flush=True)
        ev("skyU.uT.value=11")
        frame(pg, 3)
        drift = ev("measure()")
        assert drift["mean"] > 6 and drift["gl"] == 0, drift
        print("PASS wind carries the same cloud field across the level", drift, flush=True)

        def grab(strength):
            ev(f"sheet.strength={strength}")
            frame(pg, 3)
            return Image.open(BytesIO(pg.screenshot())).convert("RGB")

        ev("skyU.uT.value=77")
        changed = ImageChops.difference(grab(1), grab(0)).convert("L")
        snow = ImageStat.Stat(changed.crop((10, 327, 240, 480))).mean[0]
        hand = ImageStat.Stat(changed.crop((489, 344, 709, 497))).mean[0]
        assert snow > .12 and hand > .12, (snow, hand)
        print("PASS receiver and snow", snow, hand, flush=True)
        ev("sheet.strength=1;__begin(10);__sim(.64)")
        frame(pg, 3)
        assert ev("sheet.weight===0&&__G.renderer.getContext().getError()===0")
        print("PASS no atmospheric shadow underground")


if __name__ == "__main__":
    check()
