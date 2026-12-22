/* 渲染层：把 art/ 的 sprite 画上 canvas，并持有动画中间量 view
   自由铺料版：卷体/切片/平面层全部按实际铺层动态生成（按层序列缓存） */

import { PAL, mk, mulberry32 } from '../../art/palette.js';
import { SPRITES } from '../../art/sprites.js';
import { LIKE_GOLD_BADGE, LIKE_DIGITS, LIKE_INK } from '../../art/like.js';
import { CONE_LAMP } from '../../art/lamp.js';
import { board, plate, makiLog, sliceLog, cutPiece, flatLayers, BELL, orderTag, FILL_OF, shopBack, customer } from '../../art/scenes.js';
import { RACK, contentFills, orderMurmur, ING_NAME, type Order } from '../data/recipes.js';
import { getLikes } from './likes.js';
import type { GameState } from './state.js';

export interface Sprite { w: number; h: number; rows: string[]; density?: number; pal?: Record<string, string> }
export interface Rect { id: string; x: number; y: number; w: number; h: number }

export const SCALE = 4;
export const W = 256, H = 176;

export const CUT_TOTAL = 5;
const SEG = 48 / 6;

/* ---- 布局（逻辑像素）：三区横带 —— 顾客区 0..52 / 上餐台 52..114 / 厨师台 114..176 ---- */
const SLOT_GAP = 12;
export const SLOT_Y = 120;                    // 食材架（厨师台）
export const SLOT_POS = RACK.map((_, i) => {
  const rowW = RACK.length * 16 + (RACK.length - 1) * SLOT_GAP;
  const x0 = Math.round((W - rowW) / 2);
  return { x: x0 + i * (16 + SLOT_GAP), y: SLOT_Y };
});
export const BOARD_X = 96, BOARD_Y = 150;     // 案板 64×20（厨师台前景）
export const LOG_X = 104, LOG_Y = 152;        // 卷/铺层 48×16（案板中心 x=128）
export const KNIFE_Y = 138;                   // 柳刃 32×12
export const PLATE_X = 96, PLATE_Y = 60;      // 碟子 64×44（上餐台台面）
export const SERVE_X = 176, SERVE_Y = 84;     // 出餐铃 16×8（台面中右，给最右侧点赞板让位）

/* ---- 点赞板（右侧中部小挂板 28×34；图标 64×64 原图按 4× 密度 = 16×16 逻辑占位，和一颗食材同大） ---- */
export const LIKE_BOARD = { x: 224, y: 70, w: 28, h: 34 };
const LIKE_ICON_SIZE = 16;
const LIKE_ICON_X = LIKE_BOARD.x + (LIKE_BOARD.w - LIKE_ICON_SIZE) / 2; // 230..245
const LIKE_ICON_Y = LIKE_BOARD.y + 4;     // 74..89
const LIKE_COUNT_CX = LIKE_BOARD.x + 14;  // 238
const LIKE_COUNT_TOP = LIKE_BOARD.y + 22; // 92..98（阴影到 99）
const LIKE_CLIP_Y = LIKE_BOARD.y + 20;    // 滚动裁剪条 90..100
const LIKE_CLIP_H = 11;

/* ---- 静态资源 ---- */
const BACK = shopBack(W, H) as Sprite;                        // 三区店面背景（一次生成）
/* 暖灯：40×50 @2× 密度 → 20×25 逻辑像素，吊杆中心在 sprite 内 x=10，顶部挂 y=0。
   光晕为暖光 × 墨绿墙 (E) 的预混抖动色，必须叠在背景墙面上。沿用旧灯位 x=118 / 158 */
