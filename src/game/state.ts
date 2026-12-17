/* 游戏状态（纯数据，不含视觉；动画中间量在 render.ts 的 view 里） */

export type Phase = 'laying' | 'rolling' | 'cutting' | 'plating' | 'done';

export interface GameState {
  phase: Phase;
  /** 已完成的铺层数：0=空案板，1=海苔，2=醋饭，3+=夹心 */
  laid: number;
  /** 已切刀数 0..5 */
  cuts: number;
  /** 当前焦点元素 id */
  focus: string;
  /** 动画进行中锁输入 */
  busy: boolean;
  /** 瞬时提示（错误原因等），hintUntil 之后过期 */
  hint: string;
  hintUntil: number;
  /** 各元素的抖动截止时间戳 */
  shake: Record<string, number>;
}

export function newState(): GameState {
  return {
    phase: 'laying',
    laid: 0,
    cuts: 0,
    focus: 'nori',
    busy: false,
    hint: '',
    hintUntil: 0,
    shake: {},
  };
}

export function setHint(s: GameState, msg: string, now: number, dur = 1100): void {
  s.hint = msg;
  s.hintUntil = now + dur;
}
