'use strict';
// Replay full paints, overlapping crops, resets, resizes and transparent clears.
// The reassembled byte stream has to exactly match the premultiplied source.
const {changes,PaintSurface}=require('../Native/panels.cjs');
const assert=require('node:assert/strict'),{zstdDecompressSync}=require('node:zlib');
const surface=new PaintSurface();
let seed=123,w,h,front,dst;
const rand=n=>(seed=(Math.imul(1664525,seed)+1013904223)>>>0)%n;
let blocks=0,total=0,max=0;
for(let t=0;t<550;t++){
 let reset=t%57===0||t%118===0;
 if(t%57===0){
  w=2+rand(1300);h=2+rand(841);
  front=Buffer.alloc(w*h*4);
 }
 const x=reset?0:rand(w),y=reset?0:rand(h),width=reset?w:1+rand(w-x),height=reset?h:1+rand(h-y);
 let pixels=Buffer.alloc(width*height*4);
 if(t%3!==0)for(let i=0;i<rand(5000);i++)pixels.writeUInt32LE(rand(0xffffffff),rand(width*height)*4);
 for(let r=0;r<height;r++)pixels.copy(front,((y+r)*w+x)*4,r*width*4,(r+1)*width*4);
 const bytes=surface.copy(front,w,h,{x,y,width,height});
 assert(bytes.equals(pixels),'bad crop '+t);
 assert(bytes.buffer instanceof SharedArrayBuffer);
 const out=changes({bytes,x,y,width,height,size:[w,h],reset});
 if(reset){dst=Buffer.alloc(w*h*4);assert(out.meta[4])}
 if(out){
  const [ww,hh,tw,th,full,n,compression,list]=out.meta;
  assert.equal(ww,w);assert.equal(hh,h);
  const data=compression===2?zstdDecompressSync(out.bin):out.bin;
  assert.equal(n,data.length);let pos=0;
  for(const [xx,yy,nn,mm] of list){
   assert.equal(Math.floor(xx/tw),Math.floor((xx+nn-1)/tw));
   assert.equal(Math.floor(yy/th),Math.floor((yy+mm-1)/th));
   for(let row=0;row<mm;row++){
    data.copy(dst,((yy+row)*w+xx)*4,pos,pos+nn*4);pos+=nn*4;
   }
  }
  assert.equal(pos,data.length);max=Math.max(max,list.length);blocks+=list.length;total+=out.bin.byteLength;
 }
 assert(front.equals(dst),'mismatch '+t);
}
console.log('PASS · 550 interface updates · '+blocks+' regions · '+total+' bytes · peak '+max+' tiles');