const LAMP = CONE_LAMP as unknown as Sprite;
const LAMP_XS = [108, 148];                                   // sprite 左缘 = 吊杆中心 − 10
const CUSTOMERS = Array.from({ length: 6 }, (_, i) => customer(i) as Sprite);
const BOARD = board(64, 20);
const PLATE = plate(64, 44);
const TAG_X = 6, TAG_Y = 4;                    // 订单卡（挂签宽度 78，顶部 y=4）
const CUSTOMER_X = 186, CUSTOMER_Y = 30;        // 顾客 20×20（柜台后）
const EMPTY_LOG = mk(Array.from({ length: 16 }, () => '.'.repeat(48)));

/* ---- 按铺层序列动态生成（缓存键 = 层序列） ---- */
const stageCache = new Map<string, Sprite[]>();
const deltaCache = new Map<string, Sprite>();
const logCache = new Map<string, Sprite>();
const pieceCache = new Map<string, Sprite>();
const sliceCache = new Map<string, Sprite>();

function flatAt(layers: string[]): Sprite {
  return layers.length ? flatLayers(layers) as Sprite : EMPTY_LOG;
}

/** 铺层序列各阶段的累积视图：stages[i] = 铺了前 i 层的样子 */
function stagesFor(layers: string[]): Sprite[] {
  const key = layers.join(',');
  let st = stageCache.get(key);
  if (!st) {
    st = [];
    for (let i = 0; i <= layers.length; i++) st.push(flatAt(layers.slice(0, i)));
    stageCache.set(key, st);
  }
  return st;
}

function diff(next: Sprite, prev: Sprite): Sprite {
  const rows = next.rows.map((row, y) =>
    row.split('').map((c, x) => (c !== prev.rows[y][x] ? c : '.')).join(''));
  return mk(rows);
}

/** 铺 item 这一层时下落的差分（canonical 顺序下新增可见的像素） */
export function deltaFor(layers: string[], item: string): Sprite {
  const key = `${layers.join(',')}>${item}`;
  let d = deltaCache.get(key);
  if (!d) {
    d = diff(flatAt([...layers, item]), flatAt(layers));
    deltaCache.set(key, d);
  }
  return d;
}

/** 当前铺层的静止视图（卷动画压扁前的那一帧） */
export function flatOf(layers: string[]): Sprite {
  return flatAt(layers);
}

function logFor(contents: string[]): Sprite {
  const key = contents.join(',');
  let sp = logCache.get(key);
  if (!sp) {
    sp = makiLog(contents.map(id => (FILL_OF as Record<string, string>)[id] ?? id)) as Sprite;
    logCache.set(key, sp);
  }
  return sp;
}

function pieceFor(contents: string[]): Sprite {
  const key = contents.join(',');
  let sp = pieceCache.get(key);
  if (!sp) {
    sp = cutPiece(contents.map(id => (FILL_OF as Record<string, string>)[id] ?? id)) as Sprite;
    pieceCache.set(key, sp);
  }
  return sp;
}

function sliced(contents: string[], cuts: number): Sprite {
  const key = `${contents.join(',')}|${cuts}`;
  let sp = sliceCache.get(key);
  if (!sp) {
    sp = sliceLog(logFor(contents), cuts, 1) as Sprite;
    sliceCache.set(key, sp);
  }
  return sp;
}

/* ---- 动画中间量（由 fsm 的补间驱动） ---- */
export const view = {
  laySprite: null as Sprite | null,  // 正在落下的铺层
  layY: 0,                           // 铺层落下的 y 偏移
  rollK: -1,                         // 卷动画进度，<0 表示不在卷
  knifeX: LOG_X + SEG * 1 - 16,
  knifeY: KNIFE_Y,
  knifeCut: 0,                       // 下刀深度偏移
  plateA: 0,                         // 碟子/成品透明度
  pieces: [] as { x: number; y: number }[],
  likeRoll: null as { from: number; to: number; k: number } | null,  // 点赞数字滚动
  likeBounceK: null as number | null,                               // 点赞图标弹跳进度
  likeFloats: [] as { k: number; dx: number }[],                    // +1 飘字
};

