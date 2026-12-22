import {tools} from './pixels.mjs';
import * as cursed from './cursed.mjs';
import * as light from './light.mjs';
import * as wild from './wild.mjs';
import * as storms from './storms.mjs';
import * as depths from './depths.mjs';

// A single chartreuse pupil peeks through the mandibles. Two newly hatched
// bugs are separate silhouettes, not additional flecks on the wing cases.
function manaSwarm(put) {
  const {pair}=tools(put);
  pair(3,1,'...c','..cb','.cba','.cba','..cba','...cba','...bbaa','..bcbaa','..cbba');
  pair(10,7,'....b','...ba','..cba','..cba','...ba','....ba','.....bb','.....aba','...abba','..baa');
  pair(0,9,'ggga..bb','bbbbbbba','ccbbbbbaa','aabbbbbaaa','ooaaccbbba','oooooaaaba',
    'oyyyxooaa','oyyyyyxoa','oyyyyxxoa','oyyxxooaa','oooooaab','aaabbba','cbbbaa','bbbaa');
  pair(1,20,'..abbbccbbbb','..abbccccccbbb','.abbccccccbbbbba','.bbcccbbbbbaaaaba',
    '.bbbbaaaaaaa...aba','..aaabbbbbbbba...a','..bbccccbbbbaa','..bcbbbbbaa','..bbbbbaa','...aaa');
  pair(0,23,'g.a','ba.a','aa..a','bb..a','ca...a','ba...aa','aa....a','xbb....a','yyba....a',
    'yyxba','xxba','bbaa','cba','ba','a');
  pair(11,29,'..bb...b','..cb..cb','...aaaaaaaa','....byaaab','...xyyob','..aa..ba','.b.....a');
  pair(1,16,'w');
}

function bloodChalice(put) {
  const {pair,stamp}=tools(put);
  pair(0,0,'c','cb','bb','bba','bba','bbba','bbbba','bbbba','bbbba','bbba','bba','.');
  pair(13,13,'.hhhhg','hhhyyyg','gy...gyg','g.....yg','......xg','.....gyg','....gyg','..ggyg','gyyyg','yyg');
  pair(8,20,'...h','..ghhg','.gyygg');
  pair(0,12,'hhhhhhhhhhhhhh','yyyyyyyyyyyyyy','cccccccccccgh','bbbbbbbbbbbyh',
    'aaaaabbbbbxyh','bbbaabbbbxxyg','bbbaaabbaxyg','bbbbbaaaxxyg','bbbbbbbxxyg',
    'abbbbbxxyg','yaaaaxxyg','byyxxyyg','bbyyhyg','bbxyhg','bbyhg','ayhg','yyg','hg','hg','hg','hg',
    'hyg','hyyg','yyyxg','gxxxxgg','ghhhhhhhh','gyyyyyyyyy','gggggggggg');
  stamp(18,5,'.c','wc','c');
  stamp(12,15,'wc','wc','.c','.c');
  pair(0,17,'w','wh','wyy','wh','h');
  pair(0,34,'c','bb');
}

function beehive(put) {
  const {stamp,pair}=tools(put);
  // Leaves curve around a cluster of three open cells.
  pair(1,17,'...................c','.................ccb','...............ccbbb',
    '.............cccbbba','...........cccbbbbaa','..........ccbbbbaaa','.........ccbbbbaaa',
    '.........cbbbaaa','.........bbbaa..ccc','.........aaa.cccbbb','.........cccccbbba',
    '........ccbbbbbaa','.......cbbbbbba','......ccbbbaa','.....cbbbaa','....cbbaa','..cbbaa','cbbba','bba','a');
  function cell(x,y) {
    stamp(x,y,'.....hhh','...hhhhhhh','.hhhhhggghhh','hhhgg...ggghh','hhg.......ghh',
      'hhg.......ghh','hhg.......ghh','hhg.......ghh','hhg.......ghh','hhg.......ghh',
      'ghhgg...gghhg','.ghhhggghhhg','...ghhhhhg','.....ggg');
    stamp(x+3,y+7,'......h','h...hhg','hhhhghg','ghhhggg');
  }
  cell(8,3);cell(22,3);cell(15,15);
  stamp(12,16,'hh','hh','hh','h.');stamp(30,16,'gh','hh','gh','hh','h.');
  stamp(20,28,'hhh','.hh','.hh','.h.','..','..','.h.','hhg','.h.');
  stamp(3,24,'..yy..yy','..yxyyyx','yyxxxxxxyy','yyxxhhxxyy','.xxywwyxx.','..xxhhxx',
    '..yxxxxx','..yx..yx');
  stamp(31,27,'..yy','yyxxyy','yxhhxy','xxwhxx','.yxxxy','.x..x');
}

