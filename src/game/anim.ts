/* 极简补间时间轴：驱动刀移动、铺料落下、卷起、摆盘飞行等所有动画 */

export type Ease = (k: number) => number;

export const easeOutQuad: Ease = k => 1 - (1 - k) * (1 - k);
export const easeInQuad: Ease = k => k * k;

interface Tween {
  t: number;
  dur: number;
  update: (k: number) => void;
  done?: () => void;
  ease?: Ease;
}

const list: Tween[] = [];

export function tween(dur: number, update: (k: number) => void, done?: () => void, ease?: Ease): void {
  list.push({ t: 0, dur: Math.max(1, dur), update, done, ease });
}

export function wait(dur: number, done?: () => void): void {
  tween(dur, () => {}, done);
}

/** 每帧推进；倒序迭代，done 里新增/清空补间都安全 */
export function update(dt: number): void {
  for (let i = list.length - 1; i >= 0; i--) {
    const tw = list[i];
    if (!tw) continue;                 // 列表在回调中被改动
    tw.t += dt;
    const k = Math.min(1, tw.t / tw.dur);
    tw.update(tw.ease ? tw.ease(k) : k);
    if (k >= 1) {
      list.splice(i, 1);
      tw.done?.();
    }
  }
}

export function clear(): void {
  list.length = 0;
}

/* 调试：当前补间数与内部明细 */
export function debug(): { count: number; items: { t: number; dur: number }[] } {
  return { count: list.length, items: list.map(tw => ({ t: tw.t, dur: tw.dur })) };
}
