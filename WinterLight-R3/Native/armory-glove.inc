// Reinforcements are drafted on the actual hand UV islands. They are
// carried by the same triangles as the shell through every open/closed
// pose. The thumb and saddle stay below the projecting knuckle pads.
const polarPads=[
 [228,453,.02,43,13,.54],[229,485,.35,32,9,.46],
 [279,448,-.51,18,8,.43],[298,434,-.51,9,7,.38],
 [140,531,-.17,29,9,.42],[246,564,.28,13,22,.59],
 [248,606,.36,12,16,.58],[210,697,.42,11,20,.59],
 [875,407,-.18,7,24,.27],[892,404,-.18,7,24,.275],
 [909,401,-.18,7,24,.26],[963,392,-.15,15,23,.25],
];
function polarCut(g,stroke,panel,pad,seam){
 g.save();
 // A separate stretch saddle avoids the broad flat tan area on the
 // exposed thumb. Recessed slats follow the long axis of the phalanx.
 panel('M123 458 Q164 429 212 422 Q250 413 287 396 L305 423 Q257 460 272 482 L277 499 L241 514 Q190 485 143 499 Z','#625447',.84);
 panel('M157 452 Q213 429 256 433 L267 454 Q252 468 227 467 L174 467 Z','#393b38',.76);
 for(let j=0;j<6;j++){
   g.save();g.translate(185+13.15*j,453-2.1*Math.sin(j*.51));
   g.rotate(.1);g.lineJoin='round';
   pad(0,0,9,19,3.5,j===5?'#ac7340':'#55564b',0);
   stroke(new Path2D('M-2 -6 L-3 0 L-2 6'),'#252a27',2);
   g.restore();
 }
 panel('M240 422 L279 404 L299 417 L269 450 L259 448 L255 435 Z','#665d4c',.54);
 for(let i=0;i<3;i++){
   g.save();g.translate(270+i*8,434-i*7);g.rotate(-.43);
   pad(0,0,5.2,14,2.5,i===2?'#d09854':'#343631',0);g.restore();
 }
 stroke(new Path2D('M158 477 Q209 463 252 488'),'#382f27',5.2);
 stroke(new Path2D('M158 477 Q209 463 252 488'),'#d4b888',2.4,[4.1,3.35]);
 // Contoured palm heel with recessed flex lines and grippy microdots.
 const suede=new Path2D('M621 434 Q631 415 668 408 L705 428 Q709 458 681 494 L673 534 L681 578 Q665 602 630 579 L601 528 Z');
 panel(suede,'#685944',.82);
 g.save();g.clip(suede);
 for(let y=407;y<598;y+=7.8)for(let x=605;x<713;x+=8.5){
   const u=x+((y|0)&8)*.43;
   g.fillStyle='#b59d7166';g.fillRect(u,y,3.77,3.17);
   g.fillStyle='#29281e94';g.fillRect(u+.48,y+.42,2.67,2.54);
 }
 g.restore();
 panel('M773 402 Q796 390 812 412 L835 454 Q796 495 789 547 L768 575 L737 559 Q726 514 768 468 L783 443 Z','#665a47',.69);
 for(const [x,y,a] of [[774,472,.52],[761,492,.4],[750,513,.25],[746,534,.08]]){
   g.save();g.translate(x,y);g.rotate(a);
   pad(0,0,33,12,5,'#3d3d36',0);
   stroke(new Path2D('M-12 -2 Q2 -4 11 -1'),'#a49878',1.7);
   g.restore();
 }
 // Two-piece dorsal gusset, interrupted welt, and a short safety bartack.
 panel('M226 531 Q241 516 271 535 L288 558 L262 638 L239 684 L208 744 L188 736 L212 656 L235 597 Z','#4a4439',.94);
 for(const [x,y,a,rx,ry] of polarPads.slice(5,8)){
   g.save();g.translate(x,y);g.rotate(a);
   pad(0,0,rx*2,ry*2,7,'#333733',0);
   pad(0,0,rx*1.68,ry*1.68,5,'#55584d',0);
   for(let j=-1;j<2;j++)stroke(new Path2D('M-7 '+(j*7)+' l14 -2'),'#262d28',2.6);
   g.restore();
 }
 for(const [x,y,a] of [[237,635,.36],[158,518,-.23]]){
   g.save();g.translate(x,y);g.rotate(a);
   pad(0,0,21,7,1.7,'#976033',0);
   for(let i=-4;i<=4;i++)stroke(new Path2D('M'+(i*2)+' -3 l.5 6'),'#ecaa5d',1.14);
   g.restore();
 }
 // The palm side of the support thumb is the most exposed surface while
 // walking. Fold a darker leather cap round the end, interrupted by soft
 // pads that compress into the rail when the web of the hand closes.
 panel('M803 457 Q809 422 844 393 L856 389 L869 434 Q837 465 814 492 L798 493 Z','#564739',.57);
 g.save();g.translate(902,400);g.rotate(-.18);
 pad(-6,0,81,74,21,'#b59c73',.73);
 pad(-6,0,68,63,17,'#554d3e',0);
 for(let j=0;j<3;j++){
   const x=-27+17*j;
   pad(x,0,13.5,52.5,6,'#2e332f',0);
   pad(x+.42,-.16,11.25,47.9,5,'#535548',0);
   for(let i=-2;i<=2;i++){
     g.save();g.translate(x,i*8.32);g.rotate(.32);
     pad(0,0,9.1,3.1,1,'#2d302b',0);g.restore();
   }
 }
 g.fillStyle='#bd7a38';g.fillRect(18,-18,5,37);
 for(let i=-3;i<=3;i++){g.fillStyle='#f7b65f';g.fillRect(17,-1+i*4,6,1.47);}
 g.restore();
 g.save();g.translate(968,388);g.rotate(-.15);
 pad(-1,2,60,71,17,'#4d4638',.77);
 pad(-3,2,44,57,15,'#303531',0);
 for(let j=-2;j<=2;j++)stroke(new Path2D('M-18 '+(9*j+3)+' q12 -6 29 -3'),'#5b5b4d',3.21);
 g.restore();
 // A short contrasting seam on the fingertip is visible in profile.
 for(const [x,y,a] of [[939,394,-.12],[388,366,-.52],[494,540,-.53],[558,743,.25]]){
   g.save();g.translate(x,y);g.rotate(a);
   stroke(new Path2D('M0 -18 Q-6 1 0 18'),'#402e23',4.3);
   stroke(new Path2D('M0 -18 Q-6 1 0 18'),'#e1b36e',1.9,[3,2.7]);
   g.restore();
 }
 g.restore();
}
