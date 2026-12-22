import {tools} from './pixels.mjs';

// 丛林 · 野性本能。四趾错开，趾尖与肉垫之间断开，掌心带一道叶脉。
export function wildInstinct(put) {
  const {mirror,pair,shape,line,stamp}=tools(put);
  pair(1,0,'....c','....cb','...cbb','...cbba','..cba','.',
    '...ccc','..cbbba','.cbbbbba','.cbbbbba','.cbbbbbba','.bbbbbbba','.bbbbbbba','..bbbbaa','...aaaa');
  pair(11,8,'......c','.....cb','....cbb','....ba','.',
    '...ccb','..cbbba','.cbbbbba','cbbbbbba','bbbbbbaa','bbbbbba','abbbaa','..aaa');
  mirror('a',21,17, 25,18, 30,24, 35,28, 36,33, 33,37, 29,38, 21,35);
  mirror('b',21,17, 25,18, 29,24, 34,28, 34,33, 31,36, 28,36, 21,33);
  shape('c',9,32, 9,28, 16,21, 19,19, 14,27);line('c',10,33, 14,34);
  shape('m',15,27, 18,23, 24,23, 28,21, 26,28, 22,31, 17,31, 23,26, 16,29);
  line('h',14,32, 18,28, 24,25);line('w',16,30, 20,27);
  stamp(3,25,'.x','yxy','xx');stamp(36,23,'.y','yxy','.x');stamp(19,37,'..x','.xyx','..x');
}

// 丛林 · 蜜酿。胖肚蜜罐、结绳和花签，蜜蜂悬在罐口上方。
export function honeyBrew(put) {
  const {shape,stamp,line,pair,mirror}=tools(put);
  mirror('a',21,14, 30,14, 34,20, 36,27, 34,33, 29,38, 21,39);
  mirror('h',21,16, 30,16, 34,23, 34,29, 31,34, 27,36, 21,36);
  shape('g',10,28, 16,30, 27,29, 33,25, 31,33, 25,36, 16,35);
  shape('w',8,27, 10,21, 14,19, 11,25, 12,30);line('w',14,32, 17,33);
  pair(0,11,'aaaaaaaaaaa','mmmmmmmmmmmm','bbbbbbbbbbbb','cccccccccccc','aaaaaaaaaaa','ggggggggggg','hhhhhhhhhh','bbbbbbbbbb');
  stamp(15,20,'...xxx..xx','..xyyyxxyyx','..xyyyyxyyx','xxyyyhhyyxx','xyyyhwwhyyx','xxyyhwwhyyxx',
    '.xxyyhhyyyx','..xyyyyxxx','..xyyyxyyx','...xxx.xx');
  stamp(26,18,'ggggggg','ghhhhhg','ghghhhg','gggwhhg','..gwhhg','..ghhhg','..ghhhg','...ghg');
  line('a',13,35, 27,35, 32,32);line('b',17,36, 28,36);
  shape('a',8,17, 0,12, 3,21, 11,23);line('b',1,14, 9,21);
  stamp(21,0,'..cc.....cc','.cwwc...cwwc','.cwwc..cwwc','..ccc..ccc','....oooo','..hhhohhbo',
    '.hwohohhboo','ohhhoohhhooo','.hhhoohhbo','..ooobboo');
  stamp(6,4,'.x','yxy','.x');stamp(36,11,'..c','.bb','ba');
}

// 丛林 · 惊蛰。闪电劈开土层，两片新叶迎着落雷舒展。
export function springAwakening(put) {
  const {shape,line,stamp}=tools(put);
  shape('a',1,16, 10,17, 17,22, 20,30, 12,29, 6,26);
  shape('b',1,16, 9,17, 16,22, 19,29, 12,25, 7,24);
  shape('c',1,16, 10,18, 16,22, 8,20);line('m',7,21, 17,27, 20,32);
  shape('a',21,32, 26,21, 31,17, 41,15, 37,24, 32,28);
  shape('b',22,30, 26,21, 31,17, 41,15, 34,22, 29,23);
  line('c',25,24, 30,18, 39,15);line('c',23,29, 32,21);line('b',21,33, 21,27);
  shape('g',9,36, 15,32, 21,34, 28,31, 36,35, 24,37, 20,40, 16,37);
  line('c',10,35, 15,33, 20,35);line('h',23,35, 28,32, 33,34);
  shape('x',22,1, 32,1, 24,10, 31,10, 19,26, 21,15, 12,15);
  shape('h',20,1, 30,1, 22,11, 29,11, 19,24, 22,14, 12,14);
  shape('w',20,1, 24,1, 16,13, 12,14);line('w',17,12, 26,12, 21,19);
  stamp(4,6,'..x','.xyx','xywyx','.xyx','..x');stamp(34,7,'.x','xyx','.x');
  stamp(1,29,'bb','.aa');stamp(36,27,'..c','.bb','ba');line('h',9,12, 6,11);line('c',32,14, 36,12);
}

