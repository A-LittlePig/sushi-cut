/* SUSHI CUT — 调色板 & 基础工具（低饱和版 v0.2）
   所有 sprite 只引用这里的字母代号，改这里即可全局换肤。
   '.' 表示透明。
   命名约定：大写=主色，小写=同色系暗部 */
export const PAL = {
  K:'#191714', D:'#35302a', g:'#5d564c', G:'#8a8177', L:'#c2bcb2', // 中性灰阶
  W:'#f0ebdf', w:'#d8d2c2',                           // 醋饭
  O:'#cf8a5a', o:'#9c6242',                           // 三文鱼
  R:'#b95855', r:'#7e3a3c',                           // 金枪鱼
  Y:'#d9c07c', y:'#a68e56',                           // 玉子烧
  P:'#8cab77', p:'#537352',                           // 黄瓜
  A:'#a9b47a', a:'#6f7c50', M:'#6d5236', d:'#39493a', // 牛油果
  N:'#25302a', n:'#3c4a42',                           // 海苔
  B:'#84705a', b:'#a8926f',                           // 案板木
  S:'#e4e1db', s:'#adaaa3',                           // 碟子
  E:'#31413a', e:'#26322d',                           // 顾客区墙面（墨绿）
  C:'#a5835a', c:'#826645',                           // 上餐台木
  F:'#e9c9a4', f:'#c9a07c',                           // 顾客肤色
  H:'#d9b45a', X:'#c2685f'                            // 焦点高亮 / 错误提示
};
/* 查看器 / 终端渲染器的透明底色（跟随页面背景调） */
export const TRANSPARENT = '#171512';

/* 字符网格 → sprite（行内 '.' 为透明，自动补齐到最长行） */
export function mk(rows){
  const h = rows.length, w = Math.max(...rows.map(r => r.length));
  return { w, h, rows: rows.map(r => r.padEnd(w, '.')) };
}

/* 确定性伪随机：同一 seed 每次生成完全一致的纹理 */
export function mulberry32(a){
  return function(){
    a|=0; a=a+0x6D2B79F5|0;
    let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t;
    return ((t^t>>>14)>>>0)/4294967296;
  };
}
