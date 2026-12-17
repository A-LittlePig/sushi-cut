/* 入口：canvas 主循环 + HUD DOM 更新 + 输入接线 */

import { SCALE, W, H, CUT_TOTAL, draw, setFocusProvider, resetView } from './game/render.js';
import { newState, type GameState } from './game/state.js';
import * as fsm from './game/fsm.js';
import { init as initInput } from './game/input.js';
import { update as updateAnims, clear as clearAnims, debug as animDebug } from './game/anim.js';
import { view } from './game/render.js';
import { M0_RECIPE, ING_NAME } from './data/recipes.js';

const canvas = document.getElementById('game') as HTMLCanvasElement;
canvas.width = W * SCALE;
canvas.height = H * SCALE;
const ctx = canvas.getContext('2d')!;
ctx.imageSmoothingEnabled = false;

let state: GameState = newState();
let last = performance.now();
let frames = 0;

function reset(): void {
  state = newState();
  resetView();
  clearAnims();
}

setFocusProvider(() => fsm.focusables(state).find(f => f.id === state.focus));

initInput({
  focusables: () => fsm.focusables(state),
  focus: () => state.focus,
  setFocus: id => { state.focus = id; },
  confirm: () => {
    if (state.phase === 'done') reset();
    else fsm.confirm(state);
  },
  restart: reset,
});

const promptEl = document.getElementById('prompt')!;

function promptText(s: GameState): string {
  switch (s.phase) {
    case 'laying':
      if (s.laid >= 4) return '材料齐了 —— 选中案板按空格卷起来';
      return `第 ${s.laid + 1}/4 步：铺${ING_NAME[fsm.expectedLayer(s.laid)]}`;
    case 'rolling': return '卷起来了…';
    case 'cutting': return `下刀 ${s.cuts}/${CUT_TOTAL} —— 空格切一刀`;
    case 'plating': return '摆盘中…';
    case 'done': return `${M0_RECIPE.name} 完成！—— 空格再做一份`;
  }
}

function frame(now: number): void {
  frames++;
  const dt = Math.min(50, now - last);
  last = now;
  updateAnims(dt);
  draw(ctx, state);
  if (now < state.hintUntil) {
    promptEl.textContent = state.hint;
    promptEl.classList.add('err');
  } else {
    promptEl.textContent = promptText(state);
    promptEl.classList.remove('err');
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

/* 调试句柄：控制台/CDP 可读写游戏状态 */
Object.assign(window as unknown as Record<string, unknown>, {
  __game: {
    get state() { return state; },
    get frames() { return frames; },
    get view() { return view; },
    get tweens() { return animDebug(); },
    reset,
  },
});
