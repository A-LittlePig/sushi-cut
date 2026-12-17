/* SUSHI CUT — 程序化场景组合（依赖 palette.js）
   卷、断面、案板、碟子、摆盘全部由代码按整数像素生成，
   配方 / 尺寸只改参数即可复用。 */
import { mk, mulberry32 } from './palette.js';
import { SPRITES } from './sprites.js';

/* ============ 寿司卷（侧视条纹，配方决定夹心） ============ */
export function makiLog(fills, len = 48, h = 16, seed = 7){
  const rnd = mulberry32(seed);
  const rows = [];
  for(let y = 0; y < h; y++){
    let s = '';
    for(let x = 0; x < len; x++){
      if(x < 3 || x >= len - 3){ s += (y===0||y===h-1) ? 'K' : 'N'; continue; }
      if(y === 0 || y === h-1){ s += 'K'; continue; }
      if(y === 1 || y === h-2){ s += 'N'; continue; }
      if(y === 2 || y === h-3){ s += 'n'; continue; }
      let c = rnd() < 0.07 ? 'w' : 'W';           // 醋饭颗粒
      /* 夹心条固定 2px，自下而上叠放（9-10 / 7-8 / 5-6，均落在米饭区内）：
         超过 3 条后回卷到第一条的位置，后铺的覆盖先铺的 —— 与 flatLayers 一致 */
      fills.forEach((f, i) => {
        const top = 9 - (i % 3) * 2;
        if(y === top || y === top + 1) c = f;
      });
      s += c;
    }
    rows.push(s);
  }
  return mk(rows);
}

/* ============ 切片断面：外圈海苔 + 醋饭 + 夹心（F 为夹心占位符） ============ */
export const CUT_BASE = [
".....KKKKKK.....",
"...KKNNNNNNKK...",
"..KNNNNNNNNNNK..",
".KNNWWWWWWWWNNK.",
".KNWWWWWWWWWWNK.",
"KNNWWWWWWWWWWNNK",
"KNWWWWFFFFWWWWNK",
"KNWWWFFFFFFFFWWNK",
"KNWWWFFFFFFFFWWNK",
"KNWWWWFFFFWWWWNK",
"KNNWWWWWWWWWWNNK",
".KNWWWWWWWWWWNK.",
".KNNWWWWWWWWNNK.",
"..KNNNNNNNNNNK..",
"...KKNNNNNNKK...",
".....KKKKKK....."];

export function cutPiece(fills){
  const grid = CUT_BASE.map(r => r.split(''));
  let ymin = 99, ymax = -1;
  grid.forEach((row,y) => row.forEach(c => { if(c==='F'){ ymin=Math.min(ymin,y); ymax=Math.max(ymax,y);} }));
  grid.forEach((row,y) => row.forEach((c,x) => {
    if(c !== 'F') return;
    const t = (y - ymin) / Math.max(1, ymax - ymin);
    grid[y][x] = fills[Math.min(fills.length-1, Math.floor(t * fills.length))];
  }));
  return mk(grid.map(r => r.join('')));
}

/* ============ 场景道具（程序化纹理） ============ */
export function board(w = 64, h = 20){
  const rows = [];
  for(let y = 0; y < h; y++){
    let s = '';
    for(let x = 0; x < w; x++){
      if(y===0||y===h-1||x===0||x===w-1){ s += 'K'; continue; }
      if(y===1||x===1||x===w-2){ s += 'b'; continue; }
      const g = Math.sin(y*0.9 + Math.sin(x*0.12)*1.6 + x*0.06);
      const c = g > 0.45 ? 'b' : 'B';
      s += c;
    }
    rows.push(s);
  }
  return mk(rows);
}

