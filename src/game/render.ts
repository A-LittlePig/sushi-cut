/* 渲染层：把 art/ 的 sprite 画上 canvas，并持有动画中间量 view
   自由铺料版：卷体/切片/平面层全部按实际铺层动态生成（按层序列缓存） */

import { PAL, mk, mulberry32 } from '../../art/palette.js';
import { SPRITES } from '../../art/sprites.js';
import { board, plate, makiLog, sliceLog, cutPiece, flatLayers, BELL, orderTag, FILL_OF, shopBack, customer } from '../../art/scenes.js';
import { RACK, contentFills, orderMurmur, type Order } from '../data/recipes.js';
import type { GameState } from './state.js';

export interface Sprite { w: number; h: number; rows: string[] }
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
export const SERVE_X = 204, SERVE_Y = 84;     // 出餐铃 16×8（台面右端）

/* ---- 静态资源 ---- */
const BACK = shopBack(W, H) as Sprite;                        // 三区店面背景（一次生成）
const CUSTOMERS = Array.from({ length: 6 }, (_, i) => customer(i) as Sprite);
const BOARD = board(64, 20);
const PLATE = plate(64, 44);
const ORDER_TAG = orderTag(78, 46) as Sprite;   // 订单挂签（78×46，顾客区墙面）
const TAG_X = 6, TAG_Y = 4;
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
    c = document.createElement('canvas');
    c.width = sp.w * scale;
    c.height = sp.h * scale;
    const g = c.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    for (let y = 0; y < sp.h; y++)
      for (let x = 0; x < sp.w; x++) {
        const col = (PAL as Record<string, string | undefined>)[sp.rows[y][x]];
        if (!col) continue;
        g.fillStyle = col;
        g.fillRect(x * scale, y * scale, scale, scale);
      }
    m.set(scale, c);
  }
  return c;
}

/** 画一个 sprite；sx 为水平压缩系数（卷动画用），alpha 控制淡入 */
function blit(ctx: CanvasRenderingContext2D, sp: Sprite, x: number, y: number, sx = 1, alpha = 1): void {
  const c = raster(sp, SCALE);
  const dw = Math.max(1, Math.round(sp.w * SCALE * sx));
  const dx = Math.round(x * SCALE + (sp.w * SCALE - dw) / 2);
  ctx.globalAlpha = alpha;
  ctx.drawImage(c, dx, Math.round(y * SCALE), dw, Math.round(sp.h * SCALE));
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

/** 订单挂签：粗体单名（配方名/自由订单）→ 所需材料像素画 → 顾客碎碎念 */
function drawOrderCard(ctx: CanvasRenderingContext2D, s: GameState): void {
  blit(ctx, ORDER_TAG, TAG_X, TAG_Y);
  const cx = (TAG_X + ORDER_TAG.w / 2) * SCALE;
  const FONT = '"Noto Sans SC", "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';

  // 单名（粗体，压在纸面红章线下方）
  ctx.fillStyle = PAL.K;
  ctx.font = `bold ${6 * SCALE}px ${FONT}`;
  ctx.fillText(s.order.name, cx, (TAG_Y + 12) * SCALE);

  // 所需材料：备足的淡化
  const fills = s.order.fills;
  const total = fills.length * 16 + (fills.length - 1) * 8;
  const x0 = TAG_X + Math.round((ORDER_TAG.w - total) / 2);
  const counts: Record<string, number> = {};
  for (const id of contentFills(s.layers)) counts[id] = (counts[id] ?? 0) + 1;
  fills.forEach((id, i) => {
    const need = fills.filter(f => f === id).length;
    const ok = (counts[id] ?? 0) >= need;
    blit(ctx, (SPRITES as Record<string, Sprite>)[id], x0 + i * 24, TAG_Y + 19, 1, ok ? 0.35 : 1);
  });

  // 顾客碎碎念：写在纸面底部的写单线上，超宽时逐级缩小字号
  const text = murmurFor(s.order);
  const maxW = (ORDER_TAG.w - 8) * SCALE;
  let fs = 5 * SCALE;
  ctx.fillStyle = PAL.g;
  ctx.font = `${fs}px ${FONT}`;
  while (ctx.measureText(text).width > maxW && fs > 8) {
    fs -= 1;
    ctx.font = `${fs}px ${FONT}`;
  }
  ctx.fillText(text, cx, (TAG_Y + 36) * SCALE);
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

/* ---- 主绘制 ---- */
export function draw(ctx: CanvasRenderingContext2D, s: GameState): void {
  ctx.clearRect(0, 0, W * SCALE, H * SCALE);
  const t = performance.now();

  // 三区店面背景（顾客区 / 上餐台 / 厨师台）
  blit(ctx, BACK, 0, 0);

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

  // 顾客 + 订单卡 + 出餐铃
  drawCustomer(ctx, s, t);
  drawOrderCard(ctx, s);
  if (s.phase === 'ready') blit(ctx, BELL, SERVE_X, SERVE_Y);

  // 焦点框
  if (!s.busy) {
    const f = focusProvider?.();
    if (f) focusBox(ctx, f, t);
  }
}