// 丛林 · 箭毒木。叶羽接在长箭后，箭头的桃色毒液聚成一滴。
export function poisonwood(put) {
  const {shape,line,stamp}=tools(put);
  shape('a',4,33, 3,21, 13,13, 12,25, 25,25, 17,35, 5,37);
  shape('b',4,33, 4,21, 12,14, 11,20, 7,25, 11,24, 9,30, 16,26, 22,26, 15,32, 8,34);
  line('c',5,29, 5,22, 11,15);line('c',13,32, 21,26);
  shape('m',1,38, 30,9, 34,12, 5,40);line('h',2,39, 33,8);line('g',3,39, 34,8);
  line('c',1,39, 31,9);line('h',4,39, 34,9);
  shape('a',17,9, 40,1, 33,24, 29,16, 24,17, 24,13);
  shape('c',17,9, 40,1, 25,13);shape('b',26,13, 39,2, 32,21, 30,14);
  shape('x',27,7, 40,1, 36,13, 33,10, 31,11);shape('y',27,7, 40,1, 31,9);
  line('w',29,6, 37,3);line('m',28,12, 36,6);
  for(let i=0;i<3;i++) line('c',17+i*2,19-i*2, 21+i*2,23-i*2);
  stamp(29,23,'....x','....x','...yx','...yx','..yyxx','..yyxx','.ywyyxx','.ywyyxx','.xyyyxx','..xxxx');
  stamp(37,17,'.x','.y','yyx','xx');stamp(12,6,'cc','bb','.a');stamp(24,33,'..b','.ba','a');
}

// 海洋 · 长潮。长颈药瓶里有一道卷浪，珊瑚色瓶塞和绳结束在瓶口。
export function longTide(put) {
  const {shape,line,stamp,pair,mirror}=tools(put);
  mirror('a',21,6, 27,6, 27,15, 34,21, 36,26, 35,33, 29,38, 21,39);
  mirror('c',21,6, 26,6, 26,16, 33,21, 35,26, 33,33, 28,37, 21,37);
  mirror('d',21,9, 24,9, 24,17, 31,22, 33,27, 32,32, 27,35, 21,35);
  shape('b',9,25, 14,27, 18,25, 22,20, 26,19, 31,22, 27,22, 25,25, 29,28, 34,26,
    32,33, 27,36, 16,36, 10,32);
  shape('c',10,27, 15,28, 21,21, 25,19, 30,20, 32,24, 28,22, 25,23, 22,28, 17,30, 12,29);
  shape('a',12,31, 19,32, 24,27, 28,30, 32,29, 26,35, 18,35);
  line('w',9,27, 11,22, 17,17, 17,12);line('w',16,27, 23,20, 28,20);
  pair(0,1,'hhhhhh','yyyyyy','xxxxxx','xxxxx','cccccccc','wwwwwwww','bbbbbbbb',
    '.....b','xxxxxx','yyyyyy','xxxxxx');
  stamp(24,9,'...xxx..yyy','..yhhxyyhy','...yyyxyyx','..yxxxyxx','.xyx..yx','xyx....xx','xx......x');
  stamp(4,11,'.cc','c..b','c..b','.bb');stamp(35,16,'cc','cb');stamp(19,13,'..c','.bb');
}