export function plate(w = 48, h = 20){
  const rows = [];
  for(let y = 0; y < h; y++){
    let s = '';
    for(let x = 0; x < w; x++){
      const nx = (x - w/2) / (w/2), ny = (y - h/2) / (h/2);
      const d = Math.sqrt(nx*nx + ny*ny*2.4);
      if(d > 1.00){ s += '.'; continue; }
      if(d > 0.90){ s += 'K'; continue; }
      if(d > 0.78){ s += 'S'; continue; }
      if(d > 0.60){ s += 's'; continue; }
      s += 'S';
    }
    rows.push(s);
  }
  return mk(rows);
}

/* ============ 组合工具 ============ */
export const compose = (w,h,fn) => {
  const rows = [];
  for(let y = 0; y < h; y++){
    let s = '';
    for(let x = 0; x < w; x++) s += fn(x,y) || '.';
    rows.push(s);
  }
  return mk(rows);
};

export const paste = (base, sp, ox, oy) => (x,y) => {
  const lx = x-ox, ly = y-oy;
  if(lx >= 0 && ly >= 0 && lx < sp.w && ly < sp.h){
    const c = sp.rows[ly][lx];
    if(c !== '.') return c;
  }
  return base(x,y);
};

export const empty = () => '.';

/* 整条卷按「从左到右逐刀」切割：刀口固定在等分点 1/pieces、2/pieces…处，
   cuts = 已切刀数（0 ≤ cuts ≤ pieces-1，5 刀 → 6 份）。
   gap = 切缝宽（逻辑像素），先切好的等分份留在左边，剩余右边一段未切。 */
export function sliceLog(base, cuts, gap, pieces = 6){
  const seg = base.w / pieces;
  const cutPos = Array.from({length: cuts}, (_, i) => Math.round(seg * (i + 1)));
  const out = [];
  for(let y = 0; y < base.h; y++){
    let s = '';
    for(let x = 0; x < base.w; x++){
      if(cutPos.includes(x)) s += '.'.repeat(gap);   // 刀口缝隙
      s += base.rows[y][x];
    }
    out.push(s);
  }
  return mk(out);
}

/* ============ 摆盘成品：上三下三 ============ */
export function plated(){
  const p = plate(64, 44);
  let f = paste(empty, p, 0, 0);
  const piece = cutPiece(['O','P']);
  [6, 24, 42].forEach(x => { f = paste(f, piece, x, 4);  });   // 上三
  [6, 24, 42].forEach(x => { f = paste(f, piece, x, 24); });   // 下三
  return compose(64, 44, f);
}

/* ============ 铺料阶段（与 makiLog 同坐标系：48×16）============
   自由铺料版：按实际铺上的层序列合成平面视图（海苔/醋饭可在任意时机铺，
   夹心按铺设顺序自下而上叠放：固定 2px 条，占米饭区 5..10 行的三个槽位
   （9-10 / 7-8 / 5-6），超过 3 条后回卷、后铺的覆盖先铺的 —— 永不超出海苔范围。
   夹心条中心 y 与 makiLog 的条纹 y 一致，「铺→卷」动画可逐条对位。
   纹理来自食材 sprite 本体（tileLayer），新食材零成本接入。
   layers 传层 id 数组（'nori'/'rice'/夹心 id，任意顺序可重复）。 */
export const FILL_OF = { salmon:'O', tuna:'R', tamago:'Y', cucumber:'P', avocado:'A' };

/* 用 sprite 内部纹理平铺矩形 [x0..x1]×[y0..y1]：横向周期 = 去边框宽度，
   纵向取 sprite 中部 band 行（不够高则循环）。返回合成层函数。 */
export function tileLayer(sp, x0, x1, y0, y1){
  const iw = sp.w - 4;                             // 去掉左右各 2 列描边
  const bh = Math.min(y1 - y0 + 1, sp.h - 4);
  const top = Math.max(2, Math.round(sp.h/2 - bh/2));
  return (x,y) => {
    if(x < x0 || x > x1 || y < y0 || y > y1) return null;
    /* 单行采样时按列奇偶在相邻纹理行间交替（玉子烧等水平带纹理的食材
       中部是纯色行，交替后仍能呈现双色质感） */
    const row = top + ((y - y0) % bh) + (bh === 1 && ((x - x0) & 1) ? 2 : 0);
    const c = sp.rows[row][2 + ((x - x0) % iw)];
    return c === '.' ? null : c;
  };
}