export function resetView(): void {
  view.laySprite = null;
  view.layY = 0;
  view.rollK = -1;
  view.knifeX = LOG_X + SEG * 1 - 16;
  view.knifeY = KNIFE_Y;
  view.knifeCut = 0;
  view.plateA = 0;
  view.pieces = [];
  view.likeRoll = null;
  view.likeBounceK = null;
  view.likeFloats = [];
}

/* ---- 焦点框来源由 main 注入（避免 render ↔ fsm 循环依赖） ---- */
let focusProvider: (() => Rect | undefined) | null = null;
export function setFocusProvider(fn: () => Rect | undefined): void {
  focusProvider = fn;
}

/* ---- sprite → 离屏 canvas 缓存 ---- */
const cache = new WeakMap<object, Map<number, HTMLCanvasElement>>();
function raster(sp: Sprite, scale: number): HTMLCanvasElement {
  let m = cache.get(sp);
  if (!m) { m = new Map(); cache.set(sp, m); }
  let c = m.get(scale);
  if (!c) {
    // density=1：每格 scale 物理像素；density=2：每格 scale/2（同一逻辑占位里 2× 像素密度）
    const cell = scale / (sp.density ?? 1);
    const pal = (sp.pal ?? PAL) as Record<string, string | undefined>;
    c = document.createElement('canvas');
    c.width = Math.round(sp.w * cell);
    c.height = Math.round(sp.h * cell);
    const g = c.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    for (let y = 0; y < sp.h; y++)
      for (let x = 0; x < sp.w; x++) {
        const col = pal[sp.rows[y][x]];
        if (!col) continue;
        g.fillStyle = col;
        const x0 = Math.round(x * cell), y0 = Math.round(y * cell);
        g.fillRect(x0, y0, Math.round((x + 1) * cell) - x0, Math.round((y + 1) * cell) - y0);
      }
    m.set(scale, c);
  }
  return c;
}

/** 画一个 sprite；sx 为水平压缩系数（卷动画用），alpha 控制淡入。
    density：逻辑占位 = w/density（2× 密度 sprite 的美术像素 = 0.5 逻辑像素），
    栅格化尺寸 w*SCALE/density 与显示尺寸一致 → 整数倍放大，混合密度不糊、不丢像素 */
function blit(ctx: CanvasRenderingContext2D, sp: Sprite, x: number, y: number, sx = 1, alpha = 1): void {
  const c = raster(sp, SCALE);
  const k = sp.density ?? 1;
  const w = sp.w * SCALE / k;
  const dw = Math.max(1, Math.round(w * sx));
  const dx = Math.round(x * SCALE + (w - dw) / 2);
  ctx.globalAlpha = alpha;
  ctx.drawImage(c, dx, Math.round(y * SCALE), dw, Math.round(sp.h * SCALE / k));
  ctx.globalAlpha = 1;
}

function focusBox(ctx: CanvasRenderingContext2D, r: Rect, t: number): void {
  ctx.globalAlpha = 0.55 + 0.45 * Math.sin(t / 200);
  ctx.strokeStyle = PAL.H;
  ctx.lineWidth = 2;
  ctx.strokeRect(r.x * SCALE - 2, r.y * SCALE - 2, r.w * SCALE + 4, r.h * SCALE + 4);
  ctx.globalAlpha = 1;
}

function shakeOff(s: GameState, id: string): number {
  const until = s.shake[id] ?? 0;
  const now = performance.now();
  if (now >= until) return 0;
  return Math.sin(now * 0.05) * 1.5;
}

/* ---- 订单卡：高度随菜品数增长，上限到餐桌底（y=52）；超高时翻页（+/− 键） ---- */
const TAG_W = 78;
const TAG_MAX_H = 106;       // TAG_Y + TAG_MAX_H = 110：盖住整张餐桌，到食材架上方为止
const CONTENT_TOP = 12;      // 红章线下的纸面起点（挂签内局部 y）
const ITEM_BLOCK = 27;       // 一道菜：粗体菜名 6 + 食材行 5 + 材料像素画 16
const ITEM_GAP = 2;          // 菜与菜之间距
const MURMUR_RESERVE = 9;    // 底部碎碎念区 + 木框
const tagCache = new Map<number, Sprite>();

