/* 点赞板素材 —— 64×64 像素点赞图标（原图 9 色）+ 5×7 像素数字
   density: 2 表示 1 个美术像素 = 0.5 个逻辑像素：同一占位里塞进 2× 像素密度。
   64×64 美术像素在 SCALE=4 下每格 2 个物理像素渲染，占 32×32 逻辑像素。
   两版图形完全一致，仅调色板不同（pal 为 sprite 局部调色板，不占用全局 PAL）。 */
import { mk } from './palette.js';

const GRID = mk([
"................................................................",
"................................................................",
"................................................................",
"................................................................",
"................................................................",
"................................................................",
".................................KKKKK..........................",
"...............................KKKKKKKK.........................",
"..............................KKKKKKKKKK........................",
".............................KKKKKKKKKKKK.......................",
".............................KKKKYYYYKKKKK......................",
".............................KKKgYYYYYKKKK......................",
"............................KKKKYYYYYYYKKK......................",
"............................KKKKYYYYYYYKKK......................",
"............................KKKKYYYYYYYKKK......................",
"............................KKKKYYYYYYYKKK......................",
"............................KKKKYYYYYYYKKK......................",
"............................KKKKYYYYYYYKKK......................",
"............................KKKKYYYYYYYKKK......................",
"...........................KKKKhYYYYYYYKKK......................",
"..........................KKKKKYYYYYYYYKKK......................",
"..........................KKKKYYYYYYYYYKKK......................",
".........................KKKKYYYYYYYYYiKKK......................",
"........................KKKKhYYYYYYYYYKKKKKKKKKK................",
".......................KKKKoYYYYYYYYYKKKKKKKKKKKKK..............",
".......................KKKKYYYYYYYhyyKKKKKKKKKKKKKK.............",
"......................KKKKYYYYYYYyyyYKKKKKKKKKKKKKK.............",
".....................KKKKhYYYYYYjyjYYYYYYYYYYYYhKKKK............",
"....................KKKKoYYYYYYYyyYYYYYYYYYYYYYYiKKK............",
"....................KKKKYYYYYYYYyyYYYYYYYYYYYYYYYKKK............",
"........KKKKKKKKKKKKKKKYYYYYYYYYyyYYYYYYYYYYYYYYgKKK............",
"........KKKKKKKKKKKKKKhYYYYYYYYYyyYYYYYYYYYYYYYYgKKKK...........",
"........KKKKKKKKKKKKKoYYYYYYYYYYyyyyyyyyyyyyyyyyyKKKKK..........",
"........KKKKoooooooooYYYYYYYYYYYyyYYYYYYYYYYYYYYYYKKKKK.........",
"........KKKoYYYYYYYYYYYYYYYYYYYYyyYYYYYYYYYYYYYYYYYKKKK.........",
"........KKKoYYYYYYYYYYYYYYYYYYYYyyYYYYYYYYYYYYYYYYYYKKKK........",
"........KKKoYYYYYYYYYYYYYYYYYYYYyyYYYYYYYYYYYYYYYYYYKKKK........",
"........KKKoYYYYYYYYYYYYYYYYYYYYyyYYYYYYYYYYYYYYYYYYKKKK........",
"........KKKoYYYYYYYYYYYYYYYYYYYYyyZZZZZZZZZZZZZZZZZZKKKK........",
"........KKKoYYYYYYYYYYYYYYYYYYYYyyyyyyyyyyyyyyyyyyyyKKKK........",
"........KKKoYYYYYYYYYYYYYYYYYYYYyyYYYYYYYYYYYYYYYYYYKKKK........",
"........KKKoYYYYYYYYYYYYYYYYYYYYyyYYYYYYYYYYYYYYYYYYKKKK........",
"........KKKoYYYYYYYYYYYYYYYYYYYYyyYYYYYYYYYYYYYYYYYYKKKK........",
"........KKKoYYYYYYYYYYYYYYYYYYYYyyYYYYYYYYYYYYYYYYYYKKK.........",
"........KKKoYYYYYYYYYYYYYYYYYYYYyyYYYYYYYYYYYYYYYYKKKKK.........",
"........KKKoYYYYYYYYYYYYYYYYYYYYyyyyyyyyyyyyyyyyyKKKKK..........",
"........KKKoYYYYYYYYYYYYYYYYYYYYyyZZZZZZZZZZZZZZgKKKK...........",
"........KKKoYYYYYYYYYYYYYYYYYYYYyyYYYYYYYYYYYYYYgKKK............",
"........KKKoYYYYYYYYYYYYYYYYYYYYyyYYYYYYYYYYYYYYYKKK............",
"........KKKoYYYYYYYYYYYYYYYYYYYYyyYYYYYYYYYYYYYYYKKK............",
"........KKKoYYYYYYYYYYYYYYYYYYYYYyhYYYYYYYYYYYYYKKKK............",
"........KKKKooooooooooooooooooooogggYooooooooohKKKK.............",
"........KKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKK.............",
"........KKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKK..............",
"........KKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKK...............",
"................................................................",
"................................................................",
"................................................................",
"................................................................",
"................................................................",
"................................................................",
"................................................................",
"................................................................"]);