export function flatLayers(layers, w = 48, h = 16){
  const fills = layers.filter(id => id !== 'nori' && id !== 'rice');
  const layersFn = [];
  if(layers.includes('nori')){
    layersFn.push((x,y) => (y >= 4 && y <= 11) ? 'N' : null);                    // 海苔带
    layersFn.push(tileLayer(SPRITES.nori, 2, w-3, 5, 10));                       // 海苔纹理
  }
  if(layers.includes('rice')){
    layersFn.push((x,y) => (x >= 3 && x < w-3 && y >= 5 && y <= 10) ? 'W' : null); // 醋饭
    layersFn.push(tileLayer(SPRITES.rice, 4, w-5, 6, 9));                      // 醋饭颗粒
  }
  fills.forEach((id, k) => {
    const y0 = 9 - (k % 3) * 2;                // 自下而上叠放，>3 条回卷覆盖先铺的
    const col = FILL_OF[id] || id;
    layersFn.push((x,y) => (x >= 6 && x < w-6 && y >= y0 && y < y0+2) ? col : null); // 夹心底色
    if(SPRITES[id]) layersFn.push(tileLayer(SPRITES[id], 6, w-7, y0, y0+1)); // 夹心纹理
  });
  return compose(w, h, (x,y) => {
    for(let i = layersFn.length-1; i >= 0; i--){
      const c = layersFn[i](x,y);
      if(c) return c;
    }
    return '.';
  });
}

/* ============ 出餐铃（16×8：罩盖 + 托盘，ready 阶段焦点目标） ============ */
export const BELL = mk([
"......KKKK......",
".....KLLLLK.....",
"....KLLWWLLK....",
"...KLLLLLLLLK...",
"..KKKKKKKKKKKK..",
".KssssssssssssK.",
".KssssssssssssK.",
"..KKKKKKKKKKKK.."]);

/* ============ 订单牌：餐厅挂签（顶部金属夹 + 木框 + 白纸） ============
   程序化生成 78×46；夹心图标由 render 层按订单内容盖在纸面上，
   备足的图标由 render 层淡化。 */
export function orderTag(w = 78, h = 46){
  const rows = [];
  for(let y = 0; y < h; y++){
    let s = '';
    for(let x = 0; x < w; x++){
      const cx = Math.abs(x - (w >> 1));
      if(y < 5){                                   // 顶部金属夹子
        s += cx < 8 ? ((y === 0 || cx === 7) ? 'K' : (y === 1 ? 'L' : 'G')) : '.';
        continue;
      }
      const inFrame = y < 10 || y >= h - 4 || x < 4 || x >= w - 4;
      if(inFrame){                                 // 木框：描边 + 受光面 + 内阴影
        const border = y === 5 || y === h - 1 || x === 0 || x === w - 1;
        if(border){ s += 'K'; continue; }
        if(y === 6 || x === 1){ s += 'b'; continue; }
        if(y === 9 || y === h - 4 || x === 3 || x === w - 4){ s += 'g'; continue; }
        s += 'B';
        continue;
      }
      if(y === 11){ s += 'X'; continue; }          // 纸面顶部红章线
      if(y === h - 9 || y === h - 6){ s += 'w'; continue; } // 写单规则线
      s += 'W';
    }
    rows.push(s);
  }
  return mk(rows);
}

/* 把任意 sprite 摆到案板中央（案板 64×20） */
export function onBoard(sp){
  const b = board(64, 20);
  return compose(b.w, b.h,
    paste(paste(empty, b, 0, 0), sp, Math.round((b.w - sp.w)/2), Math.round((b.h - sp.h)/2)));
}
