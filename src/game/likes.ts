/* 店铺累计点赞：完美匹配订单后按概率 +1，累计值存 localStorage（跨订单 / 刷新保留） */

/** 完美出餐后顾客给赞的概率（0..1）：完美匹配本身不稀有，压低到 30% 让累计更有分量 */
export const PERFECT_LIKE_CHANCE = 0.2;
const STORAGE_KEY = 'sushi-cut.likes';

function loadLikes(): number {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const n = raw == null ? 0 : Number(raw);
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  } catch {
    return 0;
  }
}

let likes = loadLikes();

function saveLikes(): void {
  try {
    localStorage.setItem(STORAGE_KEY, String(likes));
  } catch {
    /* 存储不可用时仅本次会话累计 */
  }
}

export function getLikes(): number {
  return likes;
}

/** 完美出餐后的点赞判定：命中概率则累计 +1 并落盘；rand 可注入便于测试 */
export function tryEarnLike(rand: () => number = Math.random): boolean {
  if (rand() >= PERFECT_LIKE_CHANCE) return false;
  likes += 1;
  saveLikes();
  return true;
}
