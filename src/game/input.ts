/* 键盘输入：方向键/WASD 空间导航焦点，Tab 换区域，空格/Enter 确认，R 重来 */

const NAV_KEYS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD'] as const;

import type { Rect } from './render.js';

export interface Focusable extends Rect {
  zone: string;
  /** 指针命中的扩展区域（缺省用矩形本身）；仅放大点击判定，不影响焦点框与键盘导航 */
  hit?: { x: number; y: number; w: number; h: number };
}

export interface InputHooks {
  focusables(): Focusable[];
  focus(): string;
  setFocus(id: string): void;
  confirm(): void;
  restart(): void;
  /** 订单卡翻页（+/− 键）：dir=1 下一页，-1 上一页 */
  flipCard(dir: number): void;
}

function center(f: Focusable): { x: number; y: number } {
  return { x: f.x + f.w / 2, y: f.y + f.h / 2 };
}

/** 空间导航：朝 dx/dy 方向找「沿途最近 + 垂直偏差小」的候选 */
function pick(hooks: InputHooks, dx: number, dy: number): void {
  const list = hooks.focusables();
  if (!list.length) return;
  const cur = list.find(f => f.id === hooks.focus()) ?? list[0];
  const c = center(cur);
  let best: Focusable | null = null;
  let bestScore = Infinity;
  for (const o of list) {
    if (o.id === cur.id) continue;
    const oc = center(o);
    const ddx = oc.x - c.x, ddy = oc.y - c.y;
    if (dx !== 0 && Math.sign(ddx) !== dx) continue;
    if (dy !== 0 && Math.sign(ddy) !== dy) continue;
    const along = Math.abs(dx !== 0 ? ddx : ddy);
    const perp = Math.abs(dx !== 0 ? ddy : ddx);
    if (perp > 60) continue;
    const score = along + perp * 2.5;
    if (score < bestScore) { bestScore = score; best = o; }
  }
  if (best) hooks.setFocus(best.id);
}

/** Tab：在当前存在的区域之间循环跳转 */
function tabZone(hooks: InputHooks): void {
  const list = hooks.focusables();
  if (!list.length) return;
  const cur = list.find(f => f.id === hooks.focus());
  const zones = [...new Set(list.map(f => f.zone))];
  const zi = zones.indexOf(cur?.zone ?? zones[0]);
  const nextZone = zones[(zi + 1) % zones.length];
  hooks.setFocus(list.find(f => f.zone === nextZone)!.id);
}

export function init(hooks: InputHooks): void {
  window.addEventListener('keydown', e => {
    const k = e.code;
    if ([...NAV_KEYS, 'Space', 'Tab'].includes(k)) {
      e.preventDefault();
    }
    // 长按只对导航键生效，其余键忽略自动重复
    if (e.repeat && !NAV_KEYS.includes(k as any)) return;
    switch (k) {
      case 'ArrowLeft':
      case 'KeyA':       pick(hooks, -1, 0); break;
      case 'ArrowRight':
      case 'KeyD':       pick(hooks, 1, 0); break;
      case 'ArrowUp':
      case 'KeyW':       pick(hooks, 0, -1); break;
      case 'ArrowDown':
      case 'KeyS':       pick(hooks, 0, 1); break;
      case 'Tab':        tabZone(hooks); break;
      case 'Space':
      case 'Enter':      hooks.confirm(); break;
      case 'KeyR':       hooks.restart(); break;
      case 'Equal':
      case 'NumpadAdd':      hooks.flipCard(1); break;
      case 'Minus':
      case 'NumpadSubtract': hooks.flipCard(-1); break;
    }
  });
}
