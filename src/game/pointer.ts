/* 指针输入：与键盘共用同一套 InputHooks，不触碰游戏逻辑
   语义：点击可聚焦元素 = setFocus(id) + confirm()，与键盘「选中后按空格」完全同源 */

import type { InputHooks } from './input.js';
import { W, H } from './render.js';

export function init(hooks: InputHooks, canvas: HTMLCanvasElement): void {
  canvas.style.touchAction = 'none';   // 触屏：游戏区内禁用滚动/双击缩放

  /** 屏幕坐标 → 逻辑坐标（canvas CSS 尺寸任意缩放，按比例反算） */
  function toLogical(e: PointerEvent): { x: number; y: number } {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
  }

  /** 命中检测：优先用元素的扩展命中区域（hit），否则用焦点矩形本身 */
  function hitTest(x: number, y: number): string | null {
    for (const f of hooks.focusables()) {
      const r = f.hit ?? f;
      if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) return f.id;
    }
    return null;
  }

  canvas.addEventListener('pointerdown', e => {
    const { x, y } = toLogical(e);
    const id = hitTest(x, y);
    if (!id) return;
    hooks.setFocus(id);
    hooks.confirm();
  });

  // 悬停可交互元素时显示手型光标
  canvas.addEventListener('pointermove', e => {
    const { x, y } = toLogical(e);
    canvas.style.cursor = hitTest(x, y) ? 'pointer' : 'default';
  });
}
