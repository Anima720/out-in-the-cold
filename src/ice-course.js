// Positions in metres along the winter road. Negative lanes are on the left.
// A player can shoot the orange latch even when no side lane remains open.
export const WINTER_END=2850, NARROWS=1450, TRACK=4.62;
export const COURSE=[
  {at:259,type:'barrier',lanes:[0,1],name:'第一道哨卡',cost:21},
  {at:486,type:'gap',lanes:[-1,0],name:'薄冰破口',cost:28},
  {at:676,type:'supply',lanes:[0],name:'抢修箱'},
  {at:865,type:'barrier',lanes:[-1,1],name:'桥下路障',cost:24},
  {at:1095,type:'gap',lanes:[0,1],name:'岸冰崩裂',cost:29},
  {at:1300,type:'barricade',lanes:[-1,0,1],name:'封锁线',cost:34},
  {at:1652,type:'pylon',lanes:[0,1],name:'倒塌电塔',cost:27},
  {at:1868,type:'supply',lanes:[1],name:'抢修箱'},
  {at:2074,type:'barrier',lanes:[-1,0],name:'东岸哨卡',cost:24},
  {at:2280,type:'gap',lanes:[0,1],name:'炸裂冰面',cost:30},
  {at:2483,type:'gap',lanes:[-1,0],name:'裂隙延伸',cost:30},
  {at:2710,type:'barricade',lanes:[-1,0,1],name:'最后封锁线',cost:36},
];
export function winterRide(half=false){
  return {start:half?NARROWS:0,next:half?COURSE.findIndex(h=>h.at>NARROWS):0,
    hp:100,lane:0,x:0,vx:0,repeat:0,last:0,broken:0,missed:0,kits:0};
}
// Tap to request one lane. Keeping the key down asks for the outer lane
// after a short delay. Release retains the driver's last instruction.
export function steerRide(ride,axis,dt){
  if(!(dt>0))return;
  const was=ride.last;
  ride.last=axis;
  if(axis&&(axis!==was||ride.repeat<=0)){
    ride.lane=Math.max(-1,Math.min(1,ride.lane+axis));ride.repeat=.48;
  }
  ride.repeat=Math.max(0,ride.repeat-dt);
  const w=6.35, err=ride.x-ride.lane*TRACK;
  const f=Math.exp(-w*dt), term=ride.vx+w*err;
  ride.x=ride.lane*TRACK+(err+term*dt)*f;
  ride.vx=(ride.vx-w*term*dt)*f;
}
export function crossHazard(ride,h,blown){
  const inLane=h.lanes.some(l=>Math.abs(l*TRACK-ride.x)<TRACK*.54);
  if(h.type==='supply'){
    if(!inLane)return 'pass';
    ride.hp=Math.min(100,ride.hp+18);ride.kits++;return 'repair';
  }
  if(blown){ride.broken++;return 'cleared';}
  if(!inLane)return 'pass';
  ride.missed++;return 'impact';
}
export function guide(h){
  if(h.type==='barricade')return '打爆橙色油桶';
  const lanes=h.type==='supply'?h.lanes:[-1,0,1].filter(l=>!h.lanes.includes(l));
  return lanes.map(l=>['向左','居中','向右'][l+1]).join(' / ')+(h.type==='supply'?'取补给':'');
}