let cardOrderId = '';
let cardPage = 0;
let cardPages = 1;

/** 翻页：+/− 键调用；无多页或越界时静默钳制 */
export function flipCardPage(dir: number): void {
  if (cardPages <= 1) return;
  cardPage = Math.max(0, Math.min(cardPages - 1, cardPage + dir));
}

/* 像素三角形翻页箭头（dir=1 ▶ / dir=-1 ◀，3×5 逻辑像素） */
function blitArrow(ctx: CanvasRenderingContext2D, x: number, y: number, dir: 1 | -1): void {
  ctx.fillStyle = PAL.K;
  for (let r = 0; r < 5; r++) {
    const len = 3 - Math.abs(r - 2);
    const x0 = dir > 0 ? x : x + 3 - len;
    ctx.fillRect(x0 * SCALE, (y + r) * SCALE, len * SCALE, SCALE);
  }
}

/* 订单碎碎念：换单时按订单 id 派生种子随机选一条（同单内每帧稳定） */
let murmurOrderId = '';
let murmurText = '';
function murmurFor(order: Order): string {
  if (order.id !== murmurOrderId) {
    murmurOrderId = order.id;
    let seed = 9;
    for (const ch of order.id) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
    murmurText = orderMurmur(order, mulberry32(seed));
  }
  return murmurText;
}

/** 订单卡：每道菜 = 粗体菜名 + 材料像素画；碎碎念钉在纸面底部写单线上 */
function drawOrderCard(ctx: CanvasRenderingContext2D, s: GameState): void {
  const items = s.order.items;
  if (s.order.id !== cardOrderId) { cardOrderId = s.order.id; cardPage = 0; }

  // 高度：装得下就随内容增长；装不下封顶并分页
  const avail = TAG_MAX_H - CONTENT_TOP - MURMUR_RESERVE;
  const perPage = Math.max(1, Math.floor((avail + ITEM_GAP) / (ITEM_BLOCK + ITEM_GAP)));
  const pages = Math.max(1, Math.ceil(items.length / perPage));
  const naturalH = CONTENT_TOP + items.length * ITEM_BLOCK + (items.length - 1) * ITEM_GAP + MURMUR_RESERVE;
  const h = pages > 1 ? TAG_MAX_H : Math.min(TAG_MAX_H, naturalH);
  cardPages = pages;
  cardPage = Math.min(cardPage, pages - 1);

  let tag = tagCache.get(h);
  if (!tag) { tag = orderTag(TAG_W, h) as Sprite; tagCache.set(h, tag); }
  blit(ctx, tag, TAG_X, TAG_Y);

  const cx = (TAG_X + TAG_W / 2) * SCALE;
  const FONT = '"Noto Sans SC", "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';

  // 当前页的菜：粗体菜名 → 食材清单 → 材料像素画（已出餐整块淡化 + ✓；备足的食材淡化）
  const counts: Record<string, number> = {};
  for (const id of contentFills(s.layers)) counts[id] = (counts[id] ?? 0) + 1;
  const lo = cardPage * perPage;
  let cur = CONTENT_TOP;
  s.order.items.slice(lo, lo + perPage).forEach((item, k) => {
    const served = s.results[lo + k] !== null;
    const base = served ? 0.35 : 1;
    ctx.globalAlpha = base;
    ctx.fillStyle = PAL.K;
    ctx.font = `bold ${6 * SCALE}px ${FONT}`;
    ctx.fillText(`${served ? '✓ ' : ''}${item.name}`, cx, (TAG_Y + cur) * SCALE);
    cur += 6;

    // 食材行：「食材：黄瓜 + 玉子烧」，超宽时逐级缩小字号
    const spec = `食材：${item.fills.map(f => ING_NAME[f] ?? f).join(' + ')}`;
    const specMaxW = (TAG_W - 8) * SCALE;
    let sf = 5 * SCALE;
    ctx.fillStyle = PAL.D;
    ctx.font = `${sf}px ${FONT}`;
    while (ctx.measureText(spec).width > specMaxW && sf > 8) {
      sf -= 1;
      ctx.font = `${sf}px ${FONT}`;
    }
    ctx.fillText(spec, cx, (TAG_Y + cur) * SCALE);
    cur += 5;

    const fills = item.fills;
    const total = fills.length * 16 + (fills.length - 1) * 8;
    const x0 = TAG_X + Math.round((TAG_W - total) / 2);
    fills.forEach((id, i) => {
      const need = fills.filter(f => f === id).length;
      const ok = (counts[id] ?? 0) >= need;
      blit(ctx, (SPRITES as Record<string, Sprite>)[id], x0 + i * 24, TAG_Y + cur, 1, base * (ok ? 0.35 : 1));
    });
    ctx.globalAlpha = 1;
    cur += 16 + ITEM_GAP;
  });

  // 碎碎念：写在纸面底部的写单线上，超宽时逐级缩小字号（两侧给翻页箭头留位）
  const text = murmurFor(s.order);
  const maxW = (TAG_W - 24) * SCALE;
  let fs = 5 * SCALE;
  ctx.fillStyle = PAL.g;
  ctx.font = `${fs}px ${FONT}`;
  while (ctx.measureText(text).width > maxW && fs > 8) {
    fs -= 1;
    ctx.font = `${fs}px ${FONT}`;
  }
  ctx.fillText(text, cx, (TAG_Y + h - 9) * SCALE);

  // 翻页箭头：右下角提示可看下一页，左下角提示可返回上一页
  if (cardPage < pages - 1) blitArrow(ctx, TAG_X + TAG_W - 11, TAG_Y + h - 9, 1);
  if (cardPage > 0) blitArrow(ctx, TAG_X + 8, TAG_Y + h - 9, -1);
}