// 海洋 · 回澜。浪尖向内翻，围住一枚暖色的治疗十字。
export function returningTide(put) {
  const {shape,line,stamp}=tools(put);
  shape('a',3,21, 8,10, 17,4, 27,4, 32,7, 36,13, 33,20, 32,14, 27,10, 18,11,
    13,17, 13,24, 20,30, 28,29, 37,23, 40,17, 39,29, 31,37, 21,39, 11,36, 5,30);
  shape('b',3,24, 5,14, 12,6, 20,3, 28,4, 35,10, 36,16, 32,12, 26,10, 17,11,
    11,18, 12,25, 19,31, 28,30, 38,21, 41,15, 41,24, 35,32, 23,36, 15,35, 8,31);
  shape('c',3,23, 5,13, 14,5, 21,3, 30,5, 35,10, 35,18, 32,13, 25,10, 29,9, 18,7, 10,12);
  shape('w',12,7, 20,3, 27,4, 33,8, 36,14, 32,10, 25,6, 15,7);
  shape('c',10,24, 19,31, 27,29, 34,25, 41,16, 37,25, 29,31, 21,33, 15,31);
  line('w',20,31, 29,29, 35,24);line('g',3,23, 6,28, 12,32);
  stamp(16,14,'.....yyyxx','.....yhhhx','.....yhhhx','.....yhhhx','.....yhhhx',
    'yyyyyhhhhyyyyyy','yhhhhhhhhhhhhhx','yhhhhwwwwhhhhhx','yhhhhwwwwhhhhhx','xxxxxxxxxxxxxxx',
    '.....yhhhx','.....yhhhx','.....yhhhx','.....xxxxx');
  stamp(21,22,'hwwhh','hhhhh','hhhhh');stamp(36,4,'.b','bcw','.b');stamp(1,8,'bc','b');stamp(9,35,'cc','..b');
}

// 海洋 · 鲨鱼伏击。大背鳍冲出水面，侧面夸大下颚，露出两排锯齿。
export function sharkAmbush(put) {
  const {shape,line,stamp}=tools(put);
  shape('a',3,28, 9,19, 15,14, 16,8, 13,2, 20,5, 25,11, 34,9, 41,11, 42,15,
    34,19, 27,27, 34,24, 32,30, 22,35, 10,35);
  shape('b',5,27, 10,19, 18,14, 17,8, 14,3, 20,6, 24,12, 33,9, 40,11, 42,14,
    26,18, 20,25, 14,27, 9,32);
  shape('c',13,2, 20,5, 25,11, 34,8, 40,10, 31,10, 18,15, 22,11, 19,6);
  shape('w',16,28, 23,19, 33,17, 41,15, 33,19, 26,27, 35,23, 32,28, 25,32, 20,32);
  shape('o',21,27, 26,21, 39,17, 33,24, 35,23, 30,27, 23,31);
  shape('x',23,27, 28,23, 33,22, 29,26, 24,29);
  stamp(23,18,'..........wwww','......www.ww','...wwwww..w','..wwww.w','.www.w','.ww......oo','..w....owo',
    '......owww','....owowww','..oowwwww','..owwww','.wwww');
  stamp(23,13,'o....oo','.ooooo','..oyyo','...oo');line('a',17,18, 14,22);line('a',19,19, 16,23);
  shape('b',1,23, 11,30, 14,26, 20,33, 34,31, 41,26, 38,33, 29,37, 15,38, 7,36);
  shape('c',0,22, 10,29, 12,24, 19,32, 29,32, 26,34, 16,34, 11,31, 9,33);
  line('w',2,24, 10,30);line('w',22,33, 33,31, 39,28);stamp(4,14,'c','wc','.b');stamp(37,34,'.c','cb');
}

// 海洋 · 潮雷。黄铜头、观察窗、尾翼和卷曲的泡沫尾流。
export function tideTorpedo(put) {
  const {shape,stamp,line}=tools(put);
  shape('a',10,23, 21,9, 29,4, 40,2, 38,14, 32,22, 19,31);
  shape('b',11,21, 22,8, 30,4, 38,3, 31,14, 15,26);
  shape('c',12,20, 24,7, 32,4, 16,21);
  shape('x',26,7, 33,3, 40,2, 39,11, 35,17);
  shape('y',26,7, 32,3, 40,2, 36,9, 32,13);
  line('w',27,7, 32,4, 39,2);line('d',25,7, 35,18);line('h',24,8, 34,19);
  shape('x',4,17, 12,13, 19,13, 13,20);shape('y',4,17, 11,13, 18,13, 13,16);
  shape('x',23,28, 30,22, 29,30, 25,36);line('y',24,28, 29,23, 25,34);
  stamp(18,13,'...hhh','..hyyhx','.hyoooyx','hyoowboyx','hyowbboyx','hyoobaoyx','.xyoooyx','..xhyhx','...xxx');
  line('h',10,20, 22,32);line('x',10,21, 21,32);line('d',11,19, 22,30);
  shape('a',9,22, 19,32, 8,39, 10,33, 2,36, 6,30, 0,30);
  shape('c',10,23, 15,28, 4,34, 10,28, 3,29);shape('w',11,25, 14,28, 7,31);
  line('b',16,30, 11,36);stamp(0,19,'.cc','c..b','c..b','.bb');stamp(16,35,'.cb','c..b','c..b','.bb');
  stamp(2,38,'cb','b');stamp(34,24,'.c','cwc','.c');
}
