/* 入口：canvas 主循环 + HUD DOM 更新 + 输入接线 */

import { SCALE, W, H, CUT_TOTAL, draw, setFocusProvider, resetView, flipCardPage } from './game/render.js';
import { newState, type GameState } from './game/state.js';
import * as fsm from './game/fsm.js';
import { init as initInput, type InputHooks } from './game/input.js';
import { init as initPointer } from './game/pointer.js';
import { update as updateAnims, clear as clearAnims, debug as animDebug } from './game/anim.js';
import { view } from './game/render.js';
import { ING_NAME, contentFills, judgeOrder, orderTitle } from './data/recipes.js';

const canvas = document.getElementById('game') as HTMLCanvasElement;
canvas.width = W * SCALE;
canvas.height = H * SCALE;
const ctx = canvas.getContext('2d')!;
ctx.imageSmoothingEnabled = false;

/* ---- 响应式：逻辑分辨率固定 256×176，只调 canvas 的 CSS 尺寸 ----
   优先整数倍缩放（像素锐利，≥2x 才用）；空间不够时退化为等比分数缩放。
   宽高两个方向都要满足：取「可用宽」与「可用高折算宽」的较小者。 */
function fit(): void {
  const doc = document.documentElement;
  const hudH = (document.getElementById('hud')?.offsetHeight ?? 80) + 60;  // hud + 标题 + 间距
  const maxW = doc.clientWidth - 24;
  const maxH = doc.clientHeight - hudH;
  const want = Math.min(maxW, Math.floor(maxH * W / H), W * SCALE);
  const k = Math.floor(Math.max(1, want) / W);
  const w = k >= 2 ? W * k : Math.min(Math.max(1, want), maxW);
  canvas.style.width = `${w}px`;
  canvas.style.height = 'auto';
}
window.addEventListener('resize', fit);
fit();

let state: GameState = newState();
let last = performance.now();
let frames = 0;

function reset(): void {
  state = newState();
  resetView();
  clearAnims();
}

setFocusProvider(() => fsm.focusables(state).find(f => f.id === state.focus));

/* 键盘与指针共用同一套 hooks：两种输入源只表达「意图」，游戏逻辑不感知输入设备 */
const hooks: InputHooks = {
  focusables: () => fsm.focusables(state),
  focus: () => state.focus,
  setFocus: id => { state.focus = id; },
  confirm: () => {
    if (state.phase === 'done') reset();
    else fsm.confirm(state);
  },
  restart: reset,
  flipCard: dir => flipCardPage(dir),
};
initInput(hooks);
initPointer(hooks, canvas);

const promptEl = document.getElementById('prompt')!;

function promptText(s: GameState): string {
  switch (s.phase) {
    case 'laying': {
      if (!s.layers.includes('nori')) return '先用海苔打底 —— 选中海苔按空格';
      if (!s.layers.includes('rice')) return '海苔好了 —— 接着铺醋饭';
      const j = judgeOrder(s.order, contentFills(s.layers));
      const miss = Object.entries(j.missingIds)
        .map(([id, n]) => `${ING_NAME[id]}×${n}`).join('、');
      if (miss) return `订单「${orderTitle(s.order)}」还差：${miss}`;
      if (j.extra > 0) return `夹心够了，但多了 ${j.extra} 份 —— 照样能卷，出餐会打折`;
      return '料齐了 —— 选中案板按空格卷起来';
    }
    case 'rolling': return '卷起来了…';
    case 'cutting': return `下刀 ${s.cuts}/${CUT_TOTAL} —— 空格切一刀`;
    case 'plating': return '摆盘中…';
    case 'ready': return '选中出餐铃按空格出餐';
    case 'done': {
      const r = s.result!;
      const need = r.matched + r.missing;
      return r.perfect
        ? `完美匹配「${orderTitle(s.order)}」！+¥${r.money}${s.liked ? ' · 顾客点赞 +1' : ''} —— 空格接下一单`
        : `出餐：夹心 ${r.matched}/${need}，多余 ${r.extra} 份 —— ¥${r.money} —— 空格接下一单`;
    }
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