/* 顾客：按订单 id 选配色变体，换单时淡入 + 轻微呼吸浮动 */
let shownOrder = '';
let shownAt = 0;
function drawCustomer(ctx: CanvasRenderingContext2D, s: GameState, t: number): void {
  if (s.order.id !== shownOrder) { shownOrder = s.order.id; shownAt = t; }
  const a = Math.min(1, (t - shownAt) / 350);
  const bob = Math.round(Math.sin(t / 650) * 1);
  const v = [...s.order.id].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);
  blit(ctx, CUSTOMERS[v % CUSTOMERS.length], CUSTOMER_X, CUSTOMER_Y + bob, 1, a);
}

/* ---- 点赞板：1× 像素木牌 + 2× 密度「原味金」图标 + 暖金像素计数 ---- */
interface LikeInk { hi: string; mid: string; lo: string; shadow: string }
const LIKE_INKS = LIKE_INK as unknown as { count: LikeInk; float: LikeInk };
const LIKE_FONT = LIKE_DIGITS as unknown as Record<string, string[]>;
const LIKE_GOLD_SPRITE = LIKE_GOLD_BADGE as unknown as Sprite;

/** 累计数过长时缩写（计数区可容纳 4 个字符），如 9999 → 10k */
function formatLikeCount(n: number): string {
  if (n < 10000) return String(n);
  if (n < 1000000) return `${Math.floor(n / 1000)}k`;
  return `${Math.floor(n / 1000000)}m`;
}

function fillLogical(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x * SCALE), Math.round(y * SCALE), Math.round(w * SCALE), Math.round(h * SCALE));
}

