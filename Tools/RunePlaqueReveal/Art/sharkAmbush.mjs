import {tools} from './pixels.mjs';
import {sharkAmbush as outline} from './Studies/sharkAmbush.mjs';

// 两版共用白色主体和水花，眼睛、咬口和水面间隙保持透明。
export function sharkAmbush(put,shaded=true) {
  outline((x,y,ink)=>{ if(ink==='w') put(x,y,ink); });
  const {stamp}=tools(put);
  stamp(2,13,
    '..ss',
    '..sss',
    '...sss',
    '....ss',
    '.....ss',
    '',
    'ss',
    'ssss',
    '..ss');
  stamp(2,23,
    's',
    'ss....................................s',
    '.ss..................................ss',
    '.ssss..............................sss',
    '..sssss..........................ssss',
    '...ssssss......................ssssss',
    '....ssssssss................ssssssss',
    '.....ssssssssss..........ssssssssss',
    '......ssssssssssssssssssssssssssss',
    '........ssssssssssssssssssssssss',
    '..........ssssssssssssssssssss',
    '.............ssssssssssssss',
    '.................ssssss');
  if(!shaded) return;
  // 只在背鳍内侧和下颌画暗面，避开牙尖。
  stamp(8,5,
    'sss',
    '.ssss',
    '..ssss',
    '...ssss',
    '....ssss',
    '.....ssss',
    '.....sss',
    '.....ss',
    '.....s');
  stamp(18,21,
    '.................s',
    '................ss',
    '..............sss',
    '............ssss',
    '.........ssssss',
    '......sssssss',
    '...sssssss',
    'ssssss');
}
