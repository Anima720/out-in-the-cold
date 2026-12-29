// Original four-panel needle atlas. The RGBA channels store new growth,
// exposed wood, depth of retained powder, and alpha-tested coverage. The bake
// uses its own PRNG, never G.rnd, Math.random or the stream planting a tree.
function sprayTexture(){
  const W=1024,H=512,data=new Uint8Array(W*H*4);
  // Uncovered texels carry a neutral under-needle colour for edge filtering.
  for(let j=0;j<data.length;j+=4){data[j]=106;data[j+2]=29}
  for(let tile=0;tile<4;tile++){
    const rnd=mulberry32(0x72fa31+tile*23209);
    const offset=((tile&1)*512+(tile>>1)*256*W)*4;
    const {min,max,cos,sin,abs,floor,ceil,hypot}=Math;
    // A short, tapered stroke with analytic subpixel coverage. Twigs are
    // drawn from rear to front. Snow raises the retention channel in drifts
    // and lightly bridges neighbouring needles without coating all the tips.
    function draw(x,y,u,v,r,end,age,wood,load,drift=false){
      const dx=u-x,dy=v-y,n=max(1,ceil(hypot(dx,dy)*.86));
      const green=min(255,max(1,age*255)),bark=wood*255,powder=load*255;
      for(let i=0;i<=n;i++){
        const t=i/n,a=x+dx*t,b=y+dy*t,q=r+(end-r)*t,w=q+.52;
        const left=max(3,ceil(a-w)),right=min(508,floor(a+w));
        const up=max(3,ceil(b-w)),bottom=min(252,floor(b+w));
        for(let py=up;py<=bottom;py++){
          const ry=(py-b)*(py-b);
          let j=offset+4*(py*W+left);
          for(let px=left;px<=right;px++,j+=4){
            const ds=(px-a)*(px-a)+ry;
            if(ds>=w*w)continue;
            const aa=min(1,w-Math.sqrt(ds));
            if(drift){
              const soft=1-.312*ds/(w*w)-.162*(py-b)/w;
              data[j+2]=max(data[j+2],min(255,aa*powder*soft));
              data[j+3]=max(data[j+3],aa*191);
            }else{
              const a0=data[j+3],f=aa+(1-aa)*(1-a0/255);
              data[j]+=f*(green-data[j]);
              data[j+1]+=f*(bark-data[j+1]);
              data[j+2]+=f*(powder-data[j+2]);
              data[j+3]=a0+aa*(255-a0);
            }
          }
        }
      }
    }
    const drifts=[];
    function tuft(x,y,a,L,age,hold){
      const end=a+(rnd()-.5)*.54;
      const u=x+cos(end)*L,v=y+sin(end)*L;
      draw(x,y,u,v,1.18,.44,.28,.68,.161);
      const n=4+floor(L*.32);
      const green=.65+rnd()*.39;
      for(let i=0;i<n;i++){
        const t=(i+rnd())/n,ox=x+(u-x)*t,oy=y+(v-y)*t;
        const side=i&1?1:-1;
        const th=end+side*(.56+rnd()*.964)*(1-.43*t);
        const l=(5.1+7*rnd())*(1-.242*t);
        const tint=age*green*(.62+.22*rnd()+.31*t);
        draw(ox,oy,ox+l*cos(th),oy+l*sin(th),.74+.56*rnd(),.168,tint,0,.09+rnd()*.22);
      }
      if(hold>.42)drifts.push([x,y-1,u-.164*(u-x),v-.148*(v-y),2.34+2.73*rnd(),.73+rnd()*2.2,hold]);
    }
    function bough(x,y,a,L,w,quality,sign,hanging){
      const k=max(3,Math.round(L/10));
      let dx=x,dy=y;
      const curve=(rnd()-.5)*.79+.18*sign;
      const cold=.22+.69*rnd();
      const drape=1+(hanging?.22:0);
      for(let i=0;i<k;i++){
        const t=i/k,th=a+t*curve+.136*Math.sin(t*5+x);
        const px=dx+cos(th)*L/k,py=dy+sin(th)*L/k;
        const r=w*(1.07-.77*t);
        draw(dx,dy,px,py,r,r*.83,.28,.87,.18);
        const sd=(i&1)?sign:-sign;
        const shade=quality*(.65+.45*t);
        // Irregular fans emerge from the twig at several scales. The
        // shortest pendant shoots partly occlude the main needle axis.
        for(let j=0;j<2;j++){
          const s=j?-sd:sd;
          if(j&&rnd()<(t>.80?.1:.21))continue;
          const ang=th+s*(.43+rnd()*.86)*(1-.44*t);
          const reach=(6.2+18*rnd())*(1.16-.44*t)*(hanging&&s<0?drape:1);
          const dust=cold*(.61+.58*rnd())*(s===sign?1:.78);
          tuft(dx+(px-dx)*j*.43,dy+(py-dy)*j*.43,ang,reach,shade,dust);
        }
        if(i===k-1)tuft(dx,dy,th,13+7*rnd(),quality,.5*cold);
        if(cold>.38)drifts.push([dx,dy-.84,px,py-.84,(4.8-2.3*t)*(.71+rnd()*.67),2.9-1.61*t,cold]);
        dx=px;dy=py;
      }
    }
    const deflect=(tile-1.5)*4.2;
    const spine=x=>128+8*sin(x*.015+.57*tile)+deflect*sin(x*.024+tile);
    const trunk=[];
    for(let i=0;i<=38;i++){
      const x=10+i*12.31,y=spine(x),t=i/38;
      if(i){
        const [ox,oy]=trunk[i-1];
        draw(ox,oy,x,y,3.7-2.9*t,3.47-2.81*t,.31+.13*t,.84,.22);
      }
      trunk.push([x,y]);
    }
    // Layered whorls, asymmetrical lengths, a few broken gaps between the
    // oldest shoots. No grid-aligned pairs at equal spacing.
    for(const side of [-1,1]){
      const hanging=tile>=2&&side<0;
      let x=17+15*rnd(),group=0;
      while(x<437){
        const t=x/480;
        const angle=side*(.51+.61*rnd()+(hanging?.27:0)-.22*t);
        const len=(94-42*t+11*sin(12*t+tile))*(.618+.554*rnd())*(1-.113*tile/3);
        bough(x,spine(x),angle,len,2.29-.96*t,.59+.194*t+.14*rnd(),side,hanging);
        if(group%3===1) bough(x+7,spine(x+7),angle*.42,len*.78,1.34,.62+.16*t,side,false);
        x+=14.94+23.6*rnd()+(rnd()>.82?14:0);
        group++;
      }
    }
    for(let j=1;j<38;j++){
      const [x,y]=trunk[j],sd=j&1?1:-1;
      const t=j/38;
      tuft(x,y,.33*sd+sd*rnd()*.81,12+13*rnd(),.52+.36*t,.39+.54*rnd());
      if((j+tile)%7!==0){
        const [a,b]=trunk[j-1];
        drifts.push([a,b+1,x,y+1,(5.42-2.51*t)*(.54+.78*rnd()),4.68-2.63*t,.34+.53*rnd()]);
      }
    }
    for(const side of [-1,0,1])tuft(466,spine(466),side*.48,22+5*rnd(),.971,.56);
    for(const [x,y,u,v,r,w,snow] of drifts){
      draw(x,y,u,v,r,w,0,0,snow,true);
      if(snow<.49||rnd()<.18)continue;
      const size=.73+rnd()*.94,dx=(u-x)*.55,dy=(v-y)*.55;
      for(let i=0;i<3;i++){
        const px=x+dx*(.62+.37*i)+(rnd()-.5)*r*1.86;
        const py=y+dy*(.62+.37*i)+(rnd()-.56)*r*2.36;
        const radius=(.59+rnd()*.68)*size*r;
        draw(px,py,px+.7,py+.72,radius,.73*radius,0,0,.47+snow*(.27+.31*rnd()),true);
      }
    }
    // Small crust breaks are coherent at a two-to-eight texel scale
    // and naturally retire through the ordinary atlas mip chain.
    for(let y=3;y<253;y++)for(let x=3;x<509;x++){
      const j=offset+4*(y*W+x);
      if(data[j+2]>61){
        const ridge=.55*sin(x*.573+y*.422)+.45*cos(x*.812-y*.618);
        const scatter=cos(x*.189-.285*y+1.51*ridge);
        data[j+2]=min(255,max(0,data[j+2]*(.984+.139*ridge+.123*scatter)+(rnd()-.5)*18));
      }
    }
  }
  const t=new THREE.DataTexture(data,W,H,THREE.RGBAFormat);
  t.name='Frost / live boughs';t.generateMipmaps=true;
  t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;
  t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping;t.needsUpdate=true;
  return t;
}