/** 5×7 像素字：暖金三段（上两行高光 / 中三行主色 / 下两行暗部）+ 深咖阴影 */
function drawLikeText(ctx: CanvasRenderingContext2D, text: string, cx: number, top: number, ink: LikeInk, pixel = 1, alpha = 1): void {
  const u = SCALE * pixel;
  const total = (text.length * 5 + (text.length - 1)) * pixel;
  const x = Math.round((cx - total / 2) * SCALE);
  const y = Math.round(top * SCALE);
  const paint = (shadow: boolean, ox: number, oy: number) => {
    ctx.globalAlpha = alpha;
    let gx = x + ox;
    for (const ch of text) {
      const rows = LIKE_FONT[ch];
      if (rows) for (let r = 0; r < 7; r++) {
        ctx.fillStyle = shadow ? ink.shadow : (r < 2 ? ink.hi : r < 5 ? ink.mid : ink.lo);
        const row = rows[r];
        for (let c = 0; c < 5; c++) if (row[c] === '#') ctx.fillRect(gx + c * u, y + oy + r * u, u, u);
      }
      gx += 6 * u;
    }
    ctx.globalAlpha = 1;
  };
  paint(true, u, u);
  paint(false, 0, 0);
}

function drawLikePlaque(ctx: CanvasRenderingContext2D): void {
  const { x, y, w, h } = LIKE_BOARD;
  fillLogical(ctx, x, y, w, h, PAL.K);                      // 外描边
  fillLogical(ctx, x + 1, y + 1, w - 2, 1, PAL.B);         // 顶高光
  fillLogical(ctx, x + 1, y + 1, 1, h - 2, PAL.B);         // 左高光
  fillLogical(ctx, x + 1, y + h - 2, w - 2, 1, PAL.D);     // 底阴影
  fillLogical(ctx, x + w - 2, y + 1, 1, h - 2, PAL.D);     // 右阴影
  fillLogical(ctx, x + 2, y + 2, w - 4, h - 4, PAL.M);     // 木面：压暗成深胡桃色，不再抢主画面
  // 木纹短线（露在图标左右两侧）
  fillLogical(ctx, x + 3, y + 8, 2, 1, PAL.D);
  fillLogical(ctx, x + 3, y + 18, 1, 2, PAL.D);
  fillLogical(ctx, x + w - 5, y + 11, 2, 1, PAL.D);
  fillLogical(ctx, x + w - 4, y + 20, 1, 2, PAL.D);
  // 四角铜钉（暖金小点，和图标呼应）
  for (const [nx, ny] of [[x + 2, y + 2], [x + w - 3, y + 2], [x + 2, y + h - 3], [x + w - 3, y + h - 3]])
    fillLogical(ctx, nx, ny, 1, 1, PAL.H);
}

function drawLikeBoard(ctx: CanvasRenderingContext2D): void {
  drawLikePlaque(ctx);

  // 图标（原味金 64×64 原图 @ 4× 密度 = 16×16 逻辑占位）：点赞时阻尼弹簧 pop 一下
  const base = raster(LIKE_GOLD_SPRITE, SCALE);
  let pop = 1;
  if (view.likeBounceK != null) {
    const k = view.likeBounceK;
    pop = 1 + 0.34 * Math.exp(-3.5 * k) * Math.sin(2.2 * Math.PI * k) * (1 - k);
  }
  const dw = Math.round(base.width * pop), dh = Math.round(base.height * pop);
  const cx = LIKE_ICON_X * SCALE + base.width / 2;
  const cy = LIKE_ICON_Y * SCALE + base.height / 2;
  ctx.drawImage(base, Math.round(cx - dw / 2), Math.round(cy - dh / 2), dw, dh);

  // 累计计数：滚动时旧数字上滑、新数字从下方滑入，裁剪在木牌内
  ctx.save();
  ctx.beginPath();
  ctx.rect((LIKE_BOARD.x + 2) * SCALE, LIKE_CLIP_Y * SCALE, (LIKE_BOARD.w - 4) * SCALE, LIKE_CLIP_H * SCALE);
  ctx.clip();
  const roll = view.likeRoll;
  if (roll) {
    drawLikeText(ctx, formatLikeCount(roll.from), LIKE_COUNT_CX, LIKE_COUNT_TOP - 9 * roll.k, LIKE_INKS.count);
    drawLikeText(ctx, formatLikeCount(roll.to), LIKE_COUNT_CX, LIKE_COUNT_TOP + 9 * (1 - roll.k), LIKE_INKS.count);
  } else {
    drawLikeText(ctx, formatLikeCount(getLikes()), LIKE_COUNT_CX, LIKE_COUNT_TOP, LIKE_INKS.count);
  }
  ctx.restore();

  // +1 飘字（1× 像素字，比小徽章略小，只作反馈不抢眼）
  for (const f of view.likeFloats) {
    const alpha = f.k < 0.55 ? 1 : Math.max(0, 1 - (f.k - 0.55) / 0.45);
    drawLikeText(ctx, '+1', LIKE_COUNT_CX + 2 + f.dx, 83 - 11 * f.k, LIKE_INKS.float, 1, alpha);
  }
}

