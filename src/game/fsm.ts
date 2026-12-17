/* 游戏逻辑：焦点表 + 各阶段动作（铺/卷/切/摆盘），动画全部走 anim.ts 补间 */

import { tween, wait, easeOutQuad, easeInQuad } from './anim.js';
import {
  view, resetView, SLOT_POS, LOG_X, LOG_Y, KNIFE_Y, BOARD_X, BOARD_Y, PLATE_X, PLATE_Y,
  CUT_TOTAL, STAGES, DELTAS,
} from './render.js';
import { M0_RECIPE, BASE_LAYERS, SLOTS, ING_NAME } from '../data/recipes.js';
import { setHint, newState, type GameState } from './state.js';
import type { Focusable } from './input.js';

const FILLS = M0_RECIPE.fills;
const LAY_TOTAL = BASE_LAYERS.length + FILLS.length;
const SEG = 48 / 6;

/** 第 laid 层该铺的食材 id */
export function expectedLayer(laid: number): string {
  return laid < BASE_LAYERS.length ? BASE_LAYERS[laid] : FILLS[laid - BASE_LAYERS.length];
}

/** 当前阶段可聚焦的元素（busy 时无焦点） */
export function focusables(s: GameState): Focusable[] {
  if (s.busy) return [];
  switch (s.phase) {
    case 'laying': {
      const list: Focusable[] = SLOTS.map((id, i) => ({
        id, zone: 'ingredients', x: SLOT_POS[i].x, y: SLOT_POS[i].y, w: 16, h: 16,
      }));
      list.push({ id: 'board', zone: 'board', x: BOARD_X, y: BOARD_Y, w: 64, h: 20 });
      return list;
    }
    case 'cutting':
      return [{ id: 'knife', zone: 'knife', x: view.knifeX, y: view.knifeY, w: 32, h: 12 }];
    case 'done':
      return [{ id: 'restart', zone: 'restart', x: PLATE_X, y: PLATE_Y, w: 64, h: 44 }];
    default:
      return [];
  }
}

export function shake(s: GameState, id: string, msg?: string): void {
  s.shake[id] = performance.now() + 420;
  if (msg) setHint(s, msg, performance.now());
}

/** 空格/Enter：按阶段分发（done 阶段的重来由 main 处理） */
export function confirm(s: GameState): void {
  if (s.busy) return;
  if (s.phase === 'laying') {
    if (s.focus === 'board') {
      if (s.laid >= LAY_TOTAL) startRoll(s);
      else shake(s, 'board', '材料还没铺完');
      return;
    }
    if (s.laid >= LAY_TOTAL) {
      shake(s, s.focus, '材料齐了 —— 选中案板卷起来');
      return;
    }
    const exp = expectedLayer(s.laid);
    if (s.focus !== exp) {
      shake(s, s.focus, `现在该铺：${ING_NAME[exp]}`);
      return;
    }
    layLayer(s);
    return;
  }
  if (s.phase === 'cutting' && s.focus === 'knife') cut(s);
}

/* ---- 铺一层：整层从上方落下 ---- */
function layLayer(s: GameState): void {
  s.busy = true;
  view.laySprite = DELTAS[s.laid];   // 只让新增的那一层落下
  tween(260, k => { view.layY = (1 - k) * -10; }, () => {
    view.laySprite = null;
    view.layY = 0;
    s.laid++;
    s.busy = false;
    // 焦点自动跳到下一步
    s.focus = s.laid >= LAY_TOTAL ? 'board' : expectedLayer(s.laid);
  }, easeOutQuad);
}

/* ---- 卷起：铺层压扁 → 卷体弹出 ---- */
function startRoll(s: GameState): void {
  s.busy = true;
  s.phase = 'rolling';
  tween(480, k => { view.rollK = k; }, () => {
    view.rollK = -1;
    s.phase = 'cutting';
    s.focus = 'knife';
    s.busy = false;
    view.knifeX = LOG_X + SEG * 1 - 16;
    view.knifeY = KNIFE_Y;
  });
}

/* ---- 切割：状态即时生效（按多快切多快），刀动画只是追赶表现、永不锁输入 ----
   cutSeq 为代次号：更快的一刀会立刻让旧动画的写入全部失效（guard 检查）。 */
let cutSeq = 0;

function cut(s: GameState): void {
  if (s.cuts >= CUT_TOTAL) return;   // 已切完，等进入摆盘
  s.cuts++;                          // 切缝在按下瞬间出现
  cutSeq++;
  const seq = cutSeq;

  // 下压-回弹（快节奏连按时会被下一刀自动打断）
  tween(60, k => { if (cutSeq === seq) view.knifeCut = k * 7; }, () => {
    tween(80, k => { if (cutSeq === seq) view.knifeCut = (1 - k) * 7; });
  });
  // 平移追赶下一个刀口（从当前位置滑向最新目标）
  if (s.cuts < CUT_TOTAL) {
    const from = view.knifeX;
    const target = LOG_X + SEG * (s.cuts + 1) - 16;
    tween(160, k => { if (cutSeq === seq) view.knifeX = from + (target - from) * k; },
      undefined, easeOutQuad);
  } else {
    wait(250, () => { if (cutSeq === seq) plateAnim(s); });
  }
}

/* ---- 摆盘：碟子淡入，六块切片依次抛物线飞到上三下三 ---- */
function plateAnim(s: GameState): void {
  s.busy = true;
  s.phase = 'plating';
  const spots = [[6, 4], [24, 4], [42, 4], [6, 24], [24, 24], [42, 24]];
  view.pieces = spots.map(() => ({ x: 0, y: 0 }));
  tween(220, k => { view.plateA = k; });
  view.pieces.forEach((p, i) => {
    const fx = LOG_X + SEG * i + i, fy = LOG_Y;
    const tx = PLATE_X + spots[i][0], ty = PLATE_Y + spots[i][1];
    p.x = fx; p.y = fy;
    wait(120 + i * 70, () => {
      tween(420, k => {
        p.x = fx + (tx - fx) * k;
        p.y = fy + (ty - fy) * k - Math.sin(k * Math.PI) * 10;
      }, i === spots.length - 1 ? () => {
        s.phase = 'done';
        s.focus = 'restart';
        s.busy = false;
      } : undefined, easeOutQuad);
    });
  });
}

/** 重开一局（R 键或 done 阶段确认） */
export function restart(s: GameState): void {
  Object.assign(s, newState());
  resetView();
}
