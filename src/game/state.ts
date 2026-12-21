/* 游戏状态（纯数据，不含视觉；动画中间量在 render.ts 的 view 里） */

import { genOrder, type Judge, type Order } from '../data/recipes.js';

export type Phase = 'laying' | 'rolling' | 'cutting' | 'plating' | 'ready' | 'done';

export interface GameState {
  phase: Phase;
  /** 实际铺上的层（任意顺序、可重复、可铺错）：'nori'/'rice'/夹心 id */
  layers: string[];
  /** 本单目标（配方单或随机单，同构） */
  order: Order;
  /** 出餐后的结算（ready→done 时写入） */
  result: Judge | null;
  /** 已切刀数 0..5 */
  cuts: number;
  /** 当前焦点元素 id */
  focus: string;
  /** 动画进行中锁输入 */
  busy: boolean;
  /** 本单出餐是否获得了顾客点赞（完美匹配 + 概率命中） */
  liked: boolean;
  /** 瞬时提示（错误原因等），hintUntil 之后过期 */
  hint: string;
  hintUntil: number;
  /** 各元素的抖动截止时间戳 */
  shake: Record<string, number>;
}

export function newState(): GameState {
  return {
    phase: 'laying',
    layers: [],
    order: genOrder(),
    result: null,
    cuts: 0,
    focus: 'nori',
    busy: false,
    liked: false,
    hint: '',
    hintUntil: 0,
    shake: {},
  };
}

export function setHint(s: GameState, msg: string, now: number, dur = 1100): void {
  s.hint = msg;
  s.hintUntil = now + dur;
}
