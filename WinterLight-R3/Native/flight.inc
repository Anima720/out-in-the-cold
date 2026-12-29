// Add small, local-space hardware to the same animated head and torso.
// Separate batches retain the baked visibility keys of every R2 mesh.
function headsetTrim(head) {
  const h=new Skin(true,'hardware');
  const edge=(a,y,r=.001)=>[(.143+r)*Math.sin(a),y,-(.155+r)*Math.cos(a)];
  const line=(lo,hi,n,y,r)=>Array.from({length:n+1},(_,j)=>edge(lo+(hi-lo)*j/n,y,r));
  h.pipe(line(-1.37,1.37,32,.107,.002),.0024,0x171f26,'hardware',6);
  h.pipe(line(-1.37,1.37,32,.112,.002),.00125,0x697982,'hardware',5);
  h.pipe(line(-1.34,1.34,34,.149,.0015),.0018,0x152028);
  for(const s of LR){
    for(const a of [.49,.557,1.08,1.265]){
      h.tube(edge(a*s,.128,.0003),edge(a*s,.128,.0024),.004,0x19262b,'hardware',10);
      h.tube(edge(a*s,.128,.0024),edge(a*s,.128,.0032),.0023,0x8c9791,'hardware',8);
    }
    for(let j=0;j<5;j++){
      const a=(.91+j*.118)*s;
      h.pipe(line(a,a+.084*s,3,.138,.002),.00246,j>2?0x5c6970:0x17252a,'hardware',5);
    }
    // Headband, pressure seal and control dial.
    h.ring([.146*s,.057,0],times(X,s),.047,.00245,0x253033,'hardware',22);
    h.ring([.158*s,.057,0],times(X,s),.018,.0019,0x727b74,'hardware',16);
    for(let j=0;j<10;j++){
      const u=j*TAU/10,p=[s*.157,.057+.023*Math.cos(u),.023*Math.sin(u)];
      h.tube(p,add(p,[s*.002,0,0]),.0019,0x89938d,'hardware',6);
    }
    h.pipe([[s*.122,.128,.023],[s*.138,.129,.064],[s*.132,.077,.091],[s*.139,.041,.074],[s*.153,.041,.048]],.00285,0x202a27,'hardware',6);
  }
  // A wire grille on the moving microphone capsule.
  for(let i=-3;i<=3;i++){
    const z=-.1566+.0038*Math.pow(i/3,2);
    h.tube([-.039,.011+i*.00295,z],[0,.011+i*.00295,z],.00069,0x515955,'hardware',4);
  }
  h.tube([-.051,.008,-.141],[-.045,.01,-.142],.0078,0x6e6863,'hardware',8);
  h.build(head,finishes(true));
}
function pilotVest(g,x,z){
  const h=new Skin(true,'hardware'),p=(a,b,c)=>[x+a,b,z+c];
  const stitch=0x92846a;
  for(const s of LR){
    const rim=[];
    for(let j=0;j<=24;j++){
      const u=TAU*j/24;
      rim.push(p(s*(.113+.066*Math.cos(u)),.011+.157*Math.sin(u),-.154));
    }
    h.pipe(rim,.0019,0x784026,'hardware',5);
    for(let i=0;i<12;i++){
      const t=i/12;
      h.tube(p((.111+.017*t)*s,.089+.067*t,-.191+.026*t),p((.149-.019*t)*s,.089+.067*t,-.191+.026*t),.0007,0x38483e,'hardware',4);
    }
    for(const k of LR)h.tube(p((.128+.027*k)*s,.085,-.201),p((.128+.027*k)*s,.085,-.206),.00275,stitch,'hardware',8);
    h.pipe([p(.043*s,.154,-.136),p(.045*s,.084,-.154),p(.05*s,.033,-.157),p(.047*s,-.129,-.142)],.0029,0x26332f);
  }
  h.box(p(0,0,-.154),[.013,.303,.004],0x252f2e);
  for(let j=-8;j<=10;j++)h.box(p(0,j*.012,-.157),[.006,.005,.003],0x636c63);
  h.box(p(0,.134,-.161),[.015,.028,.006],nickel);
  h.build(g);
}

