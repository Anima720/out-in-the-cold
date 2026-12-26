// The playable dialogue is indexed once. Duplicate IDs are an error, including
// collisions between chapters that happen to initialize in a different order.
// Format: cue, character, spoken text, simplified Chinese subtitle, radio link.
import { WINTER_CUES } from './winter-lines.js';
const cues=[
  ...WINTER_CUES,
  // cave
  ['P1_TRUCK_00','TRUCK', 'Boss. Boss! You with us?', '头儿。头儿！还清醒吗？'],
  ['P1_GRIN_01','GRINCH', "Whole mountain came down. Price got the President out — bird's long gone.", '整座山都塌了。普莱斯把总统带出去了——直升机早飞了。'],
  ['P1_SAND_02','SANDMAN', 'Then we walk out. Truck, take point.', '那就自己走出去。特拉克，打头。'],
  ['P1_TRUCK_01','TRUCK', 'Lights ahead. Not ours.', '前面有灯光。不是我们的人。'],
  ['P1_SAND_03','SANDMAN', "Makarov's men. Weapons free.", '马卡洛夫的人。自由开火。'],
  ['P1_GRIN_02','GRINCH', 'Office on the right. They were hauling something out of here in a hurry.', '右边有间办公室。他们急着把什么东西运出去。'],
  ['P1_GRIN_03','GRINCH', 'Flight manifests, wire transfers… all pointing at one word. "Oasis."', '航班清单、转账记录……全指向同一个词：「绿洲」。'],
  ['P1_SAND_04','SANDMAN', "That's where Makarov's running. Price needs this.", '马卡洛夫就是往那儿跑的。得让普莱斯知道。'],
  ['P1_TRUCK_02','TRUCK', 'Cage elevator, north end. Still got power.', '北头有罐笼，还通着电。'],
  ['P1_SAND_05','SANDMAN', "Everybody in. We're going up.", '全员进笼。我们上去。'],
  ['P2_GRIN_01','GRINCH', 'Anybody else think elevator music would help?', '有人觉得这时候放点电梯音乐会好点吗？'],
  ['P2_TRUCK_03','TRUCK', "Can't reach anyone outside the valley. No extraction.", '信号出不了山谷。联系不上接应的人。'],
  ['P2_SAND_01','SANDMAN', 'Ore train in the yard runs north past the old radar station. That dish can reach Price.', '货场那列运矿车往北开，会经过旧雷达站。那口天线能联系上普莱斯。'],
  ['P2_TRUCK_01','TRUCK', "Top's hot. Get ready.", '上面有人。准备好。'],
  ['P2_TRUCK_02','TRUCK', 'BTR! Get off the road!', 'BTR！离开路面！'],
  ['P2_GRIN_02','GRINCH', 'Chief — RPGs in the hoist house! Kill that thing!', '队长——提升机房里有 RPG！干掉那铁家伙！'],
  ['P2_GRIN_03','GRINCH', 'Scratch one BTR!', 'BTR 报销了！'],
  ['P2_SAND_03','SANDMAN', 'Rail yard. Move, move!', '去货场。快，快！'],
  // director
  ['SAND_01','SANDMAN', "Train's pulling out! Move, move, move!", '列车要开了！快，快，快！'],
  ['GRIN_01','GRINCH', 'You want us to catch a train? In this?', '你要我们追火车？就这天气？'],
  ['TRUCK_01','TRUCK', "I'm on! Boss, come on!", '我上来了！头儿，快！'],
  ['SAND_02','SANDMAN', 'Clear these cars. Push to the engine.', '清掉这些车厢，推进到车头。'],
  ['GRIN_02','GRINCH', 'Snowmobiles, left side!', '左侧，雪地摩托！'],
  ['TRUCK_02','TRUCK', "More on the right! They're coming alongside!", '右边还有！他们靠上来了！'],
  ['SAND_03','SANDMAN', 'Grinch, take the engine. Truck, with me.', '格林奇，去控制车头。特拉克，跟我来。'],
  ['GRIN_03','GRINCH', "Engine's mine. Anybody know how to drive a Russian train?", '车头拿下了。谁会开俄国火车？', true],
  ['GRIN_05','GRINCH', 'Big lever, all the way forward. How hard can it be?', '大操纵杆，推到底。能有多难？', true],
  ['TRUCK_05','TRUCK', 'Boss, get on that DShK!', '队长，上那挺 DShK！'],
  ['TRUCK_03','TRUCK', "Hind! Up ahead!", '雌鹿直升机！前方上空！'],
  ['SAND_05','SANDMAN', 'Light it up! Keep it off the engine!', '打它！别让它靠近车头！'],
  ['GRIN_04','GRINCH', 'Uh, guys? Bridge coming up.', '呃，各位？前面是桥。', true],
  ['TRUCK_04','TRUCK', "It's lining up on the bridge—", '它对准桥了——'],
  ['SAND_06','SANDMAN', 'Everybody — JUMP!', '所有人——跳！'],
  ['TRUCK_06','TRUCK', 'Boss… Boss! On your feet.', '头儿……头儿！站起来。'],
  ['KRAS_01','克拉辛', 'Американцы на поезде. Остановить состав. Любой ценой.', '美国人在火车上。把车拦下来，不惜一切代价。', true],
  ['TRUCK_07','TRUCK', 'More sleds — both sides!', '又来一批雪地摩托——两边都有！'],
  ['GRIN_06','GRINCH', 'Got sleds coming up the left!', '左边又上来几辆雪地摩托！', true],
  ['TRUCK_08','TRUCK', 'Right side! Swing it around!', '右边！把枪转过去！'],
  ['GRIN_07','GRINCH', "Bridge is gone! I'm on the brakes — she won't stop!", '桥没了！我在刹车——停不下来了！', true],
  ['TRUCK_09','TRUCK', 'Get to the side! Get ready to jump!', '到车边上去！准备跳车！'],
  // part5
  ['P5_TRUCK_08','TRUCK', "Two transports, north! They're dropping troops!", '北面，两架运输直升机！他们要索降！'],
  ['P5_SAND_10','SANDMAN', "Use the heavy gun! There's an RPG on the rack!", '用重机枪！武器架上还有 RPG！'],
  ['P5_GRIN_HIP','GRINCH', 'Transport down!', '运输直升机被击落了！'],
  ['P5_GRIN_01','GRINCH', "Tell me that's the radar station. Tell me it's not another train.", '告诉我那是雷达站。别又是一列火车。'],
  ['P5_TRUCK_00','TRUCK', 'Old Soviet early-warning site. Dish on the roof looks intact.', '苏联时期的预警站。楼顶那口天线看着还完整。'],
  ['P5_SAND_02','SANDMAN', 'If it still talks, Price gets his intel. Move.', '只要它还能用，情报就能送到普莱斯手上。走。'],
  ['P5_TRUCK_06','TRUCK', "Generator's on the west wall, boss. Somebody's gotta wake it up.", '发电机在西墙外，头儿。得有人去把它弄醒。'],
  ['P5_TRUCK_01','TRUCK', 'Contacts on the ridge! They followed our tracks!', '山脊上有敌人！他们顺着脚印追来了！'],
  ['P5_SAND_03','SANDMAN', 'Grinch, get that uplink running. Truck, on the sandbags. We hold this building!', '格林奇，把上行链路弄起来。特拉克，守沙袋。守住这栋楼！'],
  ['P5_GRIN_02','GRINCH', "Uplink's live. Upload's slow — this thing's older than my dad.", '链路通了。上传慢得要命，这玩意儿比我爸岁数还大。'],
  ['P5_KRAS_01','克拉辛', 'Американцы. Вам некуда идти. Верните то, что взяли, — и умрёте быстро.', '美国人，你们无路可走了。把拿走的东西交出来——可以让你们死得痛快点。', true],
  ['P5_GRIN_03','GRINCH', 'Twenty-five percent!', '百分之二十五！'],
  ['P5_GRIN_04','GRINCH', "Fifty percent! Keep 'em off me!", '百分之五十！别让他们靠近我！'],
  ['P5_GRIN_05','GRINCH', 'The dish took a hit! We lost the signal!', '天线被打中了！信号断了！'],
  ['P5_TRUCK_07','TRUCK', "Boss, roof! Somebody's gotta realign that dish!", '队长，上楼顶！得有人把天线重新对准！'],
  ['P5_SAND_09','SANDMAN', 'Dish is aligned. Try it now!', '天线对好了，再试试！'],
  ['P5_GRIN_06','GRINCH', "We're back online. Upload's moving again!", '信号恢复！进度条又动了！'],
  ['P5_TRUCK_02','TRUCK', 'Heavy armor at the gate! More behind him!', '大门口有重装兵！后面还有！'],
  ['P5_SAND_05','SANDMAN', 'Focus fire! One at a time — hit them with everything!', '集中火力！一个一个来——所有家伙都往他们身上招呼！'],
  ['P5_GRIN_07','GRINCH', "Last heavy's down!", '最后一个重装兵倒下了！'],
  ['P5_GRIN_07A','GRINCH', "He's down! Keep firing!", '倒了一个！继续开火！'],
  ['P5_TRUCK_03','TRUCK', "That Hind's back!", '那架雌鹿又回来了！'],
  ['P5_GRIN_10','GRINCH', 'Truck! TRUCK!', '特拉克！特拉克！'],
  ['P5_SAND_07','SANDMAN', "…He's gone. Stay on that uplink, Grinch.", '……他走了。盯住上行链路，格林奇。'],
  ['P5_GRIN_11','GRINCH', 'Igla in the armory, boss! Kill that son of a bitch!', '军械库里有针式导弹，头儿！把那狗娘养的打下来！'],
  ['P5_GRIN_08','GRINCH', "It's down! It's down!", '打下来了！打下来了！'],
  ['P5_GRIN_12','GRINCH', 'Ninety-five percent! Almost there!', '百分之九十五！就差一点了！'],
  // finale
  ['P5_GRIN_13','GRINCH', 'Chief! CHIEF! Stay with me!', '队长！队长！撑住！'],
  ['P5_GRIN_14','GRINCH', "I got you. I got you, boss. Don't you quit on me.", '抓住了。头儿，我抓住你了。撑住，别睡。'],
  ['P5_GRIN_15','GRINCH', 'Ninety-nine percent. It needs a manual send. Boss… they\'re at the door.', '百分之九十九。得手动确认发送。头儿……他们到门口了。'],
  ['P5_GRIN_REFUSE','GRINCH', "You won't get it!", '你休想！'],
  ['P5_KRAS_02','克拉辛', 'Где данные?', '数据在哪？'],
  // cine
  ['E_PRICE_01','PRICE', "This one's for Metal.", '这一枪，替 Metal 打。'],
  ['E_NIKO_01','NIKOLAI', "Price, I'm over East Station. No movement outside.", '普莱斯，我到东站上空了。外面没人走动。', true],
  ['E_NIKO_02','NIKOLAI', "Wait. A signal! It's weak. I'm going in.", '等等，有信号！很弱。我下去看看。', true],
  ['E_SAND_01','SANDMAN',"Price... it's in your hands now.",'普莱斯……剩下的，交给你了。'],
  ['E_SAND_02','SANDMAN','Metal zero-one... out.','Metal 0-1……完毕。'],
];
export const CALL = {
  MC_CONTACT: ["Contact! Take cover!", '有敌人！找掩护！'],
  MC_DOWN: ['Tango down.', '干掉一个。'],
  MC_DOWN2: ['Got him.', '解决了。'],
  MC_RELOAD: ['Reloading!', '换弹！'],
  MC_NADE: ['Grenade! Get clear!', '手雷！快躲开！'],
  MC_FLANK: ["They're flanking us!", '有人从侧面包抄！'],
  MC_FINISH: ["That one's still moving!", '那个还在动！'],
  MC_RETREAT: ["They're falling back!", '他们在后撤！'],
  MC_MG: ['Machine gunner! Stay down!', '机枪手！压低身子！'],
  MC_SNIPER: ['Sniper! Watch for the glint!', '狙击手！注意镜头反光！'],
  MC_SHOTGUN: ['Shotgunner closing in!', '霰弹枪手冲过来了！'],
  MC_MELEE: ['Get off me!', '滚开！'],
};
for(const actor of ['GRINCH','TRUCK']){
  for(const [key,words] of Object.entries(CALL))cues.push([key+'_'+actor,actor,...words]);
}
export const LINES=Object.create(null);
for (const [key,...line] of cues) {
  if (key in LINES) throw new Error('Duplicate dialogue cue '+key);
  LINES[key]=line;
}
Object.freeze(LINES);