/* ---- 主绘制 ---- */
export function draw(ctx: CanvasRenderingContext2D, s: GameState): void {
  ctx.clearRect(0, 0, W * SCALE, H * SCALE);
  const t = performance.now();

  // 三区店面背景（顾客区 / 上餐台 / 厨师台）
  blit(ctx, BACK, 0, 0);

  // 暖灯 ×2（锥形吊灯 + 暖光晕，混合密度 sprite，blit 内按 density 半格栅格化）
  LAMP_XS.forEach(x => blit(ctx, LAMP, x, 0));

  // 食材架（自由铺料：不淡化，可重复取用；错按的抖动）
  RACK.forEach((id, i) => {
    blit(ctx, (SPRITES as Record<string, Sprite>)[id], SLOT_POS[i].x + shakeOff(s, id), SLOT_POS[i].y);
  });

  // 案板
  blit(ctx, BOARD, BOARD_X, BOARD_Y);

  const contents = contentFills(s.layers);

  if (s.phase === 'laying') {
    const st = stagesFor(s.layers);
    if (s.layers.length > 0) blit(ctx, st[s.layers.length], LOG_X, LOG_Y);   // 已铺层静止
    if (view.laySprite) blit(ctx, view.laySprite, LOG_X, LOG_Y + view.layY); // 只有新层下落
  } else if (s.phase === 'rolling') {
    const k = view.rollK;
    if (k < 0.5) {
      blit(ctx, flatOf(s.layers), LOG_X, LOG_Y, 1 - (k / 0.5) * 0.6);  // 1 → 0.4
    } else {
      blit(ctx, logFor(contents), LOG_X, LOG_Y, Math.min(1, 0.4 + ((k - 0.5) / 0.5) * 0.65)); // 0.4 → 1.05
    }
  } else if (s.phase === 'cutting') {
    blit(ctx, sliced(contents, s.cuts), LOG_X, LOG_Y);
    blit(ctx, SPRITES.knife as Sprite, view.knifeX, view.knifeY + view.knifeCut);
  } else if (s.phase === 'plating' || s.phase === 'ready' || s.phase === 'done') {
    blit(ctx, PLATE, PLATE_X, PLATE_Y, 1, view.plateA);
    const PIECE = pieceFor(contents);
    for (const p of view.pieces) blit(ctx, PIECE, p.x, p.y, 1, view.plateA);
  }

  // 顾客 + 订单卡 + 出餐铃 + 点赞板
  drawCustomer(ctx, s, t);
  drawOrderCard(ctx, s);
  if (s.phase === 'ready') blit(ctx, BELL, SERVE_X, SERVE_Y);
  drawLikeBoard(ctx);

  // 焦点框
  if (!s.busy) {
    const f = focusProvider?.();
    if (f) focusBox(ctx, f, t);
  }
}