function avalanche(put) {
  const {stamp,shape,line}=tools(put);
  // Back ridge, near ice face, then a cascade wrapping around the toe.
  shape('x',17,24, 29,7, 41,25, 29,28);
  shape('a',29,9, 39,24, 31,20, 26,23);
  shape('c',21,18, 29,6, 36,17, 31,14, 29,16, 27,13);
  shape('w',24,14, 29,6, 28,12);
  shape('a',1,29, 17,2, 35,27, 19,34);
  shape('b',2,28, 17,3, 13,18, 7,26);
  shape('x',13,24, 17,3, 27,22, 20,17, 25,26);
  shape('w',6,20, 17,1, 26,16, 21,13, 21,16, 17,13, 14,19, 13,15);
  shape('c',17,3, 25,15, 19,11, 18,13, 16,10);
  shape('b',16,12, 26,14, 31,18, 31,23, 26,28, 19,31, 24,33, 34,33, 30,37, 12,37, 7,34, 9,29, 20,23, 23,19);
  shape('w',16,12, 24,13, 29,17, 29,21, 24,26, 13,31, 11,34, 7,32, 9,28, 22,21, 22,17);
  line('c',18,14, 24,17, 25,20, 23,23, 12,29);
  stamp(5,28,'....ccc......www','..cwwwwc...wwwwww','..wwwwwwcccwwwwwww...ccc',
    '.wwwwwwwwccwwwwwwww.wwwwc','wwwwwwwwwwwwwwwwwwwcwwwwwc','cwwwwwwwwwwwwwwwwwwwwwwwwwc',
    '.cccwwwwwwwwwwwwwwwwwwwwwwww','...ccccccwwwccccwwwwwwcccccc','......bbbbbbbbbbccccccbbb');
  stamp(31,24,'..cc','.wwwcc','wwwwcc','cwwcc','.bb');stamp(36,30,'wc','cb');stamp(3,20,'ww','cb');
  stamp(21,23,'..cc','.wwcc','wwwcc','bccc.','.bb');stamp(25,18,'wc','cb');
  stamp(7,9,'.w','wcw','.w');stamp(25,3,'cc','b.');stamp(35,11,'ww');
}

function stormEye(put) {
  const {stamp,pair,shape}=tools(put);
  // Opposed gusts leave an almond-shaped calm band between the sand ribbons.
  shape('a',1,18, 7,10, 19,5, 30,5, 25,2, 35,6, 38,10, 31,13, 18,10, 9,13);
  shape('b',2,17, 8,10, 17,6, 27,6, 34,9, 26,8, 17,9, 9,12);
  shape('c',7,12, 12,8, 20,6, 27,6, 18,8);
  shape('x',4,22, 13,26, 26,26, 37,21, 42,16, 39,23, 31,29, 20,33, 11,32, 17,30, 9,28);
  shape('b',5,23, 16,28, 27,27, 37,23, 32,28, 22,31, 13,30);
  shape('c',20,30, 29,27, 37,23, 32,27, 26,29);
  shape('a',5,29, 16,34, 26,33, 33,30, 30,34, 20,37, 23,39, 16,38, 10,34);
  shape('y',9,32, 18,35, 27,34, 21,36, 15,36);
  pair(0,11,'ccccccc','hhhhhhcccc','yyyyyyyyhhccc','bbbbbbbbbyyyhhc','xbbbbbbbbbbbbyyhc',
    'xxbbbbbbbbbbbbbyyh','oxxbbbbbyyyyyyyyhhc','ooxxbbbyyyyyyhhc','oxxbbbyyyyyhhc','oxbbbyyyyhhc',
    'xxbbyyyhhc','xbbyyhhc','yyhhh');
  pair(0,12,'o','oo','oo','ooo','ooo','ooo','ooo','ooo','oo','oo','o');
  stamp(16,13,'.cc','ccc','cc');stamp(24,19,'h');stamp(4,25,'yy','..y');stamp(36,29,'yhh');stamp(10,5,'b');
}

function moltenCore(put) {
  const {stamp,line,shape}=tools(put);
  shape('b',7,28, 3,21, 4,14, 9,19, 9,11, 14,5, 14,12, 20,7, 22,0, 28,8, 28,14,
    33,9, 33,18, 37,15, 38,23, 33,31, 25,37, 15,36);
  shape('c',8,21, 6,17, 12,21, 13,12, 16,16, 22,10, 23,5, 26,10, 25,17, 30,15, 30,20, 36,19, 31,29, 19,34);
  shape('x',9,19, 17,12, 26,12, 34,20, 34,30, 27,37, 16,37, 8,29);
  // Dark pieces of crust, each separated from its neighbour by a lit seam.
  shape('o',9,17, 16,12, 21,12, 19,16, 13,21);
  shape('o',24,12, 28,13, 34,19, 28,18, 25,21, 22,17);
  shape('o',8,20, 14,24, 16,29, 11,33, 7,28);
  shape('o',29,21, 35,22, 35,29, 31,34, 26,29);
  shape('o',13,35, 18,31, 23,32, 25,38, 17,38);
  shape('a',24,31, 29,35, 27,38);
  line('a',8,20, 9,26, 12,29);line('a',27,14, 25,16, 26,19);line('a',33,23, 32,28, 30,30);
  shape('y',14,23, 20,17, 26,23, 31,24, 26,26, 21,32, 16,26, 12,25);
  shape('w',16,24, 20,21, 21,17, 23,22, 27,24, 23,26, 21,30, 20,26);
  stamp(4,29,'aa','ab','..b');stamp(36,12,'b','c');stamp(8,9,'b','c');stamp(28,4,'b');stamp(33,34,'b');
}

