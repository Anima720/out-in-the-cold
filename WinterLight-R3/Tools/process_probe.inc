// Only in opt-in QA runs. Session aggregate counts, no input or personal data.
if (qa && process.env.WINTER_PRESSURE==='1'){
 const {PerformanceObserver}=require('node:perf_hooks');
 let paints=0,pixels=0,maxGC=0,totalGC=0,wall=Date.now();
 const perf=new PerformanceObserver(l=>{for(const p of l.getEntries()){maxGC=Math.max(maxGC,p.duration);totalGC+=p.duration}});
 perf.observe({entryTypes:['gc']});
 const receive=paint;
 let checked=0;
 paint=(e,rect,image)=>{
  if(checked<4&&typeof surface!=='undefined'&&rect.width>0&&rect.height>0&&!paintBusy){
   const {width:w,height:h}=image.getSize();
   const b=surface.copy(image.getBitmap(),w,h,rect);
   if(!b||!b.equals(image.crop(rect).toBitmap()))throw new Error('BGRA copy differs');
   checked++;if(checked===4)log('PASS in-process tile copy');
  }
  paints++;pixels+=rect.width*rect.height;receive(e,rect,image)
 };
 const fd=path.join(data,'memory.jsonl');
 setInterval(()=>{
  const now=Date.now(),m=process.memoryUsage();
  fs.appendFileSync(fd,JSON.stringify([now,now-wall,m.rss,m.heapUsed,m.external,m.arrayBuffers,sock.writableLength,paints,pixels,maxGC,totalGC])+'\n');
  wall=now;maxGC=totalGC=paints=pixels=0;
 },500).unref();
}
