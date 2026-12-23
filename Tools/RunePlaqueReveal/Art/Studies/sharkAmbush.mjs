import {tools} from '../pixels.mjs';

// 海洋 · 鲨鱼伏击试稿。眼、咬口和水弧间的留白都透出牌底。
export function sharkAmbush(put) {
  const {stamp}=tools(put);
  stamp(2,4,
    '.....wwww',
    '......wwwwwww',
    '.......wwwwwwww.............wwwwww',
    '........wwwwwwwww........wwwwwwwwwww',
    '.........wwwwwwwww....wwwwwwwwwwwwwwww',
    '..........wwwwwwwww.wwwwwwwwwwwwwwwwwww',
    '...........wwwwwwwwwwwwwwwwwwwwwwwwwww',
    '...........wwwwwwwwwwwwwwwwwwwwwwwwww',
    '...........wwwwwwww........wwwwwwwww',
    '...........wwwwwwwww......wwwwwwwww',
    '...........wwwwwwwwwww...wwwwww.www',
    '...........wwwwwwwwwwwwwwww.www..ww',
    '..........wwwwwwwwwwwwwwww...ww...w',
    '.........wwwwwwwwwwwwwww.....w',
    '........wwwwwwwwwwwwwww',
    '.......wwwwwwwwwwwwww.............w',
    '......wwwwwwwwwwwwww.............ww',
    '......wwwwwwwwwwwww......w.....www',
    '.....wwwwwwwwwwwwwww.....www..wwww',
    'b....wwwwwwwwwwwwwwww...wwwwwwwww',
    'bb...wwwwwwwwwwwwwwwwwwwwwwwwwww......b',
    '.bb....wwwwwwwwwwwwwwwwwwwwwwww......bb',
    '.bbbb....wwwwwwwwwwwwwwwwwwww......bbb',
    '..bbbbb.....wwwwwwwwwwwwww.......bbbb',
    '...bbbbbb.......wwwwww.........bbbbbb',
    '....bbbbbbb..................bbbbbbb',
    '.....bbbbbbbbb............bbbbbbbbb',
    '......bbbbbbbbbbbbbbbbbbbbbbbbbbbb',
    '.......bbbbbbbbbbbbbbbbbbbbbbbbb',
    '.........bbbbbbbbbbbbbbbbbbbbb',
    '...........bbbbbbbbbbbbbbbbb',
    '..............bbbbbbbbbbb');
}