function sirenSong(put) {
  const {pair,stamp,line,shape}=tools(put);
  for(let x=15;x<=27;x+=3) line(x===21?'w':'h',x,13,x,29);
  pair(0,10,'........yyy','hhhhhhhhyhhx','yyyyyyyyyyyy','xxxxxxxxxxx');
  pair(7,5,'....yhh','...hhyyx','..hhx..xx','..hy....x','..yx...x','...x','...yx','...yxx',
    '....yxx','....hyx','.....hyx','.....hyx','......hyx','......hyx','......hyx','......hyx',
    '......hyx','.....hyx','....hhyx','...hyyx','..hyyx','.hyyx','hyyx');
  pair(0,25,'......cccb','.....cwwcbb','....cwwcbbb','ccccwwccbbba','wwwwcccbbbbba',
    'ccccbbbbbbbaa','bbbaaaabbbaa','aaa....aaa');
  shape('b',2,35, 9,32, 15,33, 24,36, 34,35, 40,31, 36,37, 30,39, 20,39, 10,36);
  line('c',5,34, 11,33, 22,37, 32,37, 38,34);
  stamp(18,27,'..hhh.','.hywwh','hywwwyh','hywwyyh','.hyyyh','..hhh');
  stamp(19,1,'..c','..ccc','..ccwc','..c..c','..c','ccc','ccc');
  stamp(0,13,'..c','..ccc','..c.c','..c','ccc','ccc');
  stamp(36,22,'...y','...yyy','...y..y','...y','yyyy','yyy');
}

function forbiddenPages(put) {
  const {shape,stamp,line}=tools(put);
  // One curled, torn sheet; the two points of ghost light sit inside the skull.
  shape('a',9,7, 31,4, 35,6, 32,12, 32,25, 35,31, 30,31, 28,35, 21,34, 17,38, 13,35, 7,36, 10,27);
  shape('c',9,6, 29,3, 31,5, 29,12, 29,25, 32,30, 27,29, 25,33, 19,32, 15,36, 12,33, 6,34, 9,24);
  shape('b',7,5, 27,2, 31,2, 34,5, 30,6, 29,8, 9,11, 6,9);
  line('c',7,6, 8,5, 26,3);line('m',9,10, 28,7);line('m',27,7, 28,4, 31,3, 33,5);
  stamp(13,12,'....oooooo','..oooooooooo','.oooooooooooo','oooooooooooooo','oooooooooooooo',
    'ooxxooooooxxoo','ooxyyxoooxyyo.','.oxyyxooxyyo..','..ooooccoooo..','....oooooo',
    '....o.oo.o','....o.oo.o');
  line('m',13,26, 24,25);line('a',12,28, 19,28);line('a',22,28, 26,28);line('a',12,30, 15,30);
  stamp(2,12,'...x','..xx','..xy','..xyx','.xxyx','xxyyx','xyyyx','xyyx','.xx');
  stamp(34,12,'...y','...yx','..xyx','..xyxx','.xyyyx','xxyyyxx','xyyyxyx','xyyyyxx','.xyyyx','..xxx');
  stamp(34,26,'xx','xyx','.y');stamp(12,37,'cc','b');stamp(26,36,'bb');
}

function starRain(put) {
  const {shape,line,stamp}=tools(put);
  // A shower, never an X. All tails rise one column per two rows.
  function shootingStar(x,y,length,r) {
    const tip=x+length/2;
    shape('m',tip,y-length, x+4,y-2, x+1,y+1, x-3,y-1, x-1,y-9);
    shape('x',tip-1,y-length+2, x+3,y-3, x,y+1, x-2,y-2);
    line('c',tip-3,y-length+6, x,y);
    shape('h',x,y-r-1, x+2,y-2, x+r,y, x+2,y+2, x,y+r+1, x-2,y+2, x-r,y, x-2,y-2);
    stamp(x-1,y-2,'.w.','www','www','www','.w.');
  }
  shootingStar(8,17,16,5);shootingStar(31,24,20,6);shootingStar(17,31,30,8);
  line('b',20,5,15,15);line('g',35,1,30,11);line('c',29,13,26,19);
  line('g',39,26,35,34);line('b',9,25,4,35);
  stamp(3,7,'.y','ywy','.y');stamp(26,35,'.c','cwc','.c');stamp(38,19,'b','b');
}

export const marks={manaSwarm,bloodChalice,beehive,avalanche,stormEye,moltenCore,sirenSong,forbiddenPages,starRain,
  ...cursed,...light,...wild,...storms,...depths};
