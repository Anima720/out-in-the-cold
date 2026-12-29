'use strict';
// Only alpha interface pixels are handled here. Chromium may invalidate its full
// window for one canvas glyph. Keep a previous surface in this worker and send
// tight, byte-exact differences to the matching Godot tiles, in paint order.
const {parentPort}=require('node:worker_threads');
const {zstdCompressSync,constants}=require('node:zlib');
const zstd={params:{[constants.ZSTD_c_compressionLevel]:1},chunkSize:65536};
const TW=256,TH=144;
// A single in-flight frame. The main thread borrows Electron's BGRA view
// only until copy() returns. It never passes the NativeImage to a worker.
// The next copy is blocked by paintBusy until that worker has responded.
class PaintSurface{
 copy(pixels,w,h,{x,y,width,height}){
  if(pixels.byteLength!==w*h*4||x<0||y<0||width<=0||height<=0||x+width>w||y+height>h)return null;
  const cap=w*h*4, size=width*height*4;
  if(!this.slab||this.slab.byteLength<cap)this.slab=Buffer.from(new SharedArrayBuffer(cap));
  const base=4*(y*w+x);
  if(width===w)pixels.copy(this.slab,0,base,base+size);
  else for(let r=0;r<height;r++){
   const a=base+r*w*4;
   pixels.copy(this.slab,r*width*4,a,a+width*4);
  }
  return this.slab.subarray(0,size);
 }
}
let previous=null,w=0,h=0;
function changes(frame) {
 const {bytes,x:X,y:Y,width:W,height:H,size,reset}=frame;
 const first=reset||w!==size[0]||h!==size[1];
 w=size[0];h=size[1];
 if(first)previous=new Uint32Array(w*h);
 const pixels=new Uint32Array(bytes.buffer,bytes.byteOffset,W*H);
 const list=[];
 let length=0;
 for(let ty=Y-Y%TH;ty<Y+H;ty+=TH)for(let tx=X-X%TW;tx<X+W;tx+=TW){
   const x0=Math.max(tx,X),end=Math.min(X+W,tx+TW),y0=Math.max(ty,Y),bottom=Math.min(Y+H,ty+TH);
   let left=end,right=x0-1,top=bottom,last=y0-1;
   for(let y=y0;y<bottom;y++){
    const a=(y-Y)*W-X,b=y*w;
    let i=x0;
    while(i<end&&pixels[a+i]===previous[b+i])i++;
    if(i===end)continue;
    let j=end-1;
    while(j>i&&pixels[a+j]===previous[b+j])j--;
    if(i<left)left=i;
    if(j>right)right=j;
    if(y<top)top=y;
    last=y;
    for(let u=i;u<=j;u++)previous[b+u]=pixels[a+u];
   }
   if(left>right)continue;
   const width=right-left+1,height=last-top+1;
   list.push([left,top,width,height]);
   length+=width*height*4;
 }
 if(!length&&!first)return null;
 const packet=Buffer.allocUnsafeSlow(length);
 let offset=0;
 const ptr=new Uint32Array(packet.buffer,packet.byteOffset,length/4);
 for(const [x,y,n,m] of list)for(let row=0;row<m;row++){
   let base=(y+row)*w+x;
   for(let i=0;i<n;i++)ptr[offset++]=previous[base++];
 }
 const compress=length>=131072;
 const bin=compress?zstdCompressSync(packet,zstd):packet;
 const meta=[w,h,TW,TH,first,length,compress?2:0,list];
 return {meta,bin};
}
if(parentPort)parentPort.on('message',frame=>{
 const out=changes(frame);
 if(out)parentPort.postMessage(out,out.meta[6]?[]:[out.bin.buffer]);
 else parentPort.postMessage(null);
});
module.exports={changes,PaintSurface};
