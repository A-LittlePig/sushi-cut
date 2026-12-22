/* 游戏逻辑：焦点表 + 各阶段动作（铺/卷/切/摆盘/出餐），动画全部走 anim.ts 补间
   自由铺料：不校验顺序、允许铺错；只有海苔+醋饭是卷成型的前置 */

import { tween, wait, easeOutQuad } from './anim.js';
import {
  view, resetView, SLOT_POS, LOG_X, LOG_Y, KNIFE_Y, BOARD_X, BOARD_Y, PLATE_X, PLATE_Y,
  CUT_TOTAL, SERVE_X, SERVE_Y, deltaFor,
} from './render.js';
import { RACK, BASE_REQUIRED, MAX_FILLS, ING_NAME, contentFills, matchItem } from '../data/recipes.js';
import { setHint, newState, type GameState } from './state.js';
import { getLikes, tryEarnLike, likeChance } from './likes.js';
import type { Focusable } from './input.js';

const SEG = 48 / 6;

/** 当前阶段可聚焦的元素（busy 时无焦点） */
export function focusables(s: GameState): Focusable[] {
  if (s.busy) return [];
  switch (s.phase) {
    case 'laying': {
      const list: Focusable[] = RACK.map((id, i) => ({
        id, zone: 'ingredients', x: SLOT_POS[i].x, y: SLOT_POS[i].y, w: 16, h: 16,
      }));
      list.push({ id: 'board', zone: 'board', x: BOARD_X, y: BOARD_Y, w: 64, h: 20 });
      return list;
    }
    case 'cutting':
      // 刀小且会移动，指针命中放宽到整个案板+卷体区域（点哪儿都是下刀）
      return [{
        id: 'knife', zone: 'knife', x: view.knifeX, y: view.knifeY, w: 32, h: 12,
        hit: { x: BOARD_X, y: KNIFE_Y - 2, w: 64, h: 36 },
      }];
    case 'ready':
      return [{ id: 'serve', zone: 'serve', x: SERVE_X - 4, y: SERVE_Y - 4, w: 24, h: 16 }];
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
    if (s.focus === 'board') tryRoll(s);
    else lay(s, s.focus);
    return;
  }
  if (s.phase === 'cutting' && s.focus === 'knife') cut(s);
  if (s.phase === 'ready' && s.focus === 'serve') submit(s);
}

/* ---- 铺一层：海苔 → 醋饭 顺序固定（结构性打底），之后夹心自由选、可重复 ---- */
function lay(s: GameState, id: string): void {
  const hasNori = s.layers.includes('nori');
  const hasRice = s.layers.includes('rice');
  if (id === 'nori' && hasNori) { shake(s, id, '海苔只要一层'); return; }
  if (id === 'rice' && hasRice) { shake(s, id, '醋饭只要一层'); return; }
  if (!hasNori && id !== 'nori') { shake(s, id, '先用海苔打底'); return; }
  if (hasNori && !hasRice && id !== 'rice') { shake(s, id, '海苔之上先铺醋饭'); return; }
  if (contentFills(s.layers).length >= MAX_FILLS) {
    shake(s, id, '夹心堆不下了');
    return;
  }
  s.busy = true;
  view.laySprite = deltaFor(s.layers, id);   // 只让新增的那一层落下
  tween(260, k => { view.layY = (1 - k) * -10; }, () => {
    view.laySprite = null;
    view.layY = 0;
    s.layers.push(id);
    if (id === 'nori') s.focus = 'rice';   // 打底顺序固定：铺完海苔自动选中醋饭
    s.busy = false;   // 夹心阶段焦点原地不动：连按可叠同一种料
  }, easeOutQuad);
}

/* ---- 卷起：海苔+醋饭齐了才允许成型 ---- */
function tryRoll(s: GameState): void {
  const missing = BASE_REQUIRED.filter(b => !s.layers.includes(b));
  if (missing.length) {
    shake(s, 'board', `卷不起来 —— 还缺：${missing.map(m => ING_NAME[m]).join('、')}`);
    return;
  }
  startRoll(s);
}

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

/* ---- 摆盘：碟子淡入，切片依次抛物线飞到上三下三，完成后等待出餐 ---- */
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
        s.phase = 'ready';
        s.focus = 'serve';
        s.busy = false;
      } : undefined, easeOutQuad);
    });
  });
}

/* ---- 出餐：自动匹配到一道未出餐菜品并即时结算（在线贪心，无需手动选单）
   perfect 优先 → 匹配多优先 → 多余少优先 → 列表序靠前；铺错照单全收、按匹配率折价 ---- */
function submit(s: GameState): void {
  const remaining = s.order.items
    .map((item, i) => ({ item, i }))
    .filter(x => s.results[x.i] === null);
  const { index, judge } = matchItem(remaining.map(x => x.item), contentFills(s.layers));
  const hit = remaining[index];
  s.results[hit.i] = judge;
  s.money += judge.money;

  if (s.results.every(r => r !== null)) {
    finishOrder(s);
  } else {
    setHint(s, `「${s.order.items[hit.i].name}」出餐 +¥${judge.money}`, performance.now(), 1400);
    nextRoll(s);
  }
}

/** 同一顾客的下一道：碟子滑走、清卷台，回到铺料阶段（订单 / 已出餐标记 / 累计收入保留） */
function nextRoll(s: GameState): void {
  s.busy = true;
  s.phase = 'plating';
  tween(260, k => { view.plateA = 1 - k; }, () => {
    view.plateA = 0;
    view.pieces = [];
    s.layers = [];
    s.cuts = 0;
    s.focus = 'nori';
    s.phase = 'laying';
    s.busy = false;
  }, easeOutQuad);
}

/** 整单结束：点赞只看整单全完美，概率随菜品数走（见 likeChance） */
function finishOrder(s: GameState): void {
  s.phase = 'done';
  s.focus = 'restart';
  if (s.results.every(r => r!.perfect)) {
    const before = getLikes();
    if (tryEarnLike(likeChance(s.order.items.length))) {
      s.liked = true;
      playLikeGain(before, before + 1);
    }
  }
}

/* ---- 点赞板反馈：数字滚动 + 图标弹一下 + +1 飘字（与 gallery 预览同一套补间） ---- */
function playLikeGain(from: number, to: number): void {
  const roll = { from, to, k: 0 };
  view.likeRoll = roll;
  tween(340, k => { if (view.likeRoll === roll) roll.k = k; }, () => { if (view.likeRoll === roll) view.likeRoll = null; }, easeOutQuad);

  view.likeBounceK = 0;
  tween(520, k => { view.likeBounceK = k; }, () => { view.likeBounceK = null; });

  const f = { k: 0, dx: view.likeFloats.length ? ((view.likeFloats.length % 3) - 1) * 3 : 0 };
  view.likeFloats.push(f);
  tween(720, k => { f.k = k; }, () => { view.likeFloats = view.likeFloats.filter(x => x !== f); }, easeOutQuad);
}

/** 重开一局（R 键或 done 阶段确认），生成新订单 */
export function restart(s: GameState): void {
  Object.assign(s, newState());
  resetView();
}
