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
      const off = (i, n) => (i - (n-1)/2) * 3;
      fills.forEach((f, i) => {
        if(Math.abs(y - (h/2 + off(i, fills.length))) <= 0.5) c = f;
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
  const rnd = mulberry32(11);
  const rows = [];
  for(let y = 0; y < h; y++){
    let s = '';
    for(let x = 0; x < w; x++){
      if(y===0||y===h-1||x===0||x===w-1){ s += 'K'; continue; }
      if(y===1||x===1||x===w-2){ s += 'b'; continue; }
      const g = Math.sin(y*0.9 + Math.sin(x*0.12)*1.6 + x*0.06);
      let c = g > 0.45 ? 'b' : 'B';
      if(rnd() < 0.04) c = 'K';      // 木节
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
   海苔带 → 醋饭层 → 按配方顺序铺夹心条 → 最后卷成 makiLog。
   夹心条的中心 y 与 makiLog 的条纹 y 一一对应，「铺→卷」动画可逐条对位。
   夹心条厚度随数量自适应（≤2 种为 2px，≥3 种为 1px）。
   纹理来自食材 sprite 本体：tileLayer 取 sprite 中部几行、跳过 K 描边列，
   横向循环平铺 —— 辨识度与 02 组一致，新食材零成本接入。
   fills 传食材 id（查 FILL_OF / SPRITES）或直接传调色板字母（退化为纯色）。 */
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

export function flatStages(fills, w = 48, h = 16){
  const n = fills.length;
  const th = n >= 3 ? 1 : 2;
  const build = upto => {          // 0=海苔 1=+醋饭 2+i=+第i种夹心（累积）
    const off = i => (i - (n-1)/2) * 3;
    const layers = [];
    layers.push((x,y) => (y >= 4 && y <= 11) ? 'N' : null);                    // 海苔带
    layers.push(tileLayer(SPRITES.nori, 2, w-3, 5, 10));                       // 海苔纹理
    if(upto >= 1){
      layers.push((x,y) => (x >= 3 && x < w-3 && y >= 5 && y <= 10) ? 'W' : null); // 醋饭
      layers.push(tileLayer(SPRITES.rice, 4, w-5, 6, 9));                      // 醋饭颗粒
    }
    for(let k = 0; k < Math.max(0, upto - 1) && k < n; k++){
      const id = fills[k];
      const y0 = Math.round(h/2 + off(k)) - Math.floor(th/2);
      const col = FILL_OF[id] || id;
      layers.push((x,y) => (x >= 6 && x < w-6 && y >= y0 && y < y0+th) ? col : null); // 夹心底色
      if(SPRITES[id]) layers.push(tileLayer(SPRITES[id], 6, w-7, y0, y0+th-1)); // 夹心纹理
    }
    return compose(w, h, (x,y) => {
      for(let i = layers.length-1; i >= 0; i--){
        const c = layers[i](x,y);
        if(c) return c;
      }
      return '.';
    });
  };
  const stages = [build(0), build(1)];
  fills.forEach((_, i) => stages.push(build(i + 2)));
  return stages;                   // 长度 = 2 + fills.length
}

/* 把任意 sprite 摆到案板中央（案板 64×20） */
export function onBoard(sp){
  const b = board(64, 20);
  return compose(b.w, b.h,
    paste(paste(empty, b, 0, 0), sp, Math.round((b.w - sp.w)/2), Math.round((b.h - sp.h)/2)));
}