/* 版 A：原图配色（高饱和金，强化点赞的奖励感） */
const GOLD_PAL = {
  K: '#0c0a03',   // 描边
  Y: '#ffc83d',   // 主色
  Z: '#e8aa1f',   // 亮部过渡
  h: '#eab838',   // 高光
  i: '#c3982d',   // 暗过渡
  j: '#fbc237',   // 高光点缀
  y: '#d48c00',   // 暗部
  g: '#a3791d',   // 深暗
  o: '#80641e',   // 深褐描边过渡
};

/* 版 B：压低饱和，贴近店铺低饱和暖色调色板 */
const SOFT_PAL = {
  K: '#1e1a14',
  Y: '#e0bd62',
  Z: '#cfb158',
  h: '#d8bb60',
  i: '#b59448',
  j: '#dfc065',
  y: '#b08f45',
  g: '#867340',
  o: '#6e5c37',
};

export const LIKE_GOLD = { w: GRID.w, h: GRID.h, density: 2, pal: GOLD_PAL, rows: GRID.rows };
export const LIKE_SOFT = { w: GRID.w, h: GRID.h, density: 2, pal: SOFT_PAL, rows: GRID.rows };

/* 游戏内小徽章：64×64 原图改用 4× 密度显示 → 16×16 逻辑像素（SCALE=4 下 1 美术像素 = 1 物理像素，
   保留原图全部 64×64 细节，但占位与一颗食材 sprite 相同，不再抢主画面） */
export const LIKE_GOLD_BADGE = { ...LIKE_GOLD, density: 4 };

/* 点赞板文字用色：暖金三段（上两行高光 / 中间主色 / 下两行暗部）+ 深咖阴影。
   比纯白更有质感，也和金色点赞图标呼应。 */
export const LIKE_INK = {
  count: { hi: '#fff3cf', mid: '#ffd868', lo: '#e6a93a', shadow: '#2b1b10' },
  float: { hi: '#fff8dd', mid: '#ffe38f', lo: '#f2ba46', shadow: '#2b1b10' },
};

/* 5×7 像素数字 / 符号（'#' = 实心，'.' = 透明），用于点赞计数与 +1 飘字 */
export const LIKE_DIGITS = {
  '0': [".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  '1': ["..#..", ".##..", "..#..", "..#..", "..#..", "..#..", ".###."],
  '2': [".###.", "#...#", "....#", "...#.", "..#..", ".#...", "#####"],
  '3': ["####.", "....#", "....#", ".###.", "....#", "....#", "####."],
  '4': ["...#.", "..##.", ".#.#.", "#..#.", "#####", "...#.", "...#."],
  '5': ["#####", "#....", "#....", "####.", "....#", "....#", "####."],
  '6': [".###.", "#....", "#....", "####.", "#...#", "#...#", ".###."],
  '7': ["#####", "....#", "...#.", "..#..", ".#...", ".#...", ".#..."],
  '8': [".###.", "#...#", "#...#", ".###.", "#...#", "#...#", ".###."],
  '9': [".###.", "#...#", "#...#", ".####", "....#", "....#", ".###."],
  '+': [".....", "..#..", "..#..", "#####", "..#..", "..#..", "....."],
  'k': ["#...#", "#..#.", "#.#..", "##...", "#.#..", "#..#.", "#...#"],
  'm': [".....", "##.#.", "#.#.#", "#.#.#", "#.#.#", "#.#.#", "#.#.#"],
};
